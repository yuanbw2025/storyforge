import { getProjectCopy } from '../../i18n/project-copy-browser'
import { formatProjectCopyText, ProjectCopyText } from '../../i18n/project-copy-value'
import type { LangCode } from '../../i18n/catalog'
import { readChapterOrganizationInstructionLocaleV1, type ChapterOrganizationInstructionLanguageV1 } from '../../i18n/chapter-organization-instructions'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import Dexie, { type Transaction } from 'dexie'
import { db } from '../db/schema'
import { normalizeChapterText, hashChapterText } from '../ai/chapter-memory/text-normalization'
import { CHAPTER_ORGANIZATION_MODEL_PROMPT_VERSION_V4, CHAPTER_ORGANIZATION_MODEL_ARRAYS_V1, resolveChapterOrganizationModelEvidenceV1 } from './chapter-organization-model'
import { storylineEvidenceAnchorsV1 } from '../storyline/evidence-anchors'
import { parseAuthorStoryStagesV1 } from '../types/story-arc'
import { parseStateDiffs } from '../ai/adapters/state-extract-adapter'
import {
  parseFactExtractResult,
  type ExtractedFactCandidate,
} from '../ai/adapters/fact-extract-adapter'
import {
  parseInventoryEvents,
  type ExtractedItemEvent,
} from '../ai/adapters/inventory-extract-adapter'
import {
  parseStoryEvents,
  type ExtractedStoryEvent,
} from '../ai/adapters/story-timeline-adapter'
import {
  matchRelations,
  parseRelationOutput,
  type MatchedRelation,
} from '../ai/relation-extractor'
import type {
  AgentConversation,
  AgentEvent,
  Character,
  CharacterRelation,
  ChatMessage,
  Foreshadow,
  ForeshadowStatus,
  Chapter,
  StateDiffItem,
  StoryArc,
  WorkspaceScope,
} from '../types'
import { parseAgentEventPayload } from '../types'
import {
  AgentTeamBudgetTracker,
  type AgentTeamBudgetEvidence,
} from './team-budget'
import { adopt, adoptionTransactionTablesV1, replaceAdoptedCollection } from '../registry/adopt'
import { adoptFactCandidates } from '../fact-ledger/fact-ledger'
import { useStateCardStore } from '../../stores/state-card'
import { useFactLedgerStore } from '../../stores/fact-ledger'
import { useItemLedgerStore } from '../../stores/item-ledger'
import { useStoryTimelineStore } from '../../stores/story-timeline'
import { useCharacterRelationStore } from '../../stores/character-relation'
import { useCharacterStore } from '../../stores/character'
import { useForeshadowStore } from '../../stores/foreshadow'
import { syncRelationToCharacterFields } from '../relations/relationship-summary'
import {
  assertRecordInScope,
  assertLifecycleRecordInTransactionV1,
  assertWorkContentRevisionRowInTransactionV1,
  readOwnedRows,
  readWorkContentRevisionRowsInTransactionV1,
  resolveReadScopeLike,
  resolveScope,
  resolveScopeLike,
  scopeTransactionTables,
  stampNewRecord,
} from '../workspace/scope'
import {
  adoptStorylineAnalysisCandidates,
  parseStorylineProgressResult,
  type StorylineAnalysisCandidates,
} from '../storyline/storyline-progress'
import { htmlToPlainText } from '../utils/html'
import { hashCanonicalValue, hashCanonicalValueInTransactionV1, hashTextInTransactionV1 } from './run/hash'

export const CHAPTER_ORGANIZATION_VERSION = 1
export const CHAPTER_ORGANIZATION_PAYLOAD_TYPE = 'chapter-organization'

export type ChapterOrganizationDomain =
  | 'state'
  | 'facts'
  | 'inventory'
  | 'timeline'
  | 'relations'
  | 'foreshadows'
  | 'storyline'

export type ChapterOrganizationDomainStatus =
  | 'pending'
  | 'adopted'
  | 'failed'
  | 'skipped'

export interface EvidencedStateDiff extends StateDiffItem {
  sourceQuote: string
}

export interface EvidencedItemEvent extends ExtractedItemEvent {
  sourceQuote: string
}

export interface EvidencedStoryEvent extends ExtractedStoryEvent {
  sourceQuote: string
}

export interface EvidencedRelation extends MatchedRelation {
  sourceQuote: string
}

export interface ForeshadowProgressCandidate {
  foreshadowId: number
  name: string
  fromStatus: ForeshadowStatus
  toStatus: ForeshadowStatus
  sourceQuote: string
  note: string
}

export interface ChapterOrganizationCandidate {
  version: typeof CHAPTER_ORGANIZATION_VERSION
  type: typeof CHAPTER_ORGANIZATION_PAYLOAD_TYPE
  projectId: number
  chapterId: number
  chapterTitle: string
  worldGroupId: number | null
  sourceTextHash: string
  createdAt: number
  stateDiffs: EvidencedStateDiff[]
  facts: ExtractedFactCandidate[]
  inventoryEvents: EvidencedItemEvent[]
  storyEvents: EvidencedStoryEvent[]
  relations: EvidencedRelation[]
  foreshadowUpdates: ForeshadowProgressCandidate[]
  /** PROGRESS-1: same model response, author-confirmed dynamic story evolution. */
  storyline?: StorylineAnalysisCandidates
  domainStatus: Record<ChapterOrganizationDomain, ChapterOrganizationDomainStatus>
  domainErrors: Partial<Record<ChapterOrganizationDomain, string>>
  /** Author UI draft only. Never parsed from model output or part of its hash. */
  authorSelection?: ChapterOrganizationSelection
  budget: AgentTeamBudgetEvidence
  /** H5 durable Harness evidence; absent only for explicitly manual organization. */
  durable?: ChapterOrganizationDurableEvidence
  /** Original node author decision, stored with the native organization event. */
  nodeDecision?: ChapterOrganizationNodeDecisionV1
  authorDecision?: ChapterOrganizationDecisionV1
}

export interface ChapterOrganizationDecisionV1 {
  operationId: string
  attemptOperationId: string
  selection: ChapterOrganizationSelection
  written: Partial<Record<ChapterOrganizationDomain, number>>
  applied: boolean
}

export interface ChapterOrganizationNodeDecisionV1 {
  flowId: number
  runId: number
  nodeId: string
  candidateHash: string
  operationId: string
  inFlight: ChapterOrganizationDomain | null
  written: Partial<Record<ChapterOrganizationDomain, number>>
}

export interface ChapterOrganizationDurableEvidence {
  runId: number
  stepId: string
  attempt: number
  contextManifestHash: string
  candidateHash: string
}

export interface ChapterOrganizationSelection {
  stateDiffs: number[]
  facts: number[]
  inventoryEvents: number[]
  storyEvents: number[]
  relations: number[]
  foreshadowUpdates: number[]
  storylineProgress?: number[]
  storylineCrossings?: number[]
  newStoryArcs?: number[]
}

export interface ChapterOrganizationRun {
  conversation: AgentConversation
  event: AgentEvent
  candidate: ChapterOrganizationCandidate
}

export interface ChapterOrganizationAdoptionResult {
  run: ChapterOrganizationRun
  written: Record<ChapterOrganizationDomain, number>
}

interface RawRoot {
  stateDiffs?: unknown
  facts?: unknown
  inventoryEvents?: unknown
  storyEvents?: unknown
  relations?: unknown
  foreshadowUpdates?: unknown
  storyline?: unknown
}

const DOMAIN_STATUS: Record<ChapterOrganizationDomain, ChapterOrganizationDomainStatus> = {
  state: 'pending',
  facts: 'pending',
  inventory: 'pending',
  timeline: 'pending',
  relations: 'pending',
  foreshadows: 'pending',
  storyline: 'pending',
}

const FORESHADOW_TRANSITIONS: Record<ForeshadowStatus, readonly ForeshadowStatus[]> = {
  planned: ['planted', 'echoed', 'resolved'],
  planted: ['echoed', 'resolved'],
  echoed: ['resolved'],
  resolved: [],
}

function parseObject(raw: string): RawRoot | null {
  const trimmed = raw.trim()
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/)
  const text = fenced ? fenced[1].trim() : trimmed
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  try {
    const value = JSON.parse(text.slice(start, end + 1))
    return value && typeof value === 'object' && !Array.isArray(value)
      ? value as RawRoot
      : null
  } catch {
    return null
  }
}

function records(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value)
    ? value.filter((item): item is Record<string, unknown> => (
      item != null && typeof item === 'object' && !Array.isArray(item)
    ))
    : []
}

function exactQuote(item: Record<string, unknown>, text: string): string | null {
  const sourceQuote = String(item.sourceQuote ?? '').trim()
  return sourceQuote && text.includes(sourceQuote) ? sourceQuote : null
}

function withExactEvidence(value: unknown, text: string): Array<{
  item: Record<string, unknown>
  sourceQuote: string
}> {
  return records(value).flatMap(item => {
    const sourceQuote = exactQuote(item, text)
    return sourceQuote ? [{ item, sourceQuote }] : []
  })
}

function parseStateCandidates(
  value: unknown,
  text: string,
  characterNames: string[],
): EvidencedStateDiff[] {
  // An empty roster means no authorized character targets, not an open roster.
  if (!characterNames.length) return []
  return withExactEvidence(value, text).flatMap(({ item, sourceQuote }) => {
    const { diffs } = parseStateDiffs(JSON.stringify([item]), characterNames)
    return diffs.map(diff => ({ ...diff as StateDiffItem, sourceQuote }))
  })
}

function parseInventoryCandidates(value: unknown, text: string): EvidencedItemEvent[] {
  return withExactEvidence(value, text).flatMap(({ item, sourceQuote }) => {
    const { sourceQuote: _sourceQuote, ...candidate } = item
    return parseInventoryEvents(JSON.stringify([candidate])).map(event => ({ ...event, sourceQuote }))
  })
}

function parseStoryCandidates(value: unknown, text: string): EvidencedStoryEvent[] {
  return withExactEvidence(value, text).flatMap(({ item, sourceQuote }) => {
    const { sourceQuote: _sourceQuote, ...candidate } = item
    return parseStoryEvents(JSON.stringify([candidate])).map(event => ({ ...event, sourceQuote }))
  })
}

function parseRelationCandidates(input: {
  value: unknown
  text: string
  characters: Character[]
  existingRelations: CharacterRelation[]
}): EvidencedRelation[] {
  return withExactEvidence(input.value, input.text).flatMap(({ item, sourceQuote }) => {
    const extracted = parseRelationOutput(JSON.stringify([item]))
    return matchRelations(extracted, input.characters, input.existingRelations)
      .filter(relation => !relation.isDuplicate)
      .map(relation => ({ ...relation, sourceQuote }))
  })
}

function parseForeshadowCandidates(
  value: unknown,
  text: string,
  foreshadows: Foreshadow[],
): ForeshadowProgressCandidate[] {
  const byId = new Map(foreshadows.filter(item => item.id != null).map(item => [item.id!, item]))
  return withExactEvidence(value, text).flatMap(({ item, sourceQuote }) => {
    const foreshadowId = Number(item.foreshadowId)
    const current = byId.get(foreshadowId)
    const toStatus = String(item.toStatus ?? '') as ForeshadowStatus
    if (!current || !FORESHADOW_TRANSITIONS[current.status].includes(toStatus)) return []
    return [{
      foreshadowId,
      name: current.name,
      fromStatus: current.status,
      toStatus,
      sourceQuote,
      note: String(item.note ?? '').trim(),
    }]
  })
}

function compactList(values: readonly string[], organizationLocale?: LangCode): string {
  return values.map(value => value.trim()).filter(Boolean).join(formatProjectCopyText(organizationLocale,"/source_cf04866ad0fb26d55f5d726b",'、')) || formatProjectCopyText(organizationLocale,"/source_f43141c50f540bca2383ec64",'无')
}

export function buildChapterOrganizationPrompt(input: {
  chapterTitle: string
  chapterText: string
  stateContext: string
  characters: Character[]
  knownItemNames: string[]
  existingRelations: CharacterRelation[]
  foreshadows: Foreshadow[]
  storyArcs?: StoryArc[]
  contextSnapshot?: string
  /** Only new governed calls opt into anchored output; old literal protocol stays readable. */
  strictModelOutput?: boolean
  instructions?: ChapterOrganizationInstructionLanguageV1
}): ChatMessage[] {
 const organizationLocale = readChapterOrganizationInstructionLocaleV1(input.instructions)

  const authorizedCharacters = input.characters.filter(character => character.id != null && character.name.trim())
  const characterList = authorizedCharacters.map(character => `- #${character.id} ${character.name}`).join('\n') || formatProjectCopyText(organizationLocale,"/source_f43141c50f540bca2383ec64",'无')
  const relationList = input.existingRelations.map(relation => `- ${relation.fromCharacterId} -> ${relation.toCharacterId} (${relation.relationType})`).join('\n') || formatProjectCopyText(organizationLocale,"/source_f43141c50f540bca2383ec64",'无')
  const authorizedForeshadows = input.foreshadows.filter(item => item.id != null && item.status !== 'resolved')
  const foreshadowList = authorizedForeshadows.map(item => `- #${item.id} ${item.name} [${item.status}] ${item.description}`).join('\n') || formatProjectCopyText(organizationLocale,"/source_f43141c50f540bca2383ec64",'无')
  const arcs = (input.storyArcs ?? []).filter(item => item.id != null)
  const storyArcList = arcs.map(item => `- #${item.id} ${item.name} [${item.type}] ${String(item.description ?? '')} stages=${item.stages}`).join('\n') || formatProjectCopyText(organizationLocale,"/source_f43141c50f540bca2383ec64",'无')
  const anchors = storylineEvidenceAnchorsV1(input.chapterText)
  const firstAnchor = anchors[0]?.anchorId ?? 'p1'
  const evidence = input.strictModelOutput ? `"anchorId":"${firstAnchor}"` : formatProjectCopyText(organizationLocale,"/source_b718f1c8ac1120109719652e",'"sourceQuote":"逐字引文"')
  const factEvidence = input.strictModelOutput ? evidence : formatProjectCopyText(organizationLocale,"/source_43f69ca6f33ba00d09c4f773",'"quote":"逐字引文"')
  const sourceEvidence = input.strictModelOutput ? { anchorId: firstAnchor } : { sourceQuote: formatProjectCopyText(organizationLocale,"/source_ba5062e4d8f2d154e05ab06c",'逐字引文') }
  const stateExample = authorizedCharacters.length ? [{ entityName: authorizedCharacters[0].name, category: 'character', field: formatProjectCopyText(organizationLocale,"/source_47ca7f1dee42a51f9f0f731c",'位置'), oldValue: null, newValue: formatProjectCopyText(organizationLocale,"/source_250ac9805f8b1c3a759b4623",'正文中的新位置'), ...sourceEvidence }] : []
  const relationExample = authorizedCharacters.length >= 2 ? [{ char1: authorizedCharacters[0].name, char2: authorizedCharacters[1].name, type: 'ally', label: formatProjectCopyText(organizationLocale,"/source_97d1c3a3f41beff5946c6b42",'盟友'), description: formatProjectCopyText(organizationLocale,"/source_04f570e85e7f73e629217b84",'本章明确新建或改变的关系'), bidirectional: true, ...sourceEvidence }] : []
  const firstForeshadow = authorizedForeshadows[0]
  const foreshadowExample = firstForeshadow ? [{ foreshadowId: firstForeshadow.id, toStatus: firstForeshadow.status === 'planned' ? 'planted' : firstForeshadow.status === 'planted' ? 'echoed' : 'resolved', note: formatProjectCopyText(organizationLocale,"/source_eec94372b732c06c6efc35e3",'本章明确推进'), ...sourceEvidence }] : []
  const targetRule = [
    !authorizedCharacters.length ? formatProjectCopyText(organizationLocale,"/source_5b9d97f8264bc1d647c423d6",'本次没有任何已登记角色：stateDiffs 和 relations 必须为 []。正文、设定或示例中出现名字不构成角色登记。') : ((sfOrgP0:string)=>formatProjectCopyText(organizationLocale,"/source_45f8ddc6c72282ddd27ac4ca",`角色状态只能针对这 ${sfOrgP0} 个登记角色。`,{p0:sfOrgP0}))(`${(authorizedCharacters.length)}`),
    authorizedCharacters.length < 2 ? formatProjectCopyText(organizationLocale,"/source_8a810947ffa55994ead562c9",'本次不足两个已登记角色：relations 必须为 []。') : '',
    !authorizedForeshadows.length ? formatProjectCopyText(organizationLocale,"/source_fc8b51877b479b830d02c3b8",'本次没有可推进的登记伏笔：foreshadowUpdates 必须为 []，不能从正文另造目标。') : '',
  ].filter(Boolean).join('\n')

  const firstArc = arcs[0]
  const firstStage = firstArc ? parseAuthorStoryStagesV1(firstArc.stages)[0]?.id ?? null : null
  const storyline = JSON.stringify({
    progress: firstArc ? [{ arcId: firstArc.id, currentStageId: firstStage, status: 'active', progressNote: formatProjectCopyText(organizationLocale,"/source_50c2242ba691d23894aeaa87",'推进说明'), involvedEntities: [], ...(input.strictModelOutput ? { anchorId: firstAnchor } : { quote: formatProjectCopyText(organizationLocale,"/source_ba5062e4d8f2d154e05ab06c",'逐字引文') }) }] : [],
    crossings: [], newArcs: [],
  })
  const evidenceRule = input.strictModelOutput
    ? ((sfOrgP0:string)=>formatProjectCopyText(organizationLocale,"/source_d029aadee6eb2ccdb2bb9aa6",`每条候选只填写当前正文目录的 anchorId，由系统取出准确引文；不得同时填写 quote/sourceQuote，不得猜测定位编号。没有对应证据就不输出。契约：${sfOrgP0}。`,{p0:sfOrgP0}))(`${(CHAPTER_ORGANIZATION_MODEL_PROMPT_VERSION_V4)}`)
    : formatProjectCopyText(organizationLocale,"/source_265ff79b5baecd268b7ad6da",'每条候选都必须有逐字证据：普通分类用 sourceQuote，facts 和 storyline 用 quote，必须逐字复制自正文。没有证据就不输出。')
  return [{ role: 'system', content: ((sfOrgP0:string,sfOrgP1:string,sfOrgP2:string,sfOrgP3:string,sfOrgP4:string,sfOrgP5:string,sfOrgP6:string,sfOrgP7:string,sfOrgP8:string)=>formatProjectCopyText(organizationLocale,"/source_8357460e4164b33bae2c717a",`你是 StoryForge 的“整理本章 Agent”。只从本章正文抽取明确发生的变化，输出一个严格 JSON 对象，不要 markdown，不要解释。
${sfOrgP0}
${sfOrgP1}
角色和伏笔只可引用登记清单；清单为空时 stateDiffs、relations 或 foreshadowUpdates 对应返回空数组。故事线只能使用登记的数字 arcId 与所属阶段的准确 id，阶段未知用 JSON null，不能使用名称或字符串 "null"。每条故事线最多一项进度，多个推进点写入同一 progressNote。示例仅说明字段，不得照填目标与证据。
JSON 结构：
{
  "stateDiffs":${sfOrgP2},
  "facts":[{"subject":"角色名","predicate":"location","value":"事实值","object":"可选对象",${sfOrgP3}}],
  "inventoryEvents":[{"itemName":"物品","heldByName":"角色名","action":"gain","quantity":1,"note":"说明",${sfOrgP4}}],
  "storyEvents":[{"title":"事件标题","storyTime":"正文明确时间或空串","importance":2,"description":"说明",${sfOrgP5}}],
  "relations":${sfOrgP6},
  "foreshadowUpdates":${sfOrgP7},
  "storyline":${sfOrgP8}
}
规则：
1. 状态只写正文实际变化的登记角色字段，oldValue 必须与当前状态一致；不把计划和猜测当结果。
2. 事实谓词仅 location、aliveStatus、healthStatus、powerStage、goal、owns、knows、relation，值必须符合受控语义。
3. 物品只写实际获得或消耗，action 仅 gain/consume；看见、提及、计划获得不算流水。
4. 年表只写改变剧情进程的大事，importance 为 1-3。
5. 关系只写新建立或明确改变的关系；type 仅 family/lover/friend/rival/enemy/master/student/ally/subordinate/other，已有同类型关系不重复。
6. 伏笔只可单向推进 planned→planted/echoed/resolved、planted→echoed/resolved、echoed→resolved；普通提及不算呼应或回收。
7. storyline 必须包含 progress/crossings/newArcs 三个数组。crossings 的两条线必须不同；新线候选用 name/type/description 和同样的证据字段，type 为 main/sub；交汇用 arcIdA/arcIdB/note 和证据字段。不重复登记已有名称。
8. 没有候选的分类返回空数组，不能用省略号、省略字段或拼接引文代替。`,{p0:sfOrgP0,p1:sfOrgP1,p2:sfOrgP2,p3:sfOrgP3,p4:sfOrgP4,p5:sfOrgP5,p6:sfOrgP6,p7:sfOrgP7,p8:sfOrgP8}))(`${(evidenceRule)}`,`${(targetRule)}`,`${(JSON.stringify(stateExample))}`,`${(factEvidence)}`,`${(evidence)}`,`${(evidence)}`,`${(JSON.stringify(relationExample))}`,`${(JSON.stringify(foreshadowExample))}`,`${(storyline)}`) }, {
    role: 'user', content: ((sfOrgP0:string,sfOrgP1:string,sfOrgP2:string,sfOrgP3:string,sfOrgP4:string,sfOrgP5:string,sfOrgP6:string,sfOrgP7:string,sfOrgP8:string,sfOrgP9:string)=>formatProjectCopyText(organizationLocale,"/source_94d6298bdf7b0c122ab0bc86",`【章节】${sfOrgP0}

【已登记角色】
${sfOrgP1}

【当前状态】
${sfOrgP2}

【已知物品名】
${sfOrgP3}

【已有关系（角色 ID）】
${sfOrgP4}

【未完成伏笔】
${sfOrgP5}

【已登记故事线与阶段闭集】
${sfOrgP6}

【正文${sfOrgP7}】
${sfOrgP8}

${sfOrgP9}
请输出严格 JSON：`,{p0:sfOrgP0,p1:sfOrgP1,p2:sfOrgP2,p3:sfOrgP3,p4:sfOrgP4,p5:sfOrgP5,p6:sfOrgP6,p7:sfOrgP7,p8:sfOrgP8,p9:sfOrgP9}))(`${(input.chapterTitle)}`,`${(characterList)}`,`${(input.stateContext || formatProjectCopyText(organizationLocale,"/source_f43141c50f540bca2383ec64",'无'))}`,`${(compactList(input.knownItemNames, organizationLocale))}`,`${(relationList)}`,`${(foreshadowList)}`,`${(storyArcList)}`,`${(input.strictModelOutput ? formatProjectCopyText(organizationLocale,"/source_09c74fed431f696eb53f2f4a",'定位目录') : '')}`,`${(input.strictModelOutput ? JSON.stringify(anchors.map(({ anchorId, quote }) => ({ anchorId, text: quote }))) : input.chapterText)}`,`${(input.contextSnapshot ? ((sfOrgP0:string)=>formatProjectCopyText(organizationLocale,"/source_095876a53b0324aacad30d51",`【Harness 受控上下文快照】\n${sfOrgP0}\n`,{p0:sfOrgP0}))(`${(input.contextSnapshot)}`) : '')}`),
  }]
}

export function parseChapterOrganizationOutput(input: {
  raw: string
  projectId: number
  chapterId: number
  chapterTitle: string
  worldGroupId: number | null
  chapterText: string
  sourceTextHash: string
  characters: Character[]
  existingRelations: CharacterRelation[]
  foreshadows: Foreshadow[]
  storyArcs?: StoryArc[]
  budget: AgentTeamBudgetEvidence
  createdAt?: number
  strictModelOutput?: boolean
}): ChapterOrganizationCandidate | null {
  const parsedRoot = parseObject(input.raw)
  if (!parsedRoot) return null
  const normalizedText = input.chapterText
  const root = (input.strictModelOutput ? resolveChapterOrganizationModelEvidenceV1(parsedRoot as Record<string, unknown>, normalizedText) : parsedRoot) as RawRoot
  const characterNames = input.characters.map(character => character.name)
  const facts = parseFactExtractResult({
    raw: JSON.stringify({ facts: records(root.facts) }),
    chapterContent: normalizedText,
  })
  const candidate: ChapterOrganizationCandidate = {
    version: CHAPTER_ORGANIZATION_VERSION,
    type: CHAPTER_ORGANIZATION_PAYLOAD_TYPE,
    projectId: input.projectId,
    chapterId: input.chapterId,
    chapterTitle: input.chapterTitle,
    worldGroupId: input.worldGroupId,
    sourceTextHash: input.sourceTextHash,
    createdAt: input.createdAt ?? Date.now(),
    stateDiffs: parseStateCandidates(root.stateDiffs, normalizedText, characterNames),
    facts,
    inventoryEvents: parseInventoryCandidates(root.inventoryEvents, normalizedText),
    storyEvents: parseStoryCandidates(root.storyEvents, normalizedText),
    relations: parseRelationCandidates({
      value: root.relations,
      text: normalizedText,
      characters: input.characters,
      existingRelations: input.existingRelations,
    }),
    foreshadowUpdates: parseForeshadowCandidates(root.foreshadowUpdates, normalizedText, input.foreshadows),
    storyline: parseStorylineProgressResult({
      raw: JSON.stringify(root.storyline ?? {}),
      chapterContent: normalizedText,
      arcs: input.storyArcs ?? [],
    }),
    domainStatus: { ...DOMAIN_STATUS },
    domainErrors: {},
    budget: input.budget,
  }
  if (input.strictModelOutput) {
    const labels = [
      new ProjectCopyText('/source_e0a17c9963046f3ca48d2f61', '状态'),
      new ProjectCopyText('/source_932ec54e1387791214fa40a8', '事实'),
      new ProjectCopyText('/source_ab42f07de8c8c114c5faf0ea', '物品'),
      new ProjectCopyText('/source_b75f60b492f47cc56ebae798', '年表'),
      new ProjectCopyText('/source_e29c6b2a2801e659afab62a6', '关系'),
      new ProjectCopyText('/source_be43b8623bc39d80e135142e', '伏笔'),
    ]
    for (const [index, key] of CHAPTER_ORGANIZATION_MODEL_ARRAYS_V1.entries()) {
      if ((root[key] as unknown[]).length !== candidate[key].length) throw ((sfErrorP02) => new SfProjectCopyError("/source_c93bd677b9f661cbd54fa518", `${sfErrorP02}候选没有全部通过目标与正文逐字证据校验；原始返回未作删减，不会静默丢弃条目。`, {p0: sfErrorP02}))(labels[index])
    }
    const storyline = root.storyline as Record<string, unknown[]>
    if (['progress', 'crossings', 'newArcs'].some(key => storyline[key].length !== (candidate.storyline?.[key as keyof StorylineAnalysisCandidates]?.length ?? 0))) throw new SfProjectCopyError("/source_0ddedc57fa3953594be91e84", '故事线候选没有全部通过闭集与正文逐字证据校验；不会静默丢弃条目。')
  }
  return candidate

}

export async function runChapterOrganization(input: {
  projectId: number
  strictModelOutput?: boolean
  chapterId: number
  chapterTitle: string
  worldGroupId: number | null
  chapterContent: string
  stateContext: string
  characters: Character[]
  knownItemNames: string[]
  existingRelations: CharacterRelation[]
  foreshadows: Foreshadow[]
  storyArcs?: StoryArc[]
  contextSnapshot?: string
  budget: AgentTeamBudgetTracker
  call: (messages: ChatMessage[]) => Promise<string>
  instructions?: ChapterOrganizationInstructionLanguageV1
}): Promise<ChapterOrganizationCandidate> {
 const organizationLocale = readChapterOrganizationInstructionLocaleV1(input.instructions)

  const chapterText = normalizeChapterText(input.chapterContent)
  const sourceTextHash = await hashChapterText(input.chapterContent)
  const messages = buildChapterOrganizationPrompt({ ...input, chapterText })
  const reservation = input.budget.reserveCall({
    label: formatProjectCopyText(organizationLocale,"/source_e9477608b29892a38122bac6",'整理本章'),
    messages,
    maxOutputTokens: 8_000,
  })
  let raw: string
  try {
    raw = await input.call(messages)
    input.budget.settleCall(reservation, raw)
  } catch (error) {
    input.budget.settleFailedCall(reservation)
    throw error
  }
  const candidate = parseChapterOrganizationOutput({
    ...input,
    raw,
    chapterText,
    sourceTextHash,
    budget: input.budget.snapshot(),
  })
  if (!candidate) throw new SfProjectCopyError("/source_c53c24a7895a41b936967c79", '整理本章返回的 JSON 无法解析；没有写入任何项目数据。')
  return candidate
}

function isChapterOrganizationCandidate(value: unknown): value is ChapterOrganizationCandidate {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const candidate = value as Partial<ChapterOrganizationCandidate>
  return candidate.version === CHAPTER_ORGANIZATION_VERSION
    && candidate.type === CHAPTER_ORGANIZATION_PAYLOAD_TYPE
    && typeof candidate.projectId === 'number'
    && typeof candidate.chapterId === 'number'
    && typeof candidate.sourceTextHash === 'string'
}

export async function persistChapterOrganizationCandidate(
  candidate: ChapterOrganizationCandidate,
  options: { durable?: ChapterOrganizationDurableEvidence; scope?: WorkspaceScope } = {},
): Promise<ChapterOrganizationRun> {
  const storedCandidate = options.durable
    ? { ...candidate, durable: options.durable }
    : candidate
  const scope = await resolveScopeLike(options.scope ?? candidate.projectId)
  const chapter = await db.chapters.get(candidate.chapterId)
  if (!await assertRecordInScope(scope, 'chapters', chapter, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_11ce8cbc2ddf2e192387769c", '整理本章候选的章节不存在或不属于当前作品。')
  }
  const now = Date.now()
  const conversation = stampNewRecord(scope, 'agentConversations', {
    projectId: candidate.projectId,
    worldGroupId: candidate.worldGroupId,
    purpose: 'chapter.organization',
    title: getProjectCopy().text('/source_291dcc49bab534d19fb03d0a', { p0: `${(candidate.chapterTitle)}` }),
    status: 'archived',
    createdAt: now,
    updatedAt: now,
  }, { owner: 'work' }) as AgentConversation
  return db.transaction('rw', db.agentConversations, db.agentEvents, async () => {
    const conversationId = await db.agentConversations.add(conversation) as number
    const event = stampNewRecord(scope, 'agentEvents', {
      projectId: candidate.projectId,
      conversationId,
      durableRunId: options.durable?.runId ?? null,
      sequence: 1,
      kind: 'candidate',
      content: summarizeChapterOrganizationCandidate(storedCandidate),
      payload: JSON.stringify(storedCandidate),
      createdAt: now,
    }, { owner: 'work' }) as AgentEvent
    const eventId = await db.agentEvents.add(event) as number
    return {
      conversation: { ...conversation, id: conversationId },
      event: { ...event, id: eventId },
      candidate: storedCandidate,
    }
  })
}

export async function readLatestChapterOrganizationRun(input: {
  projectId: number
  chapterId: number
  runId?: number
  scope?: WorkspaceScope
  durableStepId?: string
}): Promise<ChapterOrganizationRun | null> {
  const scope = await resolveReadScopeLike(input.scope ?? input.projectId)
  const chapter = await db.chapters.get(input.chapterId)
  if (!await assertRecordInScope(scope, 'chapters', chapter, { owner: 'work' })) return null
  const events = await readOwnedRows<AgentEvent>(scope, 'agentEvents', { owner: 'work' })
  const matches = events
    .filter(event => event.kind === 'candidate' && (input.runId === undefined || event.durableRunId === input.runId))
    .map(event => ({ event, candidate: parseAgentEventPayload<unknown>(event, null) }))
    .filter((row): row is { event: AgentEvent; candidate: ChapterOrganizationCandidate } => (
      isChapterOrganizationCandidate(row.candidate)
      && row.candidate.projectId === input.projectId
      && row.candidate.chapterId === input.chapterId
      && (input.durableStepId === undefined || row.candidate.durable?.stepId === input.durableStepId)
    ))
    .sort((left, right) => right.event.createdAt - left.event.createdAt)
  const latest = matches[0]
  if (!latest) return null
  const conversation = await db.agentConversations.get(latest.event.conversationId)
  return conversation && await assertRecordInScope(scope, 'agentConversations', conversation, { owner: 'work' })
    ? { conversation, event: latest.event, candidate: latest.candidate }
    : null
}

export async function readChapterOrganizationNodeDecisionV1(scope: WorkspaceScope,
  matches: (decision: ChapterOrganizationNodeDecisionV1) => boolean): Promise<ChapterOrganizationRun | undefined> {
  const events = await readOwnedRows<AgentEvent>(scope, 'agentEvents', { owner: 'work' })
  for (const event of events) {
    if (event.kind !== 'candidate') continue
    const candidate = parseAgentEventPayload<unknown>(event, null)
    if (!isChapterOrganizationCandidate(candidate) || !candidate.nodeDecision || !matches(candidate.nodeDecision)) continue
    const conversation = await db.agentConversations.get(event.conversationId)
    if (conversation?.purpose === 'chapter.organization' && await assertRecordInScope(scope, 'agentConversations', conversation, { owner: 'work' })) {
      return { event, conversation, candidate }
    }
  }
}

export async function updateChapterOrganizationRun(input: {
  run: ChapterOrganizationRun
  candidate: ChapterOrganizationCandidate
  confirmation?: unknown
  scope?: WorkspaceScope
  transaction?: Transaction
}): Promise<ChapterOrganizationRun> {
  if (
    input.run.event.id == null
    || input.run.conversation.id == null
    || input.candidate.projectId !== input.run.event.projectId
    || input.candidate.chapterId !== input.run.candidate.chapterId
  ) {
    throw new SfProjectCopyError("/source_2f2e35d15c3b064623ba76f6", '整理本章运行记录不存在或范围不匹配。')
  }
  const scope = input.transaction ? await resolveScope({ scope: input.scope }, input.transaction)
    : await resolveScopeLike(input.scope ?? input.candidate.projectId)
  const now = Date.now()
  const persist = async (transaction: Transaction) => {
    const events = transaction.table<AgentEvent, number>(db.agentEvents.name)
    const conversations = transaction.table<AgentConversation, number>(db.agentConversations.name)
    const [chapter, event, conversation] = await Dexie.Promise.all([
      transaction.table<Chapter, number>(db.chapters.name).get(input.candidate.chapterId),
      events.get(input.run.event.id!), conversations.get(input.run.conversation.id!),
    ] as const)
    if (!await assertWorkContentRevisionRowInTransactionV1(transaction, scope, 'chapters', chapter, { owner: 'work' })
      || !await assertLifecycleRecordInTransactionV1(transaction, scope, 'agentEvents', event, { owner: 'work' })
      || !await assertLifecycleRecordInTransactionV1(transaction, scope, 'agentConversations', conversation, { owner: 'work' })
      || !event || event.conversationId !== conversation?.id) {
      throw new SfProjectCopyError("/source_454aba2054b886e557e5071d", '整理本章运行记录不存在或不属于当前作品。')
    }
    if (event.payload !== input.run.event.payload) throw new SfProjectCopyError('/source_93fd830a006eec07c55ec067', '整理本章的候选或作者决定已变化。')
    const updated = await events.update(input.run.event.id!, {
      content: summarizeChapterOrganizationCandidate(input.candidate),
      payload: JSON.stringify(input.candidate),
    })
    if (updated !== 1) throw new SfProjectCopyError('/source_25b44cb527e8d6c45fa61537', '整理本章候选未能保存。')
    if (input.confirmation != null) {
      const rows = await events
        .where('conversationId')
        .equals(input.run.conversation.id!)
        .toArray()
      const confirmationEvent = stampNewRecord(scope, 'agentEvents', {
        projectId: input.candidate.projectId,
        conversationId: input.run.conversation.id!,
        sequence: rows.reduce((max, event) => Math.max(max, event.sequence), 0) + 1,
        kind: 'confirmation',
        content: getProjectCopy().text('/source_1eae302809e29761fbfc0ac1'),
        payload: JSON.stringify(input.confirmation),
        createdAt: now,
      }, { owner: 'work' }) as AgentEvent
      await events.add(confirmationEvent)
    }
    if (await conversations.update(input.run.conversation.id!, { updatedAt: now }) !== 1) throw new SfProjectCopyError('/source_38abe7515ee710314b3bd753', '整理本章归档未能保存。')
    return {
      conversation: { ...input.run.conversation, updatedAt: now },
      event: {
        ...input.run.event,
        content: summarizeChapterOrganizationCandidate(input.candidate),
        payload: JSON.stringify(input.candidate),
      },
      candidate: input.candidate,
    }
  }
  return input.transaction ? persist(input.transaction)
    : db.transaction('rw', scopeTransactionTables(db.agentConversations, db.agentEvents, db.chapters), persist)
}

export async function isChapterOrganizationCurrent(
  candidate: ChapterOrganizationCandidate,
  scopeInput?: WorkspaceScope,
): Promise<boolean> {
  const scope = await resolveReadScopeLike(scopeInput ?? candidate.projectId)
  const chapter = await db.chapters.get(candidate.chapterId)
  return Boolean(
    chapter
    && await assertRecordInScope(scope, 'chapters', chapter, { owner: 'work' })
    && await hashChapterText(chapter.content ?? '') === candidate.sourceTextHash
  )
}

export function selectAllChapterOrganizationCandidates(
  candidate: ChapterOrganizationCandidate,
): ChapterOrganizationSelection {
  const indexes = (length: number) => Array.from({ length }, (_, index) => index)
  return {
    stateDiffs: indexes(candidate.stateDiffs.length),
    facts: indexes(candidate.facts.length),
    inventoryEvents: indexes(candidate.inventoryEvents.length),
    storyEvents: indexes(candidate.storyEvents.length),
    relations: indexes(candidate.relations.length),
    foreshadowUpdates: indexes(candidate.foreshadowUpdates.length),
    storylineProgress: indexes(candidate.storyline?.progress.length ?? 0),
    storylineCrossings: indexes(candidate.storyline?.crossings.length ?? 0),
    newStoryArcs: indexes(candidate.storyline?.newArcs.length ?? 0),
  }
}

export function summarizeChapterOrganizationCandidate(candidate: ChapterOrganizationCandidate): string {
  return [
    getProjectCopy().text('/source_65424fa3a7734e99be3cf822', { p0: `${(candidate.stateDiffs.length)}` }),
    getProjectCopy().text('/source_c6b797a28f821c0d6a7dbd19', { p0: `${(candidate.facts.length)}` }),
    getProjectCopy().text('/source_ead19a4ab995bd61f8add9e0', { p0: `${(candidate.inventoryEvents.length)}` }),
    getProjectCopy().text('/source_77149babd6a69e78ae8bfd8b', { p0: `${(candidate.storyEvents.length)}` }),
    getProjectCopy().text('/source_017961792e5ee9214045a792', { p0: `${(candidate.relations.length)}` }),
    getProjectCopy().text('/source_5222a429a85692e991c0fe77', { p0: `${(candidate.foreshadowUpdates.length)}` }),
    getProjectCopy().text('/source_9a8e429075faa58b6e6f4715', { p0: `${((candidate.storyline?.progress.length ?? 0) + (candidate.storyline?.crossings.length ?? 0) + (candidate.storyline?.newArcs.length ?? 0))}` }),
  ].join(' · ')
}

function selectedAt<T>(items: readonly T[], indexes: readonly number[]): T[] {
  return [...new Set(indexes)].flatMap(index => (
    Number.isInteger(index) && items[index] != null ? [items[index]] : []
  ))
}

function nextEchoChapterIds(current: Foreshadow, chapterId: number): string {
  let ids: number[] = []
  try {
    const parsed = JSON.parse(current.echoChapterIds || '[]')
    if (Array.isArray(parsed)) {
      ids = parsed.filter((value): value is number => typeof value === 'number')
    }
  } catch {
    ids = []
  }
  return JSON.stringify([...new Set([...ids, chapterId])])
}

/**
 * 作者确认后的正式写回。每个领域独立落库和记账；失败不会被伪装为整批成功。
 * 调用前必须通过正文 hash 守卫。
 */
interface ChapterOrganizationAdoptionInput {
  run: ChapterOrganizationRun
  selection: ChapterOrganizationSelection
  authority?: { operationId: string; assertMayWrite: () => Promise<void>; scope?: WorkspaceScope; checkpointNodeDecision?: true
    transactionalDecision?: { attemptOperationId: string; assertMayCommit: (transaction: Transaction, domain?: ChapterOrganizationDomain) => Promise<void> } }
}

export const CHAPTER_ORGANIZATION_DOMAIN_TARGETS_V1: Record<ChapterOrganizationDomain, readonly string[]> = {
  state: ['stateCards'], facts: ['temporalFacts'], inventory: ['itemLedger'], timeline: ['storyTimelineEvents'],
  relations: ['characterRelations', 'characters'], foreshadows: ['foreshadows'],
  storyline: ['storylineProgress', 'storylineCrossings', 'storyArcs'],
}

export async function adoptChapterOrganizationSelection(input: ChapterOrganizationAdoptionInput): Promise<ChapterOrganizationAdoptionResult> {
  const { candidate, event } = input.run
  const locks = globalThis.navigator?.locks
  const execute = () => applyChapterOrganizationSelection(input)
  if (!locks?.request || event.id == null) return execute()
  return await locks.request(`storyforge:chapter-organization:${db.name}:${candidate.projectId}:${event.id}`, { ifAvailable: true }, lock => {
    if (!lock) throw new SfProjectCopyError('/source_d741e53baa56ba64d0abc384', '这个整理候选正在另一个窗口采纳。')
    return execute()
  })
}

async function applyChapterOrganizationSelection(input: ChapterOrganizationAdoptionInput): Promise<ChapterOrganizationAdoptionResult> {
  const { authority } = input
  const { nodeDecision, authorDecision } = input.run.candidate
  const direct = authority?.transactionalDecision
  if (nodeDecision && (!authority?.checkpointNodeDecision || nodeDecision.inFlight)) throw new SfProjectCopyError('/source_95d0b191cc129761c57d9702', '原节点整理必须从已核验的领域断点继续。')
  if (authorDecision && (!direct || authorDecision.operationId !== authority?.operationId
    || JSON.stringify(authorDecision.selection) !== JSON.stringify(input.selection))) throw new SfProjectCopyError('/source_95b655ed8a48d2db643809c2', '请从原作者采纳决定续接这批整理候选。')
  const observed = input.run.event.id == null ? undefined : await db.agentEvents.get(input.run.event.id)
  if (!observed || observed.payload !== input.run.event.payload) throw new SfProjectCopyError('/source_93fd830a006eec07c55ec067', '整理本章的候选或作者决定已变化。')
  if (!await isChapterOrganizationCurrent(input.run.candidate, authority?.scope)) {
    throw new SfProjectCopyError("/source_1c626f360e4f6a84003e1f12", '章节正文已变化，这批整理候选已过期；请重新运行“整理本章”。')
  }
  const candidate: ChapterOrganizationCandidate = {
    ...input.run.candidate,
    domainStatus: { ...input.run.candidate.domainStatus },
    domainErrors: { ...input.run.candidate.domainErrors },
  }
  const workspaceScope = await resolveScopeLike(authority?.scope ?? candidate.projectId)
  const sourceChapter = await db.chapters.get(candidate.chapterId)
  if (
    !await assertRecordInScope(workspaceScope, 'chapters', sourceChapter, { owner: 'work' })
    || await hashChapterText(sourceChapter?.content ?? '') !== candidate.sourceTextHash
  ) {
    throw new SfProjectCopyError("/source_1c626f360e4f6a84003e1f12", '章节正文已变化，这批整理候选已过期；请重新运行“整理本章”。')
  }
  const written: Record<ChapterOrganizationDomain, number> = {
    state: 0,
    facts: 0,
    inventory: 0,
    timeline: 0,
    relations: 0,
    foreshadows: 0,
    storyline: 0,
    ...nodeDecision?.written,
    ...authorDecision?.written,
  }
  let currentRun = input.run
  const checkpoint = async (inFlight: ChapterOrganizationDomain | null) => {
    if (!nodeDecision) return
    candidate.nodeDecision = { ...nodeDecision, inFlight, written: { ...written } }
    currentRun = await updateChapterOrganizationRun({ run: currentRun, candidate, scope: workspaceScope })
  }
  const transact = <T>(action: (transaction: Transaction) => Promise<T>, domain?: ChapterOrganizationDomain) => {
    const tables = domain ? CHAPTER_ORGANIZATION_DOMAIN_TARGETS_V1[domain]
      .flatMap(target => adoptionTransactionTablesV1(target, undefined, { callerOwned: true })) : []
    return db.transaction('rw', scopeTransactionTables(db.agentEvents, db.agentConversations, db.agentRuns,
      db.chapters, db.characters, ...tables), async transaction => {
      const [saved, chapter] = await Dexie.Promise.all([
        transaction.table<AgentEvent, number>(db.agentEvents.name).get(currentRun.event.id!),
        transaction.table<Chapter, number>(db.chapters.name).get(candidate.chapterId),
      ] as const)
      await direct!.assertMayCommit(transaction, domain)
      if (!saved || saved.payload !== currentRun.event.payload || saved.conversationId !== currentRun.conversation.id
        || !await assertWorkContentRevisionRowInTransactionV1(transaction, workspaceScope, 'chapters', chapter, { owner: 'work' })
        || hashTextInTransactionV1(normalizeChapterText(chapter?.content ?? '')) !== candidate.sourceTextHash) throw new SfProjectCopyError('/source_5d4ec850357a6d7820059495', '整理本章候选或来源正文已变化。')
      const result = await Dexie.Promise.resolve().then(() => action(transaction))
      await direct!.assertMayCommit(transaction)
      return result
    })
  }
  const saveDecision = (transaction: Transaction, applied: boolean, confirmation?: unknown) => {
    candidate.authorSelection = input.selection
    candidate.authorDecision = { operationId: authority!.operationId, attemptOperationId: direct!.attemptOperationId,
      selection: input.selection, written: { ...written }, applied }
    return updateChapterOrganizationRun({ run: currentRun, candidate, confirmation, scope: workspaceScope, transaction })
  }
  if (direct) {
    currentRun = await transact(transaction => saveDecision(transaction, authorDecision?.applied ?? false))
    if (authorDecision?.applied) return { run: currentRun, written }
  }

  const applyDomain = async (
    domain: ChapterOrganizationDomain,
    count: number,
    action: (transaction?: Transaction) => Promise<number>,
    refresh?: () => Promise<void>,
  ) => {
    // A retry after a recorded partial adoption only retries failed/pending
    // domains. Collection replacement and state updates are otherwise liable
    // to re-apply a transition that has already advanced.
    if (candidate.domainStatus[domain] === 'adopted') return
    if (count === 0) {
      candidate.domainStatus[domain] = 'skipped'
      delete candidate.domainErrors[domain]
      return
    }
    if (direct) {
      const previousCount = written[domain]
      try {
        await authority!.assertMayWrite()
        currentRun = await transact(async transaction => {
          written[domain] = await action(transaction)
          candidate.domainStatus[domain] = 'adopted'
          delete candidate.domainErrors[domain]
          return saveDecision(transaction, false)
        }, domain)
      } catch (error) {
        written[domain] = previousCount
        candidate.domainStatus[domain] = 'failed'
        candidate.domainErrors[domain] = error instanceof Error ? error.message : getProjectCopy().text('/source_30e6cc4eec8a9080d49ab65c')
        await authority!.assertMayWrite()
        currentRun = await transact(transaction => saveDecision(transaction, false))
      } finally {
        await refresh?.().catch(error => console.warn('[ChapterOrganization] 采纳后的视图刷新失败:', error))
      }
      return
    }
    if (nodeDecision) {
      await authority?.assertMayWrite()
      await checkpoint(domain)
    }
    try {
      if (!nodeDecision) await authority?.assertMayWrite()
      written[domain] = await action()
      await refresh?.()
      candidate.domainStatus[domain] = 'adopted'
      delete candidate.domainErrors[domain]
    } catch (error) {
      candidate.domainStatus[domain] = 'failed'
      candidate.domainErrors[domain] = error instanceof Error ? error.message : getProjectCopy().text('/source_30e6cc4eec8a9080d49ab65c')
      if (nodeDecision) {
        await checkpoint(domain)
        throw error
      }
    }
    if (nodeDecision) await checkpoint(null)
  }

  const states = selectedAt(candidate.stateDiffs, input.selection.stateDiffs)
  await applyDomain('state', states.length, async transaction => {
    if (!transaction) await useStateCardStore.getState().loadAll(workspaceScope)
    await useStateCardStore.getState().applyDiffs(workspaceScope, states, candidate.chapterId, transaction)
    return states.length
  }, direct ? () => useStateCardStore.getState().loadAll(workspaceScope) : undefined)

  const facts = selectedAt(candidate.facts, input.selection.facts)
  await applyDomain('facts', facts.length, async transaction => {
    const args = {
      projectId: candidate.projectId,
      scope: workspaceScope,
      sourceChapterId: candidate.chapterId,
      worldGroupId: candidate.worldGroupId,
      candidates: facts,
    }
    return transaction ? (await adoptFactCandidates(args, { transaction, async record() {} })).written
      : useFactLedgerStore.getState().adopt(args)
  }, direct ? () => useFactLedgerStore.getState().load(workspaceScope.projectId) : undefined)

  const inventory = selectedAt(candidate.inventoryEvents, input.selection.inventoryEvents)
  await applyDomain('inventory', inventory.length, async transaction => {
    const result = await replaceAdoptedCollection({
      projectId: candidate.projectId,
      workspaceScope,
      target: 'itemLedger',
      scope: { chapterId: candidate.chapterId },
      data: inventory.map(event => ({
        itemName: event.itemName,
        heldByName: event.heldByName,
        action: event.action,
        quantity: event.quantity,
        chapterId: candidate.chapterId,
        chapterTitle: candidate.chapterTitle,
        note: event.note,
      })),
    }, transaction)
    return result.written.length
  }, () => useItemLedgerStore.getState().loadAll(workspaceScope))

  const storyEvents = selectedAt(candidate.storyEvents, input.selection.storyEvents)
  await applyDomain('timeline', storyEvents.length, async transaction => {
    const result = await replaceAdoptedCollection({
      projectId: candidate.projectId,
      workspaceScope,
      target: 'storyTimelineEvents',
      scope: { chapterId: candidate.chapterId },
      data: storyEvents.map((event, order) => ({
        title: event.title,
        storyTime: event.storyTime,
        importance: event.importance,
        description: event.description,
        chapterId: candidate.chapterId,
        chapterTitle: candidate.chapterTitle,
        order,
      })),
    }, transaction)
    return result.written.length
  }, () => useStoryTimelineStore.getState().loadAll(workspaceScope))

  const relations = selectedAt(candidate.relations, input.selection.relations)
  await applyDomain('relations', relations.length, async transaction => {
    const result = await adopt({
      projectId: candidate.projectId,
      scope: workspaceScope,
      target: 'characterRelations',
      mode: 'add-many',
      data: relations.map(relation => ({
        fromCharacterId: relation.fromCharacterId,
        toCharacterId: relation.toCharacterId,
        relationType: relation.type,
        label: relation.label,
        description: relation.description,
        isBidirectional: relation.bidirectional,
      })),
    }, transaction && { transaction, bindCharacterRelationshipsTransaction: true })
    const [characters, currentRelations] = await Promise.all([
      transaction ? readWorkContentRevisionRowsInTransactionV1<Character>(transaction, workspaceScope, 'characters', { owner: 'world' })
        : readOwnedRows<Character>(workspaceScope, 'characters', { owner: 'world' }),
      transaction ? readWorkContentRevisionRowsInTransactionV1<CharacterRelation>(transaction, workspaceScope, 'characterRelations', { owner: 'world' })
        : readOwnedRows<CharacterRelation>(workspaceScope, 'characterRelations', { owner: 'world' }),
    ])
    for (const selected of relations) {
      const relation = currentRelations.find(current => (
        current.relationType === selected.type
        && (
          (
            current.fromCharacterId === selected.fromCharacterId
            && current.toCharacterId === selected.toCharacterId
          )
          || (
            current.fromCharacterId === selected.toCharacterId
            && current.toCharacterId === selected.fromCharacterId
          )
        )
      ))
      if (relation) {
        await syncRelationToCharacterFields({
          projectId: candidate.projectId,
          scope: workspaceScope,
          relation,
          characters,
        }, transaction)
      }
    }
    return result.written.length
  }, async () => {
    await useCharacterRelationStore.getState().loadAll(workspaceScope)
    await useCharacterStore.getState().loadAll(workspaceScope)
  })

  const foreshadowUpdates = selectedAt(candidate.foreshadowUpdates, input.selection.foreshadowUpdates)
  await applyDomain('foreshadows', foreshadowUpdates.length, async transaction => {
    const foreshadows = transaction?.table<Foreshadow, number>(db.foreshadows.name) ?? db.foreshadows
    const currentRows = await foreshadows.bulkGet(
      foreshadowUpdates.map(update => update.foreshadowId),
    )
    for (const [index, update] of foreshadowUpdates.entries()) {
      const current = currentRows[index]
      if (
        !current
        || !(transaction ? await assertWorkContentRevisionRowInTransactionV1(transaction, workspaceScope, 'foreshadows', current, { owner: 'work' })
          : await assertRecordInScope(workspaceScope, 'foreshadows', current, { owner: 'work' }))
        || current.status !== update.fromStatus
        || !FORESHADOW_TRANSITIONS[current.status].includes(update.toStatus)
      ) {
        throw ((sfErrorP0) => new SfProjectCopyError("/source_221a1ae4dc1ba1ed1fe7cdf6", `伏笔“${sfErrorP0}”状态已变化，未覆盖当前数据。`, {p0: sfErrorP0}))(`${(update.name)}`)
      }
    }
    let count = 0
    for (const [index, update] of foreshadowUpdates.entries()) {
      const current = currentRows[index]!
      const patch: Record<string, unknown> = {
        status: update.toStatus,
        notes: update.note
          ? [current.notes, `【${candidate.chapterTitle}】${update.note}`].filter(Boolean).join('\n')
          : current.notes,
      }
      if (update.toStatus === 'planted' && current.plantChapterId == null) {
        patch.plantChapterId = candidate.chapterId
      }
      if (update.toStatus === 'echoed') {
        patch.echoChapterIds = nextEchoChapterIds(current, candidate.chapterId)
      }
      if (update.toStatus === 'resolved') {
        patch.resolveChapterId = candidate.chapterId
      }
      const result = await adopt({
        projectId: candidate.projectId,
        scope: workspaceScope,
        target: 'foreshadows',
        recordId: update.foreshadowId,
        mode: 'merge-diffs',
        data: patch,
      }, transaction && { transaction, bindChapterOrganizationTransaction: true })
      count += result.written.length
    }
    return count
  }, () => useForeshadowStore.getState().loadAll(workspaceScope))

  const storyline = candidate.storyline ?? { progress: [], crossings: [], newArcs: [] }
  const storylineProgress = selectedAt(storyline.progress, input.selection.storylineProgress ?? [])
  const storylineCrossings = selectedAt(storyline.crossings, input.selection.storylineCrossings ?? [])
  const newStoryArcs = selectedAt(storyline.newArcs, input.selection.newStoryArcs ?? [])
  const storylineCount = storylineProgress.length + storylineCrossings.length + newStoryArcs.length
  await applyDomain('storyline', storylineCount, async transaction => {
    const chapters = transaction?.table<Chapter, number>(db.chapters.name) ?? db.chapters
    const chapter = await chapters.get(candidate.chapterId)
    if (!chapter || !(transaction ? await assertWorkContentRevisionRowInTransactionV1(transaction, workspaceScope, 'chapters', chapter, { owner: 'work' })
      : await assertRecordInScope(workspaceScope, 'chapters', chapter, { owner: 'work' }))) {
      throw new SfProjectCopyError("/source_89d1d169a24e6c151c00e415", '故事线采纳找不到当前作品的来源章节。')
    }
    const plainText = htmlToPlainText(chapter.content || '')
    const result = await adoptStorylineAnalysisCandidates({
      projectId: candidate.projectId,
      chapterId: candidate.chapterId,
      scope: workspaceScope,
      snapshot: {
        serialized: '',
        chapterContentHash: transaction ? hashCanonicalValueInTransactionV1(plainText) : await hashCanonicalValue(plainText),
        arcs: [],
      },
      candidate: {
        progress: storylineProgress,
        crossings: storylineCrossings,
        newArcs: newStoryArcs,
      },
    }, transaction)
    return result.written.length
  })

  const confirmation = { selection: input.selection, written, domainStatus: candidate.domainStatus,
    ...(input.authority ? { operationId: input.authority.operationId } : {}) }
  const run = direct
    ? await transact(transaction => saveDecision(transaction, !Object.values(candidate.domainStatus).includes('failed'), confirmation))
    : await updateChapterOrganizationRun({ run: currentRun, candidate, scope: workspaceScope, confirmation })
  return { run, written }
}
