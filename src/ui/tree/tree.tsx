/**
 * Tree 树形控件组件
 *
 * @description
 * 用于展示层级数据，支持单选 / 多选、展开折叠与禁用节点，并支持懒加载子节点。
 *
 * 特性：
 * 1. 单选 / 多选 - 多选支持父节点三态（`checked` / `indeterminate` / `unchecked`）与子树级联
 * 2. 展开折叠 - 状态收敛在组件内部，无受控 props，经 `useTree().actions` 操作
 * 3. 懒加载 - 展开未加载目录时经 `onLoadChildren` 拉取子节点，加载中显示旋转指示
 * 4. 状态真值源唯一 - `children` 渲染在上下文内，消费方用 `useTree()` 读写状态
 * 5. 无障碍 - 节点行声明 `role="button"` 且键盘可达；「禁用」与「不可选中」是两种独立状态
 */

'use client';

import { cn } from '../../utils/classnames';
import { useComponentMessage } from '../../utils/use-component-message';
import type { UiMessageProps, UiMessages } from '../../utils/ui-message';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { Checkbox } from '../checkbox';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '../collapsible';
import { Icon, IconButton } from '../icon';

// --- Types ---

/** Tree 节点数据 */
export interface TreeNodeData {
  /** 节点唯一标识 —— 展开 / 选中 / 查找的唯一依据，全局必须唯一 */
  id: string;
  /** 节点显示名称 */
  name: string;
  /** 节点图标名（取自 Icon 注册表，如 `folder` / `file`；未注册的名称不渲染图标） */
  iconName?: string;
  /** 子节点 */
  children?: TreeNodeData[];
  /** 是否禁用 —— 不可选中、不可展开、不可聚焦 */
  disabled?: boolean;
  /**
   * 是否为叶子节点（无子节点）。
   *
   * 懒加载场景**必须**用它区分「确实是叶子」与「尚未加载」：
   * - `isLeaf: true` → 一律不显示展开箭头；
   * - 未声明 → 已有 `children`，或提供了 `onLoadChildren` 时视为可展开目录。
   *
   * @default false
   */
  isLeaf?: boolean;
  /**
   * 状态点类名（可选）—— 渲染在节点名称右侧的小圆点（如 git 状态：
   * added=`bg-success` / modified=`bg-warning` / deleted=`bg-destructive`）。
   * 仅负责样式，语义由调用方保证；纯装饰，读屏忽略。
   */
  statusDotClassName?: string;
}

/** 递归节点组件的内部属性 */
interface TreeNodeProps {
  /** 当前渲染的节点数据 */
  node: TreeNodeData;
}

/** 懒加载回调 —— 展开未加载目录时调用以获取子节点 */
export type TreeLoadChildren = (node: TreeNodeData) => Promise<TreeNodeData[]> | TreeNodeData[];

export interface TreeProps extends React.HTMLAttributes<HTMLDivElement>, UiMessageProps {
  /** 树的数据源（递归结构） */
  data: TreeNodeData[];
  /** 是否开启单选模式 @default true */
  isSelectable?: boolean;
  /** 初始选中的节点 ID（单选，仅首次渲染生效） */
  initialSelectedId?: string;
  /** 单选选中项变化回调（取消选中时回传 `undefined`） */
  onSelectChange?: (node: TreeNodeData | undefined) => void;
  /** 是否开启多选模式 @default false */
  isMultiSelectable?: boolean;
  /** 初始选中的节点 ID 集合（多选，仅首次渲染生效） */
  initialSelectedIds?: Set<string>;
  /** 多选选中项变化回调 */
  onMultiSelectChange?: (nodes: TreeNodeData[]) => void;
  /** 初始展开的节点 ID 集合（仅首次渲染生效） */
  initialExpandedIds?: Set<string>;
  /** 是否允许选中非叶子节点 @default false */
  allowNonLeafSelection?: boolean;
  /**
   * 懒加载：展开未加载目录时调用以获取子节点。
   *
   * 组件只负责触发加载与展开，子节点由消费方写回 `data`；
   * 加载成功后该节点被记为已加载，不会重复请求。
   * 未提供时组件按纯内存展开处理（不触发任何加载）。
   */
  onLoadChildren?: TreeLoadChildren;
  /**
   * 节点拖拽起点回调（可选）。
   *
   * 提供后所有节点行声明 `draggable`，由消费方决定写入 `dataTransfer` 的载荷。
   * 不提供时 Tree 保持纯选择/展开组件，不产生任何拖拽副作用。
   */
  onNodeDragStart?: (event: React.DragEvent<HTMLDivElement>, node: TreeNodeData) => void;
  /**
   * 节点双击回调（可选）。
   *
   * 与 `onSelectChange`（单击选中）解耦：提供后节点行声明 `onDoubleClick`，
   * 适合「单击只选中、双击打开预览 / 详情」的交互。不提供时无双击副作用。
   */
  onNodeDoubleClick?: (event: React.MouseEvent<HTMLDivElement>, node: TreeNodeData) => void;
}

// --- Context ---

/** Tree 状态（只读快照） */
export interface TreeState {
  /** 单选模式当前选中的节点 ID */
  selectedId: string | undefined;
  /** 多选模式当前选中的节点 ID 集合 */
  selectedIds: Set<string>;
  /** 当前展开的节点 ID 集合 */
  expandedIds: Set<string>;
}

/** Tree 操作（唯一写入口） */
export interface TreeActions {
  /** 单选：选中指定节点（传 `undefined` 取消选中） */
  select: (id: string | undefined) => void;
  /** 多选：切换指定节点的选中状态（含子树级联） */
  toggleSelect: (id: string) => void;
  /** 展开 / 折叠指定节点（已折叠则展开） */
  toggleExpand: (id: string) => void;
  /** 展开指定节点（懒加载节点会触发子节点加载） */
  expand: (id: string) => void;
  /** 折叠指定节点 */
  collapse: (id: string) => void;
  /** 展开全部已知目录（不触发懒加载请求） */
  expandAll: () => void;
  /** 折叠全部节点 */
  collapseAll: () => void;
  /** 批量设置展开状态 */
  setExpandedIds: (ids: Set<string>) => void;
}

export interface TreeContextValue extends TreeState {
  /** 状态写入口集合 */
  actions: TreeActions;
  /** 是否开启多选模式 */
  isMultiSelectable: boolean;
  /** 是否开启单选模式 */
  isSelectable: boolean;
  /** 是否允许选中非叶子节点 */
  allowNonLeafSelection: boolean;
  /** 按 ID 查找节点 */
  getNode: (id: string) => TreeNodeData | undefined;
  /** 取节点的全部后代（深度优先） */
  getDescendants: (node: TreeNodeData) => TreeNodeData[];
  /** 懒加载回调（未提供时为 undefined —— 组件按纯内存展开处理） */
  onLoadChildren?: TreeLoadChildren;
  /** 节点拖拽起点回调（未提供时节点不可拖拽） */
  onNodeDragStart?: TreeProps['onNodeDragStart'];
  /** 节点双击回调（未提供时节点无双击副作用） */
  onNodeDoubleClick?: TreeProps['onNodeDoubleClick'];
  /** 已加载过子节点的节点 ID 集合（懒加载内部状态） */
  loadedKeys: Set<string>;
  /** 正在加载子节点的节点 ID 集合（懒加载内部状态） */
  loadingKeys: Set<string>;
  /** 语言标识（优先级高于 LocaleProvider） */
  locale?: string;
  /** 自定义文案（覆盖内置文案） */
  messages?: UiMessages;
}

const TreeContext = createContext<TreeContextValue | undefined>(undefined);

/**
 * 读取 Tree 上下文（必须在 `Tree` 内部使用）。
 *
 * 📌 **状态真值源唯一** —— 选中 / 展开状态全部收敛在 `Tree` 内部，
 * 消费方通过本 Hook 的 `actions` 改状态、通过 `state` 读状态，
 * 不需要（也不应该）再自己维护一份受控状态。
 */
export function useTree(): TreeContextValue {
  const context = useContext(TreeContext);
  if (!context) {
    throw new Error('useTree must be used within a Tree');
  }
  return context;
}

/** 检测是否处于 Tree 上下文内（不抛错） */
export function useHasTreeContext(): boolean {
  return useContext(TreeContext) !== undefined;
}

// --- Recursive TreeNode Component ---

/**
 * 树节点组件（递归）
 *
 * @description
 * 渲染单个节点行（展开箭头 + 多选框 + 节点图标 + 名称），并按需递归渲染子节点。
 */
const TreeNode: React.FC<TreeNodeProps> = ({ node }) => {
  const {
    selectedId,
    selectedIds,
    expandedIds,
    actions,
    isSelectable,
    isMultiSelectable,
    getDescendants,
    allowNonLeafSelection,
    onLoadChildren,
    onNodeDragStart,
    onNodeDoubleClick,
    loadedKeys,
    loadingKeys,
    locale,
    messages,
  } = useTree();
  const { t } = useComponentMessage('tree', { locale, messages });

  const isDisabled = !!node.disabled;
  const isSelected = isMultiSelectable ? false : selectedId === node.id;
  const isExpanded = expandedIds.has(node.id);
  const hasChildren = !!node.children && node.children.length > 0;
  const isLoadingChildren = loadingKeys.has(node.id);
  // 📌 **懒加载节点也算「可展开」** —— 未加载时 `children` 为空，但它仍是目录。
  //    判据：显式 `isLeaf` → 叶子；已有子节点 → 目录；未加载且提供 `onLoadChildren` → 待加载目录。
  const isExplicitLeaf = node.isLeaf === true;
  const isPendingLoad = !isExplicitLeaf && !hasChildren && !!onLoadChildren && !loadedKeys.has(node.id);
  const isExpandable = !isExplicitLeaf && (hasChildren || isPendingLoad);
  // ⚠️ 禁用节点**不得**判定为可选 —— 否则仍会拼 `cursor-pointer`、绑定 keydown、
  //    并让两个配合图标看起来可交互（禁用态只作用于主体 div 的历史 bug）。
  const isNodeSelectableInSingleMode = isSelectable && !isDisabled && !isMultiSelectable && (allowNonLeafSelection || !isExpandable);

  // 📌 **节点状态只有两态：可交互 / 禁用**（对齐 Element Plus / MUI / 文件树惯例）。
  //    可交互行的**整行（含 label）都可点击**，点击 = 节点的主操作：
  //    目录 → 展开 / 折叠（**与是否可选中无关** —— 只读树下目录仍承担展开收缩，
  //    与箭头行为一致）；叶子 → 单选选中或多选切换勾选；
  //    `allowNonLeafSelection` 开启时目录点击改为选中（业务显式要求选目录）。
  //    只有「既不可选中、又不可展开」的只读叶子行才整行无动作（光标 default）。
  //    `aria-disabled` 只表达真禁用 —— 目录可点展开但「不可选中」不是禁用，
  //    不得播报「不可用」或灰化（历史 bug：二者共用 aria-disabled）。
  const isRowInteractive = !isDisabled && (isExpandable || isSelectable || isMultiSelectable);
  // 只读 = 不可交互且未禁用（禁用由 aria-disabled + not-allowed 表达，不得重复标记，
  // 否则 cursor-default 会经 tailwind-merge 覆盖掉 cursor-not-allowed）
  const isRowReadonly = !isRowInteractive && !isDisabled;

  /**
   * 计算多选模式下本节点的复选框三态。
   *
   * 1. 非多选模式恒为 `unchecked`；叶子节点只看自身是否在选中集合内。
   * 2. 目录节点收集参与判定的节点集 —— `allowNonLeafSelection` 决定是否含父节点，禁用节点始终排除。
   * 3. 由「已选数 / 总数」推导三态：0 → `unchecked`，全选 → `checked`，其余 → `indeterminate`。
   */
  const getMultiSelectState = () => {
    if (!isMultiSelectable) return 'unchecked';
    if (!hasChildren) {
      return selectedIds.has(node.id) ? 'checked' : 'unchecked';
    }

    const descendants = getDescendants(node).filter((d) => !d.disabled);

    const nodesToConsider = allowNonLeafSelection ? [node, ...descendants].filter((n) => !n.disabled) : descendants.filter((d) => !d.children || d.children.length === 0);

    if (nodesToConsider.length === 0) return 'unchecked';

    const selectedCount = nodesToConsider.filter((d) => selectedIds.has(d.id)).length;

    if (selectedCount === 0) return 'unchecked';
    if (selectedCount === nodesToConsider.length) return 'checked';
    return 'indeterminate';
  };
  const multiSelectState = getMultiSelectState();

  // 📌 **行点击 = 节点的主操作**：
  //    目录 —— 开启 `allowNonLeafSelection` 的单选树点击=选中；其余（含多选、只读树）点击=展开；
  //    叶子 —— 多选点击切换勾选、单选点击选中；只读叶子无动作。
  const onNodeClick = () => {
    if (isDisabled) return;
    const isDirectorySelectable = isSelectable && !isMultiSelectable && allowNonLeafSelection;
    if (isExpandable && !isDirectorySelectable) {
      actions.toggleExpand(node.id);
      return;
    }
    if (isMultiSelectable) {
      actions.toggleSelect(node.id);
    } else if (isSelectable) {
      actions.select(node.id);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onNodeClick();
    }
  };

  // 📌 禁用态由 `IconButton` 的**原生 `disabled`** 承担（浏览器直接阻止
  //    click / 键盘激活 / 聚焦），比「回调内 return」更彻底：
  //    后者拦得住业务逻辑，却拦不住事件派发、hover、focus 与光标反馈。
  //    保留 `stopPropagation` 避免点击图标冒泡到节点行触发选中。
  const onToggleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isExpandable) {
      actions.toggleExpand(node.id);
    }
  };

  return (
    <Collapsible open={isExpanded}>
      <div
        className={cn(
          'flex items-center rounded-md py-1.5 pr-2',
          // 📌 可交互行（含 label）统一 pointer + hover 反馈 —— 光标跟随动作：
          //    目录点击展开 / 叶子选中或勾选。只读树与禁用行不给可点击反馈。
          isRowInteractive && 'cursor-pointer hover:bg-accent hover:text-accent-foreground',
          isSelected && 'bg-accent text-accent-foreground',
          // 真禁用：唯一需要 `opacity-50` + `not-allowed` 的状态
          isDisabled && 'cursor-not-allowed opacity-50',
          // 只读树（未开任何选择能力）：整行无动作，default 光标
          isRowReadonly && 'cursor-default',
        )}
        onClick={onNodeClick}
        onDoubleClick={onNodeDoubleClick ? (event) => onNodeDoubleClick(event, node) : undefined}
        onDragStart={onNodeDragStart ? (event) => onNodeDragStart(event, node) : undefined}
        draggable={!!onNodeDragStart && !isDisabled}
        onKeyDown={isRowInteractive ? handleKeyDown : undefined}
        tabIndex={isRowInteractive ? 0 : -1}
        // 始终声明 button 语义 —— 保证无障碍工具能识别该节点为可交互元素
        role="button"
        // 📌 仅真禁用才标 `aria-disabled`；只读树用 `data-unselectable` 表达，
        //    避免被读成「禁用」并触发 `not-allowed` 光标 / 宿主禁用态样式。
        aria-disabled={isDisabled || undefined}
        data-unselectable={isRowReadonly ? 'true' : undefined}
      >
        <CollapsibleTrigger asChild>
          {/* 📌 统一改用 `IconButton`：ghost 默认无边框、焦点用 `focus-visible:outline`
              （鼠标点击不出现方框）、原生 `disabled` 直接阻断点击/聚焦/光标反馈。
              此前手写 button 无 `disabled` 属性、裸 SVG 带 tabIndex 会出现浏览器默认焦点框。 */}
          <IconButton
            size={24}
            shape="square"
            disabled={isDisabled || !isExpandable}
            icon={
              isLoadingChildren ? (
                <Icon name="loader" className="h-4 w-4 animate-spin text-muted-foreground" />
              ) : (
                <Icon name="chevron-right" className={cn('h-4 w-4 text-muted-foreground transition-transform duration-200', isExpanded && 'rotate-90')} />
              )
            }
            className={cn('rounded-md hover:bg-muted-foreground/20', !isExpandable && 'invisible')}
            onClick={onToggleClick}
            aria-label={isExpanded ? t('collapseAriaLabel') : t('expandAriaLabel')}
          />
        </CollapsibleTrigger>

        {isMultiSelectable && (
          <Checkbox
            checked={multiSelectState === 'checked' ? true : multiSelectState === 'indeterminate' ? 'indeterminate' : false}
            onCheckedChange={() => actions.toggleSelect(node.id)}
            className="mr-2"
            onClick={(e) => e.stopPropagation()}
            disabled={isDisabled}
          />
        )}

        {/* 📌 节点图标恒为 `IconButton`（禁用透传原生 disabled）：点击冒泡到行，
            由行统一执行主操作（展开 / 选中 / 勾选）。图标本身纯装饰 → aria-hidden，
            避免屏幕阅读器把节点名播报两遍。 */}
        {node.iconName && (
          <IconButton size={20} shape="square" disabled={isDisabled} icon={<Icon name={node.iconName} className="h-4 w-4 text-muted-foreground" />} className="mr-2" aria-hidden="true" />
        )}
        <span className="select-none text-sm">{node.name}</span>
        {/* 状态点（可选）—— git 状态等外部语义的轻量可视化，纯装饰 */}
        {node.statusDotClassName && <span aria-hidden="true" className={cn('size-1.5 shrink-0 rounded-full', node.statusDotClassName)} />}
      </div>
      <CollapsibleContent className="pl-6">{hasChildren && node.children?.map((child) => <TreeNode key={child.id} node={child} />)}</CollapsibleContent>
    </Collapsible>
  );
};

// --- Main Tree Component ---

/**
 * Tree 树形控件组件实现
 *
 * @param props - 树形控件属性（`data` / 选择模式 / 懒加载回调等）
 * @param ref - 转发到最外层容器的 DOM 引用
 * @returns React 组件
 *
 * @example
 * ```tsx
 * <Tree data={nodes} onSelectChange={(node) => console.log(node?.id)} />
 * ```
 */
const Tree = React.forwardRef<HTMLDivElement, TreeProps>(
  (
    {
      data,
      isSelectable = true,
      initialSelectedId,
      onSelectChange,
      isMultiSelectable = false,
      initialSelectedIds,
      onMultiSelectChange,
      initialExpandedIds = new Set(),
      allowNonLeafSelection = false,
      onLoadChildren,
      onNodeDragStart,
      onNodeDoubleClick,
      className,
      locale,
      messages,
      children,
      ...props
    },
    ref,
  ) => {
    // 📌 **状态真值源唯一** —— 选中 / 展开状态全部收敛在组件内部，
    //    消费方通过 `useTree().actions` 操作、通过 `useTree()` 读状态。
    //    不提供受控 props，避免「组件内 state + 消费方 state」双份真值源互相打架。
    const [internalSelectedId, setInternalSelectedId] = useState<string | undefined>(initialSelectedId);
    const [internalSelectedIds, setInternalSelectedIds] = useState<Set<string>>(initialSelectedIds ?? new Set());
    const [internalExpandedIds, setInternalExpandedIds] = useState<Set<string>>(initialExpandedIds);
    // 懒加载加载状态：以节点 ID 为键在组件内部维护，不污染 `TreeNodeData` 数据模型。
    const [loadedKeys, setLoadedKeys] = useState<Set<string>>(new Set());
    const [loadingKeys, setLoadingKeys] = useState<Set<string>>(new Set());

    const flatDataMap = useMemo(() => {
      const map = new Map<string, TreeNodeData>();
      function traverse(nodes: TreeNodeData[]) {
        nodes.forEach((node) => {
          map.set(node.id, node);
          if (node.children) {
            traverse(node.children);
          }
        });
      }
      traverse(data);
      return map;
    }, [data]);

    const getDescendants = useCallback((node: TreeNodeData): TreeNodeData[] => {
      const descendants: TreeNodeData[] = [];
      function traverse(nodes: TreeNodeData[]) {
        nodes.forEach((n) => {
          descendants.push(n);
          if (n.children) {
            traverse(n.children);
          }
        });
      }
      if (node.children) {
        traverse(node.children);
      }
      return descendants;
    }, []);

    const getNode = useCallback((id: string) => flatDataMap.get(id), [flatDataMap]);

    // 📌 **懒加载接线** —— 仅对「未加载且尚无子节点」的目录节点触发 `onLoadChildren`：
    //    显式叶子 / 已有子节点 / 已加载 / 加载中的节点一律跳过，避免重复请求。
    //    加载成功即记为「已加载」；失败则不记录，节点保持可再次展开以重试
    //    （错误提示等处理由消费方在 `onLoadChildren` 内部完成）。
    const loadNode = useCallback(
      (node: TreeNodeData) => {
        if (!onLoadChildren) return;
        if (node.isLeaf === true) return;
        if (node.children && node.children.length > 0) return;
        if (loadedKeys.has(node.id) || loadingKeys.has(node.id)) return;

        setLoadingKeys((prev) => new Set(prev).add(node.id));
        void (async () => {
          try {
            await onLoadChildren(node);
            setLoadedKeys((prev) => new Set(prev).add(node.id));
          } catch {
            // 加载失败：不标记已加载，节点保持可展开以重试
          } finally {
            setLoadingKeys((prev) => {
              const next = new Set(prev);
              next.delete(node.id);
              return next;
            });
          }
        })();
      },
      [onLoadChildren, loadedKeys, loadingKeys],
    );

    // 📌 初始展开的懒加载节点在挂载时补一次加载（`initialExpandedIds` 仅首次渲染生效）。
    const didLoadInitial = useRef(false);
    useEffect(() => {
      if (didLoadInitial.current) return;
      didLoadInitial.current = true;
      if (!onLoadChildren) return;
      initialExpandedIds.forEach((id) => {
        const node = getNode(id);
        if (node) loadNode(node);
      });
    }, [onLoadChildren, initialExpandedIds, getNode, loadNode]);

    const actions = useMemo<TreeActions>(() => {
      const select = (id: string | undefined) => {
        setInternalSelectedId(id);
        onSelectChange?.(id === undefined ? undefined : getNode(id));
      };

      /**
       * 多选：切换指定节点所在子树的选中状态。
       *
       * 1. 计算参与判定的节点集 —— `allowNonLeafSelection` 决定是否含父节点，禁用节点始终排除。
       * 2. 由「已选数 / 总数」推导目标态 —— 0 → `unchecked`，全选 → `checked`，其余 → `indeterminate`。
       * 3. 回写选中集合 —— 目标态为 `checked` / `indeterminate` 时移除，否则加入。
       */
      const toggleSelect = (id: string) => {
        const node = getNode(id);
        if (!node || node.disabled) return;

        // 1. 计算参与判定的节点集
        const newSelectedIds = new Set(internalSelectedIds);
        const allNodesInSubtree = [node, ...getDescendants(node)].filter((n) => !n.disabled);
        const candidateNodes = allowNonLeafSelection ? allNodesInSubtree : allNodesInSubtree.filter((n) => !n.children || n.children.length === 0);
        if (candidateNodes.length === 0) return;

        // 2. 由已选数推导目标态
        const selectedCount = candidateNodes.filter((n) => newSelectedIds.has(n.id)).length;
        const state: 'checked' | 'unchecked' | 'indeterminate' = selectedCount === 0 ? 'unchecked' : selectedCount === candidateNodes.length ? 'checked' : 'indeterminate';

        // 3. 回写选中集合
        if (state === 'checked' || state === 'indeterminate') {
          // 注意：回调必须用块体 —— 箭头函数简写会返回 Set.delete 的布尔值，
          // 违反 `lint/suspicious/useIterableCallbackReturn`
          candidateNodes.forEach((n) => {
            newSelectedIds.delete(n.id);
          });
        } else {
          candidateNodes.forEach((n) => {
            newSelectedIds.add(n.id);
          });
        }

        setInternalSelectedIds(newSelectedIds);
        onMultiSelectChange?.(
          Array.from(newSelectedIds)
            .map((selectedId) => getNode(selectedId)!)
            .filter(Boolean),
        );
      };

      const expand = (id: string) => {
        setInternalExpandedIds((prev) => (prev.has(id) ? prev : new Set(prev).add(id)));
        const node = getNode(id);
        if (node) loadNode(node);
      };

      const collapse = (id: string) => {
        setInternalExpandedIds((prev) => {
          if (!prev.has(id)) return prev;
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
      };

      const toggleExpand = (id: string) => {
        if (internalExpandedIds.has(id)) {
          collapse(id);
        } else {
          expand(id);
        }
      };

      const setExpandedIds = (ids: Set<string>) => {
        setInternalExpandedIds(new Set(ids));
      };

      const expandAll = () => {
        const next = new Set<string>();
        const traverse = (nodes: TreeNodeData[]) => {
          nodes.forEach((node) => {
            if (node.children && node.children.length > 0) {
              next.add(node.id);
              traverse(node.children);
            }
          });
        };
        traverse(data);
        setInternalExpandedIds(next);
      };

      const collapseAll = () => {
        setInternalExpandedIds(new Set());
      };

      return { select, toggleSelect, toggleExpand, expand, collapse, expandAll, collapseAll, setExpandedIds };
    }, [getNode, getDescendants, internalSelectedIds, internalExpandedIds, onSelectChange, onMultiSelectChange, allowNonLeafSelection, loadNode, data]);

    const contextValue = useMemo<TreeContextValue>(
      () => ({
        selectedId: internalSelectedId,
        selectedIds: internalSelectedIds,
        expandedIds: internalExpandedIds,
        actions,
        isSelectable,
        isMultiSelectable,
        allowNonLeafSelection,
        getNode,
        getDescendants,
        onLoadChildren,
        onNodeDragStart,
        onNodeDoubleClick,
        loadedKeys,
        loadingKeys,
        locale,
        messages,
      }),
      [
        internalSelectedId,
        internalSelectedIds,
        internalExpandedIds,
        actions,
        isSelectable,
        isMultiSelectable,
        allowNonLeafSelection,
        getNode,
        getDescendants,
        onLoadChildren,
        onNodeDragStart,
        onNodeDoubleClick,
        loadedKeys,
        loadingKeys,
        locale,
        messages,
      ],
    );

    return (
      <TreeContext.Provider value={contextValue}>
        <div ref={ref} className={cn('space-y-1', className)} {...props}>
          {data.map((node) => (
            <TreeNode key={node.id} node={node} />
          ))}
          {children}
        </div>
      </TreeContext.Provider>
    );
  },
);

Tree.displayName = 'Tree';

export { Tree };
