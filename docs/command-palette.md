# 命令面板

`client-ui-command-palette` 保留原版 `ui-workspace` 条目、配置和导航所有权。插件通过公开 `loader/patch-context` 生命周期为该条目提供局部 Cordis Context，延迟读取原服务，不修改共享服务或 SDK 源码。原条目已经启动时，使用公开 `tearDownEntryFiber` 与 `Entry.refresh` 重新装配一次；单独卸载本插件时恢复原上下文及搜索。

- `session.search` 保留原命令 ID、默认键位、用户自定义绑定和桌面原生菜单；动作直接打开面板，不增加旧搜索请求。
- Workspace Browser 的公开 `requestSearch` 注入回调改为同一入口，覆盖窄侧栏按钮。
- 其他快捷键、导航、子插槽、原版组件、视图 Store 和目录操作保留。
- 宽侧栏旧搜索控件通过 `data-slot`、`data-sidebar-workspace-header` 标记隐藏。不额外贡献侧栏图标。

打开与重复调用时只聚焦面板自己的输入框；关闭后由原版 Modal 恢复焦点。面板采用固定高度 Grid：输入行、可滚动结果区、预留状态行及底部筛选。搜索中、零结果、流式批次、索引提示与筛选变化只更新内部内容；结果滚动条预留宽度，避免出现与消失时改变文本布局。

`sessions.list`、`workspaces.list`、`sessions.searchStream` 与 `uiWorkspace` 保持数据、权限与导航所有权。面板关闭后释放列表订阅；不打开历史会话读取标题，不保存并行索引。八语文案由宿主 locale 服务维护。

本实现不修改、重建、复制或替换 Harness 内核及 SDK 源码。单独使用时需保留原版 Workspace UI；合集直接注册本插件，无需配置迁移。
