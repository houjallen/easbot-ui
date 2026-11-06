// eslint-disable-next-line storybook/no-renderer-packages
import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import { Tree } from '../tree';
import type { TreeNodeData } from '../tree';

// --- Sample Data ---

/**
 * 基础示例数据。
 *
 * 📌 数据卫生约定：**真叶子节点显式标 `isLeaf: true`**，目录节点才用 folder 图标 ——
 * 避免「没标 isLeaf、也没子节点」的节点在懒加载场景下被误判为待加载目录。
 */
const sampleTreeData: TreeNodeData[] = [
  {
    id: '1',
    name: 'Parent 1 - With Icon',
    iconName: 'folder',
    children: [
      { id: '1-1', name: 'Child 1.1', iconName: 'file', isLeaf: true },
      { id: '1-2', name: 'Child 1.2 (Disabled)', isLeaf: true, disabled: true },
      {
        id: '1-3',
        name: 'Child 1.3 - With Children',
        iconName: 'folder',
        children: [{ id: '1-3-1', name: 'Grandchild 1.3.1', iconName: 'file', isLeaf: true }],
      },
    ],
  },
  {
    id: '2',
    name: 'Parent 2 - No Icon (Disabled)',
    disabled: true,
    children: [{ id: '2-1', name: 'Child 2.1', isLeaf: true }],
  },
  {
    id: '3',
    name: 'Leaf 3 - No Children (isLeaf)',
    isLeaf: true,
  },
];

/**
 * 懒加载示例数据。
 *
 * 📌 目录节点**不带 `children` 也不标 `isLeaf`** —— 组件据此显示展开箭头，
 * 展开时经 `onLoadChildren` 触发加载（加载中显示旋转 loader）；
 * 叶子节点显式标 `isLeaf: true`，永不显示箭头。
 */
const lazyTreeData: TreeNodeData[] = [
  { id: 'dir-1', name: 'Directory 1 (未加载)', iconName: 'folder' },
  { id: 'dir-2', name: 'Directory 2 (未加载)', iconName: 'folder' },
  { id: 'leaf-x', name: 'Leaf (isLeaf: true，无箭头)', iconName: 'file', isLeaf: true },
];

/** 懒加载子节点模拟数据 —— 按父节点 ID 取「下一层」子节点（支持二级懒加载） */
const lazyChildrenMap: Record<string, TreeNodeData[]> = {
  'dir-1': [
    { id: 'dir-1-1', name: 'Sub Directory (未加载)', iconName: 'folder' },
    { id: 'dir-1-leaf', name: 'Leaf File', iconName: 'file', isLeaf: true },
  ],
  'dir-1-1': [{ id: 'dir-1-1-leaf', name: 'Deep Leaf', iconName: 'file', isLeaf: true }],
  'dir-2': [{ id: 'dir-2-leaf', name: 'Leaf File', iconName: 'file', isLeaf: true }],
};

/** 把加载到的子节点写回树数据（组件不写 data，写回由消费方负责） */
function attachChildren(nodes: TreeNodeData[], id: string, children: TreeNodeData[]): TreeNodeData[] {
  return nodes.map((node) => {
    if (node.id === id) return { ...node, children };
    if (node.children) return { ...node, children: attachChildren(node.children, id, children) };
    return node;
  });
}

/** story 外层容器（固定宽度便于对齐预览） */
function StoryWrapper({ children }: { children: React.ReactNode }) {
  return <div style={{ width: '300px', padding: '20px', border: '1px solid #ccc' }}>{children}</div>;
}

// --- Meta ---

const meta = {
  title: 'EASAI/Tree',
  component: Tree,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  argTypes: {
    data: {
      control: 'object',
      description: '树的数据源（递归结构）；真叶子建议显式标 isLeaf: true',
    },
    isSelectable: {
      control: 'boolean',
      description: '是否开启单选模式（默认 true）',
    },
    initialSelectedId: {
      control: 'text',
      description: '初始选中的节点 ID（单选，仅首次渲染生效）',
    },
    onSelectChange: {
      action: 'onSelectChange',
      description: '单选模式下，选中节点变化时的回调（取消选中回传 undefined）',
    },
    isMultiSelectable: {
      control: 'boolean',
      description: '是否开启多选模式（默认 false）',
    },
    initialSelectedIds: {
      control: 'object',
      description: '初始选中的节点 ID 集合（多选，仅首次渲染生效）',
    },
    onMultiSelectChange: {
      action: 'onMultiSelectChange',
      description: '多选模式下，选中节点变化时的回调',
    },
    initialExpandedIds: {
      control: 'object',
      description: '初始展开的节点 ID 集合（仅首次渲染生效）',
    },
    allowNonLeafSelection: {
      control: 'boolean',
      description: '是否允许选中非叶子节点（默认 false）',
    },
    onLoadChildren: {
      description: '懒加载回调：展开未加载目录时触发，子节点由消费方写回 data',
    },
  },
} satisfies Meta<typeof Tree>;

export default meta;
type Story = StoryObj<typeof meta>;

// --- Stories ---

export const Default: Story = {
  args: {
    data: sampleTreeData,
  },
  render: (args) => (
    <StoryWrapper>
      <Tree {...args} />
    </StoryWrapper>
  ),
};

export const InitiallyExpanded: Story = {
  args: {
    ...Default.args,
    initialExpandedIds: new Set(['1', '1-3']),
  },
  render: (args) => (
    <StoryWrapper>
      <Tree {...args} />
    </StoryWrapper>
  ),
};

export const InitiallySelected: Story = {
  args: {
    ...Default.args,
    initialSelectedId: '1-1',
    initialExpandedIds: new Set(['1']), // expand parent to see selection
  },
  render: (args) => (
    <StoryWrapper>
      <Tree {...args} />
    </StoryWrapper>
  ),
};

export const NotSelectable: Story = {
  args: {
    ...Default.args,
    isSelectable: false,
  },
  render: (args) => (
    <StoryWrapper>
      <Tree {...args} />
    </StoryWrapper>
  ),
};

export const MultiSelectable: Story = {
  args: {
    ...Default.args,
    isSelectable: false,
    isMultiSelectable: true,
    initialExpandedIds: new Set(['1', '1-3']),
    initialSelectedIds: new Set(['1-1', '1-3-1']),
  },
  render: (args) => (
    <StoryWrapper>
      <Tree {...args} />
    </StoryWrapper>
  ),
};

export const MultiSelectLeafOnly: Story = {
  name: 'Multi-select (Leaf Only)',
  args: {
    ...MultiSelectable.args,
    allowNonLeafSelection: false,
    initialSelectedIds: new Set(['1-1', '1-3-1', '2-1']),
  },
  render: (args) => (
    <StoryWrapper>
      <Tree {...args} />
    </StoryWrapper>
  ),
};

export const WithDisabledNodes: Story = {
  name: 'With Disabled Nodes',
  args: {
    ...MultiSelectable.args,
    isMultiSelectable: true,
    allowNonLeafSelection: true,
  },
  render: (args) => (
    <StoryWrapper>
      <Tree {...args} />
    </StoryWrapper>
  ),
};

export const SingleSelectLeafOnly: Story = {
  name: 'Single-select (Leaf Only)',
  args: {
    ...Default.args,
    isSelectable: true,
    allowNonLeafSelection: false,
  },
  render: (args) => (
    <StoryWrapper>
      <Tree {...args} />
    </StoryWrapper>
  ),
};

/**
 * 懒加载示例。
 *
 * 📌 展示标准接线：`onLoadChildren` 模拟 800ms 网络延迟，
 * 加载到的子节点由消费方写回 `data`（组件只负责触发与展开）；
 * 已加载节点再展开不会重复请求；加载中展开箭头显示旋转 loader。
 */
export const LazyLoading: Story = {
  name: 'Lazy Loading (onLoadChildren)',
  args: {
    data: lazyTreeData,
  },
  render: (args) => {
    function LazyTree() {
      const [data, setData] = useState<TreeNodeData[]>(lazyTreeData);
      return (
        <StoryWrapper>
          <Tree
            {...args}
            data={data}
            onLoadChildren={async (node) => {
              // 模拟网络延迟，便于观察加载中的 loader
              await new Promise((resolve) => setTimeout(resolve, 800));
              const children = lazyChildrenMap[node.id] ?? [];
              setData((prev) => attachChildren(prev, node.id, children));
              return children;
            }}
          />
        </StoryWrapper>
      );
    }
    return <LazyTree />;
  },
};
