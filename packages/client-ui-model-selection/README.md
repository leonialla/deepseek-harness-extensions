# client-ui-model-selection

提供模型搜索、排序、选择与来源标记。

内部运行依赖：[client-rpc](../client-rpc/README.md)、[client-ui-model-source](../client-ui-model-source/README.md)、[core](../core/README.md)、[ui-compat](../ui-compat/README.md)。

SDK peer 与第三方依赖以 [package.json](package.json) 为准。安装和检查命令见[根 README](../../README.md)。

确认弹窗的正文、强调词和操作标签由同一语言字典提供；模型读取失败显示本地化提示，可展开原始诊断。

模型菜单支持原版的 keyed 设置页接口；Agent 团队协作入口在菜单内打开设置页，沿用原版开关和保存逻辑。Escape 或 Shift+Tab 返回入口并恢复焦点，保存失败通过菜单提示呈现。
