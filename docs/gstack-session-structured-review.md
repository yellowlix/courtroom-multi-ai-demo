# Gstack 会话落档：结构化复盘（2026-03-26）

本文档将「结构化复盘」相关实现讨论中的 **gstack 取向**（预合并评审、工程落地、QA 验证）固化为可检索记录，便于后续 ship / 复盘对齐。

---

## 1. 会话范围与目标

| 项 | 说明 |
|----|------|
| 功能 | 五轮庭审结束后，服务端再调一次模型，产出约定字段的 JSON；与现有 `buildReviewSnapshot` **合并**（结构化优先，缺项回退启发式）。 |
| 载荷 | SSE `complete`（及非流式 `handleTrial` 响应）增加 `structuredReview`、`structuredReviewFailed`。 |
| 前端 | `normalizeStructuredReview` + `buildReviewSnapshot(..., structuredRaw)`；`/review` 详情展示「结构化复盘 / 启发式归纳」来源标签（`reviewSource`）。 |
| 兼容 | 优先 `response_format: json_object`；不支持时普通补全并解析 JSON；失败则 `structuredReview: null`，全链路仍可用启发式归档。 |

---

## 2. 评审结论（对齐 gstack `/review` 思路）

| 维度 | 结论 |
|------|------|
| **合并策略** | 结构化字段覆盖启发式同名字段；未覆盖项保留启发式，避免空窗。 |
| **枚举与校验** | `winner` 限制为 `plaintiff` \| `defendant` \| `unclear`；服务端与客户端二次规范化，防止脏数据污染归档。 |
| **失败语义** | 结构化调用失败**不阻断**庭审完成事件；通过 `structuredReviewFailed` 与日志区分，便于监控。 |
| **LLM 信任边界** | 复盘 JSON 仅经服务端生成与校验后再下发；前端不把未校验片段当作唯一真相源。 |
| **布局/UI** | 复盘详情 meta 区保持三列栅格（案型+来源、模型、轮次），避免为加标签破坏列对齐。 |

---

## 3. 工程建议（对齐 gstack `/plan-eng-review`）

1. **可观测性**：关注 `structuredReviewFailed: true` 比例；服务端 `Structured review failed`（或等价日志）便于判断模型/API 能力缺口。  
2. **契约演进**：后续若增加字段，优先扩展同一 JSON schema，并与 `normalizeRecord` / `buildReviewSnapshot` 同步，避免双轨漂移。  
3. **可选一致**：主站 `index.html` 若存在内嵌「最近一次复盘」预览，可按需展示 `reviewSource`，与 `/review` 语义一致（当前非阻塞）。  
4. **持久化**：归档仍以 localStorage + `review-archive.json` 为主；全量 DB 与案件 ID 对齐见 `page-implementation-matrix.md` 第 5 节长期项。

---

## 4. QA 清单（对齐 gstack `/qa`）

- [ ] 跑通一场完整五轮流式庭审，`complete` 中含 `structuredReview` 或明确的失败标记。  
- [ ] 打开 `/review`，选中该案，详情区显示 **结构化复盘** 或 **启发式归纳** 标签，三列 meta 无错位。  
- [ ] 在禁用或不支持 `json_object` 的 API 上验证：回退补全 + 解析仍可能成功；彻底失败时归档仍为启发式且无白屏。  
- [ ] 浏览器控制台无未处理异常；必要时记录 `structuredReviewFailed` 与网络二次请求状态。

---

## 5. 文档与代码锚点

| 说明 | 位置 |
|------|------|
| 页面/能力矩阵 | `docs/page-implementation-matrix.md`（「结构化裁判驱动复盘」为 **部分**） |
| 服务端二次调用 | `server.js` → `runStructuredReview`；`handleTrialStream` / `handleTrial` |
| 合并与归档 | `index.html` → `buildReviewSnapshot`、`recordReviewSnapshot` |
| 复盘页展示 | `review-page.js` → `normalizeRecord`、`renderDetail`、文案键 `reviewSourceStructured` / `reviewSourceHeuristic` |

---

## 6. 仍开放的优先级（矩阵第 5 节延续）

- 后端持久化案件与 review archive、导出与分享。  
- PRD 七阶段 / 单轮结构化五字段 UI 与现网五 Agent 轮次对齐。  
- Gene/Capsule/Arena 在 schema 稳定后再接。

---

*本文件为过程记录，产品规格仍以 `docs/page-designs` 与 PRD 为准。*
