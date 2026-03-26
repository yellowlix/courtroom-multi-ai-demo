# 页面设计落档索引

依据 `docs/plaintiff-defendant-evolution-product-prd.md` 信息架构，各页面单独成文，内含 ASCII 线框示意与**网址导引**。

**ASCII 线框联调规范**（行宽、面包屑与各页对齐）：[ascii-conventions.md](./ascii-conventions.md)。**全局壳**（左侧边栏 + 顶栏 + 主内容）母版：[app-shell.md](./app-shell.md)。

**基准地址（开发）**：`http://localhost:3000`（与 `server.js` 默认 `PORT` 一致；生产环境替换为实际域名）。

**路径约定**：采用小写路径；动态段用 `:param` 表示；查询参数在对应文档中说明。

| 模块 | 路径 | 状态 | 文件 |
|------|------|------|------|
| ASCII 联调规范 | — | — | [ascii-conventions.md](./ascii-conventions.md) |
| 应用壳 / 全局导航 | （布局，无独立 URL） | — | [app-shell.md](./app-shell.md) |
| 案件中心 · 列表 | `/cases` | 规划中 | [case-center-list.md](./case-center-list.md) |
| 案件中心 · 创建 | `/cases/new` | 规划中 | [case-center-create.md](./case-center-create.md) |
| 案件中心 · 详情 | `/cases/:caseId` | 规划中 | [case-center-detail.md](./case-center-detail.md) |
| 庭审大厅 | `/courtroom`（`/` → 302） | **已实现** | [courtroom-hall.md](./courtroom-hall.md) |
| 基础复盘（MVP） | `/review` | **已实现** | [review-recap.md](./review-recap.md) |
| 进化中心 · 原告律师档案 | `/evolution/plaintiff` | 规划中 | [evolution-plaintiff-profile.md](./evolution-plaintiff-profile.md) |
| 进化中心 · 被告律师档案 | `/evolution/defendant` | 规划中 | [evolution-defendant-profile.md](./evolution-defendant-profile.md) |
| 进化中心 · 策略基因库 Gene | `/evolution/genes`、详情 `/evolution/genes/:geneId` | 规划中 | [evolution-gene-library.md](./evolution-gene-library.md) |
| 进化中心 · 战例胶囊库 Capsule | `/evolution/capsules`、详情 `/evolution/capsules/:capsuleId` | 规划中 | [evolution-capsule-library.md](./evolution-capsule-library.md) |
| 进化中心 · 版本谱系 | `/evolution/lineage` | 规划中 | [evolution-version-lineage.md](./evolution-version-lineage.md) |
| 进化中心 · 训练任务 | `/evolution/training` | 规划中 | [evolution-training-tasks.md](./evolution-training-tasks.md) |
| 战例库 · 列表 | `/warcases` | 规划中 | [warcase-library-list.md](./warcase-library-list.md) |
| 战例库 · 详情 | `/warcases/:warcaseId` | 规划中 | [warcase-library-detail.md](./warcase-library-detail.md) |
| 评测竞技场 · 配置 | `/arena` | 规划中 | [arena-config.md](./arena-config.md) |
| 评测竞技场 · 结果 | `/arena/runs/:runId` | 规划中 | [arena-results.md](./arena-results.md) |
| 治理与设置 | `/governance` | 规划中 | [governance-settings.md](./governance-settings.md) |

更新日期：2026-03-26
