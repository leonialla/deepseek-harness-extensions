# client-ui-spend-limit

提供使用限额设置、额度状态与超额暂停提示。

内部运行依赖：[client-ui-finance-core](../client-ui-finance-core/README.md)、[spend-limit](../spend-limit/README.md)、[ui-compat](../ui-compat/README.md)。

SDK peer 与第三方依赖以 [package.json](package.json) 为准。安装和检查命令见[根 README](../../README.md)。

偏好行使用与通用设置一致的 13px/20px 标题，分组标题保留独立层级。

侧栏、设置与报表共享根级状态流，健康连接期间不再额外轮询；不支持流或连接结束时保留查询回退。Host 修订号用于避免旧回复覆盖较新的已提交设置，慢报表消费期间会合并所有变更会话。
