# 样式入口与职责

`src/styles.css`按固定顺序导入：`tokens.css → base.css → legacyPanels.css → layout.css → print.css`。

- tokens：语义颜色、字体、尺寸、间距；优先复用，避免新组件散写全局常量。
- base：字体导入、reset、基础元素；字体@import须在规则之前。
- legacyPanels：原面板公共选择器，随真实组件迁移逐步收拢，不复制第二套规则。
- layout：页面壳、桌面产品栏/定位抽屉、移动导航、创建窗口和断点。
- print：打印专用清单与页面可见性，不混入屏幕布局。

新独立卡片采用同目录CSS Modules，当前为`features/cargo/CargoCard.module.css`。业务规则不由CSS尺寸反推。手机与桌面共用Plan，仅布局变化。

修改后运行`npm run build`，再用1280/1440桌面及390/320窄视口检查溢出、焦点、按钮、表单滚动和打印；纯样式不写镜像实现测试。视口检查不等于真机触控验证。
