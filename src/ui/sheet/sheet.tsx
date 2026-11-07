import { Sheet as DSSheet, SheetClose, SheetContent as DsSheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from '../../design-system/components/ui/sheet';
import type { UiMessageProps } from '../../utils/ui-message';
import { cn } from '../../utils/classnames';
import { useComponentMessage } from '../../utils/use-component-message';
import { Maximize, Minimize } from 'lucide-react';
import * as React from 'react';

/**
 * 扩展型 SheetContent，支持最大化按钮（`maximizable` 属性，与 Dialog 同模式）。
 *
 * 默认不显示最大化按钮；开启后右上角（`top-4 right-10`，与关闭按钮错位）出现
 * 最大化/还原切换，最大化时覆盖 side 定位铺满全屏。
 */
export interface EunSheetContentProps extends React.ComponentProps<typeof DsSheetContent>, UiMessageProps {
  /** 是否显示最大化按钮 */
  maximizable?: boolean;
}

const SheetContent = React.forwardRef<HTMLDivElement, EunSheetContentProps>(({ maximizable = false, className, children, locale, messages, ...props }, ref) => {
  const [maximized, setMaximized] = React.useState(false);
  // 📌 复用 dialog 的文案表 —— maximize / restore 是同一组动作语义
  const { t } = useComponentMessage('dialog', { locale, messages });
  const toggleLabel = maximized ? t('restore') : t('maximize');
  return (
    <DsSheetContent
      ref={ref}
      locale={locale}
      messages={messages}
      {...props}
      className={cn(
        maximized
          ? // 📌 覆盖 side 定位（inset-y-0 right-0 / w-3/4 / sm:max-w-sm / min-h-[100vh]）铺满全屏
            '!inset-0 !w-full !max-w-none !h-full !min-h-0 !translate-x-0 !translate-y-0 !rounded-none !border-0'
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
          // 焦点态约定与 Dialog 最大化按钮一致（focus-visible + outline 绘制在元素之外）
          className="absolute top-4 right-10 inline-flex size-6 items-center justify-center rounded-xs opacity-70 transition-opacity hover:bg-accent hover:opacity-100 focus:outline-hidden focus-visible:outline-2 focus-visible:outline-ring/70 focus-visible:outline-offset-2 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0"
          onClick={() => setMaximized((m) => !m)}
        >
          {maximized ? <Minimize /> : <Maximize />}
          <span className="sr-only">{toggleLabel}</span>
        </button>
      )}
      {children}
    </DsSheetContent>
  );
});
SheetContent.displayName = 'EunSheetContent';

export { DSSheet as Sheet, SheetTrigger, SheetClose, SheetContent, SheetHeader, SheetFooter, SheetTitle, SheetDescription };

export type SheetProps = React.ComponentProps<typeof DSSheet>;
export type SheetContentProps = EunSheetContentProps;
export type SheetHeaderProps = React.ComponentProps<typeof SheetHeader>;
export type SheetFooterProps = React.ComponentProps<typeof SheetFooter>;
export type SheetTitleProps = React.ComponentProps<typeof SheetTitle>;
export type SheetDescriptionProps = React.ComponentProps<typeof SheetDescription>;
