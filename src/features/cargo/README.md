# Cargo：清单与创建

| 文件                                   | 修改入口                                                    |
| -------------------------------------- | ----------------------------------------------------------- |
| `CargoPanel.tsx`                       | 清单组合、搜索、订单/状态过滤、添加窗口；隐藏Tab仍保留挂载  |
| `CargoCard.tsx / CargoCard.module.css` | 同源摘要、质量来源、选中/双击/隐藏/拖动/详情意图            |
| `AddPackageForm.tsx`                   | 原生dialog、产品与包装输入、外尺寸预览、内联失败提示        |
| `usePackageDraft.ts`                   | 创建草稿；`packageFromDraft`生成staged货包，交统一onAdd事务 |
| `filterPackages.ts`                    | 纯筛选：包号、产品、SKU、客户、配送名和订单号               |

包号不代替单号；缺失客户、单号、重量不编造。自定义产品不默认估重；木材/板材沿用参考密度，估算不含垫木。默认104根只是可改示例。5片17mm板净高85mm，含150mm垫木外高235mm。

外尺寸、重量、订单关系来自`domain/packageSummary`。创建表单未提交不写Plan；关闭/切Tab保留草稿，刷新不承诺保存草稿。native dialog负责焦点限制和Esc，失败信息必须在dialog内可见。「导入订单」打开 XLSX 预览，确认后的单品行可以创建关联货包草稿。

```sh
npm test -- src/features/cargo/packageDraft.test.ts
npm run build
```

浏览器查长订单、未知重量、单位切换、100包、筛选、拖动手柄及320/390px。不要为纯样式写镜像实现的测试。

## 逐层木材

`TimberLayerEditor.tsx / .module.css`是创建与已添加货包共用的受控编辑器：checkbox切换、单根宽/厚单位、底→顶根数、顶层新增/删除、总数与截面预览。60根按钮只是示例，不自动改其他方案。错误显示在组件内；旧均匀排法超过100层时保持原数量并提示。

创建草稿新增layerCounts，`packageFromDraft`用层数推导总数与实际材积。`patchPackageDraft`仅真正改变实物字段才清实重，blur/换单位不清；关闭窗口保留草稿。外包尺寸预览包含垫木。CargoCard的Edit入口打开定位编辑，并标明自定义分层层数。


## 按单件组合包装

`PackageCompositionEditor.tsx` 供创建与已有货包编辑共用。同一层的产品组从左到右并排，整层居中。每组保存自己的名称、件数和单件长宽高。按层增加产品，或填实测外包长宽和垫木以上高度。实测尺寸须覆盖内件计算出的最小包络。材料体积由各件材积相加，占用体积使用含垫木外尺寸。

`domain/packageComposition.ts` 计算尺寸、真实顶面和渲染位置，并验证 JSON。车板碰撞使用整包外尺寸。3D 中相邻同规格单件以一块连续色块显示，不同组分色。组合包可录整包实重，材料体积不作为估重依据。
