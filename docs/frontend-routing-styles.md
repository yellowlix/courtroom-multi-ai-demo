# 多页路由与统一样式说明

更新时间：2026-03-28（增补：默认入口、`/matters`、`/drafts`；**§0 前端架构已定稿**）

## 0. 前端架构（已定稿，2026-03-28）

- **选型**：**Vite** + **前端路由（SPA）**（具体 UI 框架以仓库实现为准，如 React / Vue）。
- **分工**：**客户端** 单页壳承载已定稿 IA 中的 **`/consult`、`/matters`、`/drafts`、`/prompt-context`** 等路由与交互；**`server.js`（或后续等价后端）** 负责 **REST/SSE API**、环境变量中的模型调用、**托管构建产物**（`dist` 等）。
- **迁移**：现网 **`/courtroom`（`index.html`）、`/review`（`review.html`）及若干静态 HTML** 可在迭代内 **并存**（先接 SPA 外链或 iframe，或逐页迁入 SPA），**不**要求一日内删尽；以可演示闭环优先。
- **样式**：延续 **`court-shared.css` / `app-rail.css`** 设计令牌；构建侧可将变量迁入应用级 CSS，与 [design-system.md](design-system.md) 一致。

## 1. 当前路由（与 `server.js` 一致；SPA 落地后以构建产物路由为准）

| 路径 | 页面 | 样式 |
|------|------|------|
| `/` | **302** → **`/consult`**（**已定稿**；若代码仍为 `/courtroom` 则以 §7.4 为准改造） | — |
| `/consult` | 法律咨询对话（左侧会话历史栏 + 右侧主会话；支持新建/归档/恢复会话与对话内发送文件；咨询结束后生成 **案件详情 + 开庭备庭稿** 并跳转 **`/drafts/:id`**） | 拟：`court-shared.css` + `app-rail.css` + 页内样式 |
| **`/drafts`** / **`/drafts/:id`** | **案情整理工作台**：编辑 `案件详情` 与 `开庭备庭稿`，并可创建/更新仲裁案件 | 同上 |
| **`/matters`** | **「我的纠纷」**：双 Tab **案件详情/备庭稿 \| 仲裁案件**；仲裁案件 Tab 同页支持详情与最近场次信息 | 同上 |
| `/cases` | **计划** **302 → `/matters?tab=cases`**（无 `caseId` 时）；若路径含 **`/cases/:caseId`**（旧详情），**302 → `/matters?tab=cases&caseId=`** | `court-shared.css` + `app-rail.css` + `cases.css` |
| `/courtroom` | 仲裁庭模拟大厅：基于 `案件详情 + 开庭备庭稿` 开庭，若无真实答辩则使用预测抗辩兜底 | `court-shared.css` + `app-rail.css` + `courtroom.css` |
| `/review` | 复盘归档：按 `开庭场次` 归档展示庭后结果 | `court-shared.css` + `app-rail.css` + `review.css` |
| `/warcases` | **302 → `/review`**（保留 query）；旧独立页已弃用 | — |
| `/cases/new` | 新建案件（`cases-new.html`）；**次要兼容**，见 §1.2 | 同上 |
| **`/prompt-context`** | **上下文注入 + Prompt 编辑** **同一页**（已定稿）；侧栏 **与庭审/咨询同级** 单独入口链至此（§7.4）；与 PRD §13.5 一致 | 拟：同站 parchment + `app-rail` |
| **`/settings`** | **设置**（[page-designs/settings.md](page-designs/settings.md)）：壳层入口；侧栏折叠见 `app-shell` / `app-rail`；**链至** `/prompt-context`；**不** 在 `data-model` 未定稿前增加持久化字段 | 拟：`court-shared.css` + `app-rail.css` + 页内样式 |
| **案情整理 API（规划中）** | `案件详情` / `开庭备庭稿` **CRUD**；旧 `brief-drafts.json` 仅作为迁移层保留 | — |
| **`POST /api/consult/stream`（建议名）** | 法律咨询 **SSE 流式**（已定稿，与 `trial/stream` 同类）；事件形状以实现为准 | — |
| **治理持久化（已定稿）** | **`data/context-library.json`**（上下文卡片）+ **`data/prompt-profile.json`**（Prompt 与版本元数据）；供 **`/prompt-context`** 读写，见 MVP §7.4 | — |
| `GET /api/cases` / `GET /api/cases?id=` / `POST /api/cases` | 案件 JSON，持久化 `data/cases.json`（见 `.gitignore`） | — |

法律咨询首版验收与头脑风暴见 [brainstorm-legal-expert-product.md](brainstorm-legal-expert-product.md)、[plaintiff-defendant-evolution-mvp.md](plaintiff-defendant-evolution-mvp.md) §7.4（2026-03-28）。

**`/matters` 查询参数（已定稿）**：`tab=` `profiles` \| `cases`；**案件 Tab** 下列表 + 详情同页时加 **`caseId=`** 指当前选中案件（深链、刷新恢复状态）。`profiles` Tab 若需深链可另定 `profileId=` 或 `prepId=`（以实现为准）。

静态资源通过 `GET /{path}` 读项目根目录文件，故 `/css/*`、`/js/*` 可直接访问。

**Superdesign 设计规划对齐**：项目 ID `7d70a532-bc65-4d13-8519-72ce54221063`（侧栏与令牌以本仓库 `court-shared.css` / `app-rail.css` 落地）。

## 2. 样式分层

- **`court-shared.css`**：全站设计令牌（`:root`）、背景、`.parchment-card`、`.custom-scroll`。复盘与庭审顶栏已不再使用 `.surface-switch`（改由左侧 **PRD 六模块** 导航）。
- **`app-rail.css`**：左侧可折叠主导航；**「我的纠纷」→ `/matters`**（已定稿，替换原「案件中心」文案与 href，见 §7.4）。
- **`courtroom.css`**：仅庭审大厅：阶段时间线、卡片、进度点、Inspector 页签、设置层动画、庭审区响应式。
- **`review.css`**：仅复盘页：归档列表选中态、双栏布局与顶栏响应式。

新增页面时：**先引 `court-shared.css`，再引 `app-rail.css`（若含侧栏），再引页面专用 CSS**，避免复制 `:root` 与 body 背景。

## 3. 壳层脚本

- **`js/app-shell.js`**：设置 `document.documentElement.dataset.appRoute`（如 `/courtroom`、`/review`）；`document.body.dataset.appPage`：`courtroom` | `review` | `cases`（`/warcases` 重定向后仅 `review`）。
- **`js/app-rail.js`**：侧栏展开/收起，状态存 `localStorage`（`court_app_rail_collapsed`）。

## 4. 庭审大厅与「单页」时代的关系

- **之前**：`index.html` 内联大量 CSS，复盘曾内嵌在 `index` 内切换；顶栏曾有「庭审工作台 / 基础复盘」双态切换。
- **现在**：**庭审归档** 为独立 **`/review`**（列表 + 详情 + 按案筛选，**已合并**原战例索引）；原 **`/warcases` 计划改为 302 至 `/review`**；数据仍为 `review-page.js` + `data/review-archive.json`；庭审大厅 **`/courtroom`**；**根路径默认入口** 以 §7.4 为准：**`/` → `/consult`**。左侧栏 **仅保留一个归档入口**：「庭审归档」；**「我的纠纷」→ `/matters`**（双 Tab）与「案件中心」心智合并。

## 5. 与历史「多 HTML」并存时的注意点

- **已定稿**：新功能优先在 **Vite SPA** 内实现；旧页在迁移期仍可按「共享 CSS + 页内 CSS」维护。
- **壳层**：`app-shell.js` / `app-rail.js` 在 SPA 中由 **布局组件 + 前端 router** 替代；`dataset.appRoute` 等价信息由 router 同步。
- **设计令牌**：可将 `:root` 迁入应用级样式或与 Tailwind 主题对齐，减少手写 `rgba`。
