/** Present code typography through the existing theme stylesheet variables. */
import type { Context } from '@deepseek-ai/cordis'
import type { ThemeRuntime } from './index.ts'
import { fontFeatureSettings } from '../typography.ts'

/** @param ctx Owning Client scope. @param theme Current theme preferences and events. */
export function installCodeTypography(ctx: Context, theme: ThemeRuntime): void {
  if (typeof document === 'undefined')
    return
  ctx.effect(() => {
    const style = document.body.style
    const names = ['--dsh-code-font-weight', '--dsh-code-font-features'] as const
    const previous = names.map(name => [
      name,
      style.getPropertyValue(name),
      style.getPropertyPriority(name),
    ] as const)
    const sync = (): void => {
      const snapshot = theme.getExtendedTheme()
      style.setProperty(names[0], String(snapshot.codeFontWeight))
      style.setProperty(names[1], fontFeatureSettings(snapshot.codeFontLigatures))
    }
    sync()
    const dispose = ctx.on('extensions/theme-change', sync)
    return () => {
      dispose()
      for (const [name, value, priority] of previous) {
        if (value === '')
          style.removeProperty(name)
        else style.setProperty(name, value, priority)
      }
    }
  }, 'theme: code typography')
}
