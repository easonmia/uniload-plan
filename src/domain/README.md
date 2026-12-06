# 领域数据与装载规则

## 当前文件

| 文件 | 职责与关键入口 |
| --- | --- |
| `types.ts` | `Plan / Vehicle / Cargo / Lot`；当前schema为1，`Lot`兼有配送记录与订单参考号 |
| `geometry.ts` | `dimensions / validatePlacement / settleHeight / unloadBlockers / suggestPlacement / assessPlan / weightSummary` |
| `smartHandling.ts` | `smartHandle(plan,id)`返回不可变完整结果；调用方一次提交，支持整组撤销 |
| `yard.ts` | 待装区尺寸、空位分配、包装编辑及车板／场地转移 |
| `delivery.ts` | 稳定配送ID、颜色、顺序、下一包卸货和删除约束 |
| `storage.ts` | `parsePlan / checkedPlan`；JSON结构、边界与引用检查，不负责浏览器读写 |
| `packageSummary.ts` | `buildPackageSummary`：同源尺寸、归属和measured/estimated/unknown质量；展示格式化 |
| `units.ts` | 统一尺寸与质量单位换算 |
| `seed.ts` | 五包装演示方案，不是用户实单 |

## 坐标与状态

- 左右：站在车尾，面向车头。X从车板左边起，Z从前端起，Y从车板面起。
- 内部单位：米、kg。`Cargo.height`为货品净包高，`dimensions()`叠加垫木高度得到外包占位；不要重复加垫木。
- `loaded / staged / unloaded`是装载状态；`hidden`是显示状态。隐藏仍参与碰撞、支撑、重量和装卸依赖。
- `weightKg`为录入的整包实重，`estimatedKg`为估算，`null`为未知。实重优先；不能把估算冒充已确认实重。
- `rotated`当前只表达水平90°换向；不是通用三轴旋转。新的任意角度／翻转方案暂缓。

## 已有规则与局限

外接长方体碰撞、范围、支撑投影与卸货阻挡检查；智能候选位置要求完整投影支撑，并拒绝已知超额实重和逆配送叠放。候选搜索不是全局最优算法；找不到候选不证明不存在任何排法。不同入口应逐步统一规则入口，不能把目前所有手动、自动路径都宣称为同一完整求解器。

当前导入上限：2MB、100包、50条配送记录，ID不可重复、货包须引用有效记录、尺寸有限且有效、数量为正整数；以 `storage.ts` 为精确参数来源。更改限制须同时检查待装区分配、交互性能和历史容量。

当前只计算参考重量汇总和横向重心，不计算各轴反力、动态侧倾、木材／板材承压、绑扎和吊机能力。缺少数据应标待核验，不显示安全通过。

## 演示尺寸

- 车板6.5×2.5m为参考；载货量未知。
- L1-A/B：104根，100×50mm名义规格，长6m，净包宽800mm、高650mm，另加示例150mm垫木。
- L2-A：48根，参考刨光240×45mm，4根×12层，长6m，净包960×540mm。
- L2-B/C：每包5片2400×1200×17mm，净高85mm，另加示例150mm垫木；两包沿长度前后紧靠。
- 上层落在各自真实支撑高度，不用虚构同高或额外空隙修饰画面。
- 木材500kg/m³、plywood593kg/m³是密度参考；估算不含垫木／绑扎，不能视为整包实重。垫木截面、数量和支撑位置仍需实测核验。

来源：[Pukepine包装表](https://www.pukepine.co.nz/wp-content/uploads/2023/09/Packet-Table_compressed.pdf)、[CHH Plywood资料](https://chhply.co.nz/assets/CHHPlyEPDCurrent.pdf)、[辐射松参考](https://www.halswelltimber.co.nz/timber-species/radiata/)、[NZTA装载资料](https://www.nzta.govt.nz/vehicles/choosing-the-right-vehicle/choosing-and-operating-a-heavy-vehicle/safe-loading)。这些是既有示例来源，不是本轮对真实车辆的重新认证。

## 修改与测试

```sh
npm test -- src/domain/geometry.test.ts src/domain/expansion.test.ts src/domain/smartHandling.test.ts
```

保护：原方案不被纯函数改写、隐藏上层仍阻挡、失败装载原位保留、智能动作整组撤销、未知重量不等于0、同地址不同ID不合并、米制真值不随单位切换变化。

## P1兼容资料

schema1增加可选`Cargo.productCode`（100字符）和`Lot.customerName`（200字符），保留`Lot.orderRef`（100字符）。导入拒绝错误类型或超限；可选SKU/客户空白正规化为缺省，Note原文不裁剪。摘要按稳定Lot ID解析，排序只改变stopNumber；实重0仍属于measured，null才是未知。UI编辑过程允许未完成文本，不逐键裁剪输入。

这是兼容增强，不是schema2或完整企业订单实体。`packageMetadata.test.ts`覆盖旧方案、字段回读与错误输入；`packageSummary.test.ts`覆盖外高、来源优先级和同址多单。

## 木材分层与编辑事务

`timberLayers.ts`：可选`Cargo.layerCounts`按底→顶排列；`timberLayerFacts`派生quantity、最大净宽、净高和实际材积；`uniformTimberLayers`转换旧均匀排法，超限抛错而不截断。最多100层、每层1000根，外尺寸仍受30m导入上限。仅timber可有分层字段；schema1旧包无此字段继续使用独立外尺寸。新JSON中的总数/尺寸/每层最大数必须与profile一致，否则拒绝。

`cargoEdit.ts`：`prepareCargoEdit`统一验证编辑、下层阻挡、过期质量和待装区重排。层数/分布即使不改最大包围盒，也算实物变更；被上方压住时阻止改变。`patchCargoDraft`保留未变数值的原草稿，避免blur和单位浮点转换误清实重。修改实物后清旧实重，`weightReconfirmed`允许本次重新测量的值；移动位置本身不改质量。

`timberSupportRect`提供顶/底承托投影，转向时一起变换。顶层按实际根数宽度；有垫木时底部沿用垫木外宽。外包碰撞仍保守，不利用空肩部嵌套；包内上宽下窄显示复核提醒，不视为承压认证。分层估重用实际木材材积×500kg/m³示例密度，排除空肩部和垫木。

测试：`npm test -- src/domain/timberLayers.test.ts src/domain/cargoEdit.test.ts`。

## Excel 分包与整车左右配重

- `orderImport.ts` 解析及校验 XLSX 源行，保留件数、单位与来源。`orderPacking.ts` 读取已确认且未用完的订单行，计算同 SKU 居中分层的草案。预览会扣除已有包装与配送记录占用的名额。应用用 `appendOrderPackage` 复用或建立配送记录，整批由 App 提交一次。
- `autoLoading.ts` 管理装车候选与左右重量估算。预先装好的货物保持原位置。平衡搜索使用整车已知质量、允许的车板位置、支撑与卸货顺序。候选包含按重量及长包优先的有限策略，按装入件数、左右差和摆放高度挑选。
- `Plan.balanceTargetPct` 为 schema 1 可选字段，缺省 10%。质量按跨中心线的横向比例估算。目标用于候选排序及提醒。实测轴荷、承压与吊装仍需现场复核。
- 回归入口为 `npm test -- src/domain/autoLoading.test.ts src/domain/orderPacking.test.ts`。
