# Two-planner team rehearsal

This local rehearsal uses the compiled team UI, the existing Node team handler and a fresh temporary SQLite database. The preview listens on `127.0.0.1:5193` only. Use fictional data. For a hosted HTTPS pilot, follow the [team deployment guide](../../deploy/README.md).

```sh
nvm use
npm ci
npm run build:team
npm run demo:team
```

Open [the local team page](http://127.0.0.1:5193/). The terminal prints a new shared demo password at each startup. Sign in as `planner-a` in a normal window and `planner-b` in a private window so the browser keeps their Basic Authentication sessions separate.

1. In A, create and save a project named **Conflict rehearsal**. Open B after that save so both accounts read the same revision.
2. In A, rename it to **Morning load** and save to the team.
3. In B, rename the still-open project to **Afternoon load** and save without reloading. Look for the conflict notice.
4. Refresh A. **Morning load** should still be the saved title. To keep B's unsaved changes, export its workspace draft before refreshing B.

Stop the command with Ctrl+C. Restarting opens a fresh demo database. The [server regression](../../server/teamServer.test.ts) checks the conflict status and the stored title. The [ASP.NET Core sample](../workspace-revision-dotnet/README.md) shows the same failure mode over HTTP.
