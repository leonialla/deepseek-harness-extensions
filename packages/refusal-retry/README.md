# refusal-retry

在模型拒绝回复时按设置重试。

内部运行依赖：[uncensored-armor](../uncensored-armor/README.md)。

SDK peer 与第三方依赖以 [package.json](package.json) 为准。安装和检查命令见[根 README](../../README.md)。

插件默认 enabled: false，必须显式设置 true 才运行旧兼容重试。旧配置中的 arms 或预算不会自行开启该行为；合集同时将 arms 置空并将预算置零。关闭后不追加引导、不清除历史回答，也不修改推理强度。
