import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie, { type Transaction } from 'dexie'
import { useAIConfigStore } from '../../stores/ai-config'
import { CHAPTER_POST_ADOPTION_STEP_IDS_V1, readChapterPostAdoptionChainStatusV1 } from '../agent/run/chapter-post-adoption-durable'
import { hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { embeddingModelTag, isEmbeddingReady } from '../ai/adapters/embedding-adapter'
import { hashChapterText } from '../ai/chapter-memory/text-normalization'
import { db } from '../db/schema'
import { resolveWorkPostAdoptionSettingsV1, type ChapterPostAdoptionInvalidationV1, type ChapterPostAdoptionPlanV1 } from '../prose/post-adoption-policy'
import { inspectChapterPostAdoptionPlanV1, linkChapterPostAdoptionPlanV1, runChapterPostAdoptionV1 } from '../prose/post-adoption-runner'
import type { Work } from '../types'
import { htmlToPlainText } from '../utils/html'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { readOwnedMcpNovelChapter } from './chapters'
import { assertMcpModelUnchanged, captureMcpModel, readMcpConfirmedModelConfig } from './model'

type Owner = WorkspaceOwnershipResolution
type Parent = { chapterId: number; runId: number; receiptHash: string }
export type McpProsePostAdoptionRecord = { plan: ChapterPostAdoptionPlanV1; invalidation: ChapterPostAdoptionInvalidationV1 }

function embeddingDestination(baseUrl: string, provider: string) {
  try { return new URL(baseUrl).origin } catch { return provider }
}

export async function inspectMcpProsePostAdoption(owner: Owner, chapterId: number, chapterContent: string) {
  const { config, embedding } = useAIConfigStore.getState()
  const plan = await inspectChapterPostAdoptionPlanV1({ scope: owner.scope, aiConfig: config, task: { chapterId, chapterContent } })
  const models = await Promise.all((plan.authorization?.modelRoutes ?? []).map(route =>
    captureMcpModel(route.taskType === 'memory' ? 'chapter.memory' : 'chapter.organize', owner.scope.projectId)))
  if (models.some((model, index) => {
    const route = plan.authorization?.modelRoutes[index]
    return model.provider !== route?.provider || model.model !== route.model
  })) throw new McpActionError('conflict', new ProjectCopyText('/source_bce59e018d1b71deb81b0247', 'The after-chapter model connection changed during review.'))
  const embeddingReview = plan.settings.policy === 'auto-with-budget' && !plan.reason
    && plan.settings.taskTypes.includes('retrieval') && isEmbeddingReady(embedding)
    ? { category: 'chapter.retrieval.embedding', provider: embedding.provider, model: embedding.model,
      destination: embeddingDestination(embedding.baseUrl, embedding.provider), tag: embeddingModelTag(embedding) }
    : null
  const reviewHash = hashCanonicalValueInTransactionV1({ plan, models, embeddingReview })
  const reviewedModels = [...models, ...(embeddingReview ? [embeddingReview] : [])].map(({ category, provider, model, destination }) =>
    ({ category, provider, model, destination }))
  return { plan, models, embeddingReview, reviewHash, display: {
    policy: plan.settings.policy, tasks: plan.settings.taskTypes, models: reviewedModels, reason: plan.reason,
    estimate: plan.authorization?.estimate,
  } }
}

export type McpProsePostAdoptionReview = Awaited<ReturnType<typeof inspectMcpProsePostAdoption>>

export function assertMcpProsePostAdoptionAuthority(owner: Owner, auth: McpAuthorization, plan: ChapterPostAdoptionPlanV1) {
  const guarded = new WeakSet<Transaction>()
  return async (transaction?: Transaction) => {
    if (transaction && !guarded.has(transaction)) {
      guardMcpTransaction(auth, transaction)
      guarded.add(transaction)
    }
    await assertWorkspaceCommitAuthority(auth, transaction)
    const works = transaction ? transaction.table<Work, number>(db.works.name) : db.works
    const work = await works.get(owner.scope.workId)
    if (!work || work.projectId !== owner.scope.projectId || work.worldId !== owner.scope.worldId
      || hashCanonicalValueInTransactionV1(resolveWorkPostAdoptionSettingsV1(work)) !== plan.settingsHash) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_05184686171cadb215e86510', 'The Work’s after-chapter policy changed after author review.'))
    }
  }
}

export async function settleMcpProsePostAdoption(owner: Owner, auth: McpAuthorization, parent: Parent,
  record: McpProsePostAdoptionRecord, liveReview?: McpProsePostAdoptionReview) {
  const { plan, invalidation } = record
  const base = { policy: plan.settings.policy, invalidation }
  if (plan.reason) return { ...base, state: plan.settings.policy === 'off' ? 'off' : 'blocked', reason: plan.reason }

  const chapter = await readOwnedMcpNovelChapter(owner, parent.chapterId)
  const chain = await readChapterPostAdoptionChainStatusV1({ scope: owner.scope, chapterId: parent.chapterId, parentRunId: parent.runId })
  const authorization = plan.authorization
  if (!authorization || chain.state === 'upstream-invalid' || chain.parent.projection.terminalReceiptHash !== parent.receiptHash
    || await hashChapterText(chapter.content) !== authorization.sourceTextHash) {
    return { ...base, state: 'blocked', reason: getProjectCopy().text('/source_529f634068fc6a2bbae0cdd0') }
  }
  const task = { chapterId: parent.chapterId, chapterTitle: chapter.title, chapterContent: chapter.content,
    chapterPlainText: htmlToPlainText(chapter.content), parent: { runId: parent.runId, receiptHash: parent.receiptHash, artifactHash: authorization.sourceTextHash } }
  const assertPolicy = assertMcpProsePostAdoptionAuthority(owner, auth, plan)
  let child = chain.child
  try {
    const ready = child?.projection.steps[CHAPTER_POST_ADOPTION_STEP_IDS_V1.authorization]
    if (!child || (child.contract.automationAuthorization?.taskKey === authorization.taskKey && ready?.status !== 'succeeded'
      && !(ready?.status === 'awaiting_confirmation' && authorization.policy === 'suggest')
      && !['cancelled', 'completed', 'failed', 'stale'].includes(child.projection.state))) {
      await assertPolicy()
      child = await linkChapterPostAdoptionPlanV1({ scope: owner.scope, task, plan, assertCommitAuthority: assertPolicy })
    }
  } catch (error) {
    await readAuthorizedWorkspace(auth)
    return { ...base, state: error instanceof McpActionError && error.state === 'conflict' ? 'blocked' : 'needs_verification',
      reason: error instanceof McpActionError ? error.message : getProjectCopy().text('/source_b9eccc2d754472a1c087044f') }
  }
  if (!child) return { ...base, state: 'needs_verification' }
  const prepared = { ...base, state: 'prepared', childRunId: child.run.id }
  if (!liveReview || plan.settings.policy !== 'auto-with-budget' || child.contract.automationAuthorization?.taskKey !== authorization.taskKey
    || !['running', 'awaiting_confirmation'].includes(child.projection.state)) return prepared
  const assertMayDispatch = async () => {
    await readAuthorizedWorkspace(auth)
    await assertPolicy()
    await Promise.all(liveReview.models.map(assertMcpModelUnchanged))
  }
  try {
    const aiConfig = liveReview.models.length
      ? await readMcpConfirmedModelConfig(liveReview.models, new ProjectCopyText('/source_69d8ae51af50a2dc1e0928b6', 'The reviewed after-chapter model connection is unavailable.'))
      : useAIConfigStore.getState().config
    await assertMayDispatch()
    await runChapterPostAdoptionV1({ project: owner.project, scope: owner.scope, aiConfig, task: { ...task, resumeRunId: child.run.id },
      signal: auth.signal, assertMayDispatch, assertMayCommitMemory: () => assertPolicy(Dexie.currentTransaction ?? undefined),
      async assertMayEmbed(embedding) {
        const current = useAIConfigStore.getState().embedding
        if (!liveReview.embeddingReview || !isEmbeddingReady(current) || liveReview.embeddingReview.tag !== embeddingModelTag(embedding)
          || liveReview.embeddingReview.tag !== embeddingModelTag(current)) {
          throw new McpActionError('conflict', new ProjectCopyText('/source_f99c20e8e604dd5f5cf20c96', 'The embedding connection was not approved for this author action.'))
        }
      } })
  } catch (error) {
    await readAuthorizedWorkspace(auth)
    return { ...prepared, reason: error instanceof McpActionError ? error.message : getProjectCopy().text('/source_5fab1cf274a4a25adaa67a2f') }
  }
  return prepared
}
