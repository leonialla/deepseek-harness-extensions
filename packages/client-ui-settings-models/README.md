# client-ui-settings-models

提供模型渠道、容量、推理强度与辅助模型设置。

内部运行依赖：[client-ui-model-source](../client-ui-model-source/README.md)、[ui-compat](../ui-compat/README.md)。

SDK peer 与第三方依赖以 [package.json](package.json) 为准。安装和检查命令见[根 README](../../README.md)。

设置读取、凭据、模型发现和提供方写入失败提供本地化说明；原始服务诊断可展开查看。

模型提供商以连续分隔行呈现，添加操作紧随列表；辅助模型单独分组，选择器为长模型名称分配更多宽度，窄容器中标签独占一行。提供商编辑、凭据状态和保存流程保持原有实现。
