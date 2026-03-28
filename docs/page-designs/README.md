# 页面设计落档索引

依据 [plaintiff-defendant-evolution-mvp.md](../plaintiff-defendant-evolution-mvp.md) §7.4、[frontend-routing-styles.md](../frontend-routing-styles.md) 与 [plaintiff-defendant-evolution-product-prd.md](../plaintiff-defendant-evolution-product-prd.md) 信息架构整理。**ASCII 线框联调规范**：[ascii-conventions.md](./ascii-conventions.md)。**全局壳（含侧栏折叠与样式对齐）**：[app-shell.md](./app-shell.md)。

**基准地址（开发）**：`http://localhost:3000`（与 `server.js` 默认 `PORT` 一致）。

---

## 1. MVP 定稿路由（与 §7.4 一致）

| 模块 | 路径 | 状态 | 设计文档 |
|------|------|------|----------|
| 法律咨询 | `/consult` | 规划中 | [consult.md](./consult.md)、[brainstorm-legal-expert-product.md](../brainstorm-legal-expert-product.md) §0 |
| 整理稿库 | `/drafts`、`/drafts/:id` | 规划中 | [drafts.md](./drafts.md)、MVP §1.2 |
| **我的纠纷**（双 Tab：整理稿 \| 案件） | `/matters` | 规划中 | **[matters.md](./matters.md)**（主）、[matters-create.md](./matters-create.md)（`/cases/new`） |
| 庭审大厅 | `/courtroom` | **已实现** | [courtroom-hall.md](./courtroom-hall.md) |
| 庭审归档（含原战例索引能力） | `/review` | **已实现** | [review-recap.md](./review-recap.md) |
| 上下文 + Prompt 治理 | `/prompt-context` | 规划中 | [prompt-context.md](./prompt-context.md) |
| 设置 | `/settings` | 规划中 | [settings.md](./settings.md)、[app-shell.md](./app-shell.md) |
| 新建案件（兼容） | `/cases/new` | 现网有页 | [matters-create.md](./matters-create.md) |

**兼容与重定向（定稿，实现见 `server.js` 迭代）**

| 定稿行为 | 说明 |
|----------|------|
| `/` | **目标**：302 → `/consult`。**当前代码**：302 → `/courtroom`（以改造后为准） |
| `/cases` | **目标**：301/302 → `/matters?tab=cases`。**当前代码**：仍服务独立列表页 |
| `/warcases` | **目标**：302 → `/review`（保留 query）。**当前代码**：仍服务独立 `warcases` 页 |

---

## 2. `matters-*.md` 与「我的纠纷」

**完整线框**见 **[matters.md](./matters.md)**（整理稿 Tab + 案件 Tab + 同页详情）。**列表+详情**：**`/matters?tab=cases&caseId=`**（§7.4）。

---

## 3. V2 / 本迭代不实现

进化中心、竞技场、全站治理后台等 **不在当前仓库立项实现**；边界与能力说明见 [v2-evolution-not-in-mvp.md](../v2-evolution-not-in-mvp.md) 与 [plaintiff-defendant-evolution-product-prd.md](../plaintiff-defendant-evolution-product-prd.md)。律师可感知的 **上下文 + Prompt** 以 **`/prompt-context`** 为准（[prompt-context.md](./prompt-context.md)）。本目录 **不再单独维护** evolution/arena/governance 的 ASCII 线框。

**已移除**：独立「战例库」列表/详情线框（`/warcases` 独立 IA）已合并至 **`/review`**，不再单独维护 `warcase-library-*.md`。

---

更新日期：2026-03-28（`/settings`、侧栏折叠与样式对齐见 [app-shell.md](./app-shell.md)）
