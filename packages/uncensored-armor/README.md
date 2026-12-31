# uncensored-armor

管理可选系统提示词的启停与旧指令撤销。

内部运行依赖：无。

SDK peer 与第三方依赖以 [package.json](package.json) 为准。安装和检查命令见[根 README](../../README.md)。

独立插件与合集均默认 language: none，不生成旧人格或其他兼容提示词。关闭分支只保留六个自有源的空注册，让原版日志机制撤销旧会话已提交的内容；不读取 tuning、override 或 probe。显式选择 zh/en 才启用旧兼容实现，不属于默认提示词组合。

旧配置 injectPosition: both 按 head 处理，正文仅注入一次；tail 仍可单独选择。尾部空源负责撤销历史重复副本。
