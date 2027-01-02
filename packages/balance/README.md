# balance

读取账户余额并记录余额变化。

内部运行依赖：无。

SDK peer 与第三方依赖以 [package.json](package.json) 为准。安装和检查命令见[根 README](../../README.md)。

原始样本追加到 DSH 数据目录的 `extensions/balance.sqlite`（可通过 `path` 配置）。首次启用时按账户原子导入旧 JSON 历史并记录进度；旧文件保留，不持续双写。回到旧版本只能看到旧 JSON 中已有的样本，后续新样本仍保存在 SQLite。

侧栏和设置返回有界图表与准确样本总数。`balanceHistory/query` 按半开时间范围读取图表及精确对账数据；小时汇总可从原始样本重建，跨小时和区间边界的下降金额均按原始精度计算。原始记录保留供分页导出和清理，不以抽样图表代替账目。
