import type {} from '@deepseek-ai/dsh-client-ui-chat/client'
/** Reviewed Chinese copy for official UI namespaces; unlisted keys use the original Chinese dictionary. */
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type {} from '@deepseek-ai/dsh-client-ui-plugin-manager/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings-account/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings-general/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import type { LocaleNamespaceMap } from '@deepseek-ai/dsh-client-ui-slots/client'
import type {} from '@deepseek-ai/dsh-client-ui-workspace/client'
import { otherDictionaries } from './other-dictionaries.ts'

type Overrides = { [N in keyof LocaleNamespaceMap]?: Partial<Record<LocaleNamespaceMap[N], string>> }

/** Chinese wording preserves Agent, Skills, Token and other product terminology. */
export const dictionaries = {
  ...otherDictionaries,
  'conversation': {
    'shortcut.complementary': '切换 Queue / Steer 发送方式',
    'hint.goal': '输入目标，Agent 将持续执行',
    'placeholder.default': '发送消息或创建任务，/ 调用命令，@ 引用文件或会话',
    'placeholder.hero': '描述你想完成的任务，/ 调用命令，@ 引用文件或会话',
    'settings.enter.title': '任务运行时的发送方式',
    'settings.enter.description': '选择 Agent 运行时 Enter 键和发送按钮的行为，Cmd/Ctrl+Enter 使用另一种方式',
    'tool.title.inspectProviders': '检查服务',
    'tool.title.subagent': '创建子代理',
    'tool.title.subagentFork': '从当前会话创建子代理',
    'tool.title.listAgents': '查看 Agent',
    'tool.title.interruptAgent': '中断 Agent',
    'detail.status.queued': '排队中',
    'detail.field.provider': '服务提供方',
    'detail.field.agent': 'Agent ID',
    'detail.field.agentName': 'Agent 名称',
    'detail.field.agentDescription': 'Agent 任务描述',
    'detail.agents.count': '{count} 个 Agent',
    'detail.subagents.count.one': '{count} 个子代理',
    'detail.subagents.count.other': '{count} 个子代理',
    'detail.tasks.nextPage': '还有更多任务，下一页位置：{cursor}',
    'detail.wait.noProgress': '没有正在运行的子代理',
    'detail.agent.reply': 'Agent 回复',
    'detail.providers.count': '{count} 个检查服务',
    'detail.trace.ancestors': '上级会话',
    'detail.trace.descendants': '下级会话',
    'tool.title.webFetch': '读取网页',
    'tool.activity.agents': '子代理',
    'tool.activity.skills': '加载 Skills',
  },
  'chat': {
    'message.stepProcess.subagents': '正在协调子代理',
    'message.stepProcess.prepare.subagents': '准备协调子代理',
    'message.stepProcess.done.subagents': '已协调子代理',
    'message.trigger.subagent.completed': '子代理已完成任务',
    'message.trigger.subagent.aborted': '子代理任务已停止',
    'message.trigger.subagent.error': '子代理执行失败',
    'message.trigger.subagent.maxTokens': '子代理已达 Token 上限',
    'message.trigger.subagent.refusal': '子代理拒绝执行',
    'message.trigger.subagent.unknown': '子代理异常结束',
    'stats.dialog.ttft': '平均首 Token 延迟（TTFT）',
    'chat.loadingHistory': '正在加载历史记录…',
    'chat.loadOlder': '加载更早的消息',
    'settings.foldedReplies.description': '工作步骤收起后，选择要保留的 Agent 回复',
    'message.compaction.completed': '已压缩 {items} 条历史记录（约 {tokens} Token）',
    'message.turnProcess.subagents.one': '{count} 个子代理',
    'message.turnProcess.subagents.other': '{count} 个子代理',
    'message.branch': '创建会话分支',
    'message.branchUnavailable': '只能从已完成轮次的最后一条消息创建分支',
    'message.failure.auth': 'API Key 无效',
    'message.failure.accountSignedOut': '已退出 DeepSeek 登录，任务已停止',
    'message.maxTokens': '已达到输出 Token 上限',
    'message.turnUsage.model': '提供商 / 模型',
    'command.failed': '命令失败',
    'command.title': '命令',
    'json.truncated': '… 已截断，共 {total} 个字符',
  },
  'workspace': {
    'viewOptions.showArchived': '全部会话（含已归档）',
    'menu.fork': '创建会话分支',
    'archive.confirm.desc': '“{title}”仍有任务运行，归档前会先停止。之后可通过侧栏“全部会话（含已归档）”筛选找回会话，已停止的任务不会自动继续',
    'archive.confirm.subagents.one': '{n} 个运行中的子代理：{names}',
    'archive.confirm.subagents.other': '{n} 个运行中的子代理：{names}',
    'status.subagentsRunning.one': '{n} 个子代理运行中',
    'status.subagentsRunning.other': '{n} 个子代理运行中',
    'project.field.foldersHint': '目录变更对该工作区的所有会话生效，已有会话从下一轮开始使用新目录',
    'project.folder.unavailableReason': '路径不存在或不是文件夹',
  },
  'settings': {
    'developerTools.description': '显示运行轨迹、本轮代码差异和完整的 Agent 模式选项',
    'connection.connecting': '正在重新连接',
    'hostRelease.description': '服务版本已更新，请刷新页面加载新版本。刷新前已暂停热更新',
    'hostRelease.unknown': '未知版本',
  },
  'settings.account': {
    signOutDescription: '退出登录不会删除数据，你可以随时重新登录',
    signOutRunningDescription: '任务仍在运行，退出登录会中断任务。是否继续？',
    noResponse: '操作失败，请检查网络连接后重试',
    quotaDescription: '当前账号余额不足，无法开始新任务。可前往充值，也可稍后在“设置 → 通用设置”中充值',
  },
  'sidebarRight': {
    'command.fullscreen': '最大化工作区／恢复并排',
    'chrome.toFullscreen': '最大化工作区',
    'chrome.exitFullscreen': '恢复并排',
    'command.budget': '最多支持两个面板',
    'command.width': '空间不足，请先加宽侧栏',
    'dock.splitPaneDisabled': '最多支持两个面板',
    'dock.splitPaneNarrow': '空间不足，请先加宽侧栏',
    'tab.unavailable': '暂无支持此类内容的查看器',
  },
  'pluginManager': {
    unavailable: '当前环境不支持安装、启用或停用插件',
    chooseAddMethod: '选择插件添加方式',
    restartReasonNoHmr: '当前 profile 的更改需要重启后生效',
    metadataError: '插件信息有误：{error}',
    partsCountRunning: '{count} 个运行中',
    partsCountOff: '{count} 个已停用',
    partsCountFailed: '{count} 个异常',
    installGuideIdHint: '填写插件的 npm 包名（如 dsh-xxx 或 @作者/插件名），即安装说明中 dsh plugin add 或 pnpm add 后的内容',
  },
} satisfies Overrides
