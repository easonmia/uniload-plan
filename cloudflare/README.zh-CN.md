# Cloudflare 团队版测试

这是**独立测试版**，不会替换现有的浏览器本地网页。一个 Worker 同时提供团队网页和 `/api/*`，D1 保存跨设备工作区。必须先把整个 Worker（包括预览网址）放到 Cloudflare Access 后面；API 还会验证 Access 签发的 JWT，并用已验证邮箱在私有人员表里查公司和角色。

## 你的操作顺序

1. Cloudflare 控制台新建 D1 数据库 `uniload-team-pilot`，复制数据库 ID。
2. 把 `cloudflare/wrangler.example.jsonc` 复制到仓库根目录并命名 `wrangler.jsonc`，填入数据库 ID。这个本机配置不会上传 Git。
3. 用 Node 24 执行 `npm ci && npm run build:cloudflare`。安装或运行 Wrangler 4，例如 `npx wrangler@4 --version`。
4. 初始化数据库：`npx wrangler@4 d1 migrations apply uniload-team-pilot --remote`。
5. 执行 `npx wrangler@4 deploy`，只部署独立测试 Worker。
6. 进入 **Workers & Pages → uniload-team-pilot → Access**，选择保护**所有流量**（正式与预览），仅允许测试人员。先用无痕窗口确认未登录会被拦截。
7. 在 **Zero Trust → Access → Applications** 取得该应用的 Audience (AUD)；记下你的团队域名，例如 `https://your-team.cloudflareaccess.com`。
8. 在 Worker 的设置里配置 `POLICY_AUD` 和 `TEAM_DOMAIN`，以及私密变量 `TEAM_ROSTER`。人员表使用小写邮箱：`{"planner@example.com":{"company":"demo","role":"planner"},"driver@example.com":{"company":"demo","role":"driver"}}`。私密变量可用 `npx wrangler@4 secret put TEAM_ROSTER` 设置。若修改本机部署配置，再部署一次。

先用虚构订单测试：电脑保存后手机能看到；两位计划员同时修改会得到 409 冲突提示；司机只能看已发布清单；重新部署后 D1 数据仍在。每次改数据库结构前先执行 `npx wrangler@4 d1 export uniload-team-pilot --remote --output ./backups/pilot.sql`，备份文件保存在 Git 之外，并先在独立数据库练习恢复。

**试用限制：**D1 单行不超过 2 MB，这版把工作区限制在 1.8 MB。Workers 免费版每次请求 CPU 为 10 ms，真实大单要先测性能。当前代码仅完成本地适配与测试，尚未验证你的 Cloudflare 账户、Access、D1 远端和手机跨设备访问；未完成前不要放真实客户订单。

官方说明：[Worker Access](https://developers.cloudflare.com/workers/configuration/cloudflare-access/) · [D1 限额](https://developers.cloudflare.com/d1/platform/limits/) · [D1 迁移](https://developers.cloudflare.com/workers/wrangler/commands/d1/)
