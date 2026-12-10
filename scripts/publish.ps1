# @easbot/ui 发布脚本（Windows PowerShell）
#
# 前置条件：已执行 npm login（凭据存于 ~/.npmrc，pnpm 与 npm 共用）
#
# 流程：登录态检查 → 版本比对 → 构建 → 发布
# - 登录态检查走 `npm.cmd whoami`（与 pnpm 共用凭据）
# - 版本比对走 `node scripts/check-npm-version.mjs`（本地版本 <= npm 版本时跳过）
# - 构建走 `pnpm build`（tsup + Tailwind CSS 编译）
# - 发布走 `npm publish`（与 easbot 主项目一致，规避 pnpm publish 的问题）
$ErrorActionPreference = "Stop"

$pkgName = "@easbot/ui"
Write-Host "Publishing $pkgName" -ForegroundColor Cyan
Write-Host "================================" -ForegroundColor Cyan
Write-Host ""

Write-Host "Checking npm login..." -ForegroundColor Yellow
# 原实现用 *>&1 把 stderr 并入 stdout：未登录时 ENEEDAUTH 错误文本会被当成用户名，
# 误判为「已登录」。改为仅捕获 stdout 并以退出码判定，彻底规避该问题。
$prevEAP = $ErrorActionPreference
$ErrorActionPreference = 'Continue'
$npmUser = (& npm.cmd whoami --registry https://registry.npmjs.org --loglevel error 2>$null | Out-String).Trim()
$whoamiExit = $LASTEXITCODE
$ErrorActionPreference = $prevEAP
if ($whoamiExit -ne 0 -or [string]::IsNullOrWhiteSpace($npmUser)) {
    Write-Host "❌ Not logged in to npm, run: npm login" -ForegroundColor Red
    exit 1
}
Write-Host "Logged in as: $npmUser" -ForegroundColor Green
Write-Host ""

# 本地版本 <= npm 版本时跳过发布；脚本以退出码 0 表示「跳过」
Write-Host "Checking npm published version..." -ForegroundColor Yellow
$prevEAP = $ErrorActionPreference
$ErrorActionPreference = 'Continue'
& node scripts/check-npm-version.mjs
$checkExit = $LASTEXITCODE
$ErrorActionPreference = $prevEAP
if ($checkExit -eq 0) {
    exit 0
}
Write-Host ""

Write-Host "Building to dist..." -ForegroundColor Cyan
& pnpm run build
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Build failed (exit $LASTEXITCODE)" -ForegroundColor Red
    exit $LASTEXITCODE
}

Write-Host "Publishing to npm..." -ForegroundColor Cyan
# 与 easbot 主项目一致改用 npm publish：pnpm publish 在本仓库会触发 git 检查等问题。
# --registry 显式指向 npmjs.org，避免 .npmrc 的 npmmirror 导致发布到镜像源。
& npm.cmd publish --access public --registry https://registry.npmjs.org
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Publish failed (exit $LASTEXITCODE)" -ForegroundColor Red
    exit $LASTEXITCODE
}

Write-Host ""
Write-Host "Publish successful!" -ForegroundColor Green
Write-Host "Package: https://www.npmjs.com/package/$pkgName" -ForegroundColor Cyan