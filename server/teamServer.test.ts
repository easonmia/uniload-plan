import { IncomingMessage } from "node:http";
import type { ServerResponse } from "node:http";
import { Socket } from "node:net";
import { randomBytes } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { createSeed } from "../src/domain/seed";
import { createTeamStore } from "./teamStore";
import { createTeamHandler } from "./teamServer";
import { assignDeliveryStop } from "../src/domain/deliveryStops";

const origin = "https://beta.example.test";
const proxyToken = randomBytes(32).toString("hex");
const roster = {
  "yard-a": { company: "north", role: "planner" },
  "yard-b": { company: "north", role: "planner" },
  "driver-a": { company: "north", role: "driver" },
  "yard-c": { company: "south", role: "planner" },
  "driver-c": { company: "south", role: "driver" },
} as const;
let dir: string;
let store: ReturnType<typeof createTeamStore>;
let handle: ReturnType<typeof createTeamHandler>;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "loadplan-test-"));
  store = createTeamStore(join(dir, "workspace.sqlite"));
  handle = createTeamHandler({ store, roster, origin, proxyToken });
});

afterEach(async () => {
  store?.close();
  if (dir) await rm(dir, { recursive: true, force: true });
});

async function api(path: string, account: string, method = "GET", body?: unknown, headers?: Record<string, string>) {
  const request = Object.assign(new IncomingMessage(new Socket()), {
    url: `/api/${path}`,
    method,
    headers: {
      origin,
      "x-loadplan-proxy": proxyToken,
      "x-loadplan-user": account,
      ...((body === undefined) ? {} : { "content-type": "application/json" }),
      ...headers,
    },
  });
  if (body !== undefined) request.push(Buffer.from(JSON.stringify(body)));
  request.push(null);
  let status = 0;
  let outgoingHeaders = {};
  let output = "";
  const response = {
    writeHead(code: number, fields: Record<string, string>) {
      status = code;
      outgoingHeaders = fields;
    },
    end(raw: string) { output = raw; },
  };
  await handle(request, response as ServerResponse);
  return new Response(output, { status, headers: outgoingHeaders });
}

it("authenticates the proxy, keeps drafts company-scoped and restricts driver writes", async () => {
  expect((await api("session", "yard-a", "GET", undefined, { "x-loadplan-proxy": "spoofed" })).status).toBe(401);
  expect((await api("session", "unknown")).status).toBe(403);
  const session = await api("session", "yard-a");
  expect(await session.json()).toEqual(roster["yard-a"]);
  expect(session.headers.get("cache-control")).toBe("no-store");
  expect((await api("workspace", "driver-a")).status).toBe(403);
  expect((await api("workspace", "driver-a", "PUT", {})).status).toBe(403);
  expect((await api("workspace", "yard-a", "PUT", {}, { origin: "https://elsewhere.test" })).status).toBe(403);
  expect(await (await api("workspace", "yard-c")).json()).toEqual({ revision: 0, workspace: null });
});

it("rejects an invalid draft and stale writes, then publishes only driver fields", async () => {
  let plan = createSeed();
  plan.lots[1].address = plan.lots[0].address;
  plan.lots[0].orderRef = "ORDER-FIRST";
  plan.lots[1].orderRef = "ORDER-SECOND";
  plan = assignDeliveryStop(plan, "lot2", "lot1", () => "shared-stop");
  const workspace = { schema: 1, activeId: "project", projects: [{ id: "project", folder: "Internal", plan }] };
  expect((await api("workspace", "yard-a", "PUT", { revision: 0, workspace: { ...workspace, activeId: "absent" } })).status).toBe(422);
  const saved = await api("workspace", "yard-a", "PUT", { revision: 0, workspace });
  expect(saved.status).toBe(200);
  expect(await saved.json()).toEqual({ revision: 1 });
  expect(await (await api("workspace", "yard-b")).json()).toEqual({ revision: 1, workspace });
  expect(await (await api("workspace", "yard-c")).json()).toEqual({ revision: 0, workspace: null });
  expect((await api("workspace", "yard-b", "PUT", { revision: 0, workspace })).status).toBe(409);
  expect(await (await api("manifests", "driver-a")).json()).toEqual({ manifests: [] });
  expect((await api("manifests", "yard-a", "POST", { revision: 0, projectId: "project" })).status).toBe(409);
  expect((await api("manifests", "yard-a", "POST", { revision: 1, projectId: "project" })).status).toBe(200);
  const { manifests } = await (await api("manifests", "driver-a")).json();
  expect(manifests[0].stops).toHaveLength(1);
  expect(manifests[0].stops[0].orders.map((item: { reference: string }) => item.reference)).toEqual(["ORDER-FIRST", "ORDER-SECOND"]);
  expect(manifests[0].stops[0].orders[0].packs[0]).toEqual({
    id: plan.cargo[0].id, name: plan.cargo[0].name, status: "loaded",
  });
  expect(JSON.stringify(manifests)).not.toContain("Internal");
  expect(JSON.stringify(manifests)).not.toContain("weightKg");
  expect(await (await api("manifests", "driver-c")).json()).toEqual({ manifests: [] });
  expect((await api("manifests", "driver-a", "DELETE", { projectId: "project" })).status).toBe(403);
  expect((await api("manifests", "yard-a", "DELETE", { projectId: "project", publishedAt: "outdated" })).status).toBe(409);
  expect((await api("manifests", "yard-a", "DELETE", { projectId: "project", publishedAt: manifests[0].publishedAt })).status).toBe(200);
  expect(await (await api("manifests", "driver-a")).json()).toEqual({ manifests: [] });
});

it("opens a database backup and restores a workspace as a new revision", async () => {
  const original = createSeed();
  const snapshot = JSON.stringify({ schema: 1, activeId: "example", projects: [
    { id: "example", folder: "", plan: original },
  ]});
  expect(store.save("archive", 0, snapshot)).toBe(1);
  const path = join(dir, "backup.sqlite");
  await store.backup(path);
  const backup = createTeamStore(path);
  try {
    expect(backup.get("archive")).toEqual({ raw: snapshot, revision: 1 });
    expect(store.save("archive", 1, snapshot)).toBe(2);
    expect(store.restorePrevious("archive", 1)).toBeNull();
    expect(store.restorePrevious("archive", 2)).toEqual({ raw: snapshot, revision: 3 });
  } finally {
    backup.close();
  }
});

it("keeps the winning planner's title after another planner submits a stale edit", async () => {
  const plan = { ...createSeed(), title: "Conflict rehearsal" };
  const workspace = {
    schema: 1, activeId: "conflict-demo",
    projects: [{ id: "conflict-demo", folder: "", plan }],
  };
  const placed = await api("workspace", "yard-a", "PUT", { revision: 0, workspace });
  expect(placed.status).toBe(200);

  const a = await (await api("workspace", "yard-a")).json();
  const b = await (await api("workspace", "yard-b")).json();
  expect(a).toEqual(b);
  expect(a.revision).toBe(1);

  const edit = (title: string) => ({
    ...workspace, projects: [{ ...workspace.projects[0], plan: { ...plan, title } }],
  });
  const morning = edit("Morning load");
  const saveA = await api("workspace", "yard-a", "PUT", { revision: a.revision, workspace: morning });
  expect(saveA.status).toBe(200);
  expect(await saveA.json()).toEqual({ revision: 2 });

  const saveB = await api("workspace", "yard-b", "PUT", {
    revision: b.revision, workspace: edit("Afternoon load"),
  });
  expect(saveB.status).toBe(409);
  expect(await (await api("workspace", "yard-a")).json()).toEqual({ revision: 2, workspace: morning });
});

it("rejects publication when a loaded pack extends past the deck", async () => {
  const plan = createSeed();
  plan.cargo[0].x = plan.vehicle.width;
  const workspace = { schema: 1, activeId: "unreviewed", projects: [{ id: "unreviewed", folder: "", plan }] };
  const previous = store.get("north")?.revision ?? 0;
  const save = await api("workspace", "yard-a", "PUT", { revision: previous, workspace });
  expect(save.status).toBe(200);
  const response = await api("manifests", "yard-a", "POST", { revision: previous + 1, projectId: "unreviewed" });
  expect(response.status).toBe(422);
  expect(await (await api("manifests", "driver-a")).json()).toEqual({ manifests: [] });
});
