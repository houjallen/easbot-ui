/**
 * cron 表达式工具函数（5 段 Unix cron，零外部依赖）
 *
 * @description
 * CronPicker 组件的纯逻辑层：解析 / 校验 / 生成 / 内置预设。
 * 表达式格式：`分 时 日 月 周`（minute hour day-of-month month day-of-week），
 * 每段支持 `*`、`,`、`-`、`/` 四种语法（`?` 为 Quartz 专属，本库不支持）。
 *
 * 字段归类模式（`CronFieldMode`）：
 * - `every`：`*`
 * - `step`：`*`/`n`（每隔 n 个单位执行）
 * - `startStep`：`a`/`n`（从 a 开始每隔 n 执行）
 * - `range`：`a-b`（区间）
 * - `specific`：逗号枚举（含单值）
 * - `custom`：无法被面板编辑形态归类的片段（如 `1-5,10` 混合段），面板只读展示
 *
 * @example
 * ```ts
 * parseCron('0 9 * * 1'); // → { valid: true, fields: [...] }
 * isValidCron('0 9 * * 1'); // → true
 * ```
 */

/** 字段取值范围（面板网格与校验共用） */
export const CRON_FIELD_RANGES = {
  minute: { min: 0, max: 59 },
  hour: { min: 0, max: 23 },
  dayOfMonth: { min: 1, max: 31 },
  month: { min: 1, max: 12 },
  dayOfWeek: { min: 0, max: 6 },
} as const;

/** cron 字段名（按表达式顺序：分 时 日 月 周） */
export type CronFieldName = keyof typeof CRON_FIELD_RANGES;

/** 字段名顺序表，与表达式 5 段一一对应 */
export const CRON_FIELD_NAMES = ['minute', 'hour', 'dayOfMonth', 'month', 'dayOfWeek'] as const satisfies readonly CronFieldName[];

/** 字段编辑模式 */
export type CronFieldMode = 'every' | 'step' | 'startStep' | 'range' | 'specific' | 'custom';

/** 单个字段的可编辑状态（面板与解析结果共用） */
export interface CronFieldState {
  /** 原始片段（归一化空白后） */
  raw: string;
  /** 归类模式；`custom` 表示面板不可编辑，仅手输可改 */
  mode: CronFieldMode;
  /** 步进值：`*`/`n` 或 `a`/`n` 中的 n */
  step?: number;
  /** 起始值：`a/n` 中的 a */
  start?: number;
  /** 区间下界：`a-b` 中的 a */
  from?: number;
  /** 区间上界：`a-b` 中的 b */
  to?: number;
  /** 枚举值集合（升序）：specific 模式 */
  values?: number[];
}

/** 解析错误定位 */
export interface CronFieldError {
  /** 出错的段下标（0-4）；表达式整体不合法（如段数不足）时为 -1 */
  field: number;
  /** 出错的原始片段 */
  segment: string;
}

/** cron 表达式解析结果 */
export interface ParsedCron {
  /** 是否为合法的 5 段 Unix cron 表达式 */
  valid: boolean;
  /** 5 个字段的状态（invalid 时为全 `*` 默认态） */
  fields: CronFieldState[];
  /** 定位到首个错误（valid 时为 undefined） */
  error?: CronFieldError;
}

/** 单段语法：`*` | 数字 | 数字区间，可选 `/步进` 后缀 */
const SEGMENT_PATTERN = /^(\*|\d+|\d+-\d+)(\/\d+)?$/;

/** 单段解析结果：`ok: false` 表示语法 / 边界非法；`mode: 'custom'` 表示合法但面板不可编辑 */
interface SegmentParseResult {
  ok: boolean;
  state: CronFieldState;
}

/**
 * 校验单个数字是否落在字段边界内
 */
function isWithinBounds(value: number, min: number, max: number): boolean {
  return value >= min && value <= max;
}

/**
 * 归一化周日取值：Unix cron 中 `0` 与 `7` 均表示周日，统一为 `0`
 */
function normalizeDowValue(value: number, min: number, max: number): number {
  return min === 0 && max === 7 && value === 7 ? 0 : value;
}

/**
 * 解析并归类单个字段片段
 *
 * @param raw 原始片段
 * @param min 字段最小取值（day-of-week 传 0-7 边界以兼容周日 `7` 写法）
 * @param max 字段最大取值
 * @returns `ok` 为语法与边界是否合法；合法但无法映射到面板编辑形态的片段归入 `custom`
 */
function parseSegment(raw: string, min: number, max: number): SegmentParseResult {
  const parts = raw.split(',');

  // 多段枚举：逐段校验语法与边界；全单值归入 specific，混合结构归入 custom（合法但不可编辑）
  if (parts.length > 1) {
    const values: number[] = [];
    let allSingleValues = true;
    for (const part of parts) {
      const match = SEGMENT_PATTERN.exec(part);
      if (!match) {
        return { ok: false, state: { raw, mode: 'custom' } };
      }
      const [, base = '', stepPart] = match;
      if (stepPart) {
        // 枚举项带步进（如 `1-5/2`）语法合法，但面板不提供该编辑形态
        allSingleValues = false;
      }
      if (base !== '*') {
        for (const boundStr of base.split('-')) {
          const bound = Number(boundStr);
          if (!isWithinBounds(bound, min, max)) {
            return { ok: false, state: { raw, mode: 'custom' } };
          }
          if (base.includes('-')) {
            allSingleValues = false;
          }
        }
      }
      if (/^\d+$/.test(base)) {
        values.push(normalizeDowValue(Number(base), min, max));
      } else {
        allSingleValues = false;
      }
    }
    if (allSingleValues) {
      return { ok: true, state: { raw, mode: 'specific', values: [...new Set(values)].sort((a, b) => a - b) } };
    }
    return { ok: true, state: { raw, mode: 'custom' } };
  }

  const match = SEGMENT_PATTERN.exec(raw);
  if (!match) {
    return { ok: false, state: { raw, mode: 'custom' } };
  }

  const [, base = '', stepPart] = match;
  const step = stepPart ? Number(stepPart.slice(1)) : undefined;

  if (step !== undefined && step < 1) {
    // `*/0` 等零步进在 Unix cron 中非法
    return { ok: false, state: { raw, mode: 'custom' } };
  }

  if (base === '*') {
    // `*` 或 `*/n`
    return step !== undefined ? { ok: true, state: { raw, mode: 'step', step } } : { ok: true, state: { raw, mode: 'every' } };
  }

  if (base.includes('-')) {
    const [fromStr, toStr] = base.split('-');
    const from = Number(fromStr);
    const to = Number(toStr);
    if (!isWithinBounds(from, min, max) || !isWithinBounds(to, min, max) || from > to) {
      return { ok: false, state: { raw, mode: 'custom' } };
    }
    // `a-b/n`：语法合法，但面板不提供该编辑形态
    if (step !== undefined) {
      return { ok: true, state: { raw, mode: 'custom' } };
    }
    return { ok: true, state: { raw, mode: 'range', from, to } };
  }

  const value = Number(base);
  if (!isWithinBounds(value, min, max)) {
    return { ok: false, state: { raw, mode: 'custom' } };
  }
  if (step !== undefined) {
    // `a/n`：从 a 开始每隔 n
    return { ok: true, state: { raw, mode: 'startStep', start: value, step } };
  }
  // 单值
  return { ok: true, state: { raw, mode: 'specific', values: [normalizeDowValue(value, min, max)] } };
}

/**
 * 解析 5 段 Unix cron 表达式
 *
 * @param expression 原始表达式（多余的空白会被折叠）
 * @returns 解析结果；invalid 时 `fields` 为全 `*` 默认态，`error` 定位首个错误
 */
export function parseCron(expression: string): ParsedCron {
  const defaults = createDefaultFieldStates();
  const normalized = normalizeExpression(expression);

  if (!normalized) {
    return { valid: false, fields: defaults, error: { field: -1, segment: '' } };
  }

  const segments = normalized.split(' ');
  if (segments.length !== 5) {
    return { valid: false, fields: defaults, error: { field: -1, segment: normalized } };
  }

  const fields: CronFieldState[] = [];
  let fieldIndex = 0;
  // for..of 遍历元组可拿到无 undefined 的字段名（noUncheckedIndexedAccess 下数字索引会带 | undefined）
  for (const fieldName of CRON_FIELD_NAMES) {
    const segment = segments[fieldIndex] ?? '';
    // 周日兼容：day-of-week 解析上限放宽到 7（`0` 与 `7` 等价，归一化为 `0`）
    const range = CRON_FIELD_RANGES[fieldName];
    const max = fieldName === 'dayOfWeek' ? 7 : range.max;
    // ⚠️ `?` 是 Quartz 专属占位符，Unix cron 不支持 —— 明确拒绝而非静默归为 custom
    const parsed = parseSegment(segment, range.min, max);
    if (!parsed.ok) {
      return { valid: false, fields: defaults, error: { field: fieldIndex, segment } };
    }
    fields.push(parsed.state);
    fieldIndex++;
  }

  return { valid: true, fields };
}

/**
 * 校验表达式是否为合法的 5 段 Unix cron
 *
 * @param expression 待校验表达式
 */
export function isValidCron(expression: string): boolean {
  return parseCron(expression).valid;
}

/**
 * 由字段状态数组生成表达式（custom 模式原样回填 raw）
 *
 * @param fields 5 个字段状态（不足 5 个的字段按 `*` 补齐）
 */
export function generateCron(fields: CronFieldState[]): string {
  const segments = CRON_FIELD_NAMES.map((name, index) => {
    const field = fields[index] ?? { raw: '*', mode: 'every' as const };
    switch (field.mode) {
      case 'every':
        return '*';
      case 'step':
        return `*/${field.step ?? 1}`;
      case 'startStep':
        return `${field.start ?? 0}/${field.step ?? 1}`;
      case 'range':
        return `${field.from ?? 0}-${field.to ?? 0}`;
      case 'specific':
        return (field.values ?? []).join(',');
      default:
        return field.raw;
    }
  });
  return segments.join(' ');
}

/**
 * 创建全 `*` 的默认字段状态（空值时面板的初始展示）
 */
export function createDefaultFieldStates(): CronFieldState[] {
  return CRON_FIELD_NAMES.map(() => ({ raw: '*', mode: 'every' as const }));
}

/**
 * 归一化表达式空白（去首尾、折叠连续空白）
 */
export function normalizeExpression(expression: string): string {
  return expression.trim().replace(/\s+/g, ' ');
}

/**
 * cron 预设项（labelKey 指向 `cron` 文案域，由组件按语言取文案）
 */
export interface CronPreset {
  /** 预设表达式 */
  expression: string;
  /** 文案 key（`cronMessages` 中的 `preset*` 系列） */
  labelKey: string;
}

/** 内置常用预设（面板顶部的快捷表达式） */
export const DEFAULT_CRON_PRESETS: CronPreset[] = [
  { expression: '* * * * *', labelKey: 'presetEveryMinute' },
  { expression: '*/5 * * * *', labelKey: 'presetEveryFiveMinutes' },
  { expression: '0 * * * *', labelKey: 'presetHourly' },
  { expression: '0 9 * * *', labelKey: 'presetDailyAt9' },
  { expression: '0 9 * * 1', labelKey: 'presetMondayAt9' },
  { expression: '0 9 1 * *', labelKey: 'presetMonthlyFirstAt9' },
];
