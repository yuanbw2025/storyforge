import { getProjectCopy } from '../../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError2 } from "../../../i18n/project-copy-value"
import { prepareMasterGenerationLocale } from "../../../i18n/master-generation"
import { prepareLocale } from "../../../i18n"
import { getLang } from "../../../i18n"
import { formatProjectCopyText as sfMainText, readPreparedProjectCopy } from "../../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import Dexie, { type Transaction } from 'dexie'
import { captureWorkspaceContentRevisionV1, contentRevisionTableSpecsV1, type WorkspaceContentRevisionVectorV1 } from '../../authoring/content-revision'
import { flushPendingEditsV1 } from '../../authoring/pending-edit-coordinator'
import { db } from '../../db/schema'
import {
  BOOK_PROSE_EXPANSIONS, bookProseWords, parseBookChapters, parseBookFoundation, parseBookMemory, parseBookVolumes, planBookSize,
  type BookChapterPlan,
} from '../../longform/book-draft-contract'
import type { WorkspaceScope } from '../../types'
import type { AgentRunContractV1 } from '../../types/agent-run'
import { plainTextToHtml } from '../../utils/html'
import { scopeTransactionTables } from '../../workspace/scope'
import { createAgentSkillExecutionBindingV1 } from '../execution-binding'
import { getAgentSkillV1 } from '../skill-registry'
import { createAgentRunCheckpointInTransactionV1, createAgentRunCheckpointV1, readLatestVerifiedAgentRunCheckpointV1, verifyAgentRunCheckpointV1 } from './checkpoint'
import { createAgentRunV1, readAgentRunChildV1, readAgentRunV1, readVerifiedAgentRunInTransactionV1, type AgentRunSnapshotV1 } from './event-store'
import { hashCanonicalValue } from './hash'
import { appendLongformDraftEventInTransactionV1 } from './longform-draft-adoption'
import {
  assertLongformDraftFreshV1, isImportedDraft, listLongformDraftsV1, longformDraftOperationFingerprintV1, pausedReason,
  readLongformDraftDialogueV1, readTargetWork, withLongformDraftLockV1, type LongformDraftTarget, type LongformDraftView,
} from './longform-draft-durable'
import {
  freezeLongformDraftModelV1, hasUnresolvedLongformDraftRequestV1, LONGFORM_BOOK_MODELS, MAX_DRAFT_ATTEMPTS, readLongformDraftStepV1,
  type BookModelStage, type LongformDraftModelReviewV1, type LongformDraftModelV1,
} from './longform-draft-writing'
import { createVerificationReceiptV1 } from './verification-receipt'

const BOOK_OBJECTIVE = '炉娘一句话写完百万字长篇'
export const BOOK_REVIEW_STEP = 'longform-book.review'
export const BOOK_FOUNDATION_STEP = 'longform-book.foundation'
export const BOOK_VOLUMES_STEP = 'longform-book.volumes'
export const BOOK_OUTLINE_STEP = 'longform-book.volume-outline'
export const BOOK_VERIFIER = 'longform-book-terminal-v1'
const BOOK_OUTPUT = 'longform-book.output'
const BOOK_AUTHOR = 'longform-book.author'
const BOOK_SAVED = 'longform-book.saved'
const terminal = ['completed', 'cancelled', 'failed']

export const bookProseStep = (number: number, expansion = 0) => 'longform-book.prose-' + number + '-' + expansion
export const bookMemoryStep = (number: number) => 'longform-book.memory-' + number
const volumeRelation = (index: number) => 'longform-book-volume-' + (index + 1)

// Absent on historical authorizations, whose original strict target still applies.
type BookLengthPolicy = 'advisory' | 'expand-then-review'
interface BookAuthorization {
  lengthPolicy?: BookLengthPolicy
  version: 2
  scope: WorkspaceScope
  worldGroupId: number | null
  conversationId: number
  brief: string
  targetWords: number
  chapterWords: number
  workHash: string
  revision: WorkspaceContentRevisionVectorV1
  models: Record<BookModelStage, LongformDraftModelV1>
  operationFingerprint?: string
  dialogueRevision?: string
}

export interface BookCommitAuthority {
  operationId: string
  expectedRevision: string
  assertAuthority(transaction?: Transaction): Promise<void>
}

interface ExternalBookStart extends Omit<BookCommitAuthority, 'expectedRevision'> {
  dialogueRevision: string
  workHash: string
  contentRevision: string
  models: readonly LongformDraftModelReviewV1<BookModelStage>[]
  recordIntent(authorizationHash: string): Promise<void>
}

export type BookOperationProof = { kind: 'continue' | 'end'; fingerprint: string }
  | { kind: 'adopt'; fingerprint: string; candidateHash: string; postStateHash: string; savedWords: number;
    volumes: { volumeId: number; chapters: { chapterId: number; outlineNodeId: number; detailedOutlineId: number }[] }[] }

export type BookStep = NonNullable<Awaited<ReturnType<typeof readLongformDraftStepV1>>>
type BookSize = ReturnType<typeof planBookSize>
type ChapterSize = BookSize['volumes'][number][number]

function belongsToBookTarget(snapshot: AgentRunSnapshotV1, target: LongformDraftTarget) {
  return snapshot.run.conversationId === target.conversationId && (snapshot.run.worldGroupId ?? null) === target.worldGroupId
}

function matchesAuthorization(authorization: BookAuthorization, target: LongformDraftTarget) {
  return authorization.scope.projectId === target.scope.projectId && authorization.scope.worldId === target.scope.worldId
    && authorization.scope.workId === target.scope.workId && authorization.worldGroupId === target.worldGroupId
    && authorization.conversationId === target.conversationId
}

function bookContract(
  target: LongformDraftTarget, authorizationHash: string, steps: { id: string; stage: BookModelStage }[],
  lineage?: AgentRunContractV1['lineage'], review = false,
): AgentRunContractV1 {
  const bindingRows = steps.map(({ id, stage }) => ({ id, skill: getAgentSkillV1(LONGFORM_BOOK_MODELS[stage].skillId) }))
  const skills = [...new Set(bindingRows.map(row => row.skill))]
  const acceptance: AgentRunContractV1['acceptance'] = [{ id: BOOK_OUTPUT, kind: 'output-present', required: true }]
  if (review) acceptance.push(
    { id: BOOK_AUTHOR, kind: 'author-confirmed', required: true },
    { id: BOOK_SAVED, kind: 'post-state-matches', required: true },
  )
  return {
    version: 1, objective: lineage ? '炉娘写作第 ' + lineage.parent.relation.slice('longform-book-volume-'.length) + ' 卷' : BOOK_OBJECTIVE,
    workflowKind: 'plan-execute', scope: { projectId: target.scope.projectId, worldGroupId: target.worldGroupId },
    lineage, runtimeBindingHash: authorizationHash,
    permissions: {
      contextSourceKeys: [...new Set(skills.flatMap(skill => [...skill.contextSourceKeys]))],
      writeTargets: skills.flatMap(skill => skill.writeTargets.map(write => ({
        table: write.table, fields: [...write.fields], mode: 'author-confirmed' as const,
      }))),
    },
    executionBindings: bindingRows.map(({ id, skill }) => ({ stepId: id, ...createAgentSkillExecutionBindingV1(skill) })),
    budget: {
      serviceCapacityOnly: true, maxInputTokens: 0, maxOutputTokens: 0, maxToolCalls: 0,
      maxModelCalls: steps.length * MAX_DRAFT_ATTEMPTS, maxAttemptsPerStep: MAX_DRAFT_ATTEMPTS,
    },
    acceptance,
    verificationPlan: [{ id: 'longform-book.terminal', kind: 'terminal', verifier: BOOK_VERIFIER, criterionIds: acceptance.map(row => row.id) }],
    failurePolicy: { onProtocolError: 'fail', onVerificationFailure: 'fail', onStaleInput: 'pause-for-author' },
  }
}

export async function listLongformBooksV1(target: LongformDraftTarget) {
  return (await db.agentRuns.where('conversationId').equals(target.conversationId).reverse().sortBy('id'))
    .filter(row => row.projectId === target.scope.projectId && row.workId === target.scope.workId
      && (row.worldGroupId ?? null) === target.worldGroupId && row.contractJson.includes('"objective":"' + BOOK_OBJECTIVE + '"'))
    .map(row => ({ id: row.id!, startedAt: row.createdAt, kind: 'book' as const }))
}

export async function createLongformBookV1(target: LongformDraftTarget, options: {
  instruction: string; targetWords: number; chapterWords: number; lengthPolicy?: BookLengthPolicy; external?: ExternalBookStart
}) {
  return withLongformDraftLockV1(target, async () => {
    const { scope, worldGroupId, conversationId } = target
    const { targetWords, chapterWords, external, lengthPolicy } = options
    if (lengthPolicy !== undefined && (external || !['advisory', 'expand-then-review'].includes(lengthPolicy))) {
      throw new SfProjectCopyError('/source_978c6c3102410ce576ae8b7c', '全书篇幅选项与本次授权不符。')
    }
    const locale = getLang()
    await Promise.all([prepareLocale(locale), prepareMasterGenerationLocale(locale)])
    const size = planBookSize(targetWords, chapterWords)
    await flushPendingEditsV1()
    const work = await readTargetWork(target)
    const [books, drafts, dialogue] = await Promise.all([
      listLongformBooksV1(target), listLongformDraftsV1(target), readLongformDraftDialogueV1(scope, conversationId, locale),
    ])
    if (books[0]) {
      const previous = await readLongformBookV1(target, books[0].id)
      if (!['adopted', 'ended', 'history'].includes(previous.state)) throw new SfProjectCopyError("/source_82d800538ab68bd42d89a5b2", '请先处理会谈中已有的全书初稿。')
    }
    if (drafts[0] && !terminal.includes(drafts[0].status) && !isImportedDraft(await readAgentRunV1(scope, drafts[0].id))) {
      throw new SfProjectCopyError("/source_bc79927f54043c7b78dcfdb9", '请先处理会谈中已有的初稿。')
    }
    const instruction = options.instruction.trim()
    if (!instruction && !dialogue.hasAuthorMessage) {
      throw new SfProjectCopyError("/source_7293fbf1209868abd4712968", '请先写一句创作要求，或和炉娘讨论构思。')
    }

    const copy = readPreparedProjectCopy(locale)
    const brief = [
      copy.text('/source_9faed39295eb43713d6bfc37'), dialogue.dialogue,
      copy.text('/source_c7d4e1a2b9ee2486a07f533d'), instruction,
      lengthPolicy
        ? copy.text('/source_c3f3ea10a85fd40d9b97c2ea', { p0: String(targetWords), p1: String(size.volumes.length), p2: String(size.chapterCount) })
        : copy.text('/source_0743f5d40d9caa5da9939c8b', { p0: String(targetWords), p1: String(size.volumes.length), p2: String(size.chapterCount) }),
    ].join('\n\n')
    const workHash = await hashCanonicalValue(work)
    const revision = await captureWorkspaceContentRevisionV1(target)
    if (external && (external.dialogueRevision !== dialogue.revision || external.workHash !== workHash || external.contentRevision !== revision.vectorHash)) {
      throw new SfProjectCopyError('/source_b8b709a75c900171fb8fd25b', '作品或会谈在确认期间已变化，请重新核对。')
    }
    const models = Object.fromEntries(await Promise.all(
      (Object.keys(LONGFORM_BOOK_MODELS) as BookModelStage[]).map(async stage => [stage, await freezeLongformDraftModelV1(stage, locale)] as const),
    )) as BookAuthorization['models']
    if (external?.models.some(model => models[model.stage].routeHash !== model.routeHash || models[model.stage].templateHash !== model.templateHash)) {
      throw new SfProjectCopyError('/source_692270b3b62adc4cd1353a67', '模型连接或写作模板已变化，请重新核对。')
    }
    const authorization: BookAuthorization = {
      version: 2, scope, worldGroupId, conversationId, brief, targetWords, chapterWords,
      workHash, revision, models, ...(lengthPolicy && { lengthPolicy }), ...(external && {
        operationFingerprint: await longformDraftOperationFingerprintV1(external.operationId), dialogueRevision: dialogue.revision,
      }),
    }
    const authorizationHash = await hashCanonicalValue(authorization)
    const contract = bookContract(target, authorizationHash, [
      { id: BOOK_FOUNDATION_STEP, stage: 'foundation' }, { id: BOOK_VOLUMES_STEP, stage: 'volumes' },
    ])
    if (external) {
      await external.assertAuthority()
      await external.recordIntent(authorizationHash)
    }
    const snapshot = await createAgentRunV1({ scope, worldGroupId, conversationId, contract, initialize: {
      tables: [db.agentRunCheckpoints, ...(external ? [db.agentEvents, ...contentRevisionTableSpecsV1().map(spec => spec.table)] : [])],
      async record(initial, transaction) {
        if (external) {
          await external.assertAuthority(transaction)
          await assertBookFreshV1(target, authorization)
        }
        const saved = await createAgentRunCheckpointInTransactionV1({ snapshot: initial, resumePayload: { portable: false, authorization } })
        await external?.assertAuthority(transaction)
        return saved.snapshot
      },
    } })
    return snapshot.run.id
  })
}

export async function assertBookFreshV1(target: LongformDraftTarget, authorization: BookAuthorization) {
  await assertLongformDraftFreshV1(target, authorization)
  if (authorization.dialogueRevision && (await readLongformDraftDialogueV1(target.scope, target.conversationId)).revision !== authorization.dialogueRevision) {
    throw new SfProjectCopyError('/source_1be7f6fdf99f3a4c09b27b08', '创作会谈已变化，请重新核对。')
  }
}

export async function readBookRootV1(target: LongformDraftTarget, runId: number) {
  await readTargetWork(target)
  const saved = await readLatestVerifiedAgentRunCheckpointV1(target.scope, runId)
  const root = saved?.snapshot ?? await readAgentRunV1(target.scope, runId)
  if (root.contract.objective !== BOOK_OBJECTIVE || !belongsToBookTarget(root, target)) throw new SfProjectCopyError("/source_24c3329f572ede5182fd5f09", '该全书初稿不属于当前会谈。')
  if (!saved) {
    if (Object.keys(root.projection.steps).length) throw new SfProjectCopyError("/source_b9218cca688afd1d05aa11f3", '全书初稿缺少启动检查点。')
    return { root, setup: null }
  }
  const { authorization } = saved.resumePayload as { authorization?: BookAuthorization }
  if (!authorization && root.projection.state === 'cancelled' && !Object.keys(root.projection.steps).length) return { root, setup: null }
  if (!authorization || authorization.version !== 2 || typeof authorization.brief !== 'string'
    || (authorization.lengthPolicy !== undefined && !['advisory', 'expand-then-review'].includes(authorization.lengthPolicy))
    || await hashCanonicalValue(authorization) !== root.contract.runtimeBindingHash) throw new SfProjectCopyError("/source_152c24f224d4a8280ebb1b8e", '全书写作授权无效。')
  const size = planBookSize(authorization.targetWords, authorization.chapterWords)
  return { root, setup: { authorization, size, local: matchesAuthorization(authorization, target) && !isImportedDraft(root) } }
}

export type BookRoot = Awaited<ReturnType<typeof readBookRootV1>>
export type BookSetup = NonNullable<BookRoot['setup']>

export async function readBookDesignV1(root: AgentRunSnapshotV1, count: number) {
  const foundationStep = await readLongformDraftStepV1(root, BOOK_FOUNDATION_STEP)
  const volumesStep = await readLongformDraftStepV1(root, BOOK_VOLUMES_STEP)
  const foundation = foundationStep ? parseBookFoundation(foundationStep.text, count) : null
  const volumes = volumesStep ? parseBookVolumes(volumesStep.text, count) : []
  return { foundationStep, volumesStep, foundation, volumes }
}

export type BookDesign = Awaited<ReturnType<typeof readBookDesignV1>>

export async function readBookVolumeRunV1(target: LongformDraftTarget, root: AgentRunSnapshotV1, index: number) {
  const child = await readAgentRunChildV1({ scope: target.scope, parentRunId: root.run.id, relation: volumeRelation(index) })
  if (child && !belongsToBookTarget(child, target)) throw new SfProjectCopyError("/source_344fab16e26fb2e1c23ababa", '分卷写作记录的会谈来源不匹配。')
  return child
}

export async function createBookVolumeRunV1(
  target: LongformDraftTarget, root: AgentRunSnapshotV1, design: BookDesign, size: BookSize, index: number,
  assertAuthority?: BookCommitAuthority['assertAuthority'],
) {
  const receiptHash = root.projection.terminalReceiptHash
  if (!receiptHash || !design.volumesStep || !root.contract.runtimeBindingHash) throw new SfProjectCopyError("/source_d6b2f15ab828506e59925e93", '全书规划尚未验证。')
  const lineage = { parent: { runId: root.run.id, receiptHash, relation: volumeRelation(index), artifactHash: design.volumesStep.hash } }
  const steps: Parameters<typeof bookContract>[2] = [{ id: BOOK_OUTLINE_STEP, stage: 'outline' }]
  for (const { number } of size.volumes[index]) {
    for (let expansion = 0; expansion <= BOOK_PROSE_EXPANSIONS; expansion++) steps.push({ id: bookProseStep(number, expansion), stage: 'prose' })
    steps.push({ id: bookMemoryStep(number), stage: 'memory' })
  }
  const bindingHash = await hashCanonicalValue({ authorizationHash: root.contract.runtimeBindingHash, index, planHash: design.volumesStep.hash })
  const contract = bookContract(target, bindingHash, steps, lineage, index === size.volumes.length - 1)
  return createAgentRunV1({ scope: target.scope, worldGroupId: target.worldGroupId, conversationId: target.conversationId, contract, initialize: {
    tables: [db.agentRunCheckpoints],
    async record(initial, transaction) {
      await assertAuthority?.(transaction)
      const saved = await createAgentRunCheckpointInTransactionV1({ snapshot: initial, resumePayload: { portable: false, rootRunId: root.run.id, index } })
      await assertAuthority?.(transaction)
      return saved.snapshot
    },
  } })
}

// Repair the local start if the tab closed between creating a volume Run and its first checkpoint.
export async function ensureBookVolumeCheckpointV1(target: LongformDraftTarget, snapshot: AgentRunSnapshotV1, rootRunId: number, index: number,
  assertAuthority?: BookCommitAuthority['assertAuthority']) {
  if (snapshot.projection.lastCheckpointHash) return snapshot
  if (snapshot.projection.state !== 'planned') throw new SfProjectCopyError("/source_4b2164eb9211425c0fa1b234", '分卷写作缺少授权检查点。')
  return (await createAgentRunCheckpointV1({
    scope: target.scope, runId: snapshot.run.id, expectedLastSequence: snapshot.projection.lastSequence,
    resumePayload: { portable: false, rootRunId, index }, assertCommitAuthority: assertAuthority,
  })).snapshot
}

export function keepBookProseV1(best: { step: BookStep; words: number } | null, step: BookStep, minimum: number, policy?: BookLengthPolicy) {
  const words = bookProseWords(step.text)
  // With a soft target, completeness wins over the length of a discarded attempt.
  if (policy && best && Boolean(best.step.truncated) !== Boolean(step.truncated)) return step.truncated ? best : { step, words }
  return !best || (!step.truncated && words >= minimum) || words > best.words ? { step, words } : best
}

export function bookProseIsCompleteV1(best: { step: BookStep; words: number } | null, minimum: number) {
  return best != null && !best.step.truncated && best.words >= minimum
}

// The runner and the restored volume must select the very same chapter for handoff.
export function bookProseReadyForHandoffV1(best: { step: BookStep; words: number } | null, minimum: number,
  nextExpansion: number, policy?: BookLengthPolicy) {
  if (!best || best.step.truncated || !best.words) return false
  return bookProseIsCompleteV1(best, minimum) || policy === 'advisory'
    || (policy === 'expand-then-review' && nextExpansion > BOOK_PROSE_EXPANSIONS)
}

export async function readBookProseV1(snapshot: AgentRunSnapshotV1, chapter: ChapterSize, policy?: BookLengthPolicy) {
  let best: { step: BookStep; words: number } | null = null
  let nextExpansion = 0
  while (nextExpansion <= BOOK_PROSE_EXPANSIONS) {
    const step = await readLongformDraftStepV1(snapshot, bookProseStep(chapter.number, nextExpansion))
    if (!step) break
    nextExpansion++
    best = keepBookProseV1(best, step, chapter.minWords, policy)
    if (bookProseReadyForHandoffV1(best, chapter.minWords, nextExpansion, policy)) break
  }
  return { best, nextExpansion }
}

export async function readBookVolumeV1(snapshot: AgentRunSnapshotV1, chapters: ChapterSize[], names: ReadonlySet<string>, policy?: BookLengthPolicy) {
  const outlineStep = await readLongformDraftStepV1(snapshot, BOOK_OUTLINE_STEP)
  const outline = outlineStep ? parseBookChapters(outlineStep.text, chapters.length, names) : []
  const written = []
  let partial: { plan: BookChapterPlan; prose: BookStep; number: number; words: number } | null = null
  for (const [index, plan] of outline.entries()) {
    const chapter = chapters[index]
    const { best, nextExpansion } = await readBookProseV1(snapshot, chapter, policy)
    if (!best) break
    const { step: prose, words } = best
    const memoryStep = await readLongformDraftStepV1(snapshot, bookMemoryStep(chapter.number))
    if (!memoryStep || !bookProseReadyForHandoffV1(best, chapter.minWords, nextExpansion, policy)) {
      partial = { plan, prose, number: chapter.number, words }
      break
    }
    const memory = await parseBookMemory(memoryStep.text, plainTextToHtml(prose.text), chapter.number, snapshot.run.createdAt)
    written.push({ ...chapter, plan, prose, words, memoryStep, memory })
  }
  return { outlineStep, outline, written, partial }
}
export type BookVolume = Awaited<ReturnType<typeof readBookVolumeV1>>
export type BookWrittenChapter = BookVolume['written'][number]

export async function readBookContentV1(target: LongformDraftTarget, root: AgentRunSnapshotV1, setup: BookSetup) {
  const design = await readBookDesignV1(root, setup.size.volumes.length)
  const names = new Set(design.foundation?.characters.map(row => row.name))
  const volumes: { snapshot: AgentRunSnapshotV1; content: BookVolume }[] = []
  for (const [index, size] of setup.size.volumes.entries()) {
    const snapshot = await readBookVolumeRunV1(target, root, index)
    if (!snapshot) break
    const parent = snapshot.contract.lineage?.parent
    if (setup.local && !isImportedDraft(snapshot)
      && (parent?.artifactHash !== design.volumesStep?.hash || parent?.receiptHash !== root.projection.terminalReceiptHash)) {
      throw new SfProjectCopyError("/source_c45e9445e165684622585bfd", '分卷与原全书规划证据不匹配。')
    }
    volumes.push({ snapshot, content: await readBookVolumeV1(snapshot, size, names, setup.authorization.lengthPolicy) })
  }
  return { design, volumes }
}
export type BookContent = Awaited<ReturnType<typeof readBookContentV1>>

export async function certifyBookContentV1(content: BookContent, setup: BookSetup) {
  const steps = [content.design.foundationStep, content.design.volumesStep]
  let wordCount = 0
  for (const [index, { content: volume }] of content.volumes.entries()) {
    if (volume.written.length !== setup.size.volumes[index].length) throw new SfProjectCopyError("/source_fc34df0d385b944df30bf673", '还有章节未通过正文和交接验证。')
    steps.push(volume.outlineStep, ...volume.written.flatMap(chapter => [chapter.prose, chapter.memoryStep]))
    wordCount += volume.written.reduce((total, chapter) => total + chapter.words, 0)
  }
  if (steps.some(step => !step) || content.volumes.length !== setup.size.volumes.length
    || (!setup.authorization.lengthPolicy && wordCount < setup.authorization.targetWords)) {
    throw new SfProjectCopyError("/source_a4b1e18f2c9b90b2593de632", '全书初稿尚未写完，或已保存的字数未达到授权目标。')
  }
  const candidates = steps as BookStep[]
  const hash = await hashCanonicalValue({ wordCount, candidateHashes: candidates.map(step => step.hash) })
  return { hash, wordCount, candidates }
}

export interface LongformBookView extends LongformDraftView {
  targetWords: number
  savedWords: number
  completedChapters: number
  volumeCount: number
  design?: BookDesign
  outlines?: BookVolume['outline'][]
}

export function bookRevisionV1(root: AgentRunSnapshotV1, current: AgentRunSnapshotV1) {
  return hashCanonicalValue({ rootRunId: root.run.id, rootSequence: root.projection.lastSequence, sectionRunId: current.run.id,
    sectionSequence: current.projection.lastSequence, generation: current.projection.generation })
}

export async function inspectLongformBookV1(target: LongformDraftTarget, runId: number, saved?: BookRoot) {
  const { root, setup } = saved ?? await readBookRootV1(target, runId)
  if (!setup) {
    const view: LongformBookView = {
      runId, title: sfMainText(getLang(), "/source_bbffd52b49043bfa02bbafad", "炉娘全书初稿"), chapterCount: 0, chapters: [], targetWords: 0, savedWords: 0, completedChapters: 0, volumeCount: 0,
      state: root.projection.state === 'cancelled' ? 'ended' : 'unresolved', notice: sfMainText(getLang(), '/source_7e76ea603d3881633d138719', '启动未完成，可结束任务后重新开始。'),
    }
    return { root, setup, view, sections: [root], current: root, revision: await bookRevisionV1(root, root) }
  }
  const { design, volumes } = await readBookContentV1(target, root, setup)
  const last = volumes[volumes.length - 1]?.snapshot
  const current = last ?? root
  const paused = pausedReason(current)
  const status = current.projection.state
  const wasAdopted = volumes.length === setup.size.volumes.length && status === 'completed'
  const unknown = Object.keys(current.projection.steps).some(step => hasUnresolvedLongformDraftRequestV1(current, step))
  const state = !setup.local || isImportedDraft(current) ? 'history'
    : wasAdopted ? 'adopted'
    : status === 'cancelled' || status === 'failed' ? 'ended'
    : status === 'awaiting_confirmation' ? 'review'
    : unknown || (status === 'paused' && paused?.recoverable === false) ? 'unresolved'
    : status === 'paused' || status === 'recovering' ? 'paused' : 'in-progress'
  const written = volumes.flatMap(({ content }) => content.written)
  const partial = volumes[volumes.length - 1]?.content.partial
  const savedWords = written.reduce((sum, chapter) => sum + chapter.words, 0)
  const shortChapters = written.filter(chapter => chapter.words < chapter.minWords).length
  const gap = setup.authorization.targetWords - savedWords
  const locale = getLang()
  let lengthNotice: string | undefined
  if (shortChapters && (state === 'review' || state === 'adopted')) {
    const lengthCopy = readPreparedProjectCopy(locale)
    lengthNotice = [
      lengthCopy.text('/source_e82a5d2a7f4fec7756fc3342', { p0: String(shortChapters) }),
      gap > 0 && lengthCopy.text('/source_c0acffb9b759a98722c01333', { p0: String(gap) }),
      state === 'review'
        ? lengthCopy.text('/source_9e584b88c746e085ced183b8')
        : lengthCopy.text('/source_fb1a39258881522f3df8d0c3'),
    ].filter(Boolean).join(locale === 'zh-CN' ? '' : ' ')
  }
  const view: LongformBookView = {
    runId, title: design.foundation?.title || sfMainText(getLang(), "/source_bbffd52b49043bfa02bbafad", "炉娘全书初稿"), chapterCount: setup.size.chapterCount, state,
    targetWords: setup.authorization.targetWords, volumeCount: setup.size.volumes.length,
    completedChapters: written.length, savedWords, ...(lengthNotice && { notice: lengthNotice }),
    chapters: [...written, ...(partial ? [partial] : [])].map(chapter => ({ title: chapter.plan.title, text: chapter.prose.text })),
    design, outlines: volumes.map(volume => volume.content.outline),
    ...(state === 'review' ? { candidateHash: current.projection.steps[BOOK_REVIEW_STEP]?.candidateHash } : {}),
    ...(state === 'paused' || state === 'unresolved' ? { notice: paused?.reason ?? sfMainText(getLang(), '/source_6701e921a69e0f04da124a23', '浏览器关闭前的模型请求结果未知，已保存的部分仍可查看。') } : {}),
  }
  return { root, setup, view, sections: [root, ...volumes.map(volume => volume.snapshot)], current, revision: await bookRevisionV1(root, current) }
}

export type BookInspection = Awaited<ReturnType<typeof inspectLongformBookV1>>

export async function readLongformBookV1(target: LongformDraftTarget, runId: number): Promise<LongformBookView> {
  return (await inspectLongformBookV1(target, runId)).view
}

export async function readBookOperationProofV1(target: LongformDraftTarget, book: BookInspection, operationId: string) {
  if (book.view.state === 'history') return undefined
  const fingerprint = await longformDraftOperationFingerprintV1(operationId)
  const ids = book.sections.map(section => section.run.id)
  const rows = await db.agentRunCheckpoints.where('runId').anyOf(ids).and(row => row.resumePayloadJson?.includes(fingerprint) === true).toArray()
  for (const row of rows) {
    const { bookOperation, receipt } = JSON.parse(row.resumePayloadJson!) as { bookOperation?: BookOperationProof; receipt?: { receiptHash: string } }
    if (bookOperation?.fingerprint !== fingerprint || !await verifyAgentRunCheckpointV1(target.scope, row.id!)) continue
    if (bookOperation.kind === 'adopt' && (!receipt || book.current.projection.terminalReceiptHash !== receipt.receiptHash)) continue
    if (bookOperation.kind === 'end' && book.view.state !== 'ended') continue
    return { bookOperation, receiptHash: receipt?.receiptHash }
  }
  return undefined
}

export async function acceptBookReceiptInTransactionV1(
  target: LongformDraftTarget, snapshot: AgentRunSnapshotV1, candidates: BookStep[], postStateHash: string,
  resumePayload: Record<string, unknown>, adoption?: { candidateHash: string; intentHash: string },
) {
  const current = await appendLongformDraftEventInTransactionV1(target, snapshot, 'verification.started', { verifierSetVersion: BOOK_VERIFIER })
  const receipt = await Dexie.waitFor(createVerificationReceiptV1({
    version: 1, runId: snapshot.run.id, generation: current.projection.generation, contractHash: current.run.contractHash,
    contextManifestHashes: [...new Set(candidates.map(step => step.manifestHash))],
    candidateHashes: adoption ? [adoption.candidateHash] : [...new Set(candidates.map(step => step.hash))],
    adoptionEventIds: [], postStateHash, verifierSetVersion: BOOK_VERIFIER,
    ...(current.contract.lineage ? { lineage: current.contract.lineage.parent } : {}),
    criteria: [
      { id: BOOK_OUTPUT, status: 'passed', evidenceRefs: ['post-state:' + postStateHash] },
      ...(adoption ? [
        { id: BOOK_AUTHOR, status: 'passed' as const, evidenceRefs: ['intent:' + adoption.intentHash] },
        { id: BOOK_SAVED, status: 'passed' as const, evidenceRefs: ['post-state:' + postStateHash] },
      ] : []),
    ],
    acceptedAt: Date.now(),
  }))
  const saved = await Dexie.Promise.resolve(createAgentRunCheckpointInTransactionV1({
    snapshot: current, resumePayload: { ...resumePayload, portable: false, receipt },
  }))
  return appendLongformDraftEventInTransactionV1(target, saved.snapshot, 'verification.accepted', { receiptHash: receipt.receiptHash })
}

export async function verifyBookSectionV1(
  target: LongformDraftTarget, snapshot: AgentRunSnapshotV1, candidates: BookStep[], resumePayload: Record<string, unknown>,
  assertAuthority?: BookCommitAuthority['assertAuthority'],
) {
  const postStateHash = await hashCanonicalValue(candidates.map(step => step.hash))
  return db.transaction('rw', scopeTransactionTables(db.agentRuns, db.agentRunEvents, db.agentRunCheckpoints), async transaction => {
    await assertAuthority?.(transaction)
    const current = await readVerifiedAgentRunInTransactionV1(target.scope, snapshot.run.id)
    if (snapshot.projection.lastSequence !== current.projection.lastSequence) throw new SfProjectCopyError("/source_e3a09af616009b27d01a6166", '本卷写作状态已变化。')
    const result = await acceptBookReceiptInTransactionV1(target, current, candidates, postStateHash, resumePayload)
    await assertAuthority?.(transaction)
    return result
  })
}

export async function endLongformBookV1(target: LongformDraftTarget, runId: number, authority?: BookCommitAuthority) {
  return withLongformDraftLockV1(target, async () => {
    const { root, setup } = await readBookRootV1(target, runId)
    if (authority && (await inspectLongformBookV1(target, runId, { root, setup })).revision !== authority.expectedRevision) {
      throw new SfProjectCopyError2("/source_99ef30f88719e91b651a6cca", '全书初稿状态已改变，请刷新。')
    }
    await authority?.assertAuthority()
    if (setup && !setup.local || isImportedDraft(root)) throw new SfProjectCopyError("/source_fe42e0964e0b6a278c5f3b24", '该历史初稿没有本机执行授权。')
    let snapshot = root
    if (root.projection.state === 'completed' && setup) {
      const { design, volumes } = await readBookContentV1(target, root, setup)
      snapshot = volumes[volumes.length - 1]?.snapshot ?? root
      if (snapshot.projection.state === 'completed' && volumes.length < setup.size.volumes.length) {
        snapshot = await createBookVolumeRunV1(target, root, design, setup.size, volumes.length, authority?.assertAuthority)
      }
    }
    if (terminal.includes(snapshot.projection.state)) return
    const currentId = snapshot.run.id
    const saved = authority ? await readLatestVerifiedAgentRunCheckpointV1(target.scope, currentId) : undefined
    const fingerprint = authority && await longformDraftOperationFingerprintV1(authority.operationId)
    return db.transaction('rw', scopeTransactionTables(db.agentRuns, db.agentRunEvents, db.agentRunCheckpoints), async transaction => {
      await authority?.assertAuthority(transaction)
      let current = await readVerifiedAgentRunInTransactionV1(target.scope, currentId)
      if (current.projection.lastSequence !== snapshot.projection.lastSequence) throw new SfProjectCopyError("/source_edcd216c2d18f10ad4e564d8", '初稿任务状态已变化，请刷新。')
      const review = current.projection.steps[BOOK_REVIEW_STEP]
      if (current.projection.state === 'awaiting_confirmation' && review?.candidateHash) {
        current = await appendLongformDraftEventInTransactionV1(target, current, 'confirmation.recorded',
          { stepId: BOOK_REVIEW_STEP, candidateHash: review.candidateHash, decision: 'reject' })
      }
      if (fingerprint) {
        const previous = saved?.resumePayload as Record<string, unknown> | undefined
        current = (await createAgentRunCheckpointInTransactionV1({ snapshot: current, resumePayload: {
          ...previous, portable: false, bookOperation: { kind: 'end', fingerprint } satisfies BookOperationProof,
        } })).snapshot
      }
      await appendLongformDraftEventInTransactionV1(target, current, 'run.cancelled', { reason: getProjectCopy().text('/source_f9e2a65ab20580cc7f764c18') })
      await authority?.assertAuthority(transaction)
    })
  })
}
