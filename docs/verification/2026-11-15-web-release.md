# LOADPLAN 网页候选版验收 · Web release verification

新西兰时间 2026-11-15。使用仓库附带的三单样表和虚构团队账号演练。

## 浏览器操作 · Browser

| 操作 | 观察结果 |
| --- | --- |
| 导入三张订单 | 样表读取四行，三行可分包，一行待补。确认后自动显示 WP-103 的待补托盘。录入 1.2 × 0.8 × 0.42 m、176 kg 后可以分成四包。 |
| 装车 | 四包均装入。合计 413 kg，含三包估算和一包模拟实重。出发左右 216.5 / 196.5 kg，差 4.8%。 |
| 同址归站 | WP-101 和 WP-102 保留独立包号并归到第 1 站。逐站模拟在本站显示两包可卸，余两包左右为 144 / 88 kg，差 24.1%。司机清单中共有两站、三单和四包。 |
| 手机尺寸定位 | 390 × 844 浏览器视口无横向溢出。点「定位」后看到高亮包号和尺寸。点「返回货物」回到触发定位的货包。 |
| 本机工作区备份 | 从界面下载 JSON，核对两个项目、文件夹、当前项目、三张订单、四包和共享站次。恢复逻辑通过文件解析、前置副本、并发及配额测试。 |
| 团队界面 | 用同一份虚构方案打开计划员页面及手机宽度司机页面。计划员显示共享保存状态、重新发布和撤回。司机只显示两站三单清单和打印入口。 |

[同址卸货预演](../screenshots/16-grouped-stops.jpg) · [本机司机清单](../screenshots/17-driver-manifest.jpg) · [工作区备份](../screenshots/18-workspace-backup.jpg) · [手机宽度定位](../screenshots/19-mobile-locate.jpg) · [计划员发布](../screenshots/20-team-planner.jpg) · [团队司机页](../screenshots/21-team-driver-mobile.jpg)

## 构建及服务 · Build and service

- Node 24.22.2 下通过 29 个测试文件的 106 项测试。本机版、团队前端和 Node 服务均完成生产构建。npm 依赖审计返回 0 项漏洞。
- Caddy 2.11.9 在回环地址验证配置。使用显式信任的测试根证书验证 HTTPS 与 HTTP 308 跳转。页面、样表和 API 匿名请求返回 401。
- 验证司机访问草稿和伪造身份返回 403，旧版本保存返回 409，另一家公司读不到该工作区或发布记录。计划员发布后司机读取同一份两站三单清单。越出车板的货包使发布返回 422。已验证恢复上一版本、撤回、重新发布和生成在线数据库备份。打开备份后 `PRAGMA integrity_check` 返回 `ok`。
- 团队界面的 Chrome 演练通过仅限回环地址的测试转发连接同一 HTTPS 服务。真机浏览器、正式域名、实际 PDF 出纸和仓库同事的实测耗时待验证。
- Three.js 按需加载，构建报告约 513 kB 的压缩前 JS 分块提示。实际启动速度和连续触控需用内测手机测量。

The browser rehearsal loaded four fictional packages across two visits. Local TLS tests covered authentication, separate company data, stale writes, manifest publication and SQLite recovery. The physical-phone trial and hosted launch checks remain pending. [Deployment guide](../../deploy/README.md)
