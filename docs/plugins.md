# 插件能力与依赖

`packages/` 下共 51 个私有包，包含可装载插件、组合包及共享库。表中仅列内部运行依赖；完整 peer、第三方依赖与导出见各包 package.json。

本页由包清单生成：修改能力描述或依赖后运行 `pnpm docs:generate`；`pnpm check:structure` 会拒绝过期内容。

| 包 | 能力 | 内部依赖 |
| --- | --- | --- |
| [api-memory-controller](../packages/api-memory-controller/README.md) | 提供记忆管理 RPC：目录、检索、读取和带版本校验的修改，管理操作要求应用所有者权限。 | memory |
| [api-mode-dossiers](../packages/api-mode-dossiers/README.md) | 管理专业模式的工作区资料，包括分析 Case、写作资料、样本概览和报告，并提供管理界面所需 RPC。 | rea |
| [balance](../packages/balance/README.md) | 读取账户余额，保存带身份范围的采样历史，并管理展示与采样设置。 | — |
| [bundle-all](../packages/bundle-all/README.md) | 组合本仓库业务与界面插件的配置；卸载后恢复原版 provider 条目，不删除扩展数据。RTK 单独启用。 | api-memory-controller、api-mode-dossiers、balance、client-ui-agent-preset、client-ui-balance、client-ui-costs、client-ui-file-icons、client-ui-finance、client-ui-finance-core、client-ui-locale-zh、client-ui-mode-materials、client-ui-model-selection、client-ui-model-source、client-ui-security-proxy、client-ui-session-panel、client-ui-settings-memory、client-ui-settings-models、client-ui-settings-overview、client-ui-settings-subagent、client-ui-spend-limit、client-ui-theme、configuration、costs、interactions、memory、mode-tool-mandate、modes、preset、prompt-appends、rea、rea-resources、refusal-retry、security-proxy、security-proxy-local、skill-payloads-knowledge、skill-playbooks、skill-seep-knowledge、spend-limit、spend-recovery、terminal-bash、tool-bash、tool-pwsh、tool-web、ui-compat、uncensored-armor、web-search |
| [client-ui-agent-preset](../packages/client-ui-agent-preset/README.md) | 提供八语种专业模式名称、介绍、模式卡片、排序、配置入口、会话模式选择与失败提示。 | core、ui-compat |
| [client-ui-balance](../packages/client-ui-balance/README.md) | 提供余额控制器、历史曲线、数值动画、采样设置和侧栏余额呈现；由费用界面组合插件注册。 | balance、client-ui-finance-core、core、ui-compat |
| [client-ui-costs](../packages/client-ui-costs/README.md) | 提供会话及账户费用报表、实时费用记录、图表、布局偏好、CSV 导出与会话费用读数。 | balance、client-ui-balance、client-ui-finance-core、client-ui-spend-limit、core、costs、spend-limit、ui-compat |
| [client-ui-file-icons](../packages/client-ui-file-icons/README.md) | 为文件入口、侧栏标签、文件树和交付卡片统一使用 Catppuccin 图标，并提供 VS Code 风格的文件树布局。 | — |
| [client-ui-finance](../packages/client-ui-finance/README.md) | 组合余额、限额与费用报表界面，管理共享设置入口、RPC 挂载和跨领域生命周期。 | balance、client-ui-balance、client-ui-costs、client-ui-finance-core、client-ui-spend-limit、core、spend-limit |
| [client-ui-finance-core](../packages/client-ui-finance-core/README.md) | 提供费用界面的共享插槽声明、语言字典、图标和双柄时间范围控件样式。它是供界面插件使用的库。 | — |
| [client-ui-locale-zh](../packages/client-ui-locale-zh/README.md) | 提供简洁自然的中文界面文案，保留 Agent、Skills 等技术名称。 | — |
| [client-ui-mode-materials](../packages/client-ui-mode-materials/README.md) | 提供安全、逆向与写作模式的工作区资料配置、资料管理和工具状态界面。 | api-mode-dossiers、client-ui-agent-preset、client-ui-settings-memory、core、ui-compat |
| [client-ui-model-selection](../packages/client-ui-model-selection/README.md) | 提供模型菜单、模型来源标记、搜索与排序，使用原版模型选择服务提交选择。 | client-ui-model-source、core、ui-compat |
| [client-ui-model-source](../packages/client-ui-model-source/README.md) | 提供共享模型来源分类、官方渠道判断和来源徽章，不拥有模型选择或警告确认流程。 | — |
| [client-ui-security-proxy](../packages/client-ui-security-proxy/README.md) | 提供代理状态与配置界面，覆盖范围以实际已接入的网络与工具适配器为准。 | client-ui-agent-preset、core、security-proxy、security-proxy-local、ui-compat |
| [client-ui-session-panel](../packages/client-ui-session-panel/README.md) | 提供会话右侧环境、后台任务和工作区信息面板，使用原版任务与会话服务。 | — |
| [client-ui-settings-memory](../packages/client-ui-settings-memory/README.md) | 在通用设置中提供记忆开关和管理面板，支持搜索、新增、编辑、禁用与删除。 | api-memory-controller、core、memory、ui-compat |
| [client-ui-settings-models](../packages/client-ui-settings-models/README.md) | 提供模型提供方、容量、推理选项、来源标签、排序与辅助模型设置，沿用原版凭据服务。 | client-ui-model-source、ui-compat |
| [client-ui-settings-overview](../packages/client-ui-settings-overview/README.md) | 汇总插件设置入口，打开原版插件管理与配置页面。 | — |
| [client-ui-settings-subagent](../packages/client-ui-settings-subagent/README.md) | 提供子代理的并发数量、嵌套层级和模型选择设置。 | client-ui-model-source、ui-compat |
| [client-ui-spend-limit](../packages/client-ui-spend-limit/README.md) | 提供限额设置、额度状态、暂停提示和状态控制器；由费用界面组合插件装载。 | client-ui-finance-core、spend-limit、ui-compat |
| [client-ui-startup](../packages/client-ui-startup/README.md) | 独立的墨水鲸鱼开屏动画，使用默认 DSH 字标，不修改原生图标。 | — |
| [client-ui-terminal](../packages/client-ui-terminal/README.md) | 通过公开侧栏插槽提供终端字体、字重、连字与 OpenType 字符变体配置。 | client-ui-theme |
| [client-ui-theme](../packages/client-ui-theme/README.md) | 提供主题、字号、字体、代码与终端字重、连字及 OpenType 字符变体设置。 | ui-compat |
| [configuration](../packages/configuration/README.md) | 读取被保留的原版配置，在自己的子作用域中装载扩展 provider，配置变化时释放并重建该作用域。 | — |
| [core](../packages/core/README.md) | 提供无注册副作用、可在 Host 和 Client 使用的共享辅助函数：Remote 命名空间依赖装载、严格索引读取和有序子序列搜索排序。 | — |
| [costs](../packages/costs/README.md) | 提供费用报表布局、组件配置和相关存储类型。 | — |
| [interactions](../packages/interactions/README.md) | 提供支线对话、临时提问、八语种输入预测及其会话生命周期、同步操作和界面入口。 | core、ui-compat |
| [memory](../packages/memory/README.md) | 提供跨会话记忆存储、按范围检索、上下文注入及可选提炼。默认关闭，已有记录可独立管理。 | — |
| [mode-tool-mandate](../packages/mode-tool-mandate/README.md) | 按配置向专业模式追加工具与资料检查要求，并记录模型可见输入。 | — |
| [modes](../packages/modes/README.md) | 组合安全、逆向与写作三个专业模式的预设、资料插件和工具。 | client-ui-agent-preset、memory、preset、rea、skill-payloads-knowledge、skill-playbooks、skill-seep-knowledge |
| [preset](../packages/preset/README.md) | 通过公开预设 API 组合扩展工具与记忆消费者，保留原版用户预设配置。 | memory、terminal-bash、tool-bash、tool-pwsh、tool-web |
| [prompt-appends](../packages/prompt-appends/README.md) | 按配置追加具名系统提示片段，写入会话日志以支持回放。 | — |
| [rea](../packages/rea/README.md) | 提供 REA 分析运行时连接、会话级分析进程与外部分析工具集成。 | rea-resources |
| [rea-resources](../packages/rea-resources/README.md) | 提供带平台、版本、许可和 SHA-256 校验的本地 Node/Kuna 资源清单与解析。 | — |
| [refusal-retry](../packages/refusal-retry/README.md) | 按配置识别拒绝回复并进行有界重试，通过原版请求与会话扩展点执行。 | uncensored-armor |
| [rtk-hooks](../packages/rtk-hooks/README.md) | 将实际终端调用接入 RTK 的命令转换和输出压缩；作为单独动态 bundle 安装。 | — |
| [security-proxy](../packages/security-proxy/README.md) | 定义代理服务、路由和覆盖状态，供网络与命令适配器消费。 | — |
| [security-proxy-local](../packages/security-proxy-local/README.md) | 提供本地代理配置、会话范围路由和 HTTP 调度器实现。默认关闭。 | security-proxy |
| [skill-payloads-knowledge](../packages/skill-payloads-knowledge/README.md) | 提供打包的 PayloadsAllTheThings 文本资料检索和按路径读取；资料不作为可执行指令加载。 | — |
| [skill-playbooks](../packages/skill-playbooks/README.md) | 提供打包的工作流程资料与按模式选择的技能资源。 | — |
| [skill-seep-knowledge](../packages/skill-seep-knowledge/README.md) | 提供打包的 Seep 文本资料检索和按路径读取；资料不作为可执行指令加载。 | — |
| [spend-limit](../packages/spend-limit/README.md) | 提供共享费用账本、请求准入、滚动限额和暂停状态。覆盖已接入的模型请求及原生搜索计费路径。 | memory、web-search |
| [spend-recovery](../packages/spend-recovery/README.md) | 通过原版会话控制器恢复预算暂停的普通会话，保留模式与工作区，持久化成功后确认恢复。 | spend-limit |
| [terminal-bash](../packages/terminal-bash/README.md) | 为原版持久终端提供可选代理环境，代理关闭时保留原版执行路径。 | security-proxy |
| [tool-bash](../packages/tool-bash/README.md) | 为原版 Bash 工具接入会话代理环境，远程执行主机不继承本机代理。 | security-proxy |
| [tool-pwsh](../packages/tool-pwsh/README.md) | 为原版 PowerShell 工具接入会话代理环境。 | security-proxy |
| [tool-web](../packages/tool-web/README.md) | 为 Web 获取工具接入代理调度器，保留原版工具与日志协议。 | security-proxy |
| [ui-compat](../packages/ui-compat/README.md) | 提供共享界面控件、浮层辅助和按应用语言格式化的日期、数字与精确小数。 | — |
| [uncensored-armor](../packages/uncensored-armor/README.md) | 通过配置挂载具名系统提示片段，使其进入普通会话日志。 | — |
| [web-search](../packages/web-search/README.md) | 适配原版 DeepSeek 搜索服务，将已计费交换接入扩展的请求准入流程。 | configuration |
