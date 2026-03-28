# Courtroom Multi-Agent Demo Design System

## Product Intent

This page is a learning workspace for understanding multi-agent collaboration patterns, not a consumer-facing polished product. The UI should prioritize:

- readability during long live streams
- quick comparison between rounds
- clear mapping of agent role -> prompt -> output
- visible context propagation

## Current Visual Direction

- Editorial courtroom aesthetic
- Warm parchment surfaces and legal-document references
- Serif typography for authority and theatrical tone
- Sticky inspector for analytical reading

## Core UX Principles

1. Keep primary attention on live debate content.
2. Keep prompt/context details available, but secondary.
3. Make “which round am I looking at?” obvious at all times.
4. Avoid making later rounds feel exponentially heavier than early rounds.
5. Make learning about prompt passing and context inheritance effortless.

## Current Information Hierarchy

1. Live courtroom stage
2. Selected round metadata
3. Prompt Inspector
4. Global explanation and controls

## Improvement Opportunities

- stronger stage rhythm between rounds
- better contrast between prosecutor and defense roles
- more explicit context lineage visualization
- more compact round cards
- prompt comparison tools

---

## Superdesign 与页面实现对齐（`docs/page-designs` + CSS）

以下与 **`app-shell.md`**、**`ascii-conventions.md`**、**`settings.md`** 及现网样式 **必须一致**；迭代 Superdesign 草稿或落地 SPA 时以此为验收清单。

### 对齐范围（仅限三类，其余勿动）

| 范围 | 内容 |
|------|------|
| **侧栏** | `#appRail`、折叠、导航项顺序与路由、`.app-rail__*` 类语义（见上节「左侧栏」与 `app-shell.md`）。 |
| **顶栏** | 右侧主列 **顶行**：品牌/标题区 + **本页操作**（与侧栏入口不重复）；背景与边框沿用羊皮纸体系，**不**另做一套顶栏色板。 |
| **整体风格** | `court-shared.css` 令牌、body 渐变背景、`.parchment-card`、字体（Cormorant / Noto Serif SC）、圆角与阴影层级。 |

**主内容区**：仅允许呈现 **各业务页 `page-designs/*.md` 已写明的模块**；表单字段、表格列须与 **`docs/data-model.md`** 及 **MVP**（`plaintiff-defendant-evolution-mvp.md` §7.4、§1.2）一致。**禁止**在稿图或实现中擅自增加未定义的字段、开关、指标、导航项或业务功能。

### 令牌与表面（`css/court-shared.css`）

- **禁止**自造紫色/粉色/霓虹或与羊皮纸冲突的渐变。
- 正文与标题色：**`--ink` `#26170f`**、次要 **`--muted` `#6c5446`**；强调与主按钮：**`--accent` `#8f2323`**（深沿 **`--accent-deep` `#6b1a1a`**）；点缀 **`--gold` `#a78342`**。
- **背景**：`body` 双层 radial + linear 渐变（见文件内联），**不**改为冷灰或纯平白主背景。
- **卡片**：`.parchment-card` — `backdrop-filter`、`border` 用 `rgba(56, 31, 16, …)`、`box-shadow` 用 `--shadow` 系。
- **字体**：展示 **Cormorant Garamond**，正文 **Noto Serif SC**（与 `theme.md` / 现网一致）。

### 左侧栏（`css/app-rail.css`）

- 容器 **`#appRail`**：展开 **220px**；**`#appRail.app-rail--collapsed`** **64px**；过渡 **220ms ease**。
- **顶区** **`.app-rail__top`** + **`.app-rail__toggle`**：**40×40px**、圆角 **12px**、边框与 hover 态按文件实现。
- **分区标题** **`.app-rail__section-title`**：**10px**、uppercase、字距 **0.16em**、muted 棕色；收起时隐藏。
- **导航项** **`.app-rail__item`**：最小高度 **44px**、圆角 **12px**；**`.app-rail__item--active`** 为 **accent 红渐变** + 浅色字 **`#fff7ef`**（与现网一致）。
- **收起**：**`.app-rail__label`**、**`.app-rail__badge`** 隐藏；项内 **仅图标居中**。
- **顺序与文案（MVP）**：法律咨询 **`/consult`** → 我的纠纷 **`/matters`** → 庭审大厅 **`/courtroom`** → 上下文与 Prompt **`/prompt-context`** → 分隔 → **归档** 庭审归档 **`/review`** → 分隔 → **设置** **`/settings`**（底部，见 `app-shell.md`）。
- **持久化**：折叠状态键 **`court_app_rail_collapsed`**（与 `js/app-rail.js` 一致）。

### Superdesign CLI 对齐用法

API 可用时，对每个 **`mvp-draft-ids.json`** 中的 `draftId` 执行：

`superdesign iterate-design-draft --draft-id <id> -p "<对齐说明，见 align-drafts-to-spec.ps1 内全文>" --mode replace --json`  
并传入 **`--context-file`**：`.superdesign/design-system.md`、`.superdesign/init/theme.md`、`css/court-shared.css`、`css/app-rail.css`、`docs/page-designs/app-shell.md`、`docs/page-designs/settings.md`（可选 `ascii-conventions.md`）、**`docs/data-model.md`**（约束字段边界）。

仓库脚本：**`.superdesign/align-drafts-to-spec.ps1`**（批量 replace）。若遇 **502**，稍后重试或单条重跑。

**对齐迭代时**：提示词须写明 **只改侧栏、顶栏与全局风格**；**不得**新增 `data-model.md` / MVP 未出现的控件与数据字段。
