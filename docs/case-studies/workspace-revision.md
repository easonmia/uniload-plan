# Protecting the saved load plan from a stale edit

[简体中文](workspace-revision.zh-CN.md)

[Watch the 44-second side-by-side demo](workspace-revision-demo.mp4). The two browser sessions use fictional data and English on-screen captions.

Two planners open the fictional project `conflict-demo` at revision 1. Planner A changes the title to **Morning load** and saves. Planner B still has revision 1 and submits **Afternoon load**. An unconditional save would overwrite A's changes.

| Action | Observed HTTP response | Stored result |
| --- | --- | --- |
| A and B each read the draft | 200 | Revision 1 · Conflict rehearsal |
| A saves revision 1 | 200 | Revision 2 · Morning load |
| B saves revision 1 | 409 Conflict | Revision 2 · Morning load |
| A reloads | 200 | Revision 2 · Morning load |

The table records a local HTTP rehearsal on 6 December 2026 with two fictional sign-ins and an isolated SQLite database. Anonymous requests received 401. The table records API observations. Browser clicks can be reproduced with the demo below.

## Run the three pieces of evidence

1. [Team rehearsal](../../examples/team-revision-demo/README.md). Open two browser sessions, reproduce the conflict, then refresh to verify the winning title. In the real team build, a rejected planner can export the unsaved draft.
2. [ASP.NET Core equivalent](../../examples/workspace-revision-dotnet/README.md). Run real HTTP checks for a stale save, invalid input and simultaneous requests. The C# sample uses a single-process lock. The Node server uses a SQLite statement constrained by company and revision.
3. [GitHub Actions workflow](../../.github/workflows/verify.yml). The Node job installs locked dependencies, runs the tests, and builds the local and team targets. A separate job runs the C# HTTP checks. Once the commit appears on GitHub, select **Actions → Verify portfolio examples** and match the run to the commit under review.

The [first successful CI run](https://github.com/easonmia/uniload-plan/actions/runs/47688242320) verified commit `dabbea1`. Both the Node tests and builds job and the .NET HTTP checks job passed.

## Trace the implementation

- [Team app](../../src/features/team/TeamPlanner.tsx) sends the loaded revision and surfaces a rejected save.
- [Team handler](../../server/teamServer.ts) unpacks and validates the workspace, scopes writes to the authenticated company and maps a stale save to 409.
- [SQLite store](../../server/teamStore.ts) compares and updates the revision atomically. [Regression test](../../server/teamServer.test.ts) asserts the persisted title and revision after the second save.
- [C# store](../../examples/workspace-revision-dotnet/WorkspaceApi/WorkspaceStore.cs) keeps the comparison and write inside one critical section. [HTTP tests](../../examples/workspace-revision-dotnet/WorkspaceApi.Checks/Program.cs) exercise an actual loopback server.

The team demo uses runtime-generated credentials, loopback HTTP and temporary data. The separate C# sample has an in-memory snapshot and binds to loopback. Production HTTPS, identity integration and a hosted deployment are outside this case.
