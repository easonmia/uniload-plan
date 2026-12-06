# Invite-only LOADPLAN web beta

[简体中文](README.zh-CN.md) · [Warehouse pilot](../docs/pilot/README.md)

The local build keeps plans in the browser. The team build is a single-host deployment for an invited depot or a small group of companies. It stores each company's projects and published driver manifests in SQLite. Planner accounts share a workspace within their company. Driver accounts can read the current published manifests for their company.

## Build and configure

Use Node 24, a persistent disk and Caddy 2.11 or later. Build from the project directory.

```sh
npm ci
npm run check
npm run build:team
```

1. Set the DNS A record for a dedicated beta hostname to the server. Route ports 80 and 443 to Caddy. The included configuration binds IPv4 by default. Enable IPv6 on the proxy before adding an AAAA record. Keep the API and Caddy administration ports on loopback. Caddy handles certificate issuance and renewal. [Caddy HTTPS requirements](https://caddyserver.com/docs/automatic-https#hostname-requirements)
2. Place a copy of `roster.example.json` in a private directory outside the web root and replace the sample accounts. Give each person a unique username. Use the exact same names in the roster and authentication file. For each user, run `caddy hash-password --algorithm argon2id`, enter a unique password when prompted and save one `username hash` line in the private authentication file. [Caddy password hashing](https://caddyserver.com/docs/command-line#caddy-hash-password)
3. Give the two services the environment variables below. Use absolute paths readable by the relevant service account. Keep the database directory writable only by the API service. Generate a shared proxy token with `openssl rand -hex 32` and give it to both services. Store private settings in host-managed secrets or a permission-restricted environment file. Use a service manager to restart both processes after reboots. [Caddy service configuration](https://caddyserver.com/docs/running)

| Variable | Value |
| --- | --- |
| `LOADPLAN_SITE` and `LOADPLAN_ORIGIN` | The same HTTPS origin, with no path or trailing slash |
| `LOADPLAN_WEB_ROOT` | Absolute path to the built `dist-team` directory |
| `LOADPLAN_API_PORT` | Defaults to 5190 on loopback |
| `LOADPLAN_ROSTER` | Absolute path to the private account-to-company JSON |
| `LOADPLAN_AUTH_FILE` | Absolute path to the private username/hash file |
| `LOADPLAN_DATABASE` | SQLite file path on a persistent private disk |
| `LOADPLAN_PROXY_TOKEN` | 64 hexadecimal characters, shared only by Caddy and the API |

Run `npm run start:team` from the built project and test the proxy with `caddy validate --config deploy/Caddyfile` before running Caddy with that file. Use the service manager to reload or restart Caddy and restart the API when provisioning or removing accounts. Use separate browser profiles when testing planner and driver accounts because browsers cache HTTP Basic credentials.

The proxy applies authentication to the site, assets and API. It overwrites the identity headers and strips the browser Authorization header before forwarding. The API checks the proxy token, takes company and role from the roster, and checks the Origin on writes. The beta sends search engines a noindex directive.

## Operate and recover

- Planners choose **Save to team** to write the current workspace. A stale revision is rejected with HTTP 409. Download the current draft from **Projects → Workspace backup and restore** before reloading if you need to keep changes. Changes are applied one workspace revision at a time.
- Open **Delivery → Driver manifest → Publish to drivers** and confirm. The server blocks publication if there is no loaded package or the plan has a recorded loading error. The driver view lists the published snapshot until a planner republishes or retracts it. Drivers choose **Refresh manifests** to see a later publication.
- **Restore the previous version** rolls the workspace back one save and creates a new revision. Recheck any published manifests after a restore. A browser backup imported into the team build opens as a draft and becomes shared only after a planner saves it.
- Run `npm run backup:team -- /path/to/workspace.sqlite /private/backup/loadplan-YYYY-MM-DD.sqlite` on a schedule with a new destination filename. Keep encrypted copies outside the deployment host. To restore the full database, stop the API, move the database and its WAL/SHM sidecars together to a private recovery directory, copy the backup to the configured database path, adjust owner/mode, start the API and verify both roles. Secure the separate roster and authentication files in the host's secret backup process.

## Launch checks

- From another network, check the real hostname, certificate and HTTP redirect. Confirm unauthenticated requests to the page, assets and API return 401. Test planner, driver and a second company.
- Rehearse on physical phones. Verify Excel import, touch interactions, the driver view and saved PDF. Record how long the depot operator needs and compare package IDs with the paper handoff.
- Confirm who owns the data and backups, who may hand out accounts, who handles revocation, and who can access company-wide driver manifests. Verify the first off-host restore before bringing in live orders.
- Have the depot verify truck measurements, tare and axle limits, support, restraints and crane handling before using a simulated plan for a real departure. The left/right result is a footprint-based estimate.

This beta uses manually provisioned accounts, one service instance and manually saved workspaces. The public product site and search indexing, live road routing, customer ERP connectors, self-service billing and native desktop/mobile packages sit outside this deployment.
