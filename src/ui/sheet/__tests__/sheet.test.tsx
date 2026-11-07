/**
 * Sheet 组件测试
 *
 * @description
 * Sheet 基于 Radix Dialog 封装，内容通过 portal 渲染到 `document.body`，
 * 只有在打开状态下才会挂载，因此所有断言都需要先触发打开动作。
 */

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'vitest';
import { Button } from '../../button';
import { Sheet, SheetContent, SheetTrigger } from '../sheet';

describe('Sheet 组件', () => {
  test('应正确打开和关闭抽屉', async () => {
    const user = userEvent.setup();

    render(
      <Sheet>
        <SheetTrigger asChild>
          <Button>打开抽屉</Button>
        </SheetTrigger>
        <SheetContent data-testid="sheet-content" />
      </Sheet>,
    );

    // Radix Dialog 的触发器走 `onPointerDown` 路径，必须用 userEvent 触发
    await user.click(screen.getByRole('button', { name: '打开抽屉' }));

    // 浮层内容渲染到 portal，异步挂载，需用 findBy 查询
    expect(await screen.findByTestId('sheet-content')).toBeVisible();

    // 通过 Esc 关闭抽屉，内容随之卸载
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByTestId('sheet-content')).not.toBeInTheDocument();
    });
  });

  test('应支持不同定位方向', async () => {
    const user = userEvent.setup();

    // 左侧定位
    const { unmount } = render(
      <Sheet>
        <SheetTrigger asChild>
          <Button>打开抽屉</Button>
        </SheetTrigger>
        <SheetContent side="left" data-testid="sheet" />
      </Sheet>,
    );

    await user.click(screen.getByRole('button', { name: '打开抽屉' }));
    expect(await screen.findByTestId('sheet')).toHaveClass('left-0');
    unmount();

    // 顶部定位（重新挂载，避免复用已打开的 Radix Dialog 上下文）
    render(
      <Sheet>
        <SheetTrigger asChild>
          <Button>打开抽屉</Button>
        </SheetTrigger>
        <SheetContent side="top" data-testid="sheet" />
      </Sheet>,
    );

    await user.click(screen.getByRole('button', { name: '打开抽屉' }));
    expect(await screen.findByTestId('sheet')).toHaveClass('top-0');
  });

  test('应应用自定义类名', async () => {
    const user = userEvent.setup();

    render(
      <Sheet>
        <SheetTrigger asChild>
          <Button>打开抽屉</Button>
        </SheetTrigger>
        <SheetContent className="custom-class" data-testid="sheet" />
      </Sheet>,
    );

    await user.click(screen.getByRole('button', { name: '打开抽屉' }));
    expect(await screen.findByTestId('sheet')).toHaveClass('custom-class');
  });
});

describe('Sheet · maximizable 最大化', () => {
  test('默认不渲染最大化按钮（缺省关闭）', async () => {
    const user = userEvent.setup();

    render(
      <Sheet>
        <SheetTrigger asChild>
          <Button>打开抽屉</Button>
        </SheetTrigger>
        <SheetContent data-testid="sheet" />
      </Sheet>,
    );

    await user.click(screen.getByRole('button', { name: '打开抽屉' }));
    await screen.findByTestId('sheet');

    expect(screen.queryByRole('button', { name: '最大化' })).toBeNull();
  });

  test('maximizable 时渲染按钮，点击进入全屏（aria-pressed + 全屏类生效）', async () => {
    const user = userEvent.setup();

    render(
      <Sheet>
        <SheetTrigger asChild>
          <Button>打开抽屉</Button>
        </SheetTrigger>
        <SheetContent maximizable data-testid="sheet" />
      </Sheet>,
    );

    await user.click(screen.getByRole('button', { name: '打开抽屉' }));
    await screen.findByTestId('sheet');

    const maximizeButton = screen.getByRole('button', { name: '最大化' });
    await user.click(maximizeButton);

    const content = screen.getByTestId('sheet');
    expect(content).toHaveClass('!inset-0', '!w-full', '!h-full');
    // 切换后按钮语义跟随状态（还原 + pressed）
    expect(screen.getByRole('button', { name: '还原' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('再次点击还原（全屏类移除）', async () => {
    const user = userEvent.setup();

    render(
      <Sheet>
        <SheetTrigger asChild>
          <Button>打开抽屉</Button>
        </SheetTrigger>
        <SheetContent maximizable data-testid="sheet" />
      </Sheet>,
    );

    await user.click(screen.getByRole('button', { name: '打开抽屉' }));
    await screen.findByTestId('sheet');

    await user.click(screen.getByRole('button', { name: '最大化' }));
    expect(screen.getByTestId('sheet')).toHaveClass('!inset-0');

    await user.click(screen.getByRole('button', { name: '还原' }));
    expect(screen.getByTestId('sheet')).not.toHaveClass('!inset-0');
    expect(screen.getByRole('button', { name: '最大化' })).toHaveAttribute('aria-pressed', 'false');
  });
});
