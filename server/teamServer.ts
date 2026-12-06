import { timingSafeEqual } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { driverManifest, publicationIssue } from "../src/domain/driverManifest";
import {
  MAX_WORKSPACE_FILE_BYTES, parseWorkspace, serializeWorkspace, validateWorkspace,
} from "../src/features/projects/workspaceStorage";
import type { createTeamStore } from "./teamStore";

type Response = { status: number; body: unknown };
export type Member = { company: string; role: "planner" | "driver" };

class RequestError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

const conflict = () => new RequestError(409, "The team workspace changed. Download your changes and reload.");

function matches(token: unknown, expected: Buffer): boolean {
  if (typeof token !== "string") return false;
  const supplied = Buffer.from(token);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

async function requestBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  if (req.headers["content-type"]?.split(";")[0] !== "application/json")
    throw new RequestError(415, "Use JSON.");
  const declared = Number(req.headers["content-length"]);
  if (declared > MAX_WORKSPACE_FILE_BYTES)
    throw new RequestError(413, "Workspace backup is too large.");
  const chunks: Buffer[] = [];
  let length = 0;
  let overLimit = false;
  for await (const chunk of req) {
    length += chunk.length;
    if (length > MAX_WORKSPACE_FILE_BYTES) {
      chunks.length = 0;
      overLimit = true;
    }
    if (!overLimit) chunks.push(chunk);
  }
  if (overLimit) throw new RequestError(413, "Workspace backup is too large.");
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error();
    return body;
  } catch {
    throw new RequestError(400, "Invalid JSON request.");
  }
}

function checkedRevision(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0)
    throw new RequestError(400, "Invalid workspace revision.");
  return value;
}

export function createTeamHandler({ store, roster, origin, proxyToken }: {
  store: ReturnType<typeof createTeamStore>;
  roster: Record<string, Member>;
  origin: string;
  proxyToken: string;
}) {
  const expectedToken = Buffer.from(proxyToken);
  async function route(req: IncomingMessage): Promise<Response> {
    if (!matches(req.headers["x-loadplan-proxy"], expectedToken))
      throw new RequestError(401, "Authentication required.");
    const user = req.headers["x-loadplan-user"];
    const member = typeof user === "string" && Object.hasOwn(roster, user) ? roster[user] : null;
    if (!member) throw new RequestError(403, "This account has no workspace access.");
    const { company, role } = member;
    const path = req.url?.split("?")[0];
    if (req.method === "GET") {
      if (path === "/api/session") return { status: 200, body: member };
      if (path === "/api/manifests") return { status: 200, body: { manifests: store.manifests(company) } };
      if (path === "/api/workspace" && role === "planner") {
        const current = store.get(company);
        return { status: 200, body: { revision: current?.revision ?? 0, workspace: current ? JSON.parse(current.raw) : null } };
      }
    }
    if (role !== "planner" || (req.method !== "GET" && req.headers.origin !== origin))
      throw new RequestError(403, "This action is unavailable to this account or origin.");
    if (path === "/api/workspace" && req.method === "PUT") {
      const { workspace, revision: requested } = await requestBody(req);
      const revision = checkedRevision(requested);
      let raw: string;
      try {
        raw = serializeWorkspace(validateWorkspace(workspace));
      } catch {
        throw new RequestError(422, "Choose a valid Loadplan workspace backup.");
      }
      const saved = store.save(company, revision, raw);
      if (saved === null) throw conflict();
      return { status: 200, body: { revision: saved } };
    }
    if (path === "/api/workspace/previous" && req.method === "POST") {
      const { revision } = await requestBody(req);
      const restored = store.restorePrevious(company, checkedRevision(revision));
      if (!restored) throw new RequestError(409, "No previous revision is available, or the workspace changed.");
      return { status: 200, body: { revision: restored.revision, workspace: JSON.parse(restored.raw) } };
    }
    if (path === "/api/manifests" && (req.method === "POST" || req.method === "DELETE")) {
      const { projectId, revision, publishedAt } = await requestBody(req);
      if (typeof projectId !== "string" || !projectId || projectId.length > 2000)
        throw new RequestError(400, "Invalid project ID.");
      if (req.method === "DELETE") {
        if (typeof publishedAt !== "string" || !store.retract(company, projectId, publishedAt))
          throw new RequestError(409, "This manifest changed. Close and reopen the driver manifest to refresh it.");
        return { status: 200, body: {} };
      }
      const current = store.get(company);
      if (!current || current.revision !== checkedRevision(revision)) throw conflict();
      const project = parseWorkspace(current.raw).projects.find(item => item.id === projectId);
      if (!project) throw new RequestError(404, "Project not found.");
      const issue = publicationIssue(project.plan);
      if (issue) throw new RequestError(422, issue);
      const entry = { ...driverManifest(project.plan), projectId, publishedAt: new Date().toISOString() };
      if (!store.publish(company, current.revision, entry)) throw conflict();
      return { status: 200, body: entry };
    }
    throw new RequestError(404, "Endpoint not found.");
  }

  return async (req: IncomingMessage, res: ServerResponse) => {
    let result: Response;
    try {
      result = await route(req);
    } catch (error) {
      result = error instanceof RequestError
        ? { status: error.status, body: { error: error.message } }
        : { status: 500, body: { error: "The workspace service is unavailable." } };
      if (!(error instanceof RequestError)) console.error("Team request failed", error instanceof Error ? error.name : "UnknownError");
    }
    req.resume();
    res.writeHead(result.status, {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    });
    res.end(JSON.stringify(result.body));
  };
}
