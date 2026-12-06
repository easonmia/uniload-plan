# Team workspace · 团队工作区

`TeamApp` loads the authenticated role. `TeamPlanner` reuses the existing planner, requires an explicit team save, and preserves a local draft when a stale update is rejected. `DriverPortal` reads the company's published snapshots and uses the same manifest component as the planner preview. `ManifestPublication` handles publish and retract confirmation.

计划员页面沿用现有装车工作台。职责拆在工作区保存、司机端、发布控制和 API 客户端。未保存的团队修改保留在当前页面，可以下载备份。切换到司机角色只加载发布后的只读清单。打印与计划员预览使用同一清单内容组件。

[Server API](../../../server/README.md) · [团队部署](../../../deploy/README.zh-CN.md)
