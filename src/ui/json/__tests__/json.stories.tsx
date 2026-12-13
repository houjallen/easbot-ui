// eslint-disable-next-line storybook/no-renderer-packages
import type { Meta, StoryObj } from '@storybook/react';
import { Json } from '../json';

const meta: Meta<typeof Json> = {
  title: 'EASAI/Json',
  component: Json,
  tags: ['autodocs'],
};

export default meta;

type Story = StoryObj<typeof Json>;

const sampleData = {
  name: 'easbot-ui',
  version: '0.3.31',
  private: false,
  description: 'EASBot UI 组件库',
  keywords: ['react', 'components', 'tailwind', 'radix'],
  author: {
    name: 'EASBot Team',
    email: 'team@easbot.dev',
  },
  dependencies: {
    react: '^18.0.0',
    'react-dom': '^18.0.0',
  },
  config: {
    enabled: true,
    retries: 3,
    timeout: null,
    features: ['dark-mode', 'i18n', 'a11y'],
  },
};

/**
 * 默认用法 - 展示嵌套对象
 */
export const Default: Story = {
  args: {
    data: sampleData,
  },
};

/**
 * 三种尺寸对比
 */
export const Sizes: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <h4 style={{ margin: '0 0 8px' }}>sm</h4>
        <Json data={sampleData} size="sm" />
      </div>
      <div>
        <h4 style={{ margin: '0 0 8px' }}>md（默认）</h4>
        <Json data={sampleData} size="md" />
      </div>
      <div>
        <h4 style={{ margin: '0 0 8px' }}>lg</h4>
        <Json data={sampleData} size="lg" />
      </div>
    </div>
  ),
};

/**
 * 数组数据
 */
export const ArrayData: Story = {
  args: {
    data: [
      { id: 1, name: 'Alice', active: true },
      { id: 2, name: 'Bob', active: false },
      { id: 3, name: 'Charlie', active: true },
    ],
  },
};

/**
 * 标量值
 */
export const ScalarValues: Story = {
  render: () => (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 16 }}>
      <Json data="Hello, JSON!" />
      <Json data={42} />
      <Json data={true} />
      <Json data={null} />
    </div>
  ),
};

/**
 * 默认折叠深度（defaultExpandedDepth）
 */
export const DefaultExpandedDepth: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <h4 style={{ margin: '0 0 8px' }}>defaultExpandedDepth=0（仅展开根）</h4>
        <Json data={sampleData} defaultExpandedDepth={0} />
      </div>
      <div>
        <h4 style={{ margin: '0 0 8px' }}>defaultExpandedDepth=1</h4>
        <Json data={sampleData} defaultExpandedDepth={1} />
      </div>
    </div>
  ),
};

/**
 * 超长字符串截断
 */
export const LongString: Story = {
  args: {
    data: {
      short: '短文本',
      long: '这是一段非常长的字符串，用于演示组件的字符串截断功能。当字符串长度超过 maxDisplayLength 时，会自动截断并显示省略号，点击后可展开查看完整内容。'.repeat(3),
    },
    maxDisplayLength: 50,
  },
};

/**
 * 禁止展开折叠（isExpandable=false）
 */
export const NotExpandable: Story = {
  args: {
    data: sampleData,
    isExpandable: false,
  },
};

/**
 * 容器控制：固定宽高容器内展示滚动条
 *
 * Json 默认 `w-full max-h-full` 撑满父容器并自带滚动条。
 * 消费方可通过外层容器控制宽高，或通过 className 覆盖组件样式。
 */
export const ContainerControl: Story = {
  render: () => (
    <div style={{ display: 'flex', gap: 24, padding: 16 }}>
      {/* 固定尺寸容器：外部裁剪超出，标题固定高度，Json 占据剩余空间并自滚动 */}
      <div style={{ width: 320, height: 240, border: '1px solid #ccc', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        <h4 style={{ margin: '0 0 8px', fontSize: 12 }}>固定 320×240 容器（出现滚动条）</h4>
        <Json data={sampleData} defaultExpandedDepth={-1} className="flex-1 min-h-0" />
      </div>

      {/* 通过 className 覆盖：去掉边框与内边距，同理自滚动 */}
      <div style={{ width: 320, height: 240, border: '1px solid #ccc', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        <h4 style={{ margin: '0 0 8px', fontSize: 12 }}>className 覆盖样式</h4>
        <Json data={sampleData} defaultExpandedDepth={-1} className="flex-1 min-h-0 rounded-none border-none bg-transparent p-0" />
      </div>
    </div>
  ),
};

/**
 * 空值
 */
export const Empty: Story = {
  render: () => (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 16 }}>
      <Json data={{}} />
      <Json data={[]} />
    </div>
  ),
};
