# Tree 树形控件

> 层级数据展示与选择控件，支持单选、多选、展开 / 收起与禁用节点。

---

**导入**

```tsx
import { Tree } from '@easbot/ui';
```

## 基础用法

```tsx
import { Tree } from '@easbot/ui';
import type { TreeNodeData } from '@easbot/ui';

const data: TreeNodeData[] = [
  {
    id: '1',
    name: '父节点 1',
    iconName: 'folder',
    children: [
      { id: '1-1', name: '子节点 1.1', iconName: 'file' },
      { id: '1-2', name: '子节点 1.2', disabled: true },
    ],
  },
  { id: '2', name: '父节点 2' },
];

export default function App() {
  return (
    <div className="w-[300px]">
      <Tree data={data} />
    </div>
  );
}
```

单选（仅叶子节点可选）：

```tsx
import { useState } from 'react';
import type { TreeNodeData } from '@easbot/ui';

const [selected, setSelected] = useState<TreeNodeData | undefined>(undefined);

<Tree
  data={data}
  initialExpandedIds={new Set(['1'])}
  initialSelectedId="1-1"
  onSelectChange={(node) => setSelected(node)}
/>;
```

多选：

```tsx
<Tree
  data={data}
  isMultiSelectable
  initialExpandedIds={new Set(['1'])}
  initialSelectedIds={new Set(['1-1'])}
  onMultiSelectChange={(nodes) => console.log(nodes)}
/>
```

## 上下文接口（状态真值源唯一）

> 📌 **Tree 不提供受控 props** —— 选中 / 展开状态全部收敛在组件内部。
> 消费方通过 `useTree()` 读状态、通过 `actions` 改状态，
> 不需要（也不应该）再自己维护一份受控状态。

```tsx
import { Tree, useTree } from '@easbot/ui';

/** 必须渲染在 Tree 内部（children 会进入 ctx 作用域） */
function TreeToolbar() {
  const { selectedId, expandedIds, actions } = useTree();
  return (
    <button onClick={() => actions.expandAll()}>展开全部（当前 {expandedIds.size} 个）</button>
  );
}

<Tree data={data}>
  <TreeToolbar />
</Tree>;
```

| Hook                  | 说明                                                                         |
| --------------------- | ---------------------------------------------------------------------------- |
| `useTree()`           | 读取上下文；在 `Tree` 外调用**抛错**（`useTree must be used within a Tree`） |
| `useHasTreeContext()` | 检测是否处于上下文内，**不抛错**（用于可选包裹场景）                         |

### 状态（`useTree()` 返回值）

| 字段                    | 类型                                | 说明                           |
| ----------------------- | ----------------------------------- | ------------------------------ |
| `selectedId`            | `string \| undefined`               | 单选模式当前选中的节点 ID      |
| `selectedIds`           | `Set<string>`                       | 多选模式当前选中的节点 ID 集合 |
| `expandedIds`           | `Set<string>`                       | 当前展开的节点 ID 集合         |
| `isSelectable`          | `boolean`                           | 是否开启单选模式               |
| `isMultiSelectable`     | `boolean`                           | 是否开启多选模式               |
| `allowNonLeafSelection` | `boolean`                           | 是否允许选中非叶子节点         |
| `getNode`               | `(id) => TreeNodeData \| undefined` | 按 ID 查节点                   |
| `getDescendants`        | `(node) => TreeNodeData[]`          | 取节点全部后代                 |

### 操作（`useTree().actions`）

| 方法             | 签名                                | 说明                                 |
| ---------------- | ----------------------------------- | ------------------------------------ |
| `select`         | `(id: string \| undefined) => void` | 单选；传 `undefined` 取消选中        |
| `toggleSelect`   | `(id: string) => void`              | 多选：切换节点选中状态（含子树级联） |
| `toggleExpand`   | `(id: string) => void`              | 展开 / 折叠切换                      |
| `expand`         | `(id: string) => void`              | 展开指定节点                         |
| `collapse`       | `(id: string) => void`              | 折叠指定节点                         |
| `expandAll`      | `() => void`                        | 展开全部父节点                       |
| `collapseAll`    | `() => void`                        | 折叠全部                             |
| `setExpandedIds` | `(ids: Set<string>) => void`        | 批量设置展开状态                     |

## 懒加载

`onLoadChildren` 仅在展开「未加载且尚无子节点」的目录时触发；加载状态由组件内部
`loadedKeys`（已加载）与 `loadingKeys`（加载中）维护，消费方无需在节点数据上做标记。
子节点由消费方写回 `data`；真叶子节点应显式标 `isLeaf: true`，永不显示展开箭头。

```tsx
const [nodes, setNodes] = useState<TreeNodeData[]>([]);

<Tree
  data={nodes}
  onLoadChildren={async (node) => {
    const children = await listDir(node.id);
    // 写回 data（组件内部经 loadedKeys 防重复请求）
    setNodes((prev) => patchChildren(prev, node.id, children));
    return children;
  }}
/>;
```

| 字段                              | 类型      | 说明                                                                                                                                                           |
| --------------------------------- | --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TreeNodeData.isLeaf`             | `boolean` | 是否为叶子节点（无子节点）。懒加载场景**必须**用它区分「确实是叶子」与「尚未加载」                                                                             |
| `TreeNodeData.statusDotClassName` | `string`  | 状态点类名，渲染在节点名右侧的小圆点（如 git 状态：added=`bg-success` / modified=`bg-warning` / deleted=`bg-destructive`）。纯装饰，读屏忽略；语义由调用方保证 |

加载中展开箭头渲染旋转 loader；加载失败不标记已加载，节点可再次展开重试。

## 属性

继承自 `React.HTMLAttributes<HTMLDivElement>, UiMessageProps`。

| 属性                     | 类型                                                  | 默认值 | 说明                                             |
| ------------------------ | ----------------------------------------------------- | ------ | ------------------------------------------------ |
| `data`                   | `TreeNodeData[]`                                      | —      | —                                                |
| `isSelectable?`          | `boolean`                                             | —      | —                                                |
| `initialSelectedId?`     | `string`                                              | —      | —                                                |
| `onSelectChange?`        | `(node: TreeNodeData \| undefined) => void`           | —      | —                                                |
| `isMultiSelectable?`     | `boolean`                                             | —      | —                                                |
| `initialSelectedIds?`    | `Set<string>`                                         | —      | —                                                |
| `onMultiSelectChange?`   | `(nodes: TreeNodeData[]) => void`                     | —      | —                                                |
| `initialExpandedIds?`    | `Set<string>`                                         | —      | —                                                |
| `allowNonLeafSelection?` | `boolean`                                             | —      | —                                                |
| `onLoadChildren?`        | `(node) => Promise<TreeNodeData[]> \| TreeNodeData[]` | —      | 懒加载回调                                       |
| `onNodeDragStart?`       | `(event, node) => void`                               | —      | 节点拖拽起点（提供后节点声明 `draggable`）       |
| `onNodeDoubleClick?`     | `(event, node) => void`                               | —      | 节点双击回调（与单击选中 `onSelectChange` 解耦） |

`TreeProps` 是 `Tree` 的属性接口，继承 `React.HTMLAttributes<HTMLDivElement>` 与 `UiMessageProps`（`locale` / `messages`）。

> 📌 `TreeNodeData`（`id` / `name` / `iconName?` / `children?` / `disabled?` / `isLeaf?` / `statusDotClassName?`）是**数据类型**而非 Props —— 它描述节点结构，通过 `TreeProps.data` 传入。

## 无障碍

- 节点行渲染为 `<div role="button">`，仅在**真禁用**时写 `aria-disabled`；「既不可选中、又不可展开」的只读叶子行用 `data-unselectable="true"` 表达，避免被读屏播报成「不可用」。
- 节点行的 `tabIndex` 为 `0`（可交互：可展开 / 可选中 / 多选）或 `-1`（只读叶子 / 被禁用）。
- 展开 / 收起按钮是原生 `<button type="button">`，带 `aria-label`（走内置 `tree` 文案域，zh-CN「展开节点」/「收起节点」，en-US `Expand node` / `Collapse node」），并根据是否有子节点切换 `tabIndex`。
- 节点图标（`iconName`）恒为 `<button aria-hidden>`：点击冒泡到节点行执行主操作，不进入无障碍树（节点名就在旁边，避免播报两遍）。
- 键盘操作：可交互行（可展开 / 可选中 / 多选）`tabIndex=0`，按 `Enter` 或 `Space` 触发与点击一致的主操作；只读叶子行与禁用行 `tabIndex=-1`。展开按钮上按 `Enter` / `Space` 切换展开状态。
- 多选模式下每个节点前有一个 `Checkbox`，支持键盘操作；复选框的 `onClick` 阻止冒泡，不会连带触发节点行的选中逻辑。
- 树**不使用 `role="tree"` / `role="treeitem"`**：整体是普通 `<div>` + 逐个 `role="button"` 的节点行，读屏会把它读成一系列按钮而非树结构。

## 注意事项

- **`src/ui` 层是独立实现**：`Tree` 不是设计系统层的 re-export，本库自有实现（依赖 `Checkbox` / `Collapsible` / `Icon`）。
- **默认仅叶子节点可选**：`isSelectable` 默认为 `true`，但 `allowNonLeafSelection` 默认为 `false` —— 单选模式下有子节点的父节点**不可选中**；需要选中父节点请显式传 `allowNonLeafSelection`。
- **`isMultiSelectable` 与 `isSelectable` 是两套模式**：`isMultiSelectable` 为真时**单选逻辑完全失效**（`isSelected` 恒为 `false`），改由复选框驱动；此时 `isSelectable` 不再影响多选行为。
- **多选的级联范围受 `allowNonLeafSelection` 影响**：为 `false` 时只作用于叶子节点；为 `true` 时父节点与全部后代一起参与计算（禁用节点始终被排除）。
- **父节点的复选框有三态**：`unchecked` / `checked` / `indeterminate`（部分后代被选中时）。
- **多选时点击父节点复选框会切换整棵子树**：若当前是 `checked` 或 `indeterminate`，则**取消**该子树内所有相关节点的选中；否则**全选**。
- **`onMultiSelectChange` 回传的是节点数组**：按 `selectedIds` 的顺序映射回 `TreeNodeData` 并过滤掉失效项。
- **状态真值源唯一（无受控 props）**：选中 / 展开状态全部收敛在 `Tree` 内部；`initialSelectedId` / `initialSelectedIds` / `initialExpandedIds` 仅在**首次渲染**生效。消费方通过 `useTree()` 读状态、通过 `actions` 改状态 —— **不要**再自己维护一份受控状态（双份真值源必然打架）。
- **`useTree()` 必须在 `Tree` 内部使用**：`Tree` 的 `children` 会渲染在 ctx Provider 内部，因此可以把工具栏等消费方组件作为 `children` 传入；`useTree()` 在 `Tree` 外调用会抛 `useTree must be used within a Tree`；`useHasTreeContext()` 是唯一不抛错的。
- **懒加载节点也算「可展开」**：未加载时 `children` 为空，但仍是目录 —— 提供了 `onLoadChildren` 且节点未显式标 `isLeaf: true` 时显示展开箭头；`isLeaf: true` 一律视为叶子（无箭头）。
- **懒加载不会重复请求**：加载成功后节点记入内部 `loadedKeys`，再展开不再调用 `onLoadChildren`；消费方拿到子节点后写回 `data` 即可，无需自行标记加载状态。
- **`onNodeDragStart` 是拖拽源的唯一开关**：提供后所有非禁用节点行声明 `draggable`，回调回传当前节点；载荷（`dataTransfer.setData`）由消费方决定，Tree 不预设 MIME 或业务语义。
- **`onNodeDoubleClick` 与 `onSelectChange` 解耦**：单击选中由 `onSelectChange` 管；双击是独立事件，适合「单击只选中、双击打开预览」，两者互不触发。
- **`data` 变化会重建节点索引表**：`flatDataMap` 由 `useMemo` 依赖 `data` 重算，用于 id → 节点的查找。
- **`id` 必须唯一**：`id` 是展开、选中与查找的唯一依据，重复会导致状态错乱。
- **`iconName` 取自全局图标注册表**：需使用 `Icon` 组件已注册的图标名（如 `folder` / `file`）；未注册的名称不会渲染图标（不报错）。
- **`disabled` 节点不可交互**：点击节点、点击图标、拖拽与多选都会被忽略，并显示 `opacity-50` + `cursor-not-allowed`；禁用节点不再带 `cursor-pointer` 与 `hover:bg-accent` 高亮。
- **前置图标**：展开箭头始终是 `IconButton`（叶子节点 `invisible` 隐藏，`disabled` 只与「真禁用 / 不可展开」挂钩，与选中能力无关）；节点图标恒为 `IconButton`（禁用透传原生 `disabled`），点击**冒泡到行**由行统一执行主操作，图标本身纯装饰 → `aria-hidden`。与 `IconButton` 契约一致：ghost 无边框、焦点 `focus-visible:outline`（鼠标点击不出现方框）、禁用态 `cursor-not-allowed`，且 `disabled:hover:bg-transparent` 保证悬停不浮背景。
- **行点击 = 节点的主操作（含 label）**：label 不单独绑定事件，可交互行的**整行**可点击 —— 目录点击展开 / 折叠（**与是否可选中无关**：只读树下目录仍承担展开收缩，与箭头行为一致）；叶子点击在单选下选中、多选下切换勾选；开启 `allowNonLeafSelection` 的单选树目录点击改为选中。只有「既不可选中、又不可展开」的只读叶子行无动作（`data-unselectable` + default 光标）。对齐 Element Plus（目录点击展开）/ MUI（叶子点击选中）/ Windows 复选树（叶子点击勾选）的「光标跟随动作」约定。
- **「不可选中」不等于「禁用」**：节点行只在**真禁用**时写 `aria-disabled`；「既不可选中、又不可展开」的只读叶子行用 `data-unselectable="true"` 表达（光标 `default`、文字色正常、无 hover）。此前两者共用 `aria-disabled`，导致「有子节点的父节点」被读成禁用 —— 光标变 `not-allowed`，宿主按 `aria-disabled` 上禁用样式时整行 label 会灰成禁用色（见 `spec/css-standard.md` §4.9.4）。
- **可交互行才有 hover 高亮**：`hover:bg-accent` 与 `cursor-pointer` 仅在行「确有动作」（可展开 / 可选中 / 多选）时拼接 —— 目录点击展开也算动作；完全无动作的只读叶子行与禁用行不给悬停反馈，避免误导。
- **展开 / 收起用 `Collapsible` 实现**：因此收起时子树内容会从 DOM 中卸载。
- **子节点缩进固定为 `pl-6`**（24px），不随层级变化计算。
- **节点行无内边距偏移**：`flex items-center rounded-md py-1.5 pr-2`，左侧不留白，靠图标位置对齐。
- **内置文案只有两条被使用**：`expandAriaLabel` / `collapseAriaLabel`（zh-CN「展开节点」/「收起节点」，en-US `Expand node` / `Collapse node`），来自内置 `tree` 文案域；`tree` 文案域中的 `expand` / `collapse` / `expandAll` / `collapseAll` / `noData` / `selectNode` 在本组件中**未被使用**（可能预留给其它组件或后续功能）。
- **不消费任何主题 CSS 变量。**

## 导出

### 组件

| 导出名         | 说明 |
| -------------- | ---- |
| `Tree`         |      |
| `TreeNodeData` |      |
| `TreeProps`    |      |

### 上下文 Hook

| 导出名              | 说明                                     |
| ------------------- | ---------------------------------------- |
| `useTree`           | 读取 Tree 上下文（必须在 `Tree` 内使用） |
| `useHasTreeContext` | 检测是否处于 Tree 上下文内（不抛错）     |

### 类型

| 导出名             | 说明                         |
| ------------------ | ---------------------------- |
| `TreeContextValue` | Tree 上下文值（状态 + 操作） |
| `TreeState`        | Tree 状态快照（只读）        |
| `TreeActions`      | Tree 操作集合（唯一写入口）  |
| `TreeLoadChildren` | 懒加载回调签名               |
