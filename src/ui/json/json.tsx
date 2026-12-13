/**
 * Json JSON 数据预览组件
 *
 * @description
 * 以紧凑的树形结构展示 JSON 数据，支持语法高亮、展开折叠、字符串截断。
 * 设计参考 Chrome DevTools / VS Code / JSON Crack 等产品的 JSON 预览体验，
 * 结合 easbot-ui 设计系统实现简洁高效的数据预览。
 *
 * 与 Tree 组件的定位差异：
 * - Tree 是通用树形控件（节点可选中、可拖拽、有图标与状态点），行高与缩进偏宽松；
 * - Json 是纯数据展示（不可选中、无拖拽），走代码编辑器风格的紧凑排版，
 *   行高、缩进、内边距均比 Tree 更紧，适合数据密集场景。
 *
 * 特性：
 * 1. 语法高亮 - key / string / number / boolean / null 分色显示
 * 2. 展开折叠 - 对象与数组可折叠，显示子元素数量摘要
 * 3. 字符串截断 - 超长字符串可点击展开 / 收起
 * 4. 紧凑布局 - 三级尺寸均比 Tree 更紧凑（代码编辑器风格）
 * 5. 无障碍 - 展开按钮键盘可达，aria-label 语义化
 * 6. 性能 - 每个容器 / 长字符串自管折叠状态，配合 React.memo 使兄弟节点不重渲染
 */

'use client';

import { cn } from '../../utils/classnames';
import { useComponentMessage } from '../../utils/use-component-message';
import type { UiMessageProps, UiMessages } from '../../utils/ui-message';
import { cva } from 'class-variance-authority';
import type { VariantProps } from 'class-variance-authority';
import { ChevronRight } from 'lucide-react';
import * as React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

// --- 尺寸变体 ---
// 📌 纯数据展示，走代码编辑器风格：monospace + 紧行高 + 紧缩进。
//    三级尺寸都比 Tree（py-1.5 / pl-6 / space-y-1 / text-sm）更紧凑。

const jsonVariants = cva('font-mono', {
  variants: {
    size: {
      // 11px / 16px 行高，缩进 8px，行内边距 0
      sm: 'text-[11px] leading-4',
      // 12px / 20px 行高，缩进 10px，行内边距 2px
      md: 'text-xs leading-5',
      // 14px / 22px 行高，缩进 12px，行内边距 2px
      lg: 'text-sm leading-[22px]',
    },
  },
  defaultVariants: {
    size: 'md',
  },
});

export type JsonSize = NonNullable<VariantProps<typeof jsonVariants>['size']>;

/** 按尺寸派生的紧凑布局参数（行内边距 / 缩进 / 箭头尺寸） */
const sizeLayout: Record<JsonSize, { rowPy: string; indent: string; arrowBox: string; arrowIcon: string }> = {
  sm: { rowPy: 'py-0', indent: 'pl-2', arrowBox: 'h-3.5 w-3.5', arrowIcon: 'h-3 w-3' },
  md: { rowPy: 'py-0.5', indent: 'pl-2.5', arrowBox: 'h-4 w-4', arrowIcon: 'h-3.5 w-3.5' },
  lg: { rowPy: 'py-0.5', indent: 'pl-3', arrowBox: 'h-4 w-4', arrowIcon: 'h-4 w-4' },
};

// --- 类型 ---

/** JSON 节点值类型 */
type JsonNodeType = 'object' | 'array' | 'string' | 'number' | 'bigint' | 'boolean' | 'null' | 'undefined' | 'symbol' | 'function';

export interface JsonProps extends React.HTMLAttributes<HTMLDivElement>, UiMessageProps {
  /** 要展示的 JSON 数据 */
  data: unknown;
  /** 尺寸 @default 'md' */
  size?: JsonSize;
  /** 默认展开的深度（0 仅展开第一层，-1 表示全展开，以此类推）@default 0 */
  defaultExpandedDepth?: number;
  /** 字符串最大显示长度，超出截断并显示省略号 @default 100 */
  maxDisplayLength?: number;
  /** 是否允许展开折叠 @default true */
  isExpandable?: boolean;
  /** 语言标识（优先级高于 LocaleProvider） */
  locale?: string;
  /** 自定义文案（覆盖内置文案） */
  messages?: UiMessages;
}

// --- 工具函数 ---

const getNodeType = (value: unknown): JsonNodeType => {
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';
  if (Array.isArray(value)) return 'array';
  const t = typeof value;
  if (t === 'object') return 'object';
  return t as JsonNodeType;
};

/** 获取对象 / 数组的子元素数量（调用处已保证是数组或对象） */
const getEntryCount = (value: unknown): number => (Array.isArray(value) ? value.length : Object.keys(value as object).length);

/** 转义字符串中的特殊字符（用于显示，避免破坏 DOM）——复用 JSON.stringify 标准转义 */
const escapeString = (str: string): string => JSON.stringify(str).slice(1, -1);

/** 截断字符串 */
const truncateString = (str: string, maxLength: number): string => {
  if (str.length <= maxLength) return str;
  return str.slice(0, maxLength) + '…';
};

// --- 语法高亮颜色类名 ---

const tokenColors = {
  key: 'text-purple-600 dark:text-purple-400',
  string: 'text-green-600 dark:text-green-400',
  number: 'text-blue-600 dark:text-blue-400',
  boolean: 'text-orange-600 dark:text-orange-400',
  null: 'text-gray-500 dark:text-gray-400',
  undefined: 'text-gray-500 dark:text-gray-400',
  punctuation: 'text-gray-500 dark:text-gray-400',
} as const;

// --- 递归节点组件 ---

interface JsonNodeRowProps {
  /** 当前节点的值 */
  value: unknown;
  /** 当前节点的键名（根节点无 key） */
  keyName?: string;
  /** 当前深度 */
  depth: number;
  /** 尺寸 */
  size: JsonSize;
  /** 默认展开深度 */
  defaultExpandedDepth: number;
  /** 字符串最大显示长度 */
  maxDisplayLength: number;
  /** 是否允许展开折叠 */
  isExpandable: boolean;
  /** 文案函数 */
  t: ReturnType<typeof useComponentMessage>['t'];
}

/**
 * 递归渲染单个 JSON 节点行
 *
 * 📌 **性能要点**：
 * 1. 每个容器 / 长字符串自管折叠状态（useState），切换时仅本节点重渲染；
 * 2. 用 `React.memo` 包裹，父节点切换折叠时，兄弟节点的 props 不变，跳过重渲染。
 */
const JsonNodeRow = React.memo<JsonNodeRowProps>(function JsonNodeRow({ value, keyName, depth, size, defaultExpandedDepth, maxDisplayLength, isExpandable, t }) {
  const layout = sizeLayout[size];
  const nodeType = getNodeType(value);
  const isContainer = nodeType === 'object' || nodeType === 'array';
  const entryCount = isContainer ? getEntryCount(value) : 0;

  // 容器折叠状态：defaultExpandedDepth < 0 表示全展开；否则深度 > defaultExpandedDepth 时折叠
  const [collapsed, setCollapsed] = useState<boolean>(() => defaultExpandedDepth >= 0 && depth > defaultExpandedDepth);
  // 长字符串展开状态
  const [stringExpanded, setStringExpanded] = useState<boolean>(false);

  const isOpen = isExpandable ? !collapsed : true;

  // 容器的开闭括号
  const openBracket = nodeType === 'array' ? '[' : '{';
  const closeBracket = nodeType === 'array' ? ']' : '}';

  const toggle = useCallback(() => {
    if (!isExpandable || !isContainer) return;
    setCollapsed((c) => !c);
  }, [isExpandable, isContainer]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (!isExpandable || !isContainer) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setCollapsed((c) => !c);
      }
    },
    [isExpandable, isContainer],
  );

  const toggleString = useCallback(() => {
    setStringExpanded((s) => !s);
  }, []);

  // 渲染 key 部分（非根节点才有 key）
  const renderKey = () => {
    if (keyName === undefined) return null;
    return (
      <>
        <span className={tokenColors.key}>"{escapeString(keyName)}"</span>
        <span className={tokenColors.punctuation}>: </span>
      </>
    );
  };

  // 渲染值部分（标量类型）
  const renderScalarValue = () => {
    if (nodeType === 'string') {
      const str = value as string;
      const shouldTruncate = str.length > maxDisplayLength && !stringExpanded;
      const displayStr = shouldTruncate ? truncateString(str, maxDisplayLength) : str;

      if (shouldTruncate) {
        return (
          <button type="button" className={cn(tokenColors.string, 'cursor-pointer p-0 text-left align-baseline')} onClick={toggleString} aria-label={t('expandStringAriaLabel')}>
            "{escapeString(displayStr)}"
          </button>
        );
      }
      if (str.length > maxDisplayLength) {
        return (
          <button type="button" className={cn(tokenColors.string, 'cursor-pointer p-0 text-left align-baseline')} onClick={toggleString} aria-label={t('collapseStringAriaLabel')}>
            "{escapeString(displayStr)}"
          </button>
        );
      }
      return <span className={tokenColors.string}>"{escapeString(displayStr)}"</span>;
    }

    // 非字符串标量：用 switch 统一分发
    switch (nodeType) {
      case 'number':
        return <span className={tokenColors.number}>{String(value)}</span>;
      case 'bigint':
        return <span className={tokenColors.number}>{String(value)}n</span>;
      case 'boolean':
        return <span className={tokenColors.boolean}>{String(value)}</span>;
      case 'null':
        return <span className={tokenColors.null}>null</span>;
      case 'undefined':
        return <span className={tokenColors.undefined}>undefined</span>;
      case 'symbol':
        return <span className={tokenColors.undefined}>Symbol()</span>;
      case 'function':
        return <span className={tokenColors.undefined}>ƒ ()</span>;
      default:
        return null;
    }
  };

  // 容器折叠时的摘要（如 {…} 或 [3 项]）
  const renderCollapsedSummary = () => {
    if (!isContainer) return null;
    if (entryCount === 0) {
      // 空容器折叠与展开显示一致：直接渲染括号
      return (
        <span className={tokenColors.punctuation}>
          {openBracket}
          {closeBracket}
        </span>
      );
    }
    return (
      <>
        <span className={tokenColors.punctuation}>{openBracket}</span>
        <span className={tokenColors.punctuation}>…</span>
        <span className={tokenColors.punctuation}>{closeBracket}</span>
        <span className="ml-1 text-muted-foreground">{t('itemCount', { count: entryCount })}</span>
      </>
    );
  };

  return (
    <div>
      <div className={cn('flex items-start', layout.rowPy)}>
        {/* 缩进占位（根节点无缩进） */}
        {depth > 0 && <div className={cn('shrink-0', layout.indent)} aria-hidden="true" />}

        {/* 展开 / 折叠箭头 */}
        {isContainer && isExpandable ? (
          <button
            type="button"
            onClick={toggle}
            onKeyDown={handleKeyDown}
            className={cn(
              'mr-0.5 inline-flex shrink-0 items-center justify-center rounded text-muted-foreground transition-transform duration-150 hover:bg-accent hover:text-accent-foreground',
              layout.arrowBox,
              isOpen && 'rotate-90',
            )}
            aria-label={isOpen ? t('collapseAriaLabel') : t('expandAriaLabel')}
            aria-expanded={isOpen}
          >
            <ChevronRight className={layout.arrowIcon} />
          </button>
        ) : isContainer ? (
          // 不可展开时留位，保持对齐
          <div className={cn('mr-0.5 shrink-0', layout.arrowBox)} aria-hidden="true" />
        ) : null}

        {/* 内容 */}
        <div className="min-w-0 break-all">
          {renderKey()}
          {isContainer ? (
            collapsed && isExpandable ? (
              renderCollapsedSummary()
            ) : entryCount === 0 ? (
              <span className={tokenColors.punctuation}>
                {openBracket}
                {closeBracket}
              </span>
            ) : (
              <span className={tokenColors.punctuation}>{openBracket}</span>
            )
          ) : (
            renderScalarValue()
          )}
        </div>
      </div>

      {/* 子节点（仅容器且有子元素时渲染） */}
      {isContainer && entryCount > 0 && (
        <div className={cn('overflow-hidden transition-all duration-200 ease-out', isOpen ? 'max-h-[5000px] opacity-100' : 'max-h-0 opacity-0')}>
          {isOpen && (
            <>
              {nodeType === 'array'
                ? (value as unknown[]).map((item, index) => (
                    <JsonNodeRow
                      key={index}
                      value={item}
                      depth={depth + 1}
                      size={size}
                      defaultExpandedDepth={defaultExpandedDepth}
                      maxDisplayLength={maxDisplayLength}
                      isExpandable={isExpandable}
                      t={t}
                    />
                  ))
                : Object.entries(value as Record<string, unknown>).map(([k, v]) => (
                    <JsonNodeRow
                      key={k}
                      value={v}
                      keyName={k}
                      depth={depth + 1}
                      size={size}
                      defaultExpandedDepth={defaultExpandedDepth}
                      maxDisplayLength={maxDisplayLength}
                      isExpandable={isExpandable}
                      t={t}
                    />
                  ))}
              {/* 闭合括号行（与开括号行对齐：始终保留箭头占位） */}
              <div className={cn('flex items-start', layout.rowPy)}>
                {depth > 0 && <div className={cn('shrink-0', layout.indent)} aria-hidden="true" />}
                {isContainer && <div className={cn('mr-0.5 shrink-0', layout.arrowBox)} aria-hidden="true" />}
                <span className={tokenColors.punctuation}>{closeBracket}</span>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
});

// --- 主组件 ---

/**
 * Json 组件实现
 *
 * @param props - JSON 数据预览属性
 * @param ref - 转发到最外层容器的 DOM 引用
 * @returns React 组件
 */
const Json = React.forwardRef<HTMLDivElement, JsonProps>(
  ({ data, size = 'md', defaultExpandedDepth = 0, maxDisplayLength = 100, isExpandable = true, locale, messages, className, ...restProps }, ref) => {
    const { t } = useComponentMessage('json', { locale, messages });

    // 当 data 引用变化时，通过变更 key 强制重建整棵树（重置所有节点的折叠状态）
    // 📌 放在 useEffect 中（提交阶段），避免 render 阶段调用 setState 导致组件树反复卸载/重建，
    //    进而使 afterEach 的 cleanup() 卡死（见 json.test.tsx 国际化测试卡死问题）。
    const prevDataRef = useRef<unknown>(data);
    const [treeKey, setTreeKey] = useState(0);
    useEffect(() => {
      if (prevDataRef.current !== data) {
        prevDataRef.current = data;
        setTreeKey((k) => k + 1);
      }
    }, [data]);

    // 缓存 defaultExpandedDepth 供子节点使用（避免每次渲染重新计算）
    const expandedDepth = useMemo(() => defaultExpandedDepth, [defaultExpandedDepth]);

    return (
      <div ref={ref} className={cn('w-full max-h-full min-h-0 overflow-auto box-border rounded-md border border-border bg-muted/30 p-2', jsonVariants({ size }), className)} {...restProps}>
        <JsonNodeRow key={treeKey} value={data} depth={0} size={size} defaultExpandedDepth={expandedDepth} maxDisplayLength={maxDisplayLength} isExpandable={isExpandable} t={t} />
      </div>
    );
  },
);

Json.displayName = 'Json';

export { Json, jsonVariants };
