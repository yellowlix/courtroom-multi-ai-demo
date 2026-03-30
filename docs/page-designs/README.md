# 页面设计落档索引

依据 [plaintiff-defendant-evolution-mvp.md](../plaintiff-defendant-evolution-mvp.md)、[frontend-routing-styles.md](../frontend-routing-styles.md) 与 [data-model.md](../data-model.md) 的最新定稿整理。**ASCII 联调规范**见 [ascii-conventions.md](./ascii-conventions.md)，**全局壳**见 [app-shell.md](./app-shell.md)。

**基准地址（开发）**：`http://localhost:3000`

---

## 1. 当前 IA 定稿

| 模块 | 路径 | 职责定稿 | 设计文档 |
|------|------|----------|----------|
| 法律咨询 | `/consult` | 多轮咨询、历史会话、上传材料，产出案件详情与开庭备庭稿 | [consult.md](./consult.md) |
| 案情整理工作台 | `/drafts`、`/drafts/:id` | 编辑案件详情与开庭备庭稿，不再使用旧“单一整理稿”心智 | [drafts.md](./drafts.md) |
| 我的纠纷 | `/matters` | 聚合查看案件详情、开庭备庭稿、仲裁案件 | [matters.md](./matters.md) |
| 新建案件（兼容） | `/cases/new` | 兼容入口，最终导向案件详情 / 备庭稿工作流 | [matters-create.md](./matters-create.md) |
| 仲裁庭模拟 | `/courtroom` | 基于案件详情 + 开庭备庭稿进行仲裁模拟开庭 | [courtroom-hall.md](./courtroom-hall.md) |
| 复盘归档 | `/review` | 查看按开庭场次沉淀的复盘结果 | [review-recap.md](./review-recap.md) |
| Prompt / 上下文治理 | `/prompt-context` | 管理提示词、抽取卡片与注入策略 | [prompt-context.md](./prompt-context.md) |
| 设置 | `/settings` | 模型、流程、页面外观等全局设置 | [settings.md](./settings.md) |

---

## 2. 本轮结构调整

本轮文档已经将原“整理稿”拆成两类正式对象：

- `案件详情`
- `开庭备庭稿`

相关设计变更：

- `/consult` 的结束动作不再表述为“只生成整理稿”，而是生成 **案件详情 + 开庭备庭稿**
- `/drafts` 不再是单稿库，而是 **案情整理工作台**
- `/matters` 的聚合关系改为：**案件详情 / 开庭备庭稿 / 仲裁案件**
- `/courtroom` 的输入不再是“聊天结果”或“单一整理稿”，而是 **案件详情 + 开庭备庭稿**
- `/review` 的归档对象以 **开庭场次** 为基础，而不是泛化的旧庭审快照心智

---

## 3. 兼容与迁移

| 项 | 说明 |
|----|------|
| `/` | 目标仍是 302 → `/consult` |
| `/drafts` | 当前实现名保留，但设计心智已改为“案情整理工作台” |
| `/cases/new` | 保留兼容，不再作为主路径 |
| 旧“整理稿” | 仅作为迁移概念保留，不再作为产品最终对象 |

---

更新时间：2026-03-30
