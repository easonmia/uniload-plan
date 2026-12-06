# 文档目录

先读根 [中文README](../README.zh-CN.md) 了解真实现状，再根据下面的入口定位。路径为仓库相对路径，便于GitHub浏览。

| 文档 | 用途 | 状态 |
| --- | --- | --- |
| [计划Note](notes/2026-11-05-optimization-note.md) | 本轮决策、用户要求、暂缓事项和资料缺口 | 本轮计划依据 |
| [架构说明](architecture.md) | 当前依赖、未来功能目录、Tab、样式及数据边界 | P0/P1现状与后续目标 |
| [阶段路线图](roadmap.md) | 全项目优化优先级、依赖和完成条件 | P0/P1已实现，P2–P5待开发 |
| [P0/P1实施计划](superpowers/plans/2026-11-05-maintainable-loading-workbench.md) | P0/P1文件、接口、任务、测试与验收 | 已执行，记录剩余验证边界 |
| [分层包装验证](verification/2026-11-07-timber-layers.md) | 已添加货包编辑、逐层数量、实际形状与支撑 | 实际证据 |
| [本轮验证](verification/2026-11-07-p0-p1.md) | 当前测试、审计、浏览器与取舍 | 实际证据 |
| [基线验证](verification/2026-11-05-baseline.md) | 迁入时运行过的命令和结果 | 检查后更新 |
| [GitHub说明](github-guide.md) | 本地检查、敏感数据、分支、上传和许可 | 操作说明，未执行上传 |
| [团队版部署](../deploy/README.zh-CN.md) | HTTPS、受邀账号、司机清单、持久化和恢复 | 本机已验，正式托管待验 |
| [网页候选版验收](verification/2026-11-15-web-release.md) | 测试、浏览器复演、权限和恢复证据 | 桌面及窄屏已验 |

模块说明：[app](../src/app/README.md)、[features](../src/features/README.md)、[源码](../src/README.md)、[UI组件](../src/components/README.md)、[领域规则](../src/domain/README.md)、[三维场景](../src/scene/README.md)、[语言](../src/i18n/README.md)。

## 文档维护规则

- 路线图只写目标与状态；验证记录只写实际检查结果。不要因为已有计划就标“已完成”。
- 新增业务模块时同一批补README：用途、公开接口、数据来源、关键规则、修改入口、验证命令、边界。
- README优先说明开发者需要怎样安全修改；不重复粘贴全部源码或每个HTML标签。
- 迁移后的文件入口变动同步根README、模块README和计划；避免文档仍指向已删除文件。
- 不把本地用户方案、私人地址、工作机绝对路径和凭证作为公开案例资料。
