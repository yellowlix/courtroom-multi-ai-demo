# 设置（`/settings`）

## 网址导引

| 项 | 值 |
|----|-----|
| **路径** | `/settings` |
| **侧栏入口** | 左侧主导航 **底部**「设置」（见 [app-shell.md](./app-shell.md)） |
| **样式** | `court-shared.css` + `app-rail.css` + 页内样式（与全站 parchment 一致） |

## 职责（与 MVP / `data-model` 边界）

- **壳层入口**：侧栏折叠行为由 **`app-rail`** 与键 **`court_app_rail_collapsed`** 处理（见 `app-shell.md`）；本页 **不** 引入 `data-model.md` 未定义的持久化键或表单字段名。
- **跳转**：提供 **「前往 上下文与 Prompt」** → **`/prompt-context`**（上下文卡片与 Prompt 基底/模式块见 `context-library.json` / `prompt-profile.json`，**不** 在本页编辑正文）。
- **免责**：咨询侧免责展示策略以 **`/consult`** 与 MVP §1.2 为准；本页 **不** 增加未在 MVP 中立项的开关或数据结构。

## ASCII 线框（最小）

与 [ascii-conventions.md](./ascii-conventions.md) 联调。**全局壳**见 [app-shell.md](./app-shell.md)。

```
+----------------------------------------------------------------------------+
|  * 当前: 设置  `/settings`                                                     |
+----------------------------------------------------------------------------+
|  侧栏折叠由侧栏控件直接控制，记忆键见 app-shell / app-rail。                                  |
+----------------------------------------------------------------------------+
|  [ 前往 上下文与 Prompt → `/prompt-context` ]                                      |
+----------------------------------------------------------------------------+
```

（若后续 MVP 增加 `settings` 持久化，须在 **`data-model.md`** 与 MVP 中先增行再补表单。）

## 关联

- [app-shell.md](./app-shell.md)
- [prompt-context.md](./prompt-context.md)
- [data-model.md](../data-model.md)
