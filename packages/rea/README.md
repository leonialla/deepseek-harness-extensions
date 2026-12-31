# rea

连接逆向分析服务并管理分析工具。

内部运行依赖：[rea-resources](../rea-resources/README.md)。

SDK peer 与第三方依赖以 [package.json](package.json) 为准。安装和检查命令见[根 README](../../README.md)。

外部分析工具只在 REA 开启且当前 Agent 具备完全访问权限时进入目录；关闭集成或收回权限后，下一次工具与提示词装配立即读取新的条件。只解析用户提供字节的文件头识别不启动外部进程，可在只读模式下使用。
