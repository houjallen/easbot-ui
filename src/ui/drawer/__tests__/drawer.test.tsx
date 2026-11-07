/**
 * drawer.test.tsx — Drawer 组件测试（含 maximizable 最大化）。
 *
 * 覆盖：
 * - 基础打开/关闭（vaul 底层，portal 渲染）
 * - `maximizable`：缺省不渲染按钮 / 开启后点击进入全屏（aria-pressed + 全屏类）/ 再次点击还原
 *
 * 不覆盖：
 * - vaul 拖拽手势（jsdom 无 pointer 拖拽模拟，属 vaul 库职责）
 * - side 各方向的定位类（与 Sheet 同构，由 className 分支保证）
 *
 * 测试手法：RTL + userEvent；触发器走 Radix `onPointerDown` 路径必须用
 * userEvent 点击；浮层经 portal 渲染到 document.body，用 findBy 查询。
 */
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'vitest';
import { Drawer, DrawerContent, DrawerTrigger } from '../drawer';

/** 渲染一个可通过按钮打开的 Drawer（复用各用例的公共结构） */
function renderDrawer(props: { maximizable?: boolean } = {}) {
  return render(
    <Drawer>
      <DrawerTrigger asChild>
        <button type="button">打开抽屉</button>
      </DrawerTrigger>
      <DrawerContent maximizable={props.maximizable} data-testid="drawer" />
    </Drawer>,
  );
}

describe('Drawer · 基础行为', () => {
  test('应正确打开和关闭抽屉', async () => {
    const user = userEvent.setup();
    renderDrawer();

    await user.click(screen.getByRole('button', { name: '打开抽屉' }));
    expect(await screen.findByTestId('drawer')).toBeVisible();

    // Esc 关闭（Radix Dialog 行为），内容随之卸载
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByTestId('drawer')).not.toBeInTheDocument();
    });
  });
});

describe('Drawer · maximizable 最大化', () => {
  test('默认不渲染最大化按钮（缺省关闭）', async () => {
    const user = userEvent.setup();
    renderDrawer();

    await user.click(screen.getByRole('button', { name: '打开抽屉' }));
    await screen.findByTestId('drawer');

    expect(screen.queryByRole('button', { name: '最大化' })).toBeNull();
  });

  test('maximizable 时渲染按钮，点击进入全屏（aria-pressed + 全屏类生效）', async () => {
    const user = userEvent.setup();
    renderDrawer({ maximizable: true });

    await user.click(screen.getByRole('button', { name: '打开抽屉' }));
    await screen.findByTestId('drawer');

    await user.click(screen.getByRole('button', { name: '最大化' }));

    expect(screen.getByTestId('drawer')).toHaveClass('!inset-0', '!w-full', '!h-full');
    expect(screen.getByRole('button', { name: '还原' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('再次点击还原（全屏类移除）', async () => {
    const user = userEvent.setup();
    renderDrawer({ maximizable: true });

    await user.click(screen.getByRole('button', { name: '打开抽屉' }));
    await screen.findByTestId('drawer');

    await user.click(screen.getByRole('button', { name: '最大化' }));
    expect(screen.getByTestId('drawer')).toHaveClass('!inset-0');

    await user.click(screen.getByRole('button', { name: '还原' }));
    expect(screen.getByTestId('drawer')).not.toHaveClass('!inset-0');
    expect(screen.getByRole('button', { name: '最大化' })).toHaveAttribute('aria-pressed', 'false');
  });
});
