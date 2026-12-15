import { SUPPORTED_LOCALES, type LangCode } from '../../i18n/catalog'
import { productProductionText, type ProductProductionKey } from '../../i18n/product-production'
import type { MessageParams } from '../../i18n/types'
import type { AvgMediaBriefV1, AvgVisualBibleV1, AvgVisualDesignKindV1 } from './visual-planning-contract'

/** Product departments stay outside the long-form planner's domain list. */
export const AVG_VISUAL_PLANNING_AGENT_IDS_V1 = [
  'avg-art-director', 'avg-character-designer', 'avg-environment-designer', 'avg-prop-designer',
] as const
export const AVG_VISUAL_PLANNING_CONTEXT_V1 = 'product-production.avg-visual-planning-inputs'
export const AVG_VISUAL_TEXT_CAPABILITY_V4 = 'avg.visual.planning.text'
/** Technical image dispatch is separate from semantic art direction. */
export const AVG_COMPILED_IMAGE_AGENT_V4 = 'avg-image-operator'
export const AVG_COMPILED_IMAGE_SKILL_V4 = 'avg.compiled-image-request.v1'
export const AVG_VISUAL_PLANNING_ROLES_V1 = [
  { agentId: 'avg-art-director', skillId: 'avg.visual-bible.v1', label: productProductionText('zh-CN', 'avgPlanning0'), subjectKind: null, outputTokens: 16_000 },
  { agentId: 'avg-character-designer', skillId: 'avg.character-assets.v1', label: productProductionText('zh-CN', 'avgPlanning1'), subjectKind: 'character', outputTokens: 12_000 },
  { agentId: 'avg-environment-designer', skillId: 'avg.environment-assets.v1', label: productProductionText('zh-CN', 'avgPlanning2'), subjectKind: 'environment', outputTokens: 12_000 },
  { agentId: 'avg-prop-designer', skillId: 'avg.prop-assets.v1', label: productProductionText('zh-CN', 'avgPlanning3'), subjectKind: 'prop', outputTokens: 12_000 },
] as const

export function avgVisualPlanningRoleV1(kind: AvgVisualDesignKindV1 | null, locale: LangCode = 'zh-CN') {
  const role = AVG_VISUAL_PLANNING_ROLES_V1.find(role => role.subjectKind === kind)!
  if (locale === 'zh-CN') return role
  const key = kind === null ? 'avgPlanning0' : kind === 'character' ? 'avgPlanning1' : kind === 'environment' ? 'avgPlanning2' : 'avgPlanning3'
  return { ...role, label: productProductionText(locale, key) }
}

/** Examples describe the existing strict output codec, never new authority or
 * actual subject ids. The model must substitute the registered input keys. */
export function avgVisualPlanningOutputExampleV1(kind: AvgVisualDesignKindV1 | null, locale: LangCode = 'zh-CN'): AvgVisualBibleV1 | AvgMediaBriefV1 {
  const pt = (key: ProductProductionKey, params?: MessageParams) => productProductionText(locale, key, params)

  if (kind === null) return { schema: 'storyforge.avg.visual-bible', version: 1,
    style: { medium: pt('avgPlanning4'), rendering: pt('avgPlanning5'), palette: [pt('avgPlanning6'), pt('avgPlanning7')], lighting: pt('avgPlanning8'), composition: pt('avgPlanning9') },
    subjects: [{ subjectKey: 'subject.from-input', subjectKind: 'environment', identityInvariants: [pt('avgPlanning10')],
      allowedChanges: [pt('avgPlanning11')], forbiddenDepictions: [pt('avgPlanning12')] }] }
  return { schema: 'storyforge.avg.media-brief', version: 1, subjectKey: 'subject.from-input', subjectKind: kind,
    designIntent: pt('avgPlanning13'), outputs: [{ requirementKey: 'requirement.from-input', prompt: pt('avgPlanning14'), negativePrompt: pt('avgPlanning15'),
      invariants: [pt('avgPlanning10')], forbiddenDepictions: [pt('avgPlanning12')], referenceKeys: ['reference.from-input'] }] }
}

/** Versioned methods for the registered role executor. Original snapshots keep
 * their exact historical prompt; changing the method never repairs a response. */
export function avgVisualPlanningMethodV1(kind: AvgVisualDesignKindV1 | null, locale: LangCode = 'zh-CN'): string {
  const pt = (key: ProductProductionKey, params?: MessageParams) => productProductionText(locale, key, params)

  const common = pt('avgPlanning18')
  const output = avgVisualPlanningOutputExampleV1(kind, locale)
  // Derive field locations from this role's typed example. Naming another
  // role's fields here made real models add those fields at the root.
  const arrays: string[] = []
  const visit = (value: unknown, path: string) => {
    if (Array.isArray(value)) { arrays.push(path); if (value.length) visit(value[0], `${path}[]`) }
    else if (value && typeof value === 'object') for (const [key, item] of Object.entries(value)) visit(item, path ? `${path}.${key}` : key)
  }
  visit(output, '')
  const shape = pt('avgPlanning19', { p0: Object.keys(output).join(locale === 'zh-CN' ? '、' : ', '), p1: arrays.join(locale === 'zh-CN' ? '、' : ', ') })
    + (kind === null ? pt('avgPlanning20')
      : pt('avgPlanning21'))
  const example = pt('avgPlanning22', { p0: JSON.stringify(output, null, 2) })
  if (kind === null) return pt('avgPlanning23', { p0: common, p1: shape, p2: example })
  const method = kind === 'character'
    ? pt('avgPlanning24')
    : kind === 'environment'
      ? pt('avgPlanning25')
      : pt('avgPlanning26')
  return pt('avgPlanning27', { p0: common, p1: kind, p2: method, p3: shape, p4: example })
}

/** This is current-method compatibility after the original producer proof,
 * not request authorization. Language changes must not force a paid rewrite
 * of an author-adopted historical proposal. New admission still requires the
 * exact language of its frozen Brief. */
export function isCurrentAvgVisualPlanningMethodV1(system: unknown, kind: AvgVisualDesignKindV1 | null): boolean {
  return typeof system === 'string' && SUPPORTED_LOCALES.some(locale => system === avgVisualPlanningMethodV1(kind, locale))
}
