import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { assertAgentRunArtifactRecordIntegrityV1 } from '../memory/artifact-record'
import Dexie from 'dexie'
/** Export-frozen historical runtime evidence. This proves provenance, never current dispatch/adoption authority. */
import { db } from '../db/schema'
import type { AgentRunContract, AnyAgentRunEventV1 } from '../types'
import { parseAgentRunContract } from '../agent/run/contract'
import { parseAgentRunEventV1 } from '../agent/run/event-schema'
import { replayAgentRunEventsV1 } from '../agent/run/projection'
import { readInstanceAgentRunV1 } from '../agent/run/event-store'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { readAgentRunArtifactExactV1, AgentRunArtifactStoreError } from '../memory/artifact-store'
import { parseTtrpgRuntimeStateV2 } from './open-runtime-contract'
import { assertTtrpgOpenFrozenContextSourcesV1, ttrpgOpenModelPurposeForSkillV1 } from './open-model-purpose-contract'
import * as p from './open-contract-parse'
import type { WorkspaceScope } from '../types'
import type { TtrpgOpenAgentEvidenceV1 } from './open-model-call-evidence'
import { assertInstanceBinding } from '../product/runtime-instances'
import { verifyContextManifestIntegrityV2 } from '../agent/run/context-manifest'
import type { TtrpgOpenInputEvidenceV1 } from './open-input-evidence'
import { TTRPG_OPEN_PUBLIC_SITUATION_SKILL_V1, readTtrpgOpenPublicSituationObjectiveV1 } from './open-public-situation-authorization-contract'

interface TtrpgOpenRunOriginBaseV1 {
  schema: 'storyforge.ttrpg-open-run-origin'
  sourceRunId: number; sourceProjectId: number; sourceSessionId: number; sessionKey: string
  workspaceUid: string; worldCode: string; workCode: string
  contractJson: string; contractHash: string; events: AnyAgentRunEventV1[]; originHash: string
}
export type TtrpgOpenRunOriginV1 = TtrpgOpenRunOriginBaseV1 & (
  { version: 1 } | { version: 2; phase: 'public-request-preparation' } | { version: 3; phase: 'voice-intent-only' })
function hash(value: unknown): Promise<string> {
  const pending = hashCanonicalValue(value)
  return Dexie.currentTransaction ? Dexie.waitFor(pending) : pending
}
function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_9471e476e165ff5bfeac77ba", `[ttrpg-run-portability] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }

/** Closed, zero-model human intent. This is not an executable voice profile. */
function isVoiceIntentContract(contract: AgentRunContract): boolean {
  return contract.version === 1 && contract.objective.startsWith('ttrpg.open.voice-intent:') && contract.objective.length > 'ttrpg.open.voice-intent:'.length
    && !!contract.scope.runtime && contract.scope.worldGroupId == null && !contract.scope.chapterIds?.length && !contract.scope.outlineNodeIds?.length
    && !contract.scope.productProduction && !contract.ownership && !contract.lineage && !contract.executionBindings
    && !!contract.runtimeBindingHash && !contract.permissions.contextSourceKeys.length && !contract.permissions.writeTargets.length
    && contract.budget.maxModelCalls === 0 && contract.budget.maxToolCalls === 1 && contract.budget.maxInputTokens === 0
    && contract.budget.maxOutputTokens === 0 && contract.budget.maxAttemptsPerStep === 1
}

/** Only the two owner locators of a closed TTRPG runtime contract may change. */
function semanticContract(contract: AgentRunContract) {
  if (isVoiceIntentContract(contract)) return { ...contract, scope: { ...contract.scope, projectId: 1, runtime: { ...contract.scope.runtime!, productRuntimeSessionId: 1 } } }
  if (contract.version !== 3 || contract.executionBoundary !== 'product-runtime' || !contract.scope.runtime
    || contract.scope.worldGroupId != null || contract.scope.chapterIds?.length || contract.scope.outlineNodeIds?.length
    || contract.scope.productProduction || contract.ownership || contract.lineage || contract.executionBindings?.length !== 1
    || contract.permissions.writeTargets.length) fail(new SfProjectCopyText("/source_99cbc16cd1c002dece66e0fe",'原始证据仅支持闭集实例运行契约'))
  const binding = contract.executionBindings[0], purpose = ttrpgOpenModelPurposeForSkillV1(binding.skillId)
  if (binding.version !== 2 || binding.stepId !== purpose.stepId || !binding.formalEntry) fail(new SfProjectCopyText("/source_c16611ce3b42ec0faed8e741",'原始证据缺少准确冻结 Skill/正式入口'))
  assertTtrpgOpenFrozenContextSourcesV1(binding.skillId, contract.permissions.contextSourceKeys)
  return { ...contract, scope: { ...contract.scope, projectId: 1, runtime: { ...contract.scope.runtime, productRuntimeSessionId: 1 } } }
}
function semanticEvent(event: AnyAgentRunEventV1) {
  if (event.generation !== 1 || event.type === 'contract.revised') fail(new SfProjectCopyText("/source_20b7a9787737ce037ef4b131",'原始运行证据不支持重写契约代际'))
  const payload = event.type === 'contract.accepted' ? { ...event.payload,
    contractJson: canonicalStringify(semanticContract(parseAgentRunContract(JSON.parse(event.payload.contractJson!)))) } : event.payload
  return { sequence: event.sequence, generation: event.generation, type: event.type, payload, createdAt: event.createdAt,
    worldGroupId: event.worldGroupId }
}
async function assertHistoricalInputIdentity(content: string, origin: TtrpgOpenRunOriginV1) {
  let value: Partial<TtrpgOpenInputEvidenceV1>
  try { value = JSON.parse(content) } catch { return }
  if (!value || value.schema !== 'storyforge.ttrpg-open-input-evidence') return
  const manifest = value.manifest, preflight = value.preflight
  const integrity = verifyContextManifestIntegrityV2(manifest)
  if (!await (Dexie.currentTransaction ? Dexie.waitFor(integrity) : integrity) || !manifest || !preflight
    || manifest.runId !== origin.sourceRunId || manifest.scope.projectId !== origin.sourceProjectId
    || manifest.scope.workspaceUid !== origin.workspaceUid || manifest.scope.worldCode !== origin.worldCode || manifest.scope.workCode !== origin.workCode
    || preflight.runId !== origin.sourceRunId || preflight.stepId !== manifest.stepId || preflight.attempt !== manifest.attempt
    || !origin.events.some(event => event.type === 'model.requested' && event.payload.stepId === preflight.stepId
      && event.payload.attempt === preflight.attempt && event.payload.bindingHash === preflight.promptHash)) fail(new SfProjectCopyText("/source_3e9282d020c06c62c54acbcd",'原始输入与来源身份不一致'))
}

export async function parseTtrpgOpenRunOriginV1(json: string): Promise<TtrpgOpenRunOriginV1> {
  if (typeof json !== 'string' || json.length > 8_000_000) fail(new SfProjectCopyText("/source_5935e21550a7c59ba241dddb",'原始证据超过单记录预算'))
  const value = p.object(JSON.parse(json), new SfForwardedCopy("/source_b443d55bd1b88f9f1bc5145c",'runtime origin'))
  if (value.version !== 1 && value.version !== 2 && value.version !== 3) fail(new SfProjectCopyText("/source_169bc0c78046111462077583",'原始证据版本不受支持'))
  const row = p.record(value, ['schema','version','sourceRunId','sourceProjectId','sourceSessionId','sessionKey',
    'workspaceUid','worldCode','workCode','contractJson','contractHash','events','originHash', ...(value.version !== 1 ? ['phase'] : [])], new SfForwardedCopy("/source_b443d55bd1b88f9f1bc5145c",'runtime origin'))
  const sourceRunId = p.integer(row.sourceRunId, new SfForwardedCopy("/source_e216216090232a50b44c66ba",'origin run'), 1, Number.MAX_SAFE_INTEGER)
  const sourceProjectId = p.integer(row.sourceProjectId, new SfForwardedCopy("/source_1ba1986246ebe20502b3f64f",'origin project'), 1, Number.MAX_SAFE_INTEGER)
  const sourceSessionId = p.integer(row.sourceSessionId, new SfForwardedCopy("/source_c8ed131c233faaeceacfe262",'origin session'), 1, Number.MAX_SAFE_INTEGER)
  const contractJson = p.text(row.contractJson, new SfForwardedCopy("/source_727c12d5b2b67be574ccb1b9",'origin contract'), 2_000_000), contract = parseAgentRunContract(JSON.parse(contractJson))
  semanticContract(contract)
  const events = p.list(row.events, new SfForwardedCopy3("/source_63ebf9f0709baeb838043f95",'origin events'), value => parseAgentRunEventV1(value), 10000, 1)
  const contractHash = p.hash(row.contractHash, new SfForwardedCopy("/source_1536072d16ff68a25584e502",'origin contract hash'))
  if (await hash(contract) !== contractHash || contract.scope.projectId !== sourceProjectId
    || contract.scope.runtime!.productRuntimeSessionId !== sourceSessionId
    || events.some(event => event.runId !== sourceRunId || event.projectId !== sourceProjectId || event.contractHash !== contractHash)) fail(new SfProjectCopyText("/source_3cb2bcedd5738de0f8cef985",'原始契约、身份与事件不一致'))
  const projection = replayAgentRunEventsV1(events)
  if (projection.errors.length || projection.state === 'recovery_required') fail(new SfProjectCopyText("/source_0070323b0e6705d61b3f1809",'原始事件不能严格重放'))
  if (row.version === 1 && !events.some(event => event.type === 'model.requested')) fail(new SfProjectCopyText("/source_e5b03743f7cb64648af73263",'原始事件不能严格重放为真实请求'))
  if (row.version === 2 && (contract.executionBindings?.[0].skillId !== TTRPG_OPEN_PUBLIC_SITUATION_SKILL_V1
    || !readTtrpgOpenPublicSituationObjectiveV1(contract.objective) || contract.budget.maxModelCalls !== 1
    || contract.budget.maxToolCalls !== 0 || contract.budget.maxAttemptsPerStep !== 1)) fail(new SfProjectCopyText("/source_fa6fd682ea0c68abe2eeb6a4",'准备阶段封存只允许准确的共同局势原 Run，不能假冒已发生请求'))
  if (row.version === 3 && (!isVoiceIntentContract(contract) || events.some(e => e.type === 'model.requested' || e.type === 'model.responded' || e.type === 'tool.called' || e.type === 'tool.returned'))) fail(new SfProjectCopyText("/source_0189b6b360633851311bc829",'配音意图封存不允许模型执行或伪造已发送状态'))
  if (row.version !== 3 && isVoiceIntentContract(contract)) fail(new SfProjectCopyText("/source_a26eba72bdba96778f59b4b6",'零模型配音意图必须保留独立的只读归档阶段'))
  const generation = row.version === 1 ? { version: 1 as const } : row.version === 3 ? { version: 3 as const,
    phase: p.literal(row.phase, 'voice-intent-only', new SfForwardedCopy("/source_8514b97d8a894323b18f827a",'origin voice phase')) } : { version: 2 as const,
    phase: p.literal(row.phase, 'public-request-preparation', new SfForwardedCopy("/source_d3b61f63105da74a79f32796",'origin preparation phase')) }
  const result: TtrpgOpenRunOriginV1 = { schema: p.literal(row.schema, 'storyforge.ttrpg-open-run-origin', new SfForwardedCopy("/source_13fe1692dd38da8420a1460e",'origin schema')),
    ...generation, sourceRunId, sourceProjectId, sourceSessionId,
    sessionKey: p.key(row.sessionKey, new SfForwardedCopy2("/source_d835cd029604c12f714ee920",'origin session key')), workspaceUid: p.text(row.workspaceUid, new SfForwardedCopy("/source_a8ca1c90869d05dcb33009b3",'origin workspace UID'), 512),
    worldCode: p.text(row.worldCode, new SfForwardedCopy("/source_084ab19f9d598fe8e31fb3df",'origin world code'), 512), workCode: p.text(row.workCode, new SfForwardedCopy("/source_9a1395da79ff2c1cd3f04c8e",'origin work code'), 512),
    contractJson, contractHash, events, originHash: p.hash(row.originHash, new SfForwardedCopy("/source_2e90ae4466ee8f318dbd978a",'origin hash')) }
  const { originHash, ...body } = result
  if (await hash(body) !== originHash) fail(new SfProjectCopyText("/source_299507e7052de5cd041ddcf2",'原始证据 hash 不一致'))
  return result
}

/** Validates the complete old event prefix and retained bytes against the actual current owner. */
export async function readTtrpgOpenRunOriginV1(runId: number, mode: 'archive' | 'recovery' = 'recovery'): Promise<TtrpgOpenRunOriginV1 | null> {
  const row = await db.agentRuns.get(runId)
  if (!row?.portableRuntimeOriginJson) return null
  if (row.productRuntimeSessionId == null || row.workId != null) fail(new SfProjectCopyText("/source_5cf79bd62d39b054f01be89b",'运行来源不能借用其他 owner'))
  const origin = await parseTtrpgOpenRunOriginV1(row.portableRuntimeOriginJson)
  if (origin.version !== 1 && mode !== 'archive') fail(new SfProjectCopyText("/source_18c7cc9a209b6a1d85dbc9c4",'导入的准备记录仅供审计，不是可恢复派发的模型请求'))
  const session = await db.productRuntimeSessions.get(row.productRuntimeSessionId)
  if (!session || session.kind !== 'ttrpg' || session.worldId == null || session.workId == null) fail(new SfProjectCopyText("/source_8a64ae71e0a94026b9c40c77",'实际跑团实例不存在'))
  const scope = { projectId: row.projectId, worldId: session.worldId, workId: session.workId }
  const [project, world, work] = await Promise.all([db.projects.get(scope.projectId), db.worlds.get(scope.worldId), db.works.get(scope.workId)])
  const runtime = parseTtrpgRuntimeStateV2(JSON.parse(session.initialStateJson).ttrpg)
  if (session.projectId !== row.projectId || runtime?.sessionKey !== origin.sessionKey || !project?.workspaceUid
    || world?.projectId !== row.projectId || work?.worldId !== session.worldId
    || world?.code !== origin.worldCode || work?.code !== origin.workCode) fail(new SfProjectCopyText("/source_7e89326a54401d38037b49dc",'原始证据与实际稳定身份不一致'))
  // A cloned workspace intentionally receives a fresh UID on collision. The old UID stays provenance only.
  const snapshot = await readInstanceAgentRunV1(scope, runId)
  if (canonicalStringify(semanticContract(snapshot.contract)) !== canonicalStringify(semanticContract(parseAgentRunContract(JSON.parse(origin.contractJson))))) fail(new SfProjectCopyText("/source_a9a74e13eb89d99beeb20cc1",'重绑定改变了本地主键之外的契约内容'))
  for (const event of origin.events) {
    const current = snapshot.events[event.sequence - 1]
    if (!current || canonicalStringify(semanticEvent(current)) !== canonicalStringify(semanticEvent(event))) fail(new SfProjectCopyText("/source_f228de2c0c7b4a2ba203f8c5",'重绑定后的实际账本不含原始事件前缀'))
    if (event.type !== 'evidence.artifact.recorded') continue
    const artifact = await db.agentRunArtifacts.where('[projectId+artifactKind+contentHash]').equals([row.projectId, event.payload.artifactKind, event.payload.contentHash]).first()
    if (mode === 'archive' && artifact?.retentionState === 'evidence-pruned') {
      const integrity = assertAgentRunArtifactRecordIntegrityV1(artifact)
      await (Dexie.currentTransaction ? Dexie.waitFor(integrity) : integrity)
      if (artifact.byteLength !== event.payload.byteLength) fail(new SfProjectCopyText("/source_235c43451d74fdb009f8fcf9",'原始裁剪工件的字节回执不一致'))
      continue
    }
    const content = await readAgentRunArtifactExactV1({ projectId: row.projectId, artifactKind: event.payload.artifactKind, contentHash: event.payload.contentHash })
    if (new TextEncoder().encode(content).byteLength !== event.payload.byteLength) fail(new SfProjectCopyText("/source_7a7e09c27fb4948992fac6dd",'原始工件字节回执不一致'))
    if (event.payload.artifactKind === 'source-snapshot') await assertHistoricalInputIdentity(content, origin)
  }
  return origin
}

/** Export owner freezes real evidence before physical IDs are remapped. Old backups remain read-only when absent. */
export async function freezeTtrpgOpenRunOriginForExportV1(runId: number, expected?: { contractHash: string; lastSequence: number }): Promise<string | undefined> {
  const row = await db.agentRuns.get(runId)
  if (!row) fail(new SfProjectCopyText("/source_37c87d1668d1d3b2224a1de0",'实际导出 Run 不存在'))
  if (expected && (row.contractHash !== expected.contractHash || row.lastSequence !== expected.lastSequence)) fail(new SfProjectCopyText("/source_63de1630df11815c106371c2",'导出期间 Run 已变化，请重新导出'))
  if (row.portableRuntimeOriginJson) { await readTtrpgOpenRunOriginV1(runId, 'archive'); return row.portableRuntimeOriginJson }
  if (row.productRuntimeSessionId == null) return undefined
  const session = await db.productRuntimeSessions.get(row.productRuntimeSessionId)
  if (!session || session.kind !== 'ttrpg' || session.worldId == null || session.workId == null) return undefined
  const state = (await import('../product/runtime-core')).readProductRuntimeState
  const runtime = parseTtrpgRuntimeStateV2((await state(session.id!)).ttrpg)
  const calls = runtime?.openRun?.coordination.calls.filter(call => call.runContractHash === row.contractHash) ?? []
  // Preserve the old no-call export boundary for every unrelated/legacy runtime Run.
  const declared = JSON.parse(row.contractJson) as AgentRunContract
  const declaresPublicPreparation = row.contractVersion === 3 && declared.executionBindings?.length === 1
    && declared.executionBindings[0].skillId === TTRPG_OPEN_PUBLIC_SITUATION_SKILL_V1
  if (isVoiceIntentContract(declared)) {
    const scope = { projectId: row.projectId, worldId: session.worldId, workId: session.workId }
    const snapshot = await readInstanceAgentRunV1(scope, runId)
    if (expected && (snapshot.run.contractHash !== expected.contractHash || snapshot.run.lastSequence !== expected.lastSequence)) fail(new SfProjectCopyText("/source_7347d0f4357bb432cfe62138",'导出期间配音意图已变化'))
    const [project, world, work] = await Promise.all([db.projects.get(scope.projectId), db.worlds.get(scope.worldId), db.works.get(scope.workId)])
    if (!runtime || !project?.workspaceUid || !world?.code || !work?.code) fail(new SfProjectCopyText("/source_0f72d309296e9c4b823a32d4",'配音意图缺少原稳定身份'))
    const body = { schema: 'storyforge.ttrpg-open-run-origin' as const, version: 3 as const, phase: 'voice-intent-only' as const,
      sourceRunId: runId, sourceProjectId: row.projectId, sourceSessionId: session.id!, sessionKey: runtime.sessionKey,
      workspaceUid: project.workspaceUid, worldCode: world.code, workCode: work.code,
      contractJson: snapshot.run.contractJson, contractHash: snapshot.run.contractHash, events: snapshot.events }
    const json = canonicalStringify({ ...body, originHash: await hash(body) })
    await parseTtrpgOpenRunOriginV1(json)
    return json
  }
  if (!calls.length && !declaresPublicPreparation) return undefined
  const scope = { projectId: row.projectId, worldId: session.worldId, workId: session.workId }
  const snapshot = await readInstanceAgentRunV1(scope, runId)
  if (expected && (snapshot.run.contractHash !== expected.contractHash || snapshot.run.lastSequence !== expected.lastSequence)) fail(new SfProjectCopyText("/source_63de1630df11815c106371c2",'导出期间 Run 已变化，请重新导出'))
  // Valid older runtime ledgers remain exportable without receiving a newly invented origin.
  if (snapshot.contract.version !== 3 || snapshot.contract.executionBindings?.length !== 1
    || snapshot.contract.executionBindings[0].version !== 2 || !snapshot.contract.executionBindings[0].formalEntry) return undefined
  const publicRun = snapshot.contract.executionBindings[0].skillId === TTRPG_OPEN_PUBLIC_SITUATION_SKILL_V1
  if (!calls.length && !publicRun) return undefined
  // Same contracts can occur in failed/retried preparations: only exact recorded request/Manifest selects this Run.
  const verified = []
  const { verifyTtrpgOpenModelCallEvidenceV1, readTtrpgOpenModelCallRunsV1 } = await import('./open-model-call-evidence')
  const owners = await readTtrpgOpenModelCallRunsV1({ scope, sessionId: session.id!, calls })
  const ownsCall = owners.some(owner => owner.id === runId)
  if (!ownsCall && !publicRun) return undefined
  for (const call of ownsCall ? calls : []) {
    if (!snapshot.events.some(event => event.type === 'model.requested' && event.payload.bindingHash === call.requestHash)) continue
    try { await verifyTtrpgOpenModelCallEvidenceV1({ scope, sessionId: session.id!, runId, call, mode: 'finish' }) }
    catch (error) {
      if (error instanceof AgentRunArtifactStoreError && error.code === 'evidence-pruned') return undefined
      throw error
    }
    verified.push(call)
  }
  if (!verified.length && !publicRun) return undefined
  semanticContract(snapshot.contract)
  const [project, world, work] = await Promise.all([db.projects.get(scope.projectId), db.worlds.get(scope.worldId), db.works.get(scope.workId)])
  if (!project?.workspaceUid || !world?.code || !work?.code) fail(new SfProjectCopyText("/source_bc0418a0a274f095683fc203",'导出原始证据缺少稳定工作区身份'))
  const generation = verified.length ? { version: 1 as const } : { version: 2 as const, phase: 'public-request-preparation' as const }
  const body = { schema: 'storyforge.ttrpg-open-run-origin' as const, ...generation,
    sourceRunId: runId, sourceProjectId: row.projectId, sourceSessionId: session.id!, sessionKey: runtime!.sessionKey,
    workspaceUid: project.workspaceUid, worldCode: world.code, workCode: work.code,
    contractJson: snapshot.run.contractJson, contractHash: snapshot.run.contractHash, events: snapshot.events }
  const json = canonicalStringify({ ...body, originHash: await hash(body) })
  await parseTtrpgOpenRunOriginV1(json)
  return json
}

/** Exact historical owner lookup for recovery diagnostics/cancellation; MUST NOT authorize sending or adopting. */
export async function readTtrpgOpenImportedCallOwnerV1(input: { scope: WorkspaceScope; sessionId: number; requestKey: string; runId?: number }) {
  await assertInstanceBinding(input.sessionId, input.scope)
  const { readProductRuntimeState } = await import('../product/runtime-core')
  const runtime = parseTtrpgRuntimeStateV2((await readProductRuntimeState(input.sessionId)).ttrpg)
  const call = runtime?.openRun?.coordination.calls.find(call => call.requestKey === input.requestKey)
  if (!call) fail(new SfProjectCopyText("/source_a79bf8e27aa58bf9b183f88c",'原请求不属于此运行实例'))
  const rows = await db.agentRuns.where('productRuntimeSessionId').equals(input.sessionId).toArray()
  const matches: Array<{ runId: number; origin: TtrpgOpenRunOriginV1; evidence: TtrpgOpenAgentEvidenceV1 }> = []
  for (const row of rows) {
    if (row.id == null || !row.portableRuntimeOriginJson || input.runId !== undefined && row.id !== input.runId) continue
    const origin = await parseTtrpgOpenRunOriginV1(row.portableRuntimeOriginJson)
    if (origin.version !== 1) continue // A pre-reservation Run never proves a model call, even with coincident IDs/hashes.
    if (origin.sessionKey !== call.createdRef.sessionKey || origin.contractHash !== call.runContractHash
      || !origin.events.some(event => event.type === 'model.requested' && event.payload.stepId === call.stepId
        && event.payload.attempt === call.attempt && event.payload.bindingHash === call.requestHash)) continue
    await readTtrpgOpenRunOriginV1(row.id)
    const refs = origin.events.filter((event): event is Extract<AnyAgentRunEventV1, { type: 'evidence.artifact.recorded' }> => event.type === 'evidence.artifact.recorded')
    let exactInput = false
    for (const ref of refs) {
      if (ref.payload.artifactKind !== 'source-snapshot' || ref.payload.stepId !== call.stepId || ref.payload.attempt !== call.attempt) continue
      const body = JSON.parse(await readAgentRunArtifactExactV1({ projectId: row.projectId, artifactKind: 'source-snapshot', contentHash: ref.payload.contentHash })) as Partial<TtrpgOpenInputEvidenceV1>
      if (body.schema !== 'storyforge.ttrpg-open-input-evidence' || body.manifest?.manifestHash !== call.inputManifestHash) continue
      const integrity = verifyContextManifestIntegrityV2(body.manifest)
      if (!await (Dexie.currentTransaction ? Dexie.waitFor(integrity) : integrity) || body.manifest.runId !== origin.sourceRunId
        || body.manifest.scope.projectId !== origin.sourceProjectId || body.manifest.scope.workspaceUid !== origin.workspaceUid
        || body.manifest.scope.worldCode !== origin.worldCode || body.manifest.scope.workCode !== origin.workCode
        || body.preflight?.promptHash !== call.requestHash || body.preflight.runId !== origin.sourceRunId
        || body.preflight.stepId !== call.stepId || body.preflight.attempt !== call.attempt) fail(new SfProjectCopyText("/source_a15a341e6fc9d6cb13c4d665",'原始输入不能准确绑定此请求'))
      exactInput = true
    }
    if (!exactInput) continue
    const snapshot = await readInstanceAgentRunV1(input.scope, row.id)
    const artifacts: TtrpgOpenAgentEvidenceV1['artifacts'] = []
    for (const ref of refs) {
      const artifact = await db.agentRunArtifacts.where('[projectId+artifactKind+contentHash]').equals([row.projectId, ref.payload.artifactKind, ref.payload.contentHash]).first()
      if (!artifact || artifact.retentionState !== 'available') fail(new SfProjectCopyText("/source_512822f0f267881c8f9b1303",'原始工件在读取期间已变化'))
      if (!artifacts.some(previous => previous.id === artifact.id)) artifacts.push(artifact)
    }
    matches.push({ runId: row.id, origin, evidence: { run: snapshot.run, events: await db.agentRunEvents.where('runId').equals(row.id).sortBy('sequence'), artifacts } })
  }
  if (matches.length > 1) fail(new SfProjectCopyText("/source_07613713b635377e0ae6d906",'原请求匹配了多份原始账本，必须先核对'))
  return matches[0] ?? null
}
