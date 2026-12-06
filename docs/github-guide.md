# GitHub上传准备说明

本轮只整理本地文件。当前仓库尚无提交、远端或部署；下面是所有者审阅后手动操作的说明，不表示这些命令已经运行。

## 先选择可见性与许可

建议在明确产品归属与许可前使用私有仓库。`package.json` 的 `private: true` 不控制GitHub可见性；没有LICENSE也不等于自动采用MIT。第三方依赖各自的许可不授予本项目中的品牌素材或客户资料使用权。

本轮不选择开源许可证、不接入GitHub账号、不配置远端、不提交、不推送。

## 应上传与排除

上传：`src/`、`docs/`（含界面截图）、`public/`（含模拟 XLSX）、`README.md`、`README.zh-CN.md`、`CONTRIBUTING.md`、`package.json`、`package-lock.json`、`index.html`、`tsconfig.json`、`vite.config.ts`、`.gitignore`、`.editorconfig`、`.nvmrc`。

排除：`node_modules/`、`dist/`、`output/`、`coverage/`、`*.tsbuildinfo`、`.env*`、个人JSON方案、客户地址／订单、真实Logo、备份和访问凭证。公共案例只能用脱敏或虚构示例。`.gitignore`是误提交防护，不代替审阅已跟踪文件和导出内容。

## 本地检查

```sh
nvm use
npm ci
npm test
npm run build
npm run build:team
npm audit
npm audit --omit=dev
git status --short
git diff --check
```

依赖审计结果和构建警告见 [网页候选版验收](verification/2026-11-15-web-release.md)。

仓库包括受邀账号、公司隔离和团队服务配置。上传 GitHub 后可在 CI 运行 `npm ci`、`npm run check` 和 `npm run build:team`。部署团队服务需配置持久磁盘、账号和 HTTPS。 [部署指南](../deploy/README.zh-CN.md)

## 审阅后建立初始提交

从项目根目录操作。使用独立分支，保留main状态；不要把下列说明误认为本轮已创建分支或提交。

```sh
git switch -c feature/loadplan-p0-p1
git add .gitignore .editorconfig .nvmrc README.md README.zh-CN.md CONTRIBUTING.md package.json package-lock.json index.html tsconfig.json vite.config.ts vite.server.config.ts src server deploy docs public
git diff --cached --stat
git diff --cached --check
git diff --cached
```

确认内容不含真实方案和凭证后，再由所有者决定提交与上传。若使用GitHub Desktop，可完成同样的文件审阅和提交，不必使用终端。

```sh
git commit -m "feat: improve cargo workspace and modularize loading planner"
```

## 连接所有者选定的仓库

在GitHub创建目标仓库，自己确认私有／公开、组织归属及访问范围。下面URL仅为占位符，不能原样执行；不要覆盖已有origin。

```sh
git remote -v
git remote add origin https://github.com/YOUR-ACCOUNT/YOUR-REPOSITORY.git
git push -u origin feature/loadplan-p0-p1
```

GitHub上查看README链接、文件目录和提交内容，再自行决定分支整合方式。此说明不包含强制推送、修改主分支、自动PR或自动部署。

## 正式上线另需处理

正式构建托管与HTTPS、受支持运行环境、工具链公告处理、公司数据隔离、身份权限、云端备份、数据恢复、真机测试和实际装载边界。地图／ERP等API还有各自许可、费用和覆盖范围；密钥应保存在服务端，而不是前端Vite变量。
