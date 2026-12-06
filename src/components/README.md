# 共享UI输入

当前仅保留`Controls.tsx`：`Field / NumberField / OptionalMassField`、长度单位Context与数值展示。业务面板已迁到 [features](../features/README.md)，Tab定义见 [app](../app/README.md)。

Controls负责输入/输出边界换算，domain始终米/kg。切单位不能二次缩放正式Plan；空质量保持null，0是合法输入。新共享组件只有在确有多个消费者时提取，不复建旧CargoList或Inspector面板。

验证：`npm test -- src/domain/expansion.test.ts`、构建；浏览器查长度/质量单位、无效输入、320px可读性与未应用草稿。
# UniLoad Plan branding · 品牌组件

`Brand.tsx` renders the shared wordmark, U-shaped cargo symbol and `by UNIME` endorsement. Use the inverse variant on dark backgrounds. The application header, team pages and print manifest share this component. Edit vector artwork in `public/brand` and responsive sizing in `Brand.css`.

页眉、司机页和打印清单共用品牌组件。深色背景使用反白样式。调整图形时修改 `public/brand`，调整字标和手机尺寸时修改 `Brand.css`。

