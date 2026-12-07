# Cloudflare team pilot

This is an isolated trial for the team app. It does not replace the public browser-local site. The Worker serves the team frontend and `/api/*` from one origin, uses D1 for shared workspaces, and requires a Cloudflare Access application protecting **all traffic** to this Worker. The API also verifies Access's signed JWT and maps its email to a private roster.

## Before deployment

1. Create a separate D1 database named `uniload-team-pilot` in Cloudflare. Copy its database ID.
2. Copy `cloudflare/wrangler.example.jsonc` to root `wrangler.jsonc`. Replace `REPLACE_WITH_D1_DATABASE_ID`. This file is ignored by Git so that each account can use its own binding.
3. Build with Node 24: `npm ci && npm run build:cloudflare`. Install or run Wrangler 4 on your machine (for example `npx wrangler@4 --version`).
4. Apply the schema: `npx wrangler@4 d1 migrations apply uniload-team-pilot --remote`.
5. Deploy **only the separate trial Worker**: `npx wrangler@4 deploy`.
6. In **Workers & Pages → uniload-team-pilot → Access**, protect **all traffic** (production and preview) and allow only the pilot users. Test that the Worker URL redirects an anonymous browser to Access before sharing it.
7. In **Zero Trust → Access → Applications**, copy this Worker's Application Audience (AUD) tag and note the Cloudflare One team domain, e.g. `https://your-team.cloudflareaccess.com`.
8. Set Worker environment variables `POLICY_AUD`, `TEAM_DOMAIN` and secret `TEAM_ROSTER`. `TEAM_ROSTER` is JSON of lower-case verified email addresses, for example `{"planner@example.com":{"company":"demo","role":"planner"},"driver@example.com":{"company":"demo","role":"driver"}}`. Set the secret with `npx wrangler@4 secret put TEAM_ROSTER`; set the two environment variables in Worker Settings or in local ignored `wrangler.jsonc`. Redeploy if changing local configuration.

The Worker fails closed if Access token, audience, issuer, email, roster or Origin does not match. Never put a real roster, API token, database dump or customer order in Git. Do not use a public/unprotected Worker for team trials, including preview URLs.

## Trial checks

- Anonymous: blocked by Access and API returns `401` without a signed JWT.
- Planner A saves a fictional workspace; planner B sees it on another browser/device.
- Planner B saves an old revision and receives `409`, then reloads rather than overwriting A.
- Driver sees published manifests, cannot read the workspace or modify it.
- Restart/redeploy the Worker and confirm the D1 data remains.
- Before each schema change, export a D1 backup with `npx wrangler@4 d1 export uniload-team-pilot --remote --output ./backups/pilot.sql` and keep it outside Git. Cloudflare D1 Time Travel is another recovery option; rehearse restoring in a separate database first.

Cloudflare's D1 limit is 2 MB for a string/row, so this trial caps workspaces at 1.8 MB. Large real orders and Worker Free's 10 ms CPU limit need live performance checks before customer use. The Worker is deliberately separate from the existing Node + SQLite team server. Do not switch the production site or merge a PR merely because local tests pass.

Official docs: [Worker Access](https://developers.cloudflare.com/workers/configuration/cloudflare-access/), [Access JWT validation](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/), [D1 migrations](https://developers.cloudflare.com/workers/wrangler/commands/d1/), [D1 limits](https://developers.cloudflare.com/d1/platform/limits/).
