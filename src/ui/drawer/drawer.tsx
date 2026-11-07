'use client';

import {
  Drawer as DsDrawer,
  DrawerClose as DsDrawerClose,
  DrawerContent as DsDrawerContent,
  DrawerDescription as DsDrawerDescription,
  DrawerFooter as DsDrawerFooter,
  DrawerHeader as DsDrawerHeader,
  DrawerOverlay as DsDrawerOverlay,
  DrawerTitle as DsDrawerTitle,
  DrawerTrigger as DsDrawerTrigger,
} from '../../design-system/components/ui/drawer';
import type { UiMessageProps } from '../../utils/ui-message';
import { cn } from '../../utils/classnames';
import { useComponentMessage } from '../../utils/use-component-message';
import { Maximize, Minimize } from 'lucide-react';
import React from 'react';

/**
 * 扩展型 DrawerContent，支持最大化按钮（`maximizable` 属性，与 Dialog / Sheet 同模式）。
 *
 * 默认不显示最大化按钮；开启后右上角（`top-4 right-10`，与关闭按钮错位）出现
 * 最大化/还原切换，最大化时覆盖 side 定位铺满全屏。
 */
export interface EunDrawerContentProps extends React.ComponentProps<typeof DsDrawerContent>, UiMessageProps {
  /** 是否显示最大化按钮 */
  maximizable?: boolean;
}

const DrawerContent = React.forwardRef<HTMLDivElement, EunDrawerContentProps>(({ maximizable = false, className, children, locale, messages, ...props }, ref) => {
  const [maximized, setMaximized] = React.useState(false);
  // 📌 复用 dialog 的文案表 —— maximize / restore 是同一组动作语义
  const { t } = useComponentMessage('dialog', { locale, messages });
  const toggleLabel = maximized ? t('restore') : t('maximize');
  return (
    <DsDrawerContent
      ref={ref}
      locale={locale}
      messages={messages}
      {...props}
      className={cn(
        maximized
          ? // 📌 覆盖 side 定位（mt-24 / mb-24 / max-h-[80vh] / w-3/4 等）铺满全屏
            '!inset-0 !w-full !max-w-none !h-full !max-h-full !mt-0 !mb-0 !translate-x-0 !translate-y-0 !rounded-none !border-0'
          : '',
        className,
      )}
    >
      {/* 右上角最大化/还原按钮，仅在 maximizable 时显示（与关闭按钮 right-4 错位到 right-10） */}
      {maximizable && (
        <button
          type="button"
          aria-label={toggleLabel}
          aria-pressed={maximized}
          // 焦点态约定与 Dialog / Sheet 最大化按钮一致（focus-visible + outline 绘制在元素之外）
          className="absolute top-4 right-10 inline-flex size-6 items-center justify-center rounded-xs opacity-70 transition-opacity hover:bg-accent hover:opacity-100 focus:outline-hidden focus-visible:outline-2 focus-visible:outline-ring/70 focus-visible:outline-offset-2 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0"
          onClick={() => setMaximized((m) => !m)}
        >
          {maximized ? <Minimize /> : <Maximize />}
          <span className="sr-only">{toggleLabel}</span>
        </button>
      )}
      {children}
    </DsDrawerContent>
  );
});
DrawerContent.displayName = 'EunDrawerContent';

export const Drawer = DsDrawer;
export const DrawerTrigger = DsDrawerTrigger;
export const DrawerClose = DsDrawerClose;
export const DrawerOverlay = DsDrawerOverlay;
export { DrawerContent };
export const DrawerHeader = DsDrawerHeader;
export const DrawerFooter = DsDrawerFooter;
export const DrawerTitle = DsDrawerTitle;
export const DrawerDescription = DsDrawerDescription;

// 类型导出，带中文注释
export type DrawerProps = React.ComponentProps<typeof Drawer>; // 抽屉根组件属性
export type DrawerTriggerProps = React.ComponentProps<typeof DrawerTrigger>; // 触发器属性
export type DrawerCloseProps = React.ComponentProps<typeof DrawerClose>; // 关闭按钮属性
export type DrawerOverlayProps = React.ComponentProps<typeof DrawerOverlay>; // 遮罩属性
export type DrawerContentProps = EunDrawerContentProps; // 内容属性（含 maximizable）
export type DrawerHeaderProps = React.ComponentProps<typeof DrawerHeader>; // 头部属性
export type DrawerFooterProps = React.ComponentProps<typeof DrawerFooter>; // 底部属性
export type DrawerTitleProps = React.ComponentProps<typeof DrawerTitle>; // 标题属性
export type DrawerDescriptionProps = React.ComponentProps<typeof DrawerDescription>; // 描述属性
