# 页面实现对照与下一步分析

更新时间：2026-03-26  
依据：仓库代码（`index.html`、`review.html`、`review-page.js`、`server.js`、`app-settings.js`）、`docs/current-implementation-status.md`、`docs/page-designs/README.md`；结构化复盘相关 gstack 取向会话记录见 [gstack-session-structured-review.md](./gstack-session-structured-review.md)。**缺口与路线图对应的学习方向**（非事实表）见 [learning/courtroom-case-learning.md](./learning/courtroom-case-learning.md)。

---

## 1. 结论摘要

| 维度 | 现状 |
|------|------|
| **已有闭环** | `/courtroom` 流式庭审 → 本地归档 → `/review`（庭审归档）与 `/warcases`（战例库，同数据）；左侧边栏（模块含战例库 + 归档庭审归档）；右侧卷宗/成长/提示链；最小成长快照（localStorage）。 |
| **庭审归档主要缺口** | 胜负与争点/优劣势**依赖启发式**（法官文本 `inferWinner`、正则摘句）；**非**结构化裁判 API；证据摘要主要来自**卷宗关键词**而非庭审引用链；归档仅**浏览器本地**；无导出、无服务端回放。 |
| **建议下一步（优先级）** | ① 法官流式/complete 事件输出**结构化复盘对象**（`winner`、`reason`、`keyIssues[]`、`keyEvidence[]` 等），前后端统一消费；② 复盘页与归档**读同一 schema**，去掉弱正则依赖；③ 后端持久化案件与 review archive；④ 再接 Gene/Capsule/Arena（见 PRD）。 |

---

## 2. 各页面：已实现 / 未实现（总表）

与 `docs/page-designs/README.md` 路径对齐。状态：**已实现** / **部分** / **未实现**。

| 页面（设计文档） | URL | 状态 | 已实现 | 未实现或仅部分 |
|------------------|-----|------|--------|----------------|
| 应用壳 / 左侧栏 | （布局） | **部分** | 品牌区、`/courtroom`⇄`/review`⇄`/warcases`、可折叠 PRD 六模块、语言与设置入口 | 进化中心/竞技场仍占位「开发中」 |
| 案件中心 · 列表 | `/cases` | **部分** | `cases.html` + `GET /api/cases`；`data/cases.json` | 筛选/排序未做；无详情页 |
| 案件中心 · 创建 | `/cases/new` | **部分** | 结构化表单 + `POST /api/cases`；跳转 `/courtroom?caseId=` | 无多字段校验与案件详情 |
| 案件中心 · 详情 | `/cases/:id` | **未实现** | — | 可用 `GET /api/cases?id=` 代替；无独立详情页 |
| 庭审大厅 | `/courtroom`（`/` → 302） | **部分** | SSE `/api/trial/stream`、三席舞台、阶段进度与轮次联动、流式卡片、更换卷宗、开始庭审、右侧三页签、中英外壳、左侧 PRD 边栏 | PRD「争点驱动」七阶段与现网五 Agent 阶段不一致；单轮**无**结构化五块（主张/证据/攻击点/回应点/追问）UI；法官追问非独立字段 |
| 基础复盘 | `/review` | **部分** | 独立页、归档列表、统计块、`?id=` 选件、详情区展示 MVP 字段、中英、`review-page.js` 渲染 | 见 **第 3 节** 细表 |
| 进化 · 原告档案 | `/evolution/plaintiff` | **未实现** | — | 无独立路由；**右侧「成长」页签**仅有最小快照（次数、最近理由、策略摘录等） |
| 进化 · 被告档案 | `/evolution/defendant` | **未实现** | — | 同上 |
| Gene / Capsule 库 | `/evolution/genes` 等 | **未实现** | — | 无 |
| 版本谱系 | `/evolution/lineage` | **未实现** | — | 界面可出现「基线」文案，非真实版本树 |
| 训练任务 | `/evolution/training` | **未实现** | — | 无 |
| 战例库 | `/warcases` | **部分** | `warcases.html` + `review-page.js`（`data-page-variant="warcases"`），与 `/review` 共用 `GET /api/reviews` | 按 `caseId` 筛选/分组等尚未做 |
| 竞技场 | `/arena` | **未实现** | — | 无 |
| 治理与设置 | `/governance` | **部分** | `/courtroom` 上设置面板：中英、模型等（`app-settings.js`） | 无独立 `/governance`；无版本晋升/回滚/阈值配置页 |

---

## 3. 庭审归档 / 战例库（`/review`、`/warcases` + 归档管线）细表

数据在 `index.html` 中 `buildReviewSnapshot` 生成，经 `court_review_*_v1` 写入 `localStorage`，并 **POST** `reviewArchive` 至 `data/review-archive.json`（`POST /api/reviews`）；`review-page.js` 优先 `GET /api/reviews`，失败则读本地。

| 功能点 | 状态 | 说明 |
|--------|------|------|
| 独立路由 `/review` | 已实现 | `server.js` `GET /review` → `review.html` |
| 案件级多归档列表 | 已实现 | 左栏列表 + 最近/案型展示 |
| URL 选中新归档 `?id=` | 已实现 | `history.replaceState` 同步 |
| 归档统计（总量、原告/被告/未明占比） | 已实现 | 基于 `winner` 字段计数 |
| 胜负倾向展示 | **部分** | UI 有；`winner` 来自 `inferWinner(judge文本)`，**关键词启发式**，非法官结构化输出 |
| 案件摘要 | **部分** | 有；来自卷宗 `extractSummary`，非「庭审后归纳」独立模型 |
| 法官理由摘录 | **部分** | `extractReason(judge)` 等规则从法官正文抽，失败有 fallback |
| 关键争点摘要 | **部分** | `extractIssueDigest`：法官/原/被句子 + 案文，**正则/摘句**，常触发 `issueFallback` |
| 关键证据摘要 | **部分** | `extractEvidenceDigest(caseText)`：**卷宗关键词字典**匹配，非「庭审实际引用证据」 |
| 原告/被告 优势·弱点 | **部分** | 有字段；多来自 `pickSentenceByPattern`，缺匹配时**回退到 `judgeReason`**，易重复 |
| 双方策略标签 | **部分** | `extractTactics`；与种子 baseline 混合，**非**独立策略结构化对象 |
| 跨设备/持久化 | **未实现** | 仅 localStorage |
| 导出 / 分享链接 | **未实现** | — |
| 与案件中心/战例库联动 | **未实现** | 无 `caseId` 体系对齐 |
| 结构化裁判驱动复盘 | **部分** | 流式结束后服务端第二次 LLM 调用输出 JSON（`runStructuredReview`），经 SSE `complete.structuredReview` 合并入 `buildReviewSnapshot`；API 不支持 `json_object` 时回退普通补全并解析 JSON |

---

## 4. 庭审大厅（`/`）补充细表（相对 PRD）

| PRD / MVP 项 | 状态 |
|--------------|------|
| 原告 vs 被告对抗 + 法官 | 已实现（5 阶段流式） |
| MVP 七阶段名（原告主张→…→裁判） | **部分**：实际为现有五角色轮次，命名与 PRD 不完全一致 |
| 每轮短回合 + 结构化五字段卡片 | **未实现**：当前为整段流式正文卡片 |
| 争点列表驱动 UI | **未实现**：左侧无独立争点控件 |
| 右侧 Prompt / 成长 / 卷宗 | **部分**：已实现三页签；成长为最小快照 |

---

## 5. 建议的下一步（可执行顺序）

1. **契约优先**：在 `complete` 或法官最后一条 SSE 中增加 **`review` 结构化 payload**（或单独 `POST` 归档），字段与 `normalizeRecord` 对齐并扩展；`inferWinner` / `extractIssueDigest` 等改为**仅作 fallback**。
2. **复盘页**：`buildReviewSnapshot` 已合并 `structuredReview`；`/review` 详情展示「结构化复盘 / 启发式归纳」标签。
3. **持久化**：Review archive API + DB，替换纯 localStorage。
4. **路由与信息架构**：在不动核心逻辑前提下，为 `/cases` 或最小「案件列表」做占位与导航，逐步对齐 `page-designs`。
5. **进化**：Gene/Capsule/Arena 在结构化复盘与版本号就绪后再接，避免无源数据。

---

## 6. 相关代码锚点（便于改复盘）

| 内容 | 位置 |
|------|------|
| 复盘快照构建 | `index.html` → `buildReviewSnapshot` |
| 胜负推断 | `index.html` → `inferWinner` |
| 争点/证据/优劣势启发式 | `index.html` → `extractIssueDigest`、`extractEvidenceDigest`、`pickSentenceByPattern` |
| 归档读写 | `index.html` → `REVIEW_STORAGE_KEY`、`upsertReviewArchive`；`review-page.js` → `STORAGE`、`normalizeRecord` |
| 复盘页渲染 | `review-page.js` → `renderDetail`、`renderStats` |
