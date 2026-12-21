import { ProjectCopyText as SfForwardedCopy4 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
/** Author-owned pending-release intent, independent of runtime continuation authority. */
import type { TtrpgOpenAuthoringV1, TtrpgCampaignContentV2, TtrpgSituationTemplateV1, TtrpgPredicateV1,
  TtrpgOpenEffectPlanTemplateV1, TtrpgOpenEffectPrimitiveV1 } from './open-contract'
import { parseTtrpgOpenAuthoringV1 } from './open-content-authoring'
import { stableProductRuntimeJsonV1 as stable } from '../product/runtime-values'
import * as p from './open-contract-parse'
import type { ProductProductionBriefV3 } from '../types'

export const TTRPG_COMPATIBLE_OPENING_AUTHORED_TASKS_V1 = ['ttrpg.open.source-facts', 'ttrpg.open.rule-system', 'ttrpg.open.situation-layer'] as const

export interface TtrpgCompatibleOpeningRevisionV1 {
  schema: 'storyforge.ttrpg-compatible-opening-revision'; version: 1
  baseReleaseHash: string; baseRuntimeSourceHash: string; baseContentHash: string
  appendedTemplateKeys: string[]
}
export interface TtrpgCompatibleOpeningRevisionV2 extends Omit<TtrpgCompatibleOpeningRevisionV1, 'version'> {
  version: 2
  appendedEffectPlanKeys: string[]
}
export type TtrpgCompatibleOpeningRevision = TtrpgCompatibleOpeningRevisionV1 | TtrpgCompatibleOpeningRevisionV2
/** Closed author-only content plus the existing empty-media task has no text-provider task. */
export function isTtrpgCompatibleOpeningTextFreeProfileV1(brief: Partial<Pick<ProductProductionBriefV3, 'ttrpgOpen' | 'media'>>): boolean {
  const marker = brief.ttrpgOpen?.compatibleOpeningRevision, media = brief.media
  if (!marker || !media) return false
  try { parseTtrpgCompatibleOpeningRevision(marker) } catch { return false }
  return media.imageCount === 0 && media.musicTrackCount === 0 && media.sfxCount === 0 && media.voiceLineCount === 0 && media.requiredMediaKinds.length === 0
}
export function parseTtrpgCompatibleOpeningRevisionV1(value: unknown): TtrpgCompatibleOpeningRevisionV1 {
  const r = p.record(value, ['schema', 'version', 'baseReleaseHash', 'baseRuntimeSourceHash', 'baseContentHash', 'appendedTemplateKeys'], new SfForwardedCopy2("/source_649700011d7ec669260a7cf8",'compatible opening revision'))
  const keys = p.keys(r.appendedTemplateKeys, new SfForwardedCopy4("/source_481dde401273c2de9d7f7ac0",'new opening templates'), 1000, 1); p.unique(keys, new SfForwardedCopy2("/source_481dde401273c2de9d7f7ac0",'new opening templates'))
  return { schema: p.literal(r.schema, 'storyforge.ttrpg-compatible-opening-revision', new SfForwardedCopy2("/source_5e47ba2326e7b7686a675577",'opening revision schema')),
    version: p.literal(r.version, 1, new SfForwardedCopy2("/source_55f00b251ee087bac24cff04",'opening revision version')), baseReleaseHash: p.hash(r.baseReleaseHash, new SfForwardedCopy2("/source_82d58d57cee277dd82827a7f",'opening base release')),
    baseRuntimeSourceHash: p.hash(r.baseRuntimeSourceHash, new SfForwardedCopy2("/source_87283aa0983dcf63d8e0d169",'opening base source')), baseContentHash: p.hash(r.baseContentHash, new SfForwardedCopy2("/source_3a073492f07610fe265a1ad5",'opening base content')), appendedTemplateKeys: keys }
}
export function parseTtrpgCompatibleOpeningRevision(value: unknown): TtrpgCompatibleOpeningRevision {
  const raw = p.object(value, new SfForwardedCopy2("/source_649700011d7ec669260a7cf8",'compatible opening revision'))
  if (raw.version === 1) return parseTtrpgCompatibleOpeningRevisionV1(value)
  const r = p.record(raw, ['schema', 'version', 'baseReleaseHash', 'baseRuntimeSourceHash', 'baseContentHash', 'appendedTemplateKeys', 'appendedEffectPlanKeys'], new SfForwardedCopy2("/source_649700011d7ec669260a7cf8",'compatible opening revision'))
  p.literal(r.version, 2, new SfForwardedCopy2("/source_55f00b251ee087bac24cff04",'opening revision version'))
  const { appendedEffectPlanKeys: effects, ...base } = r
  return { ...parseTtrpgCompatibleOpeningRevisionV1({ ...base, version: 1 }), version: 2,
    appendedEffectPlanKeys: p.unique(p.keys(effects, new SfForwardedCopy4("/source_03b7be8e277cebd66a00ffe9",'new opening effect plans'), 1000, 1), new SfForwardedCopy2("/source_03b7be8e277cebd66a00ffe9",'new opening effect plans')) }
}
/** Use the published definitions rather than assuming the old S2 proposal equals its adopted output. */
export function ttrpgCompatibleOpeningAuthoringBaseV1(campaign: TtrpgCampaignContentV2,
  factPolicy: TtrpgOpenAuthoringV1['factPolicy']): TtrpgOpenAuthoringV1 {
  return parseTtrpgOpenAuthoringV1({ factPolicy, situationTemplates: campaign.situationTemplates,
    openingSituationKeys: campaign.openingSituationKeys, effectPlanTemplates: campaign.effectPlanTemplates,
    pressure: { clocks: campaign.clocks, fronts: campaign.fronts }, companionPolicy: campaign.companionPolicy,
    stageClosurePolicy: campaign.stageClosurePolicy, dynamicEntityTemplates: campaign.dynamicEntityTemplates,
    runtimePolicy: campaign.runtimePolicy, ...(Object.prototype.hasOwnProperty.call(campaign, 'contextPolicy') ? { contextPolicy: campaign.contextPolicy } : {}) })
}
export function assertTtrpgCompatibleOpeningAuthoringV1(base: TtrpgOpenAuthoringV1, next: TtrpgOpenAuthoringV1): string[] {
  p.unique(next.situationTemplates.flatMap(t => t.evidence.map(e => e.clueRef)), new SfForwardedCopy2("/source_dca3a16b41ad56e558c551e2",'new opening evidence'))
  const byKey = new Map(next.situationTemplates.map(t => [t.templateKey, t]))
  if (base.situationTemplates.some(t => stable(t) !== stable(byKey.get(t.templateKey)))) p.fail(new SfForwardedCopy("/source_580491ed7c5fda8422580ccb",'兼容开局必须保留已发布的全部原局势定义'))
  const previous = new Set(base.situationTemplates.map(t => t.templateKey))
  const added = next.situationTemplates.filter(t => !previous.has(t.templateKey)).map(t => t.templateKey)
  if (!added.length || !next.openingSituationKeys.some(k => added.includes(k))) p.fail(new SfForwardedCopy("/source_3970a749025d232915a36907",'请新增至少一个局势，并明确选为新版本开局'))
  for (const template of next.situationTemplates.filter(t => !previous.has(t.templateKey))) for (const evidence of template.evidence) {
    for (const slot of discoverySlots) {
      const ref = evidence.discoveryPolicy[slot]
      if (ref === null) continue
      const plan = next.effectPlanTemplates.find(plan => plan.planKey === ref) ?? p.fail(new SfForwardedCopy("/source_16be8d35018abfaf91eae7d1",'新开局发现路径引用了缺失后果模板'))
      assertLocalKnowledge(plan, evidence)
    }
  }
  if (!base.stageClosurePolicy || !next.stageClosurePolicy
    || next.stageClosurePolicy.maximumWorldTurns > base.stageClosurePolicy.maximumWorldTurns) p.fail(new SfForwardedCopy("/source_18299b6cb0b9bf5b1fb96ddd",'兼容开局不得提高单局世界轮次上限'))
  appendedTtrpgCompatibleOpeningEffectPlanKeysV2(base, next)
  const allowed = new Set(['situationTemplates', 'openingSituationKeys', 'stageClosurePolicy', 'effectPlanTemplates'])
  const rest = (v: TtrpgOpenAuthoringV1) => Object.fromEntries(Object.entries(v).filter(([k]) => !allowed.has(k)))
  if (stable(rest(base)) !== stable(rest(next))) p.fail(new SfForwardedCopy("/source_7ec269f6f448c627505d93c4",'兼容开局只允许追加局势、选择开局和修订阶段安排；原规则、压力、事实及运行边界须保留'))
  return added
}

type OpeningEffects = Pick<TtrpgOpenAuthoringV1, 'situationTemplates' | 'effectPlanTemplates'>
type Evidence = TtrpgSituationTemplateV1['evidence'][number]
const discoverySlots = ['costEffectPlanRef', 'failForwardEffectPlanRef'] as const
const planEffects = (plan: TtrpgOpenEffectPlanTemplateV1) => [...plan.effects, ...plan.alternatives.flatMap(a => a.effects)]
const localPlanKey = (templateKey: string, index: number) => p.key(`${templateKey}.plan.${index + 1}`, new SfForwardedCopy3("/source_cac1f781c5c8ae53b05cc65e",'new discovery plan'))

/** Only a discovery's own local clue can be granted; recipients remain runtime-validated. */
function assertLocalKnowledge(plan: TtrpgOpenEffectPlanTemplateV1, evidence: Evidence): void {
  if (planEffects(plan).some(effect => effect.family === 'knowledge' && effect.evidenceRef !== evidence.clueRef)) {
    p.fail(new SfForwardedCopy("/source_dd6849d4b4678764a281460b",'复制的知识后果必须绑定本局势中该线索的明确发现路径'))
  }
}
function copyDiscoveryPlan(plan: TtrpgOpenEffectPlanTemplateV1, index: number, templateKey: string,
  clues: Map<string, string>): TtrpgOpenEffectPlanTemplateV1 {
  const planKey = localPlanKey(templateKey, index)
  let serial = 0
  const copyEffect = (effect: TtrpgOpenEffectPrimitiveV1): TtrpgOpenEffectPrimitiveV1 => {
    const effectKey = p.key(`${planKey}.effect.${++serial}`, new SfForwardedCopy3("/source_a8e34d7674e0a3af02dca5dd",'new discovery effect'))
    if (effect.family !== 'knowledge') return { ...structuredClone(effect), effectKey }
    const evidenceRef = clues.get(effect.evidenceRef) ?? p.fail(new SfForwardedCopy("/source_54124be71d16766853a67bfb",'复制的知识后果引用了非本局势线索'))
    return { ...effect, effectKey, evidenceRef }
  }
  return { ...structuredClone(plan), planKey, effects: plan.effects.map(copyEffect), alternatives: plan.alternatives.map((alternative, i) => ({
    ...structuredClone(alternative), alternativeKey: p.key(`${planKey}.alternative.${i + 1}`, new SfForwardedCopy3("/source_cb2a42dfadcf3e46d35deaf8",'new discovery alternative')), effects: alternative.effects.map(copyEffect),
  })) }
}

/** Copies only local knowledge plans; costs and unrelated published plans stay intact. */
export function cloneTtrpgCompatibleOpeningTemplateWithEffectsV2(input: {
  original: TtrpgSituationTemplateV1; effectPlanTemplates: TtrpgOpenEffectPlanTemplateV1[]; templateKey: string; title: string
}): { template: TtrpgSituationTemplateV1; effectPlanTemplates: TtrpgOpenEffectPlanTemplateV1[] } {
  const { original, effectPlanTemplates, templateKey, title } = input
  p.unique(effectPlanTemplates.map(plan => plan.planKey), new SfForwardedCopy2("/source_bcc3e4aad4f21fff2ab08ebf",'original discovery plans'))
  const template = cloneTtrpgCompatibleOpeningTemplateV1(original, templateKey, title)
  const clues = new Map(original.evidence.map((evidence, i) => [evidence.clueRef, template.evidence[i].clueRef]))
  const copied = new Map<string, TtrpgOpenEffectPlanTemplateV1>()
  for (const [i, evidence] of original.evidence.entries()) for (const slot of discoverySlots) {
    const ref = evidence.discoveryPolicy[slot]
    if (ref === null) continue
    const index = effectPlanTemplates.findIndex(plan => plan.planKey === ref)
    const plan = effectPlanTemplates[index] ?? p.fail(new SfForwardedCopy("/source_88271b0bf735cf3d16a8a23e",'复制的发现路径引用了缺失后果模板'))
    assertLocalKnowledge(plan, evidence)
    if (!planEffects(plan).some(effect => effect.family === 'knowledge')) continue
    const copy = copied.get(ref) ?? copyDiscoveryPlan(plan, index, templateKey, clues)
    if (effectPlanTemplates.some(existing => existing.planKey === copy.planKey)) p.fail(new SfForwardedCopy("/source_fe595cd840d2bfbd24db4088",'复制的新知识后果身份已存在'))
    copied.set(ref, copy); template.evidence[i].discoveryPolicy[slot] = copy.planKey
  }
  for (const ref of [original.noInterventionOutcome.effectPlanRef, ...original.consequences.map(c => c.effectPlanRef)]) {
    if (ref !== null && effectPlanTemplates.some(plan => plan.planKey === ref && planEffects(plan).some(effect => effect.family === 'knowledge'))) {
      p.fail(new SfForwardedCopy("/source_5cbb8a5f3d921a93e7f32f5c",'复制的知识后果只能用于明确的线索发现路径'))
    }
  }
  return { template, effectPlanTemplates: [...copied.values()] }
}

/** Append-only mechanical extension: exact old plans plus actually used local clue copies. */
export function appendedTtrpgCompatibleOpeningEffectPlanKeysV2(base: OpeningEffects, next: OpeningEffects): string[] {
  p.unique(next.effectPlanTemplates.map(plan => plan.planKey), new SfForwardedCopy2("/source_03b7be8e277cebd66a00ffe9",'new opening effect plans'))
  if (stable(next.effectPlanTemplates.slice(0, base.effectPlanTemplates.length)) !== stable(base.effectPlanTemplates)) {
    p.fail(new SfForwardedCopy("/source_520b5168aa4f24a0e307d945",'兼容开局必须完整保留已发布的原后果模板及顺序'))
  }
  const added = next.effectPlanTemplates.slice(base.effectPlanTemplates.length)
  const oldKeys = new Set(base.situationTemplates.map(template => template.templateKey))
  const templates = next.situationTemplates.filter(template => !oldKeys.has(template.templateKey))
  for (const plan of added) {
    if (templates.some(template => template.noInterventionOutcome.effectPlanRef === plan.planKey || template.consequences.some(c => c.effectPlanRef === plan.planKey))) {
      p.fail(new SfForwardedCopy("/source_0f681b11aaf2f1dfff4bc09e",'兼容开局的新知识后果只能用于线索发现路径'))
    }
    const uses = templates.flatMap(template => template.evidence.flatMap(evidence => discoverySlots
      .filter(slot => evidence.discoveryPolicy[slot] === plan.planKey).map(slot => ({ template, evidence, slot }))))
    if (!uses.length) p.fail(new SfForwardedCopy("/source_e63aa2453c8d32601f07caf5",'兼容开局不得追加未使用的后果模板'))
    for (const use of uses) {
      assertLocalKnowledge(plan, use.evidence)
      const matching = base.situationTemplates.some(original => {
        if (!original.evidence.some(evidence => evidence.discoveryPolicy[use.slot] !== null)) return false
        let expected: ReturnType<typeof cloneTtrpgCompatibleOpeningTemplateWithEffectsV2>
        try { expected = cloneTtrpgCompatibleOpeningTemplateWithEffectsV2({ original, effectPlanTemplates: base.effectPlanTemplates,
          templateKey: use.template.templateKey, title: use.template.title }) } catch { return false }
        const evidence = expected.template.evidence.find(evidence => evidence.clueRef === use.evidence.clueRef)
        return evidence?.discoveryPolicy[use.slot] === plan.planKey
          && stable(evidence.discoveryPolicy) === stable(use.evidence.discoveryPolicy)
          && stable(expected.effectPlanTemplates.find(candidate => candidate.planKey === plan.planKey)) === stable(plan)
      })
      if (!matching) p.fail(new SfForwardedCopy("/source_6b1429cee386cc5c0da63034",'兼容开局只能追加保留原机械、权限及发现路径的本地知识后果副本'))
    }
  }
  return added.map(plan => plan.planKey)
}

/** New local identities preserve the copied graph without colliding with published evidence. */
export function cloneTtrpgCompatibleOpeningTemplateV1(original: TtrpgSituationTemplateV1, templateKey: string, title: string): TtrpgSituationTemplateV1 {
  p.key(templateKey, new SfForwardedCopy3("/source_2da56f5972ad3027a922ea96",'new opening template')); p.text(title, new SfForwardedCopy2("/source_cd750f1391aa370be63c3fe2",'new opening title'), 300)
  if (templateKey === original.templateKey) p.fail(new SfForwardedCopy("/source_b5eed0933fa02e3f798db124",'复制的新开局必须有独立身份'))
  const obstacles = new Map(original.obstacles.map((o, i) => [o.obstacleKey, p.key(`${templateKey}.obstacle.${i + 1}`, new SfForwardedCopy3("/source_388c8a2f89a0e1a6e63916e8",'new obstacle'))]))
  const points = new Map(original.interventionPoints.map((o, i) => [o.pointKey, p.key(`${templateKey}.point.${i + 1}`, new SfForwardedCopy3("/source_58f83a7f10be298c9a1525b8",'new point'))]))
  const clues = new Map(original.evidence.map((o, i) => [o.clueRef, p.key(`${templateKey}.evidence.${i + 1}`, new SfForwardedCopy3("/source_a6332b8844dbfc9ec8aed217",'new evidence'))]))
  const predicate = (value: TtrpgPredicateV1): TtrpgPredicateV1 => value.op === 'all' || value.op === 'any' ? { ...value, of: value.of.map(predicate) }
    : value.op === 'not' ? { ...value, of: predicate(value.of) }
      : value.op === 'evidence-known-by' ? { ...value, clueRef: clues.get(value.clueRef) ?? value.clueRef } : structuredClone(value)
  const next = structuredClone(original)
  return { ...next, templateKey, title, preconditions: next.preconditions.map(predicate),
    obstacles: next.obstacles.map(o => ({ ...o, obstacleKey: obstacles.get(o.obstacleKey)!, predicate: predicate(o.predicate), dependsOn: o.dependsOn.map(k => obstacles.get(k)!) })),
    interventionPoints: next.interventionPoints.map(o => ({ ...o, pointKey: points.get(o.pointKey)!, targetsObstacleKeys: o.targetsObstacleKeys.map(k => obstacles.get(k)!),
      requiresPredicate: o.requiresPredicate === null ? null : predicate(o.requiresPredicate) })),
    evidence: next.evidence.map(e => ({ ...e, clueRef: clues.get(e.clueRef)!, coversObstacleKeys: e.coversObstacleKeys.map(k => obstacles.get(k)!),
      discoveryPolicy: { ...e.discoveryPolicy, preconditions: e.discoveryPolicy.preconditions.map(predicate), paths: e.discoveryPolicy.paths.map(path => ({ ...path, interventionPointKey: points.get(path.interventionPointKey)! })) } })) }
}
