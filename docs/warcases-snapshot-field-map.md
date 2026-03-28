# 庭审归档（原战例库同源）：快照字段对齐说明

> 产品与路由：**战例索引与庭审归档已合并**为 **`/review`**；本文档文件名保留历史含义，字段仍适用于归档列表与详情。

数据源：**同一套归档**。`GET /api/reviews` 返回 `items[]`，与 `index.html` 中 `buildReviewSnapshot` 写入、`review-page.js` 中 `normalizeRecord` 读取的字段一致。

## 写入路径

1. 庭审结束：`buildReviewSnapshot(caseText, transcript, model, structuredRaw)`（[`index.html`](../index.html)）。
2. 合并入 `reviewArchive`，`POST /api/reviews` 传 `{ items: reviewArchive }`（[`server.js`](../server.js) `handlePostReviews`），持久化 `data/review-archive.json`。

## 字段映射表

| 快照字段 (`buildReviewSnapshot`) | API / 归档 | `normalizeRecord` 输出 | 战例/归档 UI |
|----------------------------------|------------|-------------------------|--------------|
| `id` | 是 | `id` | 列表选中、`?id=` |
| `caseId` | 是 | `caseId` | 关联案件、`?caseId=` 筛选 |
| `runId` | 是 | `runId` | 本场场次标识 |
| `title` | 是 | `title` | 卡片标题 |
| `caseType` | 是 | `caseType` | 标签 |
| `model` | 是 | `model` | 元信息 |
| `transcriptCount` | 是 | `transcriptCount` | 轮次 |
| `createdAt` | 是 | `createdAt` | 时间排序 |
| `winner` | 是 | `winner` | 胜负徽章 |
| `caseSummary` | 是 | `caseSummary[]` | 摘要区 |
| `excerpt` | 是 | `excerpt` | 摘录 |
| `judgeReason` | 是 | `judgeReason` | 法官理由 |
| `issueDigest` | 是 | `issueDigest[]` | 争点 |
| `evidenceDigest` | 是 | `evidenceDigest[]` | 证据 |
| `plaintiffAdvantage` / `plaintiffWeakness` | 是 | 同左 | 原告评估 |
| `defendantAdvantage` / `defendantWeakness` | 是 | 同左 | 被告评估 |
| `plaintiffTactics` / `defendantTactics` | 是 | 数组 | 策略标签 |
| `reviewSource` | `structured` / `heuristic` | 规范化 | 结构化/启发式 |

## 无 `caseId` / `runId` 的条目

未绑定案件的庭审可能缺少 `caseId`（或 `runId`）。**仍展示**（[`review-page.js`](../review-page.js)）；筛选「全部案件」时包含此类条目。全新部署无历史包袱时，以 **自案件进庭** 为主即可减少空值。

## 相关代码位置

- 快照构建：`index.html` → `buildReviewSnapshot`
- 列表与详情：`review-page.js` → `normalizeRecord`、`renderDetail`
- 归档页：`review.html`（合并后不再使用 `warcases` 变体；`/warcases` → `/review`）
