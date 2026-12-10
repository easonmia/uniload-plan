# Cloudflare 团队版测试

这是**独立测试版**，不会替换现有的浏览器本地网页。一个 Worker 同时提供团队网页和 `/api/*`，D1 保存跨设备工作区。必须先把整个 Worker（包括预览网址）放到 Cloudflare Access 后面；API 还会验证 Access 签发的 JWT，并用已验证邮箱在私有人员表里查公司和角色。

## 本账户测试环境现状（2026-12-10）

已创建独立的 `uniload-team-pilot` Worker 与同名 D1，数据库已建 `workspaces`、`manifests` 表，Worker 的生产和预览网址均启用了 Cloudflare Access，`DB` 绑定也已设置。团队版已通过手动 GitHub Actions 工作流部署，原测试成员和新增邮箱均已登录并进入工作台。**跨设备共享保存、并发冲突、司机权限和数据保留尚未验证。**现有 `uniload-plan` 网站不受影响。操作和证据见[部署与成员验证笔记](PILOT-VERIFICATION.zh-CN.md)。

仓库根目录的 [`wrangler.pilot.jsonc`](../wrangler.pilot.jsonc) 是此 Cloudflare 账户**专用**配置，含 Worker 名、D1 ID、Access AUD 和团队域名等标识符，不含密钥或客户资料。其他账户应复制 `cloudflare/wrangler.example.jsonc` 并填写自己的值。人员名单必须作为 Cloudflare Secret `TEAM_ROSTER` 保存，禁止提交 Git。

Cloudflare Workers Builds 目前只接受用户所有的构建令牌，因此账户令牌 `CI/CD token for uniload-team-pilot` 不会出现在 Git 连接框。改用[独立的 GitHub Actions 测试部署流程](../.github/workflows/deploy-team-pilot.yml)：推送到 `codex/cloudflare-team-deploy` 只运行测试和 Wrangler dry run；真正部署必须从该分支手动启动工作流，并由令牌持有人把它存入私有仓库的 Actions Secret `CLOUDFLARE_PILOT_API_TOKEN`。首次手动部署已成功；令牌不得写入提交或聊天。[Cloudflare 对构建令牌的限制](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/#api-token)。

## 你的操作顺序

1. Cloudflare 控制台新建 D1 数据库 `uniload-team-pilot`，复制数据库 ID。
2. 本账户使用 `wrangler.pilot.jsonc`；其他账户把 `cloudflare/wrangler.example.jsonc` 复制到仓库根目录并命名 `wrangler.jsonc`，填入数据库 ID。后者不会上传 Git。
3. 用 Node 24 执行 `npm ci && npm run build:cloudflare`。安装或运行 Wrangler 4，例如 `npx wrangler@4 --version`。
4. 仅在表尚不存在时初始化：本账户用 `npx wrangler@4 d1 migrations apply uniload-team-pilot --remote --config wrangler.pilot.jsonc`。本账户的两张表已建立；先核对迁移记录，避免重复执行非幂等 SQL。
5. 部署应用代码前，先在 **Workers & Pages → uniload-team-pilot → Access** 保护**所有流量**（正式与预览），仅允许测试人员。本账户已经完成。先用无痕窗口确认未登录会被拦截。
6. 本账户执行 `npx wrangler@4 deploy --config wrangler.pilot.jsonc`，只部署独立测试 Worker。其他账户用自己的 `wrangler.jsonc` 执行 `npx wrangler@4 deploy`。
7. 在 **Zero Trust → Access → Applications** 取得该应用的 Audience (AUD)；记下你的团队域名，例如 `https://your-team.cloudflareaccess.com`。
8. 本账户的 `POLICY_AUD` 和 `TEAM_DOMAIN` 已在 `wrangler.pilot.jsonc`；其他账户须配置自己的值。再把私密变量 `TEAM_ROSTER` 设在 Worker 的设置里。人员表使用小写邮箱：`{"planner@example.com":{"company":"demo","role":"planner"},"driver@example.com":{"company":"demo","role":"driver"}}`。也可用 `npx wrangler@4 secret put TEAM_ROSTER --config wrangler.pilot.jsonc` 设置。若修改部署配置，再部署一次。

先用虚构订单测试：电脑保存后手机能看到；两位计划员同时修改会得到 409 冲突提示；司机只能看已发布清单；重新部署后 D1 数据仍在。每次改数据库结构前先执行 `npx wrangler@4 d1 export uniload-team-pilot --remote --config wrangler.pilot.jsonc --output ./backups/pilot.sql`，备份文件保存在 Git 之外，并先在独立数据库练习恢复。

**试用限制：**D1 单行不超过 2 MB，这版把工作区限制在 1.8 MB。Workers 免费版每次请求 CPU 为 10 ms，真实大单要先测性能。Access 登录和成员准入已验证；D1 跨设备读写、手机访问和其他团队验收项目尚未完成，之前不要放真实客户订单。

官方说明：[Worker Access](https://developers.cloudflare.com/workers/configuration/cloudflare-access/) · [D1 限额](https://developers.cloudflare.com/d1/platform/limits/) · [D1 迁移](https://developers.cloudflare.com/workers/wrangler/commands/d1/)
