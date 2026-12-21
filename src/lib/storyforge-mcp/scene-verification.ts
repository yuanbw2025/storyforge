import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import { hashCanonicalValue } from '../agent/run/hash'
import { resolveRequestConfig } from '../ai/client'
import { ModelDispatchGuardRejectedV1 } from '../ai/codex-transport'
import { isAIConfigReady } from '../ai/config-readiness'
import { db } from '../db/schema'
import { workPath } from '../home/catalog'
import { currentSceneVerificationRun, prepareSceneVerification, runSceneVerification, SCENE_VERIFY_CATEGORY, stopSceneVerification,
  type SceneVerificationTarget } from '../scene-verification'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpModelUnchanged, hashMcpModelConfig, type captureMcpModel } from './model'

type Owner = WorkspaceOwnershipResolution
type Source = McpToolArguments['storyforge_scene_verify_source']
type Generate = McpToolArguments['storyforge_scene_verify_generate']
type Status = McpToolArguments['storyforge_scene_verify_report_status']
type Read = McpToolArguments['storyforge_scene_verify_report_read']
type Stop = McpToolArguments['storyforge_scene_verify_stop']
export type SceneVerificationReview = { title: string; worldGroup: string | null; action: 'generate' | 'read' | 'stop';
  input?: Source; description?: string; sources?: string[]; reportState?: string }

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_c5fb6a42071ea21a6a3c9dfe', 'The current native scene research or its sources changed. Read its current revision.'))

async function verificationTarget(owner: Owner, args: Status) {
  const multiWorld = Boolean(owner.project.enableMultiWorld)
  const worldGroupId = args.worldGroupId ?? null
  const target: SceneVerificationTarget = { scope: owner.scope, worldGroupId, multiWorld }
  const title = owner.project.workspacePurpose === 'world-engine' ? owner.world.name : owner.work.title
  const group = worldGroupId === null ? null : await db.worldGroups.get(worldGroupId)
  if (worldGroupId !== null && (!multiWorld || !group || !await assertRecordInScope(owner.scope, 'worldGroups', group, { owner: 'world' })))
    throw mcpUnavailable()
  return { target, title, worldGroup: group?.name ?? null }
}

export async function getMcpSceneVerificationSource(owner: Owner, input: Source) {
  const context = await verificationTarget(owner, input)
  const prepared = await prepareSceneVerification(context.target, input).catch(error => {
    throw new McpActionError('conflict', error instanceof Error ? error.message : new ProjectCopyText('/source_ac176f771cf7a6f0bb6ce4c2', 'The native scene research sources could not be prepared.'))
  })
  const { title, worldGroup, target } = context
  const sourceHash = await hashCanonicalValue({ target, messages: prepared.messages, contextSources: prepared.contextSources })
  return { context, prepared, summary: { title, worldGroup, worldGroupId: target.worldGroupId, sourceHash, sources: prepared.sourceLabels,
    path: workPath(owner, 'scene-verify') } }
}

export async function previewMcpSceneVerification(owner: Owner, input: Generate) {
  const prepared = await getMcpSceneVerificationSource(owner, input)
  if (prepared.summary.sourceHash !== input.sourceHash || currentSceneVerificationRun(prepared.context.target)?.state === 'running') throw changed()
  const config = useAIConfigStore.getState().config
  if (!isAIConfigReady(resolveRequestConfig(config, { category: SCENE_VERIFY_CATEGORY, projectId: owner.scope.projectId }).config))
    throw new McpActionError('conflict', new ProjectCopyText('/source_4704d8cb279ccb41dfb35e1c', 'Set an available connection for StoryForge scene research.'))
  const { requestKey: _requestKey, sourceHash: _sourceHash, ...request } = input
  const { title, worldGroup, sources } = prepared.summary
  const review: SceneVerificationReview = { title, worldGroup, action: 'generate', input: request, sources }
  return { ...prepared, review }
}

export async function runMcpSceneVerification(owner: Owner, auth: McpAuthorization, input: Generate,
  operationId: string, approved: Awaited<ReturnType<typeof captureMcpModel>> | undefined) {
  await assertMcpModelUnchanged(approved)
  const { context, prepared } = await previewMcpSceneVerification(owner, input)
  await runSceneVerification(context.target, prepared, { operationId, description: input.scene, signal: auth.signal, assertDispatch: async config => {
    const current = await readAuthorizedWorkspace(auth)
    await assertMcpModelUnchanged(approved)
    if (approved?.hash !== await hashMcpModelConfig(config) || (await getMcpSceneVerificationSource(current, input)).summary.sourceHash !== input.sourceHash)
      throw changed()
    await readAuthorizedWorkspace(auth)
    await assertMcpModelUnchanged(approved)
  } }).catch(error => { throw error instanceof ModelDispatchGuardRejectedV1 ? error.cause : error })
  const result = await recoverMcpSceneVerification(await readAuthorizedWorkspace(auth), input, operationId)
  if (!result) throw changed()
  return result
}

export async function getMcpSceneReport(owner: Owner, args: Status) {
  const context = await verificationTarget(owner, args)
  const run = currentSceneVerificationRun(context.target)
  const report = run && run.state !== 'running' && run.output.length > 0 ? run.output : undefined
  const summary = { title: context.title, worldGroup: context.worldGroup, worldGroupId: context.target.worldGroupId,
    reportId: run?.operationId ?? null, reportState: run?.state ?? 'empty', sourceLabels: run?.sourceLabels ?? [],
    expectedRevision: report === undefined ? null : await hashCanonicalValue({ id: run?.operationId, output: report, state: run?.state }),
    path: workPath(owner, 'scene-verify') }
  return { context, run, report, summary }
}

export async function readMcpSceneReport(owner: Owner, args: Read) {
  const result = await getMcpSceneReport(owner, args)
  if (result.summary.reportId !== args.reportId || result.summary.expectedRevision !== args.expectedRevision || result.report === undefined) throw changed()
  const review: SceneVerificationReview = { title: result.context.title, worldGroup: result.context.worldGroup, action: 'read',
    description: result.run?.description, sources: result.summary.sourceLabels, reportState: result.summary.reportState }
  return { ...result, report: result.report, review }
}

export async function previewMcpSceneStop(owner: Owner, args: Stop) {
  const result = await getMcpSceneReport(owner, args)
  if (result.summary.reportId !== args.reportId || result.summary.reportState !== 'running') throw changed()
  const review: SceneVerificationReview = { title: result.context.title, worldGroup: result.context.worldGroup, action: 'stop',
    description: result.run?.description, sources: result.summary.sourceLabels }
  return { ...result, review }
}

export async function stopMcpSceneVerification(owner: Owner, auth: McpAuthorization, args: Stop) {
  const { context } = await previewMcpSceneStop(owner, args)
  await readAuthorizedWorkspace(auth)
  const completion = stopSceneVerification(context.target, args.reportId)
  if (!completion) throw changed()
  await completion
  const result = await recoverMcpSceneVerification(await readAuthorizedWorkspace(auth), args, args.reportId)
  if (result?.state !== 'cancelled') throw changed()
  return result
}

export async function recoverMcpSceneVerification(owner: Owner, args: Status, operationId: string) {
  const { summary } = await getMcpSceneReport(owner, args)
  if (summary.reportId !== operationId || summary.reportState === 'running') return undefined
  if (summary.reportState === 'complete' && summary.expectedRevision) return { state: 'completed' as const, result: summary }
  if (summary.reportState === 'cancelled') return { state: 'cancelled' as const, result: summary }
  return { state: 'needs_verification' as const, result: summary }
}
