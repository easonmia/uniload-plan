# Maintainable Loading Workbench Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking. This document is a plan, not implementation evidence.

**Goal:** 在保留既有行为和客户方案的前提下，先拆开维护职责，再让每包货物的产品、客户、订单、尺寸和重量清楚一致。

**Architecture:** 使用现有React/TS/Three.js，按业务功能渐进拆分；领域规则保持纯函数，应用层集中处理事务与历史。清单、详情、3D与打印共用派生货包摘要，不另建第二份尺寸或重量状态。近期保持schema1与旧方案兼容，P2才设计完整企业实体与版本迁移。

**Tech Stack:** 现有React 19、TypeScript 5.7、Three.js、Vite、Vitest、CSS；使用原生CSS Modules，不增加状态库、后端或付费SDK。工具链安全升级是独立任务，按实时公告和兼容环境验证。

**Spec:** [本轮计划Note](../../notes/2026-11-05-optimization-note.md)、[架构说明](../../architecture.md)、[路线图P0/P1](../../roadmap.md)。用户已于2026-11-07批准并执行P0/P1；结果见 [执行验证](../../verification/2026-11-07-p0-p1.md)。

## Global Constraints

- 内部尺寸米、质量kg；尺寸展示包含垫木占位，单位切换不改变物理值。
- 默认英文，显式中文偏好保留；客户、产品名、订单号、地址和Note按原文显示。
- 兼容schema1、`loadplan.studio.v1`与原有可选字段；不静默重置、不删除用户方案。
- 保留手机／桌面、拖动、待装区、隐藏、现有观察和水平90°换向、智能双击及一步撤销。
- 新任意角度货包旋转／选角交互、路线、账号、收费和后端不进入本批。
- 原额定重量、碰撞、支撑和卸货约束不能因显示与结构重构被绕过；不提供运输安全认证。
- 同地址不同配送记录不合并；新信息缺失显示未填写／未知，不编造客户或订单。
- 当前100包、50条配送记录和50步历史保持；超限扩容另有性能与验证任务。
- 不自动提交或上传GitHub，不改旧目录，不在代码中加入真实客户资料或服务密钥。

## Review Focus

1. 没有客户／订单／SKU的旧JSON：原包ID、位置、隐藏、场地位置、Note和撤销仍保留，空信息可辨认。归Task3/4。
2. 相同地址与相同产品、不同订单的两包：摘要不能串单，重排序号更新但身份稳定。归Task4。
3. 实重null、估算null、实重0、估算有值：来源区分，null不伪装为0，合法数值0不被真假判断丢失。归Task3。
4. 正在拖动、表单未应用或上层隐藏时切换Tab／语言：不提交错误位置、不丢草稿、不取消物理支撑。归Task1/4。
5. 320px英文长订单号、100个紧靠包装：标签不遮住核心操作，能从清单定位同一包；密度切换不改业务数据。归Task4。

## 文件分配

| Task | 创建／移动 | 保留边界 |
| --- | --- | --- |
| 0 工具链安全 | `package.json / package-lock.json`、验证记录 | 与业务重构分批；不使用未核查的强制修复 |
| 1 状态和Tab | `src/app/tabs.ts`、`usePlanHistory.ts`、`usePlanStorage.ts`、`usePlanActions.ts`、`useExternalCargoDrag.ts`、`history.ts`、`history.test.ts`、`app/README.md` | App保留页面组合，domain规则不复制 |
| 2 样式和功能入口 | `src/styles/{tokens,base,layout,legacyPanels,print}.css`；`features/{cargo,inspector,delivery,vehicles,checks}/`及README | 每次迁一个面板；通用Controls暂保留兼容出口 |
| 3 摘要与兼容元数据 | `domain/packageSummary.ts / packageSummary.test.ts`；修改`types.ts / storage.ts`；新增`packageMetadata.test.ts` | 新增可选资料，不改变几何、状态或schema版本 |
| 4 信息展示闭环 | `features/cargo/{CargoPanel,CargoCard,AddPackageForm}.tsx`、`usePackageDraft.ts`、`CargoCard.module.css`；`features/inspector/PackageSummary.tsx`；`scene/packageLabel.ts / packageLabel.test.ts` | 详情／清单／场景／打印共用摘要，字符串显示不驱动业务计算 |

以上P0/P1文件已按职责实现，未预建P2空壳。Task2中具体移动的旧文件：`CargoList.tsx→features/cargo/CargoPanel.tsx`、`Inspector.tsx→features/inspector/InspectorPanel.tsx`、`DeliveryPanel.tsx→features/delivery/DeliveryPanel.tsx`、`VehiclePanel.tsx→features/vehicles/VehiclePanel.tsx`、`ChecksPanel.tsx→features/checks/ChecksPanel.tsx`。Task4再拆CargoPanel内部，不重复保留两套表单。

## Task 0: 工具链安全基线

**Files:** Modify `package.json / package-lock.json` only when the selected compatible fix is verified; update `docs/verification/2026-11-05-baseline.md` with a new dated entry.

**Interfaces:** 不改应用公开接口；产出可复现的Node/npm版本、依赖清单、测试／构建与审计结果。

- [x] 重新运行 `npm audit --json`，核对实际受影响版本、触发条件与上游修复；当前报告定位于Vitest工具链，不能只凭severity推断网页已经被攻击。
- [x] 确认受支持Node与修复版Vitest的engine要求；保留升级前lockfile与测试结果。必要的Node运行环境升级单独记录。
- [x] 只更新所需工具链并检查lockfile差异；不直接运行 `npm audit fix --force` 将整批不明主版本一起升级。
- [x] 执行现有35项断言、`npm run build`、`npm audit --json` 与 `npm audit --omit=dev --json`；检查相同断言仍执行，不能靠删测试通过。未解决公告须继续记录，不标安全通过。
- [x] 同步README运行环境和后续开发命令；整理本地diff，不自动提交或推送。

## Task 1: 状态、历史、存储和Tab分开

**Files:** Create Task1文件；Modify `src/App.tsx`；将双击辅助器断言迁到 `src/scene/doubleTapSession.test.ts`，保持测试语义。

**Interfaces:** `history.ts`定义 `PlanHistory={past:Plan[];present:Plan;future:Plan[]}`、`commitHistory(h:PlanHistory,next:Plan):PlanHistory`、`undoHistory(h:PlanHistory):PlanHistory`、`redoHistory(h:PlanHistory):PlanHistory`。限制50步，提交清空future，边界撤销返回原状态。Hook仅包裹纯历史函数与现有事务；`usePlanStorage(plan:Plan,onStatus:(status:'saved'|'failed')=>void):void`只处理持久化，不把本地化文案作为业务状态。`WorkspaceTab`为原5个稳定标识，桌面／手机共用。

- [x] 新建历史回归断言：`commit_keeps_last_50_entries`提交51次后past长50；`undo_redo_restores_complete_plan`保留隐藏、yard位置和Note；`new_commit_clears_future`；`empty_undo_is_noop`。
- [x] 运行 `npm test -- src/app/history.test.ts`，确认新增目标尚未实现时失败，再提取对应函数与Hook。
- [x] 提取历史、持久化、动作和外部拖入桥接；保留现有回调行为，不顺带改装载算法。智能动作一次提交整个result.plan；拖动预览不提交。
- [x] 在 `app/tabs.ts`统一Tab ID与文案键，手机／桌面共用；App仅组合与编排，不出现网络请求或几何细节实现。
- [ ] 运行全部测试和构建；浏览器检查旧方案刷新、保存失败提示、整组撤销、切换Tab与语言、拖动取消、隐藏上层阻挡。表单草稿不因新增Hook重置。
- [x] 更新 `src/README.md`、`app/README.md`与验证记录。每批只整理相关文件的可读格式，避免格式化整个仓库遮蔽实际变更。

## Task 2: 样式与面板按职责迁移

**Files:** Create Task2目录与README；Modify `src/styles.css / App.tsx`和实际面板导入。使用既有domain与i18n接口。

**Interfaces:** 面板最初保持旧props签名；短期旧组件可仅转发默认导出以保持引用，所有引用更新后删除转发，禁止维持两套状态／逻辑。样式统一使用tokens，新增业务组件用同目录CSS Modules。

- [ ] 先记录1280×900、390×844、320×740的英文界面与Tab入口；只使用脱敏测试方案。记录现有打印布局和选中状态。
- [x] 拆tokens、基础、布局、旧面板与打印样式，保持原选择器优先级、媒体查询顺序与视觉结果。`src/styles.css`改为明确顺序的样式入口。
- [x] 每次迁一个业务面板并修正引用、CSS和README；迁完一个即构建与相关UI回归，不同时迁所有面板并改行为。
- [x] 检查五个Tab在手机与桌面显示同一Plan；语言入口、单位输入、定位动作、拖入手柄可用，页面无横向溢出。
- [ ] 运行 `npm test`、`npm run build`，对比上述视口和打印。纯样式提取不新增机械镜像测试。
- [x] 更新真实目录图与改动入口；保留仍未迁移面板的legacy样式，后续随功能逐个移走。

## Task 3: 统一货包摘要与可选元数据

**Files:** Create `src/domain/packageSummary.ts / packageSummary.test.ts / packageMetadata.test.ts`；Modify `types.ts / storage.ts`与domain README。

**Interfaces:** 兼容扩展 `Cargo.productCode?:string`（trim后非空时不超过100字符）、`Lot.customerName?:string`（不超过200字符）；不改变现有 `Lot.orderRef?:string` 的100字符限制与记录ID。空白可选输入正规化为缺省，旧JSON允许缺省；导入不允许数字冒充字符串。

`buildPackageSummary(plan:Plan,cargoId:string):PackageSummary|null`从正式Plan派生；不存在ID返回null。`PackageSummary`包含 `id / productName / productCode:string|null / customerName:string|null / orderReference:string|null / deliveryId / deliveryName / stopNumber / outerSize:{length,width,height} / quantity / weight:{kg:number|null,source:'measured'|'estimated'|'unknown'} / status / hidden:boolean`。客户缺失返回null，不用地址或Lot名称猜客户；尺寸调用 `dimensions`；实重非null优先估算；序号从记录顺序派生，不存第二份。

- [x] 写摘要断言：6×0.8×(0.65+0.15)m包返回外高0.8；实重1000覆盖估算1560；实重0仍为measured；两项null为unknown且kg为null。
- [x] 写归属断言：同地址、不同客户与orderRef的两个记录不会串单；交换记录顺序只改变stopNumber，不变deliveryId和订单号；未知包ID返回null。
- [x] 写元数据断言：旧schema1可回读；含可选新字段导出→导入值保持；productCode 101字符、customerName 201字符或非字符串拒绝；输入Plan不被摘要函数改写。
- [x] 分别运行新增测试确认失败，再实现纯摘要和兼容校验；`parsePlan`不能偷偷清空元数据或改变位置。
- [x] 运行新增测试、全部既有断言、构建；JSON回读同时保留hidden、yard位置、Note、实重与估算以及订单参考号。
- [x] 更新domain README，写明本批是兼容资料增强，不是独立企业订单数据库，也不是schema2迁移。

## Task 4: 卡片、详情、场景与打印一致

**Files:** Create Task4组件及样式；Modify `features/delivery/DeliveryPanel.tsx`编辑客户名称、货包创建／详情编辑SKU；`scene/models.ts / TruckScene.tsx`与应用打印区使用摘要；同步 `i18n/messages.json`及模块README。

**Interfaces:** 消费Task3的 `PackageSummary`。`CargoCard`只读摘要并发出 `onSelect/onSmart/onToggle/onDragStart`意图；`AddPackageForm`生成完整待装包，经统一事务提交。`buildPackageLabel(summary:PackageSummary,density:'compact'|'detail'):string[]`返回标签行数组，不写Plan；实际文字翻译在展示边界完成，不把英文字符串作为规则输入。

- [x] 为标签写断言：compact包含包号、订单号或明确缺失标记、外尺寸和重量来源；unknown不是0；长订单号的显示截短保留完整详情来源；detail与compact引用同一个包与数值。
- [x] 运行 `npm test -- src/scene/packageLabel.test.ts`确认失败，再实现标签构建与必要的格式化数据；静态业务判定留在摘要，i18n负责系统词。
- [x] 拆卡片、创建表单与草稿Hook；增加SKU和客户字段，完整走创建→编辑→应用→撤销→导出／导入。不要把未应用草稿写进历史或localStorage。
- [x] 清单／选中详情醒目显示重量与来源、订单号、客户和配送序号；3D标签分密度，拥挤时可调密度但清单仍可定位。文字不要求摄影级模型，模型比例不因标签长度改变。
- [x] 打印区消费同一摘要，不能遗漏订单与实重来源。新增aria-label、空值和错误提示同时提供英中两种系统文案。
- [ ] 运行全部测试与构建；浏览器检查同地址多单、未知重量、100包标签密度、长英文订单号、320/390手机、隐藏、旧方案刷新、拖动和智能卸货一步撤销。真机未测就保留未测状态。
- [x] 更新cargo／inspector／delivery／scene／i18n README和路线图。只将实际完成任务打勾，保留下一阶段待办。

## 完成本批的验收证据

每个任务记录：修改文件、对应行为、测试命令与结果、浏览器案例和截图路径、未验证项。一次只推进可独立验收的一批。阶段结束时清点是否覆盖Review Focus五类案例；未知或未测事项继续保留。

执行补记：本批实现完成，原35项断言保留，最终49项通过。浏览器已测范围与未测打印/下载对话框、真机多指和完整指针取消矩阵分别见执行验证，不将任务勾选当作未测项已通过。原计划视口1280×900的精确高度未单独记录，实际使用1280宽与1440×1024。

本计划不要求为了每个小样式变化运行全部浏览器测试；按风险选择。但方案／历史／导入／装载规则变化必须保留有意义的回归验证。禁止通过删失败断言、放宽限制或隐藏错误来满足验收。

## 计划自检

- [x] 对照Note：产品信息、客户订单、桌面／手机、模块README、暂缓自由旋转均有对应任务。
- [x] 对照现状：拟议文件与现有文件分开，P1不宣称已有完整企业数据模型。
- [x] 接口一致：摘要名称与字段、Tab标识、尺寸语义、重量null和优先级一致。
- [x] 回归风险分配至Task1/3/4；每批有检查入口和文档更新。
- [x] 工具链安全公告单列首项；无后端、路线SDK、Git提交、推送或部署混入本批。

未勾选的综合验证项已部分执行，未测部分在执行记录明确保留；不代表对应功能未实现，也不将其标为全矩阵通过。
