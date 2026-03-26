# Courtroom Multi-Agent Demo — Design System

> 产品级设计意图与 UX 原则（历史规范归档）。**视觉 token 与 Tailwind 映射**见下文「工程实现」与 `css/court-shared.css`；页面级说明见 `docs/page-designs/`。

---

## Product Intent

This page is a **learning workspace** for understanding multi-agent collaboration patterns, not a consumer-facing polished product. The UI should prioritize:

- readability during long live streams  
- quick comparison between rounds  
- clear mapping of **agent role → prompt → output**  
- visible context propagation  

---

## Current Visual Direction

- Editorial courtroom aesthetic  
- Warm parchment surfaces and legal-document references  
- Serif typography for authority and theatrical tone  
- Sticky inspector for analytical reading  

---

## Core UX Principles

1. Keep primary attention on **live debate content**.  
2. Keep prompt/context details available, but **secondary**.  
3. Make **“which round am I looking at?”** obvious at all times.  
4. Avoid making later rounds feel exponentially heavier than early rounds.  
5. Make learning about **prompt passing** and **context inheritance** effortless.  

---

## Current Information Hierarchy

1. Live courtroom stage  
2. Selected round metadata  
3. Prompt Inspector  
4. Global explanation and controls  

---

## Improvement Opportunities

- stronger **stage rhythm** between rounds  
- better **contrast** between prosecutor and defense roles  
- more explicit **context lineage** visualization  
- more **compact round cards**  
- **prompt comparison** tools  

---

## 工程实现：样式 token 与 Tailwind（本仓库）

| 层级 | 位置 | 说明 |
|------|------|------|
| **Token 真源** | `css/court-shared.css` 的 `:root` | 颜色（`--ink`、`--muted`、`--accent`、`--gold`、`--border`、`--border-subtle`、`--gold-border-soft` 等）、间距（`--space-*`）、圆角（`--radius-*`）、字体（`--font-body`、`--font-display`）、阴影（`--shadow`）。**改一处，全站跟。** |
| **Tailwind 映射** | `index.html`、`review.html` 内 `<script>tailwind.config` | 映射为 `text-ink`、`text-muted`、`text-accent`、`border-border-subtle`、`bg-paper`、`font-display`、`shadow-card` 等；新代码避免继续堆 `text-[#……]`。 |
| **已有组件壳** | `.parchment-card`、`app-rail__*`、`surface-switch` 等 | 新块先套现有 class，再改结构与文案。 |
| **约定** | 新 HTML | 不写新的裸 `#hex`；若 AI 稿里有，先 **迁入** `:root` 或 `tailwind.config` 再用语义类名。 |

**流程**：AI 或草稿 → 抽变量进 `court-shared.css`（缺则补）→ Tailwind `extend` 对齐 → HTML 只保留语义 class；需求变更改 **结构 + token**，避免整页重生成。

---

*与实现对照时，以 `docs/page-implementation-matrix.md` 与代码为准；上表「机会点」为方向性 backlog，非承诺排期。*
