/** File path navigation labels. */
export const en = {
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
  navigation: '文件导航',
  loading: '正在加载…',
  failed: '无法读取此文件夹',
  retry: '重试',
  empty: '此文件夹为空',
  truncated: '部分条目未显示',
} satisfies Record<NavigationKey, string>
export const ja = {
  navigation: 'ファイルの移動',
  loading: '読み込み中…',
  failed: 'フォルダーを読み込めません',
  retry: '再試行',
  empty: 'フォルダーは空です',
  truncated: '一部の項目は表示されていません',
} satisfies Record<NavigationKey, string>
export const es = {
  navigation: 'Navegación de archivos',
  loading: 'Cargando…',
  failed: 'No se pudo leer esta carpeta',
  retry: 'Reintentar',
  empty: 'Esta carpeta está vacía',
  truncated: 'Se omiten algunas entradas',
} satisfies Record<NavigationKey, string>
export const fr = {
  navigation: 'Navigation des fichiers',
  loading: 'Chargement…',
  failed: 'Impossible de lire ce dossier',
  retry: 'Réessayer',
  empty: 'Ce dossier est vide',
  truncated: 'Certaines entrées sont omises',
} satisfies Record<NavigationKey, string>
export const de = {
  navigation: 'Dateinavigation',
  loading: 'Wird geladen…',
  failed: 'Dieser Ordner konnte nicht gelesen werden',
  retry: 'Erneut versuchen',
  empty: 'Dieser Ordner ist leer',
  truncated: 'Einige Einträge werden ausgelassen',
} satisfies Record<NavigationKey, string>
export const ru = {
  navigation: 'Навигация по файлам',
  loading: 'Загрузка…',
  failed: 'Не удалось прочитать папку',
  retry: 'Повторить',
  empty: 'Папка пуста',
  truncated: 'Некоторые записи не показаны',
} satisfies Record<NavigationKey, string>
export const pt = {
  navigation: 'Navegação de arquivos',
  loading: 'Carregando…',
  failed: 'Não foi possível ler esta pasta',
  retry: 'Tentar novamente',
  empty: 'Esta pasta está vazia',
  truncated: 'Algumas entradas foram omitidas',
} satisfies Record<NavigationKey, string>
