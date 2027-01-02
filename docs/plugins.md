# 插件能力与依赖

`packages/` 下共 54 个私有包，包含可装载插件、组合包及共享库。表中仅列内部运行依赖；完整 peer、第三方依赖与导出见各包 package.json。

本页由包清单生成：修改能力描述或依赖后运行 `pnpm docs:generate`；`pnpm check:structure` 会拒绝过期内容。

| 包 | 能力 | 内部依赖 |
| --- | --- | --- |
| [api-memory-controller](../packages/api-memory-controller/README.md) | 管理记忆条目的搜索、编辑与自动提炼设置。 | memory |
| [api-mode-dossiers](../packages/api-mode-dossiers/README.md) | 管理安全、逆向与写作模式的工作区资料。 | rea |
| [balance](../packages/balance/README.md) | 读取账户余额并记录余额变化。 | — |
| [bundle-all](../packages/bundle-all/README.md) | 提供专业模式、对话辅助、费用管理、终端界面与命令输出压缩。 | api-memory-controller、api-mode-dossiers、balance、client-rpc、client-ui-agent-preset、client-ui-balance、client-ui-command-palette、client-ui-costs、client-ui-file-icons、client-ui-finance、client-ui-finance-core、client-ui-locale-zh、client-ui-managed-workspace、client-ui-mode-materials、client-ui-model-selection、client-ui-model-source、client-ui-security-proxy、client-ui-session-panel、client-ui-settings-memory、client-ui-settings-models、client-ui-settings-overview、client-ui-settings-subagent、client-ui-spend-limit、client-ui-terminal、client-ui-theme、configuration、costs、interactions、memory、mode-tool-mandate、modes、preset、prompt-appends、rea、rea-resources、refusal-retry、rtk-hooks、security-proxy、security-proxy-local、skill-payloads-knowledge、skill-playbooks、skill-seep-knowledge、spend-limit、spend-recovery、terminal-bash、tool-bash、tool-pwsh、tool-subagent、tool-web、ui-compat、uncensored-armor、web-search |
| [client-rpc](../packages/client-rpc/README.md) | 共享客户端远程调用描述器与严格结构解码。 | — |
| [client-ui-agent-preset](../packages/client-ui-agent-preset/README.md) | 提供专业模式介绍、切换、排序与配置入口。 | client-rpc、core、ui-compat |
| [client-ui-balance](../packages/client-ui-balance/README.md) | 显示账户余额、变化曲线与采样设置。 | balance、client-ui-finance-core、core、ui-compat |
| [client-ui-command-palette](../packages/client-ui-command-palette/README.md) | 接管全局搜索命令，提供八语命令面板与稳定的分类搜索布局。 | — |
| [client-ui-costs](../packages/client-ui-costs/README.md) | 提供会话与账户费用报表、图表及 CSV 导出。 | balance、client-ui-balance、client-ui-finance-core、client-ui-spend-limit、core、costs、spend-limit、ui-compat |
| [client-ui-file-icons](../packages/client-ui-file-icons/README.md) | 提供 Catppuccin 文件图标与文件树导航。 | — |
| [client-ui-finance](../packages/client-ui-finance/README.md) | 提供余额、费用报表与使用限额的统一设置入口。 | balance、client-rpc、client-ui-balance、client-ui-costs、client-ui-finance-core、client-ui-spend-limit、core、spend-limit |
| [client-ui-finance-core](../packages/client-ui-finance-core/README.md) | 提供费用界面的通用控件、图标与时间范围选择。 | — |
| [client-ui-locale-zh](../packages/client-ui-locale-zh/README.md) | 提供简洁自然的简体中文界面。 | — |
| [client-ui-managed-workspace](../packages/client-ui-managed-workspace/README.md) | 提供免选项目的新会话，自动维护默认工作区目录。 | client-rpc、core |
| [client-ui-mode-materials](../packages/client-ui-mode-materials/README.md) | 提供专业模式的资料管理与工具状态界面。 | api-mode-dossiers、client-rpc、client-ui-agent-preset、client-ui-settings-memory、core、ui-compat |
| [client-ui-model-selection](../packages/client-ui-model-selection/README.md) | 提供模型搜索、排序、选择与来源标记。 | client-rpc、client-ui-model-source、core、ui-compat |
| [client-ui-model-source](../packages/client-ui-model-source/README.md) | 提供模型来源分类与渠道标记。 | — |
| [client-ui-security-proxy](../packages/client-ui-security-proxy/README.md) | 提供代理配置、连接状态与流量查看界面。 | client-rpc、client-ui-agent-preset、core、security-proxy、security-proxy-local、ui-compat |
| [client-ui-session-panel](../packages/client-ui-session-panel/README.md) | 显示会话环境、后台任务与工作区信息。 | client-rpc、client-ui-managed-workspace |
| [client-ui-settings-memory](../packages/client-ui-settings-memory/README.md) | 提供记忆开关、搜索、编辑与管理界面。 | api-memory-controller、client-rpc、core、memory、ui-compat |
| [client-ui-settings-models](../packages/client-ui-settings-models/README.md) | 提供模型渠道、容量、推理强度与辅助模型设置。 | client-ui-model-source、ui-compat |
| [client-ui-settings-overview](../packages/client-ui-settings-overview/README.md) | 汇总插件设置与配置入口。 | — |
| [client-ui-settings-subagent](../packages/client-ui-settings-subagent/README.md) | 提供子代理的并发数量、嵌套层级与模型设置。 | client-ui-model-source、ui-compat |
| [client-ui-spend-limit](../packages/client-ui-spend-limit/README.md) | 提供使用限额设置、额度状态与超额暂停提示。 | client-ui-finance-core、spend-limit、ui-compat |
| [client-ui-terminal](../packages/client-ui-terminal/README.md) | 提供终端字体、字重、连字与 OpenType 字符变体设置。 | client-ui-theme |
| [client-ui-theme](../packages/client-ui-theme/README.md) | 提供主题、字号、字体、代码与终端字重、连字及 OpenType 字符变体设置。 | ui-compat |
| [configuration](../packages/configuration/README.md) | 同步扩展插件的配置。 | — |
| [core](../packages/core/README.md) | 提供通用的搜索排序与数据读取辅助功能。 | — |
| [costs](../packages/costs/README.md) | 管理费用报表布局与图表配置。 | — |
| [interactions](../packages/interactions/README.md) | 提供支线对话、临时提问与下一轮消息建议。 | client-rpc、core、ui-compat |
| [memory](../packages/memory/README.md) | 存储与检索跨会话记忆，支持按范围管理和自动提炼。 | — |
| [mode-tool-mandate](../packages/mode-tool-mandate/README.md) | 为专业模式配置工具与资料检查要求。 | — |
| [modes](../packages/modes/README.md) | 提供安全、逆向与写作专业模式。 | client-ui-agent-preset、memory、preset、rea、skill-payloads-knowledge、skill-playbooks、skill-seep-knowledge |
| [preset](../packages/preset/README.md) | 配置专业模式使用的工具与记忆功能。 | memory、terminal-bash、tool-bash、tool-pwsh、tool-subagent、tool-web |
| [prompt-appends](../packages/prompt-appends/README.md) | 提供可配置的附加提示词。 | — |
| [rea](../packages/rea/README.md) | 连接逆向分析服务并管理分析工具。 | rea-resources |
| [rea-resources](../packages/rea-resources/README.md) | 管理逆向分析所需的本地运行资源。 | — |
| [refusal-retry](../packages/refusal-retry/README.md) | 在模型拒绝回复时按设置重试。 | uncensored-armor |
| [rtk-hooks](../packages/rtk-hooks/README.md) | 压缩终端命令输出，减少对话上下文占用。 | — |
| [security-proxy](../packages/security-proxy/README.md) | 提供网络代理的路由与状态管理。 | — |
| [security-proxy-local](../packages/security-proxy-local/README.md) | 提供本地网络代理与流量采集。 | security-proxy |
| [skill-payloads-knowledge](../packages/skill-payloads-knowledge/README.md) | 检索并阅读 PayloadsAllTheThings 安全测试资料。 | — |
| [skill-playbooks](../packages/skill-playbooks/README.md) | 提供安全测试、逆向分析与写作的任务手册。 | — |
| [skill-seep-knowledge](../packages/skill-seep-knowledge/README.md) | 检索并阅读 Seep 逆向分析资料。 | — |
| [spend-limit](../packages/spend-limit/README.md) | 管理请求预算、滚动限额与超额暂停。 | memory、web-search |
| [spend-recovery](../packages/spend-recovery/README.md) | 恢复因使用额度限制而暂停的对话。 | spend-limit |
| [terminal-bash](../packages/terminal-bash/README.md) | 提供支持代理设置的持久 Shell 终端。 | security-proxy |
| [tool-bash](../packages/tool-bash/README.md) | 提供 Bash 命令执行与代理设置。 | security-proxy |
| [tool-pwsh](../packages/tool-pwsh/README.md) | 提供 PowerShell 命令执行与代理设置。 | security-proxy |
| [tool-subagent](../packages/tool-subagent/README.md) | 按会话状态提供子代理与团队协作工具。 | — |
| [tool-web](../packages/tool-web/README.md) | 提供网页读取与代理设置。 | security-proxy |
| [ui-compat](../packages/ui-compat/README.md) | 提供通用界面控件、浮层与日期和数字格式化。 | — |
| [uncensored-armor](../packages/uncensored-armor/README.md) | 管理可选系统提示词的启停与旧指令撤销。 | — |
| [web-search](../packages/web-search/README.md) | 提供网页搜索与搜索请求的费用管理。 | configuration |
