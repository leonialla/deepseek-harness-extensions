import type { PresetGuideKey } from './guide-locales.ts'
/** Locale bundles for the agent-preset hero chip, header label, and management section. */

import { guideDe, guideEn, guideEs, guideFr, guideJa, guidePt, guideRu, guideZh } from './guide-locales.ts'

/** Locale keys these surfaces render. */
export type AgentPresetSettingsKey =
  | import('./display.ts').ProfessionalCopyKey

  | PresetGuideKey
  | 'modeActions'
  | 'configure' | 'modeConfig' | 'modeConfigHint' | 'selectCurrent'
  | 'builtInGroup'
  | 'customGroup'
  | 'seatHint'
  | 'composerSeatHint'
  | 'composerSeatLabel'
  | 'composerNoticeTitle'
  | 'composerNoticeBody'
  | 'headerHint'
  | 'nav'
  | 'sectionIntro'
  | 'setDefault'
  | 'view'
  | 'presetStandardName'
  | 'presetStandardDescription'
  | 'presetChatName'
  | 'presetChatDescription'
  | 'presetPtcName'
  | 'presetPtcDescription'
  | 'presetMinimalName'
  | 'presetMinimalDescription'
  | 'presetCordisName'
  | 'presetCordisDescription'
  | 'inUse'
  | 'noDescription'
  | 'brokenBadge'
  | 'switchBusy' | 'switchPersistenceFailed' | 'switchAccessDenied'
  | 'switchRefused'
  | 'standardUnavailable'
  | 'close'
  | 'creatorDraft'
  | 'createPlugin'
  | 'createPluginDescription'
  | 'createPluginChecking'
  | 'createPluginUnavailable'
  | 'createPluginMissing'

// The resolution itself is the shared fold in `dsh-agent-preset-registry/display`,
// re-exported here so every surface in this plugin reads one path; the
// Settings plugin list inlines the same fold over this plugin's dictionaries.
export { isBuiltInPreset, presetDisplayText } from './display.ts'
export type { PresetDisplaySource, PresetDisplayText } from '@deepseek-ai/dsh-agent-preset-registry/types'

/** Message keys shared equally by all eight language dictionaries. */
type DictionaryKey =
  | 'presetSecurityName'
  | 'presetSecurityDescription'
  | 'presetReverseName'
  | 'presetReverseDescription'
  | 'presetWritingName'
  | 'presetWritingDescription'
  | 'guideChatIntro'
  | 'guideChatExplanation'
  | 'guideChatUsage'
  | 'guideLibrary'
  | 'libraryTitle'
  | 'libraryText'
  | 'libraryIntro'
  | 'librarySearch'
  | 'libraryCount'
  | 'libraryEmpty'
  | 'libraryFix'
  | 'libraryCheck'
  | 'librarySource'
  | 'libraryLine'
  | 'guideReview'
  | 'guideSecurityChecks'
  | 'guideReverseIntro'
  | 'guideReverseExplanation'
  | 'guideReverseUsage'
  | 'guideSecurityIntro'
  | 'guideSecurityExplanation'
  | 'guideSecurityUsage'
  | 'guideWritingIntro'
  | 'guideWritingExplanation'
  | 'guideWritingUsage'
  | 'modeExplanation'
  | 'modeActions'
  | 'howToUse'
  | 'guideSections'
  | 'guideExampleTask'
  | 'guideCopy'
  | 'guideCopied'
  | 'guideFootnotes'
  | 'guideStandardIntro'
  | 'guideStandardExplanation'
  | 'guideStandardUsage'
  | 'guidePtcIntro'
  | 'guidePtcExplanation'
  | 'guidePtcUsage'
  | 'guideMinimalIntro'
  | 'guideMinimalExplanation'
  | 'guideMinimalUsage'
  | 'guideCordisIntro'
  | 'guideCordisExplanation'
  | 'guideCordisUsage'
  | 'configure'
  | 'modeConfig'
  | 'modeConfigHint'
  | 'selectCurrent'

  | 'builtInGroup'
  | 'customGroup'
  | 'sectionIntro'
  | 'seatHint'
  | 'composerSeatHint'
  | 'composerSeatLabel'
  | 'composerNoticeTitle'
  | 'composerNoticeBody'
  | 'headerHint'
  | 'nav'
  | 'setDefault'
  | 'view'
  | 'presetStandardName'
  | 'presetStandardDescription'
  | 'presetChatName'
  | 'presetChatDescription'
  | 'presetPtcName'
  | 'presetPtcDescription'
  | 'presetMinimalName'
  | 'presetMinimalDescription'
  | 'presetCordisName'
  | 'presetCordisDescription'
  | 'inUse'
  | 'noDescription'
  | 'brokenBadge'
  | 'switchRefused'
  | 'switchBusy'
  | 'switchPersistenceFailed'
  | 'switchAccessDenied'
  | 'standardUnavailable'
  | 'close'
  | 'creatorDraft'
  | 'createPlugin'
  | 'createPluginDescription'
  | 'createPluginChecking'
  | 'createPluginUnavailable'
  | 'createPluginMissing'

/** Complete en dictionary. */
export const en = {
  modeActions: 'More actions for {name}',
  ...guideEn,
  presetSecurityName: 'Security',
  presetSecurityDescription: 'Security analysis and testing: inspect code and configuration, reproduce issues, verify fixes, and retain evidence.',
  presetReverseName: 'Reverse engineering',
  presetReverseDescription: 'Trace application behavior, inspect binaries and protocols, and connect findings to verifiable evidence.',
  presetWritingName: 'Writing',
  presetWritingDescription: 'Fiction, scripts, and long-form writing: research, continue, and revise while preserving characters, viewpoint, and continuity.',
  configure: 'Configure',
  modeConfig: 'Mode configuration',
  modeConfigHint: 'Configure materials and options for this mode without switching the conversation.',
  selectCurrent: 'Select mode',
  builtInGroup: 'Built-in',
  customGroup: 'Custom',
  sectionIntro: 'Choose the mode for the current conversation. Configure each mode separately below.',
  seatHint: 'Choose the agent preset for your new task',
  composerSeatHint: 'Choose the agent preset this task continues with',
  composerSeatLabel: 'Agent preset: {name}',
  composerNoticeTitle: 'You can switch modes before starting the conversation',
  composerNoticeBody: 'The mode sets the agent’s tools and how it works. Use Standard mode to carry out tasks, or Chat mode for conversation and everyday search.',
  headerHint: 'The agent preset chosen when this task started',
  nav: 'Modes',
  setDefault: 'Set as new task default',
  view: 'View configuration',
  presetStandardName: 'Standard mode',
  presetStandardDescription: 'Work with code, files, and information. Suitable for most tasks, with search, editing, terminal commands, and other tools available as needed.',
  presetChatName: 'Chat mode',
  presetChatDescription: 'A conversation close to DeepSeek Chat on the web. It searches the web and reads links as needed, and does not read or change files or run commands.',
  presetPtcName: 'PTC mode',
  presetPtcDescription: 'Includes all Standard mode capabilities. Better suited to tasks that call tools in batches and then filter, organize, deduplicate, count, or summarize the results.',
  presetMinimalName: 'Minimal mode',
  presetMinimalDescription: 'The agent uses a terminal and image reading, with context compaction. Useful for testing and comparing its basic performance.',
  presetCordisName: 'Creator mode',
  presetCordisDescription: 'Customize DSH through conversation. Let the agent write plugins that add features or UI, or combine tools and prompts to create your own mode.',
  inUse: 'New task default',
  noDescription: 'No description.',
  brokenBadge: 'Failed to load',
  switchRefused: 'Could not switch to {name}: {reason}',
  switchBusy: 'Wait for the current task to finish before changing modes.',
  switchPersistenceFailed: 'The mode changed, but its conversation record could not be saved. Reopen this conversation before retrying.',
  switchAccessDenied: 'You do not have permission to change this conversation’s mode.',
  standardUnavailable: 'Standard mode is unavailable. Restore it or choose another available mode.',
  close: 'Close',
  creatorDraft: 'Let the agent help me create a preset',
  createPlugin: 'Let the agent create a plugin',
  createPluginDescription: 'Enter Creator mode and make your own DSH plugin',
  createPluginChecking: 'Checking whether Creator mode is available',
  createPluginUnavailable: 'Temporarily unavailable. Reopen this menu to retry',
  createPluginMissing: 'Creator mode is not included in this configuration',
} satisfies Record<DictionaryKey, string>

/** Complete zh dictionary. */
export const zh = {
  modeActions: '{name}的更多操作',
  ...guideZh,
  presetSecurityName: '渗透测试',
  presetSecurityDescription: '安全分析与测试：检查代码和配置、复现问题、验证修复，并保留可复核的操作与结果。',
  presetReverseName: '逆向工程',
  presetReverseDescription: '分析程序、二进制与协议，追踪调用和运行行为，用证据还原实现。',
  presetWritingName: '写作模式',
  presetWritingDescription: '小说、剧本与长文创作：整理资料、续写和润色，保持人物、视角与情节一致。',
  configure: '配置',
  modeConfig: '模式配置',
  modeConfigHint: '配置各模式的资料和选项，不会切换当前对话的模式',
  selectCurrent: '选择模式',
  builtInGroup: '内置',
  customGroup: '自定义',
  sectionIntro: '选择 Agent 的工具和工作方式。日常任务用「标准模式」，扩展 DSH 的能力用「创造模式」。',
  seatHint: '选择新任务的模式',
  composerSeatHint: '选择当前任务使用的模式',
  composerSeatLabel: 'Agent 预设：{name}',
  composerNoticeTitle: '开始对话前可以切换模式',
  composerNoticeBody: '会话模式会影响工具调用、工作方式等，执行任务可选用「标准模式」，聊天和日常搜索可用「聊天模式」。',
  headerHint: '任务开始时选择的 Agent 预设',
  nav: '模式',
  setDefault: '设为默认模式',
  view: '查看配置',
  presetStandardName: '标准模式',
  presetStandardDescription: '处理代码、文件和资料，适合大多数任务。Agent 会按需使用检索、编辑和终端等工具。',
  presetChatName: '聊天模式',
  presetChatDescription: '接近 DeepSeek 网页端的对话体验：按需联网搜索、阅读链接后作答。不读写文件，也不运行命令。',
  presetPtcName: 'PTC 模式',
  presetPtcDescription: '具备标准模式的全部能力，适合批量调用工具，以及筛选、整理、去重和汇总结果',
  presetMinimalName: '极简模式',
  presetMinimalDescription: 'Agent 使用终端和图片读取工具，并支持上下文压缩，适合测试和对比其基础表现。',
  presetCordisName: '创造模式',
  presetCordisDescription: '用对话定制 DSH：让 Agent 编写插件，添加新功能或界面；也能组合工具和提示词，创建自己的模式。',
  inUse: '默认模式',
  noDescription: '暂无描述。',
  brokenBadge: '加载失败',
  switchRefused: '无法切换到「{name}」：{reason}',
  switchBusy: '请等待当前任务结束后再切换模式。',
  switchPersistenceFailed: '模式已切换，但会话记录保存失败，请重新打开对话后重试',
  switchAccessDenied: '没有权限切换此对话的模式。',
  standardUnavailable: '标准模式不可用，请恢复该模式或选择其他可用模式。',
  close: '关闭',
  creatorDraft: '让 Agent 帮我创建预设模式',
  createPlugin: '让 Agent 创建插件',
  createPluginDescription: '进入创造模式，制作属于你的 DSH 插件',
  createPluginChecking: '正在确认创造模式是否可用',
  createPluginUnavailable: '暂时不可用，请重新打开菜单重试',
  createPluginMissing: '当前配置未提供创造模式',
} satisfies Record<DictionaryKey, string>

/** Complete ja dictionary. */
export const ja = {
  modeActions: '{name} のその他の操作',
  ...guideJa,
  presetSecurityName: '侵入テスト',
  presetSecurityDescription: 'コードと設定の調査、問題の再現、修正の検証を行い、確認可能な証拠を残します。',
  presetReverseName: 'リバースエンジニアリング',
  presetReverseDescription: 'プログラム、バイナリ、プロトコルを調査し、呼び出しや動作を証拠に基づいて説明します。',
  presetWritingName: '執筆モード',
  presetWritingDescription: '小説、脚本、長文の調査、続筆、改稿を行い、人物、視点、連続性を保ちます。',
  configure: '設定',
  modeConfig: 'モード設定',
  modeConfigHint: '現在の会話のモードを変えずに、資料と設定を変更します。',
  selectCurrent: 'モードを選択',
  builtInGroup: '組み込み',
  customGroup: 'カスタム',
  sectionIntro: 'エージェントのツールと動作を選択します。日々のタスクには標準モードを、DSH に機能を追加するにはクリエイターモードを使用してください。',
  seatHint: '新しいタスクで使用するエージェントプリセットを選択',
  composerSeatHint: 'このタスクを続けるエージェントプリセットを選択',
  composerSeatLabel: 'エージェントプリセット: {name}',
  composerNoticeTitle: '会話を始める前にモードを切り替えられます',
  composerNoticeBody: 'モードによって、エージェントのツールと動作が変わります。タスクの実行には標準モードを、会話や日常の検索にはチャットモードを使用してください。',
  headerHint: 'このタスクの開始時に選択されたエージェントプリセット',
  nav: 'エージェントプリセット',
  setDefault: '新しいタスクの既定に設定',
  view: '設定を表示',
  presetStandardName: '標準モード',
  presetStandardDescription: 'コード、ファイル、情報を扱います。検索、編集、ターミナルコマンドなどのツールを必要に応じて利用でき、ほとんどのタスクに適しています。',
  presetChatName: 'チャットモード',
  presetChatDescription: 'DeepSeek ウェブ版に近い会話体験です。必要に応じてウェブ検索やリンクの読み取りを行って回答します。ファイルの読み書きやコマンドの実行は行いません。',
  presetPtcName: 'PTC モード',
  presetPtcDescription: '標準モードのすべての機能を含みます。ツールを一括で呼び出し、その結果を絞り込み、整理、重複排除、集計、要約するタスクに適しています。',
  presetMinimalName: '最小モード',
  presetMinimalDescription: 'エージェントはターミナルと画像読み取りを使用し、コンテキスト圧縮にも対応します。基本的な性能のテストや比較に役立ちます。',
  presetCordisName: 'クリエイターモード',
  presetCordisDescription: '会話を通じて DSH をカスタマイズします。機能や UI を追加するプラグインをエージェントに書かせたり、ツールとプロンプトを組み合わせて独自のモードを作成したりできます。',
  inUse: '新しいタスクの既定',
  noDescription: '説明はありません。',
  brokenBadge: '読み込みに失敗',
  switchRefused: '{name} に切り替えられませんでした: {reason}',
  switchBusy: '現在のタスクが終了してからモードを変更してください。',
  switchPersistenceFailed: 'モードは変更しましたが、会話記録を保存できませんでした。会話を開き直して再試行してください。',
  switchAccessDenied: 'この会話のモードを変更する権限がありません。',
  standardUnavailable: '標準モードは利用できません。復元するか、利用可能な別のモードを選択してください。',
  close: '閉じる',
  creatorDraft: 'エージェントにプリセット作成を手伝ってもらう',
  createPlugin: 'エージェントにプラグインを作成してもらう',
  createPluginDescription: 'クリエイターモードに入り、独自の DSH プラグインを作成',
  createPluginChecking: 'クリエイターモードが利用可能か確認中',
  createPluginUnavailable: '一時的に利用できません。このメニューを開き直して再試行してください',
  createPluginMissing: 'この構成にはクリエイターモードが含まれていません',
} satisfies Record<DictionaryKey, string>

/** Complete es dictionary. */
export const es = {
  modeActions: 'Más acciones para {name}',
  ...guideEs,
  presetSecurityName: 'Pruebas de penetración',
  presetSecurityDescription: 'Analiza código y configuración, reproduce problemas, verifica correcciones y conserva pruebas.',
  presetReverseName: 'Ingeniería inversa',
  presetReverseDescription: 'Rastrea programas, binarios y protocolos y vincula los hallazgos con pruebas verificables.',
  presetWritingName: 'Modo de escritura',
  presetWritingDescription: 'Investiga, continúa y revisa ficción, guiones y textos largos manteniendo personajes, perspectiva y continuidad.',
  configure: 'Configurar',
  modeConfig: 'Configuración del modo',
  modeConfigHint: 'Configura materiales y opciones sin cambiar el modo de la conversación.',
  selectCurrent: 'Seleccionar modo',
  builtInGroup: 'Incorporado',
  customGroup: 'personalizado',
  sectionIntro: 'Elija las herramientas del agente y cómo funciona. Utilice el modo Estándar para las tareas diarias o el modo Creador para agregar capacidades a DSH.',
  seatHint: 'Elija el agente preestablecido para su nueva tarea',
  composerSeatHint: 'Elija el agente preestablecido con el que continúa esta tarea',
  composerSeatLabel: 'Agente preestablecido: {name}',
  composerNoticeTitle: 'Puede cambiar de modo antes de iniciar la conversación',
  composerNoticeBody: 'El modo define las herramientas del agente y cómo funciona. Utilice el modo Estándar para realizar tareas o el modo Chat para conversar y hacer búsquedas cotidianas.',
  headerHint: 'El agente preestablecido elegido cuando comenzó esta tarea',
  nav: 'Ajustes preestablecidos del agente',
  setDefault: 'Establecer como nueva tarea predeterminada',
  view: 'Ver configuración',
  presetStandardName: 'Modo estándar',
  presetStandardDescription: 'Trabaje con código, archivos e información. Adecuado para la mayoría de las tareas, con búsqueda, edición, comandos de terminal y otras herramientas disponibles según sea necesario.',
  presetChatName: 'Modo chat',
  presetChatDescription: 'Una conversación parecida a la de DeepSeek en la web. El agente busca en la web y lee enlaces cuando hace falta; no lee ni modifica archivos ni ejecuta comandos.',
  presetPtcName: 'Modo PTC',
  presetPtcDescription: 'Incluye todas las capacidades del modo Estándar. Más adecuado para tareas que llaman a herramientas en lotes y luego filtran, organizan, deduplican, cuentan o resumen los resultados.',
  presetMinimalName: 'modo mínimo',
  presetMinimalDescription: 'El agente utiliza un terminal y lectura de imágenes, con compactación de contexto. Útil para probar y comparar su rendimiento básico.',
  presetCordisName: 'Modo creador',
  presetCordisDescription: 'Personaliza DSH a través de la conversación. Deje que el agente escriba complementos que agreguen funciones o interfaz de usuario, o combine herramientas e indicaciones para crear su propio modo.',
  inUse: 'Nueva tarea predeterminada',
  noDescription: 'Sin descripción.',
  brokenBadge: 'No se pudo cargar',
  switchRefused: 'No se pudo cambiar a {name}: {reason}',
  switchBusy: 'Espera a que termine la tarea antes de cambiar de modo.',
  switchPersistenceFailed: 'El modo cambió, pero no se guardó el registro. Vuelve a abrir la conversación antes de reintentar.',
  switchAccessDenied: 'No tienes permiso para cambiar el modo de esta conversación.',
  standardUnavailable: 'El modo estándar no está disponible. Restáuralo o elige otro modo disponible.',
  close: 'Cerrar',
  creatorDraft: 'Deja que el agente me ayude a crear un preset',
  createPlugin: 'Deje que el agente cree un complemento',
  createPluginDescription: 'Ingrese al modo Creador y cree su propio complemento DSH',
  createPluginChecking: 'Comprobando si el modo Creador está disponible',
  createPluginUnavailable: 'Temporalmente no disponible. Vuelve a abrir este menú para volver a intentarlo.',
  createPluginMissing: 'El modo creador no está incluido en esta configuración.',
} satisfies Record<DictionaryKey, string>

/** Complete fr dictionary. */
export const fr = {
  modeActions: 'Plus d’actions pour {name}',
  ...guideFr,
  presetSecurityName: 'Tests d’intrusion',
  presetSecurityDescription: 'Analyse le code et la configuration, reproduit les problèmes, vérifie les corrections et conserve les preuves.',
  presetReverseName: 'Rétro-ingénierie',
  presetReverseDescription: 'Étudie programmes, binaires et protocoles et relie les constats à des preuves vérifiables.',
  presetWritingName: 'Mode rédaction',
  presetWritingDescription: 'Documente, poursuit et révise fiction, scripts et textes longs en préservant personnages, point de vue et continuité.',
  configure: 'Configurer',
  modeConfig: 'Configuration du mode',
  modeConfigHint: 'Configurez les documents et options sans changer le mode de la conversation.',
  selectCurrent: 'Choisir le mode',
  builtInGroup: 'Intégré',
  customGroup: 'Personnalisé',
  sectionIntro: 'Choisissez les outils de l’agent et son fonctionnement. Utilisez le mode Standard pour les tâches quotidiennes ou le mode Créateur pour ajouter des fonctionnalités à DSH.',
  seatHint: 'Choisissez le préréglage d\'agent pour votre nouvelle tâche',
  composerSeatHint: 'Choisissez le préréglage d\'agent avec lequel cette tâche continue',
  composerSeatLabel: 'Préréglage d\'agent : {name}',
  composerNoticeTitle: 'Vous pouvez changer de mode avant de commencer la conversation',
  composerNoticeBody: 'Le mode définit les outils de l’agent et son fonctionnement. Utilisez le mode Standard pour réaliser des tâches ou le mode Discussion pour converser et faire des recherches courantes.',
  headerHint: 'Le préréglage d\'agent choisi au démarrage de cette tâche',
  nav: 'Préréglages d\'agent',
  setDefault: 'Définir comme nouvelle tâche par défaut',
  view: 'Afficher la configuration',
  presetStandardName: 'Mode standard',
  presetStandardDescription: 'Travaillez avec du code, des fichiers et des informations. Convient à la plupart des tâches, avec recherche, édition, commandes de terminal et autres outils disponibles selon les besoins.',
  presetChatName: 'Mode discussion',
  presetChatDescription: 'Une conversation proche de celle de DeepSeek sur le web. L\'agent recherche sur le web et lit des liens au besoin ; il ne lit ni ne modifie de fichiers et n\'exécute aucune commande.',
  presetPtcName: 'Mode PTC',
  presetPtcDescription: 'Inclut toutes les fonctionnalités du mode Standard. Mieux adapté aux tâches qui appellent des outils par lots, puis filtrent, organisent, dédupliquent, comptent ou résument les résultats.',
  presetMinimalName: 'Mode minimal',
  presetMinimalDescription: 'L\'agent utilise un terminal et une lecture d\'image, avec compactage du contexte. Utile pour tester et comparer ses performances de base.',
  presetCordisName: 'Mode Créateur',
  presetCordisDescription: 'Personnalisez DSH via la conversation. Laissez l\'agent écrire des plugins qui ajoutent des fonctionnalités ou une interface utilisateur, ou combinez des outils et des invites pour créer votre propre mode.',
  inUse: 'Nouvelle tâche par défaut',
  noDescription: 'Aucune description.',
  brokenBadge: 'Échec du chargement',
  switchRefused: 'Impossible de passer à {name} : {reason}',
  switchBusy: 'Attendez la fin de la tâche avant de changer de mode.',
  switchPersistenceFailed: 'Le mode a changé, mais le journal n’a pas été enregistré. Rouvrez la conversation avant de réessayer.',
  switchAccessDenied: 'Vous n’avez pas le droit de changer le mode de cette conversation.',
  standardUnavailable: 'Le mode standard n\'est pas disponible. Restaurez-le ou choisissez un autre mode disponible.',
  close: 'Fermer',
  creatorDraft: 'Laissez l\'agent m\'aider à créer un préréglage',
  createPlugin: 'Laissez l\'agent créer un plugin',
  createPluginDescription: 'Entrez en mode Créateur et créez votre propre plugin DSH',
  createPluginChecking: 'Vérifier si le mode Créateur est disponible',
  createPluginUnavailable: 'Temporairement indisponible. Rouvrez ce menu pour réessayer',
  createPluginMissing: 'Le mode Créateur n\'est pas inclus dans cette configuration',
} satisfies Record<DictionaryKey, string>

/** Complete de dictionary. */
export const de = {
  modeActions: 'Weitere Aktionen für {name}',
  ...guideDe,
  presetSecurityName: 'Penetrationstests',
  presetSecurityDescription: 'Code und Konfiguration prüfen, Probleme reproduzieren, Korrekturen verifizieren und Belege bewahren.',
  presetReverseName: 'Reverse Engineering',
  presetReverseDescription: 'Programmverhalten, Binärdateien und Protokolle untersuchen und mit prüfbaren Belegen erklären.',
  presetWritingName: 'Schreibmodus',
  presetWritingDescription: 'Erzählungen, Drehbücher und lange Texte recherchieren, fortsetzen und überarbeiten; Figuren, Perspektive und Kontinuität bewahren.',
  configure: 'Konfigurieren',
  modeConfig: 'Moduskonfiguration',
  modeConfigHint: 'Materialien und Optionen konfigurieren, ohne den Gesprächsmodus zu wechseln.',
  selectCurrent: 'Modus auswählen',
  builtInGroup: 'Eingebaut',
  customGroup: 'Benutzerdefiniert',
  sectionIntro: 'Wählen Sie die Tools des Agenten und deren Funktionsweise aus. Verwenden Sie den Standardmodus für alltägliche Aufgaben oder den Creator-Modus, um DSH Funktionen hinzuzufügen.',
  seatHint: 'Wählen Sie die Agentenvoreinstellung für Ihre neue Aufgabe',
  composerSeatHint: 'Wählen Sie die Agentenvoreinstellung, mit der diese Aufgabe fortgesetzt wird',
  composerSeatLabel: 'Agentenvoreinstellung: {name}',
  composerNoticeTitle: 'Sie können den Modus wechseln, bevor Sie die Unterhaltung beginnen',
  composerNoticeBody: 'Der Modus legt die Tools des Agenten und seine Arbeitsweise fest. Verwenden Sie den Standardmodus für Aufgaben oder den Chatmodus für Unterhaltungen und alltägliche Suchen.',
  headerHint: 'Die Agentenvoreinstellung, die beim Start dieser Aufgabe ausgewählt wurde',
  nav: 'Agentenvoreinstellungen',
  setDefault: 'Als Standard für neue Aufgabe festlegen',
  view: 'Konfiguration anzeigen',
  presetStandardName: 'Standardmodus',
  presetStandardDescription: 'Arbeiten Sie mit Code, Dateien und Informationen. Geeignet für die meisten Aufgaben, da bei Bedarf Suche, Bearbeitung, Terminalbefehle und andere Tools verfügbar sind.',
  presetChatName: 'Chatmodus',
  presetChatDescription: 'Eine Unterhaltung ähnlich wie mit DeepSeek im Web. Der Agent sucht bei Bedarf im Web und liest Links; er liest und ändert keine Dateien und führt keine Befehle aus.',
  presetPtcName: 'PTC-Modus',
  presetPtcDescription: 'Beinhaltet alle Funktionen des Standardmodus. Besser geeignet für Aufgaben, bei denen Tools stapelweise aufgerufen und die Ergebnisse dann gefiltert, organisiert, dedupliziert, gezählt oder zusammengefasst werden.',
  presetMinimalName: 'Minimalmodus',
  presetMinimalDescription: 'Der Agent verwendet ein Terminal und das Lesen von Bildern mit Kontextkomprimierung. Nützlich zum Testen und Vergleichen der Grundleistung.',
  presetCordisName: 'Erstellermodus',
  presetCordisDescription: 'Passen Sie DSH durch Gespräche an. Lassen Sie den Agenten Plugins schreiben, die Funktionen oder Benutzeroberflächen hinzufügen, oder kombinieren Sie Tools und Eingabeaufforderungen, um Ihren eigenen Modus zu erstellen.',
  inUse: 'Neuer Aufgabenstandard',
  noDescription: 'Keine Beschreibung.',
  brokenBadge: 'Laden fehlgeschlagen',
  switchRefused: 'Konnte nicht zu {name} wechseln: {reason}',
  switchBusy: 'Warten Sie vor dem Moduswechsel auf das Ende der Aufgabe.',
  switchPersistenceFailed: 'Modus geändert, Gesprächsprotokoll aber nicht gespeichert. Gespräch vor erneutem Versuch neu öffnen.',
  switchAccessDenied: 'Sie dürfen den Modus dieses Gesprächs nicht ändern.',
  standardUnavailable: 'Der Standardmodus ist nicht verfügbar. Stellen Sie es wieder her oder wählen Sie einen anderen verfügbaren Modus.',
  close: 'Schließen',
  creatorDraft: 'Lassen Sie sich vom Agenten beim Erstellen einer Voreinstellung helfen',
  createPlugin: 'Lassen Sie den Agenten ein Plugin erstellen',
  createPluginDescription: 'Wechseln Sie in den Erstellermodus und erstellen Sie Ihr eigenes DSH-Plugin',
  createPluginChecking: 'Prüfen, ob der Creator-Modus verfügbar ist',
  createPluginUnavailable: 'Vorübergehend nicht verfügbar. Öffnen Sie dieses Menü erneut, um es erneut zu versuchen',
  createPluginMissing: 'Der Creator-Modus ist in dieser Konfiguration nicht enthalten',
} satisfies Record<DictionaryKey, string>

/** Complete ru dictionary. */
export const ru = {
  modeActions: 'Другие действия для {name}',
  ...guideRu,
  presetSecurityName: 'Тестирование на проникновение',
  presetSecurityDescription: 'Проверка кода и настроек, воспроизведение проблем, проверка исправлений и сохранение доказательств.',
  presetReverseName: 'Обратная разработка',
  presetReverseDescription: 'Изучение программ, бинарных файлов и протоколов с подтверждением выводов проверяемыми данными.',
  presetWritingName: 'Режим написания',
  presetWritingDescription: 'Подготовка, продолжение и редактура прозы, сценариев и длинных текстов с сохранением персонажей, перспективы и связности.',
  configure: 'Настроить',
  modeConfig: 'Настройки режима',
  modeConfigHint: 'Настройте материалы и параметры без смены режима текущего диалога.',
  selectCurrent: 'Выбрать режим',
  builtInGroup: 'Встроенный',
  customGroup: 'Пользовательский',
  sectionIntro: 'Выберите инструменты агента и то, как он работает. Используйте стандартный режим для повседневных задач или режим создателя, чтобы расширить возможности DSH.',
  seatHint: 'Выберите пресет агента для вашей новой задачи',
  composerSeatHint: 'Выберите пресет агента, с которым продолжится эта задача',
  composerSeatLabel: 'Пресет агента: {name}',
  composerNoticeTitle: 'Перед началом диалога можно сменить режим',
  composerNoticeBody: 'Режим определяет инструменты агента и то, как он работает. Используйте стандартный режим для выполнения задач или режим чата для общения и повседневного поиска.',
  headerHint: 'Пресет агента, выбранный при запуске этой задачи',
  nav: 'Пресеты агента',
  setDefault: 'Сделать по умолчанию для новых задач',
  view: 'Посмотреть конфигурацию',
  presetStandardName: 'Стандартный режим',
  presetStandardDescription: 'Работает с кодом, файлами и информацией. Подходит для большинства задач: поиск, редактирование, команды терминала и другие инструменты доступны по мере необходимости.',
  presetChatName: 'Режим чата',
  presetChatDescription: 'Диалог, близкий к веб-версии DeepSeek. Агент при необходимости ищет в интернете и читает ссылки; он не читает и не изменяет файлы и не выполняет команды.',
  presetPtcName: 'Режим PTC',
  presetPtcDescription: 'Включает все возможности стандартного режима. Лучше подходит для задач, которые вызывают инструменты в пакетном режиме, а затем фильтруют, упорядочивают, очищают от дубликатов, подсчитывают или обобщают результаты.',
  presetMinimalName: 'Минимальный режим',
  presetMinimalDescription: 'Агент использует терминал и чтение изображений, а также поддерживает сжатие контекста. Полезно для тестирования и сравнения его базовой производительности.',
  presetCordisName: 'Режим создателя',
  presetCordisDescription: 'Позволяет настраивать DSH в диалоге. Агент может писать плагины, которые добавляют функции или элементы интерфейса, а также комбинировать инструменты и промпты, чтобы создать ваш собственный режим.',
  inUse: 'По умолчанию для новых задач',
  noDescription: 'Нет описания.',
  brokenBadge: 'Не удалось загрузить',
  switchRefused: 'Не удалось переключиться на {name}: {reason}',
  switchBusy: 'Дождитесь завершения текущей задачи перед сменой режима.',
  switchPersistenceFailed: 'Режим изменён, но журнал не сохранён. Перед повтором откройте диалог заново.',
  switchAccessDenied: 'Нет прав на смену режима этого диалога.',
  standardUnavailable: 'Стандартный режим недоступен. Восстановите его или выберите другой доступный режим.',
  close: 'Закрыть',
  creatorDraft: 'Создать пресет с помощью агента',
  createPlugin: 'Создать плагин с помощью агента',
  createPluginDescription: 'Войдите в режим создателя и создайте свой собственный плагин DSH',
  createPluginChecking: 'Проверка доступности режима создателя',
  createPluginUnavailable: 'Временно недоступно. Откройте это меню еще раз, чтобы повторить попытку',
  createPluginMissing: 'Режим создателя не включен в эту конфигурацию',
} satisfies Record<DictionaryKey, string>

/** Complete pt dictionary. */
export const pt = {
  modeActions: 'Mais ações para {name}',
  ...guidePt,
  presetSecurityName: 'Testes de invasão',
  presetSecurityDescription: 'Analise código e configurações, reproduza problemas, verifique correções e preserve evidências.',
  presetReverseName: 'Engenharia reversa',
  presetReverseDescription: 'Investigue programas, binários e protocolos e relacione achados a evidências verificáveis.',
  presetWritingName: 'Modo de escrita',
  presetWritingDescription: 'Pesquise, continue e revise ficção, roteiros e textos longos preservando personagens, perspectiva e continuidade.',
  configure: 'Configurar',
  modeConfig: 'Configuração do modo',
  modeConfigHint: 'Configure materiais e opções sem alterar o modo da conversa.',
  selectCurrent: 'Selecionar modo',
  builtInGroup: 'Integrado',
  customGroup: 'Personalizado',
  sectionIntro: 'Escolha as ferramentas do agente e como funciona. Use o modo Padrão para tarefas diárias ou o modo Criador para adicionar recursos ao DSH.',
  seatHint: 'Escolha a predefinição de agente para sua nova tarefa',
  composerSeatHint: 'Escolha a predefinição de agente com a qual esta tarefa continua',
  composerSeatLabel: 'Predefinição de agente: {name}',
  composerNoticeTitle: 'Você pode trocar de modo antes de começar a conversa',
  composerNoticeBody: 'O modo define as ferramentas do agente e como ele funciona. Use o modo Padrão para executar tarefas ou o modo de conversa para conversar e fazer buscas do dia a dia.',
  headerHint: 'A predefinição do agente escolhida quando esta tarefa foi iniciada',
  nav: 'Predefinições de agente',
  setDefault: 'Definir como nova tarefa padrão',
  view: 'Ver configuração',
  presetStandardName: 'Modo padrão',
  presetStandardDescription: 'Trabalhe com código, arquivos e informações. Adequado para a maioria das tarefas, com pesquisa, edição, comandos de terminal e outras ferramentas disponíveis conforme necessário.',
  presetChatName: 'Modo de conversa',
  presetChatDescription: 'Uma conversa parecida com a do DeepSeek na web. O agente pesquisa na web e lê links quando necessário; ele não lê nem altera arquivos e não executa comandos.',
  presetPtcName: 'modo PTC',
  presetPtcDescription: 'Inclui todos os recursos do modo Padrão. Mais adequado para tarefas que chamam ferramentas em lotes e depois filtram, organizam, desduplicam, contam ou resumem os resultados.',
  presetMinimalName: 'Modo mínimo',
  presetMinimalDescription: 'O agente utiliza terminal e leitura de imagens, com compactação de contexto. Útil para testar e comparar seu desempenho básico.',
  presetCordisName: 'Modo criador',
  presetCordisDescription: 'Personalize DSH por meio de conversa. Deixe o agente escrever plug-ins que adicionem recursos ou UI, ou combine ferramentas e prompts para criar seu próprio modo.',
  inUse: 'Novo padrão de tarefa',
  noDescription: 'Nenhuma descrição.',
  brokenBadge: 'Falha ao carregar',
  switchRefused: 'Não foi possível mudar para {name}: {reason}',
  switchBusy: 'Aguarde a tarefa terminar antes de mudar de modo.',
  switchPersistenceFailed: 'O modo mudou, mas o registro não foi salvo. Reabra a conversa antes de tentar novamente.',
  switchAccessDenied: 'Você não tem permissão para mudar o modo desta conversa.',
  standardUnavailable: 'O modo padrão não está disponível. Restaure-o ou escolha outro modo disponível.',
  close: 'Fechar',
  creatorDraft: 'Deixe o agente me ajudar a criar uma predefinição',
  createPlugin: 'Deixe o agente criar um plugin',
  createPluginDescription: 'Entre no modo Criador e crie seu próprio plug-in DSH',
  createPluginChecking: 'Verificando se o modo Criador está disponível',
  createPluginUnavailable: 'Temporariamente indisponível. Reabra este menu para tentar novamente',
  createPluginMissing: 'O modo criador não está incluído nesta configuração',
} satisfies Record<DictionaryKey, string>
