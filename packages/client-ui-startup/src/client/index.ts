import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import type { ReactNode } from 'react'
import type { StartupStepProps } from '../types.ts'
import type { StartupKey } from './locales.ts'
import { createElement, useEffect } from 'react'
import { InkStartup } from './InkStartup.tsx'
import { de, en, es, fr, ja, pt, ru, zh } from './locales.ts'

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    /** Independent ink introduction copy. */
    'extensions.startup': StartupKey
  }
}

/** Services required for the ordered welcome step and its dictionary. */
export const inject = ['slots', 'locale']

/**
 * Register a single introduction per client activation before account onboarding.
 * @param ctx Client plugin context; disposal removes the step and its resources.
 */
export function apply(ctx: Context): void {
  ctx.effect(() => ctx.locale.register('extensions.startup', { en, zh, ja, es, fr, de, ru, pt }))
  let completed = false
  const Introduction = (props: StartupStepProps): ReactNode => {
    const finished = completed
    useEffect(() => {
      if (finished)
        props.complete()
    }, [finished, props.complete])
    return finished
      ? null
      : createElement(InkStartup, {
          ...props,
          complete: () => {
            completed = true
            props.complete()
          },
        })
  }
  ctx.slots.inject('settings.onboarding', () => ctx.slots.register({
    name: 'settings.onboarding',
    id: 'extension-ink-startup',
    order: -200,
    locale: 'extensions.startup',
  }, Introduction))
}
