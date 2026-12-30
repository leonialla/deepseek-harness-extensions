/** Message keys shared equally by all eight language dictionaries. */
type DictionaryKey =
  | 'title'
  | 'intro'
  | 'installed'
  | 'builtin'
  | 'open'
  | 'subagent'
  | 'web'
  | 'loop'
  | 'terminal'
  | 'computer'
  | 'generic'
  | 'empty'

/** Complete en dictionary. */
export const en = {
  title: 'Plugins',
  intro: 'Install, enable and configure plugins',
  installed: 'Plugin list',
  builtin: 'Built-in plugin configuration',
  open: 'Open configuration',
  subagent: 'Set delegation limits, counts and models.',
  web: 'Choose providers for web search and fetching.',
  loop: 'Control how agents dispatch tool calls.',
  terminal: 'Set command duration and output limits.',
  computer: 'Configure direct computer interaction.',
  generic: 'Open this plugin’s original configuration page.',
  empty: 'No built-in configuration pages are available.',
} satisfies Record<DictionaryKey, string>

/** Complete zh dictionary. */
export const zh = {
  title: '插件',
  intro: '安装、启用和配置插件',
  installed: '插件列表',
  builtin: '内置插件配置',
  open: '打开配置',
  subagent: '设置子代理的嵌套层级、并发数量和模型',
  web: '选择网页搜索和读取服务',
  loop: '配置 Agent 调用工具的方式',
  terminal: '设置命令的运行时长和输出上限',
  computer: '配置 Agent 操作电脑的能力',
  generic: '配置此插件',
  empty: '暂无可用的内置配置页面',
} satisfies Record<DictionaryKey, string>

/** Complete ja dictionary. */
export const ja = {
  title: 'プラグイン',
  intro: 'プラグインのインストール、有効化、設定',
  installed: 'プラグイン一覧',
  builtin: '組み込みプラグインの設定',
  open: '設定を開く',
  subagent: '委任の深さ、数、モデルを設定します。',
  web: 'ウェブ検索と取得のプロバイダーを選びます。',
  loop: 'エージェントのツール呼び出し方法を設定します。',
  terminal: 'コマンドの実行時間と出力量を制限します。',
  computer: 'コンピューターの直接操作を設定します。',
  generic: 'このプラグインの元の設定画面を開きます。',
  empty: '設定可能なプラグインはありません。',
} satisfies Record<DictionaryKey, string>

/** Complete es dictionary. */
export const es = {
  title: 'Complementos',
  intro: 'Instalar, activar y configurar complementos',
  installed: 'Lista de complementos',
  builtin: 'Configuración de complementos integrados',
  open: 'Abrir configuración',
  subagent: 'Configurar límites, cantidad y modelos de delegación.',
  web: 'Elegir proveedores de búsqueda y lectura web.',
  loop: 'Controlar cómo los agentes ejecutan herramientas.',
  terminal: 'Limitar la duración y la salida de los comandos.',
  computer: 'Configurar la interacción directa con el equipo.',
  generic: 'Abrir la página de configuración original de este complemento.',
  empty: 'No hay complementos configurables.',
} satisfies Record<DictionaryKey, string>

/** Complete fr dictionary. */
export const fr = {
  title: 'Extensions',
  intro: 'Installer, activer et configurer les extensions',
  installed: 'Liste des extensions',
  builtin: 'Configuration des extensions intégrées',
  open: 'Ouvrir la configuration',
  subagent: 'Définir les limites, le nombre et les modèles de délégation.',
  web: 'Choisir les fournisseurs de recherche et de lecture web.',
  loop: 'Contrôler la façon dont les agents appellent les outils.',
  terminal: 'Limiter la durée et la sortie des commandes.',
  computer: 'Configurer l’interaction directe avec l’ordinateur.',
  generic: 'Ouvrir la page de configuration d’origine de cette extension.',
  empty: 'Aucune extension configurable.',
} satisfies Record<DictionaryKey, string>

/** Complete de dictionary. */
export const de = {
  title: 'Plugins',
  intro: 'Plugins installieren, aktivieren und konfigurieren',
  installed: 'Plugin-Liste',
  builtin: 'Integrierte Plugins konfigurieren',
  open: 'Konfiguration öffnen',
  subagent: 'Delegationsgrenzen, Anzahl und Modelle festlegen.',
  web: 'Anbieter für Websuche und Abruf wählen.',
  loop: 'Steuern, wie Agenten Werkzeuge aufrufen.',
  terminal: 'Befehlsdauer und Ausgabe begrenzen.',
  computer: 'Direkte Computerbedienung konfigurieren.',
  generic: 'Ursprüngliche Konfigurationsseite dieses Plugins öffnen.',
  empty: 'Keine konfigurierbaren Plugins.',
} satisfies Record<DictionaryKey, string>

/** Complete ru dictionary. */
export const ru = {
  title: 'Плагины',
  intro: 'Установка, включение и настройка плагинов',
  installed: 'Список плагинов',
  builtin: 'Настройки встроенных плагинов',
  open: 'Открыть настройки',
  subagent: 'Настройте ограничения, число и модели подчинённых агентов.',
  web: 'Выберите поставщиков поиска и загрузки веб-страниц.',
  loop: 'Настройте способ вызова инструментов агентами.',
  terminal: 'Ограничьте время и объём вывода команд.',
  computer: 'Настройте прямое управление компьютером.',
  generic: 'Откройте исходную страницу настроек этого плагина.',
  empty: 'Нет настраиваемых плагинов.',
} satisfies Record<DictionaryKey, string>

/** Complete pt dictionary. */
export const pt = {
  title: 'Plugins',
  intro: 'Instalar, ativar e configurar plugins',
  installed: 'Lista de plugins',
  builtin: 'Configuração dos plugins integrados',
  open: 'Abrir configuração',
  subagent: 'Definir limites, quantidade e modelos de delegação.',
  web: 'Escolher provedores de pesquisa e leitura da web.',
  loop: 'Controlar como os agentes chamam ferramentas.',
  terminal: 'Limitar a duração e a saída dos comandos.',
  computer: 'Configurar a interação direta com o computador.',
  generic: 'Abrir a página de configuração original deste plugin.',
  empty: 'Nenhum plugin configurável.',
} satisfies Record<DictionaryKey, string>
