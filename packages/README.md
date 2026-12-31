# 包索引

完整能力与依赖见[插件清单](../docs/plugins.md)，分层约束见[包结构](../docs/architecture.md)。

| 领域             | 主要包                                                                                                                    |
|------------------|---------------------------------------------------------------------------------------------------------------------------|
| 共享基础         | core、ui-compat                                                                                                           |
| 配置与模式组合   | configuration、preset、modes、bundle-all                                                                                  |
| 会话与上下文     | interactions、memory、api-memory-controller、prompt-appends、mode-tool-mandate、refusal-retry、uncensored-armor           |
| 费用与用量       | balance、spend-limit、costs、spend-recovery                                                                               |
| 费用界面         | client-ui-finance、client-ui-finance-core、client-ui-balance、client-ui-spend-limit、client-ui-costs                      |
| 模式、模型与设置 | client-ui-agent-preset、client-ui-model-selection、client-ui-model-source、client-ui-mode-materials、client-ui-settings-* |
| 主题与布局       | client-ui-theme、client-ui-file-icons、client-ui-terminal、client-ui-managed-workspace、client-ui-session-panel                                                               |
| 工具与代理       | rtk-hooks、security-proxy、security-proxy-local、client-ui-security-proxy、tool-*、terminal-bash、web-search              |
| 分析和资料       | rea、rea-resources、api-mode-dossiers、skill-*                                                                            |

共享库不单独启用业务；组合插件负责选择 provider 和注册实际界面。跨包只使用公开导出，SDK 与运行时版本以各包 package.json 为准。
