#!/bin/bash
# @easbot/ui 发布脚本（Unix / macOS / Git Bash）
#
# 前置条件：已执行 npm login（凭据存于 ~/.npmrc，pnpm 与 npm 共用）
#
# 流程：登录态检查 → 版本比对 → 构建 → 发布
# - 登录态检查走 `npm whoami`（与 pnpm 共用凭据）
# - 版本比对走 `node scripts/check-npm-version.mjs`（本地版本 <= npm 版本时跳过）
# - 构建走 `pnpm build`（tsup + Tailwind CSS 编译）
# - 发布走 `npm publish`（与 easbot 主项目一致，规避 pnpm publish 的问题）
set -euo pipefail

PKG_NAME="@easbot/ui"
echo "Publishing ${PKG_NAME}"
echo "================================"
echo ""

echo "Checking npm login..."
NPM_USER="$(npm whoami --registry https://registry.npmjs.org --loglevel error 2>/dev/null || true)"
if [ -z "${NPM_USER}" ]; then
  echo "❌ Not logged in to npm, run: npm login" >&2
  exit 1
fi
echo "Logged in as: ${NPM_USER}"
echo ""

# 本地版本 <= npm 版本时跳过发布；脚本以退出码 0 表示「跳过」
echo "Checking npm published version..."
if node scripts/check-npm-version.mjs; then
  exit 0
fi
echo ""

echo "Building to dist..."
pnpm run build

echo ""
echo "Publishing to npm..."
# 与 easbot 主项目一致改用 npm publish：pnpm publish 在本仓库会触发 git 检查等问题。
# --registry 显式指向 npmjs.org，避免 .npmrc 的 npmmirror 导致发布到镜像源。
npm publish --access public --registry https://registry.npmjs.org --no-color

echo ""
echo "✅ Publish successful!"
echo "Package: https://www.npmjs.com/package/${PKG_NAME}"
