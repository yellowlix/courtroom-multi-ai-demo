# 多页路由与统一样式说明

更新时间：2026-03-26

## 1. 当前路由（与 `server.js` 一致）

| 路径 | 页面 | 样式 |
|------|------|------|
| `/` | **302** → `/courtroom` | — |
| `/courtroom` | 庭审大厅（`index.html`） | `court-shared.css` + `app-rail.css` + `courtroom.css` |
| `/review` | 庭审归档（`review.html`） | `court-shared.css` + `app-rail.css` + `review.css` |
| `/warcases` | 战例库（`warcases.html`，与 `review-page.js` 战例变体） | 同上 |
| `/cases` | 案件中心列表（`cases.html`） | `court-shared.css` + `app-rail.css` + `cases.css` |
| `/cases/new` | 新建案件（`cases-new.html`） | 同上 |
| `GET /api/cases` / `GET /api/cases?id=` / `POST /api/cases` | 案件 JSON，持久化 `data/cases.json`（见 `.gitignore`） | — |

静态资源通过 `GET /{path}` 读项目根目录文件，故 `/css/*`、`/js/*` 可直接访问。

**Superdesign 设计规划对齐**：项目 ID `7d70a532-bc65-4d13-8519-72ce54221063`（侧栏与令牌以本仓库 `court-shared.css` / `app-rail.css` 落地）。

## 2. 样式分层

- **`court-shared.css`**：全站设计令牌（`:root`）、背景、`.parchment-card`、`.custom-scroll`。复盘与庭审顶栏已不再使用 `.surface-switch`（改由左侧 **PRD 六模块** 导航）。
- **`app-rail.css`**：左侧可折叠主导航（六模块 + 「基础复盘」归档入口）。
- **`courtroom.css`**：仅庭审大厅：阶段时间线、卡片、进度点、Inspector 页签、设置层动画、庭审区响应式。
- **`review.css`**：仅复盘页：归档列表选中态、双栏布局与顶栏响应式。

新增页面时：**先引 `court-shared.css`，再引 `app-rail.css`（若含侧栏），再引页面专用 CSS**，避免复制 `:root` 与 body 背景。

## 3. 壳层脚本

- **`js/app-shell.js`**：设置 `document.documentElement.dataset.appRoute`（如 `/courtroom`、`/review`、`/warcases`）；`document.body.dataset.appPage`：`courtroom` | `review` | `warcases` | `cases`。
- **`js/app-rail.js`**：侧栏展开/收起，状态存 `localStorage`（`court_app_rail_collapsed`）。

## 4. 庭审大厅与「单页」时代的关系

- **之前**：`index.html` 内联大量 CSS，复盘曾内嵌在 `index` 内切换；顶栏曾有「庭审工作台 / 基础复盘」双态切换。
- **现在**：庭审归档为独立 **`/review`**，战例库为 **`/warcases`**（共用 `review-page.js` + `data/review-archive.json`）；庭审大厅规范路径为 **`/courtroom`**；`GET /` 重定向到 `/courtroom`。左侧栏：**模块** 含「战例库」；**归档** 含「庭审归档」。

## 5. 后续扩展建议（按需）

- **更多 HTML 页**：继续「共享 CSS + 页内 CSS + 同构顶栏 HTML」；重复顶栏可抽成 `server` 侧模板或构建时注入。
- **SPA**：若引入 Vite/React/Vue，可把 `court-shared.css` 变量迁入 `app.css`，路由由前端 router 管理，`app-shell.js` 改为读 `location.pathname` 的订阅逻辑。
- **设计令牌**：长期可将 `:root` 与 Tailwind 主题对齐，减少手写 `rgba`。
