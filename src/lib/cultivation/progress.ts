import { joinIssues } from '../../i18n/validation-issues'
import { ProjectCopyText as IssueText } from '../../i18n/project-copy-value'
import { getLang, type LangCode } from '../../i18n'
import { readPreparedProjectCopy } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyDiagnosticError, ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { translateRegisteredContextSource, type RegisteredContextTranslator } from '../../i18n/registered-context-source'
import Dexie, { type Transaction } from 'dexie'
import type {
  ChatMessage,
  Chapter,
  Character,
  CultivationProgress,
  CultivationStage,
  CultivationSystem,
  CultivationTransition,
  OutlineNode,
} from '../types'
import { CULTIVATION_TRANSITIONS, parseCultivationStages, validateCultivationStages } from '../types'
import { db } from '../db/schema'
import { adopt, adoptionTransactionTablesV1 } from '../registry/adopt'
import { resolveCanonicalChapterSequence } from '../ai/chapter-memory/canonical-chapter-sequence'
import { walkOutlineChaptersInCanonicalOrder } from '../outline/canonical-outline-walk'
import { htmlToPlainText } from '../utils/html'
import {
  assertRecordInScope,
  readOwnedRows,
  resolveReadScopeLike,
  resolveScopeLike,
  scopeTransactionTables,
  type WorkspaceScopeLike,
} from '../workspace/scope'
import type { WorkspaceScope } from '../types/world-ownership'

export interface CultivationProgressCandidate {
  characterId: number
  cultivationSystemId: number
  stageId: string
  transition: CultivationTransition
  trigger: string
  evidenceQuote: string
  sourceOffset: number
}

export interface CultivationProgressExtractionCharacterV1 {
  id: number
  name: string
  cultivationSystemId: number
  homeWorldGroupId: number | null
  isCrossWorld: boolean
  updatedAt: number
}

export interface CultivationProgressExtractionSystemV1 {
  id: number
  name: string
  worldGroupId: number | null
  stages: CultivationStage[]
  stagesJson: string
  updatedAt: number
}

export interface CultivationProgressExtractionRowV1 {
  id: number
  worldGroupId: number | null
  characterId: number | null
  characterName: string
  cultivationSystemId: number | null
  cultivationSystemName: string
  stageId: string | null
  stageName: string
  transition: CultivationTransition
  sourceChapterId: number | null
  sourceChapterTitle: string
  sourceQuote: string
  sourceOffset: number
  trigger: string
  status: CultivationProgress['status']
  createdAt: number
  updatedAt: number
}

export interface CultivationProgressExtractionBaselineV1 {
  version: 1
  chapter: {
    id: number
    title: string
    outlineNodeId: number
    worldGroupId: number | null
    content: string
    updatedAt: number
  }
  chapterSequence: number[]
  characters: CultivationProgressExtractionCharacterV1[]
  systems: CultivationProgressExtractionSystemV1[]
  progress: CultivationProgressExtractionRowV1[]
}

export interface CultivationProgressExtractionCandidateItemV1 {
  characterId: number
  cultivationSystemId: number
  stageId: string
  trigger: string
  evidenceQuote: string
  sourceOffset: number
}

export interface CultivationProgressFormalItemV1 extends Record<string, unknown> {
  worldGroupId: number | null
  characterId: number
  characterName: string
  cultivationSystemId: number
  cultivationSystemName: string
  stageId: string
  stageName: string
  transition: CultivationTransition
  sourceChapterId: number
  sourceChapterTitle: string
  sourceQuote: string
  sourceOffset: number
  trigger: string
  status: 'confirmed'
}

export interface CultivationProgressExpectedProjectionV1 {
  formalItems: CultivationProgressFormalItemV1[]
  originalTransitions: Array<{ id: number; transition: CultivationTransition }>
}

type CharacterBoundary = Pick<
  Character,
  'id' | 'name' | 'cultivationSystemId' | 'homeWorldGroupId' | 'isCrossWorld'
>

type SystemBoundary = Pick<CultivationSystem, 'id' | 'name' | 'worldGroupId' | 'stages'>

export async function readCultivationProgressExtractionBaselineV1(input: {
  scope: WorkspaceScope
  chapterId: number
  worldGroupId: number | null
}): Promise<CultivationProgressExtractionBaselineV1> {
  const [chapters, outlineNodes, characters, systems, progress] = await Promise.all([
    readOwnedRows<Chapter>(input.scope, 'chapters', { owner: 'work' }),
    readOwnedRows<OutlineNode>(input.scope, 'outlineNodes', { owner: 'work' }),
    readOwnedRows<Character>(input.scope, 'characters', { owner: 'world' }),
    readOwnedRows<CultivationSystem>(input.scope, 'cultivationSystems', { owner: 'world' }),
    readOwnedRows<CultivationProgress>(input.scope, 'cultivationProgress', { owner: 'work' }),
  ])
  const chapter = chapters.find(row => row.id === input.chapterId)
  if (!chapter?.id) throw new SfProjectCopyError("/source_fb19be29e4d74460dbe4e2c5", '修炼进度来源章节不存在或不属于当前 Work。')
  const outline = outlineNodes.find(row => row.id === chapter.outlineNodeId)
  if (!outline || (outline.worldGroupId ?? null) !== input.worldGroupId) {
    throw new SfProjectCopyError("/source_ab5281b89710dac2b11cc9a8", '修炼进度来源章节与目标世界组不一致。')
  }
  const scopedSystems = systems
    .filter((row): row is CultivationSystem & { id: number } => (
      Number.isInteger(row.id) && (row.worldGroupId ?? null) === input.worldGroupId
    ))
    .map(row => {
      const stages = parseCultivationStages(row.stages)
      const validation = validateCultivationStages(stages)
      if (!validation.valid || !stages.length) {
        throw ((sfErrorP09, sfErrorP1) => new SfProjectCopyError("/source_48f8c48ad5f5b7f918d1c446", `修炼体系「${sfErrorP09}」的境界 DAG 无效：${sfErrorP1}`, {p0: sfErrorP09, p1: sfErrorP1}))(`${(row.name)}`, joinIssues(validation.errors) || new IssueText("/source_0f8860dcbde1d9b0924df113", '没有境界'))
      }
      return {
        id: row.id,
        name: row.name,
        worldGroupId: row.worldGroupId ?? null,
        stages,
        stagesJson: row.stages,
        updatedAt: row.updatedAt,
      }
    })
    .sort((left, right) => left.id - right.id)
  const systemIds = new Set(scopedSystems.map(row => row.id))
  const scopedCharacters = characters
    .filter((row): row is Character & { id: number; cultivationSystemId: number } => (
      Number.isInteger(row.id)
      && Number.isInteger(row.cultivationSystemId)
      && systemIds.has(row.cultivationSystemId!)
      && (row.isCrossWorld === true || (row.homeWorldGroupId ?? null) === input.worldGroupId)
    ))
    .map(row => ({
      id: row.id,
      name: row.name,
      cultivationSystemId: row.cultivationSystemId,
      homeWorldGroupId: row.homeWorldGroupId ?? null,
      isCrossWorld: row.isCrossWorld === true,
      updatedAt: row.updatedAt,
    }))
    .sort((left, right) => left.id - right.id)
  const stableProgress = progress
    .filter((row): row is CultivationProgress & { id: number } => Number.isInteger(row.id))
    .map(row => ({
      id: row.id,
      worldGroupId: row.worldGroupId ?? null,
      characterId: row.characterId ?? null,
      characterName: row.characterName,
      cultivationSystemId: row.cultivationSystemId ?? null,
      cultivationSystemName: row.cultivationSystemName,
      stageId: row.stageId ?? null,
      stageName: row.stageName,
      transition: row.transition,
      sourceChapterId: row.sourceChapterId ?? null,
      sourceChapterTitle: row.sourceChapterTitle,
      sourceQuote: row.sourceQuote,
      sourceOffset: row.sourceOffset,
      trigger: row.trigger,
      status: row.status,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }))
    .sort((left, right) => left.id - right.id)
  const { sequence } = resolveCanonicalChapterSequence(outlineNodes, chapters)
  return {
    version: 1,
    chapter: {
      id: chapter.id,
      title: chapter.title,
      outlineNodeId: chapter.outlineNodeId,
      worldGroupId: input.worldGroupId,
      content: htmlToPlainText(chapter.content || ''),
      updatedAt: chapter.updatedAt,
    },
    chapterSequence: sequence
      .map(entry => entry.chapter.id)
      .filter((id): id is number => Number.isInteger(id)),
    characters: scopedCharacters,
    systems: scopedSystems,
    progress: stableProgress,
  }
}

export function formatCultivationProgressExtractionBaselineV1(
  baseline: CultivationProgressExtractionBaselineV1,
  locale: LangCode = 'zh-CN',
): string {
  const copy = readPreparedProjectCopy(locale)
  const systems = new Map(baseline.systems.map(system => [system.id, system]))
  const registry = baseline.characters.map(character => {
    const system = systems.get(character.cultivationSystemId)!
    const prior = baseline.progress
      .filter(row => row.status === 'confirmed'
        && row.characterId === character.id
        && row.cultivationSystemId === system.id
        && row.stageId != null
        && row.sourceChapterId != null)
      .map(row => ({
        stageId: row.stageId,
        transition: row.transition,
        sourceChapterId: row.sourceChapterId,
        sourceOffset: row.sourceOffset,
      }))
    return {
      characterId: character.id,
      characterName: character.name,
      cultivationSystemId: system.id,
      cultivationSystemName: system.name,
      stages: system.stages.map(stage => ({
        id: stage.id,
        name: stage.name,
        parentStageIds: stage.parentStageIds,
        branchLabel: stage.branchLabel || '',
      })),
      confirmedProgress: prior,
    }
  })
  return [
    copy.text('/source_302d2e4904ff6de300357ceb'),
    copy.text('/source_3cc63aeda86df451bbd23b4b', { p0: baseline.chapter.id, p1: baseline.chapter.title }),
    copy.text('/source_96c7236c1004d61b5142c35e', { p0: baseline.chapter.worldGroupId ?? copy.text('/source_81abc248b5603dda24f19d72') }),
    copy.text('/source_8d1d53a6d779eff2e224e1c1', { p0: JSON.stringify(baseline.chapterSequence) }),
    copy.text('/source_5797d328194112a0ee422bab', { p0: JSON.stringify(registry) }),
  ].join('\n')
}

export async function readCultivationProgressExtractionBaselineContextV1(input: {
  locale?: LangCode
  scope: WorkspaceScope
  chapterId: number
  worldGroupId: number | null
}): Promise<string> {
  return formatCultivationProgressExtractionBaselineV1(
    await readCultivationProgressExtractionBaselineV1(input), input.locale,
  )
}

export function buildCultivationProgressExtractionMessagesV1(input: {
  chapterContent: string
  baselineContext: string
  locale?: LangCode
}): ChatMessage[] {
  const copy = readPreparedProjectCopy(input.locale ?? getLang())
  return [
    {
      role: 'system',
      content: copy.text('/source_44d01aed1b068efe31417d3d'),
    },
    {
      role: 'user',
      content: [
        input.baselineContext,
        copy.text('/source_866de86260d225b089aeb94d', { p0: input.chapterContent }),
        copy.text('/source_803c580b4a3fdd8e670d27b4'),
        copy.text('/source_307cdf7bebd905593e011f3d'),
        copy.text('/source_53ee0fb973b9c5b5caebdffe'),
        copy.text('/source_ad7780647eab846f37ee3b20'),
        copy.text('/source_f7858744ec2f0ada5e1301de'),
      ].join('\n\n'),
    },
  ]
}

export function readCultivationProgressExtractionPromptTemplateSnapshotV1(locale: LangCode = getLang()): ChatMessage[] {
  return buildCultivationProgressExtractionMessagesV1({
    locale,
    chapterContent: '{{CHAPTER_CONTENT}}',
    baselineContext: '{{REGISTERED_BASELINE}}',
  })
}

export function parseCultivationProgressExtractionStrictV1(input: {
  raw: string
  baseline: CultivationProgressExtractionBaselineV1
}): CultivationProgressExtractionCandidateItemV1[] {
  let parsed: unknown
  try {
    parsed = JSON.parse(input.raw.trim())
  } catch {
    throw new SfProjectCopyError("/source_c0e57f75be830708e26eec15", '修炼进度提取输出不是严格 JSON。')
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new SfProjectCopyError("/source_0a55565e1921431231555cff", '修炼进度提取输出必须是 JSON 对象。')
  }
  const root = parsed as Record<string, unknown>
  assertExactObjectKeys(root, ['events'], new SfProjectCopyText("/source_a2fdb790d2aa5747ba0f1639",'修炼进度提取输出'))
  if (!Array.isArray(root.events) || root.events.length > 100) {
    throw new SfProjectCopyError("/source_7d01cfae6de0657ec51ff1cd", '修炼进度候选必须是最多 100 项的数组。')
  }
  const characters = new Map(input.baseline.characters.map(row => [row.id, row]))
  const systems = new Map(input.baseline.systems.map(row => [row.id, row]))
  const seen = new Set<string>()
  const events = root.events.map((value, index) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw ((sfErrorP08) => new SfProjectCopyError("/source_75531be38d4d6724aa2c5d38", `修炼进度候选 ${sfErrorP08} 不是对象。`, {p0: sfErrorP08}))(`${(index + 1)}`)
    }
    const row = value as Record<string, unknown>
    assertExactObjectKeys(row, ['characterId', 'cultivationSystemId', 'stageId', 'trigger', 'quote'], ((sfDetailP0)=>new SfProjectCopyText("/source_0c39f345959a93fae5e45e77",`修炼进度候选 ${sfDetailP0}`,{p0:sfDetailP0}))(sfCopyParameter(index + 1)))
    if (
      !Number.isInteger(row.characterId) || (row.characterId as number) <= 0
      || !Number.isInteger(row.cultivationSystemId) || (row.cultivationSystemId as number) <= 0
      || typeof row.stageId !== 'string' || !row.stageId.trim() || row.stageId.length > 120
      || typeof row.trigger !== 'string' || row.trigger.trim().length > 1_000
      || typeof row.quote !== 'string' || row.quote.trim() !== row.quote || row.quote.length > 2_000
    ) throw ((sfErrorP07) => new SfProjectCopyError("/source_2683178a4ba9d9d2d749a21a", `修炼进度候选 ${sfErrorP07} 字段类型或长度无效。`, {p0: sfErrorP07}))(`${(index + 1)}`)
    const character = characters.get(row.characterId as number)
    const system = systems.get(row.cultivationSystemId as number)
    if (!character || !system || character.cultivationSystemId !== system.id
      || !system.stages.some(stage => stage.id === row.stageId)) {
      throw ((sfErrorP06) => new SfProjectCopyError("/source_5855b9aa2342f86b2320b8ed", `修炼进度候选 ${sfErrorP06} 不属于登记角色、体系与境界闭集。`, {p0: sfErrorP06}))(`${(index + 1)}`)
    }
    const evidenceQuote = row.quote
    const sourceOffset = uniqueQuoteOffset(input.baseline.chapter.content, evidenceQuote)
    if (sourceOffset < 0) throw ((sfErrorP05) => new SfProjectCopyError("/source_91a8f54d1f26dfaee20723a9", `修炼进度候选 ${sfErrorP05} 的逐字证据不存在或不唯一。`, {p0: sfErrorP05}))(`${(index + 1)}`)
    const key = JSON.stringify([character.id, system.id, row.stageId, evidenceQuote])
    if (seen.has(key)) throw ((sfErrorP04) => new SfProjectCopyError("/source_6245895ae7f9459243087cc5", `修炼进度候选 ${sfErrorP04} 重复。`, {p0: sfErrorP04}))(`${(index + 1)}`)
    if (input.baseline.progress.some(existing => (
      existing.characterId === character.id
      && existing.sourceChapterId === input.baseline.chapter.id
      && existing.stageId === row.stageId
      && existing.sourceQuote === evidenceQuote
    ))) throw ((sfErrorP03) => new SfProjectCopyError("/source_b0a422469b7ab4be883c548a", `修炼进度候选 ${sfErrorP03} 已经存在于确认进度。`, {p0: sfErrorP03}))(`${(index + 1)}`)
    seen.add(key)
    return {
      characterId: character.id,
      cultivationSystemId: system.id,
      stageId: row.stageId,
      trigger: row.trigger.trim(),
      evidenceQuote,
      sourceOffset,
    }
  })
  for (let index = 1; index < events.length; index += 1) {
    if (events[index - 1].sourceOffset >= events[index].sourceOffset) {
      throw new SfProjectCopyError("/source_6a672ec01bb18e662308a488", '修炼进度候选没有按正文唯一证据顺序排列。')
    }
  }
  buildCultivationProgressExpectedProjectionV1(input.baseline, events)
  return events
}

export function buildCultivationProgressExpectedProjectionV1(
  baseline: CultivationProgressExtractionBaselineV1,
  candidates: readonly CultivationProgressExtractionCandidateItemV1[],
): CultivationProgressExpectedProjectionV1 {
  const characters = new Map(baseline.characters.map(row => [row.id, row]))
  const systems = new Map(baseline.systems.map(row => [row.id, row]))
  const formalItems = candidates.map(candidate => {
    const character = characters.get(candidate.characterId)
    const system = systems.get(candidate.cultivationSystemId)
    const stage = system?.stages.find(row => row.id === candidate.stageId)
    if (!character || !system || !stage || character.cultivationSystemId !== system.id) {
      throw new SfProjectCopyError("/source_2d5b72bbc6b8a5b458fa14be", '修炼进度候选已离开登记闭集。')
    }
    return {
      worldGroupId: baseline.chapter.worldGroupId,
      characterId: character.id,
      characterName: character.name,
      cultivationSystemId: system.id,
      cultivationSystemName: system.name,
      stageId: stage.id,
      stageName: stage.name,
      transition: 'enter' as CultivationTransition,
      sourceChapterId: baseline.chapter.id,
      sourceChapterTitle: baseline.chapter.title,
      sourceQuote: candidate.evidenceQuote,
      sourceOffset: candidate.sourceOffset,
      trigger: candidate.trigger,
      status: 'confirmed' as const,
    }
  })
  const chapterOrder = new Map(baseline.chapterSequence.map((id, index) => [id, index]))
  const groups = new Map<string, Array<{
    kind: 'original' | 'formal'
    id?: number
    stageId: string
    sourceChapterId: number
    sourceOffset: number
    formalIndex?: number
  }>>()
  baseline.progress.filter(row => (
    row.status === 'confirmed'
    && row.characterId != null
    && row.cultivationSystemId != null
    && row.stageId != null
    && row.sourceChapterId != null
    && characters.has(row.characterId)
    && systems.has(row.cultivationSystemId)
  )).forEach(row => {
    const key = `${row.characterId}:${row.cultivationSystemId}`
    groups.set(key, [...(groups.get(key) ?? []), {
      kind: 'original', id: row.id, stageId: row.stageId!,
      sourceChapterId: row.sourceChapterId!, sourceOffset: row.sourceOffset,
    }])
  })
  formalItems.forEach((row, formalIndex) => {
    const key = `${row.characterId}:${row.cultivationSystemId}`
    groups.set(key, [...(groups.get(key) ?? []), {
      kind: 'formal', stageId: row.stageId,
      sourceChapterId: row.sourceChapterId, sourceOffset: row.sourceOffset, formalIndex,
    }])
  })
  const originalTransitions: Array<{ id: number; transition: CultivationTransition }> = []
  for (const [key, rows] of groups) {
    const systemId = Number(key.split(':')[1])
    const stages = systems.get(systemId)?.stages
    if (!stages) throw new SfProjectCopyError("/source_8befa0d7c41ccd47fe0432d3", '修炼进度分组引用了未知体系。')
    rows.sort((left, right) => (
      (chapterOrder.get(left.sourceChapterId) ?? Number.MAX_SAFE_INTEGER)
      - (chapterOrder.get(right.sourceChapterId) ?? Number.MAX_SAFE_INTEGER)
      || left.sourceOffset - right.sourceOffset
      || (left.id ?? Number.MAX_SAFE_INTEGER) - (right.id ?? Number.MAX_SAFE_INTEGER)
    ))
    rows.forEach((row, index) => {
      const transition = transitionBetween(rows[index - 1]?.stageId ?? null, row.stageId, stages)
      if (row.kind === 'formal') formalItems[row.formalIndex!].transition = transition
      else originalTransitions.push({ id: row.id!, transition })
    })
  }
  originalTransitions.sort((left, right) => left.id - right.id)
  return { formalItems, originalTransitions }
}

export async function adoptCultivationProgressExtractionAtomicV1(input: {
  scope: WorkspaceScope
  baseline: CultivationProgressExtractionBaselineV1
  projection: CultivationProgressExpectedProjectionV1
  transitionTimestamp: number
  assertCommitAuthority?: () => Promise<void>
}): Promise<void> {
  await db.transaction('rw', scopeTransactionTables(
    ...adoptionTransactionTablesV1('cultivationProgress'),
    db.outlineNodes,
  ), async transaction => {
    if (input.assertCommitAuthority) await Dexie.Promise.resolve(input.assertCommitAuthority())
    const current = await Dexie.Promise.resolve(readCultivationProgressExtractionBaselineV1({
      scope: input.scope,
      chapterId: input.baseline.chapter.id,
      worldGroupId: input.baseline.chapter.worldGroupId,
    }))
    if (stableStringify(current) !== stableStringify(input.baseline)) {
      throw new SfProjectCopyError("/source_6cdd7ba08fb8926652e05aa9", '修炼进度提取 CAS 失败：章节、章序、角色、体系 DAG 或既有进度 baseline 已变化。')
    }
    const result = await Dexie.Promise.resolve(adopt({
      projectId: input.scope.projectId,
      scope: input.scope,
      worldGroupId: input.baseline.chapter.worldGroupId,
      target: 'cultivationProgress',
      mode: 'add-many',
      data: input.projection.formalItems,
    }, { transaction }))
    if (
      result.written.length !== input.projection.formalItems.length
      || result.unknown.length || result.typeErrors.length || result.fkErrors.length || result.skipped.length
    ) throw new SfProjectCopyError("/source_9b5a28df3915135ccd041246", '修炼进度冻结候选未完整通过注册表校验，事务已回滚。')
    const table = transaction.table<CultivationProgress, number>(db.cultivationProgress.name)
    for (const expected of input.projection.originalTransitions) {
      const original = input.baseline.progress.find(row => row.id === expected.id)!
      if (original.transition !== expected.transition) {
        if (await table.update(expected.id, {
          transition: expected.transition,
          updatedAt: input.transitionTimestamp,
        }) !== 1) throw new SfProjectCopyError('/source_ca8f96631bb716589cf763c7', '原修炼进度路径未能更新。')
      }
    }
    if (input.assertCommitAuthority) await Dexie.Promise.resolve(input.assertCommitAuthority())
  })
}

export function buildCultivationProgressPrompt(args: {
  locale?: LangCode
  chapterTitle: string
  chapterContent: string
  characters: CharacterBoundary[]
  systems: SystemBoundary[]
}): ChatMessage[] {
  const copy = readPreparedProjectCopy(args.locale ?? getLang())
  const systems = new Map(args.systems
    .filter(system => system.id != null)
    .map(system => [system.id!, system]))
  const registry = args.characters.flatMap(character => {
    if (character.id == null || character.cultivationSystemId == null) return []
    const system = systems.get(character.cultivationSystemId)
    if (!system) return []
    return [{
      characterId: character.id,
      characterName: character.name,
      cultivationSystemId: system.id,
      cultivationSystemName: system.name,
      stages: parseCultivationStages(system.stages).map(stage => ({
        id: stage.id,
        name: stage.name,
        parentStageIds: stage.parentStageIds,
        branchLabel: stage.branchLabel || '',
      })),
    }]
  })

  return [
    {
      role: 'system',
      content: copy.text('/source_79f2a692b6f54f5c5c39c100'),
    },
    {
      role: 'user',
      content: copy.text('/source_2dc18baddc044f915ef11853', { p0: JSON.stringify(registry), p1: args.chapterTitle, p2: args.chapterContent }),
    },
  ]
}

export function parseCultivationProgressResult(args: {
  raw: string
  chapterContent: string
  characters: CharacterBoundary[]
  systems: SystemBoundary[]
}): CultivationProgressCandidate[] {
  const start = args.raw.indexOf('{')
  const end = args.raw.lastIndexOf('}')
  if (start < 0 || end <= start) return []

  let parsed: Record<string, unknown>
  try {
    parsed = JSON.parse(args.raw.slice(start, end + 1)) as Record<string, unknown>
  } catch {
    return []
  }

  const characters = new Map(args.characters
    .filter(character => character.id != null)
    .map(character => [character.id!, character]))
  const systems = new Map(args.systems
    .filter(system => system.id != null)
    .map(system => [system.id!, {
      system,
      stages: new Set(parseCultivationStages(system.stages).map(stage => stage.id)),
    }]))
  const seen = new Set<string>()

  return arrayOfRecords(parsed.events).flatMap((item): CultivationProgressCandidate[] => {
    const characterId = finiteId(item.characterId)
    const cultivationSystemId = finiteId(item.cultivationSystemId)
    const stageId = String(item.stageId ?? '').trim()
    const transition = String(item.transition ?? '').trim() as CultivationTransition
    const trigger = String(item.trigger ?? '').trim()
    const evidenceQuote = String(item.quote ?? '').trim()
    const character = characterId == null ? undefined : characters.get(characterId)
    const boundary = cultivationSystemId == null ? undefined : systems.get(cultivationSystemId)
    const sourceOffset = uniqueQuoteOffset(args.chapterContent, evidenceQuote)
    if (
      characterId == null || cultivationSystemId == null || !character || !boundary
      || character.cultivationSystemId !== cultivationSystemId
      || !boundary.stages.has(stageId)
      || !CULTIVATION_TRANSITIONS.includes(transition)
      || sourceOffset < 0
    ) return []
    const key = `${characterId}\u0000${cultivationSystemId}\u0000${stageId}\u0000${evidenceQuote}`
    if (seen.has(key)) return []
    seen.add(key)
    return [{
      characterId,
      cultivationSystemId,
      stageId,
      transition,
      trigger,
      evidenceQuote,
      sourceOffset,
    }]
  }).sort((left, right) => left.sourceOffset - right.sourceOffset)
}

export async function acceptCultivationProgressCandidate(args: {
  projectId: number
  scope?: WorkspaceScope
  chapterId: number
  candidate: CultivationProgressCandidate
}): Promise<number> {
  const scope = await resolveScopeLike(args.scope ?? args.projectId)
  const [chapter, character, system, outlineNodes] = await Promise.all([
    db.chapters.get(args.chapterId),
    db.characters.get(args.candidate.characterId),
    db.cultivationSystems.get(args.candidate.cultivationSystemId),
    readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' }),
  ])
  if (!chapter || chapter.projectId !== args.projectId) throw new SfProjectCopyError("/source_796ed615825801345232e3a7", '来源章节不存在或不属于当前项目')
  if (!character || character.projectId !== args.projectId) throw new SfProjectCopyError("/source_967684942944581eb94e5d1c", '角色不存在或不属于当前项目')
  if (!system || system.projectId !== args.projectId) throw new SfProjectCopyError("/source_26ec94f75daa21aebe4a5774", '修炼体系不存在或不属于当前项目')
  if (!await assertRecordInScope(scope, 'chapters', chapter, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_7ae97627d9617d21a4b42520", '来源章节不属于当前作品')
  }
  if (!await assertRecordInScope(scope, 'characters', character, { owner: 'world' })) {
    throw new SfProjectCopyError("/source_13ed743d07b144da6e852944", '角色不属于当前世界')
  }
  if (!await assertRecordInScope(scope, 'cultivationSystems', system, { owner: 'world' })) {
    throw new SfProjectCopyError("/source_35b6e30e8d4015a60ad33a73", '修炼体系不属于当前世界')
  }
  if (character.cultivationSystemId !== system.id) throw new SfProjectCopyError("/source_6a798d248a3406340ed310b0", '角色主修体系已变化，请重新分析')

  const outline = outlineNodes.find(node => node.id === chapter.outlineNodeId)
  const chapterWorld = outline?.worldGroupId ?? null
  if ((system.worldGroupId ?? null) !== chapterWorld) throw new SfProjectCopyError("/source_b90182c4b2814e43a524289a", '来源章节与修炼体系不在同一世界')
  if (!character.isCrossWorld && (character.homeWorldGroupId ?? null) !== chapterWorld) {
    throw new SfProjectCopyError("/source_edd591605a071b9fe4a9b406", '来源章节与角色归属世界不一致')
  }

  const plain = htmlToPlainText(chapter.content || '').trim()
  const sourceOffset = uniqueQuoteOffset(plain, args.candidate.evidenceQuote)
  if (sourceOffset < 0) throw new SfProjectCopyError("/source_161afd29c4b3b2d4e041d5f7", '正文证据已变化、重复或不存在，请重新分析')
  const stages = parseCultivationStages(system.stages)
  const stage = stages.find(item => item.id === args.candidate.stageId)
  if (!stage) throw new SfProjectCopyError("/source_3a4927dc4e57a96ec66542ec", '目标境界已从体系中删除，请重新分析')

  const existing = (await readOwnedRows<CultivationProgress>(scope, 'cultivationProgress', { owner: 'work' }))
    .filter(row =>
      row.characterId === character.id
      && row.cultivationSystemId === system.id
      && row.status === 'confirmed')
  if (existing.some(row =>
    row.sourceChapterId === chapter.id
    && row.stageId === stage.id
    && row.sourceQuote === args.candidate.evidenceQuote)) {
    throw new SfProjectCopyError("/source_6c46cd925c76d3d9b073f0de", '这条境界事件已经确认')
  }

  const candidateRow: CultivationProgress = {
    projectId: args.projectId,
    worldGroupId: chapterWorld,
    characterId: character.id,
    characterName: character.name,
    cultivationSystemId: system.id,
    cultivationSystemName: system.name,
    stageId: stage.id,
    stageName: stage.name,
    transition: args.candidate.transition,
    sourceChapterId: chapter.id,
    sourceChapterTitle: chapter.title,
    sourceQuote: args.candidate.evidenceQuote,
    sourceOffset,
    trigger: args.candidate.trigger,
    status: 'confirmed',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  }
  const sorted = await sortProgressRows(scope, [...existing, candidateRow])
  const candidateIndex = sorted.indexOf(candidateRow)
  const expected = transitionBetween(
    candidateIndex > 0 ? sorted[candidateIndex - 1].stageId ?? null : null,
    candidateRow.stageId ?? null,
    stages,
  )
  if (args.candidate.transition !== expected) {
    throw ((sfErrorP02) => new SfProjectCopyError("/source_e04c04425da8c9232b8f8c96", `境界路径与变化类型不一致：当前应为 ${sfErrorP02}`, {p0: sfErrorP02}))(`${(expected)}`)
  }

  const result = await adopt({
    projectId: args.projectId,
    scope,
    worldGroupId: chapterWorld,
    target: 'cultivationProgress',
    mode: 'add',
    data: Object.fromEntries(Object.entries(candidateRow).filter(
      ([field]) => field !== 'projectId' && field !== 'createdAt' && field !== 'updatedAt',
    )),
  })
  const id = result.written[0]?.id
  if (id == null) throw new ProjectCopyDiagnosticError(result.skipped[0]?.reason || new SfProjectCopyText('/source_8b42548943f061234c5a6609', '修炼进度写入失败'))

  await normalizeProgressTransitions(scope, character.id!, system.id!, stages)
  return id
}

export async function readCultivationProgressPathV1(scope: WorkspaceScope, row: CultivationProgress) {
  if (row.characterId == null || row.cultivationSystemId == null) return { rows: [], system: null }
  const system = await db.cultivationSystems.get(row.cultivationSystemId)
  if (!system || !await assertRecordInScope(scope, 'cultivationSystems', system, { owner: 'world' })) return { rows: [], system: null }
  return { system, rows: await confirmedProgressPath(scope, row.characterId, row.cultivationSystemId) }
}

export async function deleteCultivationProgressEvent(scopeInput: WorkspaceScopeLike, id: number, authority?: {
  verify: (row: CultivationProgress, path: Awaited<ReturnType<typeof readCultivationProgressPathV1>>) => Promise<void>
  record: (remaining: CultivationProgress[], transaction: Transaction) => Promise<void>
}): Promise<void> {
  const scope = await resolveScopeLike(scopeInput)
  await db.transaction('rw', scopeTransactionTables(db.cultivationProgress, db.chapters, db.outlineNodes, db.cultivationSystems,
    ...(authority ? [db.snapshots] : [])), async transaction => {
    const table = transaction.table<CultivationProgress, number>(db.cultivationProgress.name)
    const row = await table.get(id)
    if (!row || !await assertRecordInScope(scope, 'cultivationProgress', row, { owner: 'work' })) {
      if (authority) throw new SfProjectCopyError('/source_18c33fd1efa99d937f03c3be', '原修炼进度已删除或不属于当前作品。')
      return
    }
    const path = await Dexie.Promise.resolve(readCultivationProgressPathV1(scope, row))
    if (authority) await Dexie.Promise.resolve(authority.verify(row, path))
    await table.delete(id)
    if (await table.get(id)) throw new SfProjectCopyError('/source_263178fd5b28f7b5897eebce', '原修炼进度未删除。')
    if (path.system) await Dexie.Promise.resolve(writeProgressTransitions(path.rows.filter(event => event.id !== id), parseCultivationStages(path.system.stages), table))
    if (authority) {
      const actual = await table.bulkGet(path.rows.flatMap(event => event.id == null || event.id === id ? [] : [event.id]))
      if (actual.some(event => !event)) throw new SfProjectCopyError('/source_0be6dc349b824385c4ea72cb', '剩余修炼进度不完整。')
      await Dexie.Promise.resolve(authority.record(actual as CultivationProgress[], transaction))
    }
  })
}

export async function readCultivationProgressContext(
  projectId: number,
  worldGroupId?: number | null,
  chapterId?: number | null,
  outlineNodeId?: number | null,
  workspaceScope?: WorkspaceScope,
  t: RegisteredContextTranslator = translateRegisteredContextSource,
): Promise<string> {
  const scope = await resolveReadScopeLike(workspaceScope ?? projectId)
  const work = await db.works.get(scope.workId)
  if (!work?.includeCultivationProgressInAI) return ''
  const [rows, chapters, outlineNodes] = await Promise.all([
    readOwnedRows<CultivationProgress>(scope, 'cultivationProgress', { owner: 'work' }),
    readOwnedRows<Chapter>(scope, 'chapters', { owner: 'work' }),
    readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' }),
  ])
  const walk = walkOutlineChaptersInCanonicalOrder(outlineNodes)
  const orderOf = new Map<number, number>()
  const outlineOrder = new Map<number, number>()
  walk.chapters.forEach((entry, index) => {
    if (entry.outlineNode.id != null) outlineOrder.set(entry.outlineNode.id, index)
  })
  chapters.forEach(chapter => {
    if (chapter.id == null) return
    const order = outlineOrder.get(chapter.outlineNodeId)
    if (order != null) orderOf.set(chapter.id, order)
  })
  const targetOutlineId = outlineNodeId
    ?? (chapterId == null ? null : chapters.find(chapter => chapter.id === chapterId)?.outlineNodeId)
  const boundary = targetOutlineId == null ? null : outlineOrder.get(targetOutlineId)
  if (targetOutlineId != null && boundary == null) return ''
  const targetWorld = worldGroupId === undefined ? null : worldGroupId
  const usable = rows.filter(row => {
    if (
      row.status !== 'confirmed'
      || row.characterId == null
      || row.cultivationSystemId == null
      || row.stageId == null
      || row.sourceChapterId == null
      || (row.worldGroupId ?? null) !== targetWorld
    ) return false
    const order = orderOf.get(row.sourceChapterId)
    return order != null && (boundary == null || order < boundary)
  })
  if (!usable.length) return ''

  const grouped = new Map<string, CultivationProgress[]>()
  for (const row of usable) {
    const key = `${row.characterId}:${row.cultivationSystemId}`
    grouped.set(key, [...(grouped.get(key) ?? []), row])
  }
  const lines = [t('stateProgressHeading')]
  for (const group of grouped.values()) {
    const sorted = await sortProgressRows(scope, group)
    const current = sorted[sorted.length - 1]
    const path = sorted.map(row => row.stageName).filter((name, index, all) => index === 0 || name !== all[index - 1])
    lines.push(
      t('stateProgressLine', { character: String(current.characterName), system: String(current.cultivationSystemName), stage: String(current.stageName), path: path.join(' → '), chapter: String(current.sourceChapterTitle) }),
    )
  }
  return lines.join('\n')
}

export async function sortProgressRows(
  scopeInput: WorkspaceScopeLike,
  rows: CultivationProgress[],
): Promise<CultivationProgress[]> {
  const scope = await resolveReadScopeLike(scopeInput)
  const [chapters, outlineNodes] = await Promise.all([
    readOwnedRows<Chapter>(scope, 'chapters', { owner: 'work' }),
    readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' }),
  ])
  const { sequence } = resolveCanonicalChapterSequence(outlineNodes, chapters)
  const orderOf = new Map<number, number>()
  sequence.forEach((entry, index) => {
    if (entry.chapter.id != null) orderOf.set(entry.chapter.id, index)
  })
  return [...rows].sort((left, right) => {
    const leftOrder = left.sourceChapterId == null
      ? Number.MAX_SAFE_INTEGER
      : orderOf.get(left.sourceChapterId) ?? Number.MAX_SAFE_INTEGER
    const rightOrder = right.sourceChapterId == null
      ? Number.MAX_SAFE_INTEGER
      : orderOf.get(right.sourceChapterId) ?? Number.MAX_SAFE_INTEGER
    return leftOrder - rightOrder
      || left.sourceOffset - right.sourceOffset
      || (left.id ?? Number.MAX_SAFE_INTEGER) - (right.id ?? Number.MAX_SAFE_INTEGER)
  })
}

function transitionBetween(
  previousStageId: string | null,
  nextStageId: string | null,
  stages: CultivationStage[],
): CultivationTransition {
  if (previousStageId == null) return 'enter'
  if (nextStageId == null || nextStageId === previousStageId) return 'switch'
  if (isReachable(stages, previousStageId, nextStageId)) return 'advance'
  if (isReachable(stages, nextStageId, previousStageId)) return 'regress'
  return 'switch'
}

async function confirmedProgressPath(scope: WorkspaceScope, characterId: number, systemId: number) {
  const rows = (await readOwnedRows<CultivationProgress>(scope, 'cultivationProgress', { owner: 'work' }))
    .filter(row =>
      row.characterId === characterId
      && row.cultivationSystemId === systemId
      && row.status === 'confirmed')
  return sortProgressRows(scope, rows)
}

async function normalizeProgressTransitions(scope: WorkspaceScope, characterId: number, systemId: number, stages: CultivationStage[]) {
  await writeProgressTransitions(await confirmedProgressPath(scope, characterId, systemId), stages, db.cultivationProgress)
}

async function writeProgressTransitions(sorted: CultivationProgress[], stages: CultivationStage[], table: typeof db.cultivationProgress) {
  for (let index = 0; index < sorted.length; index++) {
    const row = sorted[index]
    if (row.id == null) continue
    const transition = transitionBetween(sorted[index - 1]?.stageId ?? null, row.stageId ?? null, stages)
    if (row.transition !== transition) {
      if (await table.update(row.id, { transition, updatedAt: Date.now() }) !== 1) throw new SfProjectCopyError('/source_ca8f96631bb716589cf763c7', '原修炼进度路径未能更新。')
    }
  }
}

function isReachable(stages: CultivationStage[], fromId: string, targetId: string): boolean {
  const children = new Map<string, string[]>()
  for (const stage of stages) {
    for (const parentId of stage.parentStageIds) {
      children.set(parentId, [...(children.get(parentId) ?? []), stage.id])
    }
  }
  const queue = [...(children.get(fromId) ?? [])]
  const visited = new Set<string>()
  while (queue.length) {
    const id = queue.shift()!
    if (id === targetId) return true
    if (visited.has(id)) continue
    visited.add(id)
    queue.push(...(children.get(id) ?? []))
  }
  return false
}

function uniqueQuoteOffset(content: string, quote: string): number {
  if (quote.length < 4) return -1
  const first = content.indexOf(quote)
  if (first < 0 || content.indexOf(quote, first + 1) >= 0) return -1
  return first
}

function assertExactObjectKeys(
  row: Record<string, unknown>,
  keys: readonly string[],
  label: string | SfProjectCopyFragment,
): void {
  const actual = Object.keys(row)
  if (actual.length !== keys.length || actual.some(key => !keys.includes(key))) {
    throw ((sfErrorP0) => new SfProjectCopyError("/source_a6e54eb748fde1ce88ff6aa2", `${sfErrorP0}字段不在允许闭集。`, {p0: sfErrorP0}))(sfCopyParameter(label))
  }
}

function stableStringify(value: unknown): string {
  const normalize = (input: unknown): unknown => {
    if (Array.isArray(input)) return input.map(normalize)
    if (input && typeof input === 'object') {
      const row = input as Record<string, unknown>
      return Object.fromEntries(
        Object.keys(row)
          .filter(key => row[key] !== undefined)
          .sort()
          .map(key => [key, normalize(row[key])]),
      )
    }
    return input
  }
  return JSON.stringify(normalize(value))
}

function finiteId(value: unknown): number | null {
  const id = Number(value)
  return Number.isInteger(id) && id > 0 ? id : null
}

function arrayOfRecords(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value)
    ? value.filter((item): item is Record<string, unknown> =>
      Boolean(item) && typeof item === 'object' && !Array.isArray(item))
    : []
}
