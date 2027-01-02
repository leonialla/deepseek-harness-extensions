# interactions

提供支线对话、临时提问与下一轮消息建议。

提供支线对话与临时提问的会话生命周期、同步操作及界面入口。输入建议支持应用当前的八种语言；请求和语言指令完整记录在会话日志中。已知操作错误按界面语言显示。

内置模型指令与场景示例统一使用英文；建议正文仍按会话与应用语言生成，用户消息和引用上下文保留原文。

内部运行依赖：[client-rpc](../client-rpc/README.md)、[core](../core/README.md)、[ui-compat](../ui-compat/README.md)。

SDK peer 与第三方依赖以 [package.json](package.json) 为准。安装和检查命令见[根 README](../../README.md)。

命令前置条件和交互失败提供八语种提示；对话面板将原始诊断放在可展开详情中。

输入建议沿用当前会话选择的模型与渠道；预测请求单独选择该模型支持的低开销推理档位，默认优先 off，不继承主对话的高推理预算；predictionReasoningEffort 和 predictionMaxTokens 可配置，默认输出上限为 512 token。模型不支持所选档位时使用其声明的最低档位。模型与传输错误保留原始错误码和诊断。

输入建议通过公开的 conversation.input.overlay 插槽在空输入框内显示灰色的完整下一条消息，不占用独立卡片，也不进入编辑器正文、复制内容或发送消息。Tab 采纳，Escape 隐藏；Shift+Tab 保持焦点导航。开始输入、中文输入法组词、切换会话、引用或附件都会隐藏建议并取消请求；输入过程中不请求续写。

模型正常回复完成后，输入框为空、没有附件或排队消息时，等待 predictionDebounceMs（默认 800ms）自动预测下一轮可能发送的问题或请求；空框无需聚焦即可显示灰色建议，并隐藏原占位提示。聚焦后 Tab 仅采纳到草稿，不自动发送。每个可见会话的同一完成轮次只自动请求一次，Escape 隐藏、开始输入或失败后不循环重试，清空已输入的草稿也不会重新触发；新一轮开始会取消旧预测。报错、中断、受阻或达到 token 上限不触发。完成信号通过公开会话投影从 turn/end 日志恢复，RPC 校验对应的完成序号，原始上下文和触发序号记录在预测审计中。

自定义渠道必须如实声明模型的 reasoningEfforts 和对应协议的 compat.thinkingFormat；只填写模型 ID 不会自动声明可关闭推理。对于支持 DeepSeek thinking 协议的模型，可配置 reasoningEfforts: { off: null, high: high } 与 compat: { thinkingFormat: deepseek }，输入建议才能明确请求 off，避免后台默认推理耗尽 512 token。不要对未经验证的渠道套用此声明。

后台失败不会在输入框上方弹出错误卡片；原始错误码和消息保留在客户端日志、RPC 错误及 Session 的预测结果记录中，token 用量仍按实际响应记录。达到输出上限的残缺结果不会作为建议展示。

建议生成与展示分离：模型返回 JSON 格式的完整用户消息或空建议，服务端验证后才展示。换行、格式错误、缺少句末标点、输出被截断的结果不展示，也不截取第一行或与用户输入拼接。句末标点是完整句子的基本协议约束，不代替语义质量判断；模型无法确定下一步时应返回空建议。

预测上下文只包含最近三轮用户可见对话，并为最新用户意图和回复分别保留空间，不带工具参数、原始输出、推理或预测审计。无法确定下一步时允许不显示建议。审计保留生成模式、原始模型输出及未展示原因，便于区分模型失败与质量过滤。

交互参考：[Codex composer predictions](https://help.openai.com/en/articles/20001601-composer-predictions) 与 [Claude Code prompt suggestions](https://code.claude.com/docs/en/interactive-mode#prompt-suggestions) 的回复后下一条消息建议。结构化输出与校验是本插件的实现方式。

临时提问直接装配完整短提示词与空工具目录，不装载父会话的专业预设；支线约束和父会话快照使用 required 运行时上下文，聊天和极简模式关闭普通上下文时也不会丢失。主会话不再固定追加支线说明，该说明由 read_side_context 的工具描述承担。
