# Team API · 团队服务

Use the team build behind the configured Caddy proxy. The service binds to loopback, uses the supplied roster for company and role, and writes through SQLite with prepared statements. The browser sends confirmed workspace data to this service only in the team build. [English deployment](../deploy/README.md) · [中文部署](../deploy/README.zh-CN.md)

团队服务只监听本机。代理验证账号，服务按名单确认所属公司和角色。数据库按公司保存工作区及已发布清单。写请求需来自部署的 HTTPS 地址，并以当前版本为依据。

| Endpoint | Access | Request |
| --- | --- | --- |
| `GET /api/session` | Planner or driver | Returns the authenticated company and role |
| `GET /api/workspace` | Planner | Returns the workspace or null, with its revision |
| `PUT /api/workspace` | Planner | `{ workspace, revision }` with a schema 1 workspace envelope |
| `POST /api/workspace/previous` | Planner | `{ revision }` |
| `GET /api/manifests` | Planner or driver | Returns the company's current publications |
| `POST /api/manifests` | Planner | `{ projectId, revision }` |
| `DELETE /api/manifests` | Planner | `{ projectId, publishedAt }` from the loaded snapshot |

`teamServer.ts` owns access, validation and response codes. `teamStore.ts` owns revision-checked writes and company-scoped storage. `backup.ts` creates a consistent database copy through SQLite's backup API. Keep external order integrations behind a separately scoped credential and validate their import with the existing order model.

测试运行 `npm test -- server/teamServer.test.ts`。覆盖跨公司访问、只读权限、冲突、发布范围和数据库恢复。
