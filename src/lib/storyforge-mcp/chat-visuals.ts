import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import { hashCanonicalValue } from '../agent/run/hash'
import { readChatVisualPausedV1, writeChatVisualPausedV1 } from '../character-interaction/runtime-visual-preferences'
import {
  generateChatRuntimeVisualsV1, readChatRuntimeVisualDispatchV1, readChatRuntimeVisualJobsV1, resolveChatRuntimeImageCapabilityV1,
} from '../character-interaction/runtime-visuals'
import { inspectConfiguredAgnesImageCapabilityV1 } from '../product-production/media-transport'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import {
  assertMcpAuthorization, assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization,
} from './authorization'
import { listMcpChatMedia } from './chat-media'
import { assertSameChatSave, checkMcpChatSaveHead, readMcpChatPlayer, type ChatPlayerReview } from './chat-player'
import { hashMcpModelConfig } from './model'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Preview = McpToolArguments['storyforge_chat_player_media_preview']
type Generate = McpToolArguments['storyforge_chat_player_media_generate']
type Auto = McpToolArguments['storyforge_chat_player_media_auto']
type NativeApproval = Awaited<ReturnType<typeof prepareMcpChatVisualGeneration>>
export type McpChatVisualOperation = { runIds: number[]; expectedCount: number }
const moved = () => new McpActionError('conflict', new ProjectCopyText('/source_9df4a2dcd72fd99764db996f', 'The native chat frame, media jobs or image configuration changed.'))

async function captureMcpChatImageConnection(projectId: number) {
  const config = structuredClone(useAIConfigStore.getState().config)
  const readiness = inspectConfiguredAgnesImageCapabilityV1({ projectId, config })
  return { config, readiness, model: { category: 'runtime.character.chat-runtime-visuals', provider: readiness.provider,
    model: readiness.model, destination: readiness.endpointOrigin ?? readiness.provider, hash: await hashMcpModelConfig(config) } }
}

async function planMcpChatVisuals(owner: Owner, input: Preview) {
  const { view, session } = await checkMcpChatSaveHead(owner, input)
  const plan = await readChatRuntimeVisualDispatchV1(owner.scope, input.sessionId, input.retryFailed).catch(error => {
    throw new McpActionError('not_available', error instanceof Error ? error.message : new ProjectCopyText('/source_c0e8111fe31043af55e5ad28', 'The selected image plan is unavailable.'))
  })
  if (plan.context.sequence !== input.baseSequence || plan.context.stateHash !== input.baseStateHash ||
    plan.context.releaseHash !== session.runtimeSourceHash) throw moved()
  const expected = { stateHash: plan.context.stateHash, releaseHash: plan.context.releaseHash,
    requestedKeys: plan.pending.map(request => request.key), recoverableRunIds: plan.recoverableRunIds }
  const slots = plan.pending.map(request => ({ kind: request.kind, label: request.alt }))
  return { view, session, plan, expected, slots, revision: await hashCanonicalValue({ ...expected, count: plan.count, retryFailed: input.retryFailed }) }
}

export async function previewMcpChatVisuals(owner: Owner, input: Preview) {
  const { plan, revision, slots } = await planMcpChatVisuals(owner, input)
  const { readiness } = await captureMcpChatImageConnection(owner.scope.projectId)
  return { sessionId: input.sessionId, revision, slots, requested: plan.count, maximumImages: plan.context.maximumImages,
    canGenerate: readiness.ready && slots.length > 0 && plan.count + slots.length <= plan.context.maximumImages,
    canRecover: plan.recoverableRunIds.length > 0, imageService: { available: readiness.ready, model: readiness.model, destination: readiness.endpointOrigin } }
}

export async function prepareMcpChatVisualGeneration(owner: Owner, input: Generate) {
  const { view, session, plan, expected, revision, slots } = await planMcpChatVisuals(owner, input)
  if (input.expectedRevision !== revision) throw moved()
  if (!slots.length && !plan.recoverableRunIds.length) throw new McpActionError('conflict', new ProjectCopyText('/source_14cf4546ac5054b0a494750a', 'There are no new or retained images to process at this save head.'))
  if (plan.count + slots.length > plan.context.maximumImages) throw new McpActionError('conflict', new ProjectCopyText('/source_496d4924e6e808dd1e819304', 'The remaining image limit cannot cover this frame.'))
  const connection = slots.length ? await captureMcpChatImageConnection(owner.scope.projectId) : undefined
  if (connection && !connection.readiness.ready) throw new McpActionError('not_available', connection.readiness.issue ?? new ProjectCopyText('/source_09d321dbea7dd27a53d93b6c', 'Configure the native image service in StoryForge.'))
  const review: ChatPlayerReview = { action: 'media-generate', baseSequence: view.baseSequence, scene: view.scene?.title,
    visuals: { slots, recoverable: plan.recoverableRunIds.length, retryFailed: input.retryFailed } }
  return { view, session, review, expected, model: connection?.model, expectedCount: slots.length + plan.recoverableRunIds.length }
}

export async function recoverMcpChatVisualOperation(owner: Owner, sessionId: number, operation: McpChatVisualOperation): Promise<McpResult> {
  await readMcpChatPlayer(owner, sessionId)
  const jobs = (await readChatRuntimeVisualJobsV1(owner.scope, sessionId)).filter(job => operation.runIds.includes(job.runId))
  const images = jobs.map(job => ({ runId: job.runId, kind: job.request.kind, status: job.status, participantKey: job.request.participantKey,
    ...(job.asset && { assetKey: job.asset.assetKey, assetHash: job.asset.contentHash }), receiptPending: !!job.issue && job.status === 'available' }))
  const result = { sessionId, expectedCount: operation.expectedCount, images }
  if (images.some(image => image.status === 'unknown' || image.receiptPending)) return { state: 'needs_verification', result }
  if (images.some(image => image.status === 'failed')) return { state: 'failed', result }
  if (images.length !== operation.expectedCount) return { state: 'needs_verification', result }
  return { state: 'committed', result }
}

export async function generateMcpChatVisuals(owner: Owner, auth: McpAuthorization, input: Generate, approved: Pick<NativeApproval, 'model' | 'expectedCount'>,
  bind: (operation: McpChatVisualOperation) => Promise<void>): Promise<McpResult> {
  const prepared = await prepareMcpChatVisualGeneration(owner, input)
  if (prepared.model?.hash !== approved.model?.hash || prepared.expectedCount !== approved.expectedCount) throw moved()
  const imageProjectId = owner.scope.projectId
  const cfg = prepared.model ? await captureMcpChatImageConnection(imageProjectId) : undefined
  if (prepared.model?.hash !== cfg?.model.hash) throw moved()
  const capability = cfg && await resolveChatRuntimeImageCapabilityV1(imageProjectId, cfg.config)
  const operation: McpChatVisualOperation = { runIds: [], expectedCount: prepared.expectedCount }
  await bind(operation)
  await generateChatRuntimeVisualsV1({ scope: owner.scope, sessionId: input.sessionId, signal: auth.signal,
    capability, retryFailed: input.retryFailed, host: { expected: prepared.expected,
      onRunCreated: async runId => {
        operation.runIds.push(runId)
        await bind({ ...operation, runIds: [...operation.runIds] })
      },
      assertDispatchAuthority: async () => {
        const current = await readAuthorizedWorkspace(auth)
        await checkMcpChatSaveHead(current, input)
        if (!cfg || cfg.model.hash !== (await captureMcpChatImageConnection(imageProjectId)).model.hash) throw moved()
        assertMcpAuthorization(auth)
      },
      assertCommitAuthority: async session => {
        await assertWorkspaceCommitAuthority(auth)
        assertSameChatSave(session, prepared.session)
      },
    } })
  return recoverMcpChatVisualOperation(await readAuthorizedWorkspace(auth), input.sessionId, operation)
}

export async function prepareMcpChatVisualAuto(owner: Owner, input: Auto) {
  const { view } = await checkMcpChatSaveHead(owner, input)
  const listed = await listMcpChatMedia(owner, input)
  if (!listed.runtime) throw mcpUnavailable()
  if (listed.runtime.paused !== input.expectedPaused) throw moved()
  const review: ChatPlayerReview = { action: 'media-auto', baseSequence: view.baseSequence, scene: view.scene?.title,
    visuals: { paused: input.paused } }
  return { view, review }
}

export async function changeMcpChatVisualAuto(owner: Owner, auth: McpAuthorization, input: Auto) {
  await prepareMcpChatVisualAuto(owner, input)
  if (readChatVisualPausedV1(input.sessionId) !== input.expectedPaused) throw moved()
  assertMcpAuthorization(auth)
  if (input.paused !== input.expectedPaused) writeChatVisualPausedV1(input.sessionId, input.paused)
  const paused = readChatVisualPausedV1(input.sessionId)
  if (paused !== input.paused) throw moved()
  return { sessionId: input.sessionId, paused, changed: paused !== input.expectedPaused }
}
