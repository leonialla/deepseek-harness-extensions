# client-ui-security-proxy

提供代理配置、连接状态与流量查看界面。

「代理渗透测试流量」仅影响渗透测试模式；模型和应用服务请求不经过此代理。暂停采集只停止保存新记录，不中断流量转发。

内部运行依赖：[client-rpc](../client-rpc/README.md)、[client-ui-agent-preset](../client-ui-agent-preset/README.md)、[core](../core/README.md)、[security-proxy](../security-proxy/README.md)、[security-proxy-local](../security-proxy-local/README.md)、[ui-compat](../ui-compat/README.md)。

SDK peer 与第三方依赖以 [package.json](package.json) 为准。安装和检查命令见[根 README](../../README.md)。
