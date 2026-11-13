/**
 * overlay-surface 共享类名单元测试
 *
 * @description
 * `overlay-surface.ts` 是 Dialog / Drawer / Sheet / AlertDialog 浮层按钮的**共享真值源**
 * （右上角关闭按钮 + 最大化按钮）。本文件锁定两类不变量：
 *
 * 1. **焦点指示必须真实可见**（WCAG 2.4.7）——
 *    Tailwind v4 的 `focus-visible:outline-2` 只设 `outline-width`，
 *    `outline-style` 取自变量 `--tw-outline-style`；
 *    而 `focus:outline-hidden` 会把该变量置为 `none`（`outline-style: none`）
 *    → 焦点圈**完全不可见**。必须同时写 `focus-visible:outline-solid` 兜底。
 *    （2026-11-13 浏览器实测确认该缺陷）
 *
 * 2. **ghost 外观** —— 无边框、无静态背景，与全库图标按钮约定一致。
 */

import { describe, expect, it } from 'vitest';

import { overlayCloseButtonClass, overlayCloseIconButtonClass, overlayMaximizeButtonClass } from '../overlay-surface';

describe('overlay-surface 共享类名', () => {
  describe('焦点指示（WCAG 2.4.7）', () => {
    it('关闭按钮必须同时声明 outline-solid，否则焦点圈不可见', () => {
      // 📌 `focus-visible:outline-2` 只设宽度，样式取自 `--tw-outline-style`；
      //    `focus:outline-hidden` 把该变量置为 none → 必须由 outline-solid 兜底。
      expect(overlayCloseButtonClass).toContain('focus-visible:outline-solid');
      expect(overlayCloseButtonClass).toContain('focus-visible:outline-2');
      expect(overlayCloseButtonClass).toContain('focus-visible:outline-offset-2');
    });

    it('最大化按钮必须同时声明 outline-solid，否则焦点圈不可见', () => {
      expect(overlayMaximizeButtonClass).toContain('focus-visible:outline-solid');
      expect(overlayMaximizeButtonClass).toContain('focus-visible:outline-2');
      expect(overlayMaximizeButtonClass).toContain('focus-visible:outline-offset-2');
    });

    it('不得用 focus: 表达焦点指示（鼠标点击会常驻焦点圈）', () => {
      // 📌 `focus:` 会被鼠标点击触发 → 焦点圈常驻 → 误读为「选中态」。
      //    仅允许 `focus:outline-hidden`（压制 UA 默认焦点框）。
      expect(overlayCloseButtonClass).not.toMatch(/(^|\s)focus:(?!outline-hidden)/);
      expect(overlayMaximizeButtonClass).not.toMatch(/(^|\s)focus:(?!outline-hidden)/);
    });

    it('不得用 ring 表达焦点（紧贴边缘会被误读为描边）', () => {
      expect(overlayCloseButtonClass).not.toContain('focus-visible:ring');
      expect(overlayMaximizeButtonClass).not.toContain('focus-visible:ring');
    });
  });

  describe('ghost 外观', () => {
    it('关闭按钮无边框、无静态背景', () => {
      expect(overlayCloseButtonClass).toContain('border-0');
      expect(overlayCloseButtonClass).toContain('bg-transparent');
    });

    it('最大化按钮无边框、无静态背景', () => {
      expect(overlayMaximizeButtonClass).toContain('border-0');
      expect(overlayMaximizeButtonClass).toContain('bg-transparent');
    });

    it('不得用 data-[state=open] 表达背景（关闭按钮自身无该状态）', () => {
      expect(overlayCloseButtonClass).not.toContain('data-[state=open]:bg-accent');
    });
  });

  describe('几何一致性', () => {
    it('最大化按钮与关闭按钮同为 24px 方盒、同 opacity 基线', () => {
      expect(overlayMaximizeButtonClass).toContain('size-6');
      expect(overlayCloseButtonClass).toContain('size-6');
      expect(overlayMaximizeButtonClass).toContain('opacity-70');
      expect(overlayCloseButtonClass).toContain('opacity-70');
    });

    it('最大化按钮位于关闭按钮左侧（right-12 vs right-4）', () => {
      expect(overlayMaximizeButtonClass).toContain('right-12');
      expect(overlayCloseButtonClass).toContain('right-4');
    });
  });

  describe('CloseButton 场景', () => {
    it('必须用 !rounded-xs 覆盖 CloseButton 自带的 rounded-md', () => {
      expect(overlayCloseIconButtonClass).toContain('!rounded-xs');
      expect(overlayCloseIconButtonClass).toContain('size-6');
      expect(overlayCloseIconButtonClass).toContain('p-0');
    });
  });
});
