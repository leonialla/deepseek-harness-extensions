# Client UI startup

提供墨水鲸鱼开屏动画。

独立的墨水鲸鱼开屏插件，复用 Uncensored 欢迎页的 Canvas 墨流、两次回弹、鲸鱼变形、黑色铺满与落定时序。完整动画约 9.04 秒，落定后显示“开始”。字标直接使用原版公开的 `BrandWordmark`，侧栏、网页图标与原生应用图标由默认 DSH 提供。欢迎页字标放在自己的 Shadow DOM 中，避免 SDK 静态 SVG 资源 id 与侧栏重复后在窄屏下裁掉徽章文字。

通过公开的 `settings.onboarding` 注册最先展示的欢迎步骤，与原版账户引导串行。每次客户端加载后，首次进入空白会话时播放一次；恢复已有会话时遵循原版欢迎页规则，不覆盖正在恢复的内容。无需重新构建原版或使用启动器，也不依赖 bundle-all。

减少动态效果、高对比度或 Canvas 不可用时，直接显示最终静态画面和“开始”。Escape 可以跳过；卸载、退出与减少动态效果设置变化会释放帧、观察器和监听器。动画使用墙上时间，后台恢复后不会延长播放时长。

`pnpm install:local desktop` 和 `pnpm install:local web` 单独安装并选择本 bundle。可通过原版插件管理器独立添加和移除，或在 profile 覆盖中停用后重新加载界面：

```yaml
- id: extension-ui-startup
  disabled: true
```

插件不覆盖 Host 加载页、启动错误或插件运行前的 Electron 原生窗口。时序常量是原始动画的一部分；没有强制等待原版加载完成的额外延时。

内部运行依赖：无。SDK peer 以 [package.json](package.json) 为准。署名与许可见 NOTICE 和 LICENSE；检查与安装命令见[根 README](../../README.md)。
