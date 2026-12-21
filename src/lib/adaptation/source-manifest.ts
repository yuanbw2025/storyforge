import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError, ProjectCopyDiagnosticError, ProjectCopyText } from "../../i18n/project-copy-value"
import { screenplayContextTranslatorV1 } from '../../i18n/screenplay-generation'
import type { LangCode } from '../../i18n/catalog'
import { ScreenplayMessageErrorV1, screenplayDiagnosticTextV1 } from '../../i18n/screenplay-diagnostics'
import Dexie, { type Table, type Transaction } from 'dexie'
import { nanoid } from 'nanoid'
import { db } from '../db/schema'
import type {
  AdaptationProject,
  AdaptationSourceSelectionV1,
  AdaptationSourceUnit,
  Chapter,
  ComicGlobalVisualBibleV1,
  ComicTargetSpecV1,
  MotionDramaProductionV1,
  MotionDramaTargetSpecV1,
  OutlineNode,
  Project,
  ScreenplayTargetSpecV1,
  StoryCore,
  Work,
  World,
  WorkspaceScope,
} from '../types'
import { resolveCanonicalChapterSequence } from '../ai/chapter-memory/canonical-chapter-sequence'
import { hashCanonicalValue, hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { countWords, htmlToPlainText } from '../utils/html'
import { buildWorkRecord } from '../workspace/works'
import { effectiveWorkKind } from '../workspace/work-kind'
import { isWorkCode } from '../memory/identity'
import { assertRecordInScope, readOwnedRows, readOwnedRowsInTransactionV1, resolveScope, scopeTransactionTables, stampNewRecord } from '../workspace/scope'
import {
  assertAdaptationBriefV1,
  assertAdaptationPlanV1,
  assertAdaptationProjectInvariant,
  assertComicGlobalVisualBibleV1,
  assertComicTargetSpecV1,
  assertMotionDramaTargetSpecV1,
  assertScreenplayTargetSpecV1,
} from './contracts'

const SOURCE_MANIFEST_SCHEMA_VERSION = 1
const SOURCE_SUMMARY_LIMIT = 600

export type CreateAdaptationInput = {
  locale?: LangCode
  sourceScope: WorkspaceScope
  sourceWorkId: number
  title: string
  sourceSelection: AdaptationSourceSelectionV1
} & (
  | { medium: 'screenplay'; targetSpec: ScreenplayTargetSpecV1 }
  | { medium: 'comic'; targetSpec: ComicTargetSpecV1 }
  | { medium: 'motion-drama'; targetSpec: MotionDramaTargetSpecV1 }
)

export interface ResolvedSourceManifestV1 {
  units: AdaptationSourceUnit[]
  manifestHash: string
  coverage: 'full-text' | 'outline-only'
  writtenChapterCount: number
  totalWordCount: number
  outlineOnlyUnitCount: number
}

export interface AdaptationFreshnessReport {
  status: 'unchanged' | 'changed' | 'missing' | 'detached'
  activeManifestVersion: number
  storedHash: string
  currentHash: string | null
  currentSelectionHash?: string
  changes: Array<{ sourceUnitKey: string; kind: 'added' | 'removed' | 'changed' | 'reordered' | 'missing'; label: string }>
}

export interface AdaptationSourceContentSliceV1 {
  adaptationProjectId: number
  manifestVersion: number
  sourceManifestHash: string
  units: Array<{
    sourceUnitKey: string
    sourceKind: AdaptationSourceUnit['sourceKind']
    label: string
    content: string
    contentHash: string
    wordCount: number
  }>
}

export interface AdaptationSourceOptionCatalogV1 {
  workTitle: string
  outlines: Array<{ id: number; parentId: number | null; type: OutlineNode['type']; title: string; order: number }>
  chapters: Array<{ id: number; outlineNodeId: number; title: string; order: number; wordCount: number }>
}

export interface AdaptationSourceSelectionPreviewV1 {
  selectionHash: string
  coverage: ResolvedSourceManifestV1['coverage']
  writtenChapterCount: number
  totalWordCount: number
  outlineOnlyUnitCount: number
  units: Array<Pick<AdaptationSourceUnit, 'sourceUnitKey' | 'sourceKind' | 'label' | 'order' | 'wordCount' | 'summary'>>
}

export class AdaptationSourceConflictError extends ProjectCopyDiagnosticError {}

function bounded(value: string): string {
  return value.trim().slice(0, SOURCE_SUMMARY_LIMIT)
}

function orderedOutlineNodes(nodes: OutlineNode[]): OutlineNode[] {
  const byId = new Map(nodes.filter(node => node.id != null).map(node => [node.id!, node]))
  const children = new Map<number | null, OutlineNode[]>()
  for (const node of nodes) {
    const parent = node.parentId != null && byId.has(node.parentId) ? node.parentId : null
    const list = children.get(parent) ?? []
    list.push(node)
    children.set(parent, list)
  }
  for (const list of children.values()) list.sort((a, b) => a.order - b.order || (a.id ?? 0) - (b.id ?? 0))
  const result: OutlineNode[] = []
  const visiting = new Set<number>()
  const visited = new Set<number>()
  const walk = (node: OutlineNode) => {
    if (node.id == null) return
    if (visiting.has(node.id)) throw new ScreenplayMessageErrorV1('msg_7adc26a857')
    if (visited.has(node.id)) return
    visiting.add(node.id)
    result.push(node)
    for (const child of children.get(node.id) ?? []) walk(child)
    visiting.delete(node.id)
    visited.add(node.id)
  }
  for (const root of children.get(null) ?? []) walk(root)
  for (const node of nodes) if (node.id != null && !visited.has(node.id)) walk(node)
  return result
}

function descendantsOf(rootId: number, nodes: OutlineNode[]): Set<number> {
  const root = nodes.find(node => node.id === rootId)
  if (!root) throw new ScreenplayMessageErrorV1('msg_0069119a04')
  const children = new Map<number, OutlineNode[]>()
  for (const node of nodes) {
    if (node.parentId == null) continue
    const list = children.get(node.parentId) ?? []
    list.push(node)
    children.set(node.parentId, list)
  }
  const result = new Set<number>()
  const visiting = new Set<number>()
  const walk = (id: number) => {
    if (visiting.has(id)) throw new ScreenplayMessageErrorV1('msg_7adc26a857')
    if (result.has(id)) return
    visiting.add(id)
    result.add(id)
    for (const child of children.get(id) ?? []) if (child.id != null) walk(child.id)
    visiting.delete(id)
  }
  walk(rootId)
  return result
}

function sourceIdentity(kind: AdaptationSourceUnit['sourceKind'], outlineId: number | null, chapterId: number | null): string {
  if (kind === 'work') return 'work'
  return kind === 'outline-node' ? `outline:${outlineId}` : `chapter:${chapterId}`
}

function existingKeyMap(units: AdaptationSourceUnit[]): Map<string, string> {
  return new Map(units.map(unit => [sourceIdentity(unit.sourceKind, unit.sourceOutlineNodeId, unit.sourceChapterId), unit.sourceUnitKey]))
}

function keyFor(identity: string, existing: Map<string, string>): string {
  return existing.get(identity) ?? `asu_${nanoid(18)}`
}

function assertSelectionShape(selection: AdaptationSourceSelectionV1): void {
  if (selection.mode === 'chapters') {
    if (!selection.chapterIds.length) throw new ScreenplayMessageErrorV1('msg_61f796975c')
    if (new Set(selection.chapterIds).size !== selection.chapterIds.length) throw new ScreenplayMessageErrorV1('msg_b8c04b88fe')
    if (selection.chapterIds.some(id => !Number.isInteger(id) || id <= 0)) throw new ScreenplayMessageErrorV1('msg_7479d8f047')
  }
}

async function hashInsideTransaction(value: unknown): Promise<string> {
  return Dexie.currentTransaction
    ? hashCanonicalValueInTransactionV1(value)
    : hashCanonicalValue(value)
}

export async function resolveAdaptationSourceManifest(input: {
  sourceWork: Work
  selection: AdaptationSourceSelectionV1
  outlines: OutlineNode[]
  chapters: Chapter[]
  storyCores: StoryCore[]
  targetWorkId: number
  adaptationProjectId: number
  manifestVersion: number
  existingUnits?: AdaptationSourceUnit[]
  now?: number
}): Promise<ResolvedSourceManifestV1> {
  assertSelectionShape(input.selection)
  if (effectiveWorkKind(input.sourceWork) !== 'novel') throw new ScreenplayMessageErrorV1('msg_684aa1e780')
  if (!input.sourceWork.id || !input.sourceWork.code) throw new ScreenplayMessageErrorV1('msg_1f5544b913')
  const now = input.now ?? Date.now()
  const existing = existingKeyMap(input.existingUnits ?? [])
  const outlineOrder = orderedOutlineNodes(input.outlines)
  const canonical = resolveCanonicalChapterSequence(input.outlines, input.chapters)
  if (canonical.anomalies.some(issue => issue.kind === 'outline-cycle')) throw new ScreenplayMessageErrorV1('msg_7adc26a857')
  const canonicalChapterIds = canonical.sequence.map(entry => entry.chapter.id).filter((id): id is number => id != null)
  const chapterById = new Map(canonical.sequence.flatMap(entry => entry.chapter.id == null ? [] : [[entry.chapter.id, entry.chapter]]))

  let selectedChapterIds: number[]
  let selectedOutlineIds: Set<number>
  if (input.selection.mode === 'entire-work') {
    selectedChapterIds = canonicalChapterIds
    selectedOutlineIds = new Set(outlineOrder.flatMap(node => node.id == null ? [] : [node.id]))
  } else if (input.selection.mode === 'outline-subtree') {
    selectedOutlineIds = descendantsOf(input.selection.outlineNodeId, input.outlines)
    selectedChapterIds = canonical.sequence
      .filter(entry => entry.outlineNode?.id != null && selectedOutlineIds.has(entry.outlineNode.id))
      .map(entry => entry.chapter.id!)
  } else if (input.selection.mode === 'chapter-range') {
    const startIndex = canonicalChapterIds.indexOf(input.selection.startChapterId)
    const endIndex = canonicalChapterIds.indexOf(input.selection.endChapterId)
    if (startIndex < 0 || endIndex < 0) throw new ScreenplayMessageErrorV1('msg_1f9ea00447')
    if (startIndex > endIndex) throw new ScreenplayMessageErrorV1('msg_2fc8718a0e')
    selectedChapterIds = canonicalChapterIds.slice(startIndex, endIndex + 1)
    selectedOutlineIds = new Set(selectedChapterIds.map(id => chapterById.get(id)!.outlineNodeId))
  } else {
    const requested = new Set(input.selection.chapterIds)
    for (const id of requested) if (!chapterById.has(id)) throw new ScreenplayMessageErrorV1('msg_b1adea074f')
    selectedChapterIds = canonicalChapterIds.filter(id => requested.has(id))
    if (selectedChapterIds.length !== requested.size) throw new ScreenplayMessageErrorV1('msg_5a3c6689df')
    selectedOutlineIds = new Set(selectedChapterIds.map(id => chapterById.get(id)!.outlineNodeId))
  }

  const selectedChapterSet = new Set(selectedChapterIds)
  const units: AdaptationSourceUnit[] = []
  const workIdentity = sourceIdentity('work', null, null)
  const storyCorePayload = input.storyCores.map(core => ({
    logline: core.logline ?? '',
    theme: core.theme ?? '',
    coreConflict: core.centralConflict ?? '',
  }))
  units.push({
    projectId: input.sourceWork.projectId,
    workId: input.targetWorkId,
    adaptationProjectId: input.adaptationProjectId,
    manifestVersion: input.manifestVersion,
    sourceKind: 'work',
    sourceOutlineNodeId: null,
    sourceChapterId: null,
    sourceUnitKey: keyFor(workIdentity, existing),
    order: 0,
    label: input.sourceWork.title,
    contentHash: await hashInsideTransaction({
      title: input.sourceWork.title,
      description: input.sourceWork.description,
      genres: input.sourceWork.genres,
      storyCore: storyCorePayload,
    }),
    summary: bounded(input.sourceWork.description || storyCorePayload.map(core => core.logline).filter(Boolean).join('；')),
    wordCount: 0,
    sourceUpdatedAt: input.sourceWork.updatedAt,
    createdAt: now,
  })

  let order = 1
  let writtenChapterCount = 0
  let totalWordCount = 0
  let outlineOnlyUnitCount = 0
  let hasOutlineContent = false
  for (const outline of outlineOrder) {
    if (outline.id == null || !selectedOutlineIds.has(outline.id)) continue
    const outlineIdentity = sourceIdentity('outline-node', outline.id, null)
    units.push({
      projectId: input.sourceWork.projectId,
      workId: input.targetWorkId,
      adaptationProjectId: input.adaptationProjectId,
      manifestVersion: input.manifestVersion,
      sourceKind: 'outline-node',
      sourceOutlineNodeId: outline.id,
      sourceChapterId: null,
      sourceUnitKey: keyFor(outlineIdentity, existing),
      order: order++,
      label: outline.title,
      contentHash: await hashInsideTransaction({ type: outline.type, title: outline.title, summary: outline.summary, order: outline.order }),
      summary: bounded(outline.summary),
      wordCount: 0,
      sourceUpdatedAt: outline.updatedAt,
      createdAt: now,
    })
    if (outline.summary.trim()) hasOutlineContent = true
    const chapter = canonical.sequence.find(entry => entry.outlineNode?.id === outline.id)?.chapter
    if (!chapter?.id || !selectedChapterSet.has(chapter.id)) {
      outlineOnlyUnitCount += 1
      continue
    }
    const plain = htmlToPlainText(chapter.content || '').trim()
    const wordCount = countWords(plain)
    if (wordCount > 0) writtenChapterCount += 1
    else outlineOnlyUnitCount += 1
    totalWordCount += wordCount
    const chapterIdentity = sourceIdentity('chapter', null, chapter.id)
    units.push({
      projectId: input.sourceWork.projectId,
      workId: input.targetWorkId,
      adaptationProjectId: input.adaptationProjectId,
      manifestVersion: input.manifestVersion,
      sourceKind: 'chapter',
      sourceOutlineNodeId: null,
      sourceChapterId: chapter.id,
      sourceUnitKey: keyFor(chapterIdentity, existing),
      order: order++,
      label: chapter.title,
      contentHash: await hashInsideTransaction({ title: chapter.title, content: plain, summary: chapter.summary ?? '' }),
      summary: bounded(chapter.summary || plain),
      wordCount,
      sourceUpdatedAt: chapter.updatedAt,
      createdAt: now,
    })
  }

  if (writtenChapterCount === 0 && !hasOutlineContent) throw new ScreenplayMessageErrorV1('msg_aafb7a3eb4')
  const manifestHash = await hashInsideTransaction({
    schemaVersion: SOURCE_MANIFEST_SCHEMA_VERSION,
    sourceWorkStableCode: input.sourceWork.code,
    selectionMode: input.selection.mode,
    units: units.map(unit => ({
      sourceUnitKey: unit.sourceUnitKey,
      sourceKind: unit.sourceKind,
      contentHash: unit.contentHash,
      order: unit.order,
    })),
  })
  return {
    units,
    manifestHash,
    coverage: writtenChapterCount > 0 ? 'full-text' : 'outline-only',
    writtenChapterCount,
    totalWordCount,
    outlineOnlyUnitCount,
  }
}

async function readSourceRows(scope: WorkspaceScope, transaction?: Transaction): Promise<{ outlines: OutlineNode[]; chapters: Chapter[]; storyCores: StoryCore[] }> {
  const read = <T>(table: 'outlineNodes' | 'chapters' | 'storyCores') => transaction
    ? readOwnedRowsInTransactionV1<T>(transaction, scope, table, { owner: 'work' })
    : readOwnedRows<T>(scope, table, { owner: 'work' })
  const [outlines, chapters, storyCores] = await Promise.all([
    read<OutlineNode>('outlineNodes'), read<Chapter>('chapters'), read<StoryCore>('storyCores'),
  ])
  return { outlines, chapters, storyCores }
}

/** Brief confirmation reads this complete source view in the caller's native
 * transaction. Run owners add their existing ledger stores to this closure. */
export function adaptationBriefTransactionTablesV1() {
  return scopeTransactionTables(db.adaptationProjects, db.adaptationSourceUnits,
    db.outlineNodes, db.chapters, db.storyCores)
}

async function requireSourceNovelScope(sourceScope: WorkspaceScope): Promise<{ scope: WorkspaceScope; sourceWork: Work; rows: Awaited<ReturnType<typeof readSourceRows>> }> {
  const scope = await resolveScope({ scope: sourceScope })
  const sourceWork = await db.works.get(scope.workId)
  if (!sourceWork || sourceWork.projectId !== scope.projectId || sourceWork.worldId !== scope.worldId || effectiveWorkKind(sourceWork) !== 'novel') {
    throw new ScreenplayMessageErrorV1('msg_fb596491f1')
  }
  return { scope, sourceWork, rows: await readSourceRows(scope) }
}

export async function listAdaptationSourceOptions(sourceScope: WorkspaceScope): Promise<AdaptationSourceOptionCatalogV1> {
  const { sourceWork, rows } = await requireSourceNovelScope(sourceScope)
  const canonical = resolveCanonicalChapterSequence(rows.outlines, rows.chapters)
  if (canonical.anomalies.some(issue => issue.kind === 'outline-cycle')) throw new ScreenplayMessageErrorV1('msg_7adc26a857')
  return {
    workTitle: sourceWork.title,
    outlines: orderedOutlineNodes(rows.outlines).flatMap(node => node.id == null ? [] : [{
      id: node.id,
      parentId: node.parentId,
      type: node.type,
      title: node.title,
      order: node.order,
    }]),
    chapters: canonical.sequence.flatMap((entry, index) => entry.chapter.id == null ? [] : [{
      id: entry.chapter.id,
      outlineNodeId: entry.chapter.outlineNodeId,
      title: entry.chapter.title,
      order: index,
      wordCount: countWords(htmlToPlainText(entry.chapter.content || '')),
    }]),
  }
}

export async function previewAdaptationSourceSelection(input: {
  sourceScope: WorkspaceScope
  selection: AdaptationSourceSelectionV1
}): Promise<AdaptationSourceSelectionPreviewV1> {
  const { sourceWork, rows } = await requireSourceNovelScope(input.sourceScope)
  const resolved = await resolveAdaptationSourceManifest({
    sourceWork,
    selection: input.selection,
    ...rows,
    targetWorkId: sourceWork.id!,
    adaptationProjectId: 0,
    manifestVersion: 1,
    now: 0,
  })
  return {
    selectionHash: await sourceSelectionHash(sourceWork, input.selection, resolved.units),
    coverage: resolved.coverage,
    writtenChapterCount: resolved.writtenChapterCount,
    totalWordCount: resolved.totalWordCount,
    outlineOnlyUnitCount: resolved.outlineOnlyUnitCount,
    units: resolved.units.map(({ sourceUnitKey, sourceKind, label, order, wordCount, summary }) => ({ sourceUnitKey, sourceKind, label, order, wordCount, summary })),
  }
}

/** Source confirmation belongs to the current novel and selected content,
 * before the adaptation assigns its own stable source-unit identifiers. */
function sourceSelectionHash(work: Work, selection: AdaptationSourceSelectionV1, units: AdaptationSourceUnit[]) {
  return hashInsideTransaction({
    version: 1, workCode: work.code, mode: selection.mode,
    units: units.map(({ sourceKind, sourceChapterId, sourceOutlineNodeId, contentHash, order }) =>
      ({ sourceKind, sourceChapterId, sourceOutlineNodeId, contentHash, order })),
  })
}

function selectionRootFields(selection: AdaptationSourceSelectionV1): Pick<AdaptationProject, 'sourceSelectionMode' | 'sourceOutlineRootId' | 'sourceStartChapterId' | 'sourceEndChapterId'> {
  return {
    sourceSelectionMode: selection.mode,
    sourceOutlineRootId: selection.mode === 'outline-subtree' ? selection.outlineNodeId : null,
    sourceStartChapterId: selection.mode === 'chapter-range' ? selection.startChapterId : null,
    sourceEndChapterId: selection.mode === 'chapter-range' ? selection.endChapterId : null,
  }
}

export function adaptationCreationTransactionTablesV1(...tables: Table[]) {
  return scopeTransactionTables(db.outlineNodes, db.chapters, db.storyCores, db.adaptationProjects, db.adaptationSourceUnits, db.motionDramaProductions, ...tables)
}

type AdaptationCreationResult = {
  adaptation: AdaptationProject
  targetWork: Work
  scope: WorkspaceScope
  sourceStats: Pick<ResolvedSourceManifestV1, 'coverage' | 'writtenChapterCount' | 'totalWordCount' | 'outlineOnlyUnitCount'>
}

export async function createAdaptation(input: CreateAdaptationInput, options: {
  expectedSourceHash?: string
  targetWorkCode?: string
  keepSourceActive?: boolean
  authority?: {
    tables: Table[]
    assertBeforeChange: (transaction: Transaction) => Promise<void>
    record: (result: AdaptationCreationResult, transaction: Transaction) => Promise<void>
  }
} = {}): Promise<AdaptationCreationResult> {
  input = structuredClone(input)
  const { expectedSourceHash, targetWorkCode, keepSourceActive, authority } = options
  if (targetWorkCode !== undefined && !isWorkCode(targetWorkCode)) throw new SfProjectCopyError('/source_d1b43663a2c6f6dc044ce5ba', '[adaptation] 目标 Work 编号无效')
  const locale = input.locale ?? 'zh-CN'
  if (input.medium === 'screenplay') assertScreenplayTargetSpecV1(input.targetSpec)
  else if (input.medium === 'comic') assertComicTargetSpecV1(input.targetSpec)
  else assertMotionDramaTargetSpecV1(input.targetSpec)
  const sourceScope = await resolveScope({ scope: input.sourceScope })
  if (sourceScope.workId !== input.sourceWorkId) throw new ScreenplayMessageErrorV1('msg_a90412f540')
  const now = Date.now()
  return db.transaction('rw', adaptationCreationTransactionTablesV1(...(authority?.tables ?? [])), async transaction => {
    const projects = transaction.table<Project, number>(db.projects.name)
    const worlds = transaction.table<World, number>(db.worlds.name)
    const works = transaction.table<Work, number>(db.works.name)
    const adaptations = transaction.table<AdaptationProject, number>(db.adaptationProjects.name)
    const sourceUnits = transaction.table<AdaptationSourceUnit, number>(db.adaptationSourceUnits.name)
    const [project, world, sourceWork] = await Promise.all([
      projects.get(sourceScope.projectId),
      worlds.get(sourceScope.worldId),
      works.get(sourceScope.workId),
    ])
    if (!project || !world || !sourceWork || sourceWork.projectId !== project.id || sourceWork.worldId !== world.id) throw new ScreenplayMessageErrorV1('msg_683ff36aef')
    if (effectiveWorkKind(sourceWork) !== 'novel') throw new ScreenplayMessageErrorV1('msg_684aa1e780')
    if (authority) await Dexie.waitFor(authority.assertBeforeChange(transaction))
    if (targetWorkCode !== undefined && await works.where('[projectId+code]').equals([project.id!, targetWorkCode]).count()) {
      throw new AdaptationSourceConflictError(new ProjectCopyText('/source_f680a72fedea7beaafc8287e', '[adaptation] 目标 Work 编号已被使用'))
    }
    const rows = await Dexie.Promise.resolve(readSourceRows(sourceScope, transaction))
    const targetWorkRow = buildWorkRecord({
      projectId: project.id!,
      worldId: world.id!,
      fallback: sourceWork,
      create: {
        title: input.title,
        description: screenplayDiagnosticTextV1(locale,'msg_1b7e49e3fa',{p0:sourceWork.title}),
        genres: sourceWork.genres,
        status: 'drafting',
        targetWordCount: 0,
        kind: input.medium,
        novelProfile: null,
      },
      now,
    })
    if (targetWorkCode !== undefined) targetWorkRow.code = targetWorkCode
    const targetWorkId = await works.add(targetWorkRow)
    const targetScope = { projectId: project.id!, worldId: world.id!, workId: targetWorkId }
    const rootSeed = stampNewRecord(targetScope, 'adaptationProjects', {
      projectId: project.id!,
      worldId: world.id!,
      workId: targetWorkId,
      sourceWorkId: sourceWork.id!,
      lineageMode: 'linked' as const,
      status: 'source-frozen' as const,
      ...selectionRootFields(input.sourceSelection),
      sourceCoverage: 'outline-only' as const,
      medium: input.medium,
      targetSpec: structuredClone(input.targetSpec),
      visualBibleSourceManifestVersion: null,
      visualBible: null,
      brief: null,
      plan: null,
      activeSourceManifestVersion: 1,
      activeSourceManifestHash: '0'.repeat(64),
      briefSourceManifestVersion: null,
      planSourceManifestVersion: null,
      revision: 1,
      createdAt: now,
      updatedAt: now,
    } as AdaptationProject, { owner: 'work' })
    const adaptationProjectId = await adaptations.add(rootSeed)
    // Keep the caller's write transaction alive while a large selection is hashed chapter by chapter.
    const manifest = await Dexie.waitFor(resolveAdaptationSourceManifest({
      sourceWork,
      selection: input.sourceSelection,
      ...rows,
      targetWorkId,
      adaptationProjectId,
      manifestVersion: 1,
      now,
    }))
    if (expectedSourceHash !== undefined && await sourceSelectionHash(sourceWork, input.sourceSelection, manifest.units) !== expectedSourceHash) {
      throw new AdaptationSourceConflictError(new ProjectCopyText('/source_6285f600662491e0dac6e320', '[adaptation] 已选来源发生变化，请重新预览和确认'))
    }
    const root = { ...rootSeed, id: adaptationProjectId, sourceCoverage: manifest.coverage, activeSourceManifestHash: manifest.manifestHash } as AdaptationProject
    const targetWork = { ...targetWorkRow, id: targetWorkId }
    assertAdaptationProjectInvariant(root, targetWork, sourceWork)
    await adaptations.update(adaptationProjectId, {
      sourceCoverage: manifest.coverage,
      activeSourceManifestHash: manifest.manifestHash,
    })
    await sourceUnits.bulkAdd(manifest.units.map(unit => stampNewRecord(targetScope, 'adaptationSourceUnits', unit, { owner: 'work' })))
    if (input.medium === 'motion-drama') {
      const production: MotionDramaProductionV1 = stampNewRecord(targetScope, 'motionDramaProductions', {
        projectId: project.id!,
        worldId: world.id!,
        workId: targetWorkId,
        adaptationProjectId,
        phase: 'source',
        activeSeriesBibleVersion: null,
        currentEpisodeNumber: 1,
        currentReleaseId: null,
        revision: 1,
        createdAt: now,
        updatedAt: now,
      }, { owner: 'work' })
      await transaction.table<MotionDramaProductionV1, number>(db.motionDramaProductions.name).add(production)
    }
    if (!keepSourceActive) {
      await projects.update(project.id!, { activeWorldId: world.id!, activeWorkId: targetWork.id!, updatedAt: now })
    }
    const result: AdaptationCreationResult = {
      adaptation: root,
      targetWork,
      scope: targetScope,
      sourceStats: {
        coverage: manifest.coverage,
        writtenChapterCount: manifest.writtenChapterCount,
        totalWordCount: manifest.totalWordCount,
        outlineOnlyUnitCount: manifest.outlineOnlyUnitCount,
      },
    }
    if (authority) await Dexie.waitFor(authority.record(result, transaction))
    return result
  })
}

export async function getAdaptationForWork(workId: number): Promise<AdaptationProject | null> {
  return (await db.adaptationProjects.where('workId').equals(workId).first()) ?? null
}

export async function listActiveSourceUnits(adaptationProjectId: number): Promise<AdaptationSourceUnit[]> {
  const root = await db.adaptationProjects.get(adaptationProjectId)
  if (!root) throw new ScreenplayMessageErrorV1('msg_3315d45f12')
  return db.adaptationSourceUnits
    .where('[adaptationProjectId+manifestVersion]')
    .equals([adaptationProjectId, root.activeSourceManifestVersion])
    .sortBy('order')
}

/**
 * Read only the immutable-manifest units explicitly authorized by a Run.
 * Numeric source IDs never come from the caller: they are resolved through the
 * target AdaptationProject and its frozen SourceUnits. Every unit is re-hashed
 * immediately before delivery so changed source text cannot leak through an old
 * manifest receipt.
 */
export async function readAdaptationSourceContent(input: {
  locale?: LangCode
  targetScope: WorkspaceScope
  adaptationProjectId: number
  manifestVersion: number
  sourceUnitKeys: string[]
}): Promise<AdaptationSourceContentSliceV1> {
  const preparing=screenplayContextTranslatorV1(input.locale??'zh-CN')
  const native=await (Dexie.currentTransaction?Dexie.waitFor(preparing):preparing)
  const scope = await resolveScope({ scope: input.targetScope })
  const root = await db.adaptationProjects.get(input.adaptationProjectId)
  if (!root || root.projectId !== scope.projectId || root.worldId !== scope.worldId || root.workId !== scope.workId) {
    throw new ScreenplayMessageErrorV1('msg_9083590c0d')
  }
  if (!Number.isInteger(input.manifestVersion) || input.manifestVersion < 1) throw new ScreenplayMessageErrorV1('msg_b45e632914')
  if (!input.sourceUnitKeys.length || input.sourceUnitKeys.length > 64) throw new ScreenplayMessageErrorV1('msg_9bcea0e46b')
  if (new Set(input.sourceUnitKeys).size !== input.sourceUnitKeys.length) throw new ScreenplayMessageErrorV1('msg_4dd2a88062')
  if (input.sourceUnitKeys.some(key => !/^asu_[A-Za-z0-9_-]{8,64}$/.test(key))) throw new ScreenplayMessageErrorV1('msg_6f6fe473e0')
  if (root.lineageMode !== 'linked' || root.sourceWorkId == null) throw new ScreenplayMessageErrorV1('msg_502282ec5f')
  const sourceWork = await db.works.get(root.sourceWorkId)
  if (!sourceWork || sourceWork.projectId !== root.projectId || sourceWork.worldId !== root.worldId || effectiveWorkKind(sourceWork) !== 'novel') {
    throw new ScreenplayMessageErrorV1('msg_32b1f28204')
  }
  const frozen = await db.adaptationSourceUnits
    .where('[adaptationProjectId+manifestVersion]')
    .equals([root.id!, input.manifestVersion])
    .sortBy('order')
  const byKey = new Map(frozen.map(unit => [unit.sourceUnitKey, unit]))
  const requested = input.sourceUnitKeys.map(key => {
    const unit = byKey.get(key)
    if (!unit) throw new ScreenplayMessageErrorV1('msg_f2828019a7', { p0: String(key) })
    return unit
  })
  const sourceScope = { projectId: root.projectId, worldId: root.worldId, workId: sourceWork.id! }
  const storyCores = requested.some(unit => unit.sourceKind === 'work')
    ? await readOwnedRows<StoryCore>(sourceScope, 'storyCores', { owner: 'work' })
    : []
  const result: AdaptationSourceContentSliceV1['units'] = []
  for (const unit of requested) {
    let content = ''
    let payload: unknown
    if (unit.sourceKind === 'work') {
      const storyCore = storyCores.map(core => ({
        logline: core.logline ?? '',
        theme: core.theme ?? '',
        coreConflict: core.centralConflict ?? '',
      }))
      content = [
        native('sourceWork', {p0:sourceWork.title}),
        sourceWork.description ? native('sourceDescription', {p0:sourceWork.description}) : '',
        ...storyCore.map(core => native('sourceCore', {p0:core.logline,p1:core.theme,p2:core.coreConflict})),
      ].filter(Boolean).join('\n')
      payload = { title: sourceWork.title, description: sourceWork.description, genres: sourceWork.genres, storyCore }
    } else if (unit.sourceKind === 'outline-node') {
      if (unit.sourceOutlineNodeId == null) throw new ScreenplayMessageErrorV1('msg_9ac862ca21', { p0: String(unit.sourceUnitKey) })
      const outline = await db.outlineNodes.get(unit.sourceOutlineNodeId)
      if (!outline || !await assertRecordInScope(sourceScope, 'outlineNodes', outline, { owner: 'work' })) throw new ScreenplayMessageErrorV1('msg_a72d84e192', { p0: String(unit.sourceUnitKey) })
      content = `${outline.title}\n${outline.summary}`.trim()
      payload = { type: outline.type, title: outline.title, summary: outline.summary, order: outline.order }
    } else {
      if (unit.sourceChapterId == null) throw new ScreenplayMessageErrorV1('msg_0bc85a2e6e', { p0: String(unit.sourceUnitKey) })
      const chapter = await db.chapters.get(unit.sourceChapterId)
      if (!chapter || !await assertRecordInScope(sourceScope, 'chapters', chapter, { owner: 'work' })) throw new ScreenplayMessageErrorV1('msg_86eb510228', { p0: String(unit.sourceUnitKey) })
      const plain = htmlToPlainText(chapter.content || '').trim()
      content = [native('sourceChapter', {p0:chapter.title}), chapter.summary ? native('sourceSummary', {p0:chapter.summary}) : '', native('sourceBody'), plain].filter(Boolean).join('\n')
      payload = { title: chapter.title, content: plain, summary: chapter.summary ?? '' }
    }
    const actualHash = await hashCanonicalValue(payload)
    if (actualHash !== unit.contentHash) throw new ScreenplayMessageErrorV1('msg_96d108b47e', { p0: String(unit.label) })
    result.push({
      sourceUnitKey: unit.sourceUnitKey,
      sourceKind: unit.sourceKind,
      label: unit.label,
      content,
      contentHash: actualHash,
      wordCount: unit.wordCount,
    })
  }
  return {
    adaptationProjectId: root.id!,
    manifestVersion: input.manifestVersion,
    sourceManifestHash: root.activeSourceManifestVersion === input.manifestVersion ? root.activeSourceManifestHash : await hashCanonicalValue({
      schemaVersion: SOURCE_MANIFEST_SCHEMA_VERSION,
      sourceWorkStableCode: sourceWork.code,
      selectionMode: root.sourceSelectionMode,
      units: frozen.map(unit => ({ sourceUnitKey: unit.sourceUnitKey, sourceKind: unit.sourceKind, contentHash: unit.contentHash, order: unit.order })),
    }),
    units: result,
  }
}

function selectionFromRoot(root: AdaptationProject, activeUnits: AdaptationSourceUnit[]): AdaptationSourceSelectionV1 | null {
  if (root.sourceSelectionMode === 'entire-work') return { mode: 'entire-work' }
  if (root.sourceSelectionMode === 'outline-subtree') return root.sourceOutlineRootId == null ? null : { mode: 'outline-subtree', outlineNodeId: root.sourceOutlineRootId }
  if (root.sourceSelectionMode === 'chapter-range') return root.sourceStartChapterId == null || root.sourceEndChapterId == null
    ? null
    : { mode: 'chapter-range', startChapterId: root.sourceStartChapterId, endChapterId: root.sourceEndChapterId }
  const chapterIds = activeUnits.filter(unit => unit.sourceKind === 'chapter').map(unit => unit.sourceChapterId)
  return chapterIds.some(id => id == null) ? null : { mode: 'chapters', chapterIds: chapterIds as number[] }
}

function compareManifests(stored: AdaptationSourceUnit[], current: AdaptationSourceUnit[]): AdaptationFreshnessReport['changes'] {
  const before = new Map(stored.map(unit => [unit.sourceUnitKey, unit]))
  const after = new Map(current.map(unit => [unit.sourceUnitKey, unit]))
  const changes: AdaptationFreshnessReport['changes'] = []
  for (const unit of stored) {
    const next = after.get(unit.sourceUnitKey)
    if (!next) changes.push({ sourceUnitKey: unit.sourceUnitKey, kind: 'removed', label: unit.label })
    else if (next.contentHash !== unit.contentHash) changes.push({ sourceUnitKey: unit.sourceUnitKey, kind: 'changed', label: unit.label })
    else if (next.order !== unit.order) changes.push({ sourceUnitKey: unit.sourceUnitKey, kind: 'reordered', label: unit.label })
  }
  for (const unit of current) if (!before.has(unit.sourceUnitKey)) changes.push({ sourceUnitKey: unit.sourceUnitKey, kind: 'added', label: unit.label })
  return changes
}

export async function inspectAdaptationFreshness(adaptationProjectId: number): Promise<AdaptationFreshnessReport> {
  const root = await db.adaptationProjects.get(adaptationProjectId)
  if (!root) throw new ScreenplayMessageErrorV1('msg_3315d45f12')
  if (root.lineageMode === 'detached') return { status: 'detached', activeManifestVersion: root.activeSourceManifestVersion, storedHash: root.activeSourceManifestHash, currentHash: null, changes: [] }
  const activeUnits = await listActiveSourceUnits(adaptationProjectId)
  if (root.sourceWorkId == null) return { status: 'missing', activeManifestVersion: root.activeSourceManifestVersion, storedHash: root.activeSourceManifestHash, currentHash: null, changes: [{ sourceUnitKey: 'work', kind: 'missing', label: getProjectCopy().text('/source_fe499ebad9345a93aacb5732') }] }
  const sourceWork = await db.works.get(root.sourceWorkId)
  if (!sourceWork || effectiveWorkKind(sourceWork) !== 'novel' || sourceWork.projectId !== root.projectId || sourceWork.worldId !== root.worldId) {
    return { status: 'missing', activeManifestVersion: root.activeSourceManifestVersion, storedHash: root.activeSourceManifestHash, currentHash: null, changes: [{ sourceUnitKey: 'work', kind: 'missing', label: getProjectCopy().text('/source_f667a57c4ef8d2de260b3d41') }] }
  }
  const selection = selectionFromRoot(root, activeUnits)
  if (!selection) {
    return {
      status: 'missing', activeManifestVersion: root.activeSourceManifestVersion, storedHash: root.activeSourceManifestHash, currentHash: null,
      changes: activeUnits.filter(unit => unit.sourceKind !== 'work' && unit.sourceOutlineNodeId == null && unit.sourceChapterId == null).map(unit => ({ sourceUnitKey: unit.sourceUnitKey, kind: 'missing' as const, label: unit.label })),
    }
  }
  const scope = { projectId: root.projectId, worldId: root.worldId, workId: sourceWork.id! }
  const rows = await readSourceRows(scope)
  try {
    const current = await resolveAdaptationSourceManifest({
      sourceWork,
      selection,
      ...rows,
      targetWorkId: root.workId,
      adaptationProjectId: root.id!,
      manifestVersion: root.activeSourceManifestVersion,
      existingUnits: activeUnits,
      now: Date.now(),
    })
    const changes = compareManifests(activeUnits, current.units)
    return {
      status: current.manifestHash === root.activeSourceManifestHash && changes.length === 0 ? 'unchanged' : 'changed',
      activeManifestVersion: root.activeSourceManifestVersion,
      storedHash: root.activeSourceManifestHash,
      currentHash: current.manifestHash,
      currentSelectionHash: await sourceSelectionHash(sourceWork, selection, current.units),
      changes,
    }
  } catch (error) {
    return {
      status: 'missing', activeManifestVersion: root.activeSourceManifestVersion, storedHash: root.activeSourceManifestHash, currentHash: null,
      changes: [{ sourceUnitKey: 'selection', kind: 'missing', label: error instanceof Error ? error.message : getProjectCopy().text('/source_552b8d09287ff3abeccb76d7') }],
    }
  }
}

export async function resyncAdaptationSource(input: {
  adaptationProjectId: number
  expectedRevision: number
  expectedSelectionHash?: string
  /** Product-owned draft tables that must join the source-version CAS transaction. */
  additionalTransactionTables?: readonly Table<any, any>[]
  /** Product cleanup performed atomically before the new source manifest becomes active. */
  beforeSourceCommit?: (context: { root: AdaptationProject; nextManifestVersion: number }, transaction: Transaction) => Promise<void>
  assertCommitAuthority?: (next: AdaptationProject, transaction: Transaction) => Promise<void>
}): Promise<AdaptationProject> {
  return db.transaction('rw', scopeTransactionTables(
    db.outlineNodes,
    db.chapters,
    db.storyCores,
    db.adaptationProjects,
    db.adaptationSourceUnits,
    ...(input.additionalTransactionTables ?? []),
  ), async transaction => {
    const adaptations = transaction.table<AdaptationProject, number>(db.adaptationProjects.name)
    const units = transaction.table<AdaptationSourceUnit, number>(db.adaptationSourceUnits.name)
    const root = await adaptations.get(input.adaptationProjectId)
    if (!root) throw new ScreenplayMessageErrorV1('msg_3315d45f12')
    if (root.revision !== input.expectedRevision) throw new ScreenplayMessageErrorV1('msg_499215388a')
    if (root.status === 'complete') throw new ScreenplayMessageErrorV1('msg_79e58dfd53')
    if (root.lineageMode !== 'linked' || root.sourceWorkId == null) throw new ScreenplayMessageErrorV1('msg_0bd5a88c68')
    const sourceWork = await db.works.get(root.sourceWorkId)
    if (!sourceWork || sourceWork.projectId !== root.projectId || sourceWork.worldId !== root.worldId || effectiveWorkKind(sourceWork) !== 'novel') throw new ScreenplayMessageErrorV1('msg_32b1f28204')
    const activeUnits = await units.where('[adaptationProjectId+manifestVersion]').equals([root.id!, root.activeSourceManifestVersion]).sortBy('order')
    const selection = selectionFromRoot(root, activeUnits)
    if (!selection) throw new ScreenplayMessageErrorV1('msg_f67646d1d4')
    const rows = await readSourceRows({ projectId: root.projectId, worldId: root.worldId, workId: sourceWork.id! })
    const nextVersion = root.activeSourceManifestVersion + 1
    const now = Date.now()
    // Keep the caller's write transaction alive while a large selection is hashed chapter by chapter.
    const manifest = await Dexie.waitFor(resolveAdaptationSourceManifest({
      sourceWork,
      selection,
      ...rows,
      targetWorkId: root.workId,
      adaptationProjectId: root.id!,
      manifestVersion: nextVersion,
      existingUnits: activeUnits,
      now,
    }))
    if (manifest.manifestHash === root.activeSourceManifestHash) throw new ScreenplayMessageErrorV1('msg_3320e62416')
    if (input.expectedSelectionHash && await sourceSelectionHash(sourceWork, selection, manifest.units) !== input.expectedSelectionHash) {
      throw new AdaptationSourceConflictError(new ProjectCopyText('/source_aa2c54995fbe966c13da66ef', '[adaptation] 作者批准的原著选择已变化'))
    }
    await input.beforeSourceCommit?.({ root, nextManifestVersion: nextVersion }, transaction)
    const targetScope = { projectId: root.projectId, worldId: root.worldId, workId: root.workId }
    await units.bulkAdd(manifest.units.map(unit => stampNewRecord(targetScope, 'adaptationSourceUnits', unit, { owner: 'work' })))
    const next: AdaptationProject = {
      ...root,
      sourceCoverage: manifest.coverage,
      activeSourceManifestVersion: nextVersion,
      activeSourceManifestHash: manifest.manifestHash,
      status: 'brief-review',
      revision: root.revision + 1,
      updatedAt: now,
    }
    await adaptations.update(root.id!, {
      sourceCoverage: next.sourceCoverage,
      activeSourceManifestVersion: nextVersion,
      activeSourceManifestHash: next.activeSourceManifestHash,
      status: next.status,
      revision: next.revision,
      updatedAt: now,
    })
    await input.assertCommitAuthority?.(next, transaction)
    return next
  })
}

function applyAdaptationBriefDraft(root: AdaptationProject, brief: NonNullable<AdaptationProject['brief']>): AdaptationProject {
  return {
    ...root,
    brief: structuredClone(brief),
    ...(root.medium === 'comic' ? { planSourceManifestVersion: null } : {}),
    briefSourceManifestVersion: null,
    status: 'brief-review',
  }
}

function applyAdaptationBriefConfirmation(root: AdaptationProject): AdaptationProject {
  if (!root.brief) throw new SfProjectCopyError("/source_06363a7f0883b59947f579a7", '[adaptation] 请先保存 Brief')
  assertAdaptationBriefV1(root.brief)
  return { ...root, briefSourceManifestVersion: root.activeSourceManifestVersion, status: 'planning' }
}

async function assertFreshAdaptationBrief(adaptationProjectId: number) {
  const freshness = await inspectAdaptationFreshness(adaptationProjectId)
  if (freshness.status !== 'unchanged') throw new SfProjectCopyError("/source_d5657496a091b44a5215039c", '[adaptation] 来源已变化或缺失，不能确认 Brief')
}

export async function saveAdaptationBriefDraft(input: { adaptationProjectId: number; brief: AdaptationProject['brief']; expectedRevision: number }): Promise<AdaptationProject> {
  const { brief } = input
  if (!brief) throw new SfProjectCopyError("/source_a01c0e629c7a2ba9afd75630", '[adaptation] Brief 不能为空')
  assertAdaptationBriefV1(brief)
  return updateAdaptationRootContent(input.adaptationProjectId, input.expectedRevision, root => applyAdaptationBriefDraft(root, brief))
}

export async function confirmAdaptationBrief(input: { adaptationProjectId: number; expectedRevision: number }): Promise<AdaptationProject> {
  await assertFreshAdaptationBrief(input.adaptationProjectId)
  return updateAdaptationRootContent(input.adaptationProjectId, input.expectedRevision, applyAdaptationBriefConfirmation)
}

/** Save and confirm exact author text together when a caller needs one commit receipt. */
export async function confirmAuthoredAdaptationBriefV1(input: { scope: WorkspaceScope; adaptationProjectId: number;
  expectedRevision: number; brief: NonNullable<AdaptationProject['brief']>; commitTables?: Table[];
  assertBeforeChange?: (transaction: Transaction) => Promise<void>;
  assertCommitAuthority?: (transaction: Transaction) => Promise<void> }): Promise<AdaptationProject> {
  assertAdaptationBriefV1(input.brief)
  return db.transaction('rw', scopeTransactionTables(...adaptationBriefTransactionTablesV1(), ...input.commitTables ?? []), async transaction => {
    const current = await db.adaptationProjects.get(input.adaptationProjectId)
    const { scope } = input
    if (!current || current.projectId !== scope.projectId || current.worldId !== scope.worldId || current.workId !== scope.workId
      || current.status === 'complete' || current.revision !== input.expectedRevision) throw new SfProjectCopyError('/source_307f72e9a26f9f2e773ebfa3', '[adaptation] 当前改编 Brief 不可编辑')
    await input.assertBeforeChange?.(transaction)
    await Dexie.waitFor(assertFreshAdaptationBrief(input.adaptationProjectId))
    const draft = await putAdaptationRootContent(current, applyAdaptationBriefDraft(current, input.brief))
    const confirmed = await putAdaptationRootContent(draft, applyAdaptationBriefConfirmation(draft))
    await input.assertCommitAuthority?.(transaction)
    return confirmed
  })
}

export async function saveAdaptationPlanDraft(input: { adaptationProjectId: number; plan: AdaptationProject['plan']; expectedRevision: number }): Promise<AdaptationProject> {
  if (!input.plan) throw new ScreenplayMessageErrorV1('msg_95c8a19ab0')
  assertAdaptationPlanV1(input.plan)
  return updateAdaptationRootContent(input.adaptationProjectId, input.expectedRevision, root => {
    if (root.briefSourceManifestVersion !== root.activeSourceManifestVersion) throw new ScreenplayMessageErrorV1('msg_fc8477f667')
    return { ...root, plan: structuredClone(input.plan), planSourceManifestVersion: null, status: 'planning' }
  })
}

export async function confirmAdaptationPlan(input: { adaptationProjectId: number; expectedRevision: number }): Promise<AdaptationProject> {
  const freshness = await inspectAdaptationFreshness(input.adaptationProjectId)
  if (freshness.status !== 'unchanged') throw new ScreenplayMessageErrorV1('msg_f44360d5f9')
  return updateAdaptationRootContent(input.adaptationProjectId, input.expectedRevision, root => {
    if (!root.plan) throw new ScreenplayMessageErrorV1('msg_a9c671ace2')
    assertAdaptationPlanV1(root.plan)
    return { ...root, planSourceManifestVersion: root.activeSourceManifestVersion, status: 'planning' }
  })
}

export async function confirmComicVisualBible(input: { adaptationProjectId: number; visualBible: ComicGlobalVisualBibleV1; expectedRevision: number }): Promise<AdaptationProject> {
  return updateAdaptationRootContent(input.adaptationProjectId, input.expectedRevision, root => {
    if (root.medium !== 'comic') throw new ScreenplayMessageErrorV1('msg_cc7cc0e26a')
    assertComicGlobalVisualBibleV1(input.visualBible)
    if (JSON.stringify(input.visualBible).length > 64_000) throw new ScreenplayMessageErrorV1('msg_f0ac809724')
    return { ...root, visualBible: structuredClone(input.visualBible), visualBibleSourceManifestVersion: root.activeSourceManifestVersion }
  })
}

export async function startAdaptationProduction(input: { adaptationProjectId: number; expectedRevision: number;
  recordStart?: (next: AdaptationProject) => Promise<void> }): Promise<AdaptationProject> {
  const freshness = await inspectAdaptationFreshness(input.adaptationProjectId)
  if (freshness.status !== 'unchanged') throw new ScreenplayMessageErrorV1('msg_8457727dab')
  return updateAdaptationRootContent(input.adaptationProjectId, input.expectedRevision, root => {
    if (root.briefSourceManifestVersion !== root.activeSourceManifestVersion || root.planSourceManifestVersion !== root.activeSourceManifestVersion) throw new ScreenplayMessageErrorV1('msg_07a845c14d')
    if (root.medium === 'comic' && root.visualBibleSourceManifestVersion !== root.activeSourceManifestVersion) throw new ScreenplayMessageErrorV1('msg_644841dd16')
    return { ...root, status: 'producing' }
  }, true, input.recordStart)
}

async function putAdaptationRootContent(root: AdaptationProject, next: AdaptationProject, markWorkOngoing = false): Promise<AdaptationProject> {
  const updatedAt = Date.now()
  next.revision = root.revision + 1
  next.updatedAt = updatedAt
  assertAdaptationProjectInvariant(next)
  await db.adaptationProjects.put(next)
  if (markWorkOngoing) {
    const work = await db.works.get(root.workId)
    if (!work || work.projectId !== root.projectId || work.worldId !== root.worldId) throw new SfProjectCopyError("/source_864e0d0bee0dcb95c8475667", '[adaptation] 目标作品已缺失')
    const ongoingWork: Work = { ...work, status: 'ongoing', updatedAt }
    await db.works.put(ongoingWork)
  }
  return next
}

async function updateAdaptationRootContent(
  adaptationProjectId: number,
  expectedRevision: number,
  mutate: (root: AdaptationProject) => AdaptationProject,
  markWorkOngoing = false,
  recordStart?: (next: AdaptationProject) => Promise<void>,
): Promise<AdaptationProject> {
  return db.transaction('rw', [db.adaptationProjects, db.works, db.projects, db.worlds, ...(recordStart ? [db.snapshots] : [])], async () => {
    const root = await db.adaptationProjects.get(adaptationProjectId)
    if (!root) throw new ScreenplayMessageErrorV1('msg_3315d45f12')
    if (root.revision !== expectedRevision) throw new ScreenplayMessageErrorV1('msg_499215388a')
    const next = await putAdaptationRootContent(root, mutate(root), markWorkOngoing)
    await recordStart?.(next)
    return next
  })
}


/** Author-only screenplay settings; changes invalidate Brief confirmation and pending candidates. */
export async function updateScreenplayTargetSpecV1(input: { scope: WorkspaceScope; expectedRevision: number; targetSpec: ScreenplayTargetSpecV1 }): Promise<AdaptationProject> {
  assertScreenplayTargetSpecV1(input.targetSpec)
  const scope = await resolveScope({ scope: input.scope })
  const root = await db.adaptationProjects.where('workId').equals(scope.workId).first()
  if (!root || root.medium !== 'screenplay' || root.projectId !== scope.projectId || root.worldId !== scope.worldId) throw new ScreenplayMessageErrorV1('msg_30e48a5a63')
  return updateAdaptationRootContent(root.id!, input.expectedRevision, current => {
    if (current.medium !== 'screenplay' || current.status === 'complete') throw new ScreenplayMessageErrorV1('msg_dfb7642907')
    return { ...current, targetSpec: structuredClone(input.targetSpec), briefSourceManifestVersion: null, status: 'brief-review' }
  })
}
