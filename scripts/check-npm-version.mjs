#!/usr/bin/env node
/**
 * 检查本地版本是否已被 npm 上的版本覆盖。
 *
 * 退出码约定（与 easbot 主项目 scripts/check-npm-version.mjs 一致）：
 * - 0：跳过发布 —— npm 上最新版本 >= 本地版本
 * - 1：继续发布 —— 本地版本更新，或 npm 查询失败 / 包尚未发布
 *
 * 设计说明：
 *
 * 1. registry 显式指向 https://registry.npmjs.org，与 publish 脚本的发布目标一致。
 *    本仓库 .npmrc 默认走 npmmirror，镜像同步存在延迟，若用镜像查询可能误判为「可发布」。
 * 2. 零外部依赖，仅使用 node 内置模块；导出纯函数便于复用与测试。
 * 3. 查询失败时返回 null 并继续发布，最终由 npm publish 自身校验，避免静默漏发。
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** 默认查询的 registry（与 publish 脚本的发布目标一致） */
export const DEFAULT_REGISTRY = 'https://registry.npmjs.org';

/**
 * 比较 semver 版本 a 是否大于等于 b。
 *
 * 逐段比较 major.minor.patch，缺段按 0 处理；所有段相等时返回 true。
 *
 * @param {string} a 版本号 A
 * @param {string} b 版本号 B
 * @returns {boolean} a >= b 时返回 true
 */
export function versionGte(a, b) {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] || 0;
    const y = pb[i] || 0;
    if (x > y) return true;
    if (x < y) return false;
  }
  return true;
}

/**
 * 查询指定包在 npm 上的最新版本号。
 *
 * @param {string} pkgName 包名
 * @param {string} registry registry 地址
 * @returns {string | null} 最新版本号；查询失败或包不存在时返回 null
 */
function fetchPublishedVersion(pkgName, registry) {
  try {
    const stdout = execFileSync('npm', ['view', pkgName, 'version', '--loglevel', 'error', '--registry', registry], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      // Windows 下 .cmd 需要 shell 才能启动
      shell: process.platform === 'win32',
    });
    return stdout.trim() || null;
  } catch {
    return null;
  }
}

/**
 * 判断本地版本是否已被 npm 上的版本覆盖。
 *
 * @param {string} cwd 项目根目录（包含 package.json）
 * @param {string} registry registry 地址
 * @returns {boolean} 应跳过发布时返回 true
 */
export function shouldSkipPublish(cwd = process.cwd(), registry = DEFAULT_REGISTRY) {
  const pkg = JSON.parse(fs.readFileSync(path.join(cwd, 'package.json'), 'utf8'));
  const { version: localVersion } = pkg;
  const npmVersion = fetchPublishedVersion(pkg.name, registry);
  const skip = npmVersion !== null && versionGte(npmVersion, localVersion);

  if (skip) {
    console.log(`⏭️  版本 ${localVersion} 已发布到 npm（latest: ${npmVersion}），跳过发布。`);
  } else {
    console.log(`✅ 本地版本 ${localVersion} 领先 npm 版本（${npmVersion ?? '未发布'}），继续发布。`);
  }

  return skip;
}

/** 作为脚本直接运行时以退出码表达决策；被 import 时不执行 */
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  process.exit(shouldSkipPublish() ? 0 : 1);
}
