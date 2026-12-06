# Vehicles：车辆参数

`VehiclePanel.tsx`读取Plan.vehicle与参考车型，编辑尺寸、额定值、车牌、品牌、Logo并发应用回调。实车/预设类型见domain/types与seed；模型使用scene/models.ts。

预设不是实测车辆，品牌Logo不证明厂家认可。车板6.5×2.5m只是演示。新增车型需记录来源、净可装区、吊机侵占和载荷；缺失轴荷/吊装资料不显示已认证。

验证：`npm test`、`npm run build`，浏览器查车型切换、数值单位、模型比例、现有货物越界反馈及撤销。实车档案库属于P2。

车上有货时，改变车板、离地总高上限、额定载货量或吊臂配置会打开换车预览。规则集中在 `src/domain/vehicleChange.ts`，界面通过浏览器 Worker 计算。确认后车辆和布局作为一个历史记录提交。
