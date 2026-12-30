/** Message keys shared equally by all eight language dictionaries. */
type DictionaryKey =
  | 'errorTextOnly'
  | 'errorSessionRequired'
  | 'errorConversationUnavailable'
  | 'side'
  | 'btw'
  | 'reset'
  | 'complete'
  | 'loading'
  | 'failed'
  | 'cancel'
  | 'prediction'
  | 'sideHint'
  | 'close'
  | 'actions'
  | 'actionsDescription'
  | 'sideDescription'
  | 'btwDescription' | 'errorClosing' | 'errorQuickOnly' | 'errorSideOnly' | 'errorDraftLimit' | 'errorModelRequired' | 'errorPersistence' | 'errorReadOnly' | 'errorAccessDenied'

/** Complete en dictionary. */
export const en = {
  errorTextOnly: 'Side commands accept text only. Remove the attachments and retry.',
  errorSessionRequired: 'Reopen the conversation before using this command.',
  errorConversationUnavailable: 'The conversation is unavailable. Reopen it and retry.',
  side: 'Side conversation',
  btw: 'Quick question',
  reset: 'Clear side context',
  complete: 'Accept suggestion',
  loading: 'Loading…',
  failed: 'Interaction failed',
  cancel: 'Cancel suggestion',
  prediction: 'Input suggestion',
  sideHint: 'Each question receives completed main-thread updates; side messages stay independent',
  close: 'Close quick question',
  actions: 'Ask aside',
  actionsDescription: 'Open a side conversation or a quick question',
  sideDescription: 'Keep a separate thread for follow-up questions',
  btwDescription: 'Ask a short, read-only question about current progress',
  errorClosing: 'The interaction service is closing. Reopen the conversation and retry.',
  errorQuickOnly: 'Only a quick question can be closed here.',
  errorSideOnly: 'Only a side conversation can have its context cleared.',
  errorDraftLimit: 'The draft is too long for an input suggestion. Shorten it and retry.',
  errorModelRequired: 'Select a model before requesting an input suggestion.',
  errorPersistence: 'The new conversation could not be saved. Reopen the parent conversation and retry.',
  errorReadOnly: 'Quick questions require a provider that enforces read-only permissions.',
  errorAccessDenied: 'You do not have permission to use this conversation.',
} satisfies Record<DictionaryKey, string>

/** Complete zh dictionary. */
export const zh = {
  errorTextOnly: '支线对话命令仅支持文本，请移除附件后重试',
  errorSessionRequired: '请重新打开对话后再使用此命令',
  errorConversationUnavailable: '对话暂不可用，请重新打开后重试',
  side: '支线对话',
  btw: '临时提问',
  reset: '清空支线对话记录',
  complete: '接受建议',
  loading: '加载中…',
  failed: '请求失败',
  cancel: '取消建议',
  prediction: '输入建议',
  sideHint: '提问时同步主对话的最新进展，支线对话内容独立保留',
  close: '关闭临时提问',
  actions: '支线对话',
  actionsDescription: '打开支线对话或临时提问',
  sideDescription: '保留独立对话，可持续追问和查阅',
  btwDescription: '临时了解当前进度，使用只读权限',
  errorClosing: '交互服务正在关闭，请重新打开对话后重试。',
  errorQuickOnly: '这里只能关闭临时提问。',
  errorSideOnly: '只能清理支线对话的上下文。',
  errorDraftLimit: '草稿过长，无法生成输入建议。请缩短后重试。',
  errorModelRequired: '请先选择模型，再生成输入建议。',
  errorPersistence: '新对话保存失败，请重新打开主对话后重试。',
  errorReadOnly: '当前服务不支持临时提问所需的只读权限控制',
  errorAccessDenied: '没有权限使用此对话。',
} satisfies Record<DictionaryKey, string>

/** Complete ja dictionary. */
export const ja = {
  errorTextOnly: 'サイドコマンドはテキストのみ対応しています。添付を削除して再試行してください。',
  errorSessionRequired: '会話を開き直してからこのコマンドを使用してください。',
  errorConversationUnavailable: '会話を利用できません。開き直して再試行してください。',
  side: 'サイド会話',
  btw: 'クイック質問',
  reset: '会話履歴を消去',
  complete: '候補を採用',
  loading: '読み込み中…',
  failed: '操作に失敗しました',
  cancel: '候補生成を中止',
  prediction: '入力候補',
  sideHint: '質問ごとにメイン会話の完了済みの進捗を同期します。サイド会話は独立して保持されます。',
  close: 'クイック質問を閉じる',
  actions: '別の会話で質問',
  actionsDescription: 'サイド会話またはクイック質問を開く',
  sideDescription: '独立した会話で続けて質問する',
  btwDescription: '現在の進捗について読み取り専用で質問する',
  errorClosing: '対話サービスを終了中です。会話を開き直して再試行してください。',
  errorQuickOnly: 'ここで閉じられるのはクイック質問だけです。',
  errorSideOnly: 'サイド会話のコンテキストのみ消去できます。',
  errorDraftLimit: '入力候補には下書きが長すぎます。短くして再試行してください。',
  errorModelRequired: '入力候補を生成する前にモデルを選択してください。',
  errorPersistence: '新しい会話を保存できませんでした。親会話を開き直してください。',
  errorReadOnly: 'クイック質問には読み取り専用権限を強制するプロバイダーが必要です。',
  errorAccessDenied: 'この会話を使用する権限がありません。',
} satisfies Record<DictionaryKey, string>

/** Complete es dictionary. */
export const es = {
  errorTextOnly: 'Los comandos de consulta aparte solo aceptan texto. Quita los adjuntos y reinténtalo.',
  errorSessionRequired: 'Vuelve a abrir la conversación antes de usar este comando.',
  errorConversationUnavailable: 'La conversación no está disponible. Ábrela de nuevo y reinténtalo.',
  side: 'Conversación paralela',
  btw: 'Pregunta rápida',
  reset: 'Borrar contexto paralelo',
  complete: 'Aceptar sugerencia',
  loading: 'Cargando…',
  failed: 'La interacción falló',
  cancel: 'Cancelar sugerencia',
  prediction: 'Sugerencia de entrada',
  sideHint: 'Cada pregunta recibe los avances completados del hilo principal; los mensajes paralelos siguen siendo independientes.',
  close: 'Cerrar pregunta rápida',
  actions: 'Preguntar aparte',
  actionsDescription: 'Abrir una conversación paralela o una pregunta rápida',
  sideDescription: 'Mantener un hilo independiente para preguntas de seguimiento',
  btwDescription: 'Hacer una pregunta breve de solo lectura sobre el progreso',
  errorClosing: 'El servicio se está cerrando. Reabre la conversación y reintenta.',
  errorQuickOnly: 'Aquí solo se puede cerrar una pregunta rápida.',
  errorSideOnly: 'Solo se puede borrar el contexto de una conversación paralela.',
  errorDraftLimit: 'El borrador es demasiado largo para sugerencias. Acórtalo y reintenta.',
  errorModelRequired: 'Selecciona un modelo antes de solicitar una sugerencia.',
  errorPersistence: 'No se guardó la nueva conversación. Reabre la principal y reintenta.',
  errorReadOnly: 'Las preguntas rápidas requieren un proveedor que aplique permisos de solo lectura.',
  errorAccessDenied: 'No tienes permiso para usar esta conversación.',
} satisfies Record<DictionaryKey, string>

/** Complete fr dictionary. */
export const fr = {
  errorTextOnly: 'Les commandes de conversation parallèle acceptent uniquement du texte. Retirez les pièces jointes et réessayez.',
  errorSessionRequired: 'Rouvrez la conversation avant d’utiliser cette commande.',
  errorConversationUnavailable: 'La conversation est indisponible. Rouvrez-la et réessayez.',
  side: 'Conversation parallèle',
  btw: 'Question rapide',
  reset: 'Effacer le contexte parallèle',
  complete: 'Accepter la suggestion',
  loading: 'Chargement…',
  failed: 'Échec de l’interaction',
  cancel: 'Annuler la suggestion',
  prediction: 'Suggestion de saisie',
  sideHint: 'Chaque question reçoit les avancées terminées du fil principal ; les messages parallèles restent indépendants.',
  close: 'Fermer la question rapide',
  actions: 'Poser une question à part',
  actionsDescription: 'Ouvrir une conversation parallèle ou une question rapide',
  sideDescription: 'Conserver un fil indépendant pour les questions de suivi',
  btwDescription: 'Poser une brève question en lecture seule sur l’avancement',
  errorClosing: 'Le service se ferme. Rouvrez la conversation et réessayez.',
  errorQuickOnly: 'Seule une question rapide peut être fermée ici.',
  errorSideOnly: 'Seul le contexte d’une conversation parallèle peut être effacé.',
  errorDraftLimit: 'Le brouillon est trop long pour une suggestion. Raccourcissez-le et réessayez.',
  errorModelRequired: 'Choisissez un modèle avant de demander une suggestion.',
  errorPersistence: 'La nouvelle conversation n’a pas été enregistrée. Rouvrez la conversation principale.',
  errorReadOnly: 'Les questions rapides nécessitent un fournisseur imposant des droits de lecture seule.',
  errorAccessDenied: 'Vous n’avez pas le droit d’utiliser cette conversation.',
} satisfies Record<DictionaryKey, string>

/** Complete de dictionary. */
export const de = {
  errorTextOnly: 'Nebenfragen erlauben nur Text. Entferne die Anhänge und versuche es erneut.',
  errorSessionRequired: 'Öffne das Gespräch erneut, bevor du diesen Befehl verwendest.',
  errorConversationUnavailable: 'Das Gespräch ist nicht verfügbar. Öffne es erneut und wiederhole den Vorgang.',
  side: 'Nebengespräch',
  btw: 'Kurze Frage',
  reset: 'Nebenverlauf leeren',
  complete: 'Vorschlag übernehmen',
  loading: 'Wird geladen…',
  failed: 'Interaktion fehlgeschlagen',
  cancel: 'Vorschlag abbrechen',
  prediction: 'Eingabevorschlag',
  sideHint: 'Jede Frage erhält abgeschlossene Fortschritte des Hauptverlaufs; Nebenbeiträge bleiben unabhängig.',
  close: 'Kurze Frage schließen',
  actions: 'Nebenfrage stellen',
  actionsDescription: 'Nebengespräch oder kurze Frage öffnen',
  sideDescription: 'Separaten Verlauf für Rückfragen behalten',
  btwDescription: 'Kurze Frage zum Fortschritt mit reinem Lesezugriff stellen',
  errorClosing: 'Der Dienst wird beendet. Gespräch erneut öffnen und wiederholen.',
  errorQuickOnly: 'Hier können nur Kurzfragen geschlossen werden.',
  errorSideOnly: 'Nur der Kontext eines Nebengesprächs kann geleert werden.',
  errorDraftLimit: 'Der Entwurf ist für einen Vorschlag zu lang. Kürzen und erneut versuchen.',
  errorModelRequired: 'Vor einem Eingabevorschlag ein Modell auswählen.',
  errorPersistence: 'Neues Gespräch nicht gespeichert. Hauptgespräch neu öffnen und erneut versuchen.',
  errorReadOnly: 'Kurzfragen erfordern einen Anbieter, der reinen Lesezugriff erzwingt.',
  errorAccessDenied: 'Sie dürfen dieses Gespräch nicht verwenden.',
} satisfies Record<DictionaryKey, string>

/** Complete ru dictionary. */
export const ru = {
  errorTextOnly: 'Команды побочного диалога принимают только текст. Удалите вложения и повторите попытку.',
  errorSessionRequired: 'Откройте диалог заново перед использованием этой команды.',
  errorConversationUnavailable: 'Диалог недоступен. Откройте его заново и повторите попытку.',
  side: 'Параллельный диалог',
  btw: 'Быстрый вопрос',
  reset: 'Очистить контекст диалога',
  complete: 'Принять подсказку',
  loading: 'Загрузка…',
  failed: 'Ошибка взаимодействия',
  cancel: 'Отменить подсказку',
  prediction: 'Подсказка ввода',
  sideHint: 'Каждый вопрос получает завершённые обновления основного диалога; параллельные сообщения хранятся отдельно.',
  close: 'Закрыть быстрый вопрос',
  actions: 'Спросить отдельно',
  actionsDescription: 'Открыть параллельный диалог или быстрый вопрос',
  sideDescription: 'Вести отдельный диалог для уточнений',
  btwDescription: 'Задать короткий вопрос о ходе работы в режиме чтения',
  errorClosing: 'Сервис закрывается. Откройте диалог заново и повторите.',
  errorQuickOnly: 'Здесь можно закрыть только быстрый вопрос.',
  errorSideOnly: 'Очистить контекст можно только у параллельного диалога.',
  errorDraftLimit: 'Черновик слишком длинный для подсказки. Сократите и повторите.',
  errorModelRequired: 'Выберите модель перед запросом подсказки ввода.',
  errorPersistence: 'Новый диалог не сохранён. Откройте основной диалог заново.',
  errorReadOnly: 'Быстрым вопросам нужен провайдер с принудительным режимом чтения.',
  errorAccessDenied: 'Нет прав на использование этого диалога.',
} satisfies Record<DictionaryKey, string>

/** Complete pt dictionary. */
export const pt = {
  errorTextOnly: 'Os comandos de conversa paralela aceitam apenas texto. Remova os anexos e tente novamente.',
  errorSessionRequired: 'Reabra a conversa antes de usar este comando.',
  errorConversationUnavailable: 'A conversa está indisponível. Reabra e tente novamente.',
  side: 'Conversa paralela',
  btw: 'Pergunta rápida',
  reset: 'Limpar contexto paralelo',
  complete: 'Aceitar sugestão',
  loading: 'Carregando…',
  failed: 'Falha na interação',
  cancel: 'Cancelar sugestão',
  prediction: 'Sugestão de entrada',
  sideHint: 'Cada pergunta recebe os avanços concluídos da conversa principal; as mensagens paralelas permanecem independentes.',
  close: 'Fechar pergunta rápida',
  actions: 'Perguntar à parte',
  actionsDescription: 'Abrir uma conversa paralela ou pergunta rápida',
  sideDescription: 'Manter uma conversa separada para perguntas seguintes',
  btwDescription: 'Fazer uma pergunta breve, apenas de leitura, sobre o progresso',
  errorClosing: 'O serviço está fechando. Reabra a conversa e tente novamente.',
  errorQuickOnly: 'Apenas uma pergunta rápida pode ser fechada aqui.',
  errorSideOnly: 'Apenas o contexto de uma conversa paralela pode ser limpo.',
  errorDraftLimit: 'O rascunho é longo demais para sugestões. Reduza-o e tente novamente.',
  errorModelRequired: 'Selecione um modelo antes de solicitar uma sugestão.',
  errorPersistence: 'A nova conversa não foi salva. Reabra a conversa principal.',
  errorReadOnly: 'Perguntas rápidas exigem um provedor que imponha permissões de somente leitura.',
  errorAccessDenied: 'Você não tem permissão para usar esta conversa.',
} satisfies Record<DictionaryKey, string>

/** Message keys shared by the eight interaction dictionaries. */
export type InteractionKey = DictionaryKey
