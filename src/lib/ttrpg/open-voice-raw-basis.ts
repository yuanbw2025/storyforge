import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
/** Original raw-retrieval proof, not today's generation input or a candidate. */
import { db } from '../db/schema'
import { canonicalStringify } from '../agent/run/hash'
import { verifyContextManifestIntegrityV2 } from '../agent/run/context-manifest'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import { loadTtrpgOpenVoiceJobReadStateForKernelV1, type TtrpgOpenVoiceJobLocatorV1 } from './open-voice-job-read-state'
import { readTtrpgOpenVoiceExecutionControlsForKernelV1 } from './open-voice-execution'
import { TTRPG_OPEN_VOICE_EXECUTION_STEP_V1 as stepId } from './open-voice-execution-input'
import * as p from './open-contract-parse'

export async function loadTtrpgOpenVoiceRawBasisForKernelV1(input: TtrpgOpenVoiceJobLocatorV1) {
  const b = await loadTtrpgOpenVoiceJobReadStateForKernelV1(input)
  if (!b.identity) p.fail(new SfForwardedCopy("/source_a76f95e75ec2ec9f78182cb7",'缺少原准确输入的读取身份'))
  const controlled = await readTtrpgOpenVoiceExecutionControlsForKernelV1({ scope: b.input.scope, sessionId: b.input.sessionId,
    runId: b.snapshot.run.id, inputArtifactHash: b.inputArtifactHash }), snapshot = controlled.snapshot
  if (snapshot.run.contractHash !== b.snapshot.run.contractHash || !['running','paused','recovering','awaiting_confirmation','completed'].includes(snapshot.projection.state)) p.fail(new SfForwardedCopy("/source_58fc1258c5560fab82a2043c",'原语音已知终态或合同变化不能借取回证据复活'))
  const requested = snapshot.events.filter(e => e.type === 'model.requested')
  if (requested.length !== 1 || requested[0].type !== 'model.requested' || requested[0].payload.stepId !== stepId
    || requested[0].payload.attempt !== 1 || requested[0].payload.bindingHash !== b.inputArtifactHash) p.fail(new SfForwardedCopy("/source_7d9ad2c52ba55af2d01c9943",'只能核查已经明确记账派发的原语音，不创建新调用'))
  const manifests = snapshot.events.filter(e => e.type === 'evidence.artifact.recorded' && e.payload.artifactKind === 'context-manifest')
  const contexts = snapshot.events.filter(e => e.type === 'context.assembled')
  if (manifests.length !== 1 || manifests[0].type !== 'evidence.artifact.recorded' || manifests[0].payload.stepId !== stepId || manifests[0].payload.attempt !== 1
    || contexts.length !== 1 || contexts[0].type !== 'context.assembled' || contexts[0].payload.stepId !== stepId || contexts[0].payload.attempt !== 1) p.fail(new SfForwardedCopy("/source_59a1f37f1f83807679815ab7",'缺少原唯一语音来源 Manifest 及其组装事件'))
  const content = await readAgentRunArtifactExactV1({ projectId: b.input.scope.projectId, artifactKind: 'context-manifest', contentHash: manifests[0].payload.contentHash })
  const value = p.json(content)
  if (!await verifyContextManifestIntegrityV2(value)) p.fail(new SfForwardedCopy("/source_b8282ac6ee992201db273d6a",'原语音 Manifest 完整性失败'))
  const m = p.record(value, ['version','runId','stepId','attempt','scope','inputBudget','totalInputTokens','sources','v1ManifestHash','manifestHash'], new SfForwardedCopy2("/source_e7f935b6bd591ef7498908e2",'original voice manifest'))
  const scope = p.object(m.scope, new SfForwardedCopy2("/source_9ad902b0fc379e3d7116afb3",'original manifest scope')), sources = p.list(m.sources, new SfForwardedCopy3("/source_5b473868e1d5195c11890e85",'original voice source'), (value, label) => p.object(value, label), 1, 1)
  const [project,world,work] = await Promise.all([db.projects.get(b.input.scope.projectId),db.worlds.get(b.input.scope.worldId),db.works.get(b.input.scope.workId)])
  const source = sources[0]
  p.integer(m.totalInputTokens, new SfForwardedCopy2("/source_f1cd35ed1fccba0836526c5c",'original input token count'), 0, Number.MAX_SAFE_INTEGER)
  p.integer(m.inputBudget, new SfForwardedCopy2("/source_9bd6032bac183f152e7e6e14",'original input forecast'), 1, Number.MAX_SAFE_INTEGER)
  if (canonicalStringify(m) !== content || m.runId !== snapshot.run.id || m.stepId !== stepId || m.attempt !== 1
    || scope.projectId !== b.input.scope.projectId || scope.worldGroupId !== null || scope.workspaceUid !== project?.workspaceUid
    || scope.worldCode !== world?.code || scope.workCode !== work?.code || !project || !world || !work
    || source.key !== 'ttrpgOpenVoiceText' || source.status !== 'included' || source.delivery !== 'full'
    || source.contentHash !== b.original.request.part.textHash || source.readerVersion !== 'ttrpg.open.local-voice-source-v1'
    || m.manifestHash !== contexts[0].payload.manifestHash ) p.fail(new SfForwardedCopy("/source_d890c54755cdaefc924e7a0b",'原语音 Manifest 与准确来源/作用域/预算不一致'))
  const rawEvents = snapshot.events.filter(e => e.type === 'evidence.artifact.recorded' && e.payload.artifactKind === 'raw-response' && e.payload.stepId === stepId && e.payload.attempt === 1)
  const responses = snapshot.events.filter(e => e.type === 'model.responded')
  if (rawEvents.length > 1 || responses.length > 1) p.fail(new SfForwardedCopy("/source_ddfd5615334f3411a87f1e7a",'原语音原始返回证据重复或冲突，保留并停止'))
  let raw: { hash: string; content: string } | null = null
  if (rawEvents[0]?.type === 'evidence.artifact.recorded') {
    const hash = rawEvents[0].payload.contentHash
    raw = { hash, content: await readAgentRunArtifactExactV1({ projectId: b.input.scope.projectId, artifactKind: 'raw-response', contentHash: hash }) }
  }
  const responded = responses[0]
  if (responded && (responded.type !== 'model.responded' || responded.payload.stepId !== stepId || responded.payload.attempt !== 1
    || !raw || responded.payload.outputHash !== raw.hash)) p.fail(new SfForwardedCopy("/source_5e99442b230116d86e6eca36",'原模型返回事件缺少准确已保存正文，不能重新取回覆盖'))
  if (snapshot.projection.state === 'awaiting_confirmation' && (!raw || !responded)) p.fail(new SfForwardedCopy("/source_f7038bbf2eb64811047d8201",'待确认候选缺少原已记账正文，不能借恢复补造'))
  await b.original.owner.assertCurrent()
  return { ...b, identity: b.identity, snapshot, controls: controlled.controls, manifestHash: p.hash(m.manifestHash, new SfForwardedCopy2("/source_fdd34e799a088e77da42f398",'original manifest hash')), raw, responded: !!responded }
}
