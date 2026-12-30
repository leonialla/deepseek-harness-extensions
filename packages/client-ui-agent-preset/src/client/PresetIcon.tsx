/** Stable visual identities for the built-in modes. */
import { IconAgentPresetOutlineRegular, IconCodeOutlineRegular, IconInspectOutlineRegular, IconListPenOutlineRegular, IconShieldOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives/client'

/**
 * @param props - Preset identity and host-controlled icon sizing.
 * @param props.id - Registered mode identity.
 * @param props.size - Glyph size in pixels.
 * @param props.className - Placement styles. @returns Its mode glyph, or the generic custom-preset glyph.
 */
export function PresetIcon(props: { id: string, size?: number, className?: string | undefined }): import('react').ReactNode {
  const { id, size = 16, className } = props

  const Icon = id === 'standard'
    ? IconCodeOutlineRegular
    : id === 'security'
      ? IconShieldOutlineRegular
      : id === 'reverse'
        ? IconInspectOutlineRegular
        : id === 'writing'
          ? IconListPenOutlineRegular
          : IconAgentPresetOutlineRegular
  return <Icon size={size} className={className} />
}
