# Compressed Context

日期：2026-03-25  
工作目录：`F:\Work\Test\courtroom-multi-ai-demo`

## 当前项目

- 项目是一个本地多 Agent 模拟法庭 demo
- 前端主文件：`index.html`
- 后端主文件：`server.js`
- 后端通过 OpenAI 兼容接口调用豆包/方舟模型
- 当前默认模型是 `doubao-seed-2-0-pro-260215`
- 当前协作模式是辩论式 5 轮：
  1. 书记员 AI
  2. 检察官 AI
  3. 辩护律师 AI
  4. 检察官 AI（再回应）
  5. 法官 AI

## 后端现状

- 流式接口：`POST /api/trial/stream`
- 事件协议：
  - `summary`
  - `agent-start`
  - `agent-delta`
  - `agent-complete`
  - `complete`
  - `error`
- 非流式接口：`POST /api/trial`
- `server.js` 这轮没有做结构性改动，主要前端在改

## 前端现状

- UI 已按 superdesign 的“温暖雅致看板”方向重构
- 当前布局：
  - 顶部 header
  - 左侧控制栏
  - 中央三栏法庭舞台
  - 右侧 Prompt Inspector
- 中央三栏已改成“按阶段占位”的时间泳道，不再是简单纵向堆卡片
- 三个中间分栏都支持独立上下滚动
- 主舞台卡片现在只展示部分输出预览
- 完整输出放在右侧 Prompt Inspector
- 案情摘要输入框滚动条已经改成细深色主题线条
- Prompt 正文字体已经从强代码字体改回更柔和的正文 serif 字体

## 已落地的重要设计方向

- 使用 superdesign draft：
  - Project ID: `7d70a532-bc65-4d13-8519-72ce54221063`
  - Draft ID: `496f1bce-d8e9-42a6-b196-102b8da9668f`
  - Draft title: `多 AI 协作模拟法庭 - 温暖雅致看板`
- 已写实施计划：
  - `docs/warm-elegant-board-implementation-plan.md`

## 用户最近明确表达的偏好

- 不想要长接龙式发言
- 希望更像正方 / 反方辩论
- 中央法庭区要更有时序感，接近甘特图式分隔
- 右侧既然有完整当前输出，主舞台只需要部分输出
- 滚动条要更细、更主题化
- Inspector 的 Prompt 正文不要太强的代码字体

## 还没完成的方向

- 用户希望“法庭更像正方和反方辩论那种”
- 目前虽然已经是控方 / 辩方 / 法庭三栏，但还可以进一步强化“正反对抗感”
- 可继续做的高价值项：
  - 把控方 / 辩方标签进一步改成更明显的辩论语言
  - 强化当前活跃阶段整行高亮
  - 让 Inspector 标题也更协调，不只改正文

## 本地运行状态

- 本轮已按用户要求终止本地 web
- `localhost:3000` 当前状态：`offline`

## Git 现状

- git 仓库根目录在：`F:\Work\Test`
- `courtroom-multi-ai-demo` 当前在这个根仓库里还是未跟踪目录
- 还没有执行最终的 `git add / commit / push`
- 用户曾要求“提交 git 并推送”，但该动作在中途被打断，尚未完成

## 下一轮最自然的起点

1. 继续把“法庭像正反方辩论”这件事做得更强
2. 然后在仓库根 `F:\Work\Test` 里处理：
   - `git add courtroom-multi-ai-demo`
   - `git commit`
   - `git push`
