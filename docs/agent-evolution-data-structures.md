# Agent 进化能力数据结构图
更新时间：2026-03-26

## 1. 文档目的

这份文档用于把“原被告对抗式可进化 AI 法庭”里的进化能力拆成清晰的数据结构层次，作为后续页面设计、后端建模、案件归档和进化系统实现的统一参考。

当前设计目标不是一次性实现完整进化引擎，而是先明确：
- 每场案件需要记录什么
- 律师成长记录如何沉淀
- Gene / Capsule / Arena / Evolution Ledger 分别承担什么职责

## 2. 总体结构图

```mermaid
flowchart LR
  A["Case"] --> B["Round"]
  A --> C["Issue"]
  A --> D["Evidence"]
  A --> E["JudgeResult"]

  B --> F["Argument"]
  B --> G["PromptTrace"]

  A --> H["CaseArchive"]

  H --> I["GrowthRecord"]
  I --> J["Gene"]
  I --> K["Capsule"]

  J --> L["AgentVersion"]
  K --> L

  L --> M["ArenaMatch"]
  M --> N["EvolutionLedger"]
  N --> L
```

## 3. 案件层

案件层负责描述“每场庭审发生了什么”，是后续复盘、成长和进化的基础。

```mermaid
classDiagram
  class Case {
    string id
    string title
    string caseType
    string summary
    string plaintiffClaim
    string defendantDefense
    string status
    datetime createdAt
    string plaintiffVersionId
    string defendantVersionId
  }

  class Issue {
    string id
    string caseId
    string title
    string description
    int priority
  }

  class Evidence {
    string id
    string caseId
    string name
    string type
    string content
    string source
    float credibility
  }

  class Round {
    string id
    string caseId
    int order
    string phase
    string agentRole
    string agentName
    string output
    datetime createdAt
  }

  class Argument {
    string id
    string roundId
    string claim
    string evidence
    string attackPoint
    string responsePoint
  }

  class PromptTrace {
    string id
    string roundId
    string systemPrompt
    string userPrompt
    string[] contextSources
    int contextCount
  }

  class JudgeResult {
    string id
    string caseId
    string winner
    string reason
    string[] keyIssues
    string[] keyEvidence
    float confidence
  }

  Case --> Issue
  Case --> Evidence
  Case --> Round
  Case --> JudgeResult
  Round --> Argument
  Round --> PromptTrace
```

### 3.1 说明

- `Case`
  - 代表一场完整案件
  - 保存原告/被告输入、案型、状态和所使用的律师版本
- `Issue`
  - 保存案件中的争点
  - 后续复盘页和法官归纳都应围绕 `Issue` 展示
- `Evidence`
  - 保存证据材料
  - 后续可以加入证据可信度、证据类型和证据引用关系
- `Round`
  - 表示庭审中的一轮输出
  - 与当前前端的阶段和 agent 卡片天然对应
- `Argument`
  - 把每轮输出拆成结构化字段
  - 对应 MVP 里的“主张 / 证据 / 攻击点 / 回应点”
- `PromptTrace`
  - 保存 prompt 和上下文继承链
  - 对应当前右侧“提示链”
- `JudgeResult`
  - 表示裁判结果
  - 后续必须尽量结构化返回，避免只靠文本关键词猜输赢

## 4. 成长层

成长层负责描述“律师从案件里学到了什么”，是从案件数据走向能力资产的过渡层。

```mermaid
classDiagram
  class CaseArchive {
    string id
    string caseId
    string caseType
    string winner
    string summary
    string[] keyIssues
    string[] keyEvidence
    string plaintiffTakeaway
    string defendantTakeaway
    datetime archivedAt
  }

  class GrowthRecord {
    string id
    string side
    string agentVersionId
    int totalHearings
    int favoredCount
    int pressuredCount
    string latestOutcome
    string latestReason
    string[] latestTactics
  }

  class Gene {
    string id
    string side
    string name
    string description
    string triggerCondition
    string targetGoal
    string[] applicableCaseTypes
    float score
    string status
  }

  class Capsule {
    string id
    string side
    string caseArchiveId
    string geneId
    string scenario
    string tacticSummary
    string resultImpact
    string judgeFeedback
    string riskBoundary
    float reuseScore
  }

  class AgentVersion {
    string id
    string side
    string versionName
    string parentVersionId
    string status
    string[] geneIds
    string[] capsuleIds
    datetime createdAt
  }

  CaseArchive --> GrowthRecord
  CaseArchive --> Capsule
  Gene --> Capsule
  Gene --> AgentVersion
  Capsule --> AgentVersion
```

### 4.1 说明

- `CaseArchive`
  - 表示一场案件的归档结果
  - 比当前“最新快照”更完整，适合作为后续复盘页和战例库基础
- `GrowthRecord`
  - 表示律师成长快照
  - 当前项目里已经有一个最小版的近似实现
- `Gene`
  - 表示可复用的策略基因
  - 不是完整 prompt，而是“在什么条件下，用什么打法，目标是什么”
- `Capsule`
  - 表示已验证战例胶囊
  - 用于记录 Gene 在某场案件中的实际使用结果
- `AgentVersion`
  - 表示原告律师或被告律师的一个正式版本
  - 后续只有经过验证的 Gene / Capsule 才能进入正式版本

## 5. 验证与进化层

验证层负责回答一个关键问题：新版本律师是否真的更强，而不是只在一两场案件里碰巧更好。

```mermaid
classDiagram
  class ArenaMatch {
    string id
    string candidateVersionId
    string baselineVersionId
    string caseId
    string mode
    string winner
    float legalAccuracy
    float evidenceFitness
    float stability
    float novelty
    datetime createdAt
  }

  class EvaluationSummary {
    string id
    string versionId
    int totalMatches
    float winRate
    float avgLegalAccuracy
    float avgEvidenceFitness
    float avgStability
    float avgNovelty
  }

  class EvolutionLedger {
    string id
    string side
    string fromVersionId
    string toVersionId
    string decision
    string reason
    string[] promotedGenes
    string[] promotedCapsules
    string[] rejectedChanges
    datetime createdAt
  }

  AgentVersion --> ArenaMatch
  ArenaMatch --> EvaluationSummary
  EvaluationSummary --> EvolutionLedger
```

### 5.1 说明

- `ArenaMatch`
  - 表示一场竞技场验证对局
  - 用于测试“新版本 vs 旧版本”是否有稳定提升
- `EvaluationSummary`
  - 表示多场竞技后的整体评估结果
  - 适合作为升级阈值判断依据
- `EvolutionLedger`
  - 表示一次正式进化决策
  - 用于说明为什么升级、为什么保留、为什么淘汰

## 6. 与当前实现的对应关系

当前项目已经部分触达这套结构，但还只停留在最前面的基础层。

### 6.1 当前已经有近似实现的部分

- `Case`
  - 现在以页面输入和单场请求的形式存在
- `Round`
  - 当前前端已经按阶段和 agent 渲染每轮输出
- `PromptTrace`
  - 当前右侧“提示链”已展示 system prompt / user prompt / context lineage
- `GrowthRecord`
  - 当前左侧“律师进化快照”和右侧“成长”页签已有最小真实联动

### 6.2 当前尚未实现的部分

- `Issue`
- `Evidence`
- `Argument`
- `JudgeResult` 的结构化结果
- `CaseArchive`
- `Gene`
- `Capsule`
- `AgentVersion`
- `ArenaMatch`
- `EvaluationSummary`
- `EvolutionLedger`

## 7. 推荐的最小落地顺序

建议不要一开始就上完整进化系统，而是按以下顺序逐层落地。

### 第一阶段：案件和复盘基础

先落这 6 个对象：
- `Case`
- `Round`
- `PromptTrace`
- `JudgeResult`
- `CaseArchive`
- `GrowthRecord`

这一阶段可以支撑：
- 基础复盘页
- 更可靠的成长快照
- 案件级归档

### 第二阶段：策略资产

再落：
- `Gene`
- `Capsule`
- `AgentVersion`

这一阶段可以支撑：
- 基础策略沉淀
- 律师版本概念
- 进化资产展示

### 第三阶段：验证与升级

最后落：
- `ArenaMatch`
- `EvaluationSummary`
- `EvolutionLedger`

这一阶段可以支撑：
- 新旧版本对打
- 版本升级决策
- 可解释的进化日志

## 8. 关键设计原则

- 不把“进化”理解成聊天上下文越来越长
- 不把“版本”伪装成没有验证支撑的数字标签
- 不把“成长”停留在静态展示层
- 所有升级都应有案件、策略、验证结果和日志支撑

## 9. 一句话总结

这套数据结构的目标，是先把“每场案子怎么打、谁赢、为什么赢”存清楚，再把“律师从中学到了什么”沉淀成 `Gene / Capsule`，最后用 `ArenaMatch + EvolutionLedger` 决定律师版本能不能升级。
