import { RegisteredContextError } from '../../i18n/registered-context-error'
import { localizeStateFieldsError } from '../../i18n/state-card'
import { getLang } from '../../i18n'
import { prepareRegisteredContextLocale, registeredContextTranslator } from '../../i18n/registered-context'
import { canonRowResourceKeysV1 } from '../context-gateway/canon-provider'
import { workAuthoringIntentResourceKeyV1 } from '../context-gateway/work-intent-provider'
import { db } from '../db/schema'
import { assembleContextGatewayPacketV1, projectContextGatewayInputStateV1 } from '../agent/context-gateway-input'
import { resolveAgentContextPolicy, type AgentContextProfile } from '../agent/context-policy'
import { resolveAgentSkillV1 } from '../agent/skill-registry'
import { executeContextGatewayV1, type ContextGatewayExecutionV1 } from '../context-gateway/execution'
import { resolveCanonicalChapterSequence } from '../ai/chapter-memory/canonical-chapter-sequence'
import { resolveCanonicalOutlineAncestry, walkOutlineChaptersInCanonicalOrder } from '../outline/canonical-outline-walk'
import type { AssembleContextResult } from '../registry/types'
import type { AIConfig, Chapter, OutlineNode, WorkspaceScope } from '../types'
import { parseStages } from '../types/story-arc'
import { readStateCardFields } from '../types/state-card'
import { readOwnedRows, resolveScope } from '../workspace/scope'

type StableRow = {
  id?: number
  ragDocumentId?: string
  worldGroupId?: number | null
  status?: string
  updatedAt?: number
  [key: string]: unknown
}

export type ProseGatewayOperationV1 = 'generate' | 'continue' | 'review' | 'revise'

export interface ProseGatewayAssemblyV1 extends AssembleContextResult {
  contextGatewayExecution: ContextGatewayExecutionV1
}

function unique(values: readonly string[]): string[] {
  return [...new Set(values.filter(Boolean))]
}

function inWorld(row: StableRow, worldGroupId: number | null): boolean {
  return (row.worldGroupId ?? null) === worldGroupId
}

export function proseGatewayExecutionFromAssemblyV1(
  assembled: AssembleContextResult,
): ContextGatewayExecutionV1 | null {
  const execution = (assembled as Partial<ProseGatewayAssemblyV1>).contextGatewayExecution
  return execution?.version === 'context-gateway-execution-v1' ? execution : null
}

/**
 * PROSE-1 shared context authority. Generation, continuation, semantic review,
 * and report-driven revision all call this function; callers may add explicit
 * author text/style instructions, but may not assemble a second Canon packet.
 */
export async function prepareProseGatewayAssemblyV1(input: {
  locale?: import('../../i18n/catalog').LangCode
  projectId: number
  scope?: WorkspaceScope
  worldGroupId: number | null
  chapterId?: number | null
  outlineNodeId: number
  operation: ProseGatewayOperationV1
  /** Reading advice has its own registered prompt contract; fact auditing retains prose.review. */
  qualityReview?: boolean
  qualityRevision?: boolean
  qualityRecheck?: boolean
  authorRequest: string
  perspectiveCharacterId?: number | null
  citedReferenceIds?: readonly number[]
  config: AIConfig
  /** Exact new chapter starts only; old plans/readers keep their frozen policy. */
  taskRequestV2?: true
  contextProfile?: AgentContextProfile
  /** The step editor requires a confirmed detail. The master Agent may opt in
   * to an outline-only, candidate-only draft; that draft still cannot bypass
   * the normal adoption and stale gates. */
  allowOutlineOnlyAgentDraft?: boolean
  signal?: AbortSignal
}): Promise<ProseGatewayAssemblyV1> {
  const locale = input.locale ?? getLang()
  if (locale !== 'zh-CN') await prepareRegisteredContextLocale(locale)
  const t = registeredContextTranslator(locale)
  const scope = await resolveScope({ projectId: input.projectId, scope: input.scope })
  const taskRequestV2 = input.taskRequestV2 === true
  if (taskRequestV2 && !['generate', 'continue'].includes(input.operation)) throw new RegisteredContextError(t, 'errorGatewayProseNewPolicy')
  const skill = resolveAgentSkillV1('prose', taskRequestV2 ? input.operation === 'continue' ? 'prose.continue.v2' : 'prose.generate.v2'
    : input.operation === 'revise' && input.qualityRevision ? 'prose.quality-revise'
    : input.operation === 'review' && input.qualityRecheck ? 'prose.quality-recheck'
      : input.operation === 'review' && input.qualityReview ? 'prose.quality-review' : `prose.${input.operation}`)
  if (skill.contextGateway?.rollout !== 'required') {
    throw new RegisteredContextError(t, 'errorGatewayProseRequired', { operation: input.operation })
  }
  const policy = resolveAgentContextPolicy(skill.contextTaskKind, input.contextProfile ?? 'full')
  const budget = Math.min(policy.maxInputTokens, skill.contextGateway.maxRetrievedTokens)
  const [outlines, details, chapters, arcs, progress, facts, knowledge, characters, modules, nodes, beats, choices, references, work, rulesRows, storyCoreRows, states, items, timeline, cultivation, styleProfiles, worldviews] = await Promise.all([
    readOwnedRows<OutlineNode & StableRow>(scope, 'outlineNodes', { owner: 'work' }),
    readOwnedRows<StableRow>(scope, 'detailedOutlines', { owner: 'work' }),
    readOwnedRows<Chapter & StableRow>(scope, 'chapters', { owner: 'work' }),
    readOwnedRows<StableRow>(scope, 'storyArcs', { owner: 'work' }),
    readOwnedRows<StableRow>(scope, 'storylineProgress', { owner: 'work' }),
    readOwnedRows<StableRow>(scope, 'temporalFacts', { owner: 'work' }),
    readOwnedRows<StableRow>(scope, 'knowledgeLedger', { owner: 'work' }),
    readOwnedRows<StableRow>(scope, 'characters', { owner: 'world' }),
    readOwnedRows<StableRow>(scope, 'narrativeModules', { owner: 'work' }),
    readOwnedRows<StableRow>(scope, 'narrativeNodes', { owner: 'work' }),
    readOwnedRows<StableRow>(scope, 'narrativeBeats', { owner: 'work' }),
    readOwnedRows<StableRow>(scope, 'narrativeChoices', { owner: 'work' }),
    readOwnedRows<StableRow>(scope, 'references', { owner: 'work' }),
    db.works.get(scope.workId),
    readOwnedRows<StableRow>(scope, 'creativeRules', { owner: 'work' }),
    readOwnedRows<StableRow>(scope, 'storyCores', { owner: 'work' }),
    readOwnedRows<StableRow>(scope, 'stateCards', { owner: 'work' }),
    readOwnedRows<StableRow>(scope, 'itemLedger', { owner: 'work' }),
    readOwnedRows<StableRow>(scope, 'storyTimelineEvents', { owner: 'work' }),
    readOwnedRows<StableRow>(scope, 'cultivationProgress', { owner: 'work' }),
    readOwnedRows<StableRow>(scope, 'userStyleProfiles', { owner: 'work' }),
    taskRequestV2 ? readOwnedRows<StableRow>(scope, 'worldviews', { owner: 'world' }) : Promise.resolve([] as StableRow[]),
  ])
  // A malformed state cannot silently enter a formal prose/review packet.
  try { states.forEach(state => readStateCardFields({ entityName: state.entityName, fields: state.fields })) }
  catch (cause) { throw localizeStateFieldsError(locale, cause) }
  if (!work || work.projectId !== scope.projectId || work.worldId !== scope.worldId) throw new RegisteredContextError(t, 'errorGatewayProseWork')
  const authorIntentKey = workAuthoringIntentResourceKeyV1(work, t)
  const enabledStyles = styleProfiles.filter(row => row.enabled === true && typeof row.profile === 'string' && row.profile.trim())
  const styleKeys = await Promise.all(enabledStyles.map(row => canonRowResourceKeysV1('userStyleProfiles', { ...row, projectId: scope.projectId }, locale)))
  const styleOriginals = unique(styleKeys.flatMap(keys => ['profile', 'revisionPairs', 'calibrationFeedback'].map(field => keys.fields[field] ?? '')))
  const targetChapter = input.chapterId == null
    ? undefined
    : chapters.find(row => row.id === input.chapterId)
  const targetOutline = outlines.find(row => row.id === input.outlineNodeId)
  if (input.chapterId != null
    && (!targetChapter?.ragDocumentId || targetChapter.outlineNodeId !== input.outlineNodeId)) {
    throw new RegisteredContextError(t, 'errorGatewayProseChapter')
  }
  if (!targetOutline?.ragDocumentId || !inWorld(targetOutline, input.worldGroupId)) {
    throw new RegisteredContextError(t, 'errorGatewayProseOutline')
  }
  if (!String(targetOutline.summary ?? '').trim()
    && !(input.allowOutlineOnlyAgentDraft === true && input.authorRequest.trim().length >= 2)) {
    throw new RegisteredContextError(t, 'errorGatewayProseConfirmOutline')
  }
  const perspectiveCharacterId = input.perspectiveCharacterId === undefined
    ? targetChapter?.perspectiveCharacterId ?? null
    : input.perspectiveCharacterId
  const detail = details.find(row => row.outlineNodeId === input.outlineNodeId)
  const detailResources = await canonRowResourceKeysV1('detailedOutlines', detail
    ? { ...detail, projectId: scope.projectId } : undefined, locale)
  if (!detailResources.record && input.allowOutlineOnlyAgentDraft !== true) {
    throw new RegisteredContextError(t, 'errorGatewayProseDetail')
  }

  const { sequence } = resolveCanonicalChapterSequence(outlines, chapters)
  const outlineWalk = walkOutlineChaptersInCanonicalOrder(outlines)
  const outlineSequence = outlineWalk.chapters
  const targetIndex = outlineSequence.findIndex(entry => entry.outlineNode.id === input.outlineNodeId)
  if (targetIndex < 0) throw new RegisteredContextError(t, 'errorGatewayProseSequence')
  const outlineIndex = new Map(outlineSequence.flatMap((entry, index) => (
    entry.outlineNode.id == null ? [] : [[entry.outlineNode.id, index] as const]
  )))
  const chapterOrder = new Map<number, number>()
  sequence.forEach(entry => {
    const index = entry.outlineNode?.id == null ? undefined : outlineIndex.get(entry.outlineNode.id)
    if (entry.chapter.id != null && index != null) chapterOrder.set(entry.chapter.id, index)
  })
  const previous = [...sequence].reverse().find(entry => {
    const index = entry.outlineNode?.id == null ? undefined : outlineIndex.get(entry.outlineNode.id)
    return index != null && index < targetIndex && entry.worldGroupId === input.worldGroupId
      && String(entry.chapter.content ?? '').trim()
  })

  const outlineResources = await canonRowResourceKeysV1('outlineNodes', { ...targetOutline, projectId: scope.projectId }, locale)
  const outlineOriginals = ['title', 'summary'].flatMap(field => outlineResources.fields[field] ? [outlineResources.fields[field]] : [])
  const detailOriginals = ['scenes', 'openingHook', 'endingCliffhanger', 'prohibitions', 'emotionArc']
    .flatMap(field => detailResources.fields[field] ? [detailResources.fields[field]] : [])
  const rulesResources = await canonRowResourceKeysV1('creativeRules', rulesRows[0] ? { ...rulesRows[0], projectId: scope.projectId } : undefined, locale)
  const storyCoreResources = await canonRowResourceKeysV1('storyCores', storyCoreRows[0] ? { ...storyCoreRows[0], projectId: scope.projectId } : undefined, locale)
  const rulesOriginals = Object.values(rulesResources.fields)
  const storyCoreOriginals = Object.values(storyCoreResources.fields)
  const detailRecord = detailResources.record
  const targetOutlineRecord = outlineResources.record!
  const previousContinuity = previous?.chapter.ragDocumentId
    ? [`chapter:${previous.chapter.ragDocumentId}:continuity-tail`]
    : []
  const previousOutline = previous?.outlineNode?.ragDocumentId
    ? [`outline-node:${previous.outlineNode.ragDocumentId}`]
    : []

  const worldArcs = arcs.filter(row => inWorld(row, input.worldGroupId) && row.ragDocumentId)
  const arcKeys = worldArcs.map(row => `story-arc:${row.ragDocumentId}`)
  const stageKeys = worldArcs.flatMap(row => typeof row.stages === 'string'
    ? parseStages(row.stages, t).map(stage => `story-arc:${row.ragDocumentId}:stage:${encodeURIComponent(stage.id)}`)
    : [])
  const visibleProgress = progress
    .filter(row => row.ragDocumentId && worldArcs.some(arc => arc.id === row.arcId))
    .filter(row => row.lastActiveChapterId == null || (typeof row.lastActiveChapterId === 'number' && chapterOrder.has(row.lastActiveChapterId) && chapterOrder.get(row.lastActiveChapterId)! <= targetIndex))
  const progressKeys = visibleProgress
    .map(row => `storyline-progress:${row.ragDocumentId}`)

  const visibleFacts = facts.filter(row => {
    if (!row.ragDocumentId || !inWorld(row, input.worldGroupId) || row.status !== 'confirmed') return false
    for (const field of ['validFromChapterId', 'validToChapterId', 'sourceChapterId']) {
      if (row[field] != null && (typeof row[field] !== 'number' || !chapterOrder.has(row[field] as number))) return false
    }
    const from = typeof row.validFromChapterId === 'number' ? chapterOrder.get(row.validFromChapterId) : undefined
    const to = typeof row.validToChapterId === 'number' ? chapterOrder.get(row.validToChapterId) : undefined
    const source = typeof row.sourceChapterId === 'number' ? chapterOrder.get(row.sourceChapterId) : undefined
    return (from == null || from <= targetIndex) && (to == null || targetIndex < to) && (source == null || source <= targetIndex)
  })
  const factKeys = visibleFacts.map(row => `fact:${row.ragDocumentId}`)

  const perspective = perspectiveCharacterId == null
    ? undefined
    : characters.find(row => row.id === perspectiveCharacterId)
  if (perspectiveCharacterId != null && !perspective?.ragDocumentId) {
    throw new RegisteredContextError(t, 'errorGatewayProsePerspective')
  }
  const perspectiveKeys = perspective?.ragDocumentId ? [`character:${perspective.ragDocumentId}`] : []
  const visibleKnowledge = perspectiveCharacterId == null ? [] : knowledge.filter(row => {
    if (!row.ragDocumentId || !inWorld(row, input.worldGroupId) || row.characterId !== perspectiveCharacterId || row.status !== 'confirmed') return false
    if (row.sourceChapterId != null && (typeof row.sourceChapterId !== 'number' || !chapterOrder.has(row.sourceChapterId))) return false
    const sourceIndex = typeof row.sourceChapterId === 'number' ? chapterOrder.get(row.sourceChapterId) : undefined
    return sourceIndex == null || sourceIndex <= targetIndex
  })
  const knowledgeKeys = visibleKnowledge.map(row => `fact:${row.ragDocumentId}`)
  const futureLedgerRows = [
    ...states.map(row => ({ table: 'stateCards', row, boundary: row.lastChapterId })),
    ...items.map(row => ({ table: 'itemLedger', row, boundary: row.chapterId })),
    ...timeline.map(row => ({ table: 'storyTimelineEvents', row, boundary: row.chapterId })),
    ...cultivation.map(row => ({ table: 'cultivationProgress', row, boundary: row.sourceChapterId })),
  ].filter(({ row, boundary }) => row.ragDocumentId && boundary != null
    && (typeof boundary !== 'number' || !chapterOrder.has(boundary) || chapterOrder.get(boundary)! > targetIndex))
  const futureLedgerKeys = await Promise.all(futureLedgerRows.map(async ({ table, row }) => (
    (await canonRowResourceKeysV1(table, { ...row, projectId: scope.projectId }, locale)).record ?? ''
  )))
  // Plans and their nested field/scene projections share the same canonical
  // chapter boundary as the manuscript. Database ids are not reading order.
  const visibleOutlineIds = new Set(outlineSequence.slice(0, targetIndex + 1)
    .map(entry => entry.outlineNode.id).filter((id): id is number => id != null))
  const excludedRecordResourceKeys = unique([
    ...outlines.filter(row => row.ragDocumentId && row.type === 'chapter'
      && (row.id == null || !visibleOutlineIds.has(row.id))).map(row => `outline-node:${row.ragDocumentId}`),
    ...details.filter(row => row.ragDocumentId && (typeof row.outlineNodeId !== 'number'
      || !visibleOutlineIds.has(row.outlineNodeId))).map(row => `detailed-outline:${row.ragDocumentId}`),
    ...futureLedgerKeys,
    ...facts.filter(row => row.ragDocumentId && !visibleFacts.includes(row)).map(row => `fact:${row.ragDocumentId}`),
    ...knowledge.filter(row => row.ragDocumentId && !visibleKnowledge.includes(row)).map(row => `fact:${row.ragDocumentId}`),
    ...progress.filter(row => row.ragDocumentId && !visibleProgress.includes(row)).map(row => `storyline-progress:${row.ragDocumentId}`),
    ...chapters.filter(row => row.ragDocumentId && (row.id == null || !chapterOrder.has(row.id) || chapterOrder.get(row.id)! > targetIndex)).map(row => `chapter:${row.ragDocumentId}`),
  ])

  const activeModuleId = work?.activeNarrativeModuleId ?? null
  const activeModule = activeModuleId == null ? undefined : modules.find(row => row.id === activeModuleId)
  if (activeModuleId != null && !activeModule?.ragDocumentId) {
    throw new RegisteredContextError(t, 'errorGatewayActiveBlueprint')
  }
  const moduleNodes = activeModuleId == null ? [] : nodes.filter(row => (
    row.moduleId === activeModuleId
    && row.ragDocumentId
    && (row.sourceOutlineNodeId === input.outlineNodeId || row.key === activeModule?.entryNodeKey)
  ))
  const nodeKeys = new Set(moduleNodes.map(row => row.key).filter((key): key is string => typeof key === 'string'))
  const blueprintKeys = activeModule?.ragDocumentId ? [
    `narrative-blueprint:${activeModule.ragDocumentId}`,
    ...moduleNodes.map(row => `narrative-blueprint:${row.ragDocumentId}`),
    ...beats.filter(row => row.moduleId === activeModuleId && row.ragDocumentId && nodeKeys.has(String(row.nodeKey)))
      .map(row => `narrative-blueprint:${row.ragDocumentId}`),
    ...choices.filter(row => row.moduleId === activeModuleId && row.ragDocumentId && nodeKeys.has(String(row.sourceNodeKey)))
      .map(row => `narrative-blueprint:${row.ragDocumentId}`),
  ] : []

  const dossierKey = targetChapter?.ragDocumentId
    ? `chapter:${targetChapter.ragDocumentId}:consistency-dossier`
    : null
  const citedReferenceKeys = references
    .filter(row => row.ragDocumentId && input.citedReferenceIds?.includes(Number(row.id)))
    .map(row => `reference:${row.ragDocumentId}`)
  const targetTextResources = targetChapter && (input.operation === 'review' || input.operation === 'revise')
    ? await canonRowResourceKeysV1('chapters', { ...targetChapter, projectId: scope.projectId }, locale) : null
  const targetTextOriginal = targetTextResources?.fields.content
  const baseSettingOriginals: string[] = []
  if (taskRequestV2) {
    const ancestry = resolveCanonicalOutlineAncestry(input.outlineNodeId, outlineWalk.nodeById)
    for (const ancestor of ancestry.path.filter(node => node.id !== input.outlineNodeId)) {
      const keys = await canonRowResourceKeysV1('outlineNodes', { ...ancestor, projectId: scope.projectId }, locale)
      baseSettingOriginals.push(...['title', 'summary'].flatMap(field => keys.fields[field] ? [keys.fields[field]] : []))
    }
    if (previous?.chapter) {
      const keys = await canonRowResourceKeysV1('chapters', { ...previous.chapter, projectId: scope.projectId }, locale)
      if (keys.fields.content) baseSettingOriginals.push(keys.fields.content)
    }
    for (const row of worldviews.filter(row => inWorld(row, input.worldGroupId))) {
      const keys = await canonRowResourceKeysV1('worldviews', { ...row, projectId: scope.projectId }, locale)
      baseSettingOriginals.push(...Object.values(keys.fields))
    }
  }
  const mandatoryOriginalResourceKeys = unique([...baseSettingOriginals, ...outlineOriginals, ...detailOriginals, ...rulesOriginals, ...storyCoreOriginals, ...styleOriginals, ...(targetTextOriginal ? [targetTextOriginal] : [])])
  const mandatoryFullResourceKeys = unique([
    authorIntentKey,
    targetOutlineRecord,
    ...(detailRecord ? [detailRecord] : []),
    ...previousContinuity,
    ...previousOutline,
    ...arcKeys,
    ...stageKeys,
    ...progressKeys,
    ...perspectiveKeys,
    ...knowledgeKeys,
    ...factKeys,
    ...blueprintKeys,
    ...citedReferenceKeys,
    ...(dossierKey ? [dossierKey] : []),
  ])
  const mandatoryResourceKeys = unique([...mandatoryOriginalResourceKeys, ...mandatoryFullResourceKeys])
  const execution = await executeContextGatewayV1({
    locale,
    modelConfig: input.config,
    skill,
    scope,
    worldGroupId: input.worldGroupId,
    chapterId: targetChapter?.id ?? null,
    characterId: perspectiveCharacterId,
    query: [
      input.authorRequest,
      t('gatewayProseQuery', { operation: input.operation }),
      String(targetOutline.title ?? ''),
      String(targetOutline.summary ?? ''),
    ].filter(Boolean).join('\n'),
    budgetTokens: budget,
    mandatoryResourceKeys,
    mandatoryFullResourceKeys,
    mandatoryOriginalResourceKeys,
    excludedRecordResourceKeys,
    targetResourceKeys: unique([
      authorIntentKey,
      targetOutlineRecord,
      ...(detailRecord ? [detailRecord] : []),
      ...(dossierKey ? [dossierKey] : []),
      ...perspectiveKeys,
      ...arcKeys,
      ...rulesOriginals,
      ...storyCoreOriginals,
    ]),
    entityKeys: perspectiveKeys,
    storyArcKeys: arcKeys,
    ...(targetChapter?.id == null ? {} : { timeRange: { throughChapterId: targetChapter.id } }),
    additionalReadsEnabled: false,
    signal: input.signal,
  })
  const assembled = assembleContextGatewayPacketV1(execution, taskRequestV2 ? execution.selector.budgetTokens : budget)
  const result: ProseGatewayAssemblyV1 = { ...assembled, contextGatewayExecution: execution }
  projectContextGatewayInputStateV1(skill, execution, result)
  return result
}
