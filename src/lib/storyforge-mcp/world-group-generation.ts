import { ProjectCopyText } from '../../i18n/project-copy-value'
import { getLang } from '../../i18n'
import type { Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { usePromptStore } from '../../stores/prompt'
import { readAgentRunV1 } from '../agent/run/event-store'
import { hashCanonicalValueInTransactionV1 as hash, hashTextInTransactionV1 } from '../agent/run/hash'
import * as suggest from '../agent/run/world-suggest-durable'
import * as expand from '../agent/run/worldview-expand-durable'
import { ModelDispatchGuardRejectedV1 } from '../ai/codex-transport'
import { WORLDVIEW_EXPAND_FIELDS_V1 } from '../ai/world-group-ai'
import { readAgentRunArtifactExactV1, recordAgentRunArtifactV1 } from '../memory/artifact-store'
import type { WorldGroup, Worldview } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readOwnedRows } from '../workspace/scope'
import { assertMcpAuthorization, assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable,
  readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpActualModel, readMcpConfirmedModelConfig, type McpCapturedModel } from './model'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Target = McpToolArguments['storyforge_world_structure_generation_source']['target']
type Start = McpToolArguments['storyforge_world_structure_generation_start']
type Status = McpToolArguments['storyforge_world_structure_generation_status']['target']
type Read = McpToolArguments['storyforge_world_structure_generation_read']
type Decide = McpToolArguments['storyforge_world_structure_generation_change']
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_11e597798b24916ef8541d21', 'The native world source, candidate or run sequence changed.'))
const fingerprint = (operationId: string) => hash({ worldGroupDecision: operationId })
const targetLabel = (target: Target) => target.kind === 'suggest' ? new ProjectCopyText('/source_57024cca04e09217b21ccc69', '世界建议') : new ProjectCopyText('/source_1028ffc923e73b4f81eb0577', '六字段扩写')

export const worldGroupModelCategory = (target: Target) => target.kind === 'suggest' ? 'world-group.suggest' : 'world-group.expand'

async function currentTargetRun(owner: Owner, target: Target) {
  return target.kind === 'suggest' ? suggest.readRecoverableWorldSuggestRunV1({ scope: owner.scope })
    : expand.readRecoverableWorldviewExpandRunV1({ scope: owner.scope, worldGroupId: target.worldGroupId })
}

export async function readMcpWorldGroupGenerationSource(owner: Owner, target: Target, locale = getLang()) {
  if (!owner.project.enableMultiWorld) throw mcpUnavailable()
  const prompts = usePromptStore.getState()
  if (!prompts.loaded) await prompts.init()
  const source = target.kind === 'suggest' ? await suggest.readWorldSuggestSourceV1(owner.scope, locale)
    : await expand.readWorldviewExpandSourceV1(owner.scope, target.worldGroupId, locale).catch(() => { throw mcpUnavailable() })
  const active = await currentTargetRun(owner, target)
  return { target, ...source, activeRunId: active?.snapshot.run.id ?? null }
}

export async function previewMcpWorldGroupGenerationStart(owner: Owner, input: Start, locale = getLang()) {
  const source = await readMcpWorldGroupGenerationSource(owner, input.target, locale)
  if (source.revision !== input.expectedRevision || source.activeRunId) throw changed()
  return {
    title: source.title,
    field: {
      label: targetLabel(input.target),
      value: source.title,
      proposed: input.target.kind === 'suggest'
        ? input.target.concept?.trim() || new ProjectCopyText('/source_5756850bd2cc4a8d1602420b', '沿用作品简介和已有世界建议新世界')
        : new ProjectCopyText('/source_1e75e2ae91d0fabf06f03a42', '以所选世界组的原生资料生成六字段候选'),
    },
  }
}

async function readRun(owner: Owner, runId: number) {
  const identity = await readAgentRunV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  if (identity.contract.executionBindings?.some(binding => binding.stepId === suggest.WORLD_SUGGEST_STEP_ID_V1)) {
    const record = await suggest.readWorldSuggestRunV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
    return { ...record, kind: 'suggest' as const, stepId: suggest.WORLD_SUGGEST_STEP_ID_V1 }
  }
  if (identity.contract.executionBindings?.some(binding => binding.stepId === expand.WORLDVIEW_EXPAND_STEP_ID_V1)) {
    const record = await expand.readWorldviewExpandRunV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
    return { ...record, kind: 'expand' as const, stepId: expand.WORLDVIEW_EXPAND_STEP_ID_V1 }
  }
  throw mcpUnavailable()
}

type Run = Awaited<ReturnType<typeof readRun>>

function describeRun(run: Run) {
  const { snapshot, candidate, stepId, intent } = run
  const projection = snapshot.projection
  const step = projection.steps[stepId]
  return { kind: run.kind, runId: snapshot.run.id, worldGroupId: snapshot.run.worldGroupId ?? null,
    lastSequence: projection.lastSequence, state: projection.state, stepState: step?.status ?? null,
    candidateHash: candidate?.candidateHash ?? null, candidateRecorded: step?.candidateHash === candidate?.candidateHash && !!candidate,
    itemCount: run.kind === 'suggest' ? run.candidate?.worlds.length ?? 0 : run.candidate ? WORLDVIEW_EXPAND_FIELDS_V1.length : 0,
    adoptionPending: !!intent && !projection.terminalReceiptHash, receiptHash: projection.terminalReceiptHash ?? null,
    responses: snapshot.events.flatMap(event => event.type === 'evidence.artifact.recorded' && event.payload.stepId === stepId
      && event.payload.artifactKind === 'raw-response' ? [{ responseHash: event.payload.contentHash, byteLength: event.payload.byteLength }] : []),
    interruption: [...snapshot.events].reverse().find(event => event.type === 'run.paused' || event.type === 'run.cancelled')?.payload.reason ?? null }
}

async function readAppliedData(owner: Owner, run: Run) {
  if (run.kind === 'suggest' && run.intent && run.candidate) {
    const oldIds = new Set(run.candidate.worldGroupsBaseline.map(group => group.id))
    const rows = await readOwnedRows<WorldGroup>(owner.scope, 'worldGroups', { owner: 'world' })
    const groups = run.intent.formalItems.flatMap(written => {
      const group = rows.find(group => group.id != null && !oldIds.has(group.id)
        && Object.entries(written).every(([field, value]) => (Reflect.get(group, field) ?? null) === value))
      return group ? [{ id: group.id, name: group.name }] : []
    })
    return { current: groups.length === run.intent.formalItems.length, groups }
  }
  if (run.kind === 'expand' && run.intent && run.candidate) {
    const { worldGroupId, values, worldviewRecordId } = run.candidate
    const rows = await readOwnedRows<Worldview>(owner.scope, 'worldviews', { owner: 'world' })
    const current = rows.find(row => row.worldGroupId === worldGroupId)
    return { current: !!current && (worldviewRecordId == null || worldviewRecordId === current.id)
        && WORLDVIEW_EXPAND_FIELDS_V1.every(field => current[field] === values[field]),
      recordId: current?.id ?? null, worldGroupId }
  }
  return null
}

async function readRunResult(owner: Owner, run: Run): Promise<McpResult> {
  const summary = describeRun(run)
  const applied = summary.receiptHash ? await readAppliedData(owner, run) : null
  const state = summary.state === 'cancelled' ? 'cancelled'
    : summary.state === 'failed' ? 'failed'
    : summary.receiptHash && applied?.current ? 'committed'
    : summary.candidateRecorded && summary.stepState === 'awaiting_confirmation' && !summary.adoptionPending ? 'candidate_ready'
    : 'needs_verification'
  return { state, result: { ...summary, ...(applied && { applied }) } }
}

export async function getMcpWorldGroupGeneration(owner: Owner, query: Status) {
  const runId = 'runId' in query ? query.runId : (await currentTargetRun(owner, query))?.snapshot.run.id
  if (!runId) return { run: null }
  const run = await readRun(owner, runId)
  return { run: (await readRunResult(owner, run)).result }
}

export async function recoverMcpWorldGroupGenerationStart(owner: Owner, runId: number) {
  return readRunResult(owner, await readRun(owner, runId))
}

function withWorldGroupRun<T>(owner: Owner, target: Target, work: () => Promise<T>) {
  const locks = globalThis.navigator?.locks
  if (!locks) return work()
  const { projectId, worldId, workId } = owner.scope
  const targetId = target.kind === 'suggest' ? 'suggest' : target.worldGroupId
  return locks.request(`storyforge:world-group:${projectId}:${worldId}:${workId}:${targetId}`, { ifAvailable: true }, async lock => {
    if (!lock) throw new McpActionError('conflict', new ProjectCopyText('/source_74b6dd9e3b64f4afdaf9370f', 'This native world task is already active.'))
    return await work()
  })
}

export async function startMcpWorldGroupGeneration(auth: McpAuthorization, owner: Owner, input: Start, model: McpCapturedModel | undefined,
  onRunPrepared: (runId: number) => Promise<void>, stop?: AbortSignal): Promise<McpResult> {
  const locale = getLang()
  return withWorldGroupRun(owner, input.target, async () => {
    if (stop?.aborted) return { state: 'cancelled' }
    await previewMcpWorldGroupGenerationStart(await readAuthorizedWorkspace(auth), input, locale)
    const aiConfig = await readMcpConfirmedModelConfig([model], new ProjectCopyText('/source_05cbe92f5373cdbb8e3f612f', 'The confirmed world authoring model is not ready.'))
    const signal = stop ? AbortSignal.any([auth.signal, stop]) : auth.signal
    const category = worldGroupModelCategory(input.target)
    let runId: number | undefined
    const common = { scope: owner.scope, aiConfig, signal, locale,
      async onRunPrepared(id: number) { runId = id; await onRunPrepared(id) },
      async beforeModelDispatch(config: typeof aiConfig) {
        const current = await readAuthorizedWorkspace(auth)
        const source = await readMcpWorldGroupGenerationSource(current, input.target, locale)
        if (source.revision !== input.expectedRevision || source.activeRunId !== runId) throw changed()
        await assertMcpActualModel([model], config, category)
        await assertWorkspaceCommitAuthority(auth)
      },
    }
    try {
      if (input.target.kind === 'suggest') await suggest.generateWorldSuggestCandidateV1({ ...common, authorConcept: input.target.concept ?? '' })
      else await expand.generateWorldviewExpandCandidateV1({ ...common, worldGroupId: input.target.worldGroupId })
    } catch (error) {
      if (error instanceof ModelDispatchGuardRejectedV1) throw error.cause
      if (!runId || auth.signal.aborted) throw error
      return readRunResult(await readAuthorizedWorkspace(auth), await readRun(owner, runId))
    }
    if (!runId) throw mcpUnavailable()
    const current = await readAuthorizedWorkspace(auth)
    return readRunResult(current, await readRun(current, runId))
  })
}

async function checkRun(owner: Owner, input: Pick<Decide, 'runId' | 'expectedLastSequence'>) {
  const run = await readRun(owner, input.runId)
  const summary = describeRun(run)
  if (summary.lastSequence !== input.expectedLastSequence) throw changed()
  return { run, summary }
}

export async function readMcpWorldGroupGenerationPart(owner: Owner, input: Read) {
  const { run, summary } = await checkRun(owner, input)
  const { part } = input
  let content: string
  if (part.kind === 'candidate') {
    if (!run.candidate || run.candidate.candidateHash !== part.hash) throw changed()
    content = JSON.stringify(run.candidate, null, 2)
  } else {
    if (!summary.responses.some(item => item.responseHash === part.hash)) throw mcpUnavailable()
    content = await readAgentRunArtifactExactV1({ projectId: owner.scope.projectId, artifactKind: 'raw-response', contentHash: part.hash })
  }
  return { summary, content, contentHash: hash(content),
    filename: `storyforge-world-${run.kind}-${input.runId}.${part.kind === 'response' ? 'txt' : 'json'}`,
    mimeType: part.kind === 'response' ? 'text/plain;charset=utf-8' : 'application/json' }
}

function checkedWorldIndexes(run: Extract<Run, { kind: 'suggest' }>, selection: readonly number[] | undefined) {
  if (!run.candidate || !selection?.length || new Set(selection).size !== selection.length
    || selection.some(index => !run.candidate?.worlds[index])) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_2470f7db71eb13411dae9f1f', 'Select distinct existing entries from the original world suggestion candidate.'))
  }
  return selection
}

const fieldLabels = {
  worldOrigin: new ProjectCopyText('/source_1317d9a20b9e2fa32417e5dc', '世界起源'), powerHierarchy: new ProjectCopyText('/source_f71f5cf9fae80b67e219ff4d', '力量层级'), continentLayout: new ProjectCopyText('/source_65dd588991a2d79cc951f5f4', '大陆格局'),
  climateByRegion: new ProjectCopyText('/source_f8dcbeb064821d8dabaac07f', '气候分布'), races: new ProjectCopyText('/source_26897d36707a74bb47b684c2', '种族分布'), factionLayout: new ProjectCopyText('/source_b5f22012a67be85aaebc091c', '势力格局'),
}

export async function previewMcpWorldGroupGenerationDecision(owner: Owner, input: Decide) {
  const { run, summary } = await checkRun(owner, input)
  const { change } = input
  const target: Target = run.kind === 'suggest' ? { kind: 'suggest' } : { kind: 'expand', worldGroupId: summary.worldGroupId! }
  const title = run.kind === 'expand' && run.candidate ? run.candidate.worldGroupSnapshot.name : owner.world.name
  const label = targetLabel(target)
  if (change.kind === 'abandon') {
    if (run.candidate || run.intent || !['planned', 'running', 'paused'].includes(summary.state)) throw changed()
    return { run, target, title, fields: [{ label, value: ((p0, p1) => new ProjectCopyText('/source_5d9f3bdac221c121bd96fabe', `原任务 #${p0} · ${p1}`, { p0, p1 }))(summary.runId, summary.state), proposed: new ProjectCopyText('/source_6d0a36e126d722b29e1cff40', '结束原任务及本次等待') }] }
  }
  if (!run.candidate || summary.candidateHash !== change.candidateHash) throw changed()
  if (change.kind === 'recover') {
    if (summary.state !== 'running' || summary.candidateRecorded || run.intent) throw changed()
    return { run, target, title, fields: [{ label, value: ((p0) => new ProjectCopyText('/source_c49817257ea65e6d52efdf64', `原候选 · ${p0}`, { p0 }))(change.candidateHash), proposed: new ProjectCopyText('/source_a340435dfeb881cc46c69749', '恢复原候选至待作者审阅') }] }
  }
  if (change.kind === 'resume-adoption') {
    if (!run.intent || !['awaiting_confirmation', 'running', 'verifying'].includes(summary.state)) throw changed()
  } else if (summary.stepState !== 'awaiting_confirmation' || run.intent) throw changed()
  if (change.kind === 'reject') return { run, target, title, fields: [{ label, value: ((p0) => new ProjectCopyText('/source_c49817257ea65e6d52efdf64', `原候选 · ${p0}`, { p0 }))(change.candidateHash), proposed: new ProjectCopyText('/source_05b2721ff4c8770fc1c3f969', '拒绝本次候选') }] }
  if (!owner.project.enableMultiWorld) throw changed()
  if (run.kind === 'suggest') {
    const indexes = checkedWorldIndexes(run, change.kind === 'adopt' ? change.selectedIndexes : run.intent?.selectedIndexes)
    const entries = indexes.map(index => run.candidate!.worlds[index])
    return { run, target, title, indexes, fields: entries.map(world => ({ label: world.name, proposed: JSON.stringify(world, null, 2) })) }
  }
  if (change.kind === 'adopt' && change.selectedIndexes !== undefined) throw new McpActionError('invalid_input', new ProjectCopyText('/source_04af5263503031215508d1be', 'Review the native six-field candidate as a whole.'))
  const { candidate } = run
  return { run, target, title, fields: WORLDVIEW_EXPAND_FIELDS_V1.map(field => ({ label: fieldLabels[field],
    value: String(candidate.worldviewBaseline.fields[field] ?? ''), proposed: candidate.values[field] })) }
}

function resumableDecisionEvidence(run: Run, operationFingerprint: string, action: 'recover' | 'resume-adoption') {
  const sourceHash = action === 'recover' ? run.candidate?.candidateHash : run.intent?.intentHash
  if (!sourceHash) throw changed()
  return JSON.stringify({ type: 'world-group-recovery', action, operationFingerprint, sourceHash })
}

export async function applyMcpWorldGroupGenerationDecision(auth: McpAuthorization, owner: Owner, input: Decide, operationId: string): Promise<McpResult> {
  const first = await previewMcpWorldGroupGenerationDecision(owner, input)
  return withWorldGroupRun(owner, first.target, async () => {
    const current = await readAuthorizedWorkspace(auth)
    const { run, indexes } = await previewMcpWorldGroupGenerationDecision(current, input)
    const guarded = new WeakSet<Transaction>()
    const authority = { lastSequence: input.expectedLastSequence,
      ...(input.change.kind !== 'recover' && input.change.kind !== 'abandon' && { candidateHash: input.change.candidateHash }),
      operationFingerprint: fingerprint(operationId),
      async assertCommitAuthority(transaction?: Transaction) {
        if (transaction && !guarded.has(transaction)) {
          guardMcpTransaction(auth, transaction)
          guarded.add(transaction)
        }
        await assertWorkspaceCommitAuthority(auth, transaction)
      } }
    const { kind } = input.change
    if (kind === 'recover' || kind === 'resume-adoption') {
      const evidence = await recordAgentRunArtifactV1({
        scope: owner.scope, runId: input.runId, expectedLastSequence: input.expectedLastSequence,
        artifactKind: 'tool-result', content: resumableDecisionEvidence(run, authority.operationFingerprint, kind),
        assertCommitAuthority: authority.assertCommitAuthority,
      })
      authority.lastSequence = evidence.snapshot.projection.lastSequence
    }
    const exact = { scope: owner.scope, runId: input.runId, authority }
    if (input.change.kind === 'abandon') {
      if (run.kind === 'suggest') await suggest.abandonWorldSuggestRunV1(exact)
      else await expand.abandonWorldviewExpandRunV1(exact)
    } else if (input.change.kind === 'recover') {
      if (run.kind === 'suggest') await suggest.recoverWorldSuggestCandidateV1(exact)
      else await expand.recoverWorldviewExpandCandidateV1(exact)
    } else if (run.kind === 'suggest') {
      if (input.change.kind === 'reject') await suggest.rejectWorldSuggestCandidateV1(exact)
      else await suggest.adoptWorldSuggestCandidateV1({ ...exact, selectedIndexes: indexes })
    } else {
      const group = { ...exact, worldGroupId: run.snapshot.run.worldGroupId! }
      if (input.change.kind === 'reject') await expand.rejectWorldviewExpandCandidateV1(group)
      else await expand.adoptWorldviewExpandCandidateV1(group)
    }
    assertMcpAuthorization(auth)
    return readRunResult(await readAuthorizedWorkspace(auth), await readRun(current, input.runId))
  })
}

export async function recoverMcpWorldGroupGenerationDecision(owner: Owner, runId: number, operationId: string) {
  const run = await readRun(owner, runId)
  const key = fingerprint(operationId)
  if (run.intent?.operationFingerprint === key || run.snapshot.events.some(event => event.type === 'run.cancelled'
    && event.payload.operationFingerprint === key)) return readRunResult(owner, run)
  const hashes = [
    ...(run.candidate ? [hashTextInTransactionV1(resumableDecisionEvidence(run, key, 'recover'))] : []),
    ...(run.intent ? [hashTextInTransactionV1(resumableDecisionEvidence(run, key, 'resume-adoption'))] : []),
  ]
  if (run.snapshot.events.some(event => event.type === 'evidence.artifact.recorded'
    && event.payload.artifactKind === 'tool-result' && hashes.includes(event.payload.contentHash))) return readRunResult(owner, run)
}
