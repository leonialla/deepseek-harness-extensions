# tool-web

提供网页读取与代理设置。

内部运行依赖：[security-proxy](../security-proxy/README.md)。

SDK peer 与第三方依赖以 [package.json](package.json) 为准。安装和检查命令见[根 README](../../README.md)。

工具指导只在当前作用域实际提供本插件的工具定义时生成；工具被限制、替换或卸载后撤销对应指导。

渠道、凭据或后端变更触发就绪检查时立即撤销旧工具及指导，只有最新检查成功才重新提供，过期检查不会恢复旧状态。
