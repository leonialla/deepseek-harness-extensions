/**
 * Model-source classification shared by every surface that names a model:
 * the composer seat, the /model popup, the Subagent allowlist, and the
 * settings catalog editors. The classification reads the model identifier
 * alone, so a later release of any family is classified without a list.
 */
import type { ModelSourceBadge, ModelSourceKind, ModelSourceLabels } from './types.ts'

/** DeepSeek's own model names, with or without a version or variant suffix. */
const DEEPSEEK = /^deepseek(?:[-_.:]|v\d|r\d|chat|reasoner|$)/iu

/** The fenced families: Anthropic Claude, OpenAI GPT, and Google Gemini. */
const FENCED = /^(?:claude|gpt|chatgpt|gemini)(?:[\-_.:\d]|$)/iu

/** A catalog region prefix, as used by hosted catalogs that namespace model ids. */
const REGION = /^(?:us|eu|ap|apac|global)\./iu

/** A catalog vendor prefix, as used by hosted catalogs that namespace model ids. */
const VENDOR = /^(?:anthropic|openai|meta|google|amazon|cohere)\./iu

/**
 * Reduce a catalog model id to the part that names the model itself.
 * @param id - provider-owned model name, optionally prefixed with a catalog
 * namespace, a region, and a vendor.
 * @returns the identifier's own name, without those prefixes.
 */
export function modelLeaf(id: string): string {
  const trimmed = id.trim()
  const leaf = trimmed.slice(trimmed.lastIndexOf('/') + 1)
  return leaf.replace(REGION, '').replace(VENDOR, '')
}

/**
 * Classify one model from its identifier alone.
 * @param id - provider-owned model name, optionally prefixed with a catalog namespace.
 * @returns which family the identifier belongs to; `other` covers every name
 * that is neither DeepSeek nor a fenced family, including aliases.
 */
export function modelSourceKind(id: string): ModelSourceKind {
  const model = modelLeaf(id)
  if (DEEPSEEK.test(model))
    return 'deepseek'
  if (FENCED.test(model))
    return 'fenced'
  return 'other'
}

/**
 * Report whether a provider route is DeepSeek's own service.
 * @param route - the provider group, or just its id and custom-endpoint mark.
 * @param route.id - Provider route identity.
 * @param route.customEndpoint - Whether the provider uses a custom endpoint.
 * @returns true for a built-in DeepSeek origin that serves its own endpoint.
 */
export function isOfficialModelRoute(
  route: { readonly id: string, readonly customEndpoint?: true | undefined },
): boolean {
  return route.customEndpoint !== true && (route.id === 'deepseek-official' || route.id === 'deepseek-account')
}

/**
 * Build the badges one model row shows, channel first.
 * @param kind - the model's classification from {@link modelSourceKind}.
 * @param external - whether the route is outside DeepSeek's own service.
 * @param labels - the surface's localized badge labels.
 * @returns the badges in display order; empty for a DeepSeek model on an
 * official route, which carries no source badge.
 */
export function modelSourceBadges(
  kind: ModelSourceKind,
  external: boolean,
  labels: ModelSourceLabels,
): readonly ModelSourceBadge[] {
  const badges: ModelSourceBadge[] = []
  if (external)
    badges.push({ kind: 'external', label: labels.external, tone: 'neutral' })
  if (kind === 'fenced')
    badges.push({ kind: 'fenced', label: labels.fenced, tone: 'danger' })
  else if (kind === 'other')
    badges.push({ kind: 'other', label: labels.other, tone: 'warning' })
  return badges
}
