# CronPicker cron 表达式编辑器

基于 **Radix Popover** 的 cron 表达式编辑组件，支持 **5 段 Unix cron**（分 时 日 月 周）的
双通道编辑：输入框手动输入（失焦校验），或点击尾部时钟图标打开面板做结构化编辑
（预设快捷区 + 分字段 Tab，编辑实时提交）。

```tsx
import { CronPicker } from '@easbot/ui';

<CronPicker defaultValue="*/5 * * * *" onChange={(value) => console.log(value)} />;
```

## 基础用法

```tsx
import * as React from 'react';
import { CronPicker } from '@easbot/ui';

function ScheduleForm() {
  const [cron, setCron] = React.useState<string | undefined>('0 9 * * *');

  return <CronPicker value={cron} onChange={setCron} placeholder="请输入 cron 表达式" />;
}
```

### 自定义预设

面板顶部的预设快捷区可整体替换：

```tsx
<CronPicker
  presets={[
    { expression: '0 0 * * *', labelKey: 'presetDailyAt9' },
    { expression: '30 8 * * 1-5', labelKey: 'presetMondayAt9' },
  ]}
/>
```

> `labelKey` 指向 `cron` 文案域（`preset*` 系列 key），随语言自动切换；
> 设 `showPresets={false}` 可隐藏预设区，仅保留分字段 Tab 编辑。

## 属性

| 属性                  | 类型                                   | 默认值    | 说明                                    |
| --------------------- | -------------------------------------- | --------- | --------------------------------------- |
| `value`               | `string`                               | -         | 受控值：cron 表达式                     |
| `defaultValue`        | `string`                               | `''`      | 非受控初始值                            |
| `onChange`            | `(value: string \| undefined) => void` | -         | 值变化回调（清空时回传 `undefined`）    |
| `placeholder`         | `string`                               | 内置文案  | 占位符文本                              |
| `disabled`            | `boolean`                              | `false`   | 是否禁用                                |
| `readOnly`            | `boolean`                              | `false`   | 是否只读                                |
| `error`               | `boolean`                              | `false`   | 外部错误状态                            |
| `errorMessage`        | `string`                               | -         | 外部错误信息（优先于内置校验错误展示）  |
| `name`                | `string`                               | -         | 输入框名称                              |
| `required`            | `boolean`                              | -         | 是否必填                                |
| `showPresets`         | `boolean`                              | `true`    | 是否显示面板预设快捷区                  |
| `presets`             | `CronPreset[]`                         | 内置 6 项 | 自定义预设项（覆盖内置预设）            |
| `popoverContentStyle` | `React.CSSProperties`                  | -         | 弹层内容的自定义样式                    |
| `locale`              | `string`                               | -         | 语言覆盖（优先级高于 `LocaleProvider`） |
| `messages`            | `UiMessages`                           | -         | 自定义文案（优先级高于内置文案）        |
| `className`           | `string`                               | -         | 透传至外层容器                          |

## 表达式语法

支持 5 段 Unix cron（minute hour day-of-month month day-of-week），每段支持 `*`、`,`、`-`、`/`：

| 字段         | 取值范围 | 说明                              |
| ------------ | -------- | --------------------------------- |
| minute       | 0-59     | 分钟                              |
| hour         | 0-23     | 小时                              |
| day-of-month | 1-31     | 日                                |
| month        | 1-12     | 月                                |
| day-of-week  | 0-6      | 周（0 与 7 均为周日，归一化为 0） |

面板按字段提供「每一个 / 每隔 N / 从 A 开始每隔 N / 区间 / 指定值」五种编辑形态；
`1-5,10`、`1-10/2` 等混合段语法合法但无法归类为单一形态，面板会以「自定义」态只读展示，
请直接在输入框中修改。

## 无障碍

- 尾部图标为 `role="button"`，键盘 `Enter` / `Space` 均可打开面板；
- 面板为 `role="dialog"`，内含 `tablist` / `radio` / `aria-pressed` 网格语义；
- 校验失败时输入框标记 `aria-invalid` 并展示错误文本；
- 禁用态图标携带 `aria-disabled` 且弹层守卫在 Popover 层兜底。

## 注意事项

- **手输提交时机**：输入过程中不触发 `onChange`，失焦且表达式合法时才提交（输入中途不报错）；
  面板编辑则**实时提交**并同步输入框。
- **`?` 不支持**：`?` 是 Quartz 专属占位符，Unix cron 中非法，会被明确拒绝。
- **文案可覆盖**：通过 `messages` prop 可覆盖 `cron` 域任意 key，`locale` 可按实例切换语言。

## 导出

本组件族共 6 组公开导出：

| 导出                                                                                   | 说明                              |
| -------------------------------------------------------------------------------------- | --------------------------------- |
| `CronPicker` / `CronPickerProps`                                                       | 编辑器组件与属性类型              |
| `parseCron` / `isValidCron`                                                            | 解析（含错误定位）与校验          |
| `generateCron` / `normalizeExpression`                                                 | 由字段状态生成表达式 / 空白归一化 |
| `DEFAULT_CRON_PRESETS` / `CronPreset`                                                  | 内置预设与预设项类型              |
| `CronFieldState` / `CronFieldMode` / `CronFieldName` / `ParsedCron` / `CronFieldError` | 解析模型类型                      |

> 工具函数零外部依赖，可在组件外独立使用（如提交前的运行时校验）。
