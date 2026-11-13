# Drawer 底部抽屉

> 支持手势拖拽的移动端抽屉，默认从底部滑入，适合表单、操作面板等场景。

---

**导入**

```tsx
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@easbot/ui';
```

## 基础用法

```tsx
import { Button } from '@easbot/ui';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@easbot/ui';

export default function App() {
  return (
    <Drawer>
      <DrawerTrigger asChild>
        <Button variant="outline">打开抽屉</Button>
      </DrawerTrigger>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>抽屉标题</DrawerTitle>
          <DrawerDescription>这是一个抽屉示例</DrawerDescription>
        </DrawerHeader>
        <DrawerFooter>
          <DrawerClose asChild>
            <Button type="button">关闭</Button>
          </DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
```

从指定方向滑入（`side`）：

```tsx
<DrawerContent side="left">
  <DrawerHeader>
    <DrawerTitle>左侧抽屉</DrawerTitle>
  </DrawerHeader>
</DrawerContent>
```

支持最大化 / 还原（`maximizable`，与 Dialog / Sheet 同模式）：

```tsx
<DrawerContent side="right" maximizable>
  <DrawerHeader>
    <DrawerTitle>可最大化抽屉</DrawerTitle>
  </DrawerHeader>
</DrawerContent>
```

## 属性

`DrawerContent` 的 Props 为 `EunDrawerContentProps`（`src/ui/drawer/drawer.tsx`），继承自 `React.ComponentProps<typeof DsDrawerContent>` 与 `UiMessageProps`。

| 属性           | 类型      | 默认值  | 说明               |
| -------------- | --------- | ------- | ------------------ |
| `maximizable?` | `boolean` | `false` | 是否显示最大化按钮 |

其余子组件（`Drawer` / `DrawerTrigger` / `DrawerClose` / `DrawerOverlay` / `DrawerHeader` / `DrawerFooter` / `DrawerTitle` / `DrawerDescription`）的 props 与 `vaul` 对应部件一致，组件未新增自有属性。`DrawerContent` 另透传 `vaul` `Drawer.Content` 的全部原生属性（`open` / `onOpenChange` / `onDrag` / `snapToHeight` / `shouldScaleBackground` / `modal` / `dismissible` / `className` / `aria-*` / `data-*` 等），并继承 `UiMessageProps`（`locale` / `messages`）用于覆盖内置文案。

## 无障碍

- 底层基于 `vaul`（Radix Dialog 的衍生实现），渲染为 `<div role="dialog" aria-modal="true">`，并注入 `aria-labelledby`（指向 `DrawerTitle`）/ `aria-describedby`（指向 `DrawerDescription`）/ `data-state`（`open` / `closed`）。
- 打开时焦点自动移入内容区并锁定（focus trap），关闭后焦点归还触发元素。
- 键盘操作：`Esc` 关闭抽屉；`Tab` / `Shift+Tab` 在内容区内的可聚焦元素之间循环。
- 底部方向支持**手势下拉关闭**（`vaul` 的 `drag` 能力）；拖拽指示条是纯装饰元素。
- 右上角关闭按钮是原生 `<button>`，内含 `<span class="sr-only">` 提供读屏可读名称（内置文案「关闭」/ `Close`），图标为纯装饰。
- 焦点样式使用 `focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring/70 focus-visible:outline-offset-2`（`outline` 绘制在元素**之外**，与「选中态」描边可区分），仅键盘可见焦点才显示。

## 注意事项

- **`side` 有四个取值**：`'top'` / `'right'` / `'bottom'` / `'left'`，默认 `'bottom'`；`top` / `bottom` 为 `max-h-[80vh]` 并带 `mt-24` / `mb-24` 的安全间距，`left` / `right` 为 `w-3/4 sm:max-w-sm`。
- **props 与 `vaul` 一致**：`Drawer` / `DrawerTrigger` / `DrawerClose` / `DrawerOverlay` / `DrawerHeader` / `DrawerFooter` / `DrawerTitle` / `DrawerDescription` 均是 `vaul` 对应部件的薄封装，props 完全一致；`DrawerContent` 在 `vaul` `Drawer.Content` 之上扩展了三个自有属性 —— `side`（方向）、`maximizable`（最大化按钮）与 `UiMessageProps`（`locale` / `messages`，供关闭按钮与最大化按钮文案国际化）。
- **`maximizable` 在内容区右上角追加最大化 / 还原按钮**（位于关闭按钮左侧，`absolute top-4 right-12`（与关闭按钮基线 `overlayCloseButtonClass` 像素级一致，仅位置错开））；最大化时通过 `!inset-0 !w-full !max-w-none !h-full !max-h-full !mt-0 !mb-0 !translate-x-0 !translate-y-0 !rounded-none !border-0` 覆盖 `side` 定位，铺满全屏。
- **最大化按钮渲染在 `children` 之后**：Radix `FocusScope` 在浮层打开时自动聚焦容器内**第一个**可聚焦元素；若最大化按钮排在 `children` 之前，它会抢走初始焦点 → 浮层一打开就显示焦点圈（看起来像「已选中」）。
- **最大化状态是组件内部状态**：切换后组件的 `maximized` 类在前、消费方 `className` 在后（`cn` 末位优先），因此消费方自定义类名优先级最高。
- **最大化按钮文案复用 `dialog` 文案域**：`maximize`（zh-CN「最大化」/ en-US `Maximize`）与 `restore`（zh-CN「还原」/ en-US `Restore`），可用 `locale` / `messages` 覆盖。
- **拖拽指示条只在 `side="bottom"` 时显示**（`side === 'bottom' && 'block'`），其它方向隐藏。
- **圆角随方向变化**：`bottom` → `rounded-t-lg`，`top` → `rounded-b-lg`。
- **`DrawerContent` 内部已自带 `DrawerPortal` + `DrawerOverlay`**，无需再手动包裹 `DrawerPortal`。
- **`DrawerContent` 默认带关闭按钮**：位置 `absolute top-4 right-4` + `rounded-xs`（方角）——源码注释说明此前用的是 `top-8 right-4`（为拖拽条让位），与 Dialog 不一致，现已统一到 Dialog 基准。
- **`locale` / `messages` 只对 `DrawerContent` 生效**：关闭按钮文案通过 `DrawerContent` 透传给设计系统层。
- **与 Sheet 的区别**：`Drawer` 基于 `vaul`（有手势拖拽与 `snapToHeight` 等能力），`Sheet` 基于 Radix Dialog primitives（无手势）。
- **标题区右侧预留 `pr-10`**：标题不得被右上角关闭按钮压住（`overlayHeaderPrClass` 硬约束）。
- **`DrawerHeader` / `DrawerFooter` 的内边距为 `p-6`**：与 Dialog / AlertDialog / Sheet 一致；`DrawerFooter` 带 `mt-auto`，会贴到底部。
- **遮罩层与内容层用固定 `z-50`**：`Drawer` 未使用 `--eas-z-index-dialog` 系列主题变量。

## 导出

### 组件

| 导出名                   | 说明 |
| ------------------------ | ---- |
| `Drawer`                 |      |
| `DrawerClose`            |      |
| `DrawerCloseProps`       |      |
| `DrawerContent`          |      |
| `DrawerContentProps`     |      |
| `DrawerDescription`      |      |
| `DrawerDescriptionProps` |      |
| `DrawerFooter`           |      |
| `DrawerFooterProps`      |      |
| `DrawerHeader`           |      |
| `DrawerHeaderProps`      |      |
| `DrawerOverlay`          |      |
| `DrawerOverlayProps`     |      |
| `DrawerProps`            |      |
| `DrawerTitle`            |      |
| `DrawerTitleProps`       |      |
| `DrawerTrigger`          |      |
| `DrawerTriggerProps`     |      |
