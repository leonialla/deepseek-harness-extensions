# client-ui-mode-materials

界面使用 Case 指代包含目标、证据、发现和报告的一组分析记录，渗透测试与逆向分析使用相同术语；Case 不等同于单条测试用例。磁盘目录和 case.json 格式保持不变。

提供专业模式的资料管理与工具状态界面。

内部运行依赖：[api-mode-dossiers](../api-mode-dossiers/README.md)、[client-rpc](../client-rpc/README.md)、[client-ui-agent-preset](../client-ui-agent-preset/README.md)、[client-ui-settings-memory](../client-ui-settings-memory/README.md)、[core](../core/README.md)、[ui-compat](../ui-compat/README.md)。

SDK peer 与第三方依赖以 [package.json](package.json) 为准。安装和检查命令见[根 README](../../README.md)。

已知工作区与资料失败按错误码显示当前语言的说明，原始诊断可展开查看；原版自动名称 `default-workspace` 按当前语言呈现，其他已保存的工作区标题按原值显示。

资料配置采用工作区工具栏和按用途分组的面板。REA 常用开关、引擎选择及操作保持可见，安装路径和自定义运行时集中在可展开的高级设置中。

工作区说明明确资料文件的访问范围；选择工作区不会切换当前会话的模式。

写作资料、文风卡和设定集共用近全屏 Markdown 工作区：宽窗口默认左侧编辑、右侧实时预览，两栏独立滚动；窗口小于 900px 时使用编辑与预览切换。顶部集中类别、文件名和标题，底部保存操作固定可见。关闭未保存的草稿时确认放弃，保存失败保留正文并在编辑区显示错误；保存期间锁定输入与关闭。
