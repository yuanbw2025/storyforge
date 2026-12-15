import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import Dexie from 'dexie'
import {assertChatBackgroundSelectionV1} from './background-source'
import type { WorldSemanticResourceSnapshotV1 } from '../context-gateway/world-release-client'
import { hashProductProductionValueV2, isSha256Hash } from '../product-production/hash'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import type { ChatSourceTextRangeV1 } from '../types/character-interaction'
import {parseChatPrivateCharactersV1, type ChatPrivateCharacterV1} from './private-character'

export interface ChatSourceFragmentV1 {
  fragmentKey: string
  resourceKey: string
  /** JSON pointer into the full, immutable semantic resource, not its summary. */
  pointer: string
  valueJson: string
  textRange?: ChatSourceTextRangeV1
}

export interface ChatSourceProjectionDraftV1 {
  schema: 'storyforge.chat-source-projection'
  version: 1
  worldReferenceHash: string
  worldReleaseHash: string
  characters: Array<{
    resourceKey: string
    sourceHash: string
    /** Omitted for historical frozen-world subjects; never a world resource. */
    origin?: 'product-private'
    /** Author-side label. This does not make the source name public knowledge. */
    label: string
    fragments: ChatSourceFragmentV1[]
  }>
  /** The player's mapped character is a source subject, not an additional AI viewpoint. */
  playerCharacter?: ChatSourceProjectionDraftV1['characters'][number]
  /** Optional to preserve historical character-only projection hashes. */
  background?: Array<ChatSourceProjectionDraftV1['characters'][number] & {resourceKind: string; relatedResourceKeys?: string[]}>
  projectionHash: string
}

export function chatProjectionResourcesV1(draft: ChatSourceProjectionDraftV1) {
  return [...draft.characters, ...(draft.playerCharacter ? [draft.playerCharacter] : []), ...(draft.background ?? [])]
}

export interface ChatSourceClassificationV1 {
  projectionHash: string
  fragmentKey: string
  purpose: 'identity' | 'motivation' | 'voice' | 'knowledge'
  visibility: 'public' | 'participants' | 'author-only' | 'unclassified' | 'discoverable'
  /** Portable character resource keys or the explicit player viewpoint. */
  audienceKeys: string[]
  /** Explicit S2 authorization, separate from initial knowledge and author-only exclusion. */
  discovery?: {actorKeys: string[]; condition: string; prerequisiteFragmentKeys: string[]}
}

/** Author-owned decision saved in S2, then frozen with the authorized Brief. */
export interface ChatSourceReviewV1 {
  projectionHash: string
  classifications: ChatSourceClassificationV1[]
}

export function parseChatSourceReviewV1(value: unknown): ChatSourceReviewV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(new SfProjectCopyText("/source_228172dd909d3742362efc7e",'来源确认必须是对象'))
  const row = value as Record<string, unknown>
  if (Object.keys(row).sort().join(',') !== 'classifications,projectionHash') fail(new SfProjectCopyText("/source_fe0cb24d1755e2aaa89fbe31",'来源确认字段无效'))
  requireHash(row.projectionHash, new SfProjectCopyText("/source_e312c112c22191774ac5326b",'来源确认'))
  if (!Array.isArray(row.classifications) || row.classifications.length > 2000) fail(new SfProjectCopyText("/source_038a471f078def8680b245ba",'来源分类数量无效'))
  const seen = new Set<string>()
  for (const item of row.classifications) {
    if (!item || typeof item !== 'object'
      || Object.keys(item).sort().join(',') !== (Object.prototype.hasOwnProperty.call(item, 'discovery') ? 'audienceKeys,discovery,fragmentKey,projectionHash,purpose,visibility' : 'audienceKeys,fragmentKey,projectionHash,purpose,visibility')
      || item.projectionHash !== row.projectionHash
      || typeof item.fragmentKey !== 'string' || !item.fragmentKey || item.fragmentKey.length > 1000
      || seen.has(item.fragmentKey)
      || !['identity', 'motivation', 'voice', 'knowledge'].includes(item.purpose)
      || !['public', 'participants', 'author-only', 'unclassified', 'discoverable'].includes(item.visibility)
      || !Array.isArray(item.audienceKeys) || item.audienceKeys.length > 9
      || item.audienceKeys.some((key: unknown) => typeof key !== 'string' || !key || key.length > 500)
      || new Set(item.audienceKeys).size !== item.audienceKeys.length
      || (item.visibility === 'participants' ? !item.audienceKeys.length : !!item.audienceKeys.length)) {
      fail(new SfProjectCopyText("/source_0bb15206729b0fccf243f983",'来源分类字段、版本或接收者无效'))
    }
    seen.add(item.fragmentKey)
    if (item.visibility === 'discoverable' && !item.discovery) fail(new SfProjectCopyText("/source_d86b273f11bc4d45ed114f59",'可发现隐情必须明确允许角色与发现条件'))
    if (Object.prototype.hasOwnProperty.call(item, 'discovery')) {
      const rule = item.discovery
      if (!['discoverable', 'participants'].includes(item.visibility) || item.purpose !== 'knowledge'
        || !rule || typeof rule !== 'object' || Object.keys(rule).sort().join(',') !== 'actorKeys,condition,prerequisiteFragmentKeys'
        || typeof rule.condition !== 'string' || !rule.condition.trim() || rule.condition.length > 2000
        || !Array.isArray(rule.actorKeys) || !rule.actorKeys.length || rule.actorKeys.length > 8
        || rule.actorKeys.some((key: unknown) => typeof key !== 'string' || !key || key === 'player' || key.length > 500 || item.audienceKeys.includes(key))
        || new Set(rule.actorKeys).size !== rule.actorKeys.length
        || !Array.isArray(rule.prerequisiteFragmentKeys) || !rule.prerequisiteFragmentKeys.length || rule.prerequisiteFragmentKeys.length > 200
        || rule.prerequisiteFragmentKeys.some((key: unknown) => typeof key !== 'string' || !key || key === item.fragmentKey || key.length > 1000)
        || new Set(rule.prerequisiteFragmentKeys).size !== rule.prerequisiteFragmentKeys.length) fail(new SfProjectCopyText("/source_4ad60b6018c89e8032c4d817",'隐情发现授权字段、用途或范围无效'))
    }
  }
  return structuredClone(value) as ChatSourceReviewV1
}

// Only verified in-memory Gateway drafts enter the synchronous compiler. The
// serialized body also detects mutation after preparation; a hash alone is not
// accepted as proof that a caller actually verified source content.
const verifiedDrafts = new WeakMap<ChatSourceProjectionDraftV1, string>()
const verifiedPrivateCharacters = new WeakMap<ChatSourceProjectionDraftV1, string>()

export function assertPreparedChatPrivateCharactersV1(draft: ChatSourceProjectionDraftV1, characters: readonly ChatPrivateCharacterV1[] = []) {
  if (verifiedDrafts.get(draft) !== canonicalStringify(draft)) fail(new SfProjectCopyText("/source_48d2ccefd9387900bb1e4c14",'已核验的资料投影发生变化，构建需要重新核验'))
  if (verifiedPrivateCharacters.get(draft) !== canonicalStringify([...characters].sort((a, b) => a.characterKey.localeCompare(b.characterKey)))) fail(new SfProjectCopyText("/source_4d78c134de3390d099096a28",'体验新角色与已核验的作者原文不一致'))
}

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_765cf1d844b7eed1047bc14c", `[chat-source-projection] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function requireHash(value: unknown, label: string | SfProjectCopyFragment): asserts value is string {
  if (!isSha256Hash(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_da1a8705384774042c836ae4",`${sfDetailP0} 缺少合法 hash`,{p0:sfDetailP0}))(sfCopyParameter(label)))
}

function escapePointer(value: string): string {
  return value.replace(/~/g, '~0').replace(/\//g, '~1')
}

/** Lossless source passages; this is not a context-budget truncation or a summary. */
function fragmentSourceField(resourceKey: string, pointer: string, value: unknown): ChatSourceFragmentV1[] {
  const fragmentKey = `${resourceKey}#${pointer}`
  const valueJson = canonicalStringify(value)
  if (fragmentKey.length > 1000) fail(new SfProjectCopyText("/source_08b959b993e5457feda35547",'来源资料层级或字段名过长，请缩小本次来源范围'))
  if (valueJson.length <= 6000) return [{fragmentKey, resourceKey, pointer, valueJson}]
  if (value && typeof value === 'object') {
    const entries = Array.isArray(value) ? Array.from(value, (item, index) => [String(index), item ?? null] as const)
      : Object.keys(value).filter(key => (value as Record<string, unknown>)[key] !== undefined).sort().map(key => [key, (value as Record<string, unknown>)[key]] as const)
    const fragments: ChatSourceFragmentV1[] = []
    for (const [key, item] of entries) {
      fragments.push(...fragmentSourceField(resourceKey, `${pointer}/${escapePointer(key)}`, item))
      if (fragments.length > 2000) fail(new SfProjectCopyText("/source_34341a6c1b72a2ad390db8ca",'来源资料片段超过 2000 项，请缩小本次来源范围'))
    }
    return fragments
  }
  if (typeof value !== 'string') fail(new SfProjectCopyText("/source_c73fa9e757b8a7999bca9146",'来源资料不是可分段的文本或结构'))
  const fragments: ChatSourceFragmentV1[] = []
  for (let start = 0; start < value.length;) {
    let low = start + 1; let high = Math.min(value.length, start + 5998)
    while (low < high) {
      const middle = Math.ceil((low + high) / 2)
      if (canonicalStringify(value.slice(start, middle)).length <= 6000) low = middle
      else high = middle - 1
    }
    let end = low
    // Keep a paragraph together when it fits, and never split a surrogate pair.
    const paragraph = value.lastIndexOf('\n', end - 1) + 1
    if (end < value.length && paragraph > start + (end - start) / 2) end = paragraph
    if (end < value.length && /[\uD800-\uDBFF]/.test(value[end - 1]) && /[\uDC00-\uDFFF]/.test(value[end])) end--
    const textRange = {start, end}
    const passageKey = `${fragmentKey}@${start}:${end}`
    if (passageKey.length > 1000) fail(new SfProjectCopyText("/source_08b959b993e5457feda35547",'来源资料层级或字段名过长，请缩小本次来源范围'))
    fragments.push({fragmentKey: passageKey, resourceKey, pointer,
      valueJson: canonicalStringify(value.slice(start, end)), textRange})
    if (fragments.length > 2000) fail(new SfProjectCopyText("/source_34341a6c1b72a2ad390db8ca",'来源资料片段超过 2000 项，请缩小本次来源范围'))
    start = end
  }
  return fragments
}

/** Pure preparation only. Production adoption/registration is a separate boundary. */
export async function createChatSourceProjectionDraftV1(input: {
  worldReferenceHash: string
  worldReleaseHash: string
  characterResourceKeys: readonly string[]
  privateCharacters?: readonly ChatPrivateCharacterV1[]
  playerCharacterKey?: string
  backgroundResourceKeys?: readonly string[]
  resources: readonly WorldSemanticResourceSnapshotV1[]
}): Promise<ChatSourceProjectionDraftV1> {
  const readWitnesses = [...input.resources]
  // Snapshot inputs before async hashing. Cast selection is a canonical set in the WorldSourceSelection contract.
  input = structuredClone(input)
  // v4 hashes bind the authorized materialization, not JSON(value). Verify the
  // original Gateway read objects; a copied or changed resource has no witness.
  if (input.resources.some(resource => resource.descriptor.worldSemantic.narrative)) {
    const {assertVerifiedProductWorldResourceSnapshotV2} = await import('../context-gateway/world-release-client')
    for (const [index, resource] of input.resources.entries()) if (resource.descriptor.worldSemantic.narrative) {
      assertVerifiedProductWorldResourceSnapshotV2(readWitnesses[index])
      if (canonicalStringify(resource) !== canonicalStringify(readWitnesses[index])) fail(((sfDetailP02)=>new SfProjectCopyText("/source_dc11e0f3cd10056c6159d471",`原文与资源证据不一致：${sfDetailP02}`,{p0:sfDetailP02}))(sfCopyParameter(resource.descriptor.resourceKey)))
    }
  }
  requireHash(input.worldReferenceHash, 'WorldReference')
  requireHash(input.worldReleaseHash, 'WorldRelease')
  const authored = parseChatPrivateCharactersV1(input.privateCharacters ?? [])
  if (!input.characterResourceKeys.length && !authored.length || input.characterResourceKeys.length + authored.length > 8
    || new Set(input.characterResourceKeys).size !== input.characterResourceKeys.length) {
    fail(new SfProjectCopyText("/source_cd89297fcd375f8253d8baf0",'请选择或创建 1～8 个不重复的角色'))
  }
  const byKey = new Map<string, WorldSemanticResourceSnapshotV1>()
  for (const snapshot of input.resources) {
    if (byKey.has(snapshot.descriptor.resourceKey)) fail(new SfProjectCopyText("/source_3785ab3854b32d96f18b8485",'来源资源 key 重复'))
    byKey.set(snapshot.descriptor.resourceKey, snapshot)
  }
  const backgroundKeys = [...(input.backgroundResourceKeys ?? [])].sort()
  if (input.playerCharacterKey !== undefined && (typeof input.playerCharacterKey !== 'string' || !input.playerCharacterKey.trim() || input.playerCharacterKey.length > 500
    || input.characterResourceKeys.includes(input.playerCharacterKey))) fail(new SfProjectCopyText("/source_e84c452c6fe012ac7226764e",'玩家人物来源无效或与 AI 角色重复'))
  assertChatBackgroundSelectionV1(backgroundKeys, input.resources.map(source => source.descriptor))
  const project = async (resourceKey: string, character: boolean) => {
    const source = byKey.get(resourceKey)
    const narrative = source?.descriptor.worldSemantic.narrative
    if (!source || source.descriptor.sourceKey !== 'worldRelease'
      || character && (narrative ? source.descriptor.kind !== 'character' || source.descriptor.worldSemantic.resourceKind !== 'entity'
        : source.descriptor.worldSemantic.resourceKind !== 'character')
      || source.descriptor.scope.worldReleaseHash !== input.worldReleaseHash) {
      fail(((sfDetailP03)=>new SfProjectCopyText("/source_644c3efdd55ecd396c04054b",`角色来源缺失、类型错误或世界版本不一致：${sfDetailP03}`,{p0:sfDetailP03}))(sfCopyParameter(resourceKey)))
    }
    requireHash(source.descriptor.contentHash, new SfForwardedCopy("/source_dcb226c8f04b1d2f81a16fff",'资源'))
    if (!narrative) {
      const sourceHash = hashCanonicalValue(source.value)
      if ((Dexie.currentTransaction ? await Dexie.waitFor(sourceHash) : await sourceHash) !== source.descriptor.contentHash) {
        fail(((sfDetailP04)=>new SfProjectCopyText("/source_dc11e0f3cd10056c6159d471",`原文与资源证据不一致：${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(resourceKey)))
      }
    }
    const fragments: ChatSourceFragmentV1[] = []
    for (const field of Object.keys(source.value).sort()) {
      if (field.startsWith('_')) continue
      // Directory provenance is not a story assertion. Retain every semantic
      // envelope field, with separately reviewable atom fields and exact paths.
      if (narrative && field === 'authorSource') continue
      if (narrative && field === 'atom') {
        const atom = source.value.atom
        if (!atom || typeof atom !== 'object' || Array.isArray(atom)) fail(((sfDetailP05)=>new SfProjectCopyText("/source_f0b46f32c9f88a8b7b27c069",`资源缺少完整语义原子：${sfDetailP05}`,{p0:sfDetailP05}))(sfCopyParameter(resourceKey)))
        for (const key of Object.keys(atom).sort()) {
          if (key === 'sourceIdentity') continue
          fragments.push(...fragmentSourceField(resourceKey, `/atom/${escapePointer(key)}`, (atom as Record<string, unknown>)[key]))
        }
        continue
      }
      fragments.push(...fragmentSourceField(resourceKey, `/${escapePointer(field)}`, source.value[field]))
    }
    if (!fragments.length) fail(((sfDetailP06)=>new SfProjectCopyText("/source_6016236b15fb75728786ad5b",`资源没有可投影的语义字段：${sfDetailP06}`,{p0:sfDetailP06}))(sfCopyParameter(resourceKey)))
    return {resourceKey, sourceHash: source.descriptor.contentHash, label: source.descriptor.title, fragments}
  }
  const characters: ChatSourceProjectionDraftV1['characters'] = await Promise.all([...input.characterResourceKeys].sort().map(key => project(key, true)))
  for (const character of authored.slice().sort((a, b) => a.characterKey.localeCompare(b.characterKey))) {
    if (byKey.has(character.characterKey) || input.characterResourceKeys.includes(character.characterKey) || input.playerCharacterKey === character.characterKey) fail(new SfProjectCopyText("/source_94a19271963e365ee92e3764",'体验新角色不能借用世界或玩家身份'))
    const {characterKey, cardOrigin: _cardOrigin, ...content} = character
    const hash = hashCanonicalValue(character)
    characters.push({resourceKey: characterKey, sourceHash: Dexie.currentTransaction ? await Dexie.waitFor(hash) : await hash,
      origin: 'product-private', label: character.name,
      fragments: Object.keys(content).sort().flatMap(field => fragmentSourceField(characterKey, `/${field}`, content[field as keyof typeof content]))})
  }
  const playerCharacter = input.playerCharacterKey ? await project(input.playerCharacterKey, true) : undefined
  const background = await Promise.all(backgroundKeys.map(async key => {
    const descriptor = byKey.get(key)!.descriptor
    const relatedResourceKeys = descriptor.worldSemantic.narrative?.relationEndpoints
      ? [...descriptor.worldSemantic.narrative.relationEndpoints].sort()
      : descriptor.worldSemantic.resourceKind === 'character-relation'
        ? [...new Set(descriptor.relations.filter(r => r.kind === 'depends-on').map(r => r.targetResourceKey))].sort() : []
    return {...await project(key, false), resourceKind: descriptor.worldSemantic.resourceKind,
      ...(relatedResourceKeys.length ? {relatedResourceKeys} : {})}
  }))
  if ([...characters, ...(playerCharacter ? [playerCharacter] : []), ...background].reduce((sum, resource) => sum + resource.fragments.length, 0) > 2000) fail(new SfProjectCopyText("/source_34341a6c1b72a2ad390db8ca",'来源资料片段超过 2000 项，请缩小本次来源范围'))
  const body = {
    schema: 'storyforge.chat-source-projection' as const, version: 1 as const,
    worldReferenceHash: input.worldReferenceHash, worldReleaseHash: input.worldReleaseHash,
    characters, ...(playerCharacter ? {playerCharacter} : {}), ...(background.length ? {background} : {}),
  }
  const draft = { ...body, projectionHash: await hashProductProductionValueV2(body) }
  verifiedDrafts.set(draft, canonicalStringify(draft))
  verifiedPrivateCharacters.set(draft, canonicalStringify(authored.sort((a, b) => a.characterKey.localeCompare(b.characterKey))))
  return draft
}

/**
 * Returns only explicitly classified fragments for one viewpoint. Missing
 * decisions fail closed. Hashes detect staleness; they are NOT author consent.
 * The eventual caller must additionally verify the persisted author confirmation.
 */
export async function readChatSourceProjectionViewV1(input: {
  draft: ChatSourceProjectionDraftV1
  classifications: readonly ChatSourceClassificationV1[]
  viewerKey: string
}): Promise<Array<ChatSourceFragmentV1 & { purpose: ChatSourceClassificationV1['purpose'] }>> {
  input = structuredClone(input)
  const { projectionHash, ...body } = input.draft
  requireHash(projectionHash, new SfProjectCopyText("/source_caabf3ff858f63a3f469cc0e",'投影'))
  if (body.schema !== 'storyforge.chat-source-projection' || body.version !== 1
    || await hashProductProductionValueV2(body) !== projectionHash) fail(new SfProjectCopyText("/source_6bcf7cc6adfd9a06035293f0",'投影内容与版本证据不一致'))
  return selectProjectionView(input)
}

/** Compile only a freshly verified Gateway draft and a frozen author decision. */
export function readPreparedChatSourceProjectionViewV1(input: {
  draft: ChatSourceProjectionDraftV1
  review: ChatSourceReviewV1
  viewerKey: string
}): Array<ChatSourceFragmentV1 & { purpose: ChatSourceClassificationV1['purpose'] }> {
  if (verifiedDrafts.get(input.draft) !== canonicalStringify(input.draft)) fail(new SfProjectCopyText("/source_bfcbc1fb60d3c62e13c2b951",'构建需要重新核验的世界来源投影'))
  const review = parseChatSourceReviewV1(input.review)
  if (review.projectionHash !== input.draft.projectionHash) fail(new SfProjectCopyText("/source_9bb7f47556252c74d43d0896",'来源或角色选择已变化，请重新检查并确认资料'))
  return selectProjectionView({ draft: input.draft, classifications: review.classifications, viewerKey: input.viewerKey })
}

function selectProjectionView(input: {
  draft: ChatSourceProjectionDraftV1
  classifications: readonly ChatSourceClassificationV1[]
  viewerKey: string
}): Array<ChatSourceFragmentV1 & { purpose: ChatSourceClassificationV1['purpose'] }> {
  const { projectionHash, ...body } = input.draft
  const viewers = new Set(['player', ...body.characters.map(character => character.resourceKey)])
  if (!viewers.has(input.viewerKey)) fail(new SfProjectCopyText("/source_ae262eb490ba541ea02155f3",'视角不属于当前投影'))
  const fragments = new Map(chatProjectionResourcesV1(input.draft).flatMap(resource => resource.fragments)
    .map(fragment => [fragment.fragmentKey, fragment]))
  // Validate discovery authorizations even for a viewer who cannot read the truth.
  if (input.classifications.some(item => item.discovery !== undefined || item.visibility === 'discoverable')) parseChatSourceReviewV1({projectionHash, classifications: input.classifications})
  const decisions = new Map(input.classifications.map(item => [item.fragmentKey, item]))
  const seen = new Set<string>()
  const result: Array<ChatSourceFragmentV1 & { purpose: ChatSourceClassificationV1['purpose'] }> = []
  for (const decision of input.classifications) {
    if (decision.projectionHash !== projectionHash) fail(new SfProjectCopyText("/source_bd2a2a19c75c5679350fbedd",'知识分类已过期，请重新确认'))
    const fragment = fragments.get(decision.fragmentKey)
    if (!fragment || seen.has(decision.fragmentKey)) fail(new SfProjectCopyText("/source_f200d102876fa31ad83898a4",'知识分类引用缺失或重复'))
    seen.add(decision.fragmentKey)
    if (body.background?.some(resource => resource.resourceKey === fragment.resourceKey) && decision.purpose !== 'knowledge') fail(new SfProjectCopyText("/source_80d56e4955ff627fb98c8a61",'世界背景资料只能作为事实与经历，不能变成人物身份、动机或口吻'))
    if (body.playerCharacter?.resourceKey === fragment.resourceKey && !['identity', 'knowledge'].includes(decision.purpose)) fail(new SfProjectCopyText("/source_c3b285ca89d76e9ba4bcd63a",'玩家人物资料只能作为身份或知识，不能要求 AI 代演玩家的动机与口吻'))
    if (!['identity', 'motivation', 'voice', 'knowledge'].includes(decision.purpose)
      || !['public', 'participants', 'author-only', 'unclassified', 'discoverable'].includes(decision.visibility)
      || !Array.isArray(decision.audienceKeys)
      || new Set(decision.audienceKeys).size !== decision.audienceKeys.length
      || decision.audienceKeys.some(key => !viewers.has(key))) fail(new SfProjectCopyText("/source_7d20e48c76f261477a927dd7",'知识分类或接收者无效'))
    if (decision.visibility === 'participants' ? decision.audienceKeys.length === 0 : decision.audienceKeys.length !== 0) {
      fail(new SfProjectCopyText("/source_1981044653d19cb9bcceff68",'可见性与接收者不匹配'))
    }
    if (decision.discovery) {
      const rule = decision.discovery
      if (rule.actorKeys.some(actor => !body.characters.some(c => c.resourceKey === actor))) fail(new SfProjectCopyText("/source_9e5d714811cfc0f1147ed694",'可发现者必须是当前 AI 角色'))
      for (const key of rule.prerequisiteFragmentKeys) {
        const prerequisite = decisions.get(key)
        if (!fragments.has(key) || !prerequisite || prerequisite.purpose !== 'knowledge'
          || !(prerequisite.visibility === 'public' || prerequisite.visibility === 'participants' && rule.actorKeys.every(actor => prerequisite.audienceKeys.includes(actor)))) fail(new SfProjectCopyText("/source_fd728cab807d48283967971a",'发现前提必须是调查角色已经获准知道的事实资料'))
      }
    }
    if (decision.visibility === 'public'
      || decision.visibility === 'participants' && decision.audienceKeys.includes(input.viewerKey)) {
      result.push({ ...structuredClone(fragment), purpose: decision.purpose })
    }
  }
  return result
}
