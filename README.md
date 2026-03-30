# 多 AI 协作模拟法庭 Demo

这是一个接入真实大模型 API 的多 Agent 原型。前端负责展示庭审过程，后端负责安全持有 API key，并按顺序调用多个法庭角色。

当前版本支持流式逐条输出：页面会边接收边展示每位代理的发言，而不是等待四位全部生成完再一次性返回。
同时，页面会展示每个代理当轮收到的 `system prompt` 和 `user prompt`，方便学习多 Agent 如何传递上下文与角色指令。

当前协作模式是辩论式协作：

- `书记员 AI`：中立整理案情
- `检察官 AI`：首轮陈词，建立指控链
- `辩护律师 AI`：针对检方观点逐点反驳
- `检察官 AI（再回应）`：回应辩方质疑，补强核心争点
- `法官 AI`：综合控辩交锋结果给出裁判意见

## 运行方式

1. 安装依赖：

```bash
npm install
```

2. 配置环境变量：

- PowerShell 临时设置（OpenAI 兼容接口通用写法）：

```powershell
$env:LLM_API_KEY="你的 API Key"
$env:LLM_BASE_URL="你的兼容接口 base URL"
$env:LLM_MODEL="你的默认模型名"
```

- 或在项目目录新建 `.env`，参考 `.env.example`。

3. 启动服务：

```bash
npm start
```

4. 打开浏览器访问：

```text
http://localhost:3000/
```

根路径 **`/`** 会 **302** 到 **`/consult`**（Vite SPA，见 `client/`）。首次构建前请在 **`client/`** 安装依赖：`npm install --prefix client`。**SPA 需先构建前端**，否则 `/consult` 等路由会返回 503：

```bash
npm run build:client
```

再访问 `http://localhost:3000/consult`（或根路径）。静态资源由 `server.js` 从 **`client/dist`** 提供（`/assets/*`、`/favicon.svg`）。

**本地双终端开发（推荐）**：终端 A `npm start`（`server.js`，默认 3000）；终端 B `npm run dev:client`（Vite，默认 5173，并将 `/api`、`/css`、`/js` 代理到 3000）。日常改 UI 用 **http://localhost:5173**。

**当前路由实现**：`/consult`、`/matters`、`/drafts`、`/prompt-context`、`/settings`、`/courtroom`、`/review` 已统一由 `client/dist` 的 SPA 承载；`server.js` 负责托管构建产物与 API。`/cases`、`/warcases` 会分别重定向到 `/matters?tab=cases`、`/review`（见 [docs/frontend-routing-styles.md](docs/frontend-routing-styles.md)）。

**后续 API（规划中，见 [docs/data-model.md](docs/data-model.md)）**：案件 **`/api/cases`** 已就绪；整理稿 **`brief-drafts`**、咨询 **`POST /api/consult/stream`（SSE）**、上下文 **`context-library.json` / `prompt-profile.json`** 等按 MVP 分阶段接入。

**边做边学**：通用 Web 笔记与本案学习方向见 [`docs/learning/README.md`](docs/learning/README.md)。

**复盘归档**：每场结束后案件级归档会 **双写** 到浏览器 `localStorage` 与服务器目录下的 `data/review-archive.json`（`GET /api/reviews`、`POST /api/reviews`）。该 JSON 文件已加入 `.gitignore`，换机部署请自行备份。

## 协作原理

服务端会对同一个案情执行 4 次顺序模型调用。每一轮代理都能拿到：

- 原始案情
- 前面代理的发言记录
- 自己的角色指令

这样就形成了典型的多 Agent 辩论式协作：共享上下文、角色分工、逐轮交锋、最终裁判。

前端默认走流式接口：

- `POST /api/trial/stream`：SSE 风格事件流，适合实时展示
- `POST /api/trial`：一次性返回完整结果，适合作为回退接口

## 豆包示例

如果你使用火山方舟 / 豆包的 OpenAI 兼容接口，可以使用类似配置：

```env
LLM_API_KEY=你的 Ark API Key
LLM_BASE_URL=https://ark.cn-beijing.volces.com/api/v3
LLM_MODEL=doubao-seed-2-0-pro-260215
```

## 可继续扩展

- 为每个代理单独选择模型
- 增加陪审团 AI、证人分析 AI、合议庭 AI
- 增加流式输出，让前端逐轮看到代理发言
- 把提示词拆到单独文件里，便于迭代协作策略
