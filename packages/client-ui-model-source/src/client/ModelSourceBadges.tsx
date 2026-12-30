import type { ModelSourceBadge } from './types.ts'
import { Tag } from '@deepseek-ai/dsh-client-ui-primitives/client'
import clsx from 'clsx'
import css from './ModelSourceBadges.module.css'

/**
 * Render one model row's source badges as one inline group, so a surface with
 * a single trailing cell can place both badges in it.
 * @param props - Badge group and placement.
 * @param props.badges - the badges from `modelSourceBadges`.
 * @param props.className - extra class for the group's placement.
 * @returns the badge group, or nothing when the model carries no badge.
 */
export function ModelSourceBadges(props: {
  badges: readonly ModelSourceBadge[]
  className?: string | undefined
}): import('react').ReactNode {
  const { badges, className } = props

  if (badges.length === 0)
    return null
  return (
    <span className={clsx(css.badges, className)}>
      {badges.map(badge => <Tag key={badge.kind} tone={badge.tone}>{badge.label}</Tag>)}
    </span>
  )
}
