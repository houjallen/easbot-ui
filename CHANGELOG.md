# EASBot UI 更新日志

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
