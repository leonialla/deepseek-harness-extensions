# client-ui-terminal

通过公开侧栏插槽提供终端字体、字重、连字与 OpenType 字符变体配置。

内部运行依赖：[client-ui-theme](../client-ui-theme/README.md)。

独立 bundle 禁用原版侧栏终端 UI 条目，继续使用官方终端控制器、PTY、会话与侧栏服务。移除 bundle 后恢复原版 UI，不修改应用内核或签名资源。需要先启用 bundle-all 的主题扩展。字体设置位于设置 → 通用 → 更多字体设置；普通字重支持 normal、bold 和 1–1000；连字支持 true、false 和多个带可选 on/off 或数字值的四字符 OpenType 标签。字体需要已安装并包含所选特性。

SDK peer 与第三方依赖以 [package.json](package.json) 为准。

终端默认使用接近 Codex 参考图的明暗调色板：深色背景、柔和灰色选区、保留选中文字原色，不再反白。SGR 粗体默认沿用普通文字字重，且不自动切换亮色；可在 extension-ui-terminal 配置 palette、fontWeightBold、drawBoldTextInBrightColors 与 minimumContrastRatio。应用发送的 OSC 调色仍保留，重置时恢复当前主题默认值。

终端仅消费包含 terminalId 或 shellPath 的标签导航参数，其他文档标签的参数不作为终端目标。
