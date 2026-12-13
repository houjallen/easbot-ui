import { fireEvent, render, screen } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, it } from 'vitest';
import { Json } from '../json';

/**
 * Json 组件单元测试
 *
 * 📌 覆盖维度：渲染 / 状态 / 交互 / 无障碍 四类。
 */
describe('Json', () => {
  describe('渲染', () => {
    it('渲染标量值（字符串）', () => {
      render(<Json data="hello" />);
      // 字符串带引号展示
      expect(screen.getByText('"hello"')).toBeInTheDocument();
    });

    it('渲染数字值', () => {
      render(<Json data={42} />);
      expect(screen.getByText('42')).toBeInTheDocument();
    });

    it('渲染布尔值', () => {
      const { rerender } = render(<Json data={true} />);
      expect(screen.getByText('true')).toBeInTheDocument();
      rerender(<Json data={false} />);
      expect(screen.getByText('false')).toBeInTheDocument();
    });

    it('渲染 null 与 undefined', () => {
      const { rerender } = render(<Json data={null} />);
      expect(screen.getByText('null')).toBeInTheDocument();
      rerender(<Json data={undefined} />);
      expect(screen.getByText('undefined')).toBeInTheDocument();
    });

    it('渲染空对象与空数组', () => {
      const { rerender } = render(<Json data={{}} />);
      expect(screen.getByText('{}')).toBeInTheDocument();
      rerender(<Json data={[]} />);
      expect(screen.getByText('[]')).toBeInTheDocument();
    });

    it('渲染嵌套对象的 key 与值', () => {
      render(<Json data={{ name: 'easbot', version: 1 }} />);
      expect(screen.getByText('"name"')).toBeInTheDocument();
      expect(screen.getByText('"easbot"')).toBeInTheDocument();
      expect(screen.getByText('"version"')).toBeInTheDocument();
      expect(screen.getByText('1')).toBeInTheDocument();
    });

    it('渲染数组元素', () => {
      render(<Json data={[1, 'two', true]} />);
      expect(screen.getByText('1')).toBeInTheDocument();
      expect(screen.getByText('"two"')).toBeInTheDocument();
      expect(screen.getByText('true')).toBeInTheDocument();
    });

    it('转义字符串中的特殊字符', () => {
      render(<Json data={'a"b\nc'} />);
      // 特殊字符被转义后展示
      expect(screen.getByText('"a\\"b\\nc"')).toBeInTheDocument();
    });

    it('超长字符串默认截断显示省略号', () => {
      const long = 'a'.repeat(150);
      render(<Json data={long} maxDisplayLength={10} />);
      // 截取 10 个字符 + 省略号
      expect(screen.getByText(`"${'a'.repeat(10)}…"`)).toBeInTheDocument();
    });

    it('渲染 BigInt 值（带 n 后缀）', () => {
      render(<Json data={BigInt(42)} />);
      expect(screen.getByText('42n')).toBeInTheDocument();
    });

    it('渲染 Symbol 与 Function（优雅降级）', () => {
      const { rerender } = render(<Json data={Symbol('s')} />);
      expect(screen.getByText('Symbol()')).toBeInTheDocument();
      rerender(<Json data={() => undefined} />);
      expect(screen.getByText('ƒ ()')).toBeInTheDocument();
    });

    it('对象 key 含点号仍正确渲染', () => {
      // 历史 bug：key 'a.b' 曾与嵌套路径 a.b 冲突导致折叠状态错乱
      // 传 -1 全展开以验证所有 key 都能正确渲染（默认仅展开第一层，嵌套内容会折叠）
      render(<Json data={{ 'a.b': 1, a: { b: 2 } }} defaultExpandedDepth={-1} />);
      expect(screen.getByText('"a.b"')).toBeInTheDocument();
      expect(screen.getByText('"a"')).toBeInTheDocument();
      expect(screen.getByText('"b"')).toBeInTheDocument();
      expect(screen.getByText('1')).toBeInTheDocument();
      expect(screen.getByText('2')).toBeInTheDocument();
    });

    it('渲染对象数组', () => {
      render(
        <Json
          data={[
            { id: 1, name: 'Alice' },
            { id: 2, name: 'Bob' },
          ]}
          defaultExpandedDepth={-1}
        />,
      );
      // 数组中有两个对象，每个都有 "id" 和 "name" 键
      expect(screen.getAllByText('"id"')).toHaveLength(2);
      expect(screen.getAllByText('"name"')).toHaveLength(2);
      expect(screen.getByText('"Alice"')).toBeInTheDocument();
      expect(screen.getByText('"Bob"')).toBeInTheDocument();
    });

    it('渲染嵌套数组', () => {
      render(
        <Json
          data={[
            [1, 2],
            [3, 4],
          ]}
          defaultExpandedDepth={-1}
        />,
      );
      expect(screen.getByText('1')).toBeInTheDocument();
      expect(screen.getByText('2')).toBeInTheDocument();
      expect(screen.getByText('3')).toBeInTheDocument();
      expect(screen.getByText('4')).toBeInTheDocument();
    });
  });

  describe('状态与交互', () => {
    it('点击展开箭头可折叠 / 展开对象', () => {
      render(<Json data={{ a: 1 }} />);
      // 默认展开，能看到子节点
      expect(screen.getByText('"a"')).toBeInTheDocument();

      const toggle = screen.getByRole('button', { name: '收起节点' });
      fireEvent.click(toggle);

      // 折叠后子节点不可见，显示折叠摘要
      expect(screen.queryByText('"a"')).not.toBeInTheDocument();
      expect(screen.getByText('1 项')).toBeInTheDocument();

      // 再次点击展开
      fireEvent.click(screen.getByRole('button', { name: '展开节点' }));
      expect(screen.getByText('"a"')).toBeInTheDocument();
    });

    it('点击截断的字符串可展开完整内容', () => {
      const long = 'a'.repeat(50);
      render(<Json data={long} maxDisplayLength={10} />);
      const trigger = screen.getByRole('button', { name: '展开完整字符串' });
      fireEvent.click(trigger);
      // 展开后显示完整字符串
      expect(screen.getByText(`"${long}"`)).toBeInTheDocument();
    });

    it('展开的长字符串可再次点击收起', () => {
      const long = 'a'.repeat(50);
      render(<Json data={long} maxDisplayLength={10} />);
      // 展开
      fireEvent.click(screen.getByRole('button', { name: '展开完整字符串' }));
      expect(screen.getByText(`"${long}"`)).toBeInTheDocument();
      // 收起
      fireEvent.click(screen.getByRole('button', { name: '收起字符串' }));
      expect(screen.getByText(`"${'a'.repeat(10)}…"`)).toBeInTheDocument();
    });

    it('数组折叠后显示元素数量摘要', () => {
      render(<Json data={[1, 2, 3]} />);
      fireEvent.click(screen.getByRole('button', { name: '收起节点' }));
      expect(screen.getByText('3 项')).toBeInTheDocument();
    });

    it('data 变化时重置所有节点的折叠状态', () => {
      const data1 = { a: 1 };
      const data2 = { b: 2 };
      const { rerender } = render(<Json data={data1} />);
      // 折叠第一个数据
      fireEvent.click(screen.getByRole('button', { name: '收起节点' }));
      expect(screen.queryByText('"a"')).not.toBeInTheDocument();

      // 切换到新数据，应自动展开
      rerender(<Json data={data2} />);
      expect(screen.getByText('"b"')).toBeInTheDocument();
    });

    it('defaultExpandedDepth 控制初始折叠深度', () => {
      const data = { a: { b: { c: 1 } } };
      render(<Json data={data} defaultExpandedDepth={1} />);
      // 深度 0 的 a 展开；深度 1 的 b 展开；深度 2 的 c 折叠
      expect(screen.getByText('"a"')).toBeInTheDocument();
      expect(screen.getByText('"b"')).toBeInTheDocument();
      expect(screen.queryByText('"c"')).not.toBeInTheDocument();
    });

    it('默认仅展开第一层，深度 1 及以上子节点折叠', () => {
      const data = { a: { b: { c: 1 } } };
      render(<Json data={data} />);
      // 根节点 a 始终可见
      expect(screen.getByText('"a"')).toBeInTheDocument();
      // 深度 1 的 b 默认折叠不可见（defaultExpandedDepth=0，depth=1 > 0）
      expect(screen.queryByText('"b"')).not.toBeInTheDocument();
      expect(screen.queryByText('"c"')).not.toBeInTheDocument();
    });

    it('isExpandable=false 时不渲染展开按钮', () => {
      render(<Json data={{ a: 1 }} isExpandable={false} />);
      expect(screen.queryByRole('button', { name: '收起节点' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: '展开节点' })).not.toBeInTheDocument();
      // 子节点仍可见（不可折叠时保持展开）
      expect(screen.getByText('"a"')).toBeInTheDocument();
    });
  });

  describe('无障碍', () => {
    it('展开按钮具备 aria-expanded 状态', () => {
      render(<Json data={{ a: 1 }} />);
      const toggle = screen.getByRole('button', { name: '收起节点' });
      expect(toggle).toHaveAttribute('aria-expanded', 'true');
      fireEvent.click(toggle);
      expect(screen.getByRole('button', { name: '展开节点' })).toHaveAttribute('aria-expanded', 'false');
    });

    it('展开按钮支持键盘 Enter / Space 触发', () => {
      render(<Json data={{ a: 1 }} />);
      const toggle = screen.getByRole('button', { name: '收起节点' });
      fireEvent.keyDown(toggle, { key: 'Enter' });
      expect(screen.queryByText('"a"')).not.toBeInTheDocument();
      fireEvent.keyDown(screen.getByRole('button', { name: '展开节点' }), { key: ' ' });
      expect(screen.getByText('"a"')).toBeInTheDocument();
    });

    it('透传 ref 到根容器', () => {
      const ref = React.createRef<HTMLDivElement>();
      render(<Json data={{}} ref={ref} />);
      expect(ref.current).toBeInstanceOf(HTMLElement);
      expect(ref.current).not.toBeNull();
    });

    it('透传原生属性（id / data-* / aria-*）', () => {
      render(<Json data={{}} id="json-preview" data-testid="json-root" aria-label="JSON 数据" />);
      const root = screen.getByTestId('json-root');
      expect(root).toHaveAttribute('id', 'json-preview');
      expect(root).toHaveAttribute('aria-label', 'JSON 数据');
    });
  });

  describe('尺寸', () => {
    it('sm / md / lg 三种尺寸均可渲染', () => {
      const { rerender } = render(<Json data={{ a: 1 }} size="sm" />);
      expect(screen.getByText('"a"')).toBeInTheDocument();
      rerender(<Json data={{ a: 1 }} size="md" />);
      expect(screen.getByText('"a"')).toBeInTheDocument();
      rerender(<Json data={{ a: 1 }} size="lg" />);
      expect(screen.getByText('"a"')).toBeInTheDocument();
    });
  });

  describe('国际化', () => {
    it('英文 locale 下折叠摘要显示 items', () => {
      render(<Json data={{ a: 1 }} locale="en-US" />);
      fireEvent.click(screen.getByRole('button', { name: 'Collapse node' }));
      expect(screen.getByText('1 items')).toBeInTheDocument();
    });

    it('英文 locale 下展开按钮文案为英文', () => {
      render(<Json data={{ a: 1 }} locale="en-US" />);
      expect(screen.getByRole('button', { name: 'Collapse node' })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Collapse node' }));
      expect(screen.getByRole('button', { name: 'Expand node' })).toBeInTheDocument();
    });

    it('长字符串展开 / 收起按钮文案双语切换', () => {
      const long = 'a'.repeat(50);
      const { rerender } = render(<Json data={long} maxDisplayLength={10} locale="zh-CN" />);
      expect(screen.getByRole('button', { name: '展开完整字符串' })).toBeInTheDocument();
      rerender(<Json data={long} maxDisplayLength={10} locale="en-US" />);
      expect(screen.getByRole('button', { name: 'Expand full string' })).toBeInTheDocument();
    });

    it('循环引用不抛错', () => {
      const a: any = {};
      a.self = a;
      // 不应抛出 RangeError: Maximum call stack size exceeded
      expect(() => render(<Json data={a} />)).not.toThrow();
      expect(screen.getByText('"self"')).toBeInTheDocument();
    });
  });
});
