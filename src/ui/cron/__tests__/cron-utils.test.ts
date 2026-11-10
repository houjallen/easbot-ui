/**
 * cron-utils 单元测试
 *
 * @description
 * 覆盖 5 段 Unix cron 的解析归类、校验拒绝、表达式生成与归一化：
 * - 合法表达式（every / step / startStep / range / specific / custom 混合段）
 * - 非法表达式（段数不足 / 越界 / 零步进 / 倒序区间 / Quartz 专属语法）
 * - day-of-week 的周日兼容（`7` 归一化为 `0`）
 */

import { describe, expect, it } from 'vitest';

import { DEFAULT_CRON_PRESETS, createDefaultFieldStates, generateCron, isValidCron, normalizeExpression, parseCron } from '../cron-utils';

describe('cron-utils', () => {
  describe('parseCron 解析归类', () => {
    it('应该把 `*/5` 归类为 step 模式', () => {
      const parsed = parseCron('*/5 * * * *');
      expect(parsed.valid).toBe(true);
      expect(parsed.fields[0]).toMatchObject({ mode: 'step', step: 5 });
      expect(parsed.fields[1]).toMatchObject({ mode: 'every' });
    });

    it('应该把单值归类为 specific 模式', () => {
      const parsed = parseCron('0 9 * * 1');
      expect(parsed.valid).toBe(true);
      expect(parsed.fields[0]).toMatchObject({ mode: 'specific', values: [0] });
      expect(parsed.fields[1]).toMatchObject({ mode: 'specific', values: [9] });
      expect(parsed.fields[4]).toMatchObject({ mode: 'specific', values: [1] });
    });

    it('应该把 `a-b` 归类为 range 模式', () => {
      const parsed = parseCron('1-5 * * * *');
      expect(parsed.valid).toBe(true);
      expect(parsed.fields[0]).toMatchObject({ mode: 'range', from: 1, to: 5 });
    });

    it('应该把 `a/n` 归类为 startStep 模式', () => {
      const parsed = parseCron('10/5 * * * *');
      expect(parsed.valid).toBe(true);
      expect(parsed.fields[0]).toMatchObject({ mode: 'startStep', start: 10, step: 5 });
    });

    it('应该把乱序枚举排序去重后归类为 specific 模式', () => {
      const parsed = parseCron('5,1,5,3 * * * *');
      expect(parsed.valid).toBe(true);
      expect(parsed.fields[0]).toMatchObject({ mode: 'specific', values: [1, 3, 5] });
    });

    it('应该把混合段（`1-5,10`）判定为合法的 custom 模式', () => {
      const parsed = parseCron('1-5,10 * * * *');
      expect(parsed.valid).toBe(true);
      expect(parsed.fields[0]).toMatchObject({ mode: 'custom', raw: '1-5,10' });
    });

    it('应该把 `a-b/n` 判定为合法的 custom 模式', () => {
      const parsed = parseCron('1-10/2 * * * *');
      expect(parsed.valid).toBe(true);
      expect(parsed.fields[0]).toMatchObject({ mode: 'custom', raw: '1-10/2' });
    });

    it('应该把 day-of-week 的 `7` 归一化为周日 `0`', () => {
      const parsed = parseCron('0 9 * * 7');
      expect(parsed.valid).toBe(true);
      expect(parsed.fields[4]).toMatchObject({ mode: 'specific', values: [0] });
    });

    it('应该折叠连续空白', () => {
      const parsed = parseCron('  */5   *  *  *  *  ');
      expect(parsed.valid).toBe(true);
      expect(parsed.fields[0]).toMatchObject({ mode: 'step', step: 5 });
    });

    it('空表达式应该整体不合法（field = -1）', () => {
      const parsed = parseCron('');
      expect(parsed.valid).toBe(false);
      expect(parsed.error?.field).toBe(-1);
      expect(parsed.fields).toHaveLength(5);
    });

    it('段数不足应该整体不合法（field = -1）', () => {
      const parsed = parseCron('* * * *');
      expect(parsed.valid).toBe(false);
      expect(parsed.error?.field).toBe(-1);
    });
  });

  describe('parseCron 校验拒绝', () => {
    it.each([
      ['60 * * * *', 0, '分钟越界'],
      ['* 24 * * *', 1, '小时越界'],
      ['* * 0 * *', 2, '日的最小值是 1'],
      ['* * 32 * *', 2, '日越界'],
      ['* * * 13 *', 3, '月越界'],
      ['* * * * 8', 4, '周越界（最多 7）'],
      ['*/0 * * * *', 0, '零步进'],
      ['5-1 * * * *', 0, '倒序区间'],
      ['? * * * *', 0, 'Quartz 专属占位符'],
      ['@hourly', -1, '描述符语法'],
      ['a * * * *', 0, '非数字段'],
      ['1-5,60 * * * *', 0, '枚举项越界'],
    ])('%s（%s）应该不合法并定位到第 %i 段', (expression, field) => {
      const parsed = parseCron(expression);
      expect(parsed.valid).toBe(false);
      expect(parsed.error?.field).toBe(field);
    });
  });

  describe('generateCron 生成', () => {
    it('解析后重新生成应该保持表达式语义', () => {
      const parsed = parseCron('*/5 * * * *');
      expect(generateCron(parsed.fields)).toBe('*/5 * * * *');
    });

    it('specific 字段应该生成逗号枚举', () => {
      const parsed = parseCron('0 9 * * 1');
      expect(generateCron(parsed.fields)).toBe('0 9 * * 1');
    });

    it('custom 字段应该原样保留 raw', () => {
      const parsed = parseCron('1-5,10 * * * *');
      expect(generateCron(parsed.fields)).toBe('1-5,10 * * * *');
    });

    it('周日 `7` 重新生成时归一化为 `0`', () => {
      const parsed = parseCron('0 9 * * 7');
      expect(generateCron(parsed.fields)).toBe('0 9 * * 0');
    });

    it('默认字段状态应该生成全星号', () => {
      expect(generateCron(createDefaultFieldStates())).toBe('* * * * *');
    });

    it('字段不足 5 个时应该按 `*` 补齐', () => {
      expect(generateCron([{ raw: '*/2', mode: 'step', step: 2 }])).toBe('*/2 * * * *');
    });
  });

  describe('isValidCron 校验', () => {
    it('常用合法表达式应该通过校验', () => {
      expect(isValidCron('* * * * *')).toBe(true);
      expect(isValidCron('*/5 * * * *')).toBe(true);
      expect(isValidCron('0 9 * * 1')).toBe(true);
      expect(isValidCron('1-5,10 * * * *')).toBe(true);
    });

    it('非法表达式应该被拒绝', () => {
      expect(isValidCron('bad cron')).toBe(false);
      expect(isValidCron('60 * * * *')).toBe(false);
      expect(isValidCron('* * * *')).toBe(false);
    });
  });

  describe('normalizeExpression 归一化', () => {
    it('应该去首尾空白并折叠连续空白', () => {
      expect(normalizeExpression('  */5   *  *  *  *  ')).toBe('*/5 * * * *');
      expect(normalizeExpression('   ')).toBe('');
    });
  });

  describe('DEFAULT_CRON_PRESETS 内置预设', () => {
    it('所有预设表达式都必须是合法的 cron', () => {
      for (const preset of DEFAULT_CRON_PRESETS) {
        expect(isValidCron(preset.expression)).toBe(true);
        expect(preset.labelKey).toMatch(/^preset/);
      }
    });
  });
});
