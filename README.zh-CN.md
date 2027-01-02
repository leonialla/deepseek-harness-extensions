# DSH Extensions

[English](README.md) · 简体中文

**一套有明确设计取舍（opinionated）的 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 插件合集。**

大多数插件从 [DeepSeek Harness Uncensored（DSHU）](https://github.com/Water-Run/deepseek-harness-uncensored)
拆分、移植而来，并适配为通过原版 DSH 公开扩展接口加载的插件。本项目按自身的使用偏好组合功能、默认配置与交互，并在此基础上持续开发。

[功能](#功能) · [开始使用](#开始使用) · [文档](docs/README.md) · [参与贡献](CONTRIBUTING.md) · [鸣谢](#鸣谢)

## 为什么选择插件

DSH 采用“一切皆插件”的架构。本项目沿用这一思路：DSH
负责应用与运行时，插件负责扩展能力及其组合。这样可以直接跟随宿主升级，减少维护应用分支和合并内核改动的成本；上游扩展接口变化时，仍需适配受影响的插件。

DSH 是宿主，DSHU 是移植功能的主要来源。本项目由社区独立维护，与上游项目之间不存在官方背书关系。

## 功能

| 领域       | 包含能力                                                                           |
|------------|------------------------------------------------------------------------------------|
| 对话 | 免选项目、独立会话目录的默认工作区、侧栏新会话默认标准模式、支线对话、临时提问、行内下一轮消息建议及可选记忆 |
| 模式       | 渗透测试、逆向工程和写作模式，各自的资料与设置，以及会话列表和选择菜单中的模式颜色 |
| 模型与费用 | 模型来源标记、模型与推理控制、Agent 团队设置、余额历史、费用报表及可选额度限制     |
| 工具       | 可选的会话代理接入、RTK 输出压缩、REA 分析集成和离线参考资料                       |
| 界面 | 主题与字体、终端字体、居中命令面板、Catppuccin 图标、最大化视图中的对话/工作区标签，合并到通用设置顶部的账号信息与紧凑的设置列表 |

记忆与代理默认关闭，RTK 输出压缩与终端界面包含在主插件合集中。各插件的职责和依赖见[插件清单](docs/plugins.md)。

标准模式保留原版编码与工具指导和简短的工作区保护规则。专业模式按任务使用自己的指令；旧 Armor 与拒绝重试默认关闭。主 Agent 仅在团队协作开启时接收协作身份说明。模式边界和兼容行为见[提示词组合](docs/prompt-composition.md)。

默认启用的内置模型指令统一使用英文，与界面语言和回复语言独立。自定义提示词与引用资料保留原文；历史 `prompt-appends` 配置中的 `language: zh` 兼容使用英文预设。

[命令面板](docs/command-palette.md) 将侧栏搜索改为居中面板，支持会话、正文、工作区和操作，沿用已配置的搜索快捷键，并适配八种界面语言。

费用统计采用增量请求索引与共享状态订阅；余额历史本地追加存储，图表有界读取，对账保持精确。迁移与验证说明见[性能与数据说明](docs/performance.md)。

## 开始使用

当前集成目标为 **DSH 0.4.0-rc.2**。使用 [.node-version](.node-version) 指定的 Node，以及 [package.json](package.json) 声明的
pnpm 版本。

将预构建的 Release 包直接安装到 DSH profile：

```sh
dsh plugin --profile desktop add https://github.com/leonialla/deepseek-harness-extensions/releases/download/v0.1.13/dsh-extensions-0.1.13.tgz --ignore-scripts
```

安装包包含全部内部插件，包括 RTK 输出压缩与终端界面，无需克隆源码或构建。`--ignore-scripts` 不执行 Frida 等第三方原生依赖的安装脚本，这些可选能力可按需单独授权安装，普通第三方运行依赖会正常安装；RTK 命令需位于 PATH 中，
或通过 `rtkPath` 设置指定。安装后重启 DSH，升级时添加新版本安装包的下载地址即可。卸载时移除 `@dsh-extensions/bundle-all`，扩展业务数据保留。当前 profile 若使用源码链接，请先按[源码链接迁移说明](docs/development.md#migrating-a-linked-profile-to-a-release)处理。

本地开发可克隆本仓库后执行：

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm install:local desktop
```

macOS 安装脚本会查找标准位置的 DSH 应用。其他安装位置需通过 `DSH_EXTENSION_DSH_CLI` 指定已安装 DSH 可执行文件的绝对路径；
`DSH_HOME` 可指定其他数据目录。

安装通过 DSH 插件管理器完成，先备份 profile 配置，再安装最近一次隔离检查通过的预构建包，不再链接开发目录。仅在明确要求安装后重启 DSH；构建、测试和发布不会安装或重启当前应用。

源码仓库不包含平台可执行文件。需要独立 Node/Kuna 运行时的逆向能力须先[准备原生资源](docs/development.md#native-resources)
，其他受支持的 REA 引擎可在插件设置中配置。

## 开发

```sh
pnpm format
pnpm check
pnpm test:coverage
pnpm pack:release
```

`pnpm check` 执行仓库与发布文件检查、类型检查、lint、单元及 Host/Client 测试、生产构建和隔离包消费测试。所有构建和测试均在独立快照中运行，依赖、产物和 DSH 数据独立存放，不把生成文件写回当前仓库。安装脚本核对已接受快照的源码指纹和安装包校验和。打包命令生成可直接安装的预构建合集与 SHA-256 清单，各包保持私有，不会发布到 npm。

CI 使用相同的独立快照入口在 Linux 上构建和打包，不运行测试；版本标签会将预构建包附加到 GitHub Release。本地验证与运行时检查见[开发指南](docs/development.md)。

## 文档

- [插件清单](docs/plugins.md)：能力与内部依赖。
- [架构](docs/architecture.md)：包职责和插件组合。
- [开发指南](docs/development.md)：命令、原生资源与集成检查。
- [兼容范围](docs/support.md)：宿主版本与平台限制。
- [国际化](docs/i18n.md)：界面语言字典。

包级详细文档目前以中文维护，两份顶层 README 描述相同的项目定位和安装流程。

## 鸣谢

- **[Water-Run](https://github.com/Water-Run)
  与 [DSHU 贡献者](https://github.com/Water-Run/deepseek-harness-uncensored/blob/main/CONTRIBUTORS.md)**
  ：本项目大多数移植插件的功能与代码来源。
- **[DeepSeek 与 DeepSeek Harness 贡献者](https://github.com/deepseek-ai/deepseek-harness)**：提供宿主、公开插件接口及复用的
  MIT 许可代码。
- [Cordis](https://github.com/cordisjs/cordis)、[REA](https://github.com/morluto/rea)、[Kuna](https://github.com/Noelo-Lab/kuna)、[Frida](https://frida.re/)、[Catppuccin Icons](https://github.com/catppuccin/vscode-icons)、[PayloadsAllTheThings](https://github.com/swisskyrepo/PayloadsAllTheThings)
  与 [Seep Reverse Lab](https://github.com/angusdevgo/Seep-Reverse-Lab)：提供本项目使用的框架、工具、图形和参考资料。

## 许可

合集按 [GPL-3.0-or-later](LICENSE) 维护。各包与第三方资源保留各自的许可证，包括源自 DSH 和 DSHU 的 MIT
许可代码。来源、署名和许可细节见 [NOTICE](NOTICE)、各包的 `LICENSE`、`NOTICE` 以及资源清单。
