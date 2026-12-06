# Workspace revision API in ASP.NET Core

This small .NET 10 application reproduces the same stale-write protection as the UniLoad Plan team workspace. It uses a fictional title and a process-local store. The main product keeps its existing Node and SQLite implementation.

| Request | Body | Result |
| --- | --- | --- |
| `GET /workspace` | None | Initially returns revision 1 and `Conflict rehearsal`. |
| `PUT /workspace` | `{"revision":1,"title":"Morning load"}` | Returns 200 and revision 2. |
| `PUT /workspace` | `{"revision":1,"title":"Afternoon load"}` | Returns 409. A subsequent read still returns `Morning load`. |

Run the real HTTP checks from the repository root:

```sh
dotnet run --project examples/workspace-revision-dotnet/WorkspaceApi.Checks --configuration Release
```

The checks start Kestrel on an ephemeral loopback port. They verify the stale write, an invalid title, and two simultaneous requests using the same revision. The second case confirms that a rejected request leaves the snapshot untouched.

To try the API manually:

```sh
dotnet run --project examples/workspace-revision-dotnet/WorkspaceApi
```

Then use another terminal:

```sh
curl -s http://127.0.0.1:5192/workspace
curl -i -X PUT http://127.0.0.1:5192/workspace -H 'Content-Type: application/json' -d '{"revision":1,"title":"Morning load"}'
curl -i -X PUT http://127.0.0.1:5192/workspace -H 'Content-Type: application/json' -d '{"revision":1,"title":"Afternoon load"}'
curl -s http://127.0.0.1:5192/workspace
```

[WorkspaceStore.cs](WorkspaceApi/WorkspaceStore.cs) compares the revision and updates the snapshot under one lock. The [production-shaped Node/SQLite example](../../server/teamStore.ts) does that comparison inside a parameterised UPDATE. The C# sample resets at restart and has no user, tenant or persistence layer. Both are covered by the repository [CI workflow](../../.github/workflows/verify.yml).
