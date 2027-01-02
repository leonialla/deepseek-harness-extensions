# client-ui-finance

提供余额、费用报表与使用限额的统一设置入口。

账号信息与充值余额合并到通用设置顶部，复用原版账号组件及其刷新、登录、头像和平台页面操作，不建立另一套账号状态。独立的账号导航入口隐藏，原有账号链接自动进入通用设置；详细账单、历史和预算继续位于余额与费用页面。

内部运行依赖：[balance](../balance/README.md)、[client-rpc](../client-rpc/README.md)、[client-ui-balance](../client-ui-balance/README.md)、[client-ui-costs](../client-ui-costs/README.md)、[client-ui-finance-core](../client-ui-finance-core/README.md)、[client-ui-spend-limit](../client-ui-spend-limit/README.md)、[core](../core/README.md)、[spend-limit](../spend-limit/README.md)。

SDK peer 与第三方依赖以 [package.json](package.json) 为准。安装和检查命令见[根 README](../../README.md)。

通用设置顶部的账号摘要在内容宽度充足时并排显示身份与余额，窄窗口纵向排列。账号加载、余额不可用及授权进行中的状态仍由原版组件呈现。
