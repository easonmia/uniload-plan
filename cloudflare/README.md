# Cloudflare team pilot

This is an isolated trial for the team app. It does not replace the public browser-local site. The Worker serves the team frontend and `/api/*` from one origin, uses D1 for shared workspaces, and requires a Cloudflare Access application protecting **all traffic** to this Worker. The API also verifies Access's signed JWT and maps its email to a private roster.

## This account's pilot status (2026-12-10)

The separate `uniload-team-pilot` Worker and D1 database exist. The `workspaces` and `manifests` tables, `DB` binding, and Access protection for production and preview URLs are configured. The team app was deployed by a manual GitHub Actions run. Both the original pilot member and an additional email signed in and reached the workspace. **Cross-device shared saves, concurrent conflict handling, driver permissions and data persistence are still unverified.** The existing `uniload-plan` site is unaffected. See the [deployment and member verification note](PILOT-VERIFICATION.md).

The root [`wrangler.pilot.jsonc`](../wrangler.pilot.jsonc) is specific to this Cloudflare account. Its Worker name, D1 ID, Access audience, and team domain are identifiers, not credentials. Never commit a real `TEAM_ROSTER` or customer order. Other accounts should copy and fill `cloudflare/wrangler.example.jsonc` instead.

Cloudflare Workers Builds currently accepts user-owned build tokens, so the account-owned `CI/CD token for uniload-team-pilot` cannot be selected in its Git connection form. We use [the separate GitHub Actions pilot workflow](../.github/workflows/deploy-team-pilot.yml) instead. A push to `codex/cloudflare-team-deploy` only tests and performs a Wrangler dry run; actual deployment requires a manual workflow run from that branch and the `CLOUDFLARE_PILOT_API_TOKEN` GitHub Actions secret. The first manual deployment succeeded. The token must be entered by its owner in the private repository settings, never in a commit or chat. [Cloudflare's build token limitation](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/#api-token).

## Before deployment

1. Create a separate D1 database named `uniload-team-pilot` in Cloudflare. Copy its database ID.
2. In this account use `wrangler.pilot.jsonc`. In other accounts, copy `cloudflare/wrangler.example.jsonc` to root `wrangler.jsonc` and replace `REPLACE_WITH_D1_DATABASE_ID`; the copy is ignored by Git.
3. Build with Node 24: `npm ci && npm run build:cloudflare`. Install or run Wrangler 4 on your machine (for example `npx wrangler@4 --version`).
4. Apply the schema if the tables do not already exist: `npx wrangler@4 d1 migrations apply uniload-team-pilot --remote --config wrangler.pilot.jsonc` in this account. Its two tables already exist; do not rerun a non-idempotent migration without checking the migration state.
5. Before deploying app code, in **Workers & Pages → uniload-team-pilot → Access**, protect **all traffic** (production and preview) and allow only pilot users. This account has already done so. Test that the Worker URL redirects an anonymous browser to Access.
6. In this account deploy **only the separate trial Worker** with `npx wrangler@4 deploy --config wrangler.pilot.jsonc`. Other accounts use their own `wrangler.jsonc` and `npx wrangler@4 deploy`.
7. In **Zero Trust → Access → Applications**, copy this Worker's Application Audience (AUD) tag and note the Cloudflare One team domain, e.g. `https://your-team.cloudflareaccess.com`.
8. This account's `POLICY_AUD` and `TEAM_DOMAIN` are in `wrangler.pilot.jsonc`; other accounts must supply their own. Set `TEAM_ROSTER` as a Worker secret with lower-case verified email addresses, for example `{"planner@example.com":{"company":"demo","role":"planner"},"driver@example.com":{"company":"demo","role":"driver"}}`. You may use Worker Settings or `npx wrangler@4 secret put TEAM_ROSTER --config wrangler.pilot.jsonc`. Redeploy if changing the deployment config.

The Worker fails closed if Access token, audience, issuer, email, roster or Origin does not match. Never put a real roster, API token, database dump or customer order in Git. Do not use a public/unprotected Worker for team trials, including preview URLs.

## Trial checks

- Anonymous: blocked by Access and API returns `401` without a signed JWT.
- Planner A saves a fictional workspace; planner B sees it on another browser/device.
- Planner B saves an old revision and receives `409`, then reloads rather than overwriting A.
- Driver sees published manifests, cannot read the workspace or modify it.
- Restart/redeploy the Worker and confirm the D1 data remains.
- Before each schema change, export a D1 backup with `npx wrangler@4 d1 export uniload-team-pilot --remote --config wrangler.pilot.jsonc --output ./backups/pilot.sql` and keep it outside Git. Cloudflare D1 Time Travel is another recovery option; rehearse restoring in a separate database first.

Cloudflare's D1 limit is 2 MB for a string/row, so this trial caps workspaces at 1.8 MB. Large real orders and Worker Free's 10 ms CPU limit need live performance checks before customer use. The Worker is deliberately separate from the existing Node + SQLite team server. Do not switch the production site or merge a PR merely because local tests pass.

Official docs: [Worker Access](https://developers.cloudflare.com/workers/configuration/cloudflare-access/), [Access JWT validation](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/), [D1 migrations](https://developers.cloudflare.com/workers/wrangler/commands/d1/), [D1 limits](https://developers.cloudflare.com/d1/platform/limits/).
