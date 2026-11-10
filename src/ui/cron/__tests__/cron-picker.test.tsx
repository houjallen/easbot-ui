/**
 * CronPicker 组件测试
 *
 * @description
 * 覆盖渲染 / 状态 / 交互 / 无障碍四类维度：
 * - 输入框手输（失焦校验、非法提示、归一化提交）
 * - 尾部图标打开面板（点击 + 键盘 Enter）、预设点击填充
 * - 面板分字段编辑（模式切换 / 指定值网格）实时提交
 * - 受控 / 非受控、禁用态守卫（对齐 date 组件的 Popover 回归约定）
 */

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Controller, useForm } from 'react-hook-form';

import { CronPicker } from '../cron-picker';

/** 获取输入框（占位符来自内置 zh-CN 文案） */
function getInput() {
  return screen.getByPlaceholderText('请输入 cron 表达式');
}

/** 获取尾部图标触发器（span[role="button"]，与 date 组件同模式） */
function getTriggerIcon() {
  const icon = document.querySelector<HTMLElement>('span[role="button"]');
  if (!icon) {
    throw new Error('未找到 suffix 图标触发器');
  }
  return icon;
}

describe('CronPicker 组件', () => {
  describe('渲染测试', () => {
    it('应该正确渲染基础 CronPicker（输入框 + 图标触发器）', () => {
      render(<CronPicker />);
      expect(getInput()).toBeInTheDocument();
      expect(screen.getByRole('button', { name: '打开 cron 编辑面板' })).toBeInTheDocument();
    });

    it('空值时输入框应该为空且不显示错误', () => {
      render(<CronPicker />);
      expect(getInput()).toHaveValue('');
      expect(screen.queryByText(/无效的 cron 表达式/)).not.toBeInTheDocument();
    });

    it('defaultValue 应该回填输入框', () => {
      render(<CronPicker defaultValue="*/5 * * * *" />);
      expect(getInput()).toHaveValue('*/5 * * * *');
    });
  });

  describe('状态测试', () => {
    it('受控 value 变化应该同步输入框', () => {
      const { rerender } = render(<CronPicker value="*/5 * * * *" />);
      expect(getInput()).toHaveValue('*/5 * * * *');
      rerender(<CronPicker value="0 9 * * *" />);
      expect(getInput()).toHaveValue('0 9 * * *');
    });

    it('受控 value 清空应该同步输入框为空', () => {
      const { rerender } = render(<CronPicker value="*/5 * * * *" />);
      rerender(<CronPicker value={undefined} />);
      expect(getInput()).toHaveValue('');
    });

    it('自定义预设应该覆盖内置预设', async () => {
      const user = userEvent.setup();
      render(<CronPicker presets={[{ expression: '30 9 * * *', labelKey: 'presetDailyAt9' }]} />);
      await user.click(getTriggerIcon());
      // 内置「每分钟」不再渲染，只剩自定义预设
      expect(screen.queryByText('每分钟')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: '每天 9 点' })).toBeInTheDocument();
    });
  });

  describe('交互测试', () => {
    it('手输合法表达式失焦后应该触发 onChange 并归一化空白', async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(<CronPicker onChange={handleChange} />);
      await user.type(getInput(), ' 0 9 * * * ');
      await user.tab();
      expect(handleChange).toHaveBeenCalledWith('0 9 * * *');
      expect(getInput()).toHaveValue('0 9 * * *');
      expect(screen.queryByText(/无效的 cron 表达式/)).not.toBeInTheDocument();
    });

    it('手输非法表达式失焦后应该显示错误且不触发 onChange', async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(<CronPicker onChange={handleChange} />);
      await user.type(getInput(), '60 * * * *');
      await user.tab();
      // 越界定位提示：第 1 段
      expect(screen.getByText(/第 1 段无效：60/)).toBeInTheDocument();
      expect(handleChange).not.toHaveBeenCalled();
    });

    it('清空输入失焦后应该触发 onChange(undefined)', async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(<CronPicker defaultValue="*/5 * * * *" onChange={handleChange} />);
      await user.clear(getInput());
      await user.tab();
      expect(handleChange).toHaveBeenCalledWith(undefined);
    });

    it('点击图标应该打开面板并显示预设区', async () => {
      const user = userEvent.setup();
      render(<CronPicker />);
      await user.click(getTriggerIcon());
      expect(await screen.findByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText('常用表达式')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: '每分钟' })).toBeInTheDocument();
    });

    it('点击预设应该触发 onChange 并同步输入框', async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(<CronPicker onChange={handleChange} />);
      await user.click(getTriggerIcon());
      await user.click(await screen.findByRole('button', { name: '每 5 分钟' }));
      expect(handleChange).toHaveBeenCalledWith('*/5 * * * *');
      expect(getInput()).toHaveValue('*/5 * * * *');
    });

    it('面板分字段 Tab 编辑：切到「每一个」应该生成全星号表达式', async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(<CronPicker defaultValue="*/5 * * * *" onChange={handleChange} />);
      await user.click(getTriggerIcon());
      // 默认激活「分」Tab，当前模式为 step（*/5），切到「每一个」
      await user.click(await screen.findByRole('radio', { name: '每一个' }));
      expect(handleChange).toHaveBeenCalledWith('* * * * *');
      expect(getInput()).toHaveValue('* * * * *');
    });

    it('面板指定值网格：选中值应该生成逗号枚举', async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(<CronPicker defaultValue="* * * * *" onChange={handleChange} />);
      await user.click(getTriggerIcon());
      // 切到「指定值」模式（默认选中 0），再追加选中 10
      await user.click(await screen.findByRole('radio', { name: '指定值' }));
      expect(handleChange).toHaveBeenCalledWith('0 * * * *');
      await user.click(screen.getByRole('button', { name: '10' }));
      expect(handleChange).toHaveBeenCalledWith('0,10 * * * *');
    });

    it('面板切换 Tab 应该展示对应字段编辑器', async () => {
      const user = userEvent.setup();
      render(<CronPicker defaultValue="0 9 * * 1" />);
      await user.click(getTriggerIcon());
      await user.click(await screen.findByRole('tab', { name: '周' }));
      // 周字段的指定值网格展示周日-周六
      expect(screen.getByRole('button', { name: '周日' })).toBeInTheDocument();
    });

    it('禁用时点击图标不应打开弹层', async () => {
      const user = userEvent.setup();
      render(<CronPicker disabled />);
      await user.click(getTriggerIcon());
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(getTriggerIcon()).toHaveAttribute('aria-disabled', 'true');
    });
  });

  describe('无障碍测试', () => {
    it('图标触发器应该支持键盘 Enter 打开面板', async () => {
      const user = userEvent.setup();
      render(<CronPicker />);
      getTriggerIcon().focus();
      await user.keyboard('{Enter}');
      expect(await screen.findByRole('dialog')).toBeInTheDocument();
    });

    it('图标触发器应该支持键盘空格打开面板', async () => {
      const user = userEvent.setup();
      render(<CronPicker />);
      getTriggerIcon().focus();
      await user.keyboard(' ');
      expect(await screen.findByRole('dialog')).toBeInTheDocument();
    });

    it('校验失败时输入框应该标记 aria-invalid', async () => {
      const user = userEvent.setup();
      render(<CronPicker />);
      await user.type(getInput(), 'bad cron');
      await user.tab();
      expect(getInput()).toHaveAttribute('aria-invalid', 'true');
    });

    it('外部 errorMessage 应该优先展示', () => {
      render(<CronPicker defaultValue="* * * * *" errorMessage="调度表达式已停用" />);
      expect(screen.getByText('调度表达式已停用')).toBeInTheDocument();
    });

    it('面板应该包含 5 个字段 Tab', async () => {
      const user = userEvent.setup();
      render(<CronPicker />);
      await user.click(getTriggerIcon());
      await screen.findByRole('dialog');
      expect(screen.getByRole('tab', { name: '分' })).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: '时' })).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: '日' })).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: '月' })).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: '周' })).toBeInTheDocument();
    });
  });

  describe('表单集成（form field 支持）', () => {
    it('HTML 属性（id / name / data-* / autoComplete）应该透传到真实 input 元素', () => {
      render(<CronPicker id="cron-input" name="cron" data-testid="cron-field" autoComplete="off" />);
      const input = getInput();
      expect(input).toHaveAttribute('id', 'cron-input');
      expect(input).toHaveAttribute('name', 'cron');
      expect(input).toHaveAttribute('data-testid', 'cron-field');
      expect(input).toHaveAttribute('autocomplete', 'off');
    });

    it('外部 onBlur 应该与内部校验串联（合法提交也收到 event）', async () => {
      const user = userEvent.setup();
      const handleBlur = vi.fn();
      const handleChange = vi.fn();
      render(<CronPicker onChange={handleChange} onBlur={handleBlur} />);
      await user.type(getInput(), '0 9 * * *');
      await user.tab();
      expect(handleChange).toHaveBeenCalledWith('0 9 * * *');
      expect(handleBlur).toHaveBeenCalledTimes(1);
      const blurEvent = handleBlur.mock.calls[0]?.[0] as React.FocusEvent<HTMLInputElement> | undefined;
      expect(blurEvent?.target).toBe(getInput());
    });

    it('校验失败时外部 onBlur 仍然触发（RHF rules 校验不依赖内部结果）', async () => {
      const user = userEvent.setup();
      const handleBlur = vi.fn();
      render(<CronPicker onBlur={handleBlur} />);
      await user.type(getInput(), '60 * * * *');
      await user.tab();
      expect(screen.getByText(/第 1 段无效：60/)).toBeInTheDocument();
      expect(handleBlur).toHaveBeenCalledTimes(1);
    });

    /**
     * react-hook-form 集成（Controller / FormField 形态）：
     * 值组件的 onChange 是裸值语义（非 event）—— RHF 对自定义受控组件的标准接法是
     * Controller 的 `field` 整体透传（field.onChange 兼容裸值与 event）。
     * ⚠️ `register()` 展开不适用于值组件（其 onChange 强依赖 event.target）。
     */
    it('react-hook-form Controller field 透传：裸值 onChange 入库 + onBlur 标记 touched + rules 校验', async () => {
      const user = userEvent.setup();

      function FormHarness() {
        const { control, watch, formState } = useForm<{ cron: string }>({ defaultValues: { cron: '' }, mode: 'onTouched' });
        const value = watch('cron');
        return (
          <>
            <Controller control={control} name="cron" rules={{ required: true }} render={({ field }) => <CronPicker {...field} />} />
            <span data-testid="rhf-value">{value ?? ''}</span>
            <span data-testid="rhf-touched">{String(!!formState.touchedFields.cron)}</span>
            <span data-testid="rhf-required-error">{String(!!formState.errors.cron)}</span>
          </>
        );
      }

      render(<FormHarness />);

      // 手输合法表达式 + 失焦：裸值经 field.onChange 直入 RHF，串联的 onBlur 标记 touched
      await user.type(getInput(), '0 9 * * *');
      await user.tab();
      expect(screen.getByTestId('rhf-value')).toHaveTextContent('0 9 * * *');
      expect(screen.getByTestId('rhf-touched')).toHaveTextContent('true');
      expect(screen.getByTestId('rhf-required-error')).toHaveTextContent('false');

      // 清空 + 失焦：onChange(undefined) → RHF 值为 undefined → required rules 命中
      await user.clear(getInput());
      await user.tab();
      expect(screen.getByTestId('rhf-value')).toHaveTextContent('');
      expect(screen.getByTestId('rhf-required-error')).toHaveTextContent('true');
    });
  });
});
