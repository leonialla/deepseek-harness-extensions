/** Settings retains an index of original plugin pages through public navigation. */
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type { SnapshotStore } from '@deepseek-ai/dsh-client-store'
import type {} from '@deepseek-ai/dsh-client-ui-plugin-manager/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { ReactNode } from 'react'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import { Button, IconChevronRightOutlineRegular, PluginArtworkDefault, PluginArtworkLoop, PluginArtworkSearch, PluginArtworkSubagent, PluginArtworkTerminal } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { de, en, es, fr, ja, pt, ru, zh } from './locales.ts'
import css from './Overview.module.css'

interface Item { id: string, title: string, kind: 'subagent' | 'web' | 'loop' | 'terminal' | 'computer' | 'generic' }
interface Actions { hooks: { pluginItems: SnapshotStore<readonly Item[]> }, openItem: (id: string) => void, openList: () => void }
declare module '@deepseek-ai/dsh-client-ui-slots/client' { interface LocaleNamespaceMap { 'extensions.pluginSettings': keyof typeof en } }
/** Required public index, locale, and original navigation. */
export const inject = ['slots', 'locale', 'pluginNavigation']
/** @param props - Built-in page descriptors and original navigation actions. @returns The settings plugin index. */
export function PluginSettings(props: PropsRuntime<'settings.section'> & PropsLocale<'extensions.pluginSettings'> & InjectFace<Actions>): ReactNode {
  const items = props.usePluginItems(value => value)
  return (
    <section className={css.page}>
      <header className={css.header}>
        <div className={css.heading}>
          <h2>{props.t('title')}</h2>
          <p className={css.intro}>{props.t('intro')}</p>
        </div>
        <Button
          variant="outline"
          onClick={() => {
            props.close()
            props.openList()
          }}
        >
          {props.t('installed')}
        </Button>
      </header>
      <h3>{props.t('builtin')}</h3>
      <div className={css.items}>
        {items.map((item) => {
          const Icon = item.kind === 'terminal'
            ? PluginArtworkTerminal
            : item.kind === 'web'
              ? PluginArtworkSearch
              : item.kind === 'subagent'
                ? PluginArtworkSubagent
                : item.kind === 'loop'
                  ? PluginArtworkLoop
                  : PluginArtworkDefault
          return (
            <button
              type="button"
              data-plugin-settings-entry
              className={css.item}
              key={item.id}
              onClick={() => {
                props.close()
                props.openItem(item.id)
              }}
            >
              <span className={css.icon} aria-hidden="true"><Icon size={20} /></span>
              <span className={css.copy}>
                <strong>{item.title}</strong>
                <span className={css.description}>{props.t(item.kind)}</span>
              </span>
              <IconChevronRightOutlineRegular className={css.chevron} size={16} />
            </button>
          )
        })}
      </div>
      {items.length === 0
        ? <p role="status">{props.t('empty')}</p>
        : null}
    </section>
  )
}
/** @param ctx - Original slot registry and plugin navigation services. @returns Completion of scoped index registration. */
export function apply(ctx: Context): void {
  ctx.effect(() => ctx.locale.register('extensions.pluginSettings', { en, zh, ja, es, fr, de, ru, pt }))
  const items = createSnapshotStore<readonly Item[]>([])
  const sync = (): void => {
    items.set(ctx.slots.entries('plugins.item').flatMap((entry) => {
      const id = entry.options.id
      if (id === undefined)
        return []
      const kind: Item['kind'] = id.includes('subagent')
        ? 'subagent'
        : /web|search/u.test(id)
          ? 'web'
          : /loop/u.test(id)
            ? 'loop'
            : /shell|terminal/u.test(id)
              ? 'terminal'
              : /computer|cua/u.test(id)
                ? 'computer'
                : 'generic'
      return [
        { id, title: (typeof entry.options.label === 'function'
          ? entry.options.label()
          : entry.options.label) ?? id, kind },
      ]
    }))
  }
  ctx.effect(() => {
    sync()
    const stopSlots = ctx.slots.subscribe('plugins.item', sync)
    const stopLocale = ctx.locale.subscribe(sync)
    return () => {
      stopSlots()
      stopLocale()
    }
  })
  ctx.effect(() => ctx.slots.inject('settings.section', () => ctx.slots.register({
    name: 'settings.section',
    id: 'extension-plugins',
    order: 40,
    locale: 'extensions.pluginSettings',
    label: () => ctx.locale.bind('extensions.pluginSettings')('title'),
    inject: (): Actions => ({
      hooks: { pluginItems: items },
      openItem: id => ctx.pluginNavigation.openItem(id),
      openList: () => ctx.pluginNavigation.openList(),
    }),
  }, PluginSettings)))
}
