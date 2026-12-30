/** Localized introduction message keys. */
export type StartupKey = keyof typeof en

/** Message keys shared equally by all eight language dictionaries. */
type DictionaryKey =
  | 'title'
  | 'motto'
  | 'start'

/** Complete en dictionary. */
export const en = {
  title: 'DeepSeek Harness',
  motto: 'Explore the unknown, more freely',
  start: 'Start',
} satisfies Record<DictionaryKey, string>

/** Complete zh dictionary. */
export const zh = {
  title: 'DeepSeek Harness',
  motto: '更自由地探索未至之境',
  start: '开始',
} satisfies Record<DictionaryKey, string>

/** Complete ja dictionary. */
export const ja = {
  title: 'DeepSeek Harness',
  motto: '未知の世界を、もっと自由に',
  start: '開始',
} satisfies Record<DictionaryKey, string>

/** Complete es dictionary. */
export const es = {
  title: 'DeepSeek Harness',
  motto: 'Explora lo desconocido con más libertad',
  start: 'Comenzar',
} satisfies Record<DictionaryKey, string>

/** Complete fr dictionary. */
export const fr = {
  title: 'DeepSeek Harness',
  motto: 'Explorez l’inconnu plus librement',
  start: 'Commencer',
} satisfies Record<DictionaryKey, string>

/** Complete de dictionary. */
export const de = {
  title: 'DeepSeek Harness',
  motto: 'Das Unbekannte freier erkunden',
  start: 'Starten',
} satisfies Record<DictionaryKey, string>

/** Complete ru dictionary. */
export const ru = {
  title: 'DeepSeek Harness',
  motto: 'Исследуйте неизведанное свободнее',
  start: 'Начать',
} satisfies Record<DictionaryKey, string>

/** Complete pt dictionary. */
export const pt = {
  title: 'DeepSeek Harness',
  motto: 'Explore o desconhecido com mais liberdade',
  start: 'Começar',
} satisfies Record<DictionaryKey, string>
