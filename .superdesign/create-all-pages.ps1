# MVP 页面批量出稿（项目 7d70a532-bc65-4d13-8519-72ce54221063）
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot\..
$projectId = "7d70a532-bc65-4d13-8519-72ce54221063"
$ctx = @(
  ".superdesign/design-system.md",
  ".superdesign/init/theme.md",
  "css/court-shared.css",
  "docs/page-designs/app-shell.md"
)
$pages = @(
  @{ title = "整理稿库 /drafts"; file = "docs/page-designs/drafts.md"; p = "Desktop mockup: same app shell as consult anchor. Breadcrumb 当前 整理稿库 /drafts. Toolbar 新建空白稿. Table: 标题 摘要 更新时间 来源会话 操作 编辑 进庭. One sample row. Parchment table. Use ONLY court-shared.css and design-system tokens; Chinese labels." },
  @{ title = "整理稿编辑 /drafts/:id"; file = "docs/page-designs/drafts.md"; p = "Same shell. Breadcrumb 整理稿编辑. Title field; sections 案情摘要 仲裁请求 被申请人答辩 证据线索; footer 保存 用此稿进庭. Labor arbitration wording. Same tokens only." },
  @{ title = "我的纠纷 /matters 整理稿Tab"; file = "docs/page-designs/matters.md"; p = "Same shell. Breadcrumb 我的纠纷. Tab bar 整理稿 active 案件. Under 整理稿: table 稿标题 摘要 更新 操作. Same visual system as anchor." },
  @{ title = "我的纠纷 案件同页详情"; file = "docs/page-designs/matters.md"; p = "Same shell. tab=cases caseId set. Left list right detail: 进入庭审 复盘 摘要 请求 证据 归档 runs. Split parchment layout. Tokens only." },
  @{ title = "新建案件 /cases/new"; file = "docs/page-designs/matters-create.md"; p = "Same shell. Breadcrumb 新建案件 /cases/new. Form 案名 案型劳动仲裁 案情摘要 申请人请求 答辩方向 证据上传. Footer 取消 保存草稿. Secondary path style." },
  @{ title = "庭审大厅 /courtroom"; file = "docs/page-designs/courtroom-hall.md"; p = "Same shell. Breadcrumb 庭审大厅. Three columns: left case+evidence 更换卷宗 开始庭审; center 法官原告被告 seats+phase bar; right Inspector Prompt. Editorial courtroom." },
  @{ title = "庭审归档 /review"; file = "docs/page-designs/review-recap.md"; p = "Same shell. Breadcrumb 庭审归档. Left list right recap: 胜负 法官理由 争点 证据 优劣势. Split parchment." },
  @{ title = "上下文与 Prompt /prompt-context"; file = "docs/page-designs/prompt-context.md"; p = "Same shell. Breadcrumb 上下文与 Prompt. Subtabs 上下文卡片 Prompt 待确认. Card toggles 字符上限 共享基底 模式块 consult plaintiff defendant judge. Pending merge row." }
)
foreach ($page in $pages) {
  $args = [System.Collections.ArrayList]@("create-design-draft", "--project-id", $projectId, "--title", $page.title, "-p", $page.p, "--json")
  foreach ($c in $ctx) { [void]$args.Add("--context-file"); [void]$args.Add($c) }
  [void]$args.Add("--context-file")
  [void]$args.Add($page.file)
  & superdesign @args
  if ($LASTEXITCODE -ne 0) { throw "superdesign failed for $($page.title)" }
}
