# client-ui-costs

提供会话与账户费用报表、图表及 CSV 导出。

内部运行依赖：[balance](../balance/README.md)、[client-ui-balance](../client-ui-balance/README.md)、[client-ui-finance-core](../client-ui-finance-core/README.md)、[client-ui-spend-limit](../client-ui-spend-limit/README.md)、[core](../core/README.md)、[costs](../costs/README.md)、[spend-limit](../spend-limit/README.md)、[ui-compat](../ui-compat/README.md)。

SDK peer 与第三方依赖以 [package.json](package.json) 为准。安装和检查命令见[根 README](../../README.md)。

费用报表按账单及所选时间档位建立独立索引，复用 finance 的根状态订阅，关闭后不强持有索引。额度变化与费用行变化分别处理；账户余额对账使用原始样本计算的下降金额，单会话视图另取账户汇总，保持账户统计口径。
