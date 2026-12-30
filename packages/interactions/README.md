# interactions

提供支线对话、临时提问、行内续写与下一轮问题建议。

提供支线对话与临时提问的会话生命周期、同步操作及界面入口。输入建议支持应用当前的八种语言，明确的草稿语言优先；请求和语言指令完整记录在会话日志中。已知操作错误按界面语言显示。

内部运行依赖：[core](../core/README.md)、[ui-compat](../ui-compat/README.md)。

SDK peer 与第三方依赖以 [package.json](package.json) 为准。安装和检查命令见[根 README](../../README.md)。

命令前置条件和交互失败提供八语种提示；对话面板将原始诊断放在可展开详情中。

输入建议独立选择模型支持的低开销推理档位，默认优先 off，不继承主对话的高推理预算；predictionReasoningEffort 和 predictionMaxTokens 可配置，默认输出上限为 512 token。模型不支持所选档位时使用其声明的最低档位。模型与传输错误保留原始错误码和诊断。

输入建议通过公开的 conversation.input.overlay 插槽在草稿末尾显示灰色续写，不占用独立卡片，也不进入编辑器正文、复制内容或发送消息。Tab 采纳，Escape 隐藏；Shift+Tab 保持焦点导航。草稿续写仅在编辑器聚焦、光标位于末尾时请求，中文输入法组词期间暂停，提交文字后等待 predictionDebounceMs（默认 800ms）。草稿改变、光标移动、失焦、切换会话、命令、引用或附件都会隐藏旧续写并取消请求。

模型正常回复完成后，输入框为空、没有附件或排队消息时，自动预测下一轮可能想问的问题；空框无需聚焦即可显示灰色问题，并隐藏原占位提示。聚焦后 Tab 仅采纳到草稿，不自动发送。每个可见会话的同一完成轮次只自动请求一次，Escape 隐藏、开始输入或失败后不循环重试；新一轮开始会取消旧预测。报错、中断、受阻或达到 token 上限不触发。完成信号通过公开会话投影从 turn/end 日志恢复，RPC 校验对应的完成序号，原始上下文和触发序号记录在预测审计中。

自定义渠道必须如实声明模型的 reasoningEfforts 和对应协议的 compat.thinkingFormat；只填写模型 ID 不会自动声明可关闭推理。对于支持 DeepSeek thinking 协议的模型，可配置 reasoningEfforts: { off: null, high: high } 与 compat: { thinkingFormat: deepseek }，输入建议才能明确请求 off，避免后台默认推理耗尽 512 token。不要对未经验证的渠道套用此声明。

后台失败不会在输入框上方弹出错误卡片；原始错误码和消息保留在客户端日志、RPC 错误及 Session 的预测结果记录中，token 用量仍按实际响应记录。达到输出上限的残缺结果不会作为建议展示。
