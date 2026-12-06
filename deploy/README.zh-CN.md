# LOADPLAN 邀请制网页版部署

[English](README.md) · [仓库试点](../docs/pilot/README.zh-CN.md)

本机版把方案存到当前浏览器。团队版使用一台服务器和 SQLite 持久化存储，适合一个仓库或少量受邀公司。每家公司有独立工作区。同公司计划员可编辑和保存，司机账号可查看本公司已发布的所有配送清单。

## 构建与配置

准备 Node 24、持久磁盘和 Caddy 2.11 或更新版本。在项目目录运行：

```sh
npm ci
npm run check
npm run build:team
```

1. 为内测准备专用域名，将 A 记录指向服务器，放通 Caddy 的 80 和 443 端口。配置默认监听 IPv4。需要 AAAA 记录时先配置 IPv6 监听。API 和 Caddy 管理端口只监听本机。证书由 Caddy 申请和续期。 [Caddy HTTPS 条件](https://caddyserver.com/docs/automatic-https#hostname-requirements)
2. 将 `roster.example.json` 复制到站点目录以外的私有目录，换成正式受邀账号。每个人用独立用户名，并在名单和认证文件中使用同一拼写。每个账号运行一次 `caddy hash-password --algorithm argon2id`，按提示输入密码，把用户名和哈希值写成认证文件的一行。 [Caddy 密码哈希](https://caddyserver.com/docs/command-line#caddy-hash-password)
3. 为服务配置下表变量，用服务账号可读取的绝对路径，数据库目录只开放给 API 服务写入。运行 `openssl rand -hex 32` 生成两进程共用的代理密钥。把配置存到托管环境的密钥服务或权限受限的环境变量文件中。用系统服务管理器保持 API 和 Caddy 随重启自动启动。 [Caddy 服务管理](https://caddyserver.com/docs/running)

| 变量 | 内容 |
| --- | --- |
| `LOADPLAN_SITE`、`LOADPLAN_ORIGIN` | 完全相同的 HTTPS 地址，末尾不带斜线 |
| `LOADPLAN_WEB_ROOT` | 构建目录 `dist-team` 的绝对路径 |
| `LOADPLAN_API_PORT` | 本机 API 端口，默认 5190 |
| `LOADPLAN_ROSTER` | 私有人员、公司及角色名单的绝对路径 |
| `LOADPLAN_AUTH_FILE` | 私有用户名与密码哈希文件的绝对路径 |
| `LOADPLAN_DATABASE` | 持久磁盘上的私有 SQLite 文件路径 |
| `LOADPLAN_PROXY_TOKEN` | 仅由 Caddy 和 API 共用的 64 位十六进制代理密钥 |

在构建后的项目目录运行 `npm run start:team`。用 `caddy validate --config deploy/Caddyfile` 校验代理配置后，以该文件启动 Caddy。新增或撤销账号后重新加载代理并重启 API。测试计划员和司机账号时使用独立浏览器配置，浏览器会缓存 Basic Auth 登录。

整个网站、静态文件和 API 都受认证保护。代理重新写入身份标头，API 验证代理密钥并根据人员名单确定公司和角色。有写入的请求还会校验来源域名。内测页面设置了禁止搜索收录。

## 保存、发布与恢复

- 计划员通过「保存到团队」共享当前工作区。另一个计划员先保存时，旧版本写入会收到 409。需要保留本页修改时，从「项目 → 工作区备份与恢复」下载草稿，再重新加载团队方案。
- 在「配送 → 司机清单」选择「发布给司机」并确认。系统会拦截空车或存在装载错误的方案。发布后生成只读清单，修改需要重新发布，也可以撤回。司机可点「刷新清单」查看最新版本。
- 「恢复上一版本」可回退最近一次工作区保存，并创建新版本。恢复后需要核对已发布清单。上传的工作区备份会先以草稿打开，计划员保存后才写到团队。
- 定期执行 `npm run backup:team -- /path/to/workspace.sqlite /private/backup/loadplan-YYYY-MM-DD.sqlite`，每次用新文件名，并在另一位置保留加密备份。完整恢复时先停 API，将当前数据库及 WAL、SHM 文件一起移到私有恢复目录，再将备份复制到配置的数据库路径，设好所有者和权限，重启并检查两个角色。人员名单及哈希文件通过服务器的密钥备份流程单独保管。

## 正式邀请前

- 从其他网络验证正式域名的证书与 HTTP 跳转，确认未登录访问页面、资产和 API 都收到 401。分别测试计划员、司机和第二家公司。
- 用真实手机走一遍 Excel 导入、触控、司机页和 PDF 保存。让仓库操作员记录完成时间，并按司机清单核对货包。
- 确认公司内可看司机清单的人员范围，确定账号、数据、备份和撤销权限的维护责任。导入真实订单前演练一次异地备份恢复。
- 让现场负责人核对车辆实测尺寸、空车及轴荷、承压、绑扎和吊装条件。左右配重按货包底面估算，发车判断需结合现场核验。

当前交付采用受邀账号、单实例部署和手动共享保存。公开官网和 SEO 收录、道路实时路线、客户 ERP 接入、收费后台及原生安装包属于后续发布范围。
