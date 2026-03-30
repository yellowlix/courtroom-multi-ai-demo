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
| `brief-drafts.json` | **迁移中** | 旧“整理稿”兼容层，不再作为最终业务对象 |
| `case-profiles.json` | **定稿** | 案件详情（卷宗层） |
| `hearing-prep-briefs.json` | **定稿** | 开庭备庭稿（我方备庭 + 对方抗辩预测） |
| `arbitration-cases.json` | **定稿** | 仲裁案件壳对象 |
| `arbitration-runs.json` | **定稿** | 单次开庭场次记录 |
| `consult-sessions.json` | **定稿** | 咨询会话与消息（链条起点） |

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

## 7. `brief-drafts.json`（迁移层）

旧 `BriefDraft` 保留仅用于迁移，不再作为最终产品对象。其旧字段将逐步拆分进入：

- `case-profiles.json`
- `hearing-prep-briefs.json`
- `arbitration-cases.json`

字段迁移方向：

- `summary` → `案件详情.事实概述`
- `plaintiffClaim` → `案件详情.仲裁请求列表` + `开庭备庭稿.我方核心主张列表`
- `defendantDirection` → `开庭备庭稿.对方可能抗辩预测列表`
- `evidenceNotes` → `案件详情.证据列表`
- `caseText` → 改为运行时由 `案件详情 + 开庭备庭稿` 拼装，不再作为主存字段

---

## 8. `consult-sessions.json`（定稿）

根对象建议：`{ "version": 1, "items": ConsultSession[] }`

**ConsultSession**：

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | string | `consultSessionId` |
| `title` | string | 会话标题；可由首轮提问或首个附件名自动生成 |
| `archived` | boolean | 是否已归档；归档后仍可恢复并继续追问 |
| `案件详情ID` | string? | 咨询生成的案件详情 |
| `开庭备庭稿ID` | string? | 咨询生成的开庭备庭稿 |
| `messages` | array | `ConsultMessage[]`；保留完整对话与附件记录 |
| `createdAt` / `updatedAt` | string ISO | 会话生命周期 |

**ConsultMessage**：

| 字段 | 类型 | 说明 |
|------|------|------|
| `role` | string | `user` \| `assistant` |
| `content` | string | 消息正文；允许空字符串，但此时应至少存在附件 |
| `attachments` | array? | `ConsultAttachment[]`；首版主要用于用户消息 |
| `createdAt` | string ISO | 消息时间 |

**ConsultAttachment**：

| 字段 | 类型 | 说明 |
|------|------|------|
| `fileName` | string | 原文件名 |
| `mimeType` | string? | 文件类型 |
| `size` | number? | 文件大小 |
| `textContent` | string? | 文本类文件提取出的正文摘录；非文本文件可为空 |

与 **`POST /api/consult/stream`** 配合：流式结束后更新 `messages`，后续通过生成动作产出 `案件详情` 与 `开庭备庭稿`。

---

## 9. `case-profiles.json`（定稿）

根对象建议：`{ "version": 1, "items": CaseProfile[] }`

**CaseProfile（案件详情）**

| 字段 | 类型 | 说明 |
|------|------|------|
| `案件详情ID` | string | 主键 |
| `来源咨询会话ID` | string? | 来源咨询 |
| `争议类型` | string | 如解除劳动合同争议 |
| `申请人信息` | object | 主体信息 |
| `被申请人信息` | object | 主体信息 |
| `劳动关系信息` | string | 劳动关系基础描述 |
| `事实概述` | string | 客观案情摘要 |
| `时间线` | array | 关键事件顺序 |
| `仲裁请求列表` | array | 每项请求单列 |
| `争议焦点列表` | array | 仲裁庭关注问题 |
| `证据列表` | array | 证据目录及证明目的 |
| `风险提示` | string | 当前缺口或争议风险 |
| `创建时间` / `更新时间` | string ISO | 审计 |

---

## 10. `hearing-prep-briefs.json`（定稿）

根对象建议：`{ "version": 1, "items": HearingPrepBrief[] }`

**HearingPrepBrief（开庭备庭稿）**

| 字段 | 类型 | 说明 |
|------|------|------|
| `开庭备庭稿ID` | string | 主键 |
| `来源咨询会话ID` | string? | 来源咨询 |
| `关联案件详情ID` | string | 对应案件详情 |
| `我方角色` | string | 申请人 / 被申请人 |
| `对方真实答辩是否已获取` | boolean | 区分真实答辩与预测抗辩 |
| `对方答辩来源` | string? | 若已取得答辩书，记录来源 |
| `我方开场陈述` | string | 我方首轮陈述 |
| `我方核心主张列表` | array | 我方主张 |
| `我方举证计划` | array | 举证顺序与目的 |
| `对方可能抗辩预测列表` | array | 对方可能攻击路径 |
| `针对抗辩回应预案列表` | array | 我方预设回应 |
| `仲裁庭可能发问列表` | array | 重点准备问题 |
| `我方最后陈述要点` | array | 收束陈述 |
| `调解建议` | array | 调解空间提示 |
| `创建时间` / `更新时间` | string ISO | 审计 |

---

## 11. `arbitration-cases.json`（定稿）

根对象建议：`{ "version": 1, "items": ArbitrationCase[] }`

**ArbitrationCase（仲裁案件）**

| 字段 | 类型 | 说明 |
|------|------|------|
| `仲裁案件ID` | string | 主键 |
| `案件标题` | string | 展示名 |
| `案件类型` | string | 劳动仲裁 |
| `关联案件详情ID` | string | 输入卷宗 |
| `关联开庭备庭稿ID` | string | 输入备庭稿 |
| `案件状态` | string | 待开庭 / 开庭中 / 已复盘 |
| `创建时间` / `更新时间` | string ISO | 审计 |

---

## 12. `arbitration-runs.json`（定稿）

根对象建议：`{ "version": 1, "items": ArbitrationRun[] }`

**ArbitrationRun（开庭场次）**

| 字段 | 类型 | 说明 |
|------|------|------|
| `开庭场次ID` | string | 主键 |
| `关联仲裁案件ID` | string | 所属案件 |
| `关联案件详情ID` | string | 输入卷宗 |
| `关联开庭备庭稿ID` | string | 输入备庭稿 |
| `当前阶段` | string | 核对身份 / 申请人陈述 / 质证 / 辩论等 |
| `发言记录列表` | array | 每轮仲裁发言 |
| `结构化复盘草稿` | object | 庭审完成后的结构化结果 |
| `开始时间` / `结束时间` | string ISO | 本场时序 |

---

## 13. 标识符约定

| ID | 形态（建议） | 用途 |
|----|----------------|------|
| `consultSessionId` | `consult_*` | 咨询会话 |
| `caseProfileId` | `profile_*` | 案件详情 |
| `hearingPrepBriefId` | `prep_*` | 开庭备庭稿 |
| `caseId` | `case_*` | 仲裁案件 |
| `runId` | `run_*` | 单次开庭场次 |
| `reviewId` | `review_*` | 复盘归档 |

---

## 14. 相关文档

- 归档字段明细：[warcases-snapshot-field-map.md](warcases-snapshot-field-map.md)
- 路由与治理持久化一句表：[frontend-routing-styles.md](frontend-routing-styles.md)
- 页面线框：`page-designs/prompt-context.md`

---

## 15. 对照「数据库设计」技能：当前 JSON 下**必要**与**可缓**

技能要点：**该拆表时拆**（重复更新、关系清晰、查询受益）；**该嵌套时嵌**（总是一起读、少变、图省事）。本项目 **未立项** 上 PostgreSQL/SQLite；下表表示 **逻辑上** 若迁移关系库时 **建议独立成「表」的实体** vs **可继续 JSON 文档**。

### 15.1 逻辑实体必要性（P0 = 闭环必须有）

| 逻辑实体 | 对应 JSON / 文件 | 必要性 | 说明 |
|----------|-------------------|--------|------|
| **案件 Case** | `cases.json` | **P0** | `caseId` 贯穿庭审、归档筛选 |
| **归档条目 ReviewItem**（一场 run 一条） | `review-archive.json` | **P0** | `caseId`+`runId` 已产品定稿；复盘与抽取来源 |
| **咨询会话 ConsultSession** | `consult-sessions.json` | **P0** | 链条起点，保留原始咨询与附件 |
| **案件详情 CaseProfile** | `case-profiles.json` | **P0** | 客观卷宗层，供仲裁案件与开庭使用 |
| **开庭备庭稿 HearingPrepBrief** | `hearing-prep-briefs.json` | **P0** | 我方备庭与对方抗辩预测 |
| **仲裁案件 ArbitrationCase** | `arbitration-cases.json` | **P0** | 绑定案件详情与备庭稿的流程壳 |
| **开庭场次 ArbitrationRun** | `arbitration-runs.json` | **P0** | 一案多次开庭的运行记录 |
| **上下文卡片 ContextCard** | `context-library.json`（规划） | **P1** | 治理闭环；多行 CRUD，**上库时最宜独立表**（`enabled`、`sort_order` 可索引） |
| **Prompt 配置 PromptProfile** | `prompt-profile.json`（规划） | **P1** | **单行文档型** 即可；上库可用 **一行 JSON 列** 或 KV，**不必**拆成多表 |

### 15.2 可选规范化（非 MVP 必做）

| 主题 | 建议 | 何时需要 |
|------|------|----------|
| **ConsultMessage 独立表** | `messages[]` 从会话行拆成 `consult_messages(session_id, seq, role, content, …)` | 消息量很大、要按条检索或分页时 |
| **CaseProfile ↔ ArbitrationCase 多对多** | 中间表或版本引用 | 若同一案件详情需派生多仲裁案件时考虑 |
| **HearingPrepBrief 版本历史** | `hearing_prep_brief_revisions` | 若同一案件需要多轮备庭稿比对时考虑 |
| **Prompt 版本历史表** | `prompt_revision(id, profile_snapshot, derived_from_run_ids, …)` | 要强审计/回滚列表时；首版 **单文件 + meta** 即可 |

### 15.3 上库时索引思路（实现时再说）

- **`review_items(case_id, created_at)`**：按案拉归档列表。  
- **`context_cards(enabled, sort_order)`** 或 **`(enabled, created_at)`**：注入拼接顺序。  
- **`arbitration_cases(created_at)`**：案件列表排序。  
- **`arbitration_runs(arbitration_case_id, started_at)`**：案件下历史场次。  

### 15.4 结论（与技能一致）

- **现阶段**：**不必**为 MVP 引入数据库；`data/*.json` + 明确 **主键与外键式字段**（`caseId`、`runId`、`briefId`）已够。  
- **最先值得表化的**（若迁 SQLite）：**`context_cards`**、**`consult_messages`**、**`arbitration_runs`**。  
- **可长期文档化**：**`prompt_profile` 整包**、**`ReviewItem` 快照大字段**（已是半结构化展示用）。  
- **库选型**：技能不默认 PostgreSQL；若只单机部署，**SQLite** 足够；多用户/公网再上 §7.4 另议。
