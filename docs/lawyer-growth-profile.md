# 律师成长档案：MVP 路径与数据源

对照 [plaintiff-defendant-evolution-mvp.md](plaintiff-defendant-evolution-mvp.md) §2.6、§3.5。

## 选定路径：庭审内页签（本仓库）

**独立路由**（如 `/evolution/plaintiff`）在黑客松时间盒内为 **P2 可砍项**；当前采用 **庭审大厅右侧「成长」页签** + 「律师进化快照」区（[`index.html`](../index.html)、[`app-settings.js`](../app-settings.js)）作为 MVP 展示面。

若未来增加独立档案页，数据源规则应与本文件一致，避免两套统计。

## MVP 要求字段（§2.6 / §5.4）

| 字段 | 含义 | 当前实现思路 |
|------|------|----------------|
| 当前版本 | 律师 Agent 版本号 | UI 侧 `profile.version`（静态种子 + 可接配置） |
| 总场次 | 参与庭审次数 | 可由 **`reviewArchive` / `GET /api/reviews`** 按侧过滤计数（原告/被告需约定标签或从胜负侧推断） |
| 胜率 | 胜场 / 总场 | 同上，需每场有 `winner` |
| 擅长案型 | 案型分布 Top | 聚合 `caseType` |
| 最近一次胜因 | 文本 | 上一场胜诉时的 `judgeReason` 或结构化复盘摘要 |
| 最近一次败因 | 文本 | 上一场败诉时的对应摘要 |

## 归档聚合规则（建议）

1. **数据源**：仅使用已写入 `data/review-archive.json`（及本地回退）的 **`normalizeRecord` 兼容结构**。
2. **原告/被告分开统计**：以每场 `winner` 推断「原告胜/被告胜」；`plaintiff` 律师胜场 = `winner === 'plaintiff'`，`defendant` 律师胜场 = `winner === 'defendant'`。
3. **场次**：`totalRuns = items.length`（或仅 `caseId` 非空场次，产品可二选一并在 UI 说明）。
4. **版本**：MVP 可固定字符串（如 `MVP-0.1`），待真版本系统再接。

## 与「进化中心」占位的关系

侧栏「进化中心」仍为「开发中」占位；**不阻塞**本文件所述档案数据在庭审页的展示。全功能进化中心见 PRD §6.4 与 [v2-evolution-not-in-mvp.md](v2-evolution-not-in-mvp.md)。
