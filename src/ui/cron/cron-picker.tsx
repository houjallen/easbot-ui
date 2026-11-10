/**
 * CronPicker cron 表达式选择器
 *
 * @description
 * 5 段 Unix cron（分 时 日 月 周）编辑组件，双通道编辑：
 * - 输入框手动输入（失焦时校验，合法才提交 `onChange`）；
 * - 尾部时钟图标点击弹出面板，按「预设快捷区 + 分字段 Tab」结构化编辑（实时提交）。
 *
 * 交互骨架对齐 `src/ui/date/input-date.tsx`：
 * 受控 `Popover` + `PopoverTrigger asChild` 包裹外层 div + `Input` suffix 图标，
 * 禁用态在 Popover 层守卫（避免 Radix 事件合并导致禁用组件仍可打开弹层）。
 *
 * @example
 * ```tsx
 * <CronPicker defaultValue="0 9 * * 1" onChange={(value) => console.log(value)} />
 * ```
 */

import * as React from 'react';

import { cn } from '../../utils/classnames';
import { useComponentMessage } from '../../utils/use-component-message';
import type { UiMessageProps } from '../../utils/ui-message';
import { Icon } from '../icon';
import { Input } from '../input';
import { Popover, PopoverContent, PopoverTrigger } from '../popover';
import { CronPickerPanel } from './cron-picker-panel';
import type { CronPreset } from './cron-utils';
import { DEFAULT_CRON_PRESETS, isValidCron, normalizeExpression, parseCron } from './cron-utils';

export interface CronPickerProps extends Omit<React.ComponentProps<'input'>, 'value' | 'onChange' | 'size' | 'type'>, UiMessageProps {
  /** 受控值：cron 表达式（传 `undefined` 表示清空） */
  value?: string;
  /** 非受控初始值 */
  defaultValue?: string;
  /**
   * 值变化回调（面板编辑实时触发；手输在失焦且合法时触发；清空时回传 `undefined`）。
   *
   * 📌 参数直接是**值本身**（非 event 对象）—— react-hook-form 集成时把
   *    `Controller` / `FormField` 的 `field` 整体透传即可（`field.onChange`
   *    兼容裸值与 event）；⚠️ `register()` 展开是纯 event 语义，不适用于值组件。
   */
  onChange?: (value: string | undefined) => void;
  /**
   * 外部失焦回调 —— 与内部手输校验**串联**（先内部校验，再透传）。
   *
   * 📌 react-hook-form `Controller` 的 `field.onBlur`（标记 touched / 触发 rules）
   *    在此生效：不透传的话 RHF 的失焦校验链路会被内部校验吞掉。
   */
  onBlur?: React.FocusEventHandler<HTMLInputElement>;
  /** 占位符文本（缺省取内置文案） */
  placeholder?: string;
  /** 是否禁用 */
  disabled?: boolean;
  /** 是否只读 */
  readOnly?: boolean;
  /** 外部错误状态 */
  error?: boolean;
  /** 外部错误信息（优先于内置校验错误展示） */
  errorMessage?: string;
  /** 是否必填 */
  required?: boolean;
  /** 是否显示面板预设快捷区 */
  showPresets?: boolean;
  /** 自定义预设项（覆盖内置预设） */
  presets?: CronPreset[];
  /** 弹层内容的自定义样式 */
  popoverContentStyle?: React.CSSProperties;
  /** 额外的 CSS 类名（透传至外层容器） */
  className?: string;
}

export const CronPicker = React.forwardRef<HTMLInputElement, CronPickerProps>(
  (
    {
      value,
      defaultValue = '',
      onChange,
      onBlur,
      placeholder,
      disabled = false,
      readOnly = false,
      error = false,
      errorMessage,
      required,
      showPresets = true,
      presets,
      popoverContentStyle,
      className,
      locale,
      messages,
      ...props
    },
    ref,
  ) => {
    const { t } = useComponentMessage('cron', { locale, messages });

    // 受控 / 非受控兼容：受控时以外部 `value` 为准，非受控时托管内部值
    const isControlled = value !== undefined;
    const [internalValue, setInternalValue] = React.useState(defaultValue);
    const current = isControlled ? (value ?? '') : internalValue;

    // 输入框文本：输入过程中允许任意草稿，失焦时才校验提交
    const [inputText, setInputText] = React.useState(current);
    const [open, setOpen] = React.useState(false);
    const [internalError, setInternalError] = React.useState<string | undefined>();

    React.useEffect(() => {
      setInputText(current);
    }, [current]);

    const hasError = error || !!internalError;
    const finalErrorMessage = errorMessage || internalError;

    // 统一提交入口：非受控时同步内部值，并回调外部（空串归一化为 undefined）
    const emit = (next: string) => {
      if (!isControlled) {
        setInternalValue(next);
      }
      onChange?.(next || undefined);
    };

    // 手输：失焦时校验 —— 合法提交并回填归一化文本；非法定位错误并保持草稿。
    // 📌 内部校验完成后**串联**外部 onBlur（RHF register 展开的 onBlur 在此生效），
    //    外部回调始终执行（校验失败也通知 —— RHF rules 校验不依赖内部结果）
    const handleBlur = (event: React.FocusEvent<HTMLInputElement>) => {
      const text = inputText.trim();
      if (!text) {
        setInternalError(undefined);
        emit('');
        onBlur?.(event);
        return;
      }
      if (isValidCron(text)) {
        const normalized = normalizeExpression(text);
        setInputText(normalized);
        setInternalError(undefined);
        emit(normalized);
        onBlur?.(event);
        return;
      }
      const parsed = parseCron(text);
      const detail = parsed.error && parsed.error.field >= 0 ? t('invalidField', { field: parsed.error.field + 1, segment: parsed.error.segment }) : t('invalidExpression');
      setInternalError(`${detail}，${t('expressionExample')}`);
      onBlur?.(event);
    };

    // 面板编辑：实时提交并同步输入框文本（面板保持展开，由用户主动关闭）
    const handlePanelChange = (expression: string) => {
      setInputText(expression);
      setInternalError(undefined);
      emit(expression);
    };

    return (
      <Popover
        open={!disabled && open}
        onOpenChange={(nextOpen) => {
          if (!disabled) setOpen(nextOpen);
        }}
      >
        <PopoverTrigger asChild>
          {/* 📌 禁用态必须在 Popover 层兜底：`asChild` 会把打开事件合并到外层 div，
              suffix 内部的守卫拦不住 Trigger 层面的点击（详见 date/disabled-popover.test.tsx） */}
          <div className={cn('relative', disabled && 'cursor-not-allowed', className)} aria-disabled={disabled || undefined}>
            <Input
              ref={ref}
              value={inputText}
              onChange={(e) => {
                setInputText(e.target.value);
                setInternalError(undefined);
              }}
              onBlur={handleBlur}
              // 📌 面板入口仅图标，输入框点击不得冒泡到 PopoverTrigger：
              //    Radix Trigger 通过 `onClick` 开合弹层（见 react-popover dist 的 trigger 实现），
              //    `userEvent.type()` 等价于先点击输入框 —— 若不拦截，每次聚焦输入框都会
              //    打开面板并把焦点劫走，手输通道直接失效
              onClick={(e) => e.stopPropagation()}
              placeholder={placeholder ?? t('placeholder')}
              disabled={disabled}
              readOnly={readOnly}
              error={hasError}
              required={required}
              className="pr-10"
              suffix={
                <span
                  role="button"
                  tabIndex={disabled ? -1 : 0}
                  aria-label={t('openPanel')}
                  aria-disabled={disabled || undefined}
                  className={cn(
                    'inline-flex outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring',
                    // 禁用时不拼 `hover:opacity-100` —— 否则悬停反而变亮（禁用还像可用）
                    disabled ? 'cursor-not-allowed opacity-30' : 'cursor-pointer opacity-50 hover:opacity-100',
                  )}
                  onClick={() => !disabled && setOpen(true)}
                  onKeyDown={(e) => {
                    if (disabled) return;
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setOpen(true);
                    }
                  }}
                >
                  <Icon name="clock" size={16} aria-hidden="true" />
                </span>
              }
              {...props}
            />
            {finalErrorMessage && <div className="mt-1 text-xs text-red-500">{finalErrorMessage}</div>}
          </div>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start" style={popoverContentStyle}>
          <CronPickerPanel value={current} onChange={handlePanelChange} showPresets={showPresets} presets={presets ?? DEFAULT_CRON_PRESETS} t={t} />
        </PopoverContent>
      </Popover>
    );
  },
);

CronPicker.displayName = 'CronPicker';
