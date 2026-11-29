/**
 * Tree 组件单元测试
 *
 * @description
 * 断言以组件真实 DOM 结构为准：
 * 1. 节点行为 `<div role="button">` 承载选中态（选中时附加 `bg-accent`）；
 * 2. 展开/折叠由节点行内首个 `<button>`（折叠触发器）驱动；
 * 3. 单选模式下**默认仅叶子节点可选**（`allowNonLeafSelection` 默认为 false），
 *    父节点需显式开启 `allowNonLeafSelection` 才可被选中；
 * 4. 懒加载以组件内部 `loadedKeys` / `loadingKeys` 维护（`TreeNodeData` 只保留 `isLeaf`）；
 * 5. 覆盖维度：渲染 / 单选 / 多选级联三态 / 懒加载 / 禁用与无障碍 / i18n 文案 / 空数据边界。
 */

import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { describe, vi } from 'vitest';
import { Tree, useHasTreeContext, useTree } from '../tree';
import type { TreeNodeData, TreeProps } from '../tree';

const testTreeData: TreeNodeData[] = [
  {
    id: '1',
    name: 'Parent 1',
    iconName: 'folder',
    children: [
      { id: '1-1', name: 'Child 1.1', iconName: 'file' },
      { id: '1-2', name: 'Child 1.2', iconName: 'file' },
    ],
  },
  {
    id: '2',
    name: 'Parent 2',
    iconName: 'folder',
  },
];

/** 消费方探针：把 ctx 暴露出来供断言 */
function Probe({ onReady }: { onReady: (ctx: ReturnType<typeof useTree>) => void }) {
  const ctx = useTree();
  onReady(ctx);
  return null;
}

describe('Tree 组件', () => {
  test('应正确渲染初始节点', () => {
    render(<Tree data={testTreeData} />);
    expect(screen.getByText('Parent 1')).toBeInTheDocument();
    expect(screen.getByText('Parent 2')).toBeInTheDocument();
    expect(screen.queryByText('Child 1.1')).not.toBeInTheDocument();
  });

  test('statusDotClassName 应在节点名右侧渲染状态点（git 状态等外部语义）', () => {
    const data: TreeNodeData[] = [
      { id: 'a', name: 'a.ts', iconName: 'file', isLeaf: true, statusDotClassName: 'bg-warning' },
      { id: 'b', name: 'b.ts', iconName: 'file', isLeaf: true },
    ];
    render(<Tree data={data} />);

    // 带状态的节点：装饰 span（aria-hidden）携带状态类
    const rowA = screen.getByText('a.ts').closest('div[role="button"]');
    const dot = rowA?.querySelector('span[aria-hidden="true"]');
    expect(dot).not.toBeNull();
    expect(dot).toHaveClass('bg-warning');

    // 无状态的节点：不渲染状态点 span（iconName 的 IconButton 是 button 元素，不冲突）
    const rowB = screen.getByText('b.ts').closest('div[role="button"]');
    expect(rowB?.querySelector('span[aria-hidden="true"]')).toBeNull();
  });

  test('点击叶子节点应能选中', () => {
    const handleSelect = vi.fn();
    render(<Tree data={testTreeData} initialExpandedIds={new Set(['1'])} onSelectChange={handleSelect} />);

    const childNode = screen.getByText('Child 1.1');
    fireEvent.click(childNode);

    // 选中样式挂在节点行为容器上
    expect(childNode.closest('div[role="button"]')).toHaveClass('bg-accent');
    // 回调携带被选中的节点数据
    expect(handleSelect).toHaveBeenCalledWith(testTreeData[0]?.children?.[0]);
  });

  test('默认模式下父节点不可选中', () => {
    const handleSelect = vi.fn();
    render(<Tree data={testTreeData} onSelectChange={handleSelect} />);

    const parent1Node = screen.getByText('Parent 1');
    fireEvent.click(parent1Node);

    expect(parent1Node.closest('div[role="button"]')).not.toHaveClass('bg-accent');
    expect(handleSelect).not.toHaveBeenCalled();
  });

  test('开启 allowNonLeafSelection 后父节点可被选中', () => {
    const handleSelect = vi.fn();
    render(<Tree data={testTreeData} allowNonLeafSelection onSelectChange={handleSelect} />);

    const parent1Node = screen.getByText('Parent 1');
    fireEvent.click(parent1Node);

    expect(parent1Node.closest('div[role="button"]')).toHaveClass('bg-accent');
    expect(handleSelect).toHaveBeenCalledWith(testTreeData[0]);
  });

  test('点击 chevron 应能展开/折叠子节点', () => {
    render(<Tree data={testTreeData} />);
    const parent1Node = screen.getByText('Parent 1');
    const row = parent1Node.closest('div');
    const triggerDiv = row?.firstElementChild;

    expect(triggerDiv).toBeInTheDocument();
    fireEvent.click(triggerDiv!);

    expect(screen.getByText('Child 1.1')).toBeInTheDocument();
    expect(screen.getByText('Child 1.2')).toBeInTheDocument();

    fireEvent.click(triggerDiv!);
    expect(screen.queryByText('Child 1.1')).not.toBeInTheDocument();
  });

  test('应支持不可选模式', () => {
    const handleSelect = vi.fn();
    render(<Tree data={testTreeData} isSelectable={false} onSelectChange={handleSelect} />);
    const parent1Node = screen.getByText('Parent 1');
    fireEvent.click(parent1Node);
    expect(parent1Node.closest('div')).not.toHaveClass('bg-accent');
    expect(handleSelect).not.toHaveBeenCalled();
  });

  /**
   * 禁用节点与配合图标
   *
   * @description
   * 回归背景：禁用节点的两个前置图标原来一个是不带 `disabled` 的手写 button、
   * 一个是带 `tabIndex=0` 的裸 SVG（恒 `cursor-pointer`），
   * 只靠「回调内 return」拦业务逻辑 —— 仍可点击、可聚焦、
   * 鼠标点击后出现浏览器默认焦点方框（看起来像 border）。
   * 现统一改用 `IconButton`：ghost 无边框 + 原生 `disabled`。
   */
  describe('禁用节点与配合图标', () => {
    const disabledTreeData: TreeNodeData[] = [
      {
        id: 'd1',
        name: 'Disabled Parent',
        iconName: 'folder',
        disabled: true,
        children: [{ id: 'd1-1', name: 'Hidden Child' }],
      },
    ];

    test('禁用节点的两个图标按钮应原生 disabled、not-allowed 且无 border', () => {
      render(<Tree data={disabledTreeData} />);
      const row = screen.getByText('Disabled Parent').closest('div[role="button"]');
      const iconButtons = row?.querySelectorAll('button');

      // 展开箭头 + 节点图标，均应为 IconButton
      expect(iconButtons).toHaveLength(2);
      iconButtons?.forEach((button) => {
        expect(button).toBeDisabled();
        expect(button).toHaveClass('cursor-not-allowed');
        // IconButton 是 ghost：默认无 border，焦点用 outline 而非浏览器默认方框
        expect(button.className).not.toMatch(/(^|\s)border(\s|$)/);
        expect(button).toHaveClass('outline-none');
      });

      expect(row).toHaveClass('cursor-not-allowed');
      expect(row).not.toHaveClass('cursor-pointer');
      expect(row).not.toHaveClass('hover:bg-accent');
    });

    test('点击禁用节点的展开图标不应展开子节点', () => {
      render(<Tree data={disabledTreeData} />);
      const row = screen.getByText('Disabled Parent').closest('div[role="button"]');

      const expandButton = row?.querySelectorAll('button')[0];
      expect(expandButton).toBeInTheDocument();
      fireEvent.click(expandButton as HTMLElement);
      expect(screen.queryByText('Hidden Child')).not.toBeInTheDocument();
    });

    test('点击禁用节点的图标与行都不应触发 onSelectChange', () => {
      const handleSelect = vi.fn();
      render(<Tree data={disabledTreeData} onSelectChange={handleSelect} allowNonLeafSelection />);
      const row = screen.getByText('Disabled Parent').closest('div[role="button"]')!;
      const nodeIconButton = row.querySelectorAll('button')[1];

      fireEvent.click(nodeIconButton!);
      fireEvent.click(row);
      fireEvent.keyDown(row, { key: 'Enter' });

      expect(handleSelect).not.toHaveBeenCalled();
      expect(row).not.toHaveClass('bg-accent');
    });

    test('可用节点的图标按钮不应 disabled', () => {
      render(<Tree data={testTreeData} />);
      const row = screen.getByText('Parent 1').closest('div[role="button"]');
      const iconButtons = row?.querySelectorAll('button');

      expect(iconButtons).toHaveLength(2);
      iconButtons?.forEach((button) => {
        expect(button).not.toBeDisabled();
      });
    });

    test('真禁用节点应标记 aria-disabled 且无悬停反馈', () => {
      render(<Tree data={disabledTreeData} />);
      const row = screen.getByText('Disabled Parent').closest('div[role="button"]');

      expect(row).toHaveAttribute('aria-disabled', 'true');
      expect(row).toHaveClass('opacity-50');
      expect(row).not.toHaveAttribute('data-unselectable');
      expect(row).not.toHaveClass('hover:bg-accent');
    });

    /**
     * 「不可选中」与「禁用」必须是两种状态
     *
     * @description
     * 回归背景：有子节点且 `allowNonLeafSelection=false` 时父节点「不可选中」，
     * 但它**没有禁用**（仍可展开、仍可读）。此前用 `aria-disabled` 表达「不可选中」，
     * 导致屏幕阅读器播报「不可用」、光标变 `not-allowed`，宿主若再按 `aria-disabled`
     * 上样式，整行 label 会变成禁用灰 —— 就是截图里「父节点没禁用、label 却是禁用态」。
     */
    test('未禁用的父节点不得显示禁用视觉（默认点击 = 展开）', () => {
      render(<Tree data={testTreeData} />);
      const row = screen.getByText('Parent 1').closest('div[role="button"]');

      // 可交互（点击展开）但不是禁用：aria-disabled 只表达真禁用
      expect(row).not.toHaveAttribute('aria-disabled');
      expect(row).not.toHaveClass('opacity-50');
      expect(row).not.toHaveClass('cursor-not-allowed');
      // 目录行可交互（点击 = 展开）→ 有 pointer + hover，无 data-unselectable
      expect(row).toHaveClass('hover:bg-accent');
      expect(row).not.toHaveAttribute('data-unselectable');

      fireEvent.click(screen.getByText('Parent 1'));
      expect(screen.getByText('Child 1.1')).toBeInTheDocument();
      // label 自身不携带交互样式（由行统一承担）
      expect(screen.getByText('Parent 1').className).toBe('select-none text-sm');
    });

    test('多选模式下的行不得被标记为禁用', () => {
      render(<Tree data={testTreeData} isMultiSelectable />);
      const row = screen.getByText('Parent 1').closest('div[role="button"]');

      expect(row).not.toHaveAttribute('aria-disabled');
      expect(row).not.toHaveClass('opacity-50');
      expect(row).not.toHaveClass('cursor-not-allowed');
    });

    test('allowNonLeafSelection 开启时父节点可选中并保留悬停反馈', () => {
      render(<Tree data={testTreeData} allowNonLeafSelection />);
      const row = screen.getByText('Parent 1').closest('div[role="button"]');

      expect(row).toHaveClass('cursor-pointer');
      expect(row).toHaveClass('hover:bg-accent');
      expect(row).not.toHaveAttribute('data-unselectable');
      expect(row).not.toHaveAttribute('aria-disabled');
    });
  });

  test('键盘 Enter 或 Space 键应能选中节点', () => {
    const handleSelect = vi.fn();
    render(<Tree data={testTreeData} allowNonLeafSelection onSelectChange={handleSelect} />);
    const parent2Node = screen.getByText('Parent 2');

    parent2Node.focus();
    fireEvent.keyDown(parent2Node, { key: 'Enter', code: 'Enter' });

    expect(handleSelect).toHaveBeenCalledWith(testTreeData[1]);
    expect(handleSelect).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(parent2Node, { key: ' ', code: 'Space' });
    expect(handleSelect).toHaveBeenCalledTimes(2);
  });

  /**
   * 上下文接口（状态真值源唯一）
   *
   * @description
   * Tree 不提供受控 props —— 选中 / 展开状态全部收敛在组件内部。
   * 消费方通过 `useTree()` 读状态、通过 `actions` 改状态。
   */
  describe('上下文接口', () => {
    test('useTree 在 Tree 外应抛错', () => {
      const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
      expect(() => render(<Probe onReady={() => {}} />)).toThrow(/useTree must be used within a Tree/);
      spy.mockRestore();
    });

    test('useHasTreeContext 在 Tree 内外分别返回 true / false', () => {
      let innerValue: boolean | undefined;
      function InnerProbe() {
        innerValue = useHasTreeContext();
        return null;
      }
      render(
        <Tree data={testTreeData}>
          <InnerProbe />
        </Tree>,
      );
      expect(innerValue).toBe(true);

      let outerValue: boolean | undefined;
      function OuterProbe() {
        outerValue = useHasTreeContext();
        return null;
      }
      render(<OuterProbe />);
      expect(outerValue).toBe(false);
    });

    test('actions.select 应更新选中状态并触发 onSelectChange', () => {
      const handleSelect = vi.fn();
      let ctx: ReturnType<typeof useTree> | undefined;

      render(
        <Tree data={testTreeData} initialExpandedIds={new Set(['1'])} onSelectChange={handleSelect}>
          <Probe
            onReady={(value) => {
              ctx = value;
            }}
          />
        </Tree>,
      );

      expect(ctx?.selectedId).toBeUndefined();

      act(() => {
        ctx?.actions.select('1-1');
      });

      expect(ctx?.selectedId).toBe('1-1');
      expect(handleSelect).toHaveBeenCalledWith(testTreeData[0]?.children?.[0]);
      expect(screen.getByText('Child 1.1').closest('div[role="button"]')).toHaveClass('bg-accent');
    });

    test('actions.expand / collapse 应切换展开状态', () => {
      let ctx: ReturnType<typeof useTree> | undefined;

      render(
        <Tree data={testTreeData}>
          <Probe
            onReady={(value) => {
              ctx = value;
            }}
          />
        </Tree>,
      );

      expect(ctx?.expandedIds.has('1')).toBe(false);
      expect(screen.queryByText('Child 1.1')).not.toBeInTheDocument();

      act(() => {
        ctx?.actions.expand('1');
      });

      expect(ctx?.expandedIds.has('1')).toBe(true);
      expect(screen.getByText('Child 1.1')).toBeInTheDocument();

      act(() => {
        ctx?.actions.collapse('1');
      });

      expect(ctx?.expandedIds.has('1')).toBe(false);
      expect(screen.queryByText('Child 1.1')).not.toBeInTheDocument();
    });

    test('actions.toggleExpand 应在展开与折叠间切换', () => {
      let ctx: ReturnType<typeof useTree> | undefined;

      render(
        <Tree data={testTreeData}>
          <Probe
            onReady={(value) => {
              ctx = value;
            }}
          />
        </Tree>,
      );

      act(() => {
        ctx?.actions.toggleExpand('1');
      });
      expect(ctx?.expandedIds.has('1')).toBe(true);

      act(() => {
        ctx?.actions.toggleExpand('1');
      });
      expect(ctx?.expandedIds.has('1')).toBe(false);
    });

    test('actions.expandAll / collapseAll 应作用于全部父节点', () => {
      let ctx: ReturnType<typeof useTree> | undefined;

      render(
        <Tree data={testTreeData}>
          <Probe
            onReady={(value) => {
              ctx = value;
            }}
          />
        </Tree>,
      );

      act(() => {
        ctx?.actions.expandAll();
      });
      expect(ctx?.expandedIds.has('1')).toBe(true);

      act(() => {
        ctx?.actions.collapseAll();
      });
      expect(ctx?.expandedIds.size).toBe(0);
    });

    test('actions.setExpandedIds 应批量设置展开状态', () => {
      let ctx: ReturnType<typeof useTree> | undefined;

      render(
        <Tree data={testTreeData}>
          <Probe
            onReady={(value) => {
              ctx = value;
            }}
          />
        </Tree>,
      );

      act(() => {
        ctx?.actions.setExpandedIds(new Set(['1']));
      });
      expect(ctx?.expandedIds.has('1')).toBe(true);
    });
  });

  /**
   * 懒加载
   *
   * @description
   * `onLoadChildren` 仅在展开「未加载且尚无子节点」的目录时触发；
   * 已有子节点 / 显式 `isLeaf` / 已加载 / 加载中的节点都不会触发请求。
   * 加载状态由组件内部的 `loadedKeys` / `loadingKeys` 维护。
   */
  describe('懒加载', () => {
    const lazyData: TreeNodeData[] = [
      { id: 'lazy-root', name: 'Lazy Root', iconName: 'folder' },
      { id: 'leaf-root', name: 'Leaf Root', iconName: 'file', isLeaf: true },
    ];

    /**
     * 渲染懒加载树并返回「读取最新上下文」的 getter。
     *
     * 📌 必须用 getter 而非一次性解构 —— 每次 rerender 都会产出新的 ctx，
     * 一次性解构出的旧值会持有过期的 `loadedKeys` / `actions`。
     */
    function renderLazy(props: Partial<TreeProps> = {}) {
      const captured: { ctx?: ReturnType<typeof useTree> } = {};
      render(
        <Tree data={lazyData} onLoadChildren={vi.fn().mockResolvedValue([])} {...props}>
          <Probe
            onReady={(value) => {
              captured.ctx = value;
            }}
          />
        </Tree>,
      );
      return () => captured.ctx;
    }

    test('展开未加载的目录节点应触发 onLoadChildren', () => {
      const loadChildren = vi.fn().mockResolvedValue([]);
      const getCtx = renderLazy({ onLoadChildren: loadChildren });

      act(() => {
        getCtx()?.actions.expand('lazy-root');
      });

      expect(loadChildren).toHaveBeenCalledTimes(1);
      expect(loadChildren).toHaveBeenCalledWith(lazyData[0]);
    });

    test('展开已有子节点的目录不应触发 onLoadChildren', () => {
      const loadChildren = vi.fn().mockResolvedValue([]);
      const getCtx = renderLazy({ data: testTreeData, onLoadChildren: loadChildren });

      act(() => {
        getCtx()?.actions.expand('1');
      });

      expect(loadChildren).not.toHaveBeenCalled();
    });

    test('展开显式 isLeaf 的节点不应触发 onLoadChildren', () => {
      const loadChildren = vi.fn().mockResolvedValue([]);
      const getCtx = renderLazy({ onLoadChildren: loadChildren });

      act(() => {
        getCtx()?.actions.expand('leaf-root');
      });

      expect(loadChildren).not.toHaveBeenCalled();
    });

    test('加载完成后再展开不应重复请求', async () => {
      const loadChildren = vi.fn().mockResolvedValue([]);
      const getCtx = renderLazy({ onLoadChildren: loadChildren });

      await act(async () => {
        getCtx()?.actions.expand('lazy-root');
      });

      act(() => {
        getCtx()?.actions.collapse('lazy-root');
      });
      act(() => {
        getCtx()?.actions.expand('lazy-root');
      });

      expect(loadChildren).toHaveBeenCalledTimes(1);
    });

    test('未提供 onLoadChildren 时展开不应报错', () => {
      const getCtx = renderLazy({ onLoadChildren: undefined });

      expect(() =>
        act(() => {
          getCtx()?.actions.expand('lazy-root');
        }),
      ).not.toThrow();
    });

    test('未加载的懒加载目录仍应显示可用的展开箭头', () => {
      renderLazy();
      const row = screen.getByText('Lazy Root').closest('div[role="button"]');
      const expandButton = row?.querySelectorAll('button')[0];

      expect(expandButton).toBeInTheDocument();
      expect(expandButton).not.toBeDisabled();
    });

    test('显式 isLeaf 的节点不应显示可用的展开箭头', () => {
      renderLazy();
      const row = screen.getByText('Leaf Root').closest('div[role="button"]');
      const expandButton = row?.querySelectorAll('button')[0];

      expect(expandButton).toBeDisabled();
    });

    test('加载中应在展开箭头位置渲染旋转的 loader，完成后恢复箭头', async () => {
      let resolveLoad: ((children: TreeNodeData[]) => void) | undefined;
      const loadChildren = vi.fn(
        () =>
          new Promise<TreeNodeData[]>((resolve) => {
            resolveLoad = resolve;
          }),
      );
      const getCtx = renderLazy({ onLoadChildren: loadChildren });

      act(() => {
        getCtx()?.actions.expand('lazy-root');
      });

      // `animate-spin` 落在 Icon 内部的 SVG 上（外层 span 只承载尺寸与变体色）
      const loadingSvg = screen.getByText('Lazy Root').closest('div[role="button"]')?.querySelectorAll('button')[0]?.querySelector('svg');
      expect(loadingSvg?.getAttribute('class')).toContain('animate-spin');

      await act(async () => {
        resolveLoad?.([]);
      });

      const restoredSvg = screen.getByText('Lazy Root').closest('div[role="button"]')?.querySelectorAll('button')[0]?.querySelector('svg');
      expect(restoredSvg?.getAttribute('class')).not.toContain('animate-spin');
    });

    test('加载完成后写回 data 应渲染出子节点', async () => {
      function LazyTree() {
        const [data, setData] = useState<TreeNodeData[]>(lazyData);
        return (
          <Tree
            data={data}
            onLoadChildren={async (node) => {
              const children: TreeNodeData[] = [{ id: `${node.id}-1`, name: 'Loaded Child' }];
              setData((prev) => prev.map((n) => (n.id === node.id ? { ...n, children } : n)));
              return children;
            }}
          />
        );
      }

      render(<LazyTree />);
      const row = screen.getByText('Lazy Root').closest('div[role="button"]');

      await act(async () => {
        fireEvent.click(row?.querySelectorAll('button')[0] as HTMLElement);
      });

      expect(screen.getByText('Loaded Child')).toBeInTheDocument();
    });

    test('initialExpandedIds 中的懒加载节点应在挂载时触发加载', async () => {
      const loadChildren = vi.fn().mockResolvedValue([]);

      await act(async () => {
        render(<Tree data={lazyData} initialExpandedIds={new Set(['lazy-root'])} onLoadChildren={loadChildren} />);
      });

      expect(loadChildren).toHaveBeenCalledTimes(1);
      expect(loadChildren).toHaveBeenCalledWith(lazyData[0]);
    });

    test('加载失败不标记已加载、loader 消失且可重试', async () => {
      const loadChildren = vi.fn().mockRejectedValueOnce(new Error('network error')).mockResolvedValueOnce([]);
      const getCtx = renderLazy({ onLoadChildren: loadChildren });

      await act(async () => {
        getCtx()?.actions.expand('lazy-root');
      });

      // 失败后：loader 已消失，且未标记已加载
      const svgAfterFail = screen.getByText('Lazy Root').closest('div[role="button"]')?.querySelectorAll('button')[0]?.querySelector('svg');
      expect(svgAfterFail?.getAttribute('class')).not.toContain('animate-spin');
      expect(loadChildren).toHaveBeenCalledTimes(1);

      // 重试：第二次展开再次触发请求并成功
      await act(async () => {
        getCtx()?.actions.collapse('lazy-root');
      });
      await act(async () => {
        getCtx()?.actions.expand('lazy-root');
      });

      expect(loadChildren).toHaveBeenCalledTimes(2);
    });

    test('加载进行中重复展开不应并发请求', async () => {
      // 永不 resolve 的请求 —— 模拟慢网络
      const loadChildren = vi.fn(
        () =>
          new Promise<TreeNodeData[]>(() => {
            /* pending */
          }),
      );
      const getCtx = renderLazy({ onLoadChildren: loadChildren });

      await act(async () => {
        getCtx()?.actions.expand('lazy-root');
      });
      await act(async () => {
        getCtx()?.actions.expand('lazy-root');
      });

      expect(loadChildren).toHaveBeenCalledTimes(1);
      // 加载中：箭头位置仍是 loader
      const svg = screen.getByText('Lazy Root').closest('div[role="button"]')?.querySelectorAll('button')[0]?.querySelector('svg');
      expect(svg?.getAttribute('class')).toContain('animate-spin');
    });

    test('onLoadChildren 同步返回数组也应支持', async () => {
      const loadChildren = vi.fn(() => [] as TreeNodeData[]);
      const getCtx = renderLazy({ onLoadChildren: loadChildren });

      await act(async () => {
        getCtx()?.actions.expand('lazy-root');
      });
      await act(async () => {
        getCtx()?.actions.collapse('lazy-root');
      });
      await act(async () => {
        getCtx()?.actions.expand('lazy-root');
      });

      expect(loadChildren).toHaveBeenCalledTimes(1);
    });

    test('expandAll 不应触发懒加载请求', () => {
      const loadChildren = vi.fn().mockResolvedValue([]);
      const getCtx = renderLazy({ onLoadChildren: loadChildren });

      act(() => {
        getCtx()?.actions.expandAll();
      });

      expect(loadChildren).not.toHaveBeenCalled();
      // 懒加载目录无已知子节点 → 不被 expandAll 展开
      expect(getCtx()?.expandedIds.has('lazy-root')).toBe(false);
    });
  });

  /**
   * 多选模式与级联三态
   *
   * @description
   * 多选复选框三态由子树推导：全选 → `checked`、部分 → `indeterminate`、无 → `unchecked`；
   * 点击父节点级联作用于全部参与节点（禁用节点排除）。
   */
  describe('多选模式与级联三态', () => {
    /** 多选基础数据：父 1（两个叶子）+ 独立叶子 2 */
    const multiData: TreeNodeData[] = [
      {
        id: '1',
        name: 'Parent 1',
        children: [
          { id: '1-1', name: 'Child 1.1' },
          { id: '1-2', name: 'Child 1.2' },
        ],
      },
      { id: '2', name: 'Leaf 2' },
    ];

    /** 渲染多选树并返回「读取最新上下文」的 getter（默认展开父 1 以便断言子节点） */
    function renderMulti(props: Partial<TreeProps> = {}, data: TreeNodeData[] = multiData) {
      const captured: { ctx?: ReturnType<typeof useTree> } = {};
      const rootId = data[0]?.id ?? '';
      render(
        <Tree data={data} isMultiSelectable initialExpandedIds={new Set([rootId])} {...props}>
          <Probe
            onReady={(value) => {
              captured.ctx = value;
            }}
          />
        </Tree>,
      );
      return () => captured.ctx;
    }

    /** 取指定节点行内的复选框 */
    function checkboxOf(name: string): HTMLElement {
      const row = screen.getByText(name).closest('div[role="button"]');
      return within(row as HTMLElement).getByRole('checkbox');
    }

    test('多选模式应渲染复选框且行有可交互反馈', () => {
      renderMulti();
      const row = screen.getByText('Leaf 2').closest('div[role="button"]');

      expect(within(row as HTMLElement).getByRole('checkbox')).toBeInTheDocument();
      // 多选行可交互（叶子点击切换勾选）→ pointer + hover
      expect(row).toHaveClass('cursor-pointer');
      expect(row).toHaveClass('hover:bg-accent');
    });

    test('勾选叶子应更新 selectedIds 并回调节点数组', () => {
      const handleMulti = vi.fn();
      const getCtx = renderMulti({ onMultiSelectChange: handleMulti });

      fireEvent.click(checkboxOf('Leaf 2'));

      expect(checkboxOf('Leaf 2')).toHaveAttribute('data-state', 'checked');
      expect(getCtx()?.selectedIds.has('2')).toBe(true);
      expect(handleMulti).toHaveBeenCalledTimes(1);
      expect(handleMulti.mock.calls[0]?.[0]).toHaveLength(1);
      expect(handleMulti.mock.calls[0]?.[0][0]).toMatchObject({ id: '2' });
    });

    test('勾选父节点应级联全选子树并显示 checked', () => {
      const getCtx = renderMulti();

      fireEvent.click(checkboxOf('Parent 1'));

      expect(checkboxOf('Parent 1')).toHaveAttribute('data-state', 'checked');
      expect(checkboxOf('Child 1.1')).toHaveAttribute('data-state', 'checked');
      expect(checkboxOf('Child 1.2')).toHaveAttribute('data-state', 'checked');
      expect(getCtx()?.selectedIds.has('1-1')).toBe(true);
      expect(getCtx()?.selectedIds.has('1-2')).toBe(true);
    });

    test('子树部分选中时父节点应显示 indeterminate', () => {
      const getCtx = renderMulti();

      // 先级联全选
      fireEvent.click(checkboxOf('Parent 1'));
      expect(checkboxOf('Parent 1')).toHaveAttribute('data-state', 'checked');

      // 取消其中一个叶子 → 父变半选
      fireEvent.click(checkboxOf('Child 1.1'));
      expect(checkboxOf('Child 1.1')).toHaveAttribute('data-state', 'unchecked');
      expect(checkboxOf('Parent 1')).toHaveAttribute('data-state', 'indeterminate');
      expect(getCtx()?.selectedIds.has('1-1')).toBe(false);
      expect(getCtx()?.selectedIds.has('1-2')).toBe(true);
    });

    test('indeterminate 状态下点击父节点应级联清空子树', () => {
      const getCtx = renderMulti();

      fireEvent.click(checkboxOf('Child 1.1'));
      expect(checkboxOf('Parent 1')).toHaveAttribute('data-state', 'indeterminate');

      fireEvent.click(checkboxOf('Parent 1'));

      expect(checkboxOf('Parent 1')).toHaveAttribute('data-state', 'unchecked');
      expect(getCtx()?.selectedIds.size).toBe(0);
    });

    test('禁用叶子不参与级联也不参与父节点三态计数', () => {
      const handleMulti = vi.fn();
      const disabledLeafData: TreeNodeData[] = [
        {
          id: 'p',
          name: 'P',
          children: [
            { id: 'a', name: 'Leaf A' },
            { id: 'b', name: 'Leaf B', disabled: true },
          ],
        },
      ];
      renderMulti({ onMultiSelectChange: handleMulti }, disabledLeafData);

      fireEvent.click(checkboxOf('P'));

      // 仅可选叶子 a 被选中；禁用叶子 b 保持未选且复选框禁用
      expect(checkboxOf('Leaf A')).toHaveAttribute('data-state', 'checked');
      expect(checkboxOf('Leaf B')).toHaveAttribute('data-state', 'unchecked');
      expect(checkboxOf('Leaf B')).toBeDisabled();
      // 参与计数只有 a → 父为 checked（排除禁用后全选）
      expect(checkboxOf('P')).toHaveAttribute('data-state', 'checked');
      expect(handleMulti.mock.calls[0]?.[0]).toHaveLength(1);
    });

    test('toggleSelect 禁用节点应无任何动作', () => {
      const handleMulti = vi.fn();
      const disabledLeafData: TreeNodeData[] = [{ id: 'b', name: 'Leaf B', disabled: true }];
      const getCtx = renderMulti({ onMultiSelectChange: handleMulti }, disabledLeafData);

      act(() => {
        getCtx()?.actions.toggleSelect('b');
      });

      expect(getCtx()?.selectedIds.size).toBe(0);
      expect(handleMulti).not.toHaveBeenCalled();
    });

    test('initialSelectedIds 应反映为初始三态', () => {
      renderMulti({ initialSelectedIds: new Set(['1-1']) });

      expect(checkboxOf('Child 1.1')).toHaveAttribute('data-state', 'checked');
      expect(checkboxOf('Parent 1')).toHaveAttribute('data-state', 'indeterminate');
    });
  });

  /**
   * 单选边界
   *
   * @description
   * 单选是「替换」语义：新选中替换旧选中；`select(undefined)` 取消选中并回传 `undefined`。
   */
  describe('单选边界', () => {
    test('initialSelectedId 应反映为初始选中样式', () => {
      render(<Tree data={testTreeData} initialExpandedIds={new Set(['1'])} initialSelectedId="1-1" />);

      expect(screen.getByText('Child 1.1').closest('div[role="button"]')).toHaveClass('bg-accent');
    });

    test('点击第二个叶子应替换第一个的选中态', () => {
      const handleSelect = vi.fn();
      render(<Tree data={testTreeData} initialExpandedIds={new Set(['1'])} onSelectChange={handleSelect} />);

      fireEvent.click(screen.getByText('Child 1.1'));
      expect(screen.getByText('Child 1.1').closest('div[role="button"]')).toHaveClass('bg-accent');

      fireEvent.click(screen.getByText('Child 1.2'));

      expect(screen.getByText('Child 1.1').closest('div[role="button"]')).not.toHaveClass('bg-accent');
      expect(screen.getByText('Child 1.2').closest('div[role="button"]')).toHaveClass('bg-accent');
      expect(handleSelect).toHaveBeenLastCalledWith(testTreeData[0]?.children?.[1]);
    });

    test('select(undefined) 应取消选中并回传 undefined', () => {
      const handleSelect = vi.fn();
      let ctx: ReturnType<typeof useTree> | undefined;

      render(
        <Tree data={testTreeData} initialExpandedIds={new Set(['1'])} onSelectChange={handleSelect}>
          <Probe
            onReady={(value) => {
              ctx = value;
            }}
          />
        </Tree>,
      );

      act(() => {
        ctx?.actions.select('1-1');
      });
      expect(ctx?.selectedId).toBe('1-1');

      act(() => {
        ctx?.actions.select(undefined);
      });

      expect(ctx?.selectedId).toBeUndefined();
      expect(handleSelect).toHaveBeenLastCalledWith(undefined);
      expect(screen.getByText('Child 1.1').closest('div[role="button"]')).not.toHaveClass('bg-accent');
    });
  });

  /**
   * 行点击语义（光标跟随动作）
   *
   * @description
   * 节点状态只有「可交互 / 禁用」两态，可交互行的整行（含 label）都可点击，
   * 点击 = 节点的主操作：目录 → 展开 / 折叠；叶子 → 单选选中或多选切换勾选；
   * `allowNonLeafSelection` 开启时目录点击改为选中；只读树（`isSelectable=false`
   * 且非多选）整树无动作。对齐 Element Plus（目录点击展开）/ MUI（叶子点击选中）/
   * Windows 复选树（叶子点击勾选）。
   */
  describe('行点击语义', () => {
    test('单选默认：点击目录 label 应展开而非选中', () => {
      const handleSelect = vi.fn();
      render(<Tree data={testTreeData} onSelectChange={handleSelect} />);

      fireEvent.click(screen.getByText('Parent 1'));

      expect(screen.getByText('Child 1.1')).toBeInTheDocument();
      expect(handleSelect).not.toHaveBeenCalled();
    });

    test('开启 allowNonLeafSelection：点击目录 label 应选中', () => {
      const handleSelect = vi.fn();
      render(<Tree data={testTreeData} allowNonLeafSelection onSelectChange={handleSelect} />);

      fireEvent.click(screen.getByText('Parent 1'));

      expect(screen.getByText('Parent 1').closest('div[role="button"]')).toHaveClass('bg-accent');
      expect(handleSelect).toHaveBeenCalledWith(testTreeData[0]);
    });

    test('多选模式：点击叶子 label 应切换勾选', () => {
      let ctx: ReturnType<typeof useTree> | undefined;
      render(
        <Tree data={testTreeData} isMultiSelectable>
          <Probe
            onReady={(value) => {
              ctx = value;
            }}
          />
        </Tree>,
      );

      fireEvent.click(screen.getByText('Parent 2'));

      expect(ctx?.selectedIds.has('2')).toBe(true);
    });

    test('多选模式：点击目录 label 应展开而非勾选', () => {
      let ctx: ReturnType<typeof useTree> | undefined;
      render(
        <Tree data={testTreeData} isMultiSelectable>
          <Probe
            onReady={(value) => {
              ctx = value;
            }}
          />
        </Tree>,
      );

      fireEvent.click(screen.getByText('Parent 1'));

      expect(screen.getByText('Child 1.1')).toBeInTheDocument();
      expect(ctx?.selectedIds.size).toBe(0);
    });

    test('只读树：目录行点击仍应展开（展开能力与选中无关），叶子行无动作', () => {
      const handleSelect = vi.fn();
      render(<Tree data={testTreeData} isSelectable={false} onSelectChange={handleSelect} />);

      // 目录行：即使只读（无选中能力），展开收缩能力保留 —— 整行可点，与箭头行为一致
      const dirRow = screen.getByText('Parent 1').closest('div[role="button"]');
      expect(dirRow).toHaveClass('cursor-pointer');
      expect(dirRow).not.toHaveAttribute('data-unselectable');

      fireEvent.click(screen.getByText('Parent 1'));
      expect(screen.getByText('Child 1.1')).toBeInTheDocument();

      // 叶子行：只读 → 无动作、data-unselectable、default 光标
      const leafRow = screen.getByText('Parent 2').closest('div[role="button"]');
      expect(leafRow).toHaveAttribute('data-unselectable', 'true');
      expect(leafRow).toHaveClass('cursor-default');
      expect(leafRow).not.toHaveClass('cursor-pointer');

      fireEvent.click(screen.getByText('Parent 2'));
      expect(handleSelect).not.toHaveBeenCalled();
    });
  });

  /**
   * 节点图标的交互语义
   *
   * @description
   * 节点图标恒为 `IconButton`（禁用透传原生 disabled），点击**冒泡到行**由行统一执行
   * 主操作；图标本身纯装饰 → `aria-hidden`，避免读屏把节点名播报两遍。
   */
  describe('节点图标的交互语义', () => {
    const iconData: TreeNodeData[] = [
      {
        id: 'dir',
        name: 'Dir Node',
        iconName: 'folder',
        children: [{ id: 'leaf', name: 'Leaf Node', iconName: 'file' }],
      },
    ];

    test('节点图标恒为 IconButton 且纯装饰（aria-hidden）', () => {
      render(<Tree data={iconData} isMultiSelectable initialExpandedIds={new Set(['dir'])} />);
      // aria-hidden 元素被 role 查询排除 → 用原生 DOM 查询
      // 多选叶子行 button = chevron + Checkbox（Radix Checkbox 也是 button）+ 图标
      const leafRow = screen.getByText('Leaf Node').closest('div[role="button"]');
      const buttons = leafRow?.querySelectorAll('button');

      expect(buttons).toHaveLength(3);
      const iconButton = buttons?.[2];
      expect(iconButton).toHaveAttribute('aria-hidden', 'true');
      expect(iconButton).not.toBeDisabled();
    });

    test('多选模式下点击叶子图标（冒泡到行）应切换勾选', () => {
      let ctx: ReturnType<typeof useTree> | undefined;
      render(
        <Tree data={iconData} isMultiSelectable initialExpandedIds={new Set(['dir'])}>
          <Probe
            onReady={(value) => {
              ctx = value;
            }}
          />
        </Tree>,
      );
      const leafRow = screen.getByText('Leaf Node').closest('div[role="button"]');
      const iconButton = within(leafRow as HTMLElement).getAllByRole('button')[0];

      fireEvent.click(iconButton as HTMLElement);

      expect(ctx?.selectedIds.has('leaf')).toBe(true);
      expect(within(leafRow as HTMLElement).getByRole('checkbox')).toHaveAttribute('data-state', 'checked');
    });

    test('单选模式下点击目录图标（冒泡到行）应展开', () => {
      render(<Tree data={iconData} />);
      const row = screen.getByText('Dir Node').closest('div[role="button"]');
      // 目录行 button 顺序：chevron + 图标（aria-hidden 被 role 查询排除 → 原生查询）
      const iconButton = row?.querySelectorAll('button')[1];

      fireEvent.click(iconButton as HTMLElement);
      expect(screen.getByText('Leaf Node')).toBeInTheDocument();
    });

    test('单选模式下点击叶子图标（冒泡到行）应选中节点', () => {
      const handleSelect = vi.fn();
      render(<Tree data={iconData} initialExpandedIds={new Set(['dir'])} onSelectChange={handleSelect} />);
      const row = screen.getByText('Leaf Node').closest('div[role="button"]');
      // 叶子行 button 顺序：chevron（invisible）+ 图标（原生查询包含不可见元素）
      const iconButton = row?.querySelectorAll('button')[1];

      fireEvent.click(iconButton as HTMLElement);

      expect(row).toHaveClass('bg-accent');
      expect(handleSelect).toHaveBeenCalledWith(iconData[0]?.children?.[0]);
    });
  });

  /**
   * 数据与展开边界
   *
   * @description
   * 空数据、`children: []` 空数组与 `initialExpandedIds` 的边界行为。
   */
  describe('数据与展开边界', () => {
    test('空数据数组应渲染为空树且不报错', () => {
      expect(() => render(<Tree data={[]} />)).not.toThrow();
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });

    test('children 为空数组且未开懒加载的节点不可展开', () => {
      const emptyChildrenData: TreeNodeData[] = [{ id: 'e', name: 'Empty', children: [] }];
      render(<Tree data={emptyChildrenData} />);

      const row = screen.getByText('Empty').closest('div[role="button"]');
      const expandButton = row?.querySelectorAll('button')[0];

      expect(expandButton).toBeDisabled();
      // 不可展开 → 无展开反馈
      expect(expandButton?.className).toContain('invisible');
    });

    test('initialExpandedIds 应在首屏直接展开指定节点', () => {
      render(<Tree data={testTreeData} initialExpandedIds={new Set(['1'])} />);

      expect(screen.getByText('Child 1.1')).toBeInTheDocument();
      expect(screen.getByText('Child 1.2')).toBeInTheDocument();
    });
  });

  /**
   * 无障碍与内置文案
   *
   * @description
   * 展开箭头的 `aria-label` 走内置 tree 文案域（zh-CN 默认 / en-US 切换）；
   * 键盘可达性：可选行 `tabIndex=0`，不可选 / 禁用行 `-1`。
   */
  describe('无障碍与内置文案', () => {
    test('展开箭头 aria-label 应随展开状态切换内置中文文案', () => {
      render(<Tree data={testTreeData} />);
      const expandButton = screen.getByText('Parent 1').closest('div[role="button"]')?.querySelectorAll('button')[0];

      expect(expandButton).toHaveAttribute('aria-label', '展开节点');

      fireEvent.click(expandButton as HTMLElement);
      expect(expandButton).toHaveAttribute('aria-label', '收起节点');
    });

    test('locale 传 en-US 时 aria-label 应切换为英文文案', () => {
      render(<Tree data={testTreeData} locale="en-US" />);
      const expandButton = screen.getByText('Parent 1').closest('div[role="button"]')?.querySelectorAll('button')[0];

      expect(expandButton).toHaveAttribute('aria-label', 'Expand node');
    });

    test('可交互行 tabIndex 为 0，只读叶子与禁用行为 -1', () => {
      const first = render(<Tree data={testTreeData} />);

      // 目录可交互（点击展开）→ 可聚焦
      expect(screen.getByText('Parent 1').closest('div[role="button"]')).toHaveAttribute('tabindex', '0');
      // 叶子可选中 → 可聚焦
      expect(screen.getByText('Parent 2').closest('div[role="button"]')).toHaveAttribute('tabindex', '0');
      first.unmount();

      // 只读树：目录仍可展开 → 可聚焦；只读叶子 → 不可聚焦
      const readonly = render(<Tree data={testTreeData} isSelectable={false} initialExpandedIds={new Set(['1'])} />);
      expect(screen.getByText('Parent 1').closest('div[role="button"]')).toHaveAttribute('tabindex', '0');
      expect(screen.getByText('Parent 2').closest('div[role="button"]')).toHaveAttribute('tabindex', '-1');
      readonly.unmount();

      // 禁用 → 不可聚焦
      const disabledData: TreeNodeData[] = [{ id: 'd', name: 'Disabled', disabled: true }];
      const disabled = render(<Tree data={disabledData} />);
      expect(screen.getByText('Disabled').closest('div[role="button"]')).toHaveAttribute('tabindex', '-1');
      disabled.unmount();
    });
  });

  test('onNodeDoubleClick 回传双击节点，且不影响单击选中', () => {
    const handleDoubleClick = vi.fn();
    render(<Tree data={testTreeData} onNodeDoubleClick={handleDoubleClick} />);

    fireEvent.doubleClick(screen.getByText('Parent 1'));

    expect(handleDoubleClick).toHaveBeenCalledTimes(1);
    expect(handleDoubleClick.mock.calls[0]?.[1]).toEqual(testTreeData[0]);
  });

  test('onNodeDragStart 存在时节点行可拖拽并回传节点数据', () => {
    const handleDragStart = vi.fn();
    render(<Tree data={testTreeData} onNodeDragStart={handleDragStart} />);

    const row = screen.getByText('Parent 1').closest('div[role="button"]');
    expect(row).toHaveAttribute('draggable', 'true');

    fireEvent.dragStart(row as Element);
    expect(handleDragStart).toHaveBeenCalledTimes(1);
    expect(handleDragStart.mock.calls[0]?.[1]).toEqual(testTreeData[0]);
  });
});
