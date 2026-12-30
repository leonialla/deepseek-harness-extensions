/** File path navigation labels. */
export const en = {
  fullView: 'Full view',
  conversationTab: 'Conversation',
  workspaceTab: 'Workspace',
  exitFullView: 'Exit full view',
  navigation: 'File navigation',
  loading: 'Loading…',
  failed: 'Could not read this folder',
  retry: 'Retry',
  empty: 'This folder is empty',
  truncated: 'Some entries are omitted',
}
/** Locale keys owned by file navigation. */
export type NavigationKey = keyof typeof en
export const zh = {
  fullView: '完整视图',
  conversationTab: '对话',
  workspaceTab: '工作区',
  exitFullView: '退出完整视图',
  navigation: '文件导航',
  loading: '正在加载…',
  failed: '无法读取此文件夹',
  retry: '重试',
  empty: '此文件夹为空',
  truncated: '部分条目未显示',
} satisfies Record<NavigationKey, string>
export const ja = {
  fullView: '全体表示',
  conversationTab: '会話',
  workspaceTab: 'ワークスペース',
  exitFullView: '全体表示を終了',
  navigation: 'ファイルの移動',
  loading: '読み込み中…',
  failed: 'フォルダーを読み込めません',
  retry: '再試行',
  empty: 'フォルダーは空です',
  truncated: '一部の項目は表示されていません',
} satisfies Record<NavigationKey, string>
export const es = {
  fullView: 'Vista completa',
  conversationTab: 'Conversación',
  workspaceTab: 'Espacio de trabajo',
  exitFullView: 'Salir de vista completa',
  navigation: 'Navegación de archivos',
  loading: 'Cargando…',
  failed: 'No se pudo leer esta carpeta',
  retry: 'Reintentar',
  empty: 'Esta carpeta está vacía',
  truncated: 'Se omiten algunas entradas',
} satisfies Record<NavigationKey, string>
export const fr = {
  fullView: 'Vue complète',
  conversationTab: 'Conversation',
  workspaceTab: 'Espace de travail',
  exitFullView: 'Quitter la vue complète',
  navigation: 'Navigation des fichiers',
  loading: 'Chargement…',
  failed: 'Impossible de lire ce dossier',
  retry: 'Réessayer',
  empty: 'Ce dossier est vide',
  truncated: 'Certaines entrées sont omises',
} satisfies Record<NavigationKey, string>
export const de = {
  fullView: 'Vollansicht',
  conversationTab: 'Unterhaltung',
  workspaceTab: 'Arbeitsbereich',
  exitFullView: 'Vollansicht beenden',
  navigation: 'Dateinavigation',
  loading: 'Wird geladen…',
  failed: 'Dieser Ordner konnte nicht gelesen werden',
  retry: 'Erneut versuchen',
  empty: 'Dieser Ordner ist leer',
  truncated: 'Einige Einträge werden ausgelassen',
} satisfies Record<NavigationKey, string>
export const ru = {
  fullView: 'Полный вид',
  conversationTab: 'Диалог',
  workspaceTab: 'Рабочая область',
  exitFullView: 'Выйти из полного вида',
  navigation: 'Навигация по файлам',
  loading: 'Загрузка…',
  failed: 'Не удалось прочитать папку',
  retry: 'Повторить',
  empty: 'Папка пуста',
  truncated: 'Некоторые записи не показаны',
} satisfies Record<NavigationKey, string>
export const pt = {
  fullView: 'Vista completa',
  conversationTab: 'Conversa',
  workspaceTab: 'Área de trabalho',
  exitFullView: 'Sair da vista completa',
  navigation: 'Navegação de arquivos',
  loading: 'Carregando…',
  failed: 'Não foi possível ler esta pasta',
  retry: 'Tentar novamente',
  empty: 'Esta pasta está vazia',
  truncated: 'Algumas entradas foram omitidas',
} satisfies Record<NavigationKey, string>
