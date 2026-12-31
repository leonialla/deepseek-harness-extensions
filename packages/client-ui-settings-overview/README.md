# client-ui-settings-overview

汇总插件设置与配置入口。

内部运行依赖：无。

SDK peer 与第三方依赖以 [package.json](package.json) 为准。安装和检查命令见[根 README](../../README.md)。

插件标题随界面语言切换重新读取，不缓存其他语言的标签。

插件列表操作位于页面标题右侧，内置配置使用带尾部箭头的紧凑列表。入口保留原版导航，支持键盘焦点和长标题换行；窄窗口自动换行标题操作。
