/**
 * CronPicker 编辑面板
 *
 * @description
 * Popover 内的结构化编辑面板：顶部预设快捷区 + 分字段 Tab（分 / 时 / 日 / 月 / 周）。
 * 每个字段提供「每一个 / 每隔 N / 从 A 开始每隔 N / 区间 / 指定值」五种编辑形态；
 * 无法归类的片段（`custom` 模式）只读展示并提示在输入框中修改。
 *
 * 状态同步：外部 `value` 变化时重新解析并回填字段（解析失败时保留上一次合法状态）；
 * 面板内任何编辑都会实时生成表达式并回调 `onChange`。
 */

import * as React from 'react';

import { cn } from '../../utils/classnames';
import { Button } from '../button';
import { Input } from '../input';
import { RadioGroup, RadioGroupItem } from '../radio-group';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../tabs';
import { ToggleGroup, ToggleGroupItem } from '../toggle-group';
import type { CronFieldState, CronFieldName, CronPreset } from './cron-utils';
import { CRON_FIELD_NAMES, CRON_FIELD_RANGES, createDefaultFieldStates, generateCron, normalizeExpression, parseCron } from './cron-utils';

/** 字段文案 key（`cronMessages` 的 `field*` 系列） */
const FIELD_LABEL_KEYS: Record<CronFieldName, string> = {
  minute: 'fieldMinute',
  hour: 'fieldHour',
  dayOfMonth: 'fieldDay',
  month: 'fieldMonth',
  dayOfWeek: 'fieldWeek',
};

/** 字段单位文案 key（`cronMessages` 的 `unit*` 系列） */
const FIELD_UNIT_KEYS: Record<CronFieldName, string> = {
  minute: 'unitMinute',
  hour: 'unitHour',
  dayOfMonth: 'unitDayOfMonth',
  month: 'unitMonth',
  dayOfWeek: 'unitDayOfWeek',
};

/** 周日-周六的文案 key（0=周日，与 Unix cron 一致） */
const DOW_NAME_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;

export interface CronPickerPanelProps {
  /** 当前表达式（外部受控；解析失败时面板保留上一次合法状态） */
  value: string;
  /** 表达式变更回调（面板编辑实时触发，表达式已归一化） */
  onChange: (expression: string) => void;
  /** 是否显示预设快捷区 */
  showPresets?: boolean;
  /** 自定义预设（覆盖内置预设） */
  presets?: CronPreset[];
  /** 文案读取函数（由 CronPicker 注入，保持单一文案来源） */
  t: (key: string, params?: Record<string, unknown>) => string;
  /** 额外类名 */
  className?: string;
}

/**
 * 生成指定字段的候选值列表（specific 模式的网格数据源）
 */
function getFieldValues(name: CronFieldName): number[] {
  const { min, max } = CRON_FIELD_RANGES[name];
  const values: number[] = [];
  for (let i = min; i <= max; i++) {
    values.push(i);
  }
  return values;
}

/**
 * 编辑面板主组件（CronPicker 内部使用，不在 barrel 中导出）
 */
export function CronPickerPanel({ value, onChange, showPresets = true, presets, t, className }: CronPickerPanelProps) {
  const [fields, setFields] = React.useState<CronFieldState[]>(() => {
    const parsed = parseCron(value);
    return parsed.valid ? parsed.fields : createDefaultFieldStates();
  });
  const [activeField, setActiveField] = React.useState<CronFieldName>('minute');

  // 外部表达式变化（手输提交 / 预设点击 / 受控更新）→ 重新解析回填字段
  React.useEffect(() => {
    const parsed = parseCron(value);
    if (parsed.valid) {
      setFields(parsed.fields);
    }
  }, [value]);

  // 统一提交入口：更新字段状态并生成表达式回调
  const emit = React.useCallback(
    (next: CronFieldState[]) => {
      setFields(next);
      onChange(normalizeExpression(generateCron(next)));
    },
    [onChange],
  );

  const handlePresetSelect = (expression: string) => {
    onChange(normalizeExpression(expression));
  };

  return (
    <div className={cn('w-[400px]', className)} role="group" aria-label={t('openPanel')}>
      {/* 预设快捷区 */}
      {showPresets && presets && presets.length > 0 && (
        <div className="border-b p-3">
          <div className="text-muted-foreground mb-2 text-xs">{t('presetTitle')}</div>
          <div className="flex flex-wrap gap-1.5">
            {presets.map((preset) => (
              <Button key={preset.labelKey} type="button" variant="outline" size="sm" onClick={() => handlePresetSelect(preset.expression)}>
                {t(preset.labelKey)}
              </Button>
            ))}
          </div>
        </div>
      )}

      {/* 分字段 Tab 编辑区 */}
      <Tabs value={activeField} onValueChange={(next) => setActiveField(next as CronFieldName)}>
        <TabsList className="grid w-full grid-cols-5 rounded-none border-b bg-transparent p-0">
          {CRON_FIELD_NAMES.map((name) => (
            <TabsTrigger key={name} value={name} className="rounded-none text-xs">
              {t(FIELD_LABEL_KEYS[name])}
            </TabsTrigger>
          ))}
        </TabsList>
        {CRON_FIELD_NAMES.map((name, index) => (
          <TabsContent key={name} value={name} className="p-3">
            <CronFieldEditor
              name={name}
              // 索引访问兜底默认态（长度恒为 5，仅满足 noUncheckedIndexedAccess）
              state={fields[index] ?? { raw: '*', mode: 'every' }}
              onStateChange={(next) => emit(fields.map((field, i) => (i === index ? next : field)))}
              t={t}
            />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}

interface CronFieldEditorProps {
  /** 字段名 */
  name: CronFieldName;
  /** 当前字段状态 */
  state: CronFieldState;
  /** 字段状态变更 */
  onStateChange: (next: CronFieldState) => void;
  /** 文案读取函数 */
  t: (key: string, params?: Record<string, unknown>) => string;
}

/**
 * 单字段编辑器：模式单选 + 对应模式的输入区
 */
function CronFieldEditor({ name, state, onStateChange, t }: CronFieldEditorProps) {
  const range = CRON_FIELD_RANGES[name];
  const unit = t(FIELD_UNIT_KEYS[name]);
  const candidates = React.useMemo(() => getFieldValues(name), [name]);

  // 切换模式时给出该模式的默认值，保证生成的表达式始终合法
  const handleModeChange = (mode: string) => {
    switch (mode) {
      case 'every':
        onStateChange({ ...state, mode: 'every' });
        break;
      case 'step':
        onStateChange({ ...state, mode: 'step', step: state.step ?? 1 });
        break;
      case 'startStep':
        onStateChange({ ...state, mode: 'startStep', start: state.start ?? range.min, step: state.step ?? 1 });
        break;
      case 'range':
        onStateChange({ ...state, mode: 'range', from: state.from ?? range.min, to: state.to ?? range.max });
        break;
      case 'specific':
        onStateChange({ ...state, mode: 'specific', values: state.values?.length ? state.values : [range.min] });
        break;
      default:
        break;
    }
  };

  // 数字输入统一处理：空串与非法值不提交（受控值保持不变）
  const handleNumberChange = (key: 'step' | 'start' | 'from' | 'to', raw: string) => {
    if (raw === '') {
      return;
    }
    const num = Number(raw);
    if (Number.isNaN(num)) {
      return;
    }
    onStateChange({ ...state, [key]: num });
  };

  // 失焦时按字段语义收敛边界
  const handleNumberBlur = (key: 'step' | 'start' | 'from' | 'to') => {
    const num = state[key];
    if (num === undefined) {
      return;
    }
    let clamped = num;
    if (key === 'step') {
      clamped = Math.min(Math.max(1, num), range.max - range.min);
    } else if (key === 'to') {
      // 区间上界不得小于下界
      clamped = Math.min(Math.max(state.from ?? range.min, num), range.max);
    } else {
      clamped = Math.min(Math.max(range.min, num), range.max);
    }
    if (clamped !== num) {
      onStateChange({ ...state, [key]: clamped });
    }
  };

  const numberInput = (key: 'step' | 'start' | 'from' | 'to', ariaLabel: string) => (
    <Input type="number" value={state[key] ?? ''} onChange={(e) => handleNumberChange(key, e.target.value)} onBlur={() => handleNumberBlur(key)} aria-label={ariaLabel} className="h-7 w-16 text-xs" />
  );

  const isCustom = state.mode === 'custom';

  return (
    <div className="flex flex-col gap-3">
      {/* 模式单选：custom 不可选择（不渲染对应 radio），radio 无选中态 */}
      <RadioGroup value={isCustom ? '' : state.mode} onValueChange={handleModeChange} className="flex flex-col gap-2">
        <label className="flex items-center gap-2 text-sm">
          <RadioGroupItem value="every" aria-label={t('modeEvery')} />
          <span>{t('modeEvery')}</span>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <RadioGroupItem value="step" aria-label={t('modeStep')} />
          <span>{t('modeStep')}</span>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <RadioGroupItem value="startStep" aria-label={t('modeStartStep')} />
          <span>{t('modeStartStep')}</span>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <RadioGroupItem value="range" aria-label={t('modeRange')} />
          <span>{t('modeRange')}</span>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <RadioGroupItem value="specific" aria-label={t('modeSpecific')} />
          <span>{t('modeSpecific')}</span>
        </label>
      </RadioGroup>

      {/* custom：面板不可编辑，提示回输入框修改 */}
      {isCustom && (
        <p className="text-muted-foreground text-xs">
          {t('customFieldHint')}
          <span className="mt-1 block font-mono">{state.raw}</span>
        </p>
      )}

      {/* 每隔 N 个：`*`/`n` */}
      {state.mode === 'step' && (
        <div className="flex items-center gap-2 text-sm">
          <span>{t('stepPrefix')}</span>
          {numberInput('step', t('stepValueLabel'))}
          <span>{unit}</span>
        </div>
      )}

      {/* 从 A 开始每隔 N 个：a/n */}
      {state.mode === 'startStep' && (
        <div className="flex items-center gap-2 text-sm">
          <span>{t('startStepPrefix')}</span>
          {numberInput('start', t('startValueLabel'))}
          <span>{t('startStepMiddle')}</span>
          {numberInput('step', t('stepValueLabel'))}
          <span>{unit}</span>
        </div>
      )}

      {/* 区间：a-b */}
      {state.mode === 'range' && (
        <div className="flex items-center gap-2 text-sm">
          <span>{t('rangePrefix')}</span>
          {numberInput('from', t('fromValueLabel'))}
          <span>{t('rangeMiddle')}</span>
          {numberInput('to', t('toValueLabel'))}
          <span>{unit}</span>
        </div>
      )}

      {/* 指定值网格 */}
      {state.mode === 'specific' && (
        <ToggleGroup
          type="multiple"
          size="sm"
          value={(state.values ?? []).map(String)}
          onValueChange={(next) => {
            const values = next.map(Number).sort((a, b) => a - b);
            onStateChange({ ...state, values: values.length ? values : [range.min] });
          }}
          className={cn('w-full grid gap-1', name === 'dayOfWeek' ? 'grid-cols-7' : name === 'hour' ? 'grid-cols-12' : name === 'month' ? 'grid-cols-6' : 'grid-cols-10')}
        >
          {candidates.map((candidate) => (
            <ToggleGroupItem key={candidate} value={String(candidate)} aria-label={name === 'dayOfWeek' ? t(`weekNames.${DOW_NAME_KEYS[candidate]}`) : undefined}>
              {name === 'dayOfWeek' ? t(`weekNames.${DOW_NAME_KEYS[candidate]}`) : candidate}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )}
    </div>
  );
}
