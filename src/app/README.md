# 应用状态与事务

| 文件                      | 接口与职责                                                             |
| ------------------------- | ---------------------------------------------------------------------- |
| `tabs.ts`                 | `WorkspaceTab`与稳定Tab元信息，桌面/手机共用                           |
| `history.ts`              | `commitHistory / undoHistory / redoHistory`，完整Plan快照，最多50步    |
| `usePlanHistory.ts`       | `plan / commit / undo / redo`；commit先checkedPlan，不复制几何规则     |
| `planPersistence.ts`      | `readSavedPlan / savePlan`；读取前保留原始备份；无效数据阻止覆盖       |
| `../features/projects/`  | 项目目录、订单列表、旧版方案迁移及浏览器保存 |
| `usePlanActions.ts`       | 放置、智能装卸、隐藏、尺寸、车型、顺序等应用动作，调用domain后一次提交 |
| `useExternalCargoDrag.ts` | 卡片指针捕获、拖动影子和SceneApi桥接                                   |
| `useManifestWidth.ts`     | 产品栏首选宽度320–600px；布局再按视口约束；拖边界或方向键±20px         |

## 状态边界

正式Plan可保存、验证、导出、撤销。选择、镜头、Tab、清单宽度是视图状态。创建表单与定位草稿不逐键写历史；配送编辑沿用原有逐次确认方式。智能处理结果的整组Plan一次提交。

浏览器存储键：方案`loadplan.studio.v1`；原始恢复副本`loadplan.backup.before-p0p1`；面板宽度`loadplan.manifestWidth`。语言/单位另有键。恢复副本首次成功保留后不覆盖；额度不足不影响读取有效旧方案。无效旧JSON使用示例显示但禁止自动覆盖，界面显示保存失败。

## 修改和验证

业务动作改此目录，几何改domain。不要在Hook内加入服务供应商或规则副本。新状态提取必须保持完整快照、50步边界、一次智能动作一次撤销。

```sh
npm test -- src/app/history.test.ts src/app/planPersistence.test.ts
npm run build
```

浏览器另查：旧方案刷新、草稿跨Tab、保存失败反馈、原始备份、手机布局、宽度调节。纯测试不覆盖实际浏览器存储配额和文件下载对话框。

编辑动作已委托`domain/prepareCargoEdit`，`apply(next,{weightReconfirmed?})`返回是否提交成功。拒绝改动不会推进历史；有效编辑仍完整Plan一次提交。
