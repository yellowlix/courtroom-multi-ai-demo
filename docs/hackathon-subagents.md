# 黑客松 Subagent 分工与 Prompt（约 20h）

**产品决断**以 `docs/plaintiff-defendant-evolution-mvp.md` **§7.4** 为准；**事实进度**以 `docs/page-implementation-matrix.md` 为准。

**本段优先级**（与时间盒冲突时）：**P3（六阶段 + 单轮四块 + 可跑通一条完整庭审路径）** ＞ P1（战例按案筛选等）＞ P0 补全（案件列表筛选）＞ P2（成长独立页，可砍）。

---

## 1. 建议拆成的 Subagent（并行度）

| 代号 | 职责 | 主要触碰文件 | 依赖 |
|------|------|----------------|------|
| **A — P3 庭审后端** | 六阶段状态机、`/api/trial/stream` SSE 协议、Agent 定义与 prompt（短回合 + 结构化输出）、法官追问/阶段判断事件 | `server.js`（及必要时小工具模块） | 无；与 B 约定 **事件 JSON 形状** |
| **B — P3 庭审前端** | 时间线六阶段、当前发言方、单轮四块 UI（主张/证据/攻击点/回应点）、法官区展示追问与阶段判断 | `index.html`、`css/courtroom.css`、`app-settings.js`（若涉文案） | 消费 A 的 SSE；可先用 mock 再对接 |
| **C — 归档与战例** | `/warcases` / `/review` 按 `caseId` 筛选或分组、`buildReviewSnapshot` 字段与 PRD 对齐（在范围内） | `review-page.js`、`warcases.html`、`index.html`（归档写入） | 归档 schema 已含 `caseId`/`runId` |
| **D — 案件中心补全** | `cases.html` 列表筛选（时间/案型）、空态与链接到 `/courtroom?caseId=` | `cases.html`、`cases.css`、对应内联或 `cases-page.js` | `GET /api/cases` 已有 |
| **E — 集成与验收** | 合并冲突、跑通 `node server.js`、手动走完整庭审→归档→战例、更新 `page-implementation-matrix.md` 一行 | 全仓 | A+B 完成后主验收 |

**说明**：Subagent 在 Cursor 里 = **新开 Composer/Agent 会话**，粘贴下面对应 **分轨 Prompt**；总控先开 **§3 总控 Prompt** 定接口，再并行 A/B。

---

## 2. 分轨 Prompt（复制到新会话）

### A — P3 庭审后端

```
你是本仓库的「P3 庭审后端」子任务。只改 server.js 及为清晰而拆出的小模块（若拆，保持 require 路径简单）。

目标（docs/plaintiff-defendant-evolution-mvp.md §2.1～2.2、§7.2 P3-a/P3-b、§7.4）：
- 庭审阶段从现网五 Agent 测试样例，改为 PRD 六阶段：原告主张、被告答辩、争点确认、举证质证、法律适用辩论、裁判结果。
- 每轮输出短回合；每轮模型输出至少包含结构化四块：主张、证据、攻击点、回应点（可用 JSON 或 SSE 分事件，与前端约定字段名）。
- 法官在关键阶段可输出：追问、阶段性判断、争点收束（单独事件或 JSON 字段）。
- 保持 OpenAI 兼容流式调用与现有环境变量；不要引入新部署依赖。

约束：单人自用、无鉴权；data/*.json 持久化不变；不删现有 review/cases API 除非迁移路径清楚。

交付：可跑的 POST /api/trial/stream；用简短注释说明阶段迁移与 complete 事件结构。
```

### B — P3 庭审前端

```
你是本仓库的「P3 庭审前端」子任务。主要改 index.html、css/courtroom.css，风格对齐现有 parchment / app-rail。

目标（同一 MVP 文档 §2.4、§2.2）：
- 中央舞台与进度区清楚展示「当前六阶段」与当前发言方。
- 每轮 Agent 输出用四块 UI 展示（主张/证据/攻击点/回应点），法官轮展示追问/阶段判断（若有）。
- 消费 server 的 SSE：若后端尚未合并，先用与 A 约定一致的事件名做占位与降级（长文兜底到一个块）。

约束：不重做整站路由；尽量少动 app-rail；与 A 对齐事件名后再删占位。

交付：本地能点「开始庭审」走完至少一条完整路径（六阶段可见 + 一轮四块可见）。
```

### C — 归档与战例

```
你是本仓库的「归档与战例」子任务。改 review-page.js、必要时 warcases.html/review.html。

目标：在现有 GET /api/reviews + caseId/runId 基础上，为黑客松增加「按案件筛选」或分组（至少一种可用：下拉选 caseId 或 query ?caseId=）。
不改 server 持久化格式除非与负责人确认。

约束：中英 shell 字符串保持；不破坏无 caseId 的旧条展示。

交付：/warcases 或 /review 上能按 caseId 过滤列表。
```

### D — 案件中心列表

```
你是本仓库的「案件中心」子任务。改 cases.html 及关联脚本/样式。

目标：列表支持最小筛选（案型或时间排序二选一优先），链接保持到 /courtroom?caseId=。
不引入构建工具。

交付：筛选可用、无控制台报错。
```

### E — 集成验收

```
你是集成角色：拉取各分支改动，解决 index.html/server.js 冲突，启动 node server.js，按「完整庭审→庭审归档→战例库」手测一条；更新 docs/page-implementation-matrix.md 中与本迭代相关状态一句。
不扩大 scope 到 P2 独立进化页，除非时间有余。
```

---

## 3. 总控 Prompt（第一条会话用）

```
我在做原被告 AI 法庭黑客松（约 20 小时）。产品单源：docs/plaintiff-defendant-evolution-mvp.md（§2.1～2.2 六阶段与四块、§7.4 决断）。

请先只做两件事：
1）读 server.js 与 index.html 里当前 trial 流式实现，列出「改为六阶段 + 每轮四块」需要改的文件与接口清单（不超过 15 条）。
2）写出给「后端子会话」与「前端子会话」共享的 SSE/JSON 事件约定草案（字段名中英均可，但要一致）：phase、speaker、roundBlocks{claim,evidence,attack,response}、judge{followUp,stageNote,issueClose}、complete。

不要直接大改代码，除非我下一条消息说「开始实现」。实现时优先 P3，P1/P0 见 docs/hackathon-subagents.md。
```

---

## 4. 实现 MVP 的 Prompt（可直接用于「开始写代码」）

将下面整段作为 **单会话** 或 **总控会话** 的开工指令：

```
按 docs/plaintiff-defendant-evolution-mvp.md 的 MVP（§2.1～2.2）与 §7.4 实现本轮黑客松可演示版本（约 20h，优先六阶段可见 + 单轮四块跑通一条完整路径）。

范围：
1. 替换现网五 Agent 测试样例为六阶段流程；每轮输出四块（主张、证据、攻击点、回应点）；法官可输出追问/阶段性判断/争点收束（至少一种可见）。
2. 保持 server.js OpenAI 兼容流式；扩展或调整 SSE 事件，使 index.html 能渲染新 UI。
3. 不实现登录与多租户。持久化仍为 data/*.json。

实现顺序建议：先 server 阶段机与 prompt，再 index 时间线与四块卡片；最后如有时间再做 warcases 按 caseId 筛选与 cases 列表筛选。

改动的文件集中在 server.js、index.html、css/courtroom.css；尽量少动无关文件。每步简短说明如何本地验证。
```

---

*文档版本随迭代更新；与 §7.4 冲突以 §7.4 为准。*
