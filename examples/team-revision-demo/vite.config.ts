import { randomBytes } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig } from "vite";
import { createTeamHandler } from "../../server/teamServer";
import { createTeamStore } from "../../server/teamStore";

const host = "127.0.0.1";
const port = 5193;
const authority = `${host}:${port}`;

export default defineConfig({
  build: { outDir: "dist-team" },
  preview: { host, port, strictPort: true },
  plugins: [{
    name: "uniload-loopback-team-demo",
    configurePreviewServer(server) {
      if (server.config.preview.host !== host || server.config.preview.port !== port) {
        throw new Error(`The demo must listen on ${authority}.`);
      }
      const password = randomBytes(12).toString("base64url");
      const proxyToken = randomBytes(32).toString("hex");
      const roster = {
        "planner-a": { company: "demo-company", role: "planner" },
        "planner-b": { company: "demo-company", role: "planner" },
      } as const;
      const accounts = new Map(Object.keys(roster).map(user => [
        "Basic " + Buffer.from(`${user}:${password}`).toString("base64"), user,
      ]));
      const directory = mkdtempSync(join(tmpdir(), "uniload-team-rehearsal-"));
      const store = createTeamStore(join(directory, "workspace.sqlite"));
      const handler = createTeamHandler({ store, roster, origin: `http://${authority}`, proxyToken });

      server.httpServer?.once("close", () => store.close());
      server.httpServer?.once("listening", () =>
        console.log(`Local demo accounts: planner-a / planner-b. Temporary password: ${password}`));

      server.middlewares.use((request, response, next) => {
        response.setHeader("Cache-Control", "no-store");
        if (request.headers.host !== authority) {
          response.writeHead(403).end();
          return;
        }
        const user = accounts.get(request.headers.authorization ?? "");
        if (!user) {
          response.writeHead(401, { "WWW-Authenticate": 'Basic realm="UniLoad local demo"' }).end();
          return;
        }
        if (!request.url?.startsWith("/api/")) {
          next();
          return;
        }
        request.headers["x-loadplan-user"] = user;
        request.headers["x-loadplan-proxy"] = proxyToken;
        delete request.headers.authorization;
        void handler(request, response);
      });
    },
  }],
});
