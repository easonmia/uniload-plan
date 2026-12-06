# Delivery：配送记录与订单资料

`DeliveryPanel.tsx` 展示停靠站、调整站序。`DeliveryOrderCard.tsx` 编辑同址订单的归站、客户、地址和 Note。变更经工作台历史记录提交。

货包通过 Lot ID 归属订单。可选 `stopId` 通过显式选择将地址文字一致的订单归到同一站。归站比较会忽略大小写和多余空格。修改地址会拆出该订单。装载、卸货、标签和司机清单都从 `deliveryStops.ts` 得到站序。

The optional `stopId` groups a visit. Each order keeps its own ID, packages and notes. Use `deliveryStops.ts` for the shared sequence and `delivery.ts` for unloading and reorder actions.

运行 `npm test -- src/domain/deliveryStops.test.ts src/domain/pilotWorkflow.test.ts`。浏览器用 [三单试点](../../../docs/pilot/README.zh-CN.md) 核对实际操作。
