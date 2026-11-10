/**
 * CronPicker 组件 Story（CSF3）
 *
 * @description
 * 覆盖默认态 / 默认值 / 受控 / 禁用 / 错误态 / 自定义预设 / 英文文案等主要变体。
 * 面板交互（预设点击、分字段 Tab 编辑）在浏览器中手动验收：点击尾部时钟图标打开。
 */

import type { Meta, StoryObj } from '@storybook/react';
import { fn } from 'storybook/test';
import { useForm } from 'react-hook-form';

import { CronPicker } from '../cron-picker';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '../../form';

const meta: Meta<typeof CronPicker> = {
  title: 'EASAI/CronPicker',
  component: CronPicker,
  tags: ['autodocs'],
  argTypes: {
    value: { control: 'text', description: '受控值：cron 表达式' },
    defaultValue: { control: 'text', description: '非受控初始值' },
    placeholder: { control: 'text', description: '占位符（缺省取内置文案）' },
    disabled: { control: 'boolean', description: '是否禁用' },
    showPresets: { control: 'boolean', description: '是否显示面板预设快捷区' },
    locale: { control: 'text', description: '语言覆盖（zh-CN / en-US）' },
  },
};
export default meta;
type Story = StoryObj<typeof CronPicker>;

/** 默认态：空值，点击尾部图标打开编辑面板 */
export const Default: Story = {
  args: {
    onChange: fn(),
  },
};

/** 带默认值：步进表达式 */
export const WithDefaultValue: Story = {
  args: {
    defaultValue: '*/5 * * * *',
    onChange: fn(),
  },
};

/** 受控模式：值由外部托管 */
export const Controlled: Story = {
  args: {
    value: '0 9 * * 1',
    onChange: fn(),
  },
};

/** 禁用态：输入框与图标均不可交互 */
export const Disabled: Story = {
  args: {
    defaultValue: '0 9 * * *',
    disabled: true,
  },
};

/** 错误态：外部错误信息优先展示 */
export const WithError: Story = {
  args: {
    defaultValue: '* * * * *',
    errorMessage: '该调度表达式已停用',
  },
};

/** 自定义预设：覆盖内置预设项 */
export const CustomPresets: Story = {
  args: {
    presets: [
      { expression: '0 0 * * *', labelKey: 'presetDailyAt9' },
      { expression: '30 8 * * 1-5', labelKey: 'presetMondayAt9' },
    ],
    onChange: fn(),
  },
};

/** 英文文案：通过 locale 注入 */
export const LocaleEn: Story = {
  args: {
    locale: 'en-US',
    defaultValue: '0 9 * * *',
    onChange: fn(),
  },
};

/** 隐藏预设区：面板仅保留分字段 Tab 编辑 */
export const WithoutPresets: Story = {
  args: {
    showPresets: false,
    defaultValue: '*/10 9-18 * * 1-5',
    onChange: fn(),
  },
};

/**
 * 表单集成（react-hook-form Form 体系）
 *
 * 📌 CronPicker 的 props 与原生 input 等式对齐（`extends ComponentProps<'input'>`
 *    + 值语义 onChange/onBlur）：
 * - `Controller`（FormField）的 `field` 可整体 `{...field}` 透传；
 * - `register('cron')` 展开的 name / onChange / onBlur / ref 直接可用；
 * - `FormControl` 经 Slot 注入的 id / aria-describedby / aria-invalid 落到真实 input。
 */
export const InReactHookForm: Story = {
  render: () => {
    function FormDemo() {
      const form = useForm<{ cron: string }>({
        defaultValues: { cron: '*/5 * * * *' },
        mode: 'onBlur',
      });
      return (
        <Form {...form}>
          <form className="grid w-96 gap-4" onSubmit={form.handleSubmit(() => {})}>
            <FormField
              control={form.control}
              name="cron"
              rules={{ required: '调度表达式不能为空' }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>调度表达式</FormLabel>
                  <FormControl>
                    <CronPicker {...field} placeholder="例如：*/5 * * * *" />
                  </FormControl>
                  <FormDescription>支持手输（失焦校验）与面板结构化编辑；清空提交将命中必填校验。</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <button type="submit" className="h-8 w-fit rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground">
              提交
            </button>
          </form>
        </Form>
      );
    }
    return <FormDemo />;
  },
  name: 'react-hook-form 表单集成',
  parameters: {
    docs: {
      description: {
        story:
          '与 UI 库 Form 体系（Form / FormField / FormItem / FormLabel / FormControl / FormMessage）端到端集成：field 整体透传，rules 校验与错误文案由 FormMessage 承载；clear 提交触发 required 错误。',
      },
    },
  },
};
