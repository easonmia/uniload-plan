# Inspector：定位与编辑

`InspectorPanel.tsx`读取选中Cargo及Plan，维护未应用草稿；确认Apply交app校验。`PackageSummary.tsx`用草稿替换当前Cargo后调用同一`buildPackageSummary`，避免摘要显示旧值。SKU、尺寸、位置、重量、垫木与Note的修改入口在此。

桌面按需打开抽屉；关闭以hidden/inert保留挂载，未应用Note不因关闭或切语言丢失。切换选中包按原有草稿初始化行为处理，勿把上一包Note套给下一包。显式智能装卸按钮是手机替代双击入口。

坐标为车板米制位置；输入单位换算在Controls边界。应用动作、移走受压货包和撤销均交app/domain，界面不放宽支撑检查。

验证：`npm test`和`npm run build`；浏览器查应用/取消、关闭重开、切Tab/语言、选不同包、单位、智能动作及Undo。实重为空保留未知，不以0填充。

## 自由编辑与分层

名称、类型和数量置于明显位置；包装参数默认展开。木材可用共享TimberLayerEditor，启用后净宽/净高/总数派生并锁定独立输入；禁用后保留当下外尺寸，恢复独立编辑。SKU、订单归属、位置、垫木、实重和Note照常修改。包ID保持稳定。

物理草稿由domain/patchCargoDraft更新。未变化的blur不改草稿/质量；实际改形清旧质量，重新输入实重时标记weightReconfirmed。Apply先校验profile，调用返回boolean的app动作，失败显示内联信息。手机抽屉内容独立滚动，末尾字段不能被固定容器截断。
## Staging feedback

**Move to staging yard** reveals and brings the 3D workspace into view after the move succeeds. Visible packages are focused in the yard. A blocked move leaves the inspector in place and shows the reason. The change remains undoable.
