# V2：进化引擎 — 本迭代不开发范围

本文档落实 [plaintiff-defendant-evolution-mvp.md](plaintiff-defendant-evolution-mvp.md) §6（MVP 不优先）与产品 PRD 中长期能力的边界说明。

## 本迭代（黑客松 / MVP）明确不包含

- **评测竞技场（Arena）** 多版本对打、回放与指标大盘（PRD §6.6）。
- **策略基因库（Gene）**、**战例胶囊（Capsule）**、**版本谱系** 的完整管理与自动升级流水线（PRD §6.4～6.5）。
- **群体进化**、复杂 **治理后台**（权限、回滚策略等）（MVP §6）。

## PRD 中的定位

上述能力仍保留在 [plaintiff-defendant-evolution-product-prd.md](plaintiff-defendant-evolution-product-prd.md) 作为产品愿景与后续里程碑；**不在当前仓库立项实现**，避免与 §7.4 时间盒冲突。

## MVP 已预留的「进化」挂钩

- 每场复盘快照中的 **策略数组**（`plaintiffTactics` / `defendantTactics`）。
- **`caseId` + `runId`** 战例维度，便于日后把归档接入训练/评测管道。

## 何时重启评审

当出现 **公网 / 多用户**、或需要 **正式律师版本与候选版本** 时，应在 `plaintiff-defendant-evolution-mvp.md` §7.4 **新增决断行** 后再开发对应模块。
