import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { generateKeyPairSync, sign } from "node:crypto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createSeed } from "../src/domain/seed";
import { handleTeamRequest } from "./worker";
import type { D1Database, D1Statement } from "./teamStore";
import type { Env } from "./worker";

const origin = "https://team.example.test";
const domain = "https://pilot.cloudflareaccess.com";
const aud = "pilot-audience";
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "pilot-key", alg: "RS256" };
const base64url = (value: string) => Buffer.from(value).toString("base64url");
function token(email: string, overrides: Record<string, unknown> = {}) {
  const header = base64url(JSON.stringify({ alg: "RS256", kid: "pilot-key" }));
  const payload = base64url(JSON.stringify({ iss: domain, aud, exp: Math.floor(Date.now() / 1000) + 600, email, ...overrides }));
  const signature = sign("RSA-SHA256", Buffer.from(`${header}.${payload}`), privateKey).toString("base64url");
  return `${header}.${payload}.${signature}`;
}
function d1(db: DatabaseSync): D1Database {
  return {
    prepare(sql: string): D1Statement {
      let values: unknown[] = [];
      return {
        bind(...input) { values = input; return this; },
        async first<T>() { return (db.prepare(sql).get(...values as []) as T | undefined) ?? null; },
        async all<T>() { return { results: db.prepare(sql).all(...values as []) as T[], meta: { changes: 0 } }; },
        async run() { return { results: [], meta: { changes: Number(db.prepare(sql).run(...values as []).changes) } }; },
      };
    },
  };
}
let db: DatabaseSync;
let env: Env;
beforeEach(() => {
  db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("./migrations/0001_team.sql", import.meta.url), "utf8"));
  env = {
    DB: d1(db), ASSETS: { fetch: async () => new Response() },
    TEAM_ROSTER: JSON.stringify({ "a@example.test": { company: "north", role: "planner" }, "b@example.test": { company: "north", role: "planner" }, "driver@example.test": { company: "north", role: "driver" }, "other@example.test": { company: "south", role: "planner" } }),
    TEAM_DOMAIN: domain, POLICY_AUD: aud,
  };
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ keys: [jwk] }), { status: 200 })));
});
afterEach(() => { db.close(); vi.unstubAllGlobals(); });
async function api(email: string | null, path: string, method = "GET", body?: unknown, extra: Record<string, string> = {}) {
  const request = new Request(`${origin}/api/${path}`, {
    method, headers: {
      ...(email && { "cf-access-jwt-assertion": token(email) }),
      ...(body !== undefined && { "content-type": "application/json", origin }), ...extra,
    }, ...(body !== undefined && { body: JSON.stringify(body) }),
  });
  return handleTeamRequest(request, env);
}

it("requires a signed Access token and a roster entry", async () => {
  expect((await api(null, "session")).status).toBe(401);
  expect((await api("a@example.test", "session", "GET", undefined, { "cf-access-jwt-assertion": token("a@example.test", { aud: "wrong" }) })).status).toBe(401);
  expect((await api("a@example.test", "session", "GET", undefined, { "cf-access-jwt-assertion": token("a@example.test", { iss: "https://wrong.cloudflareaccess.com" }) })).status).toBe(401);
  expect((await api("a@example.test", "session", "GET", undefined, { "cf-access-jwt-assertion": token("a@example.test", { exp: 1 }) })).status).toBe(401);
  expect((await api("a@example.test", "session", "GET", undefined, { "cf-access-jwt-assertion": `${token("a@example.test").slice(0, -2)}aa` })).status).toBe(401);
  expect((await api("unknown@example.test", "session")).status).toBe(403);
  expect(await (await api("driver@example.test", "session")).json()).toEqual({ company: "north", role: "driver" });
});

it("isolates companies, rejects stale saves and limits drivers to published manifests", async () => {
  const workspace = { schema: 1, activeId: "p", projects: [{ id: "p", folder: "private", plan: createSeed() }] };
  expect((await api("driver@example.test", "workspace")).status).toBe(403);
  expect((await api("a@example.test", "workspace", "PUT", { revision: 0, workspace }, { origin: "https://bad.test" })).status).toBe(403);
  expect((await api("a@example.test", "workspace", "PUT", { revision: 0, workspace })).status).toBe(200);
  expect((await api("b@example.test", "workspace", "PUT", { revision: 0, workspace })).status).toBe(409);
  expect(await (await api("other@example.test", "workspace")).json()).toEqual({ revision: 0, workspace: null });
  expect(await (await api("driver@example.test", "manifests")).json()).toEqual({ manifests: [] });
  expect((await api("a@example.test", "manifests", "POST", { revision: 1, projectId: "p" })).status).toBe(200);
  const manifest = await (await api("driver@example.test", "manifests")).json();
  expect(manifest.manifests).toHaveLength(1);
  expect(JSON.stringify(manifest)).not.toContain("private");
  expect((await api("driver@example.test", "manifests", "DELETE", { projectId: "p" })).status).toBe(403);
});
