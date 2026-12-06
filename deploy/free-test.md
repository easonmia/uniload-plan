# UniLoad Plan free test · 免费测试

This release uses the browser-local application. Each browser saves its own workspace. Export a workspace backup before clearing browser storage or moving to another device. The shared company workspace and published driver portal use the separate team service.

免费测试使用浏览器保存方案的版本。每台手机、每个浏览器都有自己的工作区。测试 Excel 导入、分包、装车、逐站预演和打印时可使用附带样表。换设备前从「项目 → 工作区备份与恢复」下载全部项目，在目标设备恢复。

## Publish with Cloudflare Pages

1. Sign in at the Cloudflare dashboard and open **Workers & Pages**.
2. Choose **Create application**, then the **Pages** option for uploading existing assets. Select **Drag and drop**.
3. Use `uniload-plan-test` as the requested project name if available. Upload `output/free-test/uniload-plan-test.zip`.
4. Review the selected files and deploy. Copy the HTTPS address returned by Cloudflare.
5. Open that address on a computer and phone. Try the three-order pilot, reload to check saved projects, and download a workspace backup.

Cloudflare provides a `pages.dev` address. The actual name is assigned during creation. Direct Upload supports a ZIP archive with `index.html` at its root. A later Git-integrated deployment uses a new Pages project. [Official Direct Upload guide](https://developers.cloudflare.com/pages/get-started/direct-upload/)

## 中文操作

1. 在 Cloudflare 登录或注册账号，进入 **Workers & Pages**。
2. 点 **Create application**，选择 **Pages** 的 **Drag and drop** 上传入口。
3. 项目名称优先填 `uniload-plan-test`，上传 `output/free-test/uniload-plan-test.zip`。
4. 核对文件后发布，并复制平台返回的 HTTPS 网址。
5. 电脑和手机都用这个网址打开，导入三单样表、分包、装车、查看清单。刷新后检查方案，再下载备份。

The ZIP contains built website assets and fictional sample workbooks. The packaging command adds a noindex response header and basic browser security headers. It does not add site authentication. Anyone with the URL can open the application, while imported workspaces stay in their own browser.

发布包包含网页资源和模拟样表。测试网址可由知道链接的人打开，`noindex` 只用于限制搜索收录。导入的订单保存在操作者当前浏览器，平台可收到正常的网站访问请求。本站的团队登录和共享数据库需单独部署。

## Build a new package

Use Node 24 and run `npm run check`. Zip the contents of `dist`, with `index.html` at the ZIP root. Copy the headers from `free-test-headers` to `_headers` inside the archive. Replacing an existing deployment at the same address lets that browser retain its workspace.
