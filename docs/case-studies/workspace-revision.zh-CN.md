# 并发保存案例

[English](workspace-revision.md)

[查看 44 秒左右同屏演示](workspace-revision-demo.mp4)。两个浏览器会话使用虚构数据，画面配有英文说明。

两位计划员打开同一个虚构项目 `conflict-demo`。A 保存后，版本从 1 变成 2。B 的标签页还停在版本 1，提交后收到 HTTP 409。服务器仍保存 A 写入的 **Morning load**。

1. [团队版双窗口演示](../../examples/team-revision-demo/README.md)提供启动、登录、保存和刷新核对步骤。测试账号和数据库都在本机临时生成。
2. [独立 C# 小样](../../examples/workspace-revision-dotnet/README.md)用 ASP.NET Core 重现同一行为。测试还核对无效标题不会改数据，以及两个同时提交的请求只有一个能成功。
3. [GitHub Actions](../../.github/workflows/verify.yml)在独立环境里运行 Node 测试、本机版与团队版构建，以及 C# HTTP 测试。到仓库的 Actions 页面可以核对对应提交的结果。

[首次通过的 GitHub Actions 记录](https://github.com/easonmia/uniload-plan/actions/runs/47688242320)对应提交 `dabbea1`。Node 测试、两种网页构建和 .NET HTTP 检查均通过。

面试时先展示 B 的冲突提示，再刷新 A，确认 **Morning load** 还在。然后指出 [SQLite 更新条件](../../server/teamStore.ts)如何把版本比对和写入放在同一次更新里。C# 小样用进程内锁保证同样的写入语义，重启时数据会重置。

2026 年 12 月 6 日已在本机用两个测试账号实际请求团队 API，观察到 A 返回 200、B 返回 409，最后读回版本 2。桌面双窗口点击步骤可按演示指南复现。
