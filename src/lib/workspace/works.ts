import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { WorkspaceSafetyError } from '../../i18n/workspace-safety'
/** Work creation and switching inside one workspace semantic scope. */
import Dexie, { type Table, type Transaction } from 'dexie'
import { canonicalStringify } from '../agent/run/hash'
import type { AuthorRecordTransactionV1 } from '../authoring/author-record-transaction'
import { db } from '../db/schema'
import type {
  NovelWorkflowProfile,
  PostAdoptionBudgetV1,
  PostAdoptionPolicyV1,
  PostAdoptionTaskTypeV1,
  Work,
  WorkKind,
  World,
  WorkspaceScope,
} from '../types/world-ownership'
import type { Project, WorkStatus } from '../types/project'
import { resolveWorkspaceOwnership } from './ownership'
import { assertRecordInScope, readOwnedRows, resolveScope, scopeTransactionTables } from './scope'
import { generateWorkCode } from '../memory/identity'
import {
  assertShortNovelTargetWords,
  effectiveNovelProfile,
  effectiveWorkKind,
  normalizeNewWorkClassification,
  SHORT_NOVEL_MAX_WORDS,
  SHORT_NOVEL_MIN_WORDS,
} from './work-kind'
import type { Chapter } from '../types/outline'
import type { ShortNovelProductionV1 } from '../types/short-novel'
import { canonicalManuscriptWordCount } from '../chapters/selectors'
import { assertCurrentProductEntryV1, productCatalogIdForWorkV1 } from '../product/product-catalog'

export interface CreateWorkInput {
  title: string
  description?: string
  genres?: string[]
  customGenre?: string
  status?: WorkStatus
  targetWordCount?: number
  coverImage?: string
  activeCharacterDrivenPlanId?: number | null
  kind?: WorkKind
  novelProfile?: NovelWorkflowProfile | null
}

export function buildWorkRecord(input: {
  projectId: number
  worldId: number
  fallback: Pick<Work, 'genres' | 'targetWordCount' | 'writingStyleId' | 'methodologyId' | 'includeCultivationProgressInAI'>
  create: CreateWorkInput
  now: number
}): Work {
  const title = input.create.title.trim()
  if (!title) throw new WorkspaceSafetyError('errorEmptyWorkTitle')
  const targetWordCount = input.create.targetWordCount ?? input.fallback.targetWordCount
  const classification = normalizeNewWorkClassification({
    kind: input.create.kind,
    novelProfile: input.create.novelProfile,
    targetWordCount,
  })
  const status = input.create.status ?? 'drafting'
  if (classification.novelProfile === 'short' && status === 'completed') {
    throw new WorkspaceSafetyError('errorBlankShortCompleted')
  }
  return {
    projectId: input.projectId,
    worldId: input.worldId,
    code: generateWorkCode(),
    ...classification,
    title,
    description: input.create.description?.trim() ?? '',
    genres: input.create.genres?.length ? [...input.create.genres] : [...input.fallback.genres],
    customGenre: input.create.customGenre?.trim() || undefined,
    status,
    targetWordCount,
    currentWordCount: 0,
    coverImage: input.create.coverImage,
    writingStyleId: input.fallback.writingStyleId,
    methodologyId: input.fallback.methodologyId,
    includeCultivationProgressInAI: input.fallback.includeCultivationProgressInAI,
    activeCharacterDrivenPlanId: input.create.activeCharacterDrivenPlanId ?? null,
    activeNarrativeModuleId: null,
    postAdoptionPolicy: 'suggest',
    postAdoptionTaskTypes: ['organization', 'memory', 'retrieval', 'consistency'],
    postAdoptionBudget: {
      maxModelCalls: 2,
      maxInputTokens: 48_000,
      maxOutputTokens: 16_000,
      maxCostUsd: 0.25,
      allowUnknownCost: false,
    },
    createdAt: input.now,
    updatedAt: input.now,
  }
}

export async function listWorldWorks(projectId: number, worldId?: number, transaction?: Transaction): Promise<Work[]> {
  const targetWorldId = worldId ?? (await resolveWorkspaceOwnership(projectId, transaction)).scope.worldId
  const worlds = transaction ? transaction.table<World, number>(db.worlds.name) : db.worlds
  const works = transaction ? transaction.table<Work, number>(db.works.name) : db.works
  const world = await worlds.get(targetWorldId)
  if (!world || world.projectId !== projectId) throw new WorkspaceSafetyError('errorWorldWorkspace')
  return works.where('worldId').equals(targetWorldId).and(work => work.projectId === projectId).sortBy('createdAt')
}

export async function createWorldWork(projectId: number, input: CreateWorkInput): Promise<Work> {
  input = structuredClone(input)
  const ownership = await resolveWorkspaceOwnership(projectId)
  return insertWorldWork(projectId, ownership.scope.worldId, ownership.work, input)
}

async function insertWorldWork(projectId: number, worldId: number, fallback: Work, create: CreateWorkInput): Promise<Work> {
  const row = buildWorkRecord({ projectId, worldId, fallback, create, now: Date.now() })
  assertCurrentProductEntryV1(productCatalogIdForWorkV1(row))
  const id = await db.works.add(row) as number
  return { ...row, id }
}

interface WorkActivationBoundaryV1 {
  tables: Table[]
  recordAfter(transaction: Transaction, selected: { project: Project; work: Work; world: World }): Promise<void>
}

export async function switchActiveWork(
  projectId: number, workId: number, assertCommitAuthority?: (project: Project, work: Work, transaction: Transaction) => void | Promise<void>,
  boundary?: WorkActivationBoundaryV1,
): Promise<WorkspaceScope> {
  return db.transaction('rw', scopeTransactionTables(...(boundary?.tables ?? [])), async transaction => {
    const [project, work] = await Promise.all([db.projects.get(projectId), db.works.get(workId)])
    if (!project || !work || work.projectId !== projectId) throw new WorkspaceSafetyError('errorWorkWorkspace')
    const world = await db.worlds.get(work.worldId)
    if (!world || world.projectId !== projectId) throw new WorkspaceSafetyError('errorWorkWorldRoot')
    if (assertCommitAuthority) await assertCommitAuthority(project, work, transaction)
    await db.projects.update(projectId, { activeWorldId: world.id!, activeWorkId: work.id!, updatedAt: Date.now() })
    await boundary?.recordAfter(transaction, { project, world, work })
    return { projectId, worldId: world.id!, workId: work.id! }
  })
}

export type WorldWorkSelectionV1 = { kind: 'create'; title: string } | { kind: 'activate'; workId: number }

interface WorldWorkSelectionBoundaryV1 {
  tables: Table[]
  assertBefore(transaction: Transaction): Promise<void>
  recordAfter(work: Work, transaction: Transaction): Promise<void>
}

export async function selectWorldWork(
  scope: WorkspaceScope, selection: WorldWorkSelectionV1, boundary?: WorldWorkSelectionBoundaryV1,
): Promise<Work> {
  const { projectId, worldId, workId } = scope
  return db.transaction('rw', scopeTransactionTables(...(boundary?.tables ?? [])), async transaction => {
    await boundary?.assertBefore(transaction)
    const [project, world, active] = await Promise.all([db.projects.get(projectId), db.worlds.get(worldId), db.works.get(workId)])
    if (project?.workspacePurpose !== 'world-engine' || project.activeWorldId !== worldId || project.activeWorkId !== workId
      || world?.projectId !== projectId || world.identityKind !== 'world-draft'
      || active?.projectId !== projectId || active.worldId !== worldId) {
      throw new WorkspaceSafetyError('errorActiveWorkChanged')
    }
    const selected = selection.kind === 'create' ? await insertWorldWork(projectId, worldId, active, { title: selection.title })
      : await db.works.get(selection.workId)
    if (!selected?.id || selected.projectId !== projectId || selected.worldId !== worldId) {
      throw new WorkspaceSafetyError('errorWorkOutsideWorld')
    }
    if (selected.id !== workId) await switchActiveWork(projectId, selected.id)
    await boundary?.recordAfter(selected, transaction)
    return selected
  })
}

export async function readCanonicalWorkManuscriptWordCount(scope: WorkspaceScope): Promise<number> {
  const chapters = await readOwnedRows<Chapter>(scope, 'chapters', { owner: 'work' })
  return canonicalManuscriptWordCount(chapters)
}

/** Library projection only: longform prose has multiple governed editing paths,
 * so a cached Work count must not hide saved text. No read-side database writes. */
export async function readWorkLibraryProjectionV1(work: Work): Promise<Work> {
  if (effectiveWorkKind(work) !== 'novel' || effectiveNovelProfile(work) !== 'long') return work
  return {
    ...work,
    currentWordCount: await readCanonicalWorkManuscriptWordCount({
      projectId: work.projectId, worldId: work.worldId, workId: work.id!,
    }),
  }
}

export async function switchNovelProfile(input: {
  projectId: number
  workId: number
  profile: NovelWorkflowProfile
  targetWordCount?: number
}, boundary?: {
  tables: Table[]
  assertBefore(work: Work, transaction: Transaction): Promise<void>
  record?(work: Work, production: ShortNovelProductionV1 | undefined, transaction: Transaction): Promise<void>
}): Promise<Work> {
  return db.transaction('rw', scopeTransactionTables(db.chapters, db.shortNovelProductions, db.agentRuns, ...(boundary?.tables ?? [])), async transaction => {
    const work = await db.works.get(input.workId)
    if (!work || work.projectId !== input.projectId) {
      throw new WorkspaceSafetyError('errorWorkWorkspace')
    }
    if (effectiveWorkKind(work) !== 'novel') throw new SfProjectCopyError("/source_a4cb6cb6783fc40d2b85dd12", '[works] 只有小说 Work 可以切换短篇/长篇 Profile')
    const world = await db.worlds.get(work.worldId)
    if (!world || world.projectId !== input.projectId) throw new WorkspaceSafetyError('errorWorkWorldRoot')
    if (boundary) await boundary.assertBefore(work, transaction)

    const targetWordCount = input.targetWordCount ?? work.targetWordCount
    let currentWordCount = work.currentWordCount ?? 0
    if (input.profile === 'short') {
      assertShortNovelTargetWords(targetWordCount)
      currentWordCount = await readCanonicalWorkManuscriptWordCount({
        projectId: input.projectId,
        worldId: work.worldId,
        workId: work.id!,
      })
      if (currentWordCount > SHORT_NOVEL_MAX_WORDS) {
        throw new SfProjectCopyError('/source_b75e860b8a232474ab59d47a', `[works] 正文已有 ${currentWordCount} 字，超过短篇上限 ${SHORT_NOVEL_MAX_WORDS} 字`, { p0: String(currentWordCount), p1: String(SHORT_NOVEL_MAX_WORDS) })
      }
    }

    const updatedAt = Math.max(Date.now(), work.updatedAt + 1)
    let shortProduction: ShortNovelProductionV1 | undefined
    if (effectiveNovelProfile(work) === 'short' && input.profile === 'long') {
      const tasks = await readOwnedRows<any>({projectId: work.projectId, worldId: work.worldId, workId: work.id!}, 'agentRuns', {owner: 'work'})
      if (tasks.some(task => ['running', 'paused', 'awaiting_confirmation'].includes(task.status) && task.contractJson?.includes('short:'))) throw new SfProjectCopyError("/source_6da0ebd2f724161411b4a96e", '[works] 请先采纳或结束待处理短篇任务，再扩写为长篇')
      shortProduction = await db.shortNovelProductions.where('workId').equals(work.id!).first()
      if (shortProduction && (shortProduction.projectId !== work.projectId || shortProduction.worldId !== work.worldId)) throw new WorkspaceSafetyError('errorShortProductionWrongWork')
      if (shortProduction) {
        const expandedFromShort = { convertedAt: updatedAt, targetWordCount: work.targetWordCount, productionRevision: shortProduction.revision }
        if (await db.shortNovelProductions.update(shortProduction.id!, { expandedFromShort, updatedAt }) !== 1) {
          throw new WorkspaceSafetyError('errorShortConversionNotSaved')
        }
        shortProduction = { ...shortProduction, expandedFromShort, updatedAt }
      }
    }
    const nextWork: Work = {
      ...work,
      kind: 'novel',
      novelProfile: input.profile,
      targetWordCount,
      currentWordCount,
      updatedAt,
    }
    if (await db.works.update(work.id!, {
      kind: nextWork.kind,
      novelProfile: nextWork.novelProfile,
      targetWordCount,
      currentWordCount,
      updatedAt,
    }) !== 1) throw new WorkspaceSafetyError('errorWorkModeNotSaved')
    if (boundary?.record) await boundary.record(nextWork, shortProduction, transaction)
    return nextWork
  })
}

export type WorkspacePatch = Partial<Pick<
  Project,
  'name' | 'enableMultiWorld' | 'productPlatformOptIns'
>>

export type ActiveWorkPatch = Partial<Pick<
  Work,
  | 'title'
  | 'description'
  | 'genres'
  | 'customGenre'
  | 'status'
  | 'targetWordCount'
  | 'coverImage'
  | 'writingStyleId'
  | 'methodologyId'
  | 'includeCultivationProgressInAI'
>>

/** Update workspace-owned settings only. Work metadata is rejected by the type and runtime boundary. */
export async function updateWorkspace(projectId: number, data: WorkspacePatch): Promise<void> {
  const allowed = new Set(['name', 'enableMultiWorld', 'productPlatformOptIns'])
  const unknown = Object.keys(data).filter(field => !allowed.has(field))
  if (unknown.length) throw new SfProjectCopyError('/source_dfa9dcc4eea72bb2b57a4fcc', `[works] 工作区更新包含非工作区字段：${unknown.join('、')}`, { p0: String(unknown.join('、')) })
  await db.projects.update(projectId, { ...data, updatedAt: Date.now() })
}

/** Update author-selected Work metadata; queued callers freeze scope before admission. */
export async function updateActiveWork(
  projectId: number, data: ActiveWorkPatch, frozenScope?: WorkspaceScope,
  assertCommitAuthority?: (work: Work, transaction: Transaction) => Promise<void>,
  evidence?: { tables: Table[]; record: (work: Work, transaction: Transaction) => Promise<void> },
): Promise<Work> {
  const scope = await resolveScope({ projectId, scope: frozenScope })
  return db.transaction('rw', scopeTransactionTables(db.chapters, ...(evidence?.tables ?? [])), async transaction => {
    const works = transaction.table<Work, number>(db.works.name)
    const work = await works.get(scope.workId)
    if (!work || work.projectId !== projectId || work.worldId !== scope.worldId) {
      throw new SfProjectCopyError("/source_19925b2a24d5f4a7a2984c53", '[works] 当前 World/Work 根无效')
    }
    const allowed = new Set([
      'title', 'description', 'genres', 'customGenre', 'status', 'targetWordCount',
      'coverImage', 'writingStyleId', 'methodologyId', 'includeCultivationProgressInAI',
    ])
    const unknown = Object.keys(data).filter(field => !allowed.has(field))
    if (unknown.length) throw new SfProjectCopyError('/source_9a9613acedb72039bd3a6cfc', `[works] 作品更新包含非作品字段：${unknown.join('、')}`, { p0: String(unknown.join('、')) })
    const workPatch: Partial<Work> = {
      ...data,
      ...(data.genres ? { genres: [...data.genres] } : {}),
    }

    const kind = effectiveWorkKind(work)
    const profile = effectiveNovelProfile(work)
    const requestedTarget = workPatch.targetWordCount ?? work.targetWordCount
    if (kind === 'novel' && profile === 'short' && 'targetWordCount' in workPatch) {
      assertShortNovelTargetWords(requestedTarget)
    }
    if (workPatch.status === 'completed' && kind === 'novel' && profile === 'short') {
      const actualWordCount = await readCanonicalWorkManuscriptWordCount(scope)
      if (actualWordCount < SHORT_NOVEL_MIN_WORDS || actualWordCount > SHORT_NOVEL_MAX_WORDS) {
        throw new SfProjectCopyError('/source_e3c1fd7a1991a260aa3a83c4', `[works] 短篇实际正文须为 ${SHORT_NOVEL_MIN_WORDS}～${SHORT_NOVEL_MAX_WORDS} 字；当前 ${actualWordCount} 字`, { p0: String(SHORT_NOVEL_MIN_WORDS), p1: String(SHORT_NOVEL_MAX_WORDS), p2: String(actualWordCount) })
      }
      workPatch.currentWordCount = actualWordCount
    }
    if (!Object.keys(workPatch).length) return work
    if (assertCommitAuthority) await Dexie.Promise.resolve(assertCommitAuthority(work, transaction))
    const updatedAt = Math.max(Date.now(), work.updatedAt + 1)
    if (await works.update(work.id!, { ...workPatch, updatedAt }) !== 1) throw new WorkspaceSafetyError('errorWorkSettingsNotSaved')
    const saved = await works.get(work.id!)
    if (!saved) throw new WorkspaceSafetyError('errorWorkSettingsReadback')
    if (evidence) await Dexie.Promise.resolve(evidence.record(saved, transaction))
    return saved
  })
}

export async function selectWorkNarrativeModule(
  scope: WorkspaceScope,
  moduleId: number | null,
): Promise<void> {
  await db.transaction('rw', db.projects, db.worlds, db.works, db.narrativeModules, async () => {
    scope = await resolveScope({ scope })
    if (moduleId != null) {
      const module = await db.narrativeModules.get(moduleId)
      if (!module || !await assertRecordInScope(scope, 'narrativeModules', module)) {
        throw new SfProjectCopyError("/source_8825b5ee46d1d75164136e2a", '[works] 叙事模块不属于当前 scope')
      }
    }
    await db.works.update(scope.workId, { activeNarrativeModuleId: moduleId, updatedAt: Date.now() })
  })
}

/** PROGRESS-1 governed Work-root configuration write; never contains AI output. */
export async function updateWorkPostAdoptionPolicyV1(input: {
  scope: WorkspaceScope
  policy: PostAdoptionPolicyV1
  taskTypes: PostAdoptionTaskTypeV1[]
  budget: PostAdoptionBudgetV1
}, authority?: AuthorRecordTransactionV1<Work>): Promise<Work> {
  const scope = { ...input.scope }
  const patch = {
    postAdoptionPolicy: input.policy,
    postAdoptionTaskTypes: [...input.taskTypes],
    postAdoptionBudget: { ...input.budget },
  }
  return db.transaction('rw', scopeTransactionTables(...(authority?.tables ?? [])), async transaction => {
    await resolveScope({ scope }, transaction)
    const works = transaction.table<Work, number>(db.works.name)
    const work = await works.get(scope.workId)
    if (!work) throw new WorkspaceSafetyError('errorPolicyWorkMissing')
    if (authority) await Dexie.Promise.resolve(authority.before(work, transaction))
    const updatedAt = Math.max(Date.now(), work.updatedAt + 1)
    if (await works.update(scope.workId, { ...patch, updatedAt }) !== 1) throw new WorkspaceSafetyError('errorPolicySave')
    const saved = await works.get(scope.workId)
    if (!saved || saved.code !== work.code || saved.projectId !== scope.projectId || saved.worldId !== scope.worldId
      || saved.postAdoptionPolicy !== patch.postAdoptionPolicy
      || canonicalStringify(saved.postAdoptionTaskTypes) !== canonicalStringify(patch.postAdoptionTaskTypes)
      || canonicalStringify(saved.postAdoptionBudget) !== canonicalStringify(patch.postAdoptionBudget)) {
      throw new WorkspaceSafetyError('errorPolicyVerification')
    }
    if (authority) await Dexie.Promise.resolve(authority.record(saved, transaction))
    return saved
  })
}

/** Manual longform acceptance uses a caller-held transaction and a freshly verified coverage report. */
export async function recordLongformWorkCompletionV1(scope: WorkspaceScope): Promise<void> {
  const project = await db.projects.get(scope.projectId)
  const work = await db.works.get(scope.workId)
  if (!project || project.activeWorkId !== scope.workId || !work || work.projectId !== scope.projectId || work.worldId !== scope.worldId
    || effectiveWorkKind(work) !== 'novel' || effectiveNovelProfile(work) !== 'long') throw new SfProjectCopyError("/source_90db8129007c95432f4cb35e", '长篇完稿记录与当前作品不匹配。')
  await db.works.update(scope.workId, { status: 'completed', updatedAt: Date.now() })
}

/** Manual cover adoption targets an explicit Work, even if another tab changes the active pointer. */
export async function updateWorkCover(scope: WorkspaceScope, coverImage: string, expectedUpdatedAt: number, transaction?: Transaction): Promise<number> {
  if (coverImage && (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(coverImage) || coverImage.length > 7_000_000)) {
    throw new SfProjectCopyError("/source_88e46921b2cf962915aa0d38", '封面必须是 5 MB 以内的 PNG、JPEG 或 WebP 图片。')
  }
  const save = async (tx: Transaction) => {
    const current = await resolveScope({ scope }, tx)
    const works = tx.table<Work, number>(db.works.name)
    const work = await works.get(current.workId)
    if (!work || work.updatedAt !== expectedUpdatedAt) throw new SfProjectCopyError("/source_3c847a7c1ef8d9a3d24da202", '作品已被修改，请重新打开封面后再保存。')
    const updatedAt = Math.max(Date.now(), work.updatedAt + 1)
    await works.update(current.workId, { coverImage, updatedAt })
    return updatedAt
  }
  return transaction ? save(transaction) : db.transaction('rw', db.projects, db.worlds, db.works, save)
}

/** Explicit author rename of a particular Work; never follows another tab's active pointer. */
export async function updateWorkTitle(scope: WorkspaceScope, title: string, transaction?: Transaction): Promise<void> {
  if (!title.trim() || title.length > 200) throw new SfProjectCopyError("/source_c34749f269b97b293e0e7ed3", '请填写 1～200 字的作品名称')
  const save = async (tx: Transaction) => {
    const current = await resolveScope({ scope }, tx)
    await tx.table<Work, number>(db.works.name).update(current.workId, { title: title.trim(), updatedAt: Date.now() })
  }
  if (transaction) await save(transaction)
  else await db.transaction('rw', db.projects, db.worlds, db.works, save)
}
