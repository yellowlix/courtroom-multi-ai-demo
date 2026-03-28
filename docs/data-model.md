# 数据模型与持久化（对齐 MVP §7.4）

更新时间：2026-03-28  
说明：下列 **已实现** 形状以仓库 `server.js` 与页面逻辑为准；**规划中** 形状与 §1.2、§7.4 及对话定稿一致，实现时可微调字段名，但须保留 **主键与互链关系**。

---

## 1. 实体关系（概念）

```mermaid
flowchart LR
  ConsultSession[consultSessionId]
  Brief[briefId]
  Case[caseId]
  Run[runId]
  ReviewItem[reviewItem.id]
  ContextCard[contextCard.id]
  PromptProfile[prompt-profile]

  ConsultSession -->|0..n 稿| Brief
  Brief -->|进庭绑定| Case
  Case -->|1..n 场| Run
  Run -->|归档一条| ReviewItem
  ReviewItem -->|抽取来源| ContextCard
  ReviewItem -->|建议来源元数据| PromptProfile
```

---

## 2. 文件总览

| 文件（`data/`） | 状态 | 说明 |
|-----------------|------|------|
| `cases.json` | **已实现** | 案件列表 |
| `review-archive.json` | **已实现** | 庭审归档 / 复盘条目 |
| `context-library.json` | **规划中** | 上下文卡片库（§7.4） |
| `prompt-profile.json` | **规划中** | 共享基底 + 模式块 + 版本元数据（§7.4） |
| `brief-drafts.json` | **规划中** | 整理稿 CRUD（§1.2） |
| `consult-sessions.json` | **规划中** | 咨询会话与消息（§7.4 链条 1） |

`data/*.json` 通常应 **`.gitignore`**（与现有仓库策略一致）。

---

## 3. `cases.json`（已实现）

根对象：`{ "version": 1, "items": Case[] }`

**Case**（`POST /api/cases` 写入，见 `server.js`）：

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | string | `case_${timestamp}_…` |
| `title` | string | 标题 |
| `caseType` | string | 见下「案型字段」；MVP **仅劳动仲裁**，顶层标签**无民商/刑等区分**，筛选价值有限 |
| `summary` | string | 案情摘要 |
| `plaintiffClaim` | string | 原告诉求 |
| `defendantDirection` | string | 被告答辩方向 |
| `evidenceNotes` | string | 证据材料摘要 |
| `caseText` | string | 送入庭审的合并全文 |
| `createdAt` | string ISO | 创建时间 |

**案型字段 `caseType`（与劳动仲裁 MVP）**

- **前提**：**无历史数据包袱**（全新项目），不必为「旧版 JSON」保留额外语义。  
- **定稿**：**保留键** `caseType`，默认 **`劳动仲裁`**；**不作**民商刑等顶层区分，**无多案型筛选**。归档侧 `caseType` 可与案件一致填写。  
- **可选演进**：若将来要筛，改为 **劳动仲裁子类**（解除、工资、二倍工资、工伤认定等），**不是**「民事/刑事」顶层案型。  
- **首版 UI**：可不展示该输入，由服务端或默认值写入 `劳动仲裁`。

---

## 4. `review-archive.json`（已实现）

根对象：`{ "version": 1, "items": ReviewItem[] }`

**ReviewItem** 与快照字段以 [warcases-snapshot-field-map.md](warcases-snapshot-field-map.md) 为准；核心键：

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | string | 归档条目标识（列表 `?id=`） |
| `caseId` | string? | 关联案件；未从案件进庭时可为空 |
| `runId` | string? | 单场庭审标识 |
| `title` | string | 展示标题 |
| `createdAt` | string ISO | 排序 |
| `winner` / `judgeReason` / `issueDigest` / … | — | 见字段映射表 |

---

## 5. `context-library.json`（规划中）

根对象建议：`{ "version": 1, "items": ContextCard[] }`

**ContextCard**（卡片 CRUD；注入策略见 §7.4「仅启用 + 固定顺序 + 长度上限」）：

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `id` | string | 是 | 稳定 id |
| `title` | string | 是 | 卡片标题 |
| `body` | string | 是 | 注入正文（拼接进请求前可截断） |
| `enabled` | boolean | 是 | 是否参与注入 |
| `sortOrder` | number | 否 | 固定排序；缺省可用 `createdAt` |
| `sourceCaseId` | string? | 否 | 来源案件 |
| `sourceRunId` | string? | 否 | 来源场次 |
| `createdAt` / `updatedAt` | string ISO | 建议 | 审计 |

可选：`pending` 队列或 `status` 是否待确认，以实现为准（§7.4 允许附在库内或仅内存）。

---

## 6. `prompt-profile.json`（规划中）

与 [brainstorm-legal-expert-product.md](brainstorm-legal-expert-product.md) **§5.4**、MVP §7.4「共享基底 + 模式增量块」一致。

建议形状（可整体包一层 `version: 1`）：

| 区块 | 说明 |
|------|------|
| `base` | 共享基底：人格、合规、劳动仲裁域等 |
| `modes` | 键为模式 id（如 `consult`、`plaintiff`、`defendant`、`judge`），值为该模式附加说明或覆盖块正文 |
| `meta` | 可选：`baseVersion`、`modeVersions`、`lastSavedAt`、`changelog`、`derivedFromRunIds`（来源归档） |

具体键名与是否分文件内嵌数组，由实现选定；**须**能表达「基底与模式块独立演进」。

---

## 7. `brief-drafts.json`（规划中）

根对象建议：`{ "version": 1, "items": BriefDraft[] }`

**BriefDraft**：与 **新建案件** 字段 **同一卷宗模型**（MVP §1.2），至少包含：

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | string | `briefId` |
| `consultSessionId` | string? | 来源咨询会话 |
| `title` / `summary` / `plaintiffClaim` / `defendantDirection` / `evidenceNotes` | string | 与 Case 对齐的可编辑字段 |
| `createdAt` / `updatedAt` | string ISO | 稿库排序与审计 |

`caseId` 可在 **挂接到案** 时写入（`/matters`），非每稿必有。

---

## 8. `consult-sessions.json`（规划中）

根对象建议：`{ "version": 1, "items": ConsultSession[] }`

**ConsultSession**：

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | string | `consultSessionId` |
| `messages` | array | `{ role, content, createdAt? }[]` 或等价 |
| `briefId` | string? | 当前主整理稿（1:1 默认；多稿时见 §7.4） |
| `createdAt` / `updatedAt` | string ISO | 会话生命周期 |

与 **`POST /api/consult/stream`**（SSE，§7.4）配合：流式结束后更新 `messages` 并可能生成/更新 `briefId`。

---

## 9. 标识符约定

| ID | 形态（建议） | 用途 |
|----|----------------|------|
| `caseId` | `case_*`（现网） | 案件、归档筛选、进庭 |
| `runId` | 每场唯一 | 单场庭审、归档、Prompt 来源追溯 |
| `briefId` | 自定义 uuid 或 `brief_*` | 整理稿、咨询关联 |
| `consultSessionId` | 自定义 | 咨询持久化 |
| 归档 `id` | 与 `review-archive` 条目一致 | 列表与详情 |

---

## 10. 相关文档

- 归档字段明细：[warcases-snapshot-field-map.md](warcases-snapshot-field-map.md)
- 路由与治理持久化一句表：[frontend-routing-styles.md](frontend-routing-styles.md)
- 页面线框：`page-designs/prompt-context.md`

---

## 11. 对照「数据库设计」技能：当前 JSON 下**必要**与**可缓**

技能要点：**该拆表时拆**（重复更新、关系清晰、查询受益）；**该嵌套时嵌**（总是一起读、少变、图省事）。本项目 **未立项** 上 PostgreSQL/SQLite；下表表示 **逻辑上** 若迁移关系库时 **建议独立成「表」的实体** vs **可继续 JSON 文档**。

### 11.1 逻辑实体必要性（P0 = 闭环必须有）

| 逻辑实体 | 对应 JSON / 文件 | 必要性 | 说明 |
|----------|-------------------|--------|------|
| **案件 Case** | `cases.json` | **P0** | `caseId` 贯穿庭审、归档筛选 |
| **归档条目 ReviewItem**（一场 run 一条） | `review-archive.json` | **P0** | `caseId`+`runId` 已产品定稿；复盘与抽取来源 |
| **咨询会话 ConsultSession** | `consult-sessions.json`（规划） | **P0** | 链条 1 持久化 + 与稿互链 |
| **整理稿 BriefDraft** | `brief-drafts.json`（规划） | **P0** | §1.2 稿库与进庭 |
| **上下文卡片 ContextCard** | `context-library.json`（规划） | **P1** | 治理闭环；多行 CRUD，**上库时最宜独立表**（`enabled`、`sort_order` 可索引） |
| **Prompt 配置 PromptProfile** | `prompt-profile.json`（规划） | **P1** | **单行文档型** 即可；上库可用 **一行 JSON 列** 或 KV，**不必**拆成多表 |

### 11.2 可选规范化（非 MVP 必做）

| 主题 | 建议 | 何时需要 |
|------|------|----------|
| **ConsultMessage 独立表** | `messages[]` 从会话行拆成 `consult_messages(session_id, seq, role, content, …)` | 消息量很大、要按条检索或分页时 |
| **Brief ↔ Case 多对多** | 中间表 `brief_case(brief_id, case_id)` | 一稿多案或一案多稿**真实出现**时；当前 §7.4 以 **稿上可选 `caseId`** 为主 |
| **Prompt 版本历史表** | `prompt_revision(id, profile_snapshot, derived_from_run_ids, …)` | 要强审计/回滚列表时；首版 **单文件 + meta** 即可 |

### 11.3 上库时索引思路（实现时再说）

- **`review_items(case_id, created_at)`**：按案拉归档列表。  
- **`context_cards(enabled, sort_order)`** 或 **`(enabled, created_at)`**：注入拼接顺序。  
- **`cases(created_at)`**：列表页排序。  

### 11.4 结论（与技能一致）

- **现阶段**：**不必**为 MVP 引入数据库；`data/*.json` + 明确 **主键与外键式字段**（`caseId`、`runId`、`briefId`）已够。  
- **最先值得表化的**（若迁 SQLite）：**`context_cards`**（多行筛选）、**`consult_messages`**（若消息变长）。  
- **可长期文档化**：**`prompt_profile` 整包**、**`ReviewItem` 快照大字段**（已是半结构化展示用）。  
- **库选型**：技能不默认 PostgreSQL；若只单机部署，**SQLite** 足够；多用户/公网再上 §7.4 另议。
