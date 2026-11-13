import { Sheet as DSSheet, SheetClose, SheetContent as DsSheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from '../../design-system/components/ui/sheet';
import { overlayMaximizeButtonClass } from '../../design-system/components/ui/overlay-surface';
import type { UiMessageProps } from '../../utils/ui-message';
import { cn } from '../../utils/classnames';
import { useComponentMessage } from '../../utils/use-component-message';
import { Maximize, Minimize } from 'lucide-react';
import * as React from 'react';

/**
 * 扩展型 SheetContent，支持最大化按钮（`maximizable` 属性，与 Dialog 同模式）。
 *
 * 默认不显示最大化按钮；开启后右上角出现最大化/还原切换 —— 规格与关闭按钮
 * （`overlayCloseButtonClass`）完全一致，仅位置错开到 `right-12`（中间留 8px 间距），
 * 最大化时覆盖 side 定位铺满全屏。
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
      {children}
      {/* 📌 最大化/还原按钮渲染在 `children` **之后** ——
          Radix `FocusScope` 在浮层打开时自动聚焦容器内**第一个**可聚焦元素；
          若本按钮排在 `children` 之前，它会抢走初始焦点 → 浮层一打开就显示焦点圈，
          看起来像「已选中」（用户反馈的焦点歧义缺陷）。
          关闭按钮由 `DsSheetContent` 渲染在更后面（同样不抢初始焦点）。 */}
      {maximizable && (
        <button
          type="button"
          aria-label={toggleLabel}
          aria-pressed={maximized}
          // 📌 与关闭按钮（overlayCloseButtonClass）像素级一致：同盒子尺寸 size-6、
          //    同 ghost 外观（无边框 / 无静态背景）、同 opacity 基线 70→100；
          //    焦点指示用 outline（绘制在元素之外）而非 ring（紧贴边缘会被误读为描边）。
          className={overlayMaximizeButtonClass}
          onClick={() => setMaximized((m) => !m)}
        >
          {maximized ? <Minimize /> : <Maximize />}
          <span className="sr-only">{toggleLabel}</span>
        </button>
      )}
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
