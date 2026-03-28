# 将 Superdesign 草稿按 page-designs + CSS 规范做样式对齐（replace 模式）
# 仅对齐：侧栏、顶栏、整体风格。不得新增 MVP / data-model 未定义的字段与功能。
# 用法：在 Superdesign API 正常时于仓库根目录执行：powershell -File .superdesign/align-drafts-to-spec.ps1
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot\..

$alignmentPrompt = @'
ALIGNMENT SCOPE (ONLY these three — do not redesign main content beyond styling):
(1) LEFT SIDEBAR #appRail per app-rail.css: 220px expanded (200px narrow viewport), 64px collapsed with app-rail--collapsed. .app-rail__top + .app-rail__toggle 40x40px rounded 12px. Nav order and labels ONLY: 法律咨询 /consult, 我的纠纷 /matters, 庭审大厅 /courtroom, 上下文与 Prompt /prompt-context; section 归档 — 庭审归档 /review; section 设置 /settings at bottom. Active state .app-rail__item--active. Collapsed: icons only.
(2) TOP BAR of the right column: brand/title strip + page-specific actions area; same parchment/token look as court-shared (no new palette). Breadcrumb line * 当前: per ascii-conventions.
(3) GLOBAL STYLE: body gradients, .parchment-card, fonts Cormorant Garamond + Noto Serif SC, colors ONLY --ink #26170f --muted #6c5446 --accent #8f2323 --gold #a78342 and borders rgba(56,31,16).

STRICT PROHIBITION: Do NOT add form fields, table columns, toggles, metrics, badges, nav items, or features not present in docs/data-model.md and MVP (plaintiff-defendant-evolution-mvp.md §7.4 / §1.2) and the relevant page-designs/*.md. Remove any invented UI from the draft. Main content: keep structure; only harmonize colors/spacing/typography with tokens — do not add new data fields.

Use ONLY fonts, colors, rail, and top chrome from the provided context files.
'@

$ctx = @(
  ".superdesign/design-system.md",
  ".superdesign/init/theme.md",
  "docs/data-model.md",
  "css/court-shared.css",
  "css/app-rail.css",
  "docs/page-designs/app-shell.md",
  "docs/page-designs/settings.md",
  "docs/page-designs/ascii-conventions.md"
)

$draftIds = @(
  "de4f4e9d-d17b-4a83-85c1-40d87494b20e",
  "ebf5d639-a897-4f46-8269-828957908ddf",
  "070339d4-41f6-4fa2-a59d-7f5bae1daad4",
  "f39133b1-59e9-4487-af72-fdbd18dc9929",
  "c8ca4342-e404-452d-adb0-f3cea91cc54c",
  "fc1c065c-ff29-4bb4-96bd-ee4aa8289545",
  "3564f497-c714-4492-a219-0d257a38e1e0",
  "030a0360-7b3f-4763-ade9-b56be7f949a3",
  "e1ba1a7d-a62c-4b66-aeaf-7a07250d6533"
)

function Invoke-Align([string]$did) {
  $sdArgs = [System.Collections.ArrayList]@(
    "iterate-design-draft",
    "--draft-id", $did,
    "-p", $alignmentPrompt,
    "--mode", "replace",
    "--json"
  )
  foreach ($c in $ctx) { [void]$sdArgs.Add("--context-file"); [void]$sdArgs.Add($c) }
  $attempt = 0
  $max = 4
  while ($attempt -lt $max) {
    $attempt++
    & superdesign @sdArgs
    if ($LASTEXITCODE -eq 0) { return }
    if ($attempt -lt $max) {
      Write-Host "Retry $attempt/$max for $did ..."
      Start-Sleep -Seconds 12
    }
  }
  throw "superdesign iterate failed for $did after $max attempts (e.g. API 502)"
}

foreach ($did in $draftIds) {
  Write-Host "=== Aligning draft $did ==="
  Invoke-Align $did
}
