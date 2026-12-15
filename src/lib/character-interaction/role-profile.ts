import type { LangCode } from '../../i18n/catalog'
import { chatRoleTraitLabels } from '../../i18n/chat-creation-labels'
import { productProductionText } from '../../i18n/product-production'
import { readPreparedProjectCopy } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import {canonicalStringify} from '../agent/run/hash'
import {isSha256Hash} from '../product-production/hash'
import type {ChatSourceReviewContextV1} from './source-review-context'
import {chatProjectionResourcesV1, parseChatSourceReviewV1, readPreparedChatSourceProjectionViewV1, type ChatSourceProjectionDraftV1, type ChatSourceReviewV1} from './source-projection'

export const CHAT_ROLE_TRAIT_LABELS = {
  identity: '身份理解', value: '价值观', goal: '长期期望（不是已完成的行动）',
  concern: '顾虑', boundary: '行为底线', voice: '语言与举止',
} as const
export interface ChatRoleProfileCandidateV1 {
  traits: Array<{kind: keyof typeof CHAT_ROLE_TRAIT_LABELS; text: string; evidence: Array<{fragmentKey: string; quote: string}>}>
}
/** Product-owned interpretation. Original world prose and permissions remain authoritative. */
export interface ChatRoleProfileV1 {
  actorKey: string
  projectionHash: string
  /** Includes every passage read by the generator, not merely the passages it cites. */
  sourceFragments: Array<{fragmentKey: string; sourceHash: string}>
  /** System-captured author decisions, never sent to the role-profile generator. */
  sourceReview: ChatSourceReviewV1
  candidate: ChatRoleProfileCandidateV1
}
export interface ChatRoleProfileSetV1 {
  schema: 'storyforge.chat-role-profiles'
  version: 1
  profiles: ChatRoleProfileV1[]
}
function fail(message: string | SfProjectCopyFragment): never {throw ((sfErrorP0) => new SfProjectCopyError("/source_fe393807d951305e156f6987", `角色整理无效：${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))}
function record(value: unknown, keys: string): asserts value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).sort().join(',') !== keys.split(',').sort().join(',')) fail(new SfProjectCopyText("/source_115681f0aa0da4388126e382",'字段不在允许范围'))
}
function text(value: unknown, max?: number): asserts value is string {
  if (typeof value !== 'string' || !value.trim() || (max !== undefined && value.length > max)) fail(new SfProjectCopyText("/source_26b6208e2cea18d684efa144",'文本为空或超过容量'))
}

export function parseChatRoleProfileCandidateV1(value: unknown): ChatRoleProfileCandidateV1 {
  record(value, 'traits')
  if (!Array.isArray(value.traits) || !value.traits.length || value.traits.length > 12) fail(new SfProjectCopyText("/source_dabbf160c4fe16bc2ec0da35",'每位角色需要1至12项有来源的整理'))
  const unique = new Set<string>()
  for (const trait of value.traits) {
    record(trait, 'kind,text,evidence')
    if (typeof trait.kind !== 'string' || !Object.prototype.hasOwnProperty.call(CHAT_ROLE_TRAIT_LABELS, trait.kind)) fail(new SfProjectCopyText("/source_a308958f9a690c7de37ccce8",'人物整理类别无效'))
    text(trait.text)
    const key = `${trait.kind}:${trait.text.trim()}`
    if (unique.has(key)) fail(new SfProjectCopyText("/source_e898da7f8a7bf7f0aac76b33",'人物整理重复'))
    unique.add(key)
    if (!Array.isArray(trait.evidence) || !trait.evidence.length || trait.evidence.length > 4) fail(new SfProjectCopyText("/source_fbefe618336d77d7d8ae37f6",'每项需要1至4条原文依据'))
    const evidenceKeys = new Set<string>()
    for (const evidence of trait.evidence) {
      record(evidence, 'fragmentKey,quote'); text(evidence.fragmentKey, 1000); text(evidence.quote)
      const evidenceKey = canonicalStringify(evidence)
      if (evidenceKeys.has(evidenceKey)) fail(new SfProjectCopyText("/source_dd7ff2d4d3715e72c4e019f6",'原文依据重复'))
      evidenceKeys.add(evidenceKey)
    }
  }
  return structuredClone(value) as unknown as ChatRoleProfileCandidateV1
}

export function validateChatRoleProfileEvidenceV1(candidate: ChatRoleProfileCandidateV1, context: ChatSourceReviewContextV1): void {
  if (!context.perspective || !context.cast.some(row => row.resourceKey === context.perspective!.actorKey && row.role === 'actor')) fail(new SfProjectCopyText("/source_c85163eb986451f9dae94bea",'须使用指定AI角色已知的资料'))
  for (const trait of parseChatRoleProfileCandidateV1(candidate).traits) {
    let ownEvidence = false
    for (const evidence of trait.evidence) {
      const source = context.fragments.find(row => row.fragmentKey === evidence.fragmentKey)
      if (!source || !source.knownPurpose) fail(new SfProjectCopyText("/source_aa7e3349d66852cf21812c98",'引用了本次角色未读取的资料'))
      const decoded: unknown = JSON.parse(source.valueJson)
      if (!(typeof decoded === 'string' ? decoded : source.valueJson).includes(evidence.quote)) fail(new SfProjectCopyText("/source_03e1fbf0d35959ed153a9455",'引用必须来自对应原文的连续文字'))
      if (source.resourceKey === context.perspective.actorKey) ownEvidence = true
    }
    if (!ownEvidence) fail(new SfProjectCopyText("/source_665428b982726c7ab1d046ff",'角色自身特征须有人物本人的原文依据，不能只据他人或背景推断'))
  }
}

/** Preparation is inert: callers must obtain author confirmation and governed adoption. */
export function prepareChatRoleProfileV1(input: {candidate: unknown; context: ChatSourceReviewContextV1; sourceReview: ChatSourceReviewV1}): ChatRoleProfileV1 {
  input = structuredClone(input)
  const candidate = parseChatRoleProfileCandidateV1(input.candidate)
  validateChatRoleProfileEvidenceV1(candidate, input.context)
  const keys = new Set(input.context.fragments.map(row => row.fragmentKey))
  const review = parseChatSourceReviewV1(input.sourceReview)
  if (review.projectionHash !== input.context.projectionHash) fail(new SfProjectCopyText("/source_ee003cddd21a8fcc32f0506c",'资料确认已变化'))
  const sourceReview = {projectionHash: review.projectionHash, classifications: review.classifications.filter(row => keys.has(row.fragmentKey))}
  const actorKey = input.context.perspective!.actorKey
  if (sourceReview.classifications.length !== keys.size || sourceReview.classifications.some(row => row.visibility !== 'public' && !(row.visibility === 'participants' && row.audienceKeys.includes(actorKey))
    || row.purpose !== input.context.fragments.find(fragment => fragment.fragmentKey === row.fragmentKey)?.knownPurpose)) fail(new SfProjectCopyText("/source_1e542c7e07334be0e946106b",'所读资料不属于该角色的已确认知情范围'))
  return {actorKey, projectionHash: input.context.projectionHash,
    sourceFragments: input.context.fragments.map(({fragmentKey, sourceHash}) => ({fragmentKey, sourceHash})), sourceReview, candidate}
}

export function parseChatRoleProfileSetV1(value: unknown): ChatRoleProfileSetV1 {
  record(value, 'schema,version,profiles')
  if (value.schema !== 'storyforge.chat-role-profiles' || value.version !== 1 || !Array.isArray(value.profiles) || value.profiles.length > 8) fail(new SfProjectCopyText("/source_d2cb5bd5736de5add06a9b35",'人物整理版本或数量无效'))
  const actors = new Set<string>()
  for (const profile of value.profiles) {
    record(profile, 'actorKey,projectionHash,sourceFragments,sourceReview,candidate')
    text(profile.actorKey, 500)
    if (actors.has(profile.actorKey) || !isSha256Hash(profile.projectionHash)) fail(new SfProjectCopyText("/source_fa36db31d3af94115fac0e82",'角色或来源证据无效'))
    actors.add(profile.actorKey)
    if (!Array.isArray(profile.sourceFragments) || !profile.sourceFragments.length || profile.sourceFragments.length > 12) fail(new SfProjectCopyText("/source_4c17f210dee00a039d24b897",'须保留本次全部输入片段'))
    const keys = new Set<string>()
    for (const source of profile.sourceFragments) {
      record(source, 'fragmentKey,sourceHash'); text(source.fragmentKey, 1000)
      if (keys.has(source.fragmentKey) || !isSha256Hash(source.sourceHash)) fail(new SfProjectCopyText("/source_bf1fcdfac9f55f7b4b0ca501",'输入片段证据重复或无效'))
      keys.add(source.fragmentKey)
    }
    const review = parseChatSourceReviewV1(profile.sourceReview)
    if (review.projectionHash !== profile.projectionHash || review.classifications.length !== keys.size || review.classifications.some(row => !keys.has(row.fragmentKey))) fail(new SfProjectCopyText("/source_393228955378d54c5de2f813",'资料确认与输入片段不一致'))
    const candidate = parseChatRoleProfileCandidateV1(profile.candidate)
    if (candidate.traits.some(trait => trait.evidence.some(evidence => !keys.has(evidence.fragmentKey)))
      || review.classifications.some(row => row.visibility !== 'public' && !(row.visibility === 'participants' && row.audienceKeys.includes(profile.actorKey as string)))) fail(new SfProjectCopyText("/source_6057305558282ec4239ea2e2",'人物整理包含未获准的引用或知情范围'))
  }
  return structuredClone(value) as unknown as ChatRoleProfileSetV1
}

/** Synchronous compiler gate: requires a freshly verified Gateway projection. */
export function validateChatRoleProfilesForSourceV1(value: unknown, draft: ChatSourceProjectionDraftV1, review: ChatSourceReviewV1): ChatRoleProfileSetV1 {
  const set = parseChatRoleProfileSetV1(value)
  for (const profile of set.profiles) {
    if (profile.projectionHash !== draft.projectionHash || !draft.characters.some(row => row.resourceKey === profile.actorKey)) fail(new SfProjectCopyText("/source_33495d49ea841824d8fc7681",'人物或来源已变化，请重新确认人物整理'))
    const visible = readPreparedChatSourceProjectionViewV1({draft, review, viewerKey: profile.actorKey})
    const fragments = profile.sourceFragments.map(source => {
      const fragment = visible.find(row => row.fragmentKey === source.fragmentKey)
      const resource = fragment && chatProjectionResourcesV1(draft).find(row => row.resourceKey === fragment.resourceKey)
      const before = profile.sourceReview.classifications.find(row => row.fragmentKey === source.fragmentKey)
      const now = review.classifications.find(row => row.fragmentKey === source.fragmentKey)
      if (!fragment || !resource || source.sourceHash !== resource.sourceHash || canonicalStringify(before) !== canonicalStringify(now)) fail(new SfProjectCopyText("/source_233ab796c3f4e6681d570848",'人物整理的来源或知情范围已变化，请重新确认'))
      return {...fragment, sourceHash: resource.sourceHash, resourceKind: 'resourceKind' in resource ? String(resource.resourceKind) : 'character', confirmedClassification: null, knownPurpose: fragment.purpose}
    })
    validateChatRoleProfileEvidenceV1(profile.candidate, {schema: 'storyforge.chat-source-review-context', version: 1, draftRevision: 0,
      projectionHash: draft.projectionHash, worldReferenceHash: draft.worldReferenceHash, worldReleaseHash: draft.worldReleaseHash,
      audience: 'author-only', perspective: {actorKey: profile.actorKey}, cast: [{resourceKey: profile.actorKey, role: 'actor'}], fragments})
  }
  return set
}

export function formatChatRoleProfileV1(profile: ChatRoleProfileV1, locale?: LangCode): string {
  if (locale !== undefined) {
    const labels = chatRoleTraitLabels(locale)
    const separator = productProductionText(locale, 'labelSeparator')
    const traits = profile.candidate.traits.map(row => labels[row.kind] + separator + row.text).join('\n')
    return readPreparedProjectCopy(locale).text('/source_bd35d457a1001de689540387', { p0: traits })
  }
  return `作者审定的原文解读（产品私域整理，不是世界新增事实；不表示目标已经实现）：\n${profile.candidate.traits.map(row => `${CHAT_ROLE_TRAIT_LABELS[row.kind]}：${row.text}`).join('\n')}`
}

/** Source voice, author voice and approved interpretation are delivered together in full. */
export function composeChatRoleVoiceRulesV1(sourceVoice: string, authorVoice: string, interpretation = '', locale?: LangCode): string {
  if (locale !== undefined) {
    const copy = readPreparedProjectCopy(locale)
    return copy.text('/source_c0e60aa101075c498522c807', {
      p0: copy.text('/source_e07b6e2cfc7dd294bbf8577b'),
      p1: sourceVoice && locale !== 'zh-CN' ? '\n' + sourceVoice : sourceVoice,
      p2: interpretation ? '\n' + interpretation : '',
      p3: authorVoice,
    })
  }
  const instruction = '遵守已确认的身份、知识和动机；动机是意愿，不代表行动已经完成。不替玩家决定行动。'
  return `${instruction}${sourceVoice}${interpretation ? `\n${interpretation}` : ''}\n作者补充：${authorVoice}`
}
