/** Inline, model-generated suffixes over the public composer overlay seat. */
import type { PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { CSSProperties, ReactNode } from 'react'
import type { InteractionLocale } from '../prediction-language.ts'
import type { InteractionRequest, InteractionResult } from '../types.ts'
import type { PredictionFeedback } from './types.ts'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import css from './Interactions.module.css'
import { acceptPrediction } from './prediction.ts'

/** Owns no editor nodes: the invisible draft mirror and suffix never enter the document or clipboard. */
export function PredictionControls(props: Pick<PropsRuntime<'conversation.input.overlay'>, 'sessionId' | 'useInput' | 'inputActions' | 'useSession'> & PropsLocale<'extensions.interactions'> & {
  useProjection: (key: 'extensionInputPredictionTurn') => number | null | undefined
  run: (request: InteractionRequest, signal: AbortSignal) => Promise<InteractionResult>
  delay: number
  locale: () => InteractionLocale
  reportError: (error: unknown) => void
}): ReactNode {
  const { sessionId, useInput, inputActions, run, delay, reportError } = props
  const input = useInput(state => state)
  const completedSeq = props.useProjection('extensionInputPredictionTurn')
  const blocked = props.useSession(state => state.running || state.removed || state.openState !== 'open' || state.pendingSubmissions.length > 0)
  const current = useRef(input)
  current.current = input
  const anchor = useRef<HTMLSpanElement>(null)
  const composing = useRef(false)
  const [ready, setReady] = useState(false)
  const [available, setAvailable] = useState(false)
  const [feedback, setFeedback] = useState<PredictionFeedback | null>(null)
  const latest = useRef(feedback)
  const attempted = useRef<{ sessionId: typeof sessionId, seq: number } | undefined>(undefined)
  const pending = useRef<AbortController | undefined>(undefined)
  const [layout, setLayout] = useState<{ clip: CSSProperties, text: CSSProperties }>()
  const empty = input.draft === ''
  const followup = empty && typeof completedSeq === 'number' && !blocked && input.queue.length === 0
  const eligible = available && input.phase === 'plain' && (empty
    ? followup
    : ready && Boolean(input.draft.trim()))
  && !input.draft.trimStart().startsWith('/') && input.attachmentIds.length === 0 && input.occurrences.length === 0
  const afterTurnSeq = followup ? completedSeq : undefined
  latest.current = eligible && feedback?.sessionId === sessionId && feedback.input.draft === input.draft
    && feedback.input.draftRev === input.draftRev && feedback.afterTurnSeq === afterTurnSeq
    ? feedback
    : null

  useLayoutEffect(() => {
    const host = anchor.current
    const card = host?.closest<HTMLElement>('[data-composer-card]')
    const scroll = card?.querySelector<HTMLElement>('[data-input-scroll]')
    const field = scroll?.querySelector<HTMLElement>('[contenteditable]')
    if (!host || !card || !scroll || !field)
      return
    const document = field.ownerDocument
    const window = document.defaultView!
    const update = (): void => {
      const selection = document.getSelection()
      const span = inputActions.captureInsertion()
      const state = current.current
      setAvailable(field.getAttribute('contenteditable') === 'true' && !composing.current)
      setReady(field.getAttribute('contenteditable') === 'true' && !composing.current && document.activeElement === field && selection?.isCollapsed === true
        && field.contains(selection.anchorNode) && span.draftRev === state.draftRev
        && span.start === state.draft.length && span.end === state.draft.length)
      const base = host.getBoundingClientRect()
      const viewport = scroll.getBoundingClientRect()
      const rect = field.getBoundingClientRect()
      const style = window.getComputedStyle(field)
      setLayout({
        clip: {
          left: viewport.left - base.left,
          top: viewport.top - base.top,
          width: viewport.width,
          height: viewport.height,
        },
        text: {
          left: rect.left - viewport.left,
          top: rect.top - viewport.top,
          width: rect.width,
          font: style.font,
          letterSpacing: style.letterSpacing,
          lineHeight: style.lineHeight,
          padding: style.padding,
          whiteSpace: style.whiteSpace,
          wordBreak: style.wordBreak,
          overflowWrap: style.overflowWrap,
          textAlign: style.textAlign,
          direction: style.direction,
        } as CSSProperties,
      })
    }
    const start = (): void => {
      composing.current = true
      pending.current?.abort()
      setReady(false)
      setAvailable(false)
      setFeedback(null)
    }
    const end = (): void => {
      composing.current = false
      update()
    }
    const keydown = (event: KeyboardEvent): void => {
      if (event.isComposing || composing.current || event.keyCode === 229 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey)
        return
      const suggestion = latest.current
      if (event.key === 'Escape') {
        pending.current?.abort()
        setFeedback(null)
        if (suggestion !== null) {
          event.preventDefault()
          event.stopImmediatePropagation()
        }
      }
      else if (event.key === 'Tab' && suggestion?.kind === 'result'
        && suggestion.sessionId === sessionId && document.activeElement === field
        && acceptPrediction(suggestion.input, suggestion.result, () => current.current, inputActions)) {
        event.preventDefault()
        event.stopImmediatePropagation()
        setFeedback(null)
      }
    }
    field.addEventListener('keydown', keydown, true)
    field.addEventListener('compositionstart', start)
    field.addEventListener('compositionend', end)
    field.addEventListener('focus', update)
    field.addEventListener('blur', update)
    document.addEventListener('selectionchange', update)
    scroll.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    const observer = typeof ResizeObserver === 'undefined'
      ? undefined
      : new ResizeObserver(update)
    observer?.observe(scroll)
    observer?.observe(field)
    const editableObserver = new MutationObserver(update)
    editableObserver.observe(field, {
      attributes: true,
      attributeFilter: ['contenteditable'],
    })
    update()
    return () => {
      field.removeEventListener('keydown', keydown, true)
      field.removeEventListener('compositionstart', start)
      field.removeEventListener('compositionend', end)
      field.removeEventListener('focus', update)
      field.removeEventListener('blur', update)
      document.removeEventListener('selectionchange', update)
      scroll.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
      observer?.disconnect()
      editableObserver.disconnect()
      composing.current = false
    }
  }, [sessionId, inputActions])

  useEffect(() => {
    setFeedback(null)
    if (!eligible)
      return
    const abort = new AbortController()
    pending.current = abort
    const timer = setTimeout(() => {
      if (abort.signal.aborted || composing.current)
        return
      if (afterTurnSeq !== undefined) {
        if (attempted.current?.sessionId === sessionId && attempted.current.seq === afterTurnSeq)
          return
        attempted.current = { sessionId, seq: afterTurnSeq }
      }
      void run({
        kind: 'predict',
        sessionId,
        draft: input.draft,
        revision: input.draftRev,
        locale: props.locale(),
        ...(afterTurnSeq === undefined
          ? {}
          : { afterTurnSeq }),
      }, abort.signal).then((result) => {
        if (!abort.signal.aborted && result.sessionId === sessionId && result.revision === input.draftRev) {
          setFeedback({
            kind: 'result',
            sessionId,
            input,
            result,
            ...(afterTurnSeq === undefined
              ? {}
              : { afterTurnSeq }),
          })
        }
      }).catch((error: unknown) => {
        if (!abort.signal.aborted)
          reportError(error)
      })
    }, delay)
    return () => {
      clearTimeout(timer)
      abort.abort()
      pending.current = undefined
    }
  }, [
    input.draft,
    input.draftRev,
    eligible,
    afterTurnSeq,
    sessionId,
    run,
    delay,
    reportError,
  ])

  const suffix = latest.current?.result.suggestion
  return (
    <span ref={anchor} className={css.predictionAnchor} aria-hidden="true">
      {suffix !== undefined && suffix !== '' && layout !== undefined && (
        <span className={css.predictionClip} style={layout.clip}>
          <span className={css.predictionMirror} style={layout.text}>
            <span className={css.predictionDraft}>{input.draft}</span>
            <span data-input-suggestion>{suffix}</span>
          </span>
        </span>
      )}
    </span>
  )
}
