import * as React from 'react';

import { cn } from '../../lib/utils';

function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        // 左右内边距拆开声明（pl-3 pr-3，不用 px-3）：wrapper 会按需追加 pl-10 / pr-10，
        // px-* 是 shorthand，与 longhand 共存时依赖「同一样式表内 pl 在 px 之后」的级联顺序；
        // 消费方（如 @easbot/web）是两份样式表（UI 库 styles.css 在前、业务产物在后），
        // 业务侧的 .px-3 会反过来覆盖 UI 侧的 .pl-10 → 图标与文字重叠。
        // 拆成 longhand 后由 tailwind-merge 同组去重，彻底不依赖样式表顺序。
        'flex h-9 w-full min-w-0 rounded-md border border-input bg-transparent pl-3 pr-3 py-1 text-base shadow-xs outline-none transition-[color,box-shadow] selection:bg-primary selection:text-primary-foreground file:inline-flex file:h-7 file:border-0 file:bg-transparent file:font-medium file:text-foreground file:text-sm placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50 md:text-sm dark:bg-input-background/30',
        'focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50',
        'aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40',
        className,
      )}
      {...props}
    />
  );
}

export { Input };
