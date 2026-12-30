# security-proxy-local

提供本地代理配置、会话范围路由和 HTTP 调度器实现。默认关闭。

内部运行依赖：[security-proxy](../security-proxy/README.md)。

SDK peer 与第三方依赖以 [package.json](package.json) 为准。安装和检查命令见[根 README](../../README.md)。

当前原版集成只覆盖已接入的 Web 获取与部分本地命令。浏览器、MCP、委派请求和模型 API 不声明全覆盖。
