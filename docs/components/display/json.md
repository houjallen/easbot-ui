# Json JSON 数据预览

> 以紧凑的树形结构展示 JSON 数据，支持语法高亮、展开折叠与字符串截断。走代码编辑器风格的紧凑排版，三级尺寸均比 Tree 组件更紧凑，适合数据密集场景。

---

**导入**

```tsx
import { Json, jsonVariants } from '@easbot/ui';
import type { JsonProps, JsonSize } from '@easbot/ui';
```

## 基础用法

```tsx
import { Json } from '@easbot/ui';

const data = {
  name: 'easbot-ui',
  version: '0.3.31',
  private: false,
  keywords: ['react', 'components', 'tailwind'],
};

export default function App() {
  return <Json data={data} />;
}
```

## 尺寸

三级尺寸 `sm` / `md`（默认）/ `lg`，均采用等宽字体与紧凑行高：

```tsx
<Json data={data} size="sm" />
<Json data={data} size="md" />
<Json data={data} size="lg" />
```

| size | 字号 | 行高 | 缩进 | 行内边距 |
| ---- | ---- | ---- | ---- | -------- |
| `sm` | 11px | 16px | 8px  | 0        |
| `md` | 12px | 20px | 10px | 2px      |
| `lg` | 14px | 22px | 12px | 2px      |

## 默认折叠深度

通过 `defaultExpandedDepth` 控制初始展开的层级，超过该深度的对象/数组默认折叠：

```tsx
{
  /* 仅展开根节点的第一层 */
}
<Json data={data} defaultExpandedDepth={0} />;

{
  /* 展开到第二层 */
}
<Json data={data} defaultExpandedDepth={1} />;
```

## 字符串截断

超长字符串超过 `maxDisplayLength`（默认 100）时自动截断，点击可展开完整内容：

```tsx
<Json data={data} maxDisplayLength={50} />
```

## 禁止展开折叠

设置 `isExpandable={false}` 可移除展开按钮，数据始终完全展开：

```tsx
<Json data={data} isExpandable={false} />
```

## 语法高亮

组件内置按 JSON 类型分色的语法高亮：

| 类型    | 颜色                      |
| ------- | ------------------------- |
| key     | 紫色（`text-purple-600`） |
| string  | 绿色（`text-green-600`）  |
| number  | 蓝色（`text-blue-600`）   |
| boolean | 橙色（`text-orange-600`） |
| null    | 灰色（`text-gray-500`）   |

## 与 Tree 组件的差异

| 维度 | Tree               | Json                    |
| ---- | ------------------ | ----------------------- |
| 定位 | 通用树形控件       | 纯数据展示              |
| 行高 | `py-1.5`（6px）    | 0 ~ 2px（更紧凑）       |
| 缩进 | `pl-6`（24px）     | 8 ~ 12px（更紧凑）      |
| 选中 | 支持单选 / 多选    | 不支持                  |
| 拖拽 | 支持               | 不支持                  |
| 图标 | 支持自定义节点图标 | 仅展开箭头              |
| 字体 | 常规字体           | 等宽字体（`font-mono`） |

## 属性

继承自 `React.HTMLAttributes<HTMLDivElement>, UiMessageProps`。

| 属性                    | 类型         | 默认值     | 说明                                  |
| ----------------------- | ------------ | ---------- | ------------------------------------- |
| `data`                  | `unknown`    | —          | 要展示的 JSON 数据（必填）            |
| `size?`                 | `JsonSize`   | `'md'`     | 尺寸：`sm` / `md` / `lg`              |
| `defaultExpandedDepth?` | `number`     | `Infinity` | 默认展开的深度，超过则折叠            |
| `maxDisplayLength?`     | `number`     | `100`      | 字符串最大显示长度，超出截断          |
| `isExpandable?`         | `boolean`    | `true`     | 是否允许展开折叠                      |
| `locale?`               | `string`     | —          | 语言标识（优先级高于 LocaleProvider） |
| `messages?`             | `UiMessages` | —          | 自定义文案（覆盖内置文案）            |

`JsonProps` 是 `Json` 的属性接口，继承 `React.HTMLAttributes<HTMLDivElement>` 与 `UiMessageProps`（`locale` / `messages`，用于覆盖展开按钮文案）。

本表只列组件自有属性；此外还透传 `<div>` 的全部原生属性（`id` / `style` / `aria-*` / `data-*` / `on*` 事件等）。
