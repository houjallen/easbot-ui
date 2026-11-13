'use client';

import * as TogglePrimitive from '@radix-ui/react-toggle';
import { cva } from 'class-variance-authority';
import type { VariantProps } from 'class-variance-authority';
import * as React from 'react';

import { cn } from '../../lib/utils';

const toggleVariants = cva(
  // ⚠️ hover 加 `not-disabled:` 前缀 —— `:hover` 对 `button:disabled` 依然命中。
  // 📌 **不得**写裸 `bg-transparent`（2026-11-13 修正）——
  //    Tailwind preflight 已给 `<button>` 默认 `background-color: transparent`，
  //    显式再写一次是**冗余**的；但它会被消费方的**未分层** CSS 产物跨层压制
  //    （CSS Cascade 5：unlayered 优先级高于所有具名 layer，与特异性无关），
  //    从而盖掉同层的 `data-[state=on]:bg-accent` → **选中态底色消失**
  //    （2026-11-13 实测：未分层 `.bg-transparent` + `data-[state=on]:bg-accent`
  //    组合计算值为 `rgba(0,0,0,0)`，去掉 `bg-transparent` 后为 `rgb(244,244,245)`）。
  //    详见 `spec/css-standard.md` §3.6「跨产物层叠」。
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md font-medium text-sm outline-none transition-[color,box-shadow] not-disabled:hover:bg-muted not-disabled:hover:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 data-[state=on]:bg-accent data-[state=on]:text-accent-foreground dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        // 📌 默认态背景交给 preflight（透明）—— 不写 `bg-transparent`（见上方说明）
        default: '',
        // 📌 outline 变体同样**不写** `bg-transparent`（同上）
        outline: 'border border-input shadow-xs not-disabled:hover:bg-accent not-disabled:hover:text-accent-foreground',
      },
      size: {
        default: 'h-9 min-w-9 px-2',
        sm: 'h-8 min-w-8 px-1.5',
        lg: 'h-10 min-w-10 px-2.5',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

function Toggle({ className, variant, size, ...props }: React.ComponentProps<typeof TogglePrimitive.Root> & VariantProps<typeof toggleVariants>) {
  return <TogglePrimitive.Root data-slot="toggle" className={cn(toggleVariants({ variant, size, className }))} {...props} />;
}

export { Toggle, toggleVariants };
