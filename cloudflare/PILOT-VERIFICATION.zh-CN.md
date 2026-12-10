# 团队测试版部署与新增成员验证

验证日期：2026-12-09 至 2026-12-10（新西兰时间）
环境：独立的 `uniload-team-pilot` Cloudflare Worker、D1 和 Access 应用。现有公开版 `uniload-plan` 不在本次验证范围内。

## 已完成的验证

| 步骤 | 实际观察 | 结果 |
| --- | --- | --- |
| GitHub Actions 手动触发测试分支部署 | [运行 #2](https://github.com/easonmia/uniload-plan/actions/runs/48274284918) 的验证和部署两个 job 均显示成功；验证摘要为 31 个测试文件、111 项测试通过 | 通过 |
| 原测试成员登录 | Cloudflare Access 登录后进入团队装车工作台 | 通过 |
| 新邮箱准入 | 建立指定邮箱的 Allow 策略，并将其绑定到测试应用；保留原有的 Cloudflare account members 策略 | 通过 |
| 新邮箱登录方式 | 添加 One-time PIN 身份提供者，新邮箱通过邮件验证码进入团队版页面 | 通过 |
| 新邮箱应用角色 | 将新邮箱加入 Worker 的加密 `TEAM_ROSTER`，部署新版本后可看到团队工作台 | 通过 |

在新增成员进入工作台之前，页面曾显示“Could not reach the team service”。这是前端对会话请求失败的通用提示，**单靠这句话无法判断网络故障**；本次在补充 `TEAM_ROSTER` 后恢复。没有保存或公开成员邮箱、验证码、令牌或完整 Secret 内容。

## 新增测试成员的操作

1. 在 Zero Trust → Access controls → Applications → `uniload-team-pilot` 中，给指定邮箱建立或更新 **Allow / Include / Emails** 策略，并确认该策略已绑定到应用。不要把测试者邀请为 Cloudflare 账户管理员。
2. 在 Zero Trust → Integrations → Identity providers 中确认 **One-time PIN** 已存在，并在该应用的 **Login methods** 中启用它。保留现有管理员登录方式。
3. 在 Workers & Pages → `uniload-team-pilot` → Settings → Runtime variables and secrets 中轮换 `TEAM_ROSTER`。Secret 不能读回，须输入包含**所有现有成员和新成员**的完整 JSON；邮箱统一小写，角色为 `planner` 或 `driver`，相同团队使用相同 `company`。保存并部署后才生效。
4. 由新成员自行打开测试版，用自己的邮箱完成验证码登录；验证码不要交给管理员或写入工单。

示例格式（虚构邮箱，不是实际名单）：

```json
{
  "planner@example.test": { "company": "demo", "role": "planner" },
  "driver@example.test": { "company": "demo", "role": "driver" }
}
```

## 尚待验证

- 两个不同邮箱在不同设备上读取同一虚构工作区，并确认保存和刷新后的数据同步。
- 同时编辑时，旧版本保存收到冲突提示，已有修改不被覆盖。
- `driver` 仅能看到已发布清单，不能修改计划。
- 重新部署后 D1 中的虚构数据仍存在；匿名访问受到 Access 拦截。

以上项目完成前，不把测试版视为可处理真实客户订单的正式团队系统。每次验证只用虚构订单，并记录操作、期望、实际结果和日期。
