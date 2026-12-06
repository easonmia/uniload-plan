import { readFileSync, mkdirSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, resolve } from "node:path";
import { createTeamHandler } from "./teamServer";
import type { Member } from "./teamServer";
import { createTeamStore } from "./teamStore";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Set ${name} before starting the team service.`);
  return value;
}

function readRoster(path: string): Record<string, Member> {
  const input = JSON.parse(readFileSync(path, "utf8"));
  if (!input || Array.isArray(input) || typeof input !== "object" || !Object.keys(input).length)
    throw new Error("The team roster must contain at least one member.");
  for (const [user, member] of Object.entries(input as Record<string, Member | null>)) {
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(user) || !member || typeof member.company !== "string" ||
      !/^[a-zA-Z0-9_-]{1,64}$/.test(member.company) ||
      !["planner", "driver"].includes(member.role))
      throw new Error("A team roster entry has an invalid account, company or role.");
  }
  return input;
}

process.umask(0o077);
const origin = required("LOADPLAN_ORIGIN");
const parsedOrigin = new URL(origin);
if (parsedOrigin.origin !== origin || parsedOrigin.protocol !== "https:")
  throw new Error("LOADPLAN_ORIGIN must be an HTTPS origin without a trailing slash.");
const proxyToken = required("LOADPLAN_PROXY_TOKEN");
if (!/^[0-9a-f]{64}$/i.test(proxyToken))
  throw new Error("LOADPLAN_PROXY_TOKEN must contain 64 hexadecimal characters.");
const roster = readRoster(required("LOADPLAN_ROSTER"));
const path = resolve(required("LOADPLAN_DATABASE"));
mkdirSync(dirname(path), { recursive: true });
const store = createTeamStore(path);
const port = Number(process.env.LOADPLAN_API_PORT ?? 5190);
if (!Number.isInteger(port) || port < 1024 || port > 65535)
  throw new Error("LOADPLAN_API_PORT must be 1024–65535.");
const server = createServer({
  requestTimeout: 15_000,
  headersTimeout: 10_000,
}, createTeamHandler({ store, roster, origin, proxyToken }));
server.listen(port, "127.0.0.1", () => console.log(`Team API listening at 127.0.0.1:${port}`));
for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.once(signal, () => server.close(() => store.close()));
