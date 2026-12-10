# Table 数据交互协议与场景配方

> **本文定位**：table 组件族的「协议层 + 场景层」文档。前四篇分别讲总览、原子组件、插件系统与 Hook/数据契约；本文把它们串成一条**从 UI 交互到网络请求、从事件到业务回调**的完整链路，并给出可直接复制的场景配方。
>
> **前置阅读**：[Table 总览](./table.md) · [Hook 与数据契约](./table-hooks.md) · [插件系统](./table-plugins.md) · [原子组件](./table-atoms.md)
>
> **真值源**：`src/ui/table/types/base.ts`、`src/models/{data-store,filter,table}.ts`、`src/ui/table/store/tableDataSource.ts`、`src/ui/table/hooks/*`。本文与源码冲突时**以源码为准**。

---

## 0. 一句话心智模型

```text
TableProvider（状态容器）
  └─ 收集 pagination / sortState / filterState / searchState
       └─ useTableStorePage（防抖 300ms → DataStorePage 契约）
            └─ toFetchParams（剔除响应侧字段 → TableFetchParams）
                 └─ useTableRemoteData → 消费方注入的 fetcher（唯一 HTTP 出口）
                      └─ 回写 data / loading / error / pagination.total
```

三条不可动摇的边界：

1. **组件库不发起 HTTP**：请求由消费方注入 `TableFetcher`；组件只负责参数收集、竞态保护与状态回写。
2. **组件库不删数据**：删除/批量删除插件只发事件（`table-row-delete` / `table-delete`），真正删除由消费方监听器调用后端并 `refresh()`。
3. **组件库不持久化业务数据**：`cacheable` / `persistable` 只控制表格自身配置与状态的缓存策略，不替代业务存储。

---

## 1. 分层与职责边界

### 1.1 三种表格形态

| 形态   | 组件            | 适用                              | 自带 Provider           | 典型用法                          |
| ------ | --------------- | --------------------------------- | ----------------------- | --------------------------------- |
| 基础层 | `BaseTable`     | 完全自定义布局 / 原子组合         | 否                      | 自己拼 `TableProvider` + 原子组件 |
| 增强层 | `EnhancedTable` | 只要表格本体 + 行事件             | 否                      | 中等复杂度、外部自管查询区        |
| 完整层 | `AdvancedTable` | 搜索面板 + 工具栏 + 表格 + 状态栏 | 是（无 Context 时自建） | 后台管理页、远程数据列表          |

> `AdvancedTable` 检测到外层已有 `TableProvider` 时**不再自建 Provider**，并通过 `TableConfigSync` 把自己的 `config/data/columns/loading/error` 同步回外层（仅首次）。因此「外层 Provider + `useTableRemoteData`」的组合里，建议**同一个 config 同时传给 Provider 与 AdvancedTable**，避免首帧配置不一致。

### 1.2 消费方 vs 组件库

| 能力                           | 组件库负责              | 消费方负责                         |
| ------------------------------ | ----------------------- | ---------------------------------- |
| 分页/排序/筛选/搜索的状态收集  | ✅                      | —                                  |
| 300ms 防抖、变化检测、竞态中止 | ✅                      | —                                  |
| 请求参数 → 统一契约转换        | ✅                      | —                                  |
| HTTP 请求                      | —                       | ✅ `fetcher`                       |
| 响应解包为 `{ list, total }`   | —                       | ✅ `fetcher`                       |
| `total` 回写分页器             | ✅ `useTableRemoteData` | 后端返回 `total`                   |
| 删除/编辑/新增的数据变更       | —                       | ✅ 监听事件 + 调后端 + `refresh()` |
| 行点击后的 Detail/审批等 UI    | —                       | ✅ 自己的 Sheet/Dialog/Router      |
| 搜索模板字段声明               | —                       | ✅ `SearchConfig.fields`           |
| FilterRule → 后端查询          | —                       | ✅ 白名单解析                      |

---

## 2. 统一数据契约

### 2.1 `DataStorePage` —— 请求/响应同构的分页契约

定义：`src/models/data-store.ts:48-77`（Zod Schema + `z.infer`）。

```ts
interface DataStorePage {
  /** 总条数（响应侧） */
  total?: number;
  /** 是否自动计算总数（请求侧；注意 toFetchParams 不透传，见 §2.2） */
  autoCount?: boolean;
  /** 页码，从 1 开始 */
  pageNo: number; // z.number().int().positive().default(1)
  /** 每页条数 */
  pageSize: number; // z.number().int().positive().default(10)
  /** 过滤规则树 */
  filter?: FilterRule;
  /** 扩展查询参数 */
  params?: Record<string, unknown>;
  /** 排序规则 */
  sorting?: DataStoreSorting[];
  /** 上下文透传（不进请求） */
  context?: Record<string, unknown>;
  /** 数据列表（响应侧） */
  list?: Array<Record<string, unknown>>;
  /** 包含关系（扩展） */
  includes?: string[];
  /** 字段投影（扩展） */
  fields?: DataStoreField[];
}
```

### 2.2 `TableFetchParams` / `TableFetchResult` / `TableFetcher`

定义：`src/ui/table/store/tableDataSource.ts:10-49`。

```ts
/** fetcher 收到的请求参数：DataStorePage 的「请求必需字段」子集 */
interface TableFetchParams {
  pageNo: number;
  pageSize: number;
  sorting?: DataStoreSorting[];
  filter?: FilterRule;
  params?: Record<string, unknown>;
}

/** fetcher 必须返回的响应形状 */
interface TableFetchResult {
  list?: Array<Record<string, unknown>>;
  total?: number;
  pageNo?: number;
  pageSize?: number;
  [key: string]: unknown;
}

/** 唯一注入点：组件库不碰 HTTP */
type TableFetcher = (
  params: TableFetchParams,
  context?: { signal?: AbortSignal },
) => Promise<TableFetchResult>;
```

⚠️ **`autoCount` 的落点**：`useTableStorePage.toDataStorePageSchema()` 产出 `autoCount: true`，但 `toFetchParams()` 只保留 `pageNo/pageSize/sorting/filter/params`，**`autoCount` 不会到达 fetcher**。因此：

- 后端默认计算总数 → 无需处理；
- 后端按需计算 → 在 fetcher 里显式补 `autoCount: true`；
- 需要透传自定义参数 → 放进 `params` 扩展槽（fetcher 会收到）。

### 2.3 `FilterRule` / `FilterExpression` / 操作符

定义：`src/models/filter.ts:21-88`。

```ts
/** 16 个操作符 */
type FilterOperator =
  | 'eq'
  | 'ne'
  | 'gt'
  | 'ge'
  | 'lt'
  | 'le'
  | 'like'
  | 'notlike'
  | 'in'
  | 'notin'
  | 'between'
  | 'notbetween'
  | 'isnull'
  | 'isnotnull'
  | 'startwith'
  | 'endwith';

/** 10 种后端数据类型（没有通用 'number'；组件把 number 收敛为 double） */
type FilterDataType =
  'string' | 'int' | 'float' | 'long' | 'double' | 'date' | 'boolean' | 'enum' | 'list' | 'object';

interface FilterExpression {
  field: string; // 对应列的 dataIndex
  op: FilterOperator;
  value?: unknown[]; // 统一数组，即使单值
  type?: FilterDataType;
  format?: string;
}

interface FilterRule {
  logic?: 'and' | 'or';
  group?: string; // 分组名，如 filter_conditions / search_conditions
  rules?: FilterRule[]; // 递归子规则
  expressions?: FilterExpression[];
}
```

一个典型的搜索模板产出（两个条件 + 一个多字段 OR 组）：

```json
{
  "logic": "and",
  "rules": [
    {
      "logic": "and",
      "group": "filter_conditions",
      "expressions": [{ "field": "status", "op": "eq", "value": ["pending"], "type": "string" }]
    },
    {
      "logic": "and",
      "group": "search_conditions",
      "rules": [
        {
          "logic": "or",
          "group": "search_multifield_keyword",
          "expressions": [
            { "field": "name", "op": "like", "value": ["张"], "type": "string" },
            { "field": "email", "op": "like", "value": ["张"], "type": "string" }
          ]
        }
      ]
    }
  ]
}
```

### 2.4 排序契约

```ts
interface DataStoreSorting {
  field: string; // 列 dataIndex，不是列 name
  order: 'asc' | 'desc';
}
```

`useTableStorePage` 的映射逻辑（`hooks/useTableStorePage.ts:268-277`）：

```ts
const column = state.columns.find((col) => col.name === sort.columnName);
const field = column?.dataIndex || sort.columnName;
sorting.push({ field, order: sort.order });
```

因此：

- 列必须声明 `sortable: true`，否则点击不会进入 `sortState`；
- `dataIndex` 就是后端收到的 `sorting[0].field`，**后端应做字段白名单**，不要直接拼接 SQL；
- 当前实现取 `sorting[0]` 作为主排序（由 `useTableStorePage` 单列状态决定），后端可追加稳定的 tie-breaker（如 `id DESC`）。

### 2.5 与 `@easbot/types` 的 PageParams / PageResult

```ts
interface PageParams {
  autoCount?: boolean;
  pageNo: number;
  pageSize: number;
}
interface PageResult<T> {
  list: T[];
  pageNo: number;
  pageSize: number;
  total?: number;
}
```

映射关系：

| 层次         | 请求                                          | 响应                                                |
| ------------ | --------------------------------------------- | --------------------------------------------------- |
| UI 内部      | `DataStorePage`                               | `DataStorePage.list / total`                        |
| fetcher 入参 | `TableFetchParams`                            | —                                                   |
| fetcher 返回 | —                                             | `TableFetchResult`                                  |
| 业务后端     | `PageParams + sorting + filter + params`      | `PageResult<T>`                                     |
| 组件库桥接   | fetcher 里把 `TableFetchParams` 转成后端 body | fetcher 里把 `PageResult` 解包成 `TableFetchResult` |

### 2.6 列与搜索模板

```ts
interface TableColumn {
  name: string;                 // 列唯一标识，排序状态里的 columnName
  title: string;
  dataIndex: string;            // 后端字段：排序/过滤都用它
  type?/dataType?/dateType?;    // 渲染与编辑器路由
  sortable?/filterable?/onSort?/onFilter?/filterOp?;
  options?; render?; editConfig?; width?/fixed?/align?/visible?;
}

interface SearchFieldConfig {
  name: string;                 // 唯一标识
  dataIndex?: string[];         // 一个条件可查多字段（内部 OR）
  label: string;
  type?: 'text'|'select'|'date'|'date-range'|'number'|'boolean'|'range'|'combobox';
  op?: FilterOperator;          // 默认按类型推断：text→like、range→between
  dataType?: DataType;
  options?: Array<{ label: string; value: string }>;
  minWidth?; placeholder?; editRender?;
}
```

`SearchConfig`（`types/base.ts:1086-1121`）关键开关：

| 字段                                                                  | 作用                                                            |
| --------------------------------------------------------------------- | --------------------------------------------------------------- |
| `show`                                                                | 是否渲染搜索面板                                                |
| `autoSearch`                                                          | `true` 时字段 onChange 即提交；`false` 时显示搜索/重置按钮      |
| `filterMultiple`                                                      | `true` 时强制所有字段用 Toggle 多选模式，不渲染搜索按钮         |
| `mode`                                                                | `grid`（默认）/ `list`；grid 用 `repeat(auto-fit, minmax(...))` |
| `collapsible` / `defaultCollapsed`                                    | 折叠能力                                                        |
| `fields`                                                              | 声明式字段模板，是「查询模板」的真源                            |
| `onSearchChange` / `onGlobalSearchChange` / `onSearchConditionChange` | 需要旁路时观察状态，通常不需要                                  |

> 根入口未单独导出 `SearchConfig`；需要类型时写 `NonNullable<AdvancedTableProps['search']>` 或 `NonNullable<TableConfig['search']>`。

### 2.7 UI 状态 → 网络字段总表

| UI 状态                      | 来源                   | 输出字段                        | 消费者         |
| ---------------------------- | ---------------------- | ------------------------------- | -------------- |
| `pagination.pageNo/pageSize` | 分页器                 | `pageNo` / `pageSize`           | fetcher        |
| `sortState.columnName/order` | 列头排序               | `sorting[0].{field,order}`      | fetcher → 后端 |
| `filterState`                | 列头筛选               | `filter.rules[0].expressions[]` | fetcher → 后端 |
| `searchState`                | 搜索模板               | `filter.rules[1].rules[]`       | fetcher → 后端 |
| `BusinessQueryParams` 额外键 | `submitParams(custom)` | `params`                        | fetcher → 后端 |
| 后端 `total`                 | 响应                   | `pagination.total`              | 分页器         |

---

## 3. 交互参数生命周期

### 3.1 状态收集

`useTableStorePage`（`hooks/useTableStorePage.ts`）从 `TableContext` 读四个状态：

```ts
const { pagination, sort, filter, search } = currentParams;
```

### 3.2 防抖与变化检测

- 默认 `storePage.debounceDelay = 300`（`TableContext.tsx:370`）。
- 变化检测只比较 `pageNo / pageSize / reloadTrigger`，**忽略 `total`** —— 避免后端回写 total 触发二次请求。
- 查询条件变化时清空选择与展开（`dataMode.clearSelectedOnPagination` 默认 `true`）。
- 分页/排序/搜索条件变更会重置到第 1 页。

### 3.3 `toDataStorePageSchema()` 产出

```ts
{
  pageNo: pagination?.pageNo || 1,
  pageSize: pagination?.pageSize || 20,   // 注意：此处是 20，不是 schema 默认的 10
  sorting: [{ field: 'createdAt', order: 'desc' }] | undefined,
  filter: {
    logic: 'and',
    rules: [
      { logic: 'and', group: 'filter_conditions', expressions: [...] },
      { logic: 'and', group: 'search_conditions', rules: [...] },
    ],
  } | undefined,
  params: { ...额外业务参数 } | undefined,
  autoCount: true,
}
```

类型收敛规则：`DataType.number` → `FilterDataType 'double'`；其余同名透传。

### 3.4 `toFetchParams()` 精简

`store/tableDataSource.ts:248-256`：

```ts
return { pageNo, pageSize, sorting, filter, params };
// 剔除 list / total / fields / context / autoCount
```

### 3.5 请求与回写

```text
fetcher(params, { signal })
  → TableFetchResult
  → setState({ data: result.list ?? [], total: result.total, loading: false })
  → actions.setData / setLoading / setError / updatePagination({ total })
```

`total` 回写是关键：不回写时分页器总数恒为 0。

### 3.6 `refresh()` 与 `submitParams()`

```ts
interface UseTableRemoteDataReturn {
  data: Array<Record<string, unknown>>;
  loading: boolean;
  error: string | null;
  total: number;
  refresh: () => Promise<void>; // 复用上次查询条件
  submitParams: (custom?: Partial<BusinessQueryParams>) => Promise<void>; // 手动提交
}
```

- 删除/审批成功后调用 `refresh()`：用户当前页码与筛选条件不变。
- 需要注入一次性参数（如「只看我负责的」）时用 `submitParams({ ... })`。

### 3.7 竞态与 AbortSignal

`createTableDataSource`（`store/tableDataSource.ts:144-216`）：

1. 每次请求 `++requestSeq` 并 `abortController?.abort()` 取消上一次在途请求；
2. 请求参数先落地 `lastParams`，保证 `reload()` 复用；
3. 响应回来时 `seq !== requestSeq` → 丢弃；
4. 主动中止的异常一律忽略，不写 error；
5. 卸载时 `destroy()` 中止在途请求并清理监听器。

**fetcher 必须把 `context.signal` 传给底层 HTTP 客户端**，否则取消语义失效。

---

## 4. 分页

### 4.1 配置

```tsx
<AdvancedTable
  config={{
    paginable: true,
    pagination: {
      show: true, // ⚠️ 唯一显隐开关；写 showPagination 无效
      pageNo: 1,
      pageSize: 20,
      showSizeChanger: true,
      showQuickJumper: true,
      showTotal: true,
    },
    dataMode: { pagination: 'remote' },
  }}
/>
```

### 4.2 本地分页

```tsx
<AdvancedTable
  data={rows}
  columns={columns}
  config={{
    dataMode: { pagination: 'local', sort: 'local', filter: 'local', search: 'local' },
    pagination: { show: true, pageSize: 10 },
  }}
/>
```

### 4.3 远端分页 + POST page（完整可复制）

```tsx
import {
  AdvancedTable,
  TableProvider,
  useTableContext,
  useTableRemoteData,
  type TableColumn,
  type TableConfig,
  type TableFetcher,
} from '@easbot/ui';

const columns: TableColumn[] = [
  { name: 'name', title: '名称', dataIndex: 'name', sortable: true },
  { name: 'status', title: '状态', dataIndex: 'status', filterable: true },
];

const config: TableConfig = {
  tableId: 'user-table',
  rowKey: 'id',
  searchable: true,
  sortable: true,
  filterable: true,
  pagination: { show: true, pageNo: 1, pageSize: 20, showTotal: true },
  dataMode: { sort: 'remote', filter: 'remote', search: 'remote', pagination: 'remote' },
};

// fetcher 是唯一 HTTP 出口：params 可直接作为 POST body
const fetcher: TableFetcher = async (params, context) => {
  const response = await fetch('/api/users/page', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...params, autoCount: true }),
    signal: context?.signal,
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);

  const envelope = (await response.json()) as {
    code: number;
    msg?: string;
    data?: {
      list?: Array<Record<string, unknown>>;
      total?: number;
      pageNo?: number;
      pageSize?: number;
    };
  };
  if (envelope.code !== 0) throw new Error(envelope.msg ?? 'business error');

  // 解包成 TableFetchResult
  return {
    list: envelope.data?.list ?? [],
    total: envelope.data?.total,
    pageNo: envelope.data?.pageNo,
    pageSize: envelope.data?.pageSize,
  };
};

function UserTableBody() {
  const context = useTableContext();
  const { loading, error } = useTableRemoteData(context, { fetcher, defaultPageSize: 20 });
  return <AdvancedTable columns={columns} config={config} loading={loading} error={error} />;
}

export function UserTable() {
  return (
    <TableProvider columns={columns} config={config}>
      <UserTableBody />
    </TableProvider>
  );
}
```

> `useTableRemoteData` **必须在 `TableProvider` 内部**调用。若直接 `<AdvancedTable />` 而不外包 Provider，组件会自建 Context，但外部拿不到 Hook。

### 4.4 `autoCount` 与 `total`

| 场景               | 后端行为                              | fetcher 处理                         |
| ------------------ | ------------------------------------- | ------------------------------------ |
| 总数必须显示       | 后端 `autoCount=true` 时算 `COUNT(*)` | 返回 `total`                         |
| 大表只想上拉加载   | `autoCount=false`                     | 返回 `total: undefined` 或沿用上次值 |
| 后端不认 autoCount | —                                     | 自行追加 `autoCount: true` 到 body   |

### 4.5 分页常见坑

- `pagination.show` 是唯一显隐开关；`showPagination` 无效。
- `TableProvider` 初始 `pageSize` 默认 10，`toDataStorePageSchema` 的兜底是 20 —— 显式设置 `pagination.pageSize` 消除歧义。
- 后端回写 `pageNo/pageSize` 与请求不一致时，fetcher 应如实返回，Hook 以 `total` 回写为准。
- 不要在 `total` 变化后手动再调用 `refresh()`，Hook 已自动回写。

---

## 5. 排序

### 5.1 列声明

```tsx
const columns: TableColumn[] = [
  { name: 'createdAt', title: '创建时间', dataIndex: 'createdAt', sortable: true },
  { name: 'amount', title: '金额', dataIndex: 'amount', sortable: true },
  { name: 'summary', title: '摘要', dataIndex: 'payload' }, // 不可排序
];
```

### 5.2 请求样例

```json
{
  "pageNo": 1,
  "pageSize": 20,
  "sorting": [{ "field": "createdAt", "order": "desc" }],
  "autoCount": true
}
```

### 5.3 后端白名单参考实现

```ts
const SORTABLE = {
  createdAt: 'created_at',
  amount: 'amount',
  status: 'status',
} as const;

const first = input.sorting?.[0];
const order =
  first && SORTABLE[first.field as keyof typeof SORTABLE]
    ? ` ORDER BY ${SORTABLE[first.field as keyof typeof SORTABLE]} ${first.order === 'asc' ? 'ASC' : 'DESC'}, id DESC`
    : ' ORDER BY created_at DESC, id DESC';
```

要点：

- 只按 `dataIndex` 白名单映射，未知字段一律走默认排序；
- 追加稳定 tie-breaker（如 `id DESC`）避免分页漂移；
- 不要把 `sorting[0].field` 直接拼进 SQL。

### 5.4 排序与分页联动

排序条件变化会重置到第 1 页；`RefreshPlugin` 默认 `resetToFirstPage: false, keepFilters: true, keepSorting: true`（`plugins/RefreshPlugin.tsx:67-72`），如需强制回首页要在插件配置里覆盖。

---

## 6. 筛选与查询模板

### 6.1 三种搜索模式

| 模式        | 配置                                       | 交互                                        |
| ----------- | ------------------------------------------ | ------------------------------------------- |
| 传统表单    | `autoSearch: false, filterMultiple: false` | 填完点「搜索 / 重置」                       |
| 即时搜索    | `autoSearch: true`                         | 字段 onChange 即提交（300ms 防抖）          |
| Toggle 多选 | `filterMultiple: true`                     | 每字段一个 Toggle，自动提交，不渲染搜索按钮 |

`SearchPanel` 按 `filterMultiple → autoSearch → 传统` 的优先级选择渲染器（`organisms/SearchPanel.tsx:26-39`）。

### 6.2 字段声明示例

```tsx
import type { AdvancedTableProps } from '@easbot/ui';

type SearchConfigView = NonNullable<AdvancedTableProps['search']>;

const search: SearchConfigView = {
  show: true,
  autoSearch: false,
  collapsible: true,
  mode: 'grid',
  fields: [
    { name: 'keyword', dataIndex: ['name', 'email'], label: '关键词', type: 'text', op: 'like' },
    {
      name: 'status',
      dataIndex: ['status'],
      label: '状态',
      type: 'select',
      op: 'eq',
      options: [
        { label: '待处理', value: 'pending' },
        { label: '已完成', value: 'done' },
      ],
    },
    { name: 'amount', dataIndex: ['amount'], label: '金额区间', type: 'range', dataType: 'number' },
    {
      name: 'createdAt',
      dataIndex: ['createdAt'],
      label: '创建时间',
      type: 'date-range',
      op: 'between',
    },
  ],
};
```

### 6.3 `SearchPanel` 归一化规则

`organisms/SearchPanel.tsx:80-124`：

1. 空值 → 移除该字段的 `SearchCondition`；
2. `type: 'range'` 且数值/日期类型 → 操作符自动改为 `between`；
3. 值统一归一化为数组；
4. 区间大小颠倒时自动交换，保证 `[min, max]`；
5. 写入 `searchState[fieldName] = { field: dataIndex, operator, value, type }`。

### 6.4 多字段 OR

`dataIndex: ['name', 'email']` 会生成：

```json
{
  "logic": "or",
  "group": "search_multifield_keyword",
  "expressions": [
    { "field": "name", "op": "like", "value": ["张"], "type": "string" },
    { "field": "email", "op": "like", "value": ["张"], "type": "string" }
  ]
}
```

### 6.5 后端解释 FilterRule 的参考实现

```ts
const FILTER_COLUMNS: Record<string, string> = {
  id: 'id',
  status: 'status',
  kind: 'kind',
  createdAt: 'created_at',
  isHandled: 'is_handled',
  gatewayPushed: 'gateway_pushed',
};
const BOOLEAN_COLUMNS = new Set(['is_handled', 'gateway_pushed']);

function compile(rule: unknown): { sql: string; params: unknown[] } | null {
  if (!rule || typeof rule !== 'object') return null;
  const source = rule as Record<string, unknown>;
  const parts: string[] = [];
  const values: unknown[] = [];

  for (const raw of (source.expressions as Array<Record<string, unknown>> | undefined) ?? []) {
    const column = FILTER_COLUMNS[String(raw.field)];
    if (!column) continue; // 白名单：未知字段静默忽略
    const op = String(raw.op ?? 'eq');
    const value = Array.isArray(raw.value) ? raw.value : [];
    const normalized = value.map((v) =>
      BOOLEAN_COLUMNS.has(column) ? (v === true || v === 'true' ? 1 : 0) : v,
    );
    const [first, second] = normalized;

    if (op === 'eq' || op === 'ne' || op === 'gt' || op === 'ge' || op === 'lt' || op === 'le') {
      if (first === undefined) continue;
      const symbol =
        op === 'ne'
          ? '<>'
          : op === 'gt'
            ? '>'
            : op === 'ge'
              ? '>='
              : op === 'lt'
                ? '<'
                : op === 'le'
                  ? '<='
                  : '=';
      parts.push(`${column} ${symbol} ?`);
      values.push(first);
    } else if (op === 'like' || op === 'startwith' || op === 'endwith') {
      if (first === undefined) continue;
      const text = String(first);
      const pattern = op === 'startwith' ? `${text}%` : op === 'endwith' ? `%${text}` : `%${text}%`;
      parts.push(`${column} LIKE ?`);
      values.push(pattern);
    } else if (op === 'in' || op === 'notin') {
      if (!normalized.length) continue;
      parts.push(
        `${column} ${op === 'notin' ? 'NOT IN' : 'IN'} (${normalized.map(() => '?').join(', ')})`,
      );
      values.push(...normalized);
    } else if (op === 'between' || op === 'notbetween') {
      if (first === undefined || second === undefined) continue;
      parts.push(`${column} ${op === 'notbetween' ? 'NOT BETWEEN' : 'BETWEEN'} ? AND ?`);
      values.push(first, second);
    } else if (op === 'isnull' || op === 'isnotnull') {
      parts.push(`${column} IS ${op === 'isnull' ? '' : 'NOT '}NULL`);
    }
  }

  for (const nested of (source.rules as unknown[] | undefined) ?? []) {
    const compiled = compile(nested);
    if (compiled) {
      parts.push(`(${compiled.sql})`);
      values.push(...compiled.params);
    }
  }

  return parts.length
    ? { sql: parts.join(source.logic === 'or' ? ' OR ' : ' AND '), params: values }
    : null;
}
```

核心原则与排序一致：**白名单字段 + 参数化值 + 未知规则静默忽略**，这样前端查询模板可以自由演进而不影响后端安全。

### 6.6 与列头筛选的关系

- 列头筛选由 `filterable: true` + 列 `filterable/filterOp` 产生 `filterState`；
- 搜索模板由 `searchable: true` + `SearchConfig.fields` 产生 `searchState`；
- 两者最终合并进同一个 `FilterRule` 树（filter 组 + search 组），后端无需区分来源。

---

## 7. 事件系统

### 7.1 两种注册方式

```tsx
// 方式 A：Hook 注册（推荐在组件内）
import { useTableContext, useTableEventActions } from '@easbot/ui';

function DeleteListener() {
  const context = useTableContext();
  const { onAction } = useTableEventActions(context);
  useEffect(() => {
    return onAction('table-row-delete', async (event) => {
      await api.deleteProduct(String(event.record?.id));
      // 表格数据在远端 → refresh()；本地 → actions.removeItem(rowKey)
    });
  }, [onAction]);
  return null;
}
```

```tsx
// 方式 B：声明式注册（TableConfig.eventListeners）
config={{
  eventListeners: {
    batchDelete: {
      actionKey: 'table-delete',
      handler: async (event) => { await api.batchDelete(event.payload?.rows ?? []); },
      options: { debounce: 200 },
    },
  },
}}
```

`onAction` 签名（`hooks/useTableEventActions.ts:159-164`）：

```ts
onAction<T extends ActionEventData = ActionEventData>(
  actionKey: string,
  handler: (data: T, context: TableContextValue, action?: ActionConfig) => Promise<unknown> | unknown,
  options?: ActionListenerOptions,
): () => void;
```

`ActionListenerOptions`：`once` / `priority`（越小越先）/ `condition(data, context, action?)` / `debounce` / `throttle`。

### 7.2 内置事件 key 全表

定义真源：`src/models/table.ts`。

| 层级          | key                                                                                                                                                                                                                 |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 表格级（13）  | `table-refresh`、`table-add`、`table-delete`、`table-export`、`table-sort`、`table-search`、`table-columnSetting`、`table-filter`、`table-reset`、`table-import`、`table-print`、`table-fullscreen`、`table-custom` |
| 列级（3）     | `table-column-sort`、`table-column-filter`、`table-column-custom`                                                                                                                                                   |
| 单元格级（3） | `table-cell-copy`、`table-cell-edit`、`table-cell-custom`                                                                                                                                                           |
| 行级（7）     | `table-row-edit`、`table-row-delete`、`table-row-view`、`table-row-copy`、`table-row-move`、`table-row-enable`、`table-row-custom`                                                                                  |

> Storybook 的 `FullFeatured` 监听了其中 18 个；对象 key 写作 `'table-column-toggle'` 但实际发射的是 `actionKey: 'table-columnSetting'`（`AdvancedTable.stories.tsx:877-881`），注册时以 `actionKey` 为准。

### 7.3 `ActionEventData`

```ts
interface ActionEventData {
  record?: Record<string, any>; // 行操作
  selectedRows?: Record<string, any>[]; // 表格级批量操作
  rowIndex?: number;
  originalEvent?: React.MouseEvent;
  payload?: any; // 插件自定义负载（如 delete 的 rows/count/rowKey）
  timestamp?: number;
  source?: 'plugin' | 'user' | 'system';
  interactionType?:
    'confirm' | 'prompt' | 'dialog' | 'modal' | 'drawer' | 'menu' | 'page' | 'direct' | 'custom';
  hardDelete?: boolean; // 删除插件
  result?: { success: boolean; data?: any; error?: Error | string };
}
```

### 7.4 删除 / 批量删除配方

```tsx
const { onAction } = useTableEventActions(context);

useEffect(() => {
  const off1 = onAction('table-row-delete', async (event) => {
    const ok = await api.deleteProduct(String(event.record?.id));
    return { success: ok };
  });
  const off2 = onAction('table-delete', async (event) => {
    const rows = (event.payload?.rows ?? []) as Array<Record<string, unknown>>;
    await api.batchDelete(rows.map((row) => row['id']));
    await remote.refresh();
    return { success: true };
  });
  return () => {
    off1();
    off2();
  };
}, [onAction, remote.refresh]);
```

**组件库不删数据**：`BatchDeletePlugin` 有 `onDelete` 就调用它，否则只打日志；随后只 `emitAction('table-delete', ...)`（`plugins/BatchDeletePlugin.tsx:116-153`）。`DeleteRowPlugin` 同理（`plugins/row/DeleteRowPlugin.tsx:116-150`）。插件目录内对 `removeItem/updateItem/addItem/setData` 的调用为 0。

### 7.5 Action 交互模型

`ActionConfig.interaction.type` 9 种：

```ts
'confirm' | 'prompt' | 'modal' | 'drawer' | 'dialog' | 'menu' | 'page' | 'direct' | 'custom';
```

配套子配置：`confirm{title,content,okText,cancelText,danger}`、`prompt{...}`、`modal/drawer{component,props,width,placement}`、`menu{items}`、`page{url,urlGenerator,target}`、`custom{handler}`，另有 `preCheck` / `postProcess`。

删除类插件自带 `AlertDialog` 二次确认（`showConfirm/confirmTitle/confirmContent/hardDelete`），不需要消费方重复实现确认框。

---

## 8. 插件系统

### 8.1 开关与默认插件

- 总开关：`config.pluginable`（`TableContext` 默认 `false`；`AdvancedTable.defaultConfig` 默认 `true`）。
- `useTablePlugin` 默认注册 **17 个**插件（`src/ui/table/hooks/useTablePlugin.ts:20-44`；`moveRow` 被注释，未纳入）。
- 单独关闭某插件：`config.plugin.config[pluginId] = { enabled: false }`（注意字段名是 `enabled`，不是 `enable`）。

### 8.2 18 个内置插件清单

| 插件（id）                             | 贡献点                                   | 关键配置                                                                                       |
| -------------------------------------- | ---------------------------------------- | ---------------------------------------------------------------------------------------------- |
| ExportPlugin（`export`）               | `TOOLBAR_RIGHT`                          | `formats`、`filename`、`includeHeaders`、`csvSeparator`、`customHeaders`                       |
| PrintPlugin（`print`）                 | `TOOLBAR_RIGHT`                          | `title`、`orientation`、`paperSize`、`printSelectedOnly`                                       |
| RefreshPlugin（`refresh`）             | `TOOLBAR_RIGHT`                          | `autoRefreshInterval`、`showLastRefreshTime`、`resetToFirstPage`、`keepFilters`、`keepSorting` |
| FullscreenPlugin（`fullscreen`）       | `TOOLBAR_RIGHT`                          | `title`、`zIndex`                                                                              |
| ColumnManagerPlugin（`columnManager`） | `TOOLBAR_RIGHT`                          | `allowDragSort`、`allowReset`、`defaultHiddenColumns`                                          |
| AddPlugin（`add`）                     | `TOOLBAR_LEFT`                           | `defaultRowData`、`position`、`autoEdit`、`mode`、`onAdd`、`onAddSuccess/Error`                |
| BatchDeletePlugin（`batchDelete`）     | `TOOLBAR_LEFT`                           | `showConfirm`、`confirm*`、`hardDelete`、`onDelete`                                            |
| ImportPlugin（`import`）               | `TOOLBAR_LEFT`                           | `acceptedFormats`、`maxFileSize`、`mode`                                                       |
| EditRowPlugin（`editRow`）             | `ROW_ACTIONS` + `ROW_CONTEXT_MENU`       | `mode`、`side`、`layout`、`excludeFields/includeFields`、`onEditSuccess/Error`                 |
| DeleteRowPlugin（`deleteRow`）         | `ROW_ACTIONS` + `ROW_CONTEXT_MENU`       | `showConfirm`、`confirm*`、`hardDelete`、`onDelete`                                            |
| ViewRowPlugin（`viewRow`）             | `ROW_ACTIONS`                            | `mode`、`side`                                                                                 |
| CopyRowPlugin（`copyRow`）             | `ROW_ACTIONS`                            | `copyMode`、`copyFormat`                                                                       |
| MoveRowPlugin（`moveRow`）             | `ROW_ACTIONS`                            | 默认未注册                                                                                     |
| ToggleEnableRowPlugin（`toggle-row`）  | `ROW_CONTEXT_MENU`                       | `statusField`、`enabledValue`、`disabledValue`                                                 |
| SortPlugin（`column-sort`）            | `COLUMN_HEADER`                          | `enabled`、`priority`；显示还需 `config.sortable && column.sortable`                           |
| FilterPlugin（`column-filter`）        | `COLUMN_HEADER`                          | `enabled`、`priority`；显示还需 `config.filterable && column.filterable`                       |
| CellCopyPlugin（`cellCopy`）           | `ROW_CONTEXT_MENU` + `CELL_CONTEXT_MENU` | `excludeColumns`                                                                               |
| CellEditPlugin（`cellEdit`）           | `CELL_CONTEXT_MENU`                      | `excludeColumns`、`readOnlyColumns`                                                            |

贡献点常量（`types/hooks.ts:126-157`）：`TOOLBAR_LEFT/RIGHT`、`TOOLBAR`、`SEARCH_PANEL`、`TABLE_HEADER/FOOTER`、`ROW_ACTIONS`、`ROW_CONTEXT_MENU`、`COLUMN_ACTIONS/HEADER/FOOTER`、`CELL_CONTENT/OVERLAY/CONTEXT_MENU/ACTIONS`。

### 8.3 关闭默认插件：消费方自接管行点击 / Detail

`AdvancedTable` 默认打开 `selectable / pluginable / toolbarable / searchable / sortable / filterable / resizeable / cacheable / persistable`。如果业务只需要「行点击 → 自己的 Sheet/Dialog 展示 Detail」，应显式关闭其余开关：

```tsx
const config: TableConfig = {
  tableId: 'outbox',
  rowKey: 'id',
  clickable: true,
  selectable: false,
  pluginable: false, // 关全部插件（Add/Delete/Export/Refresh/行操作…）
  toolbarable: false,
  statusBarable: false,
  rowActionable: false,
  contextMenuable: false,
  columnHeaderActionable: false,
  expandable: false,
  resizeable: false,
  filterable: false, // 查询模板已覆盖筛选需求
  virtualizable: false,
  cacheable: false,
  persistable: false,
  searchable: true, // 保留查询模板
  sortable: true, // 保留列排序
  paginable: true,
  fillContainer: true,
  pagination: { show: true, pageNo: 1, pageSize: 10, showTotal: true },
  dataMode: { sort: 'remote', filter: 'remote', search: 'remote', pagination: 'remote' },
};

<AdvancedTable
  columns={columns}
  search={search}
  config={config}
  loading={remote.loading}
  error={remote.error}
  onRowClick={(row) => openDetail(row)}
/>;
```

> 行操作列 / 右键菜单 / 列头操作在 `TableProvider` 默认值本来就是 `false`；显式写出仅为防 `AdvancedTable` 默认值回灌。

### 8.4 自定义插件

```ts
import type { TablePlugin } from '@easbot/ui';

const auditPlugin: TablePlugin = {
  id: 'audit',
  name: '审计',
  position: 'ROW_ACTIONS',
  init(context) { /* 订阅、准备资源 */ },
  execute(context, action) { /* 发事件、调业务回调 */ },
  destroy() { /* 清理 */ },
};

// 注册
config={{
  pluginable: true,
  plugin: {
    plugins: [auditPlugin],
    config: { export: { formats: ['csv'] }, deleteRow: { enabled: false } },
  },
}}
```

生命周期是 `init` / `destroy`（**不是** `install` / `uninstall`）。

---

## 9. 场景配方

### 9.1 只读详情型（行点击 + Detail，零插件）

真实实现：`packages/easwork-web/src/components/views/outbox-view.tsx`（easwork 仓库）。

```tsx
function DetailTable({ client }: { client: EasworkClient }) {
  const context = useTableContext();
  const clientRef = useRef(client);
  clientRef.current = client;

  // fetcher 必须稳定：useTableRemoteData 内部数据源只创建一次
  const fetcher = useMemo<TableFetcher>(
    () => (params, requestContext) =>
      createOutboxFetcher(clientRef.current)(params, requestContext),
    [],
  );
  const remote = useTableRemoteData(context, { fetcher, defaultPageSize: 10 });
  const [selected, setSelected] = useState<Record<string, unknown> | undefined>();

  return (
    <>
      <AdvancedTable
        columns={columns}
        search={search}
        config={READ_ONLY_CONFIG} // §8.3 的配置
        loading={remote.loading}
        error={remote.error}
        onRowClick={(row) => setSelected(row)}
      />
      <Sheet open={selected !== undefined} onOpenChange={(open) => !open && setSelected(undefined)}>
        {/* easwork 自己渲染详情、审批按钮、标记已处理 */}
      </Sheet>
    </>
  );
}
```

特征：

- 不注册任何 `onAction` 监听器；
- 不使用 `rowAction` / 移除插件；
- 状态回写（已读 / 已处理）由业务自己的 API 完成后调用 `remote.refresh()`。

### 9.2 远程分页 + 查询模板 + 排序

见 §4.3 完整示例；关键点：

- `dataMode` 四项全 `'remote'`；
- fetcher 把 `params` 原样 POST；
- 后端白名单解释 `sorting` 与 `filter`；
- 后端返回 `PageResult`，fetcher 解包成 `TableFetchResult`。

### 9.3 本地全功能

```tsx
<AdvancedTable
  data={rows}
  columns={columns}
  config={{
    selectable: false,
    pluginable: false,
    sortable: true,
    filterable: true,
    searchable: true,
    toolbarable: false,
    dataMode: { sort: 'local', filter: 'local', search: 'local', pagination: 'local' },
    pagination: { show: true, pageSize: 10 },
  }}
/>
```

本地模式下所有交互在内存中完成，不需要 `useTableRemoteData`。

### 9.4 行删除 / 批量删除

```tsx
config={{
  pluginable: true,
  selectable: true,
  toolbar: { show: true, left: ['batchDelete'], right: ['refresh'] },
  plugin: {
    config: {
      batchDelete: { onDelete: async (rows) => api.batchDelete(rows), hardDelete: false },
      deleteRow: { onDelete: async (row) => api.delete(String(row.id)) },
    },
  },
}}
```

消费方仍需在 `onAction('table-delete' / 'table-row-delete')` 中调用 `refresh()`；插件本身不更新数据。

### 9.5 编辑（弹窗 / 抽屉 / 单元格）

- 行编辑：`EditRowPlugin` 支持 `mode: 'dialog'|'drawer'|'sheet'|'page'`，通过列 `editConfig` 驱动 `field-generator` 渲染字段；
- 单元格编辑：`CellEditPlugin` + 列 `editable: true`；
- 保存后调 `onEditSuccess` 或监听 `table-row-edit`，再 `refresh()`。

字段生成器路由顺序：`editConfig.type → fieldConfig.type → dataType`，覆盖 text / textarea / number / range / boolean / date（6 种 `dateType`）/ enum / list / object / file / image。

### 9.6 卡片视图 / 虚拟滚动

```tsx
// 卡片视图
config={{ displayMode: 'card', card: { layout: 'grid', columns: 'auto', gap: 16, titleField: 'name' } }}

// 虚拟滚动
config={{ displayMode: 'virtual', virtualizable: true, virtualization: { itemHeight: 40, overscan: 5 } }}
```

Storybook 参考：`TableCardView.stories.tsx`、`AdvancedTable.stories.tsx:476 VirtualScrolling`。

### 9.7 导入导出 / 打印 / 全屏 / 列管理

全部走 `toolbar` + 插件配置：

```tsx
config={{
  toolbarable: true,
  toolbar: { show: true, right: ['export', 'print', 'refresh', 'fullscreen', 'columnManager'] },
  plugin: {
    config: {
      export: { formats: ['csv', 'xlsx'], filename: 'orders' },
      print: { title: '订单列表', printSelectedOnly: false },
      refresh: { resetToFirstPage: false, keepFilters: true, keepSorting: true },
    },
  },
}}
```

### 9.8 场景 → 配置速查表

| 场景                       | `dataMode` | `searchable` | `pluginable`           | `selectable` | 数据源                           |
| -------------------------- | ---------- | ------------ | ---------------------- | ------------ | -------------------------------- |
| 只读详情（easwork outbox） | 全 remote  | ✅           | ❌                     | ❌           | `useTableRemoteData` + POST page |
| 远程管理列表               | 全 remote  | ✅           | ✅                     | ✅           | `useTableRemoteData`             |
| 本地小数据集               | 全 local   | ✅/❌        | ✅/❌                  | ✅/❌        | `data` prop                      |
| 只读展示                   | 全 local   | ❌           | ❌                     | ❌           | `data` prop                      |
| 可编辑列表                 | 全 remote  | ✅           | ✅（editRow/cellEdit） | ❌           | `useTableRemoteData`             |

---

## 10. Storybook 示例索引

路径前缀：`src/ui/table/examples/__tests__/`。

| 文件                                  | 演示场景                                                                                                                                                                     |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AdvancedTable.stories.tsx`           | WithToolbar / WithSearchPanel / WithPlugins / VirtualScrolling / WithPagination / WithExpansion / SearchTraditionalMode / SearchToggleMode / FullFeatured（18 个事件监听器） |
| `EnhancedTable.stories.tsx`           | WithSelection / WithSorting / WithFiltering / WithExpansion / WithResizing / WithVirtualization / FullFeatured / Interactive                                                 |
| `BaseTable.stories.tsx`               | Loading / Empty / ErrorState / Selectable / Sorting / Filtering / Expansion / 样式变体                                                                                       |
| `CompleteFilterExample.stories.tsx`   | 全类型筛选（like / in / between）、交互式筛选                                                                                                                                |
| `TableCardView.stories.tsx`           | 卡片网格 / 列表布局 / 自定义卡片 / 空态                                                                                                                                      |
| `TableEditFieldStories.stories.tsx`   | 单元格编辑 / 行编辑 Dialog / Drawer / 校验                                                                                                                                   |
| `FieldGeneratorStories.stories.tsx`   | text / textarea / number / range / boolean / date / enum / list / object 全字段渲染                                                                                          |
| `TableDateComponents.stories.tsx`     | 6 种日期组件与月年选择                                                                                                                                                       |
| `CellValueDataTypes.stories.tsx`      | 数字 / 日期 / Tag / List / 特殊值渲染                                                                                                                                        |
| `AtomicTableExample.stories.tsx`      | 原子组合 / RemoteDelete / Minimal                                                                                                                                            |
| `SchemaCompatibleExample.stories.tsx` | schema 列定义 / 固定列 / 动态列                                                                                                                                              |

> 这些 story 使用的是**本地 mock 数据**；远程 fetcher 的范例以本文 §4.3 与 `docs/components/table/table-hooks.md` 的远端数据源章节为准。

---

## 11. 常见坑与排错清单

| 现象                        | 原因                                                           | 修正                                                     |
| --------------------------- | -------------------------------------------------------------- | -------------------------------------------------------- |
| 表格空白、分页总数 0        | `fetcher` 没返回 `total`                                       | 后端返回 `total`，fetcher 解包                           |
| 分页器不显示                | 写了 `showPagination`                                          | 改 `pagination.show`                                     |
| 远程请求没触发              | `useTableRemoteData` 在 `TableProvider` 外                     | 移到 Provider 内部                                       |
| 页码变化没请求              | `dataMode.pagination` 不是 `remote`，或 `compareParams` 未覆盖 | 显式设置 `dataMode`                                      |
| 请求重复/数据闪烁           | fetcher 没接 `context.signal`                                  | 把 signal 传给 HTTP 客户端                               |
| 后端收不到 `autoCount`      | `toFetchParams` 不透传                                         | fetcher 里补 `autoCount: true`                           |
| 排序字段不对                | 用了列 `name` 而不是 `dataIndex`                               | 后端按 `dataIndex` 白名单映射                            |
| 过滤条件丢失                | `SearchFieldConfig.dataIndex` 为空                             | 声明 `dataIndex: ['field']`                              |
| TS 报 `SearchConfig` 未导出 | 根入口未单独导出                                               | 用 `NonNullable<AdvancedTableProps['search']>`           |
| 插件开关无效                | 字段名写成 `enable`                                            | 用 `config.plugin.config[id].enabled`                    |
| 关闭插件后又出现工具栏      | `AdvancedTable` 默认 `toolbarable: true`                       | 显式 `toolbarable: false` 或 `toolbar={{ show: false }}` |
| 删除后数据没消失            | 插件只发事件、不删数据                                         | 监听事件 → 调后端 → `refresh()`                          |
| 无限渲染                    | 把 `actions.*` 放进 `useEffect` 依赖                           | 用 `useRef` 持有最新 actions                             |
| 本地模式却发请求            | `dataMode` 默认全 `remote`                                     | 显式设四项为 `'local'`                                   |

---

## 12. API 速查

### 12.1 组件

| 分类               | 导出                                                                                                                                                                                                                                                                                                   |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 形态               | `BaseTable`、`EnhancedTable`、`AdvancedTable`、`TableCardView`、`TableVirtualBody`                                                                                                                                                                                                                     |
| Provider / Context | `TableProvider`、`useTableContext`、`useTableState`、`useTableActions`、`useTableConfig`、`useHasTableContext`、`useTableLogic`、`useTableStateSelectors`                                                                                                                                              |
| 查询/工具栏        | `SearchPanel`、`Toolbar`、`AutoSearchField`、`SearchField`、`SearchFieldRenderer`、`ToggleField`                                                                                                                                                                                                       |
| 编辑               | `EditModal`、`EditForm`、`EditRowModal`                                                                                                                                                                                                                                                                |
| 状态               | `TableEmpty`、`TableError`、`TableLoading`、`StatusBar`                                                                                                                                                                                                                                                |
| 原子               | `TableContainer`、`TableGrid`、`TableHeader`、`TableBody`、`TableRow`、`TableCell`、`TablePagination`、`TableCard`、`RowActionCell`、`RowContextMenu`、`TableColumnFilter`、`TableFixedColumn`、`TableColumnResizer`、`TableSortButton`、`TableRowExpandButton`、`CellValue`、`ColumnHeaderActionCell` |

### 12.2 Hook 与数据源

| 导出                                                     | 作用                                          |
| -------------------------------------------------------- | --------------------------------------------- |
| `useTableRemoteData(context, options)`                   | 远端数据主入口，回写 data/total/loading/error |
| `useTableStorePage(context, options)`                    | 交互状态 → `DataStorePage`                    |
| `useTableEventActions(context)`                          | 事件注册/发射                                 |
| `useTablePagination` / `useTableI18n` / `useTablePlugin` | 分页 / 文案 / 插件                            |
| `createTableDataSource(options)`                         | 无 React 的数据源容器（竞态 + Abort）         |
| `toFetchParams(page)`                                    | `DataStorePage` → `TableFetchParams`          |

### 12.3 类型与常量

`TableColumn`、`TableConfig`、`DataModeConfig`、`SearchConfig`（经 `TableConfig['search']` 派生）、`TableFetchParams`、`TableFetchResult`、`TableFetcher`、`DataStorePage`、`DataStoreSorting`、`FilterRule`、`FilterExpression`、`FilterOperator`、`ActionConfig`、`ActionEventData`、`TablePlugin`、`BUILTIN_PLUGINS`、`defaultColumnPlugins`、`defaultCellPlugins`、`CELL_PLUGINS`。

> 完整导出清单以 `src/ui/table/index.ts:9-77` 及各子模块 `index.ts` 为准。

---

## 13. 版本与漂移说明

- 本文按当前源码（`@easbot/ui` 0.3.x）撰写；`README-Enhanced.md` / `src/ui/table/README.md` 中提到的 `useTableSelection`、`useTableSort`、`VirtualScrollPlugin`、`registerBuiltinPlugins()` 等**已不存在**，请以本文和源码为准。
- `useTableRemoteData` 的签名是 `useTableRemoteData(context, options)`，不是只传 `options`。
- 插件生命周期是 `init` / `destroy`，不是 `install` / `uninstall`。
- `DEFAULT_PLUGINS` 是 17 个（`moveRow` 被注释）；`BUILTIN_PLUGINS` 映射含 18 个键。
- 新增/变更导出、Schema 或 Hook 签名时，MUST 同步更新本文与 `docs/README.md` 的导航。
