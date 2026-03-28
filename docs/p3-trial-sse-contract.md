# P3 庭审：阶段、单轮四块与 SSE 契约（草案）

供前后端对齐 [plaintiff-defendant-evolution-mvp.md](plaintiff-defendant-evolution-mvp.md) §2.1～2.2 与 §7.2 **P3-a / P3-b**。实现时可分里程碑：**先固定事件名与 JSON 形状，再替换 `POST /api/trial/stream` 内生成逻辑**。

## 1. 庭审阶段（phase）

与 MVP 六阶段一致，建议使用枚举字符串（英蛇形，便于日志与协议）：

| phase | 中文（产品文案可再包一层） |
|-------|----------------------------|
| `plaintiff_claim` | 原告主张 |
| `defendant_reply` | 被告答辩 |
| `issue_framing` | 争点确认 |
| `evidence_cross` | 举证质证 |
| `legal_debate` | 法律适用辩论 |
| `judgment` | 裁判结果 |

`currentPhase` 与 `activeSpeaker`（`plaintiff` | `defendant` | `judge`）由**服务端状态机**驱动；客户端仅渲染，不在前端自造阶段顺序（除非降级占位）。

## 2. 单轮结构化输出（round blocks）

每一「步」或「轮」在流式结束前应收口为一个对象（或增量字段最终合并为该对象）：

| 字段 | 类型 | 说明 |
|------|------|------|
| `claim` | string | 主张 |
| `evidence` | string | 证据（引用或摘要） |
| `attack` | string | 攻击点 |
| `response` | string | 回应点 |

法官相关（可与本轮并列或单独事件）：

| 字段 | 类型 | 说明 |
|------|------|------|
| `judgeFollowUp` | string? | 追问 |
| `judgePhaseNote` | string? | 阶段性判断 / 争点收束 |

## 3. SSE 事件建议形状

沿用现有 `text/event-stream`；在单条 `data:` JSON 上扩展字段，**新增字段须向后兼容**（旧客户端忽略未知键）。

### 3.1 元信息（可选，会话开始或阶段切换时）

```json
{
  "type": "trial_meta",
  "caseId": "case_…",
  "runId": "run_…",
  "currentPhase": "evidence_cross",
  "activeSpeaker": "defendant"
}
```

### 3.2 单轮结构化块（推荐在 `complete` 或阶段末发送一次合并结果）

```json
{
  "type": "round_structured",
  "phase": "evidence_cross",
  "speaker": "plaintiff",
  "blocks": {
    "claim": "…",
    "evidence": "…",
    "attack": "…",
    "response": "…"
  },
  "judge": {
    "followUp": "…",
    "phaseNote": "…"
  }
}
```

### 3.3 与现有流式兼容

当前实现以 `transcript[]` 条目为主。迁移策略：

1. 服务端在生成每个 Agent 片段时，同时填充 `round_structured`（或先写 `transcript`，最后一并补结构化）。
2. `buildReviewSnapshot` 逐步改为优先读 `complete.structuredReview` + 新的 `round` 数组（若存在）。

## 4. 前端展示（§2.4）

- 中央三席：根据 `activeSpeaker` 高亮。
- 阶段条：根据 `currentPhase` 高亮。
- 四块：绑定 `blocks` 四个键；法官区绑定 `judge`。

## 5. 非目标（本文件不定义）

- 鉴权、多租户。
- 自动进化与 Gene/Capsule（见 [v2-evolution-not-in-mvp.md](v2-evolution-not-in-mvp.md)）。
