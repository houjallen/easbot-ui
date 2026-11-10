import { render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it } from 'vitest';
// ⚠️ 必须经 '../'（index.ts）导入 —— lucide/radix 图标的 registerIcon 副作用在 index.ts
//    中执行；直接从 '../icon' 导入 Icon 会拿到空注册表，svg 不渲染。
import { Icon, getGlobalIconRegistry, registerI18nIcon, registerIcon } from '../';
import type { EasIconComponentProps } from '../icon';

/**
 * Icon 单元测试（完整业务面 + 边界）
 *
 * 📌 锁定的对外契约：
 * 1. **三种模式**（name / url / class）与 **type 自动推断优先级**（显式 type > url > clazzName > name）；
 * 2. **default variant 继承上下文文本色（currentColor）** —— Icon 外层 span 不再硬编码
 *    `text-[var(--foreground)]`。历史行为截断了 CSS 继承链：svg 上的 text-current
 *    只能取到 span 的 foreground，导致主按钮（`text-primary-foreground` 黑底白字）
 *    里图标仍是前景黑色、不可见。修复后 default = `text-current`，图标跟随父级文本色；
 * 3. **className 透传给内部 svg**（name 模式既有行为）；**size 同时作用于容器字号与 svg 尺寸**；
 * 4. **i18n 注册表（主题图标）优先于普通注册表**，且仅 i18n 图标接收 locale / messages
 *    （普通 svg 透传会触发 React 未知属性告警）；
 * 5. **边界**：未注册 name 渲染空容器不崩溃；children 仅 class 模式支持；ref 指向容器 span。
 */

/** 测试专用普通 svg 组件（data-testid 标记） */
function FakeSvg(props: React.SVGProps<SVGSVGElement>) {
  return <svg data-testid="fake-svg" {...props} />;
}

/** 测试专用 i18n svg 组件：把 locale / messages 落到 data-* 便于断言透传 */
function FakeI18nSvg({ locale, messages, ...props }: EasIconComponentProps) {
  return <svg data-testid="fake-i18n-svg" data-received-locale={locale} data-received-messages={messages ? JSON.stringify(messages) : undefined} {...props} />;
}

describe('Icon', () => {
  describe('渲染结构与 ref', () => {
    it('应渲染 span.eas-icon 容器（name 模式）', () => {
      render(<Icon name="info" aria-label="信息" />);
      const container = screen.getByLabelText('信息').closest('span');
      expect(container).not.toBeNull();
      expect(container).toHaveClass('eas-icon');
    });

    it('forwardRef 应指向容器 span（Icon.displayName = EASIcon）', () => {
      const ref = React.createRef<HTMLElement>();
      render(<Icon name="info" ref={ref} />);
      expect(ref.current?.tagName).toBe('SPAN');
      expect(ref.current).toHaveClass('eas-icon');
      expect(Icon.displayName).toBe('EASIcon');
    });
  });

  describe('name 模式（全局注册）', () => {
    it('已注册 name 应渲染内部 svg（lucide）', () => {
      render(<Icon name="plus" data-testid="icon-plus" />);
      const svg = screen.getByTestId('icon-plus');
      expect(svg.tagName).toBe('svg');
    });

    it('未注册 name 应渲染空容器且不抛错（边界）', () => {
      // 不抛错即通过；容器 span 仍在 DOM，但内部无 svg
      render(<Icon name="never-registered-icon" data-testid="icon-missing" />);
      expect(screen.queryByTestId('icon-missing')).toBeNull();
    });

    it('size 缺省应为 20', () => {
      render(<Icon name="info" data-testid="icon-default-size" />);
      const svg = screen.getByTestId('icon-default-size');
      expect(svg).toHaveAttribute('width', '20');
      expect(svg).toHaveAttribute('height', '20');
    });

    it('locale / messages 不得透传给普通 svg（避免 React 未知属性告警）', () => {
      render(<Icon name="info" locale="zh-CN" messages={{ darkMode: '深色' }} data-testid="icon-no-i18n" />);
      const svg = screen.getByTestId('icon-no-i18n');
      expect(svg).not.toHaveAttribute('locale');
      expect(svg).not.toHaveAttribute('messages');
    });
  });

  describe('i18n 注册表（主题图标）', () => {
    it('registerI18nIcon 注册的图标应可渲染并接收 locale / messages', () => {
      registerI18nIcon('test-i18n-icon', FakeI18nSvg);
      render(<Icon name="test-i18n-icon" locale="zh-CN" messages={{ darkMode: '深色模式' }} />);
      const svg = screen.getByTestId('fake-i18n-svg');
      expect(svg).toHaveAttribute('data-received-locale', 'zh-CN');
      expect(svg).toHaveAttribute('data-received-messages', JSON.stringify({ darkMode: '深色模式' }));
    });

    it('同名时 i18n 注册表优先于普通注册表', () => {
      registerIcon('test-priority-icon', FakeSvg);
      registerI18nIcon('test-priority-icon', FakeI18nSvg);
      render(<Icon name="test-priority-icon" />);
      // 命中 i18n 分支（fake-i18n-svg），而非普通 svg（fake-svg）
      expect(screen.getByTestId('fake-i18n-svg')).toBeInTheDocument();
      expect(screen.queryByTestId('fake-svg')).toBeNull();
    });
  });

  describe('url 模式', () => {
    it('应渲染 img 并携带 src 与 name 作为 alt', () => {
      render(<Icon url="https://example.com/logo.svg" name="站点图标" data-testid="icon-img" />);
      const img = screen.getByTestId('icon-img');
      expect(img.tagName).toBe('IMG');
      expect(img).toHaveAttribute('src', 'https://example.com/logo.svg');
      expect(img).toHaveAttribute('alt', '站点图标');
      expect(img).toHaveAttribute('draggable', 'false');
    });

    it('缺省 name 时 alt 回退为 icon', () => {
      render(<Icon url="https://example.com/logo.svg" data-testid="icon-img-fallback" />);
      expect(screen.getByTestId('icon-img-fallback')).toHaveAttribute('alt', 'icon');
    });

    it('size 应作用于 img 宽高', () => {
      render(<Icon url="https://example.com/logo.svg" size={32} data-testid="icon-img-size" />);
      const img = screen.getByTestId('icon-img-size');
      expect(img).toHaveAttribute('width', '32');
      expect(img).toHaveAttribute('height', '32');
    });
  });

  describe('class 模式（iconfont）', () => {
    it('应渲染 i 元素并强制 aria-hidden', () => {
      render(<Icon clazzName="iconfont icon-user" data-testid="icon-font" />);
      const node = screen.getByTestId('icon-font');
      expect(node.tagName).toBe('I');
      expect(node).toHaveAttribute('aria-hidden', 'true');
    });

    it('clazzName 与 className 应合并（cn 语义）', () => {
      render(<Icon clazzName="iconfont icon-user" className="text-info" data-testid="icon-font-merge" />);
      const node = screen.getByTestId('icon-font-merge');
      expect(node).toHaveClass('iconfont');
      expect(node).toHaveClass('icon-user');
      expect(node).toHaveClass('text-info');
    });

    it('children 应渲染为 i 元素内容（children 仅 class 模式支持）', () => {
      render(
        <Icon clazzName="iconfont" data-testid="icon-font-children">
          A
        </Icon>,
      );
      expect(screen.getByTestId('icon-font-children')).toHaveTextContent('A');
    });
  });

  describe('type 自动推断优先级（显式 type > url > clazzName > name）', () => {
    it('url 存在时优先于 name（渲染 img）', () => {
      render(<Icon name="info" url="https://example.com/a.svg" data-testid="icon-url-wins" />);
      expect(screen.getByTestId('icon-url-wins').tagName).toBe('IMG');
    });

    it('clazzName 存在时优先于 name（渲染 i）', () => {
      render(<Icon name="info" clazzName="iconfont icon-x" data-testid="icon-class-wins" />);
      expect(screen.getByTestId('icon-class-wins').tagName).toBe('I');
    });

    it('显式 type 应覆盖自动推断（type=name + url → 渲染 svg）', () => {
      render(<Icon type="name" name="info" url="https://example.com/a.svg" data-testid="icon-type-overrides" />);
      expect(screen.getByTestId('icon-type-overrides').tagName).toBe('svg');
    });
  });

  describe('variant 颜色契约', () => {
    it('default variant 应继承 currentColor，不得硬编码 foreground（继承链契约）', () => {
      render(<Icon name="info" data-testid="icon-default" />);
      const container = screen.getByTestId('icon-default').closest('span');
      expect(container).toHaveClass('text-current');
      // 📌 硬编码 `text-[var(--foreground)]` 会截断继承链 —— 主按钮里图标不反色
      expect(container).not.toHaveClass('text-[var(--foreground)]');
    });

    it.each([
      ['destructive', 'text-[var(--destructive)]'],
      ['success', 'text-[var(--success)]'],
      ['warning', 'text-[var(--warning)]'],
      ['info', 'text-[var(--info)]'],
    ] as const)('%s variant 应携带对应语义色类', (variant, expectedClass) => {
      render(<Icon name="info" variant={variant} data-testid={`icon-${variant}`} />);
      const container = screen.getByTestId(`icon-${variant}`).closest('span');
      expect(container).toHaveClass(expectedClass);
    });
  });

  describe('className 与 size 透传（name 模式）', () => {
    it('className 应透传给内部 svg（消费方可覆盖颜色 / 加动画类）', () => {
      render(<Icon name="info" className="text-info animate-spin" data-testid="icon-cls" />);
      const svg = screen.getByTestId('icon-cls');
      expect(svg).toHaveClass('text-info');
      expect(svg).toHaveClass('animate-spin');
    });

    it('size 应同时作用于容器字号与 svg 尺寸', () => {
      render(<Icon name="info" size={16} data-testid="icon-size" />);
      const svg = screen.getByTestId('icon-size');
      expect(svg).toHaveAttribute('width', '16');
      expect(svg).toHaveAttribute('height', '16');
      const container = svg.closest('span');
      expect(container).toHaveStyle({ fontSize: '16px' });
    });

    it('name / url 模式 children 不渲染（children 仅 class 模式支持 —— 锁定契约）', () => {
      render(
        <Icon name="info" data-testid="icon-children-ignored">
          忽略我
        </Icon>,
      );
      const svg = screen.getByTestId('icon-children-ignored');
      expect(svg).toBeInTheDocument();
      // children 只被解构消费，name 模式 inner 重新 createElement，不含 children
      expect(svg.textContent).toBe('');
    });
  });

  describe('注册表 API', () => {
    it('registerIcon 注册后 getGlobalIconRegistry 可查（往返）', () => {
      registerIcon('test-registry-roundtrip', FakeSvg);
      expect(getGlobalIconRegistry().get('test-registry-roundtrip')).toBe(FakeSvg);
    });
  });
});
