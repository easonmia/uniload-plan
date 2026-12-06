# GitHub 私有备份与验证

2026 年 12 月 6 日核对了 [easonmia/uniload-plan](https://github.com/easonmia/uniload-plan) 的 Private 可见性、`main` 及基线标签 `portfolio-baseline-2026-12-06`。首个快照保存了此前的本地原型，后续提交加入了可复现的[双计划员案例](case-studies/workspace-revision.zh-CN.md)。部署状态见 [团队版指南](../deploy/README.zh-CN.md)。

## 先选择可见性与许可

建议在明确产品归属与许可前使用私有仓库。`package.json` 的 `private: true` 不控制GitHub可见性；没有LICENSE也不等于自动采用MIT。第三方依赖各自的许可不授予本项目中的品牌素材或客户资料使用权。

项目尚未选择开源许可证。向面试官发送私有仓库链接前，需要单独管理其访问权限。

## 应上传与排除

主应用在 `src/`，团队服务与测试在 `server/`，上线配置示例在 `deploy/`。可运行的两种并发保存案例在 `examples/`，截图和操作说明在 `docs/`，示例订单在 `public/examples/`。

求职私稿 `career-private/`、运行产物、访问凭证、真实订单和数据库留在本机。此次上传前检查了历史中的敏感文本模式、示例工作簿、截图、视频采样画面和本机转录得到的旁白。日后仍需审阅已跟踪文件和导出内容。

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

## 核对备份

以后更新时先检查远端路径，再比对当前版本和基线标签。

```sh
git remote -v
git log --oneline -5
git tag
git ls-remote origin refs/heads/main refs/tags/portfolio-baseline-2026-12-06
```

在 GitHub 的 Actions 页面选择 **Verify portfolio examples**，用提交 SHA 对照运行结果。CI 运行仅做测试和构建。

## 正式上线另需处理

正式构建托管与HTTPS、受支持运行环境、工具链公告处理、公司数据隔离、身份权限、云端备份、数据恢复、真机测试和实际装载边界。地图／ERP等API还有各自许可、费用和覆盖范围；密钥应保存在服务端，而不是前端Vite变量。
