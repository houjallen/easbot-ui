/**
 * Dialog 对话框组件（eas-ui-next 封装）
 *
 * @description
 * 完全复用 design-system 的 Dialog 及其子组件，无任何自定义扩展。
 * 所有样式、结构、主题变量均与 design-system 保持一致。
 * 使用方式与 design-system 完全一致，详见 design-system 文档。
 */

import { cn } from '../../utils/classnames';
import { useComponentMessage } from '../../utils/use-component-message';
import type { UiMessageProps } from '../../utils/ui-message';
import { overlayMaximizeButtonClass } from '../../design-system/components/ui/overlay-surface';
import {
  Dialog,
  DialogClose,
  DialogContent as DsDialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
} from '../../design-system/components/ui/dialog';
import { Maximize, Minimize } from 'lucide-react';
import * as React from 'react';

/**
 * 扩展型 DialogContent，支持最大化按钮（maximizable 属性）
 *
 * 默认不显示最大化按钮；开启后右上角出现最大化/还原切换 —— 规格与关闭按钮
 * （`overlayCloseButtonClass`）完全一致，仅位置错开到 `right-12`（中间留 8px 间距）。
 */
export interface EunDialogContentProps extends React.ComponentProps<typeof DsDialogContent>, UiMessageProps {
  /** 是否显示最大化按钮 */
  maximizable?: boolean;
}

export const EunDialogContent = React.forwardRef<HTMLDivElement, EunDialogContentProps>(({ maximizable = false, className, children, locale, messages, ...props }, ref) => {
  const [maximized, setMaximized] = React.useState(false);
  const { t } = useComponentMessage('dialog', { locale, messages });
  const toggleLabel = maximized ? t('restore') : t('maximize');
  return (
    <DsDialogContent
      ref={ref}
      locale={locale}
      messages={messages}
      {...props}
      className={cn(maximized ? '!max-w-none !w-full !h-full !top-0 !left-0 !translate-x-0 !translate-y-0 fixed inset-0 m-0 rounded-none' : '', className)}
    >
      {children}
      {/* 📌 最大化/还原按钮渲染在 `children` **之后** ——
          Radix `FocusScope` 在浮层打开时自动聚焦容器内**第一个**可聚焦元素；
          若本按钮排在 `children` 之前，它会抢走初始焦点 → 浮层一打开就显示焦点圈，
          看起来像「已选中」（用户反馈的焦点歧义缺陷）。
          关闭按钮由 `DsDialogContent` 渲染在更后面（同样不抢初始焦点）。 */}
      {maximizable && (
        <button
          type="button"
          aria-label={toggleLabel}
          // 📌 与关闭按钮（overlayCloseButtonClass）像素级一致：同盒子尺寸 size-6、
          //    同 ghost 外观（无边框 / 无静态背景）、同 opacity 基线 70→100；
          //    焦点指示用 outline（绘制在元素之外）而非 ring（紧贴边缘会被误读为描边）。
          // 📌 **不得**写内联 `style={{ cursor: 'pointer' }}` ——
          //    内联样式优先级最高，会**覆盖**禁用态的 `disabled:cursor-not-allowed`，
          //    禁用时仍显示可点击的箭头。指针样式由 `prefix.css` 的全局规则统一处理。
          className={overlayMaximizeButtonClass}
          onClick={() => setMaximized((m) => !m)}
        >
          {maximized ? <Minimize /> : <Maximize />}
          <span className="sr-only">{toggleLabel}</span>
        </button>
      )}
    </DsDialogContent>
  );
});
EunDialogContent.displayName = 'EunDialogContent';

// 其余组件直接导出，ds 相关统一 Ds 前缀
export { Dialog, DialogTrigger, DialogPortal, DialogOverlay, EunDialogContent as DialogContent, DialogClose, DialogHeader, DialogFooter, DialogTitle, DialogDescription };

/**
 * Dialog 相关类型定义（eas-ui-next 按规范导出，便于类型提示和复用）
 */
export type DialogProps = React.ComponentProps<typeof Dialog>;
export type DialogContentProps = EunDialogContentProps;
export type DialogTriggerProps = React.ComponentProps<typeof DialogTrigger>;
export type DialogPortalProps = React.ComponentProps<typeof DialogPortal>;
export type DialogOverlayProps = React.ComponentProps<typeof DialogOverlay>;
export type DialogCloseProps = React.ComponentProps<typeof DialogClose>;
export type DialogHeaderProps = React.ComponentProps<'div'>;
export type DialogFooterProps = React.ComponentProps<'div'>;
export type DialogTitleProps = React.ComponentProps<typeof DialogTitle>;
export type DialogDescriptionProps = React.ComponentProps<typeof DialogDescription>;

// 类型也挂载到组件对象上，方便外部通过 Dialog.xxxProps 访问
(Dialog as any).DialogProps = undefined as unknown as DialogProps;
(Dialog as any).TriggerProps = undefined as unknown as DialogTriggerProps;
(Dialog as any).PortalProps = undefined as unknown as DialogPortalProps;
(Dialog as any).OverlayProps = undefined as unknown as DialogOverlayProps;
(Dialog as any).ContentProps = undefined as unknown as DialogContentProps;
(Dialog as any).CloseProps = undefined as unknown as DialogCloseProps;
(Dialog as any).HeaderProps = undefined as unknown as DialogHeaderProps;
(Dialog as any).FooterProps = undefined as unknown as DialogFooterProps;
(Dialog as any).TitleProps = undefined as unknown as DialogTitleProps;
(Dialog as any).DescriptionProps = undefined as unknown as DialogDescriptionProps;
