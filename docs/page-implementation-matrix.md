# 页面与 MVP 对齐表（实现矩阵）

本文档对照 [plaintiff-defendant-evolution-mvp.md](plaintiff-defendant-evolution-mvp.md) §2～§5 与 §7.2 优先级，标记**当前仓库状态**（随代码更新；与 MVP 正文冲突时以本表 + 代码为准）。

**案型与立场（§1.1）**：本迭代验收以 **劳动仲裁、维权方/申请人** 叙事为准；实现与文案未单独标域时，仍可按此表推进，后续再区分案型。

## 图例

| 标记 | 含义 |
|------|------|
| 已对齐 | 行为与字段基本满足 MVP 描述 |
| 部分 | 有入口或数据，但未完全达到验收措辞 |
| 未做 | 缺失或仅为占位 |

---

## P0 — 案件与纠纷聚合（§2.3、§3.1～3.2、§7.2 P0）

| 项 | 状态 | 说明 |
|----|------|------|
| 路由 **`/matters`**（「我的纠纷」双 Tab） | **未做** | 产品定稿见 §7.4、[frontend-routing-styles.md](frontend-routing-styles.md)；**案件** Tab：**列表+详情同页**，深链 **`?tab=cases&caseId=`** |
| 路由 `/cases`、`/cases/new` | 已对齐 | `server.js` 提供静态页；**定稿** 计划 **`/cases` → `/matters?tab=cases`**（301/302），实现前仍以现网为准 |
| `GET/POST /api/cases` + `data/cases.json` | 已对齐 | 创建案件生成 `caseId` |
| 庭审入口 `/courtroom?caseId=` | 已对齐 | `index.html` 拉取案件填入卷宗 |
| 列表筛选（时间/案型等） | **部分** | `cases-list` 有列表；时间/案型等 §7.2 P0-c 筛选仍可增强 |

---

## P3 — 庭审结构（§2.1～2.2、§5.1～5.2、§7.2 P3）

| 项 | 状态 | 说明 |
|----|------|------|
| 六阶段状态机（原告主张→…→裁判结果） | **未做** | 现网仍为多 Agent 流式长回合，与 PRD 六阶段终态未对齐 |
| 短回合、单轮四块 UI（主张/证据/攻击点/回应点） | **未做** | 需前后端与 [p3-trial-sse-contract.md](p3-trial-sse-contract.md) 契约一致后实现 |
| 法官追问 / 阶段性判断展示位 | **未做** | 同上 |

---

## P1 — 庭审归档 / 历史（§2.7、§3.6、§5.5、§7.4）

| 项 | 状态 | 说明 |
|----|------|------|
| 路由 **`/review`**（合并原战例索引） | 已对齐 | `review.html` + `review-page.js`；**唯一**历史 run 列表 + 详情入口 |
| **`/warcases` → `/review`**（302，保留 query） | **未做** | 产品已定稿合并；实现后旧书签仍可用 |
| 与庭审归档同源 `GET /api/reviews` | 已对齐 | `data/review-archive.json` |
| 归档含 `caseId` + `runId` | 已对齐 | `buildReviewSnapshot`（`index.html`）写入；`normalizeRecord`（`review-page.js`）读取 |
| 按 `caseId` 筛选或分组 | **已对齐** | `/review` 支持 URL `?caseId=` 与侧栏下拉；字段映射见 [warcases-snapshot-field-map.md](warcases-snapshot-field-map.md) |

---

## P2 — 律师成长档案（§2.6、§3.5、§5.4）

| 项 | 状态 | 说明 |
|----|------|------|
| 独立路由 `/evolution/...` | **未做**（可砍） | 黑客松规则允许砍掉独立页 |
| 庭审内「成长」页签 + 进化快照 UI | **部分** | `index.html` / `app-settings.js` 有展示；完整字段（版本/场次/胜率/最近胜因败因）需与归档聚合规则对齐，见 [lawyer-growth-profile.md](lawyer-growth-profile.md) |

---

## 北极星补充 — 法律咨询入口（§7.4，2026-03-28）

| 项 | 状态 | 说明 |
|----|------|------|
| 路由 **`/consult`**（建议名） | **未做** | 首版：多轮对话 + 免责声明 + 可选跳转庭审；**回复 SSE 流式**（已定稿，见 §7.4）；与庭审共享模型/人设基线；详见 [brainstorm-legal-expert-product.md](brainstorm-legal-expert-product.md) |
| 侧栏「我的纠纷」或咨询入口 | **未做** | 实现时与 `app-rail`、§7.4 一致 |

---

## 卷宗整理稿与稿库（MVP §1.2、§7.4，2026-03-28）

| 项 | 状态 | 说明 |
|----|------|------|
| 对话结束 **默认一稿** +「用此稿进庭」；可选 **重新整理一版** 二选一 | **未做** | 见 [brainstorm-legal-expert-product.md](brainstorm-legal-expert-product.md) §0.3 |
| 稿库持久化 + **增删改查**（如 `data/brief-drafts.json`，名以实现为准） | **未做** | 每条稿含 id、结构化字段、可选 `consultSessionId` |
| **`/courtroom`（或案件进庭）从稿库选稿** 再开庭 | **未做** | 以选中稿的事实与说辞建议注入卷宗上下文；不可仅支持「咨询页直带」单一路径 |

---

## MVP §5 验收项总览

| §5 小节 | 主题 | 与上表对应 | 备注 |
|---------|------|------------|------|
| 5.1 | 庭审结构六阶段 | P3 | 未闭环 |
| 5.2 | 对抗体验（三席、发言方、阶段、短回合） | P3 | 阶段与四块未闭环 |
| 5.3 | 复盘结果 | P1 + 快照 | `buildReviewSnapshot` + 归档页已覆盖大部分文案字段 |
| 5.4 | 成长档案 | P2 | 独立页未做；页签部分覆盖 |
| 5.5 | 案件沉淀 | P0 + P1 | 案件列表 + 庭审归档列表 |
| 5.6 | 策略沉淀 | 部分 | `plaintiffTactics` / `defendantTactics` 在快照中 |
| 5.7 | 闭环七步 | 部分 | 缺 P3 则「完整对抗庭审」演示仍不完整 |

---

## 相关文档

- **数据模型与 `data/*.json` 形状**：[data-model.md](data-model.md)
- **页面 ASCII 线框索引**：[page-designs/README.md](page-designs/README.md)（含 [app-shell.md](page-designs/app-shell.md)、[settings.md](page-designs/settings.md)、[matters.md](page-designs/matters.md)、[consult.md](page-designs/consult.md)、[drafts.md](page-designs/drafts.md)）
- 产品头脑风暴：[brainstorm-legal-expert-product.md](brainstorm-legal-expert-product.md)
- 契约与字段：[p3-trial-sse-contract.md](p3-trial-sse-contract.md)、[warcases-snapshot-field-map.md](warcases-snapshot-field-map.md)
- 成长数据源：[lawyer-growth-profile.md](lawyer-growth-profile.md)
- V2 边界：[v2-evolution-not-in-mvp.md](v2-evolution-not-in-mvp.md)
