import { billingSubscription, cancelSandboxSubscription, receiveSandboxWebhook, createSandboxCheckout, sandboxBillingEnabled, type SandboxBillingEnv } from "./billing";
import { driverManifest, publicationIssue } from "../src/domain/driverManifest";
import { parseWorkspace, serializeWorkspace, validateWorkspace } from "../src/features/projects/workspaceStorage";
import { createD1TeamStore } from "./teamStore";
import type { D1Database } from "./teamStore";
import { verifiedAccessEmail } from "./accessAuth";

export type Member = { company: string; role: "planner" | "driver" };
export interface Env extends SandboxBillingEnv {
  DB: D1Database;
  ASSETS: { fetch(request: Request): Promise<Response> };
  // Secret JSON keyed by lower-case Access email. Never commit a real roster.
  TEAM_ROSTER: string;
  TEAM_DOMAIN: string;
  POLICY_AUD: string;
}
class RequestError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}
const conflict = () => new RequestError(409, "The team workspace changed. Download your changes and reload.");
// D1 caps a single string/row at 2,000,000 bytes; allow room for row metadata.
const MAX_D1_WORKSPACE_BYTES = 1_800_000;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" },
});

function memberFor(roster: string, email: string): Member | null {
  const members: unknown = JSON.parse(roster);
  if (!members || typeof members !== "object" || Array.isArray(members)) throw new Error("Invalid team roster");
  const entry = (members as Record<string, unknown>)[email];
  if (!entry || typeof entry !== "object") return null;
  const { company, role } = entry as Record<string, unknown>;
  return typeof company === "string" && company.length > 0 && (role === "planner" || role === "driver")
    ? { company, role } : null;
}
async function requestBody(request: Request): Promise<Record<string, unknown>> {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") throw new RequestError(415, "Use JSON.");
  if (Number(request.headers.get("content-length")) > MAX_D1_WORKSPACE_BYTES) throw new RequestError(413, "Workspace backup is too large for this Cloudflare trial.");
  const reader = request.body?.getReader();
  if (!reader) throw new RequestError(400, "Invalid JSON request.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_D1_WORKSPACE_BYTES) {
      await reader.cancel();
      throw new RequestError(413, "Workspace backup is too large for this Cloudflare trial.");
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  try {
    const body: unknown = JSON.parse(new TextDecoder().decode(bytes));
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error();
    return body as Record<string, unknown>;
  } catch { throw new RequestError(400, "Invalid JSON request."); }
}
function checkedRevision(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) throw new RequestError(400, "Invalid workspace revision.");
  return value;
}

export async function handleTeamRequest(request: Request, env: Env): Promise<Response> {
  const path = new URL(request.url).pathname;
  if (!path.startsWith("/api/")) {
    // Static Assets bypass Worker when no asset is matched; also block the fallback.
    return json({ error: "Endpoint not found." }, 404);
  }
  try {
    if (path === "/api/billing/sandbox/webhook" && request.method === "POST") {
      const status = await receiveSandboxWebhook(request, env, env.DB);
      return json({ received: status === 200 }, status);
    }
    const email = await verifiedAccessEmail(request, env);
    if (!email) throw new RequestError(401, "Authentication required.");
    const member = memberFor(env.TEAM_ROSTER, email);
    if (!member) throw new RequestError(403, "This account has no workspace access.");
    const { company, role } = member;
    const billingOwner = role === "planner" && sandboxBillingEnabled(env, email);
    const subscription = (billingOwner || env.STRIPE_TEST_ENFORCE_COMPANY === company && !path.startsWith("/api/billing/") && path !== "/api/session")
      ? await billingSubscription(env.DB, company) : null;
    const entitled = subscription && ["trialing", "active"].includes(subscription.status) &&
      subscription.access_until > Date.now() / 1000;
    if (path === "/api/billing/sandbox" && request.method === "GET")
      return json({ enabled: billingOwner, subscription });
    if (env.STRIPE_TEST_ENFORCE_COMPANY === company && !path.startsWith("/api/billing/") && path !== "/api/session" && !entitled)
      throw new RequestError(402, "This team needs an active subscription.");
    const store = createD1TeamStore(env.DB);
    if (request.method === "GET") {
      if (path === "/api/session") return json(member);

      if (path === "/api/manifests") return json({ manifests: await store.manifests(company) });
      if (path === "/api/workspace" && role === "planner") {
        const current = await store.get(company);
        return json({ revision: current?.revision ?? 0, workspace: current ? JSON.parse(current.raw) : null });
      }
    }
    if (role !== "planner" || (request.method !== "GET" && request.headers.get("origin") !== new URL(request.url).origin))
      throw new RequestError(403, "This action is unavailable to this account or origin.");
    if (path === "/api/billing/sandbox/checkout" && request.method === "POST") {
      if (!billingOwner || !env.STRIPE_TEST_WEBHOOK_SECRET) throw new RequestError(403, "Sandbox billing is disabled.");
      if (subscription && subscription.status !== "canceled")
        throw new RequestError(409, "This team already has a subscription.");
      const { cycle } = await requestBody(request);
      if (cycle !== "monthly" && cycle !== "quarterly" && cycle !== "yearly")
        throw new RequestError(400, "Choose a valid billing cycle.");
      const now = Math.floor(Date.now() / 1000);
      await env.DB.prepare(`INSERT INTO sandbox_checkouts (company, generation, cycle, attempt, expires_at)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(company) DO UPDATE SET generation = excluded.generation, cycle = excluded.cycle, attempt = excluded.attempt,
          expires_at = excluded.expires_at
        WHERE sandbox_checkouts.expires_at <= ? OR sandbox_checkouts.generation != excluded.generation`)
        .bind(company, subscription?.id ?? "initial", cycle, crypto.randomUUID(), now + 86400, now).run();
      const checkout = await env.DB.prepare("SELECT cycle, attempt FROM sandbox_checkouts WHERE company = ?")
        .bind(company).first<{ cycle: string; attempt: string }>();
      if (!checkout || checkout.cycle !== cycle)
        throw new RequestError(409, "Finish the existing checkout before choosing another billing cycle.");
      return json(await createSandboxCheckout(env, cycle, new URL(request.url).origin, company, email, checkout.attempt));
    }
    if (path === "/api/billing/sandbox/cancel" && request.method === "POST") {
      if (!billingOwner || !subscription || !entitled)
        throw new RequestError(403, "No active sandbox subscription to cancel.");
      return json(await cancelSandboxSubscription(env, subscription.id));
    }
    if (path === "/api/workspace" && request.method === "PUT") {
      const { workspace, revision: requested } = await requestBody(request);
      const revision = checkedRevision(requested);
      let raw: string;
      try { raw = serializeWorkspace(validateWorkspace(workspace)); }
      catch { throw new RequestError(422, "Choose a valid Loadplan workspace backup."); }
      if (new TextEncoder().encode(raw).byteLength > MAX_D1_WORKSPACE_BYTES)
        throw new RequestError(413, "Workspace backup is too large for this Cloudflare trial.");
      const saved = await store.save(company, revision, raw);
      if (saved === null) throw conflict();
      return json({ revision: saved });
    }
    if (path === "/api/workspace/previous" && request.method === "POST") {
      const { revision } = await requestBody(request);
      const restored = await store.restorePrevious(company, checkedRevision(revision));
      if (!restored) throw new RequestError(409, "No previous revision is available, or the workspace changed.");
      return json({ revision: restored.revision, workspace: JSON.parse(restored.raw) });
    }
    if (path === "/api/manifests" && (request.method === "POST" || request.method === "DELETE")) {
      const { projectId, revision, publishedAt } = await requestBody(request);
      if (typeof projectId !== "string" || !projectId || projectId.length > 2000) throw new RequestError(400, "Invalid project ID.");
      if (request.method === "DELETE") {
        if (typeof publishedAt !== "string" || !await store.retract(company, projectId, publishedAt))
          throw new RequestError(409, "This manifest changed. Close and reopen the driver manifest to refresh it.");
        return json({});
      }
      const current = await store.get(company);
      if (!current || current.revision !== checkedRevision(revision)) throw conflict();
      const project = parseWorkspace(current.raw).projects.find(item => item.id === projectId);
      if (!project) throw new RequestError(404, "Project not found.");
      const issue = publicationIssue(project.plan);
      if (issue) throw new RequestError(422, issue);
      const entry = { ...driverManifest(project.plan), projectId, publishedAt: new Date().toISOString() };
      if (!await store.publish(company, current.revision, entry)) throw conflict();
      return json(entry);
    }
    throw new RequestError(404, "Endpoint not found.");
  } catch (error) {
    if (!(error instanceof RequestError)) console.error("Team request failed", error instanceof Error ? error.name : "UnknownError");
    return json({ error: error instanceof RequestError ? error.message : "The workspace service is unavailable." },
      error instanceof RequestError ? error.status : 500);
  }
}

export default { fetch: handleTeamRequest };
