# UniLoad 订阅沙盒验证记录

本记录整理本次实际操作所得结果。目标为独立 Worker `uniload-team-pilot`、其绑定 D1 和 Stripe 沙盒。使用 Visa 4242 测试卡与 Stripe 测试时钟，无真实扣款。价格为测试定价，正式定价待确认。

## 三种周期结果

| 周期 | 沙盒价格 | 7 天试用 | 到期首扣 | 自动续费 | 期末取消与团队权限 |
| --- | --- | --- | --- | --- | --- |
| 月付 | NZ$49 / 月 | trialing，工作台开放 | NZ$49 已付 | 第二张 NZ$49 已付，active | canceled，工作台锁定 |
| 季付 | NZ$139 / 3 个月 | trialing，工作台开放 | NZ$139 已付 | 第二张 NZ$139 已付，团队功能可用 | canceled，工作台锁定 |
| 年付 | NZ$499 / 年 | trialing，工作台开放 | NZ$499 已付 | 第二张 NZ$499 已付，D1 有效期延长，团队功能可用 | canceled，工作台锁定 |

三种周期均从团队工作台进入 Stripe 托管 Checkout。复用时钟 `UniLoad Checkout Lifecycle`，ID 为 `clock_1UruHeDbfAN2aasSSayHP9VE`。时钟日期为模拟日期。

| 周期 | 订阅 ID | 关键模拟日期 |
| --- | --- | --- |
| 月付 | `sub_1UruLeDbfAN2aasSBQmW38Zq` | 2027-01-05 首扣，02-05 续费，03-05 期末结束 |
| 季付 | `sub_1UrufXDbfAN2aasS8crvC0mu` | 2027-03-13 首扣，06-13 续费，09-13 期末结束 |
| 年付 | `sub_1Usx6bDbfAN2aasSa6V4eBAD` | 2027-09-21 首扣，2028-09-21 续费，2029-09-21 期末结束 |

年付首扣账单为 `in_1UsxCvDbfAN2aasSleakVdXn`，续费账单为 `in_1UsxDmDbfAN2aasSARHJujh3`，均显示已付。续费后 D1 `access_until` 显示 2029-09-21 06:52:58 UTC。

## D1 与权限验证

- `trialing` 和 `active` 时可打开团队工作区，显示团队保存按钮。
- 从工作台预约期末取消后，仍为 active，显示 Cancellation scheduled，本期权限保留。
- 快进越过期末后，Stripe 与 D1 均为 canceled，D1 `cancel_pending=0`。
- 刷新工作台后只显示 Status: canceled，提示 This team needs an active subscription，团队工作区不可访问。
- 权限验证覆盖当前测试 planner 的工作台访问与保存入口。其他角色、并发保存、跨公司隔离及主动调用全部 API 的专项回归仍需执行。

发现并修复 canceled 后 `cancel_pending` 仍为 1 的问题。提交 `efa0c1d` 在 webhook 写入时清零，并让前端在 canceled 时隐藏待取消提示。月付通过重放原沙盒取消事件修正旧记录，季付和年付通过后续实际期末取消确认。

[修复部署与验证工作流](https://github.com/easonmia/uniload-plan/actions/runs/52470992631) 的测试与部署任务成功。该修复验证时 111 项自动化测试通过。

## 本轮验证边界

没有测试真实结算、银行入账、税务处理、拒付退款、支付失败重试、强客户认证、换套餐、重复试用防护或大规模并发。最终 UI 检查通过刷新读取状态，尚未验证页面无刷新实时同步。未在 Git 中记录任何密钥。

## 正式收款前待办

1. 在 Stripe 后台确认商家主体、账户审核及收款银行信息。该账户当前审核状态待人工核实。
2. 实现独立的正式计费路径和配置。目前代码限定 `sk_test_`、`livemode=false` 及沙盒元数据，正式收款需要开发和评审。建立正式客户与公司映射，隔离测试时钟、沙盒客户和 D1 数据。
3. 正式环境创建月、季、年价格，配置正式 webhook 与独立密钥，并确认签名、幂等、重复/乱序事件、并发开通与对账恢复。
4. 完善客户自助取消、支付方式更新、账单查看、失败扣款处理、重复试用限制及试用到期通知。清楚展示试用结束后的金额、周期和取消方式。
5. 发布正式域名、用户注册和团队邀请，验证不同公司与角色权限、备份恢复、监控告警及部署回滚。
6. 发布隐私政策、服务条款、退款与自动续费说明、客服联系方式，并按经营地区确认税务配置。
7. 全部验收后，由项目负责人单独批准正式收款启用。本次仅整理测试记录。

[Stripe 上线检查清单](https://docs.stripe.com/get-started/checklist/go-live) · [试用订阅文档](https://docs.stripe.com/billing/subscriptions/trials)

## 异常与权限专项回归

本节为本地 Worker API 自动化回归，使用签名 Access JWT、内存 SQLite 模拟 D1、模拟 Stripe API 响应及有效签名 webhook。没有向 Stripe 发起真实或沙盒扣款请求；Stripe 后台真实失败事件的端到端验证仍待执行。

- 付款失败状态 past_due、unpaid、incomplete 均使受计费公司 planner 工作区与 driver 清单 API 返回 402。恢复 active 后重新开放。
- 另一公司的工作区不受测试公司订阅状态影响；现有跨公司保存隔离与 driver 只读清单测试继续通过。
- 非计费 planner、driver、另一公司 planner 无权开通或取消订阅，返回 403；非同源取消请求返回 403。
- 已有有效订阅时重复 Checkout 返回 409。
- 重复 webhook 保持单行记录；较旧更新无法覆盖 canceled 状态，cancel_pending 保持 0。
- 发现未建立订阅时并发 Checkout 缺少幂等保护，已新增 sandbox_checkouts 表，原子选择每公司结账尝试，并传递 Stripe Idempotency-Key。并发重试使用同一键；尚有待完成的其他周期结账时返回 409。结账尝试有效期为 24 小时，上一订阅改变后允许新尝试。
- 新增 4 项回归后，全套 115 项测试通过，Cloudflare 构建通过。最后补充结账代际字段后，Worker 专项 6 项测试再次通过。
- 此修复需要先应用 0003_sandbox_checkouts.sql，再部署 Worker；本轮仅提交代码及笔记，线上修复和真实 Stripe 沙盒失败事件尚未验收。

### 测试环境迁移与部署

已在测试 D1 执行 0003 对应建表 SQL，并通过 PRAGMA table_info 验证 company、generation、cycle、attempt、expires_at 五个字段。通过控制台直接执行建表，未修改 D1 migrations 跟踪表。

修复提交 7ca7947 的手动工作流第 13 次运行完成，测试任务与 Deploy only uniload-team-pilot 均成功。

[部署记录](https://github.com/easonmia/uniload-plan/actions/runs/53113620795)

Stripe 实际失败事件、恢复付款和重复 Checkout 的线上端到端验证仍待完成。当前不能将本地模拟回归视为这些线上验证的通过证据。
