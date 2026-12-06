# 功能模块

| 目录                                   | 职责                                 |
| -------------------------------------- | ------------------------------------ |
| [cargo](cargo/README.md)               | 货包清单、搜索筛选、创建与草稿       |
| [inspector](inspector/README.md)       | 选中货包摘要、位置、参数、Note、动作 |
| [delivery](delivery/README.md)         | 客户/订单参考、地址、站序与沟通Note  |
| [vehicles](vehicles/README.md)         | 车型和车辆参数                       |
| [checks](checks/README.md)             | 展示规则问题与定位                   |
| [importExport](importExport/README.md) | 同源打印、恢复备份导出               |
| [team](team/README.md)                 | 团队工作区、司机清单及发布操作       |

组件读取方案和派生摘要，经工作台提交修改。Tab ID 统一在 app 层定义。团队请求和司机视图由 team 模块维护，业务规则由 domain 模块共用。
