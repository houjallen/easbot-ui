/**
 * 子脚本调用辅助
 *
 * 用途：
 *   以子进程方式运行仓库内的 tsx 脚本，避免依赖全局 `npx` / `tsx`。
 *
 * 设计说明：
 *   - 原实现用 `execFileSync('npx', ['tsx', ...])`，但在 Git Bash / MINGW64 环境下
 *     `npx` 只有 `npx.cmd`（无扩展名的 POSIX shim 不在 PATH 中），
 *     导致 `spawnSync npx ENOENT` —— 版本升级流程在 Windows 上必然中断。
 *   - 改为直接解析 `node_modules/.bin` 下的 tsx 入口（跨平台）：
 *     Unix 用无扩展名的 shell shim，Windows 用 `.cmd`。
 *   - tsx 本身依赖 esbuild 子进程，在 Git Bash 下 execFileSync 会丢 stdout，
 *     因此改用 `spawnSync` + `stdio: 'inherit'`，保证输出可见。
 */

import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

/** tsx 在 node_modules/.bin 下的候选文件名（按平台优先级排列） */
const TSX_BIN_CANDIDATES = ['tsx.cmd', 'tsx', 'tsx.ps1'];

/**
 * 定位 tsx 可执行文件
 *
 * @param cwd 项目根目录
 * @returns tsx 可执行文件的绝对路径，未找到返回 null
 */
export function resolveTsxBin(cwd: string): string | null {
  const binDir = join(cwd, 'node_modules', '.bin');
  for (const name of TSX_BIN_CANDIDATES) {
    const candidate = join(binDir, name);
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

/**
 * 以子进程方式运行仓库内的 tsx 脚本
 *
 * @param cwd 项目根目录
 * @param scriptPath 相对于 cwd 的脚本路径（如 `scripts/generate-changelog.ts`）
 * @param args 传给脚本的参数
 * @throws 找不到 tsx 或脚本执行返回非零退出码时抛出
 */
export function runTsxScript(cwd: string, scriptPath: string, args: string[] = []): void {
  const tsxBin = resolveTsxBin(cwd);
  if (!tsxBin) {
    throw new Error(`未找到 tsx 可执行文件（${join(cwd, 'node_modules', '.bin', 'tsx')}），请先执行 pnpm install`);
  }

  const result = spawnSync(tsxBin, [join(cwd, scriptPath), ...args], {
    cwd,
    stdio: 'inherit',
    shell: tsxBin.endsWith('.cmd'),
  });

  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    throw new Error(`脚本 ${scriptPath} 执行失败（退出码 ${result.status ?? '未知'}）`);
  }
}
