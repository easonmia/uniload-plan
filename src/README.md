# 源码导航与修改入口

P0/P1已按职责拆分。当前结构与未来目标见 [架构](../docs/architecture.md)。

| 入口 | 当前职责 |
| --- | --- |
| `main.tsx` | React、语言Provider、根样式 |
| `App.tsx` | 页面组合、视图选择、导入与帮助入口；业务动作交app，规则交domain |
| [app](app/README.md) | 正式方案历史、持久化、动作、Tab、清单宽度与外部拖入 |
| [features](features/README.md) | Cargo、Inspector、Delivery、Vehicles、Checks、Import/Export |
| [components](components/README.md) | 通用Controls与单位边界 |
| [domain](domain/README.md) | 标准米/kg模型、几何、摘要、装卸和导入校验 |
| [scene](scene/README.md) | Three.js映射、标签、增量更新和指针交互 |
| [i18n](i18n/README.md) | 默认英文及英中文案 |
| `styles.css` / [styles](styles/README.md) | 顺序导入tokens、base、legacyPanels、layout、print；新卡片使用CSS Modules |

## 改动路径

产品字段：`types.ts → storage.ts → packageSummary.ts → cargo创建/inspector编辑 → 标签/打印/i18n`。同时验证导入回读与历史恢复。

客户与单号：`Lot.customerName/orderRef → DeliveryPanel → buildPackageSummary`，同地址不合并记录。完整实体分离留P2。

装卸：`domain`纯函数 → `app/usePlanActions`一次提交 → scene显示。镜头、选择、拖动预览不写正式坐标。双击辅助器测试已归scene。

`CargoList.tsx / Inspector.tsx / VehiclePanel.tsx / DeliveryPanel.tsx / ChecksPanel.tsx`旧components入口已迁走，勿复建第二套逻辑。共享Controls暂留原目录。

## 不变量

同一Plan驱动所有视图；米/kg为真值；外尺寸包含垫木；隐藏不卸货；每次确认动作一个历史事务。未应用草稿独立，保存失败可见，不把未知重量当0。
