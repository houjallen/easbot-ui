# EASBot UI 更新日志

## 0.4.5

_2026-12-13_

### 🔧 构建/工具

- chore(ui): 新增 Json 组件，提供 JSON 语法高亮、展开折叠、字符串截断功能 ([a5932a4](https://github.com/houjallen/easbot-ui/commit/a5932a4))

## 0.4.3

_2026-11-30_

### ✨ 新功能

- feat(ui): tree 新增节点拖拽与双击回调；combobox/table 修复渲染问题 ([b222a44](https://github.com/houjallen/easbot-ui/commit/b222a44))

### 🔧 构建/工具

- chore(deps): .npmrc 迁移 pnpm 专有设置，registry 切 npmmirror ([f8b91d4](https://github.com/houjallen/easbot-ui/commit/f8b91d4))

## 0.4.2

_2026-11-16_

### 🔧 构建/工具

- chore(spec): css-standard 表格按 prettier 重新对齐 ([d471bce](https://github.com/houjallen/easbot-ui/commit/d471bce))
- chore(scripts): 版本升级后自动提交变更文件并打 tag ([a77bb40](https://github.com/houjallen/easbot-ui/commit/a77bb40))

## 0.4.1

_2026-11-13_

### 🐛 修复

- fix(overlay): 最大化按钮移至 children 之后，修复浮层打开即显示焦点圈 ([f99a6d4](https://github.com/houjallen/easbot-ui/commit/f99a6d4))
- fix(a11y): 焦点指示补 focus-visible:outline-solid，修复焦点圈完全不可见 ([a93b2d4](https://github.com/houjallen/easbot-ui/commit/a93b2d4))
- fix(toggle): 移除裸 bg-transparent，修复选中态底色被消费方未分层 CSS 压制 ([99913b2](https://github.com/houjallen/easbot-ui/commit/99913b2))

### ♻️ 重构

- refactor(cron): CronPicker props 对齐原生 input 等式并串联外部 onBlur ([57e667e](https://github.com/houjallen/easbot-ui/commit/57e667e))

### 🔧 构建/工具

- chore(story): Button Variants story 显式声明 size=args ([3a0fcc1](https://github.com/houjallen/easbot-ui/commit/3a0fcc1))

## 0.4.0

_2026-11-10_

### ✨ 新功能

- feat(cron): 新增 CronPicker cron 表达式编辑器组件 ([5709f60](https://github.com/houjallen/easbot-ui/commit/5709f60))

### 🐛 修复

- fix(icon): default 变体改为继承文本色（currentColor），修复彩色按钮中图标不可见 ([b78f0c3](https://github.com/houjallen/easbot-ui/commit/b78f0c3))
- fix(alert): 图标容器 flex 化消除基线空隙，修复图标偏上不居中 ([1a59d6a](https://github.com/houjallen/easbot-ui/commit/1a59d6a))

## 0.3.37

_2026-11-09_

### 🐛 修复

- fix(alert): 修正为图标居中 ([e0a41c5](https://github.com/houjallen/easbot-ui/commit/e0a41c5))
- fix(build): 发布脚本杜绝「假成功」—— BOM 编码修复 + 发布后 registry 校验 ([5145af1](https://github.com/houjallen/easbot-ui/commit/5145af1))

### 🔧 构建/工具

- chore(build): 移除临时的 publish:diag 诊断脚本 ([21fd713](https://github.com/houjallen/easbot-ui/commit/21fd713))

## 0.3.36

_2026-11-08_

### ✨ 新功能

- feat(locale): 客户端语言解析补读 localStorage，写入改为 cookie + storage 双写 ([1a91c95](https://github.com/houjallen/easbot-ui/commit/1a91c95))

## 0.3.35

_2026-11-08_

### ✨ 新功能

- feat(locale): 客户端语言解析补读 localStorage，写入改为 cookie + storage 双写 ([1a91c95](https://github.com/houjallen/easbot-ui/commit/1a91c95))
- feat(tree): TreeNodeData 新增 statusDotClassName 状态点 ([b6c5857](https://github.com/houjallen/easbot-ui/commit/b6c5857))

## 0.3.33

_2026-11-07_

### 🔧 构建/工具

- chore(ci): 修正bash发布问题 ([e100dd4](https://github.com/houjallen/easbot-ui/commit/e100dd4))
