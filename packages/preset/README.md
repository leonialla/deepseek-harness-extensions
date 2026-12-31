# preset

配置专业模式使用的工具与记忆功能。

内部运行依赖：[memory](../memory/README.md)、[terminal-bash](../terminal-bash/README.md)、[tool-bash](../tool-bash/README.md)、[tool-pwsh](../tool-pwsh/README.md)、[tool-subagent](../tool-subagent/README.md)、[tool-web](../tool-web/README.md)。

SDK peer 与第三方依赖以 [package.json](package.json) 为准。安装和检查命令见[根 README](../../README.md)。

组合时将子代理控制、委派与团队工具交给 tool-subagent 的对应入口。保留原配置，工具拥有者按当前会话状态和实际可用能力生成指导。
