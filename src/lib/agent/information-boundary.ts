import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import Dexie from 'dexie'
import { db } from '../db/schema'
import type { GenerationGateIssue } from '../generation/generation-node'
import {
  readCognitionAuditSnapshot,
  type CognitionCatalogEntry,
  type ProjectedKnowledge,
} from '../knowledge-ledger/knowledge-ledger'
import { walkOutlineChaptersInCanonicalOrder } from '../outline/canonical-outline-walk'
import {
  parseCharacterDrivenPlanArcs,
  parseCharacterDrivenPlotVolumes,
} from '../types/character-driven-plan'
import { parseStages } from '../types/story-arc'
import type {
  Character,
  OutlineNode,
  StoryArc,
  StorylineProgress,
  WorkspaceScope,
} from '../types'
import { readOwnedRows } from '../workspace/scope'
import { hashCanonicalValue } from './run/hash'
import type { LangCode } from '../../i18n/catalog'
import { proseAuthoringTranslatorV1, ProseBoundaryProtocolErrorV1 } from '../../i18n/prose-authoring-source'
import {
  MULTILINGUAL_PROSE_BOUNDARY_V1,
  PROSE_BOUNDARY_NATIVE_RULES_V1,
  PROSE_BOUNDARY_LOCALE_RULES_V1,
  indexProseBoundaryTextV1,
  proseBoundaryRawSentenceV1,
  type ProseBoundaryTextIndexV1,
} from './information-boundary-language'

export const INFORMATION_BOUNDARY_VERSION_V1 = 1

export type InformationBoundaryClaimKindV1 =
  | 'future-outline'
  | 'private-knowledge'
  | 'character-future'
  | 'storyline-future'

export interface InformationBoundaryClaimV1 {
  id: string
  kind: InformationBoundaryClaimKindV1
  text: string
  sourceId: string
  characterId?: number
  characterName?: string
}

export interface InformationBoundaryManifestV1 {
  version: typeof INFORMATION_BOUNDARY_VERSION_V1
  analysisProtocol?: typeof MULTILINGUAL_PROSE_BOUNDARY_V1
  projectId: number
  worldGroupId: number | null
  chapterId: number | null
  outlineNodeId: number
  chapterOrdinal: number
  perspectiveCharacterId: number | null
  perspectiveCharacterName: string | null
  allowedKnowledgeKeys: string[]
  forbiddenClaims: InformationBoundaryClaimV1[]
  manifestHash: string
}

function boundaryRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function boundaryInteger(value: unknown, label: string, nullable = false): number | null {
  if (nullable && value === null) return null
  if (!Number.isInteger(value) || (value as number) < 0) throw ((sfErrorP05) => new SfProjectCopyError("/source_53b78180259d975aad2294f3", `${sfErrorP05} 必须是非负整数。`, {p0: sfErrorP05}))(`${(label)}`)
  return value as number
}

function boundaryString(value: unknown, label: string, nullable = false): string | null {
  if (nullable && value === null) return null
  if (typeof value !== 'string' || !value.trim()) throw ((sfErrorP04) => new SfProjectCopyError("/source_d309958a4ee1bba89eced05a", `${sfErrorP04} 必须是非空字符串。`, {p0: sfErrorP04}))(`${(label)}`)
  return value.trim()
}

export function parseInformationBoundaryManifestV1(value: unknown): InformationBoundaryManifestV1 {
  if (!boundaryRecord(value)) throw new SfProjectCopyError("/source_fffe856ab1ea920fa4394b8e", '信息边界清单必须是对象。')
  const keys = [
    'version', 'projectId', 'worldGroupId', 'chapterId', 'outlineNodeId', 'chapterOrdinal',
    'perspectiveCharacterId', 'perspectiveCharacterName', 'allowedKnowledgeKeys',
    'forbiddenClaims', 'manifestHash',
  ]
  if (keys.some(key => !(key in value)) || Object.keys(value).some(key => !keys.includes(key) && key !== 'analysisProtocol')) {
    throw new SfProjectCopyError("/source_2cea20492b913410bcde3c45", '信息边界清单字段无效。')
  }
  assertBoundaryProtocol(value.analysisProtocol)
  if (value.version !== INFORMATION_BOUNDARY_VERSION_V1) throw new SfProjectCopyError("/source_a65709ae6b411e46d4fa0637", '信息边界清单版本无效。')
  if (!Array.isArray(value.allowedKnowledgeKeys) || value.allowedKnowledgeKeys.length > 10_000) {
    throw new SfProjectCopyError("/source_bc7cda4a74e20230647a8a84", '信息边界清单 allowedKnowledgeKeys 无效。')
  }
  const allowedKnowledgeKeys = value.allowedKnowledgeKeys.map((item, index) => (
    boundaryString(item, `allowedKnowledgeKeys[${index}]`)!
  ))
  if (new Set(allowedKnowledgeKeys).size !== allowedKnowledgeKeys.length) {
    throw new SfProjectCopyError("/source_26b7ea2e093da910242ef0ea", '信息边界清单 allowedKnowledgeKeys 重复。')
  }
  if (!Array.isArray(value.forbiddenClaims) || value.forbiddenClaims.length > 10_000) {
    throw new SfProjectCopyError("/source_3e70e2c88f29f064b87f977b", '信息边界清单 forbiddenClaims 无效。')
  }
  const forbiddenClaims = value.forbiddenClaims.map((item, index): InformationBoundaryClaimV1 => {
    if (!boundaryRecord(item)) throw ((sfErrorP03) => new SfProjectCopyError("/source_5371d98ec5f948cb5f620cbb", `forbiddenClaims[${sfErrorP03}] 必须是对象。`, {p0: sfErrorP03}))(`${(index)}`)
    const required = ['id', 'kind', 'text', 'sourceId']
    const optional = ['characterId', 'characterName']
    const actual = Object.keys(item)
    if (required.some(key => !(key in item)) || actual.some(key => !required.includes(key) && !optional.includes(key))) {
      throw ((sfErrorP02) => new SfProjectCopyError("/source_deb017cc93752ad26d7b25fc", `forbiddenClaims[${sfErrorP02}] 字段无效。`, {p0: sfErrorP02}))(`${(index)}`)
    }
    const kind = item.kind
    if (!['future-outline', 'private-knowledge', 'character-future', 'storyline-future'].includes(String(kind))) {
      throw ((sfErrorP0) => new SfProjectCopyError("/source_892c1844e0e1c7b80185e27d", `forbiddenClaims[${sfErrorP0}].kind 无效。`, {p0: sfErrorP0}))(`${(index)}`)
    }
    return {
      id: boundaryString(item.id, `forbiddenClaims[${index}].id`)!,
      kind: kind as InformationBoundaryClaimKindV1,
      text: boundaryString(item.text, `forbiddenClaims[${index}].text`)!,
      sourceId: boundaryString(item.sourceId, `forbiddenClaims[${index}].sourceId`)!,
      ...(item.characterId === undefined ? {} : {
        characterId: boundaryInteger(item.characterId, `forbiddenClaims[${index}].characterId`)!,
      }),
      ...(item.characterName === undefined ? {} : {
        characterName: boundaryString(item.characterName, `forbiddenClaims[${index}].characterName`)!,
      }),
    }
  })
  if (new Set(forbiddenClaims.map(claim => claim.id)).size !== forbiddenClaims.length) {
    throw new SfProjectCopyError("/source_21c40bf26ff8b2061c7f57e1", '信息边界清单 forbiddenClaims 身份重复。')
  }
  const manifestHash = boundaryString(value.manifestHash, 'manifestHash')!
  if (!/^[a-f0-9]{64}$/i.test(manifestHash)) throw new SfProjectCopyError("/source_f9f74a9d4277dea83ea4e3b3", '信息边界清单 manifestHash 无效。')
  return {
    version: INFORMATION_BOUNDARY_VERSION_V1,
    ...(value.analysisProtocol === undefined ? {} : { analysisProtocol: MULTILINGUAL_PROSE_BOUNDARY_V1 }),
    projectId: boundaryInteger(value.projectId, 'projectId')!,
    worldGroupId: boundaryInteger(value.worldGroupId, 'worldGroupId', true),
    chapterId: boundaryInteger(value.chapterId, 'chapterId', true),
    outlineNodeId: boundaryInteger(value.outlineNodeId, 'outlineNodeId')!,
    chapterOrdinal: boundaryInteger(value.chapterOrdinal, 'chapterOrdinal')!,
    perspectiveCharacterId: boundaryInteger(value.perspectiveCharacterId, 'perspectiveCharacterId', true),
    perspectiveCharacterName: boundaryString(value.perspectiveCharacterName, 'perspectiveCharacterName', true),
    allowedKnowledgeKeys,
    forbiddenClaims,
    manifestHash: manifestHash.toLowerCase(),
  }
}

type InformationBoundaryBodyV1 = Omit<InformationBoundaryManifestV1, 'manifestHash'>
type AnalysisProtocol = InformationBoundaryManifestV1['analysisProtocol']

function assertBoundaryProtocol(value: unknown): asserts value is AnalysisProtocol {
  if (value !== undefined && value !== MULTILINGUAL_PROSE_BOUNDARY_V1) throw new ProseBoundaryProtocolErrorV1()
}

const MIN_CLAIM_CHARS = 10
const FUTURE_MARKERS = /未来|后续|最终|终局|终章|终卷|结局|后来|将会|将要|成为|死亡|牺牲|背叛|揭示/u
const COGNITION_MARKERS = /知道|知晓|明白|意识到|记得|认出|确信|确定|早就|原来|察觉/u
const ACQUISITION_MARKERS = /告诉|告知|听见|看见|发现|读到|收到|获知|得知|亲眼目睹/u
const SPECULATIVE_PREFIX = /如果|假如|倘若|也许|或许|可能|猜测|担心|梦见|预感|设想|未必/u
const NEGATION_PREFIX = /没有|未曾|尚未|并未|不曾/u

function normalizeForMatch(value: string): string {
  return value
    .normalize('NFKC')
    .replace(/[\s，。；！？、“”‘’：:,.!?;()（）【】\x5b\x5d—-]+/gu, '')
    .toLocaleLowerCase('zh-CN')
}

function splitClaims(value: string, protocol?: AnalysisProtocol): string[] {
  return value
    .split(protocol ? PROSE_BOUNDARY_NATIVE_RULES_V1.split : /[。！？；\n]+/u)
    .map(item => item.trim())
    .filter(item => normalizeForMatch(item).length >= MIN_CLAIM_CHARS)
    .map(item => item.slice(0, 240))
}

function claimId(kind: InformationBoundaryClaimKindV1, sourceId: string, index: number): string {
  return `${kind}:${sourceId}:${index}`
}

function appendClaims(
  target: InformationBoundaryClaimV1[],
  input: {
    kind: InformationBoundaryClaimKindV1
    sourceId: string
    text: string
    characterId?: number
    characterName?: string
    requireFutureMarker?: boolean
  },
  protocol?: AnalysisProtocol,
): void {
  const parts = splitClaims(input.text, protocol)
  parts.forEach((text, index) => {
    if (input.requireFutureMarker && !FUTURE_MARKERS.test(text)
      && !(protocol && PROSE_BOUNDARY_NATIVE_RULES_V1.future.test(text))) return
    target.push({
      id: claimId(input.kind, input.sourceId, index),
      kind: input.kind,
      text,
      sourceId: input.sourceId,
      ...(input.characterId != null ? { characterId: input.characterId } : {}),
      ...(input.characterName ? { characterName: input.characterName } : {}),
    })
  })
}

function dedupeClaims(claims: InformationBoundaryClaimV1[]): InformationBoundaryClaimV1[] {
  const seen = new Set<string>()
  return claims.filter(claim => {
    const key = `${claim.kind}:${claim.characterId ?? 'none'}:${normalizeForMatch(claim.text)}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

function allowedKnowledge(
  perspectiveCharacterId: number | null,
  projected: ProjectedKnowledge[],
): Map<string, ProjectedKnowledge> {
  if (perspectiveCharacterId == null) return new Map()
  return new Map(projected
    .filter(item => item.characterId === perspectiveCharacterId)
    .map(item => [item.knowledgeKey, item]))
}

function appendPrivateKnowledgeClaims(
  claims: InformationBoundaryClaimV1[],
  catalog: CognitionCatalogEntry[],
  projected: ProjectedKnowledge[],
  perspectiveCharacterId: number | null,
  protocol?: AnalysisProtocol,
): string[] {
  const allowed = allowedKnowledge(perspectiveCharacterId, projected)
  for (const item of catalog) {
    const known = allowed.get(item.knowledgeKey)
    const exactKnown = known?.state === 'known'
      && normalizeForMatch(known.statement) === normalizeForMatch(item.statement)
    if (item.characterId === perspectiveCharacterId && exactKnown) continue
    appendClaims(claims, {
      kind: 'private-knowledge',
      sourceId: `knowledge:${item.characterId}:${item.knowledgeKey}`,
      text: item.statement,
      characterId: item.characterId,
      characterName: item.characterName,
    }, protocol)
  }
  return [...allowed.keys()].sort()
}

function appendFutureOutlineClaims(
  claims: InformationBoundaryClaimV1[],
  outlineNodes: OutlineNode[],
  outlineNodeId: number,
  worldGroupId: number | null,
  protocol?: AnalysisProtocol,
): number {
  const walk = walkOutlineChaptersInCanonicalOrder(outlineNodes)
  const target = walk.chapters.find(item => item.outlineNode.id === outlineNodeId)
  if (!target) throw new SfProjectCopyError("/source_6ea598b546eceaaaa346b2da", '信息边界无法定位当前章节的规范序位。')
  for (const item of walk.chapters) {
    if (item.ordinal <= target.ordinal || item.worldGroupId !== worldGroupId) continue
    appendClaims(claims, {
      kind: 'future-outline',
      sourceId: `outline:${item.outlineNode.id}`,
      text: item.outlineNode.summary,
    }, protocol)
  }
  return target.ordinal
}

function appendCharacterFutureClaims(
  claims: InformationBoundaryClaimV1[],
  characters: Character[],
  protocol?: AnalysisProtocol,
): void {
  for (const character of characters) {
    if (character.id == null) continue
    appendClaims(claims, {
      kind: 'character-future',
      sourceId: `character:${character.id}:arc`,
      text: character.arc || '',
      characterId: character.id,
      characterName: character.name,
      requireFutureMarker: true,
    }, protocol)
    appendClaims(claims, {
      kind: 'character-future',
      sourceId: `character:${character.id}:ending`,
      text: character.ending || '',
      characterId: character.id,
      characterName: character.name,
    }, protocol)
  }
}

async function appendCharacterDrivenFutureClaims(input: {
  scope: WorkspaceScope
  claims: InformationBoundaryClaimV1[]
  targetTitle: string
  analysisProtocol?: AnalysisProtocol
}): Promise<void> {
  const work = await db.works.get(input.scope.workId)
  const activeId = work?.activeCharacterDrivenPlanId
  if (activeId == null) return
  const plans = await readOwnedRows<any>(input.scope, 'characterDrivenPlans', { owner: 'work' })
  const plan = plans.find(row => row.id === activeId)
  if (!plan) return
  for (const arc of parseCharacterDrivenPlanArcs(plan.arcs)) {
    appendClaims(input.claims, {
      kind: 'character-future',
      sourceId: `character-plan:${plan.id}:${arc.characterId ?? arc.name}`,
      text: arc.targetState,
      ...(arc.characterId != null ? { characterId: arc.characterId } : {}),
      characterName: arc.name,
    }, input.analysisProtocol)
  }
  const flattened = parseCharacterDrivenPlotVolumes(plan.generatedVolumes)
    .flatMap(volume => volume.chapters)
  const currentIndex = flattened.findIndex(chapter => chapter.title.trim() === input.targetTitle.trim())
  if (currentIndex < 0) return
  flattened.slice(currentIndex + 1).forEach((chapter, index) => {
    appendClaims(input.claims, {
      kind: 'future-outline',
      sourceId: `character-plan:${plan.id}:chapter:${currentIndex + index + 1}`,
      text: [chapter.summary, chapter.arcProgress].filter(Boolean).join('。'),
    }, input.analysisProtocol)
  })
}

function appendStorylineFutureClaims(
  claims: InformationBoundaryClaimV1[],
  arcs: StoryArc[],
  progress: StorylineProgress[],
  protocol?: AnalysisProtocol,
): void {
  const progressByArc = new Map(progress.map(item => [item.arcId, item]))
  for (const arc of arcs) {
    if (arc.id == null) continue
    const stages = parseStages(arc.stages)
    const currentStageId = progressByArc.get(arc.id)?.currentStageId
    const currentIndex = currentStageId == null
      ? -1
      : stages.findIndex(stage => stage.id === currentStageId)
    if (currentIndex < 0) continue
    stages.slice(currentIndex + 1).forEach((stage, index) => {
      appendClaims(claims, {
        kind: 'storyline-future',
        sourceId: `story-arc:${arc.id}:${stage.id || currentIndex + index + 1}`,
        text: [stage.description, ...stage.keyEvents, stage.turningPoint].filter(Boolean).join('。'),
      }, protocol)
    })
  }
}

function manifestBody(manifest: InformationBoundaryManifestV1): InformationBoundaryBodyV1 {
  const { manifestHash: _manifestHash, ...body } = manifest
  return body
}

export async function buildChapterInformationBoundaryV1(input: {
  scope: WorkspaceScope
  chapterId?: number | null
  outlineNodeId: number
  worldGroupId: number | null
  perspectiveCharacterId?: number | null
  analysisProtocol?: AnalysisProtocol
}): Promise<InformationBoundaryManifestV1> {
  assertBoundaryProtocol(input.analysisProtocol)
  const perspectiveCharacterId = input.perspectiveCharacterId ?? null
  const [outlineNodes, characters, arcs, progress, cognition] = await Promise.all([
    readOwnedRows<OutlineNode>(input.scope, 'outlineNodes', { owner: 'work' }),
    readOwnedRows<Character>(input.scope, 'characters', { owner: 'world' }),
    readOwnedRows<StoryArc>(input.scope, 'storyArcs', { owner: 'work' }),
    readOwnedRows<StorylineProgress>(input.scope, 'storylineProgress', { owner: 'work' }),
    readCognitionAuditSnapshot(
      input.scope.projectId,
      input.chapterId ?? null,
      input.worldGroupId,
      input.outlineNodeId,
      input.scope,
    ),
  ])
  const target = outlineNodes.find(node => node.id === input.outlineNodeId)
  if (!target) throw new SfProjectCopyError("/source_7141112bc596e85e6b7e1004", '信息边界找不到当前章节大纲。')
  const visibleCharacters = characters.filter(character => (
    character.isCrossWorld || (character.homeWorldGroupId ?? null) === input.worldGroupId
  ))
  const perspective = perspectiveCharacterId == null
    ? null
    : visibleCharacters.find(character => character.id === perspectiveCharacterId) ?? null
  if (perspectiveCharacterId != null && !perspective) {
    throw new SfProjectCopyError("/source_7452b91d8659c4fa86d5146f", '信息边界中的视角角色不存在或不属于当前世界。')
  }

  const forbiddenClaims: InformationBoundaryClaimV1[] = []
  const chapterOrdinal = appendFutureOutlineClaims(
    forbiddenClaims,
    outlineNodes,
    input.outlineNodeId,
    input.worldGroupId,
    input.analysisProtocol,
  )
  const allowedKnowledgeKeys = appendPrivateKnowledgeClaims(
    forbiddenClaims,
    cognition.catalog,
    cognition.projected,
    perspectiveCharacterId,
    input.analysisProtocol,
  )
  appendCharacterFutureClaims(forbiddenClaims, visibleCharacters, input.analysisProtocol)
  appendStorylineFutureClaims(forbiddenClaims, arcs, progress, input.analysisProtocol)
  await appendCharacterDrivenFutureClaims({
    scope: input.scope,
    claims: forbiddenClaims,
    targetTitle: target.title,
    analysisProtocol: input.analysisProtocol,
  })

  const body: InformationBoundaryBodyV1 = {
    version: INFORMATION_BOUNDARY_VERSION_V1,
    ...(input.analysisProtocol === undefined ? {} : { analysisProtocol: input.analysisProtocol }),
    projectId: input.scope.projectId,
    worldGroupId: input.worldGroupId,
    chapterId: input.chapterId ?? null,
    outlineNodeId: input.outlineNodeId,
    chapterOrdinal,
    perspectiveCharacterId,
    perspectiveCharacterName: perspective?.name ?? null,
    allowedKnowledgeKeys,
    forbiddenClaims: dedupeClaims(forbiddenClaims),
  }
  const provisional: InformationBoundaryManifestV1 = {
    ...body,
    manifestHash: '0'.repeat(64),
  }
  return {
    ...body,
    manifestHash: await Dexie.waitFor(hashCanonicalValue(manifestBody(provisional))),
  }
}

export async function verifyInformationBoundaryManifestV1(
  manifest: InformationBoundaryManifestV1,
): Promise<boolean> {
  return manifest.manifestHash === await hashCanonicalValue(manifestBody(manifest))
}

export function buildInformationBoundaryInstructionV1(
  manifest: InformationBoundaryManifestV1,
  locale?: LangCode,
): string {
  assertBoundaryProtocol(manifest.analysisProtocol)
  if (locale !== undefined) {
    const t = proseAuthoringTranslatorV1(locale)
    const perspective = manifest.perspectiveCharacterName
      ? t('boundaryNamedPerspective', { name: manifest.perspectiveCharacterName, id: manifest.perspectiveCharacterId ?? '' })
      : t('boundaryUnknownPerspective')
    return [t('boundaryHeader'), t('boundaryChapter', { ordinal: manifest.chapterOrdinal, perspective }),
      t('boundaryPlans'), t('boundaryAcquisition'), t('boundaryOther')].join('\n')
  }
  const perspective = manifest.perspectiveCharacterName
    ? `${manifest.perspectiveCharacterName}（characterId=${manifest.perspectiveCharacterId}）`
    : '未指定视角角色；不得擅自代入任何角色的私人认知'
  return [
    '【正文信息边界】',
    `当前为规范序位第 ${manifest.chapterOrdinal} 章；叙事视角：${perspective}。`,
    '角色档案中的结局/弧光、后续章纲和故事线未来阶段只是作者规划，不是当前已发生事实，也不是角色已知信息。',
    '角色可以在本章通过可见行动、对话或证据新获得信息，但必须先写出获得过程，再让角色据此行动；不得无来源地提前知情。',
    '不得把其他世界、其他角色私人认知或后续章节结果直接写成当前视角已经知道、已经经历或已经确认的事实。',
  ].join('\n')
}

function sentenceAround(text: string, needle: string): string {
  const index = text.indexOf(needle)
  if (index < 0) return ''
  const before = Math.max(
    text.lastIndexOf('。', index),
    text.lastIndexOf('！', index),
    text.lastIndexOf('？', index),
    text.lastIndexOf('\n', index),
  )
  const endings = ['。', '！', '？', '\n']
    .map(marker => text.indexOf(marker, index + needle.length))
    .filter(position => position >= 0)
  const after = endings.length ? Math.min(...endings) : text.length
  return text.slice(before + 1, after + 1)
}

function exactRealizedMatch(
  output: string,
  claim: InformationBoundaryClaimV1,
  perspectiveCharacterName: string | null,
): boolean {
  const normalizedOutput = normalizeForMatch(output)
  const normalizedClaim = normalizeForMatch(claim.text)
  if (!normalizedClaim || normalizedClaim.length < MIN_CLAIM_CHARS) return false
  const index = normalizedOutput.indexOf(normalizedClaim)
  if (index < 0) return false
  const prefix = normalizedOutput.slice(Math.max(0, index - 12), index)
  if (SPECULATIVE_PREFIX.test(prefix) || NEGATION_PREFIX.test(prefix)) return false
  if (claim.kind !== 'private-knowledge') return true

  const sentence = sentenceAround(output, claim.text) || output
  if (!COGNITION_MARKERS.test(sentence)) return false
  if (perspectiveCharacterName) {
    const rawIndex = output.indexOf(claim.text)
    const preceding = rawIndex < 0 ? '' : output.slice(Math.max(0, rawIndex - 120), rawIndex)
    if (preceding.includes(perspectiveCharacterName) && ACQUISITION_MARKERS.test(preceding)) return false
    return sentence.includes(perspectiveCharacterName)
      || /(?:他|她|主角|视角人物).{0,12}(?:知道|知晓|明白|意识到|记得|认出|确信|确定|察觉)/u.test(sentence)
  }
  if (!claim.characterName) return true
  return sentence.includes(claim.characterName)
    || /(?:他|她|主角|视角人物).{0,12}(?:知道|知晓|明白|意识到|记得|认出|确信|确定|察觉)/u.test(sentence)
}

const ISSUE_LABELS: Record<InformationBoundaryClaimKindV1, string> = {
  'future-outline': '后续章节事件',
  'private-knowledge': '越权角色认知',
  'character-future': '角色未来规划',
  'storyline-future': '故事线未来阶段',
}

/** Comparison text carries raw offsets, so punctuation, accents and supplementary
 * characters never change what is inspected or what the author receives. This
 * bounded lexical gate is evidence of literal leakage, not semantic omniscience. */
function multilingualRealizedMatch(
  output: string,
  indexed: ProseBoundaryTextIndexV1,
  claim: InformationBoundaryClaimV1,
  perspective: string | null,
  locale: LangCode,
): boolean {
  const needle = normalizeForMatch(claim.text)
  if (needle.length < MIN_CLAIM_CHARS) return false
  const rules = locale === 'zh-CN' ? undefined : PROSE_BOUNDARY_LOCALE_RULES_V1[locale]
  for (let index = indexed.normalized.indexOf(needle); index >= 0;
    index = indexed.normalized.indexOf(needle, index + 1)) {
    const start = indexed.starts[index], end = indexed.ends[index + needle.length - 1]
    const { text, prefix } = proseBoundaryRawSentenceV1(output, start, end, rules?.contrast)
    if (SPECULATIVE_PREFIX.test(prefix) || NEGATION_PREFIX.test(prefix)
      || rules?.speculative.test(prefix) || rules?.negative.test(prefix)) continue
    if (claim.kind !== 'private-knowledge') return true
    if (!COGNITION_MARKERS.test(text) && !rules?.cognition.test(text)) continue
    const preceding = output.slice(Math.max(0, start - 120), start)
    if (perspective && preceding.includes(perspective)
      && (ACQUISITION_MARKERS.test(preceding) || rules?.acquisition.test(preceding))) continue
    const narrator = /(?:他|她|主角|视角人物)/u.test(text) || rules?.narrator.test(text)
    if (perspective ? text.includes(perspective) || narrator : !claim.characterName || text.includes(claim.characterName) || narrator) return true
  }
  return false
}

const ISSUE_KEYS = {
  'future-outline': 'issueFuture', 'private-knowledge': 'issuePrivate',
  'character-future': 'issueCharacter', 'storyline-future': 'issueStoryline',
} as const

export function validateProseInformationBoundaryV1(
  output: string,
  manifest: InformationBoundaryManifestV1,
  locale?: LangCode,
): GenerationGateIssue[] {
  assertBoundaryProtocol(manifest.analysisProtocol)
  const indexed = manifest.analysisProtocol ? indexProseBoundaryTextV1(output, normalizeForMatch) : undefined
  const t = locale === undefined ? undefined : proseAuthoringTranslatorV1(locale)
  return manifest.forbiddenClaims.flatMap(claim => {
    const realized = indexed ? multilingualRealizedMatch(output, indexed, claim, manifest.perspectiveCharacterName, locale ?? 'zh-CN')
      : exactRealizedMatch(output, claim, manifest.perspectiveCharacterName)
    if (!realized) return []
    const excerpt = claim.text.length > 48 ? `${claim.text.slice(0, 48)}...` : claim.text
    return [{
      code: `prose-information-boundary:${claim.kind}:${claim.sourceId}`,
      message: t ? t('issueBoundary', { kind: t(ISSUE_KEYS[claim.kind]), excerpt })
        : `${ISSUE_LABELS[claim.kind]}被逐字写成当前事实：“${excerpt}”。请补出本章内的获知/发生过程，或删除提前泄漏。`,
    }]
  })
}
