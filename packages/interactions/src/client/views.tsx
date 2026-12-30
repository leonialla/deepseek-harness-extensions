import type { SnapshotStore } from '@deepseek-ai/dsh-client-store'
/** Public slot adapters for extension-owned child Sessions. */
import type { ConversationViewsProps } from '@deepseek-ai/dsh-client-ui-conversation/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import type { InjectFace, PropsLocale, PropsRenderFactories, PropsRenderSlots, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { ReactNode } from 'react'
import type {} from './index.tsx'
import type {} from './resource.ts'
import { Button, IconCloseOutlineRegular, Tooltip } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { ErrorText } from '@dsh-extensions/ui-compat/client'
import { useEffect, useRef, useState } from 'react'
import { AsideIcon } from './AsideIcon.tsx'
import { interactionError } from './error.ts'
import css from './Interactions.module.css'
import { extensionInteractionsAddress, parseInteractionAddress } from './resource.ts'

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface SlotMap {
    'extensions.interaction.conversation': { kind: 'single', scope: 'session' }
    'extensions.interaction.quick-conversation': { kind: 'single', scope: 'session' }
  }
}
function Chat({ renderSlot }: ConversationViewsProps): ReactNode {
  return renderSlot('conversation.session', { view: 'chat' })
}

/** @param props - Retained resource, context-reset action and original Conversation factories. @returns The sidebar context strip and independent conversation. */
export function InteractionTab(props: PropsRuntime<'sidebar.right.pane.tab'> & PropsRenderSlots<'extensions.interaction.conversation'> & PropsLocale<'extensions.interactions'> & { reset: (id: SessionId) => Promise<void> }): ReactNode {
  const { useResource, useTabInfo, SessionProvider, renderSlot, t, reset } = props
  const { tab } = useTabInfo()
  const resource = useResource<'extensioninteractions'>(tab.contentId)
  const child = parseInteractionAddress(tab.contentId)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<{ error: unknown }>()
  return (
    <section className={css.sidebar} aria-label={t('side')}>
      <div className={css.context}>
        <span>{t('sideHint')}</span>
        <Button
          size="sm"
          className={css.clearHistory}
          disabled={busy || child === undefined}
          onClick={() => {
            if (child === undefined)
              return
            setBusy(true)
            setError(undefined)
            void reset(child).catch((failure: unknown) => {
              setError({ error: failure })
            }).finally(() => {
              setBusy(false)
            })
          }}
        >
          {busy
            ? t('loading')
            : t('reset')}
        </Button>
      </div>
      {error !== undefined && (
        <p className={css.notice} role="alert">
          {t('failed')}
          :
          <ErrorText error={error.error} summary={interactionError(error.error, t)} />
        </p>
      )}
      <div className={css.conversation}>
        {resource.value === undefined
          ? (
              <p
                className={css.state}
                role={resource.status === 'failed'
                  ? 'alert'
                  : 'status'}
              >
                {t(resource.status === 'failed'
                  ? 'failed'
                  : 'loading')}
              </p>
            )
          : <SessionProvider session={resource.value}>{renderSlot('extensions.interaction.conversation', {})}</SessionProvider>}
      </div>
    </section>
  )
}

/** Measured, plugin-owned dock position; no original editor DOM is queried. */
export interface QuickQuestionBounds { readonly left: number, readonly top: number, readonly width: number, readonly height: number }
interface QuickQuestionInjected {
  hooks: { quickQuestions: SnapshotStore<ReadonlyMap<SessionId, SessionId>> }
  measure: (bounds: QuickQuestionBounds | undefined) => void
}
/** @param props - Current parent and a callback for its own dock element. @returns Reserved inline space while a quick question is open. */
export function QuickQuestionPanel(props: PropsRuntime<'conversation.input.dock'> & InjectFace<QuickQuestionInjected>): ReactNode {
  const { sessionId, useQuickQuestions, measure } = props
  const child = useQuickQuestions(value => value.get(sessionId))
  const anchor = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (child === undefined)
      return
    const element = anchor.current
    if (element === null)
      return
    let frame: number | undefined
    const update = (): void => {
      frame = undefined
      const rect = element.getBoundingClientRect()
      measure({
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      })
    }
    const schedule = (): void => {
      if (frame === undefined)
        frame = requestAnimationFrame(update)
    }
    const observer = new ResizeObserver(schedule)
    observer.observe(element)
    window.addEventListener('resize', schedule)
    window.addEventListener('scroll', schedule, true)
    update()
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', schedule)
      window.removeEventListener('scroll', schedule, true)
      if (frame !== undefined)
        cancelAnimationFrame(frame)
      measure(undefined)
    }
  }, [child, measure])
  return child === undefined
    ? null
    : <div ref={anchor} className={css.quickAnchor} aria-hidden="true" />
}

interface QuickOverlayInjected {
  hooks: {
    quickQuestions: SnapshotStore<ReadonlyMap<SessionId, SessionId>>
    quickBounds: SnapshotStore<ReadonlyMap<SessionId, QuickQuestionBounds>>
  }
  close: (parent: SessionId) => Promise<void>
}
type QuickOverlayProps = PropsRuntime<'shell.overlay'> & PropsRenderSlots<'extensions.interaction.quick-conversation'> & PropsLocale<'extensions.interactions'> & InjectFace<QuickOverlayInjected>
/** @param props - Independent shell frame and the dock positions supplied by visible parent composers. @returns Quick-question views aligned to their parent docks. */
export function QuickQuestionOverlay(props: QuickOverlayProps): ReactNode {
  const children = props.useQuickQuestions(value => value)
  const bounds = props.useQuickBounds(value => value)
  return [...children].map(([parent, child]) => {
    const position = bounds.get(parent)
    return position === undefined
      ? null
      : (
          <div key={parent} className={css.floating} style={position}>
            <QuickQuestionContent {...props} child={child} parent={parent} />
          </div>
        )
  })
}
function QuickQuestionContent(props: QuickOverlayProps & { child: SessionId, parent: SessionId }): ReactNode {
  const { child, parent, useResource, SessionProvider, renderSlot, t, close } = props
  const resource = useResource<'extensioninteractions'>(extensionInteractionsAddress(child))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<{ error: unknown }>()
  return (
    <section className={css.inline} aria-label={t('btw')}>
      <header className={css.inlineHeader}>
        <AsideIcon />
        <span>{t('btw')}</span>
        <Tooltip label={t('close')} side="top" portal>
          <Button
            size="sm"
            className={css.close}
            aria-label={t('close')}
            disabled={busy}
            icon={<IconCloseOutlineRegular size={16} />}
            onClick={() => {
              setBusy(true)
              setError(undefined)
              void close(parent).catch((failure: unknown) => {
                setError({ error: failure })
                setBusy(false)
              })
            }}
          />
        </Tooltip>
      </header>
      {error !== undefined && (
        <p className={css.notice} role="alert">
          {t('failed')}
          :
          <ErrorText error={error.error} summary={interactionError(error.error, t)} />
        </p>
      )}
      <div className={css.quickContent}>
        {resource.value === undefined
          ? (
              <p
                className={css.state}
                role={resource.status === 'failed'
                  ? 'alert'
                  : 'status'}
              >
                {t(resource.status === 'failed'
                  ? 'failed'
                  : 'loading')}
              </p>
            )
          : <SessionProvider session={resource.value}>{renderSlot('extensions.interaction.quick-conversation', {})}</SessionProvider>}
      </div>
    </section>
  )
}

/** @param props - Original Conversation factories. @returns A target-owned composer and transcript. */
export function InteractionConversation(props: PropsRuntime<'extensions.interaction.conversation'> & PropsRenderFactories): ReactNode {
  return props.renderFactorySlot('conversation.content', {
    variant: 'embedded',
    phase: 'active',
    hero: false,
    onWorkspaceSelected: async () => {},
  }, {
    slots: { views: Chat },
  })
}
