/** A regional Chinese language pack that leaves official dictionary ownership intact. */
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import { dictionaries } from './dictionaries.ts'

/** The original locale service owns selection, persistence and fallback. */
export const inject = ['locale']

/** @param ctx - Owning plugin context; disposal unregisters the language and its dictionaries. */
export function apply(ctx: Context): void {
  ctx.effect(function* () {
    for (const [namespace, dictionary] of Object.entries(dictionaries))
      yield ctx.locale.register(namespace, 'zh-CN', dictionary)
    yield ctx.locale.addLanguage({ id: 'zh-CN', label: '简体中文', fallback: 'zh' })
  }, 'locale-zh: reviewed Chinese language pack')
}
