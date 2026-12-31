# spend-limit

管理请求预算、滚动限额与超额暂停。

内部运行依赖：[memory](../memory/README.md)、[web-search](../web-search/README.md)。

SDK peer 与第三方依赖以 [package.json](package.json) 为准。安装和检查命令见[根 README](../../README.md)。

额度恢复时仅发送一份继续通知，要求在当前模式与权限内恢复未完成工作、保留用户的回复语言；该通知不构成计划批准或额外操作授权。
