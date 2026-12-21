import { ProjectCopyText as SfForwardedCopy4 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
/** Finish the original read-only generator after an explicit quality review.
 * No model, media import, text adopt(), E16 or runtime write is performed. */
import { canonicalStringify as stable } from '../agent/run/hash'
import { AgentRunStoreError, appendAgentRunEventV1 } from '../agent/run/event-store'
import { createAgentRunCheckpointV1 } from '../agent/run/checkpoint'
import { AgentRunArtifactStoreError, readAgentRunArtifactExactV1, recordAgentRunArtifactV1 } from '../memory/artifact-store'
import { loadTtrpgOpenVoiceJobReadStateForKernelV1, type TtrpgOpenVoiceJobLocatorV1 } from './open-voice-job-read-state'
import { freezeTtrpgOpenVoiceSourceEvidenceV1, readTtrpgOpenVoiceSourceEvidenceForKernelV1 } from './open-voice-source-evidence'
import { TTRPG_OPEN_VOICE_EXECUTION_STEP_V1 as stepId } from './open-voice-execution-input'
import { parseTtrpgOpenVoiceQualityReviewV1, TTRPG_OPEN_VOICE_REVIEW_SCHEMA_V1 as schema,
  TTRPG_OPEN_VOICE_REVIEW_DECISION_V1 as decision, type TtrpgOpenVoiceQualityReviewV1 } from './open-voice-review-contract'
import { buildTtrpgOpenVoiceGenerationVerificationV1, ttrpgOpenVoiceQualityConfirmationV1 as confirmationPayload,
  TTRPG_OPEN_VOICE_GENERATION_VERIFIER_V1 as verifier, TTRPG_OPEN_VOICE_GENERATION_VERIFICATION_SCHEMA_V1 as verificationSchema } from './open-voice-generation-verification'
import * as p from './open-contract-parse'
import { parseTtrpgOpenVoiceQualityRejectionV1, TTRPG_OPEN_VOICE_REJECTION_SCHEMA_V1 as rejectionSchema,
  TTRPG_OPEN_VOICE_REJECTION_DECISION_V1 as rejectionDecision, type TtrpgOpenVoiceQualityRejectionV1 } from './open-voice-rejection-contract'
import { readTtrpgOpenVoiceExecutionControlsForKernelV1, TTRPG_OPEN_VOICE_CONTROL_SCHEMA_V1 } from './open-voice-execution'

type Basis = Awaited<ReturnType<typeof loadTtrpgOpenVoiceJobReadStateForKernelV1>>
type Input = TtrpgOpenVoiceJobLocatorV1 & { candidateHash: string }

async function artifacts(b: Basis, wanted: string) {
  const found: Array<{ hash: string; body: Record<string,unknown>; event: Extract<typeof b.snapshot.events[number],{type:'evidence.artifact.recorded'}> }> = []
  for (const event of b.snapshot.events) {
    if (event.type !== 'evidence.artifact.recorded' || event.payload.artifactKind !== 'source-snapshot' || event.payload.stepId != null) continue
    const content = await readAgentRunArtifactExactV1({ projectId: b.input.scope.projectId, artifactKind: 'source-snapshot', contentHash: event.payload.contentHash })
    const body = p.object(p.json(content), new SfForwardedCopy3("/source_7f525a121d0b0a20f01a96bd",'original voice review evidence'))
    if (body.schema !== wanted) continue
    if (stable(body) !== content || new TextEncoder().encode(content).length !== event.payload.byteLength) p.fail(new SfForwardedCopy2("/source_6480824066f43cb0a32f31ae",'原配音审阅工件不是准确规范正文'))
    found.push({ hash: event.payload.contentHash, body, event })
  }
  if (found.length > 1) p.fail(new SfForwardedCopy2("/source_3f0aef1fa887ed2d03ba4e5e",'原配音审阅或终验工件重复，保留证据并停止'))
  return found[0] ?? null
}

async function source(b: Basis, input: Input, evidenceArtifactHash: string) {
  const saved = await readTtrpgOpenVoiceSourceEvidenceForKernelV1({ projectId: input.scope.projectId, evidenceArtifactHash,
    candidateHash: input.candidateHash, requestKey: input.requestKey, sessionKey: b.original.request.script.sessionKey,
    runtimeSourceHash: b.original.request.script.runtimeSourceHash })
  const content = await readAgentRunArtifactExactV1({ projectId: input.scope.projectId, artifactKind: 'source-snapshot', contentHash: evidenceArtifactHash })
  const body = p.object(p.json(content), new SfForwardedCopy3("/source_5b473868e1d5195c11890e85",'original voice source'))
  for (const [name, snapshot] of [['execution',b.snapshot],['intent',b.original.snapshot]] as const) {
    const log = p.object(body[name], new SfForwardedCopy3("/source_2263ddc6c96f4b7775e6885f",'original source log')), prefix = p.list(log.events, new SfForwardedCopy4("/source_4e1aee249a62d75f83619c07",'original source prefix'), e=>e, 4096, 1)
    if (log.runId !== snapshot.run.id || log.contractHash !== snapshot.run.contractHash || log.contractJson !== snapshot.run.contractJson
      || stable(snapshot.events.slice(0,prefix.length)) !== stable(prefix)) p.fail(new SfForwardedCopy2("/source_16dfda4eb79607d99ab6fac2",'审阅来源不再对应准确原父子事件前缀'))
  }
  if (!b.snapshot.events.some(e=>e.type==='evidence.artifact.recorded' && e.payload.artifactKind==='source-snapshot'
    && e.payload.stepId == null && e.payload.contentHash===evidenceArtifactHash)) p.fail(new SfForwardedCopy2("/source_e0c89ee55d02554c727c3af4",'原 Run 没有实际保留该来源快照'))
  return saved
}

async function checkedQuality<T extends TtrpgOpenVoiceQualityReviewV1 | TtrpgOpenVoiceQualityRejectionV1>(b: Basis, input: Input,
  saved: NonNullable<Awaited<ReturnType<typeof artifacts>>>, parse: (value:unknown)=>T) {
  const review = parse(saved.body), original = await source(b,input,review.sourceEvidenceArtifactHash)
  if (stable(b.snapshot.contract.acceptance)!==stable([{id:'voice.audio-candidate',kind:'deterministic-check',required:true}])
    || stable(b.snapshot.contract.verificationPlan)!==stable([{id:'voice.audio-terminal',kind:'terminal',verifier,criterionIds:['voice.audio-candidate']}])) p.fail(new SfForwardedCopy2("/source_e10a2f9d4d90eece6a923e75",'原生成任务不是冻结的只读音频候选验收合同'))
  const capsuleEvent=b.snapshot.events.find(e=>e.type==='evidence.artifact.recorded' && e.payload.contentHash===review.sourceEvidenceArtifactHash)
  if (review.candidateHash !== input.candidateHash || review.runId !== b.snapshot.run.id || review.contractHash !== b.snapshot.run.contractHash
    || review.reviewer.viewerKey !== input.viewerKey || review.reviewer.seatKey !== original.request.script.scope.issuerSeatKey
    || review.audioContentHash !== original.audio.contentHash || review.sourceTextHash !== original.request.textHash
    || review.normalizedTextSha256 !== original.request.reading?.normalizedTextSha256 || saved.event.createdAt !== review.reviewedAt
    || review.runtimeReadEvidence.sessionKey !== original.request.script.sessionKey
    || review.runtimeReadEvidence.runtimeSourceHash !== original.request.script.runtimeSourceHash
    || review.runtimeReadEvidence.sequence < original.request.sourceRef.sequence
    || !capsuleEvent || saved.event.sequence <= capsuleEvent.sequence
    || review.runtimeReadEvidence.sequence > b.original.owner.state.lastSequence) p.fail(new SfForwardedCopy2("/source_1ac5a1783501ffb4d61c4a65",'本人审阅与准确原候选、来源或实际读取不一致'))
  const { parseProductRuntimeState, replayProductRuntimeEvents, hashProductRuntimeStateV1 } = await import('../product/runtime-core')
  const state = replayProductRuntimeEvents(parseProductRuntimeState(b.original.owner.session.initialStateJson),
    b.original.owner.events.filter(e=>e.sequence<=review.runtimeReadEvidence.sequence))
  if (state.lastSequence !== review.runtimeReadEvidence.sequence || await hashProductRuntimeStateV1(state) !== review.runtimeReadEvidence.stateHash) p.fail(new SfForwardedCopy2("/source_18860d9d4dc840e65de14703",'原配音终验缺少真实的只读运行状态'))
  return { review, original, reviewArtifactHash: saved.hash }
}
async function checkedReview(b: Basis, input: Input, saved: NonNullable<Awaited<ReturnType<typeof artifacts>>>) {
  return checkedQuality(b,input,saved,parseTtrpgOpenVoiceQualityReviewV1)
}

async function terminal(b: Basis, checked: Awaited<ReturnType<typeof checkedReview>>) {
  return buildTtrpgOpenVoiceGenerationVerificationV1({ runId: b.snapshot.run.id, generation: b.snapshot.projection.generation,
    contractHash: b.snapshot.run.contractHash, events: b.snapshot.events, inputArtifactHash: b.inputArtifactHash,
    requestKey: b.input.requestKey, review: checked.review, reviewArtifactHash: checked.reviewArtifactHash,
    lineage: { runId: b.original.snapshot.run.id, receiptHash: b.original.receipt.receiptHash,
      artifactHash: b.original.artifactHash, relation: b.snapshot.run.parentRelation! } })
}

/** Read existing original review/terminal only; never repairs or grants media rights. */
export async function readTtrpgOpenVoiceCandidateReviewV1(request: Input) {
  const input = structuredClone(request), b = await loadTtrpgOpenVoiceJobReadStateForKernelV1(input)
  const saved = await artifacts(b,schema)
  if(await artifacts(b,rejectionSchema)){
    if(saved)p.fail(new SfForwardedCopy2("/source_907af28737540af256a7675e",'同一原音频存在相互冲突的接受与拒绝工件，保留证据并停止'))
    return null
  }
  if (!saved) {
    if (b.snapshot.projection.state==='completed') p.fail(new SfForwardedCopy2("/source_620a70d4de80082c54514dd8",'已完成的原生成任务缺少本人审阅工件'))
    return null
  }
  const checked = await checkedReview(b,input,saved), expected = await terminal(b,checked), stored = await artifacts(b,verificationSchema)
  if (stored && (stored.hash !== expected.artifactHash || stable(stored.body) !== expected.content)) p.fail(new SfForwardedCopy2("/source_9bdc954cd11e5b4107f2ca09",'原配音终验正文冲突'))
  const complete = b.snapshot.projection.state === 'completed'
  if (complete && (!stored || b.snapshot.projection.terminalReceiptHash !== expected.receipt.receiptHash)) p.fail(new SfForwardedCopy2("/source_28ad40946fcb57c5b081b33a",'原配音完成标记缺少真实终验工件'))
  if (complete) {
    const confirmations=b.snapshot.events.filter(e=>e.type==='confirmation.recorded'), starts=b.snapshot.events.filter(e=>e.type==='verification.started'), ends=b.snapshot.events.filter(e=>e.type==='verification.accepted')
    const step=b.snapshot.projection.steps[stepId]
    if (confirmations.length!==1 || stable(confirmations[0].payload)!==stable(confirmationPayload(input.candidateHash,saved.hash))
      || starts.length!==1 || starts[0].type!=='verification.started' || starts[0].payload.verifierSetVersion!==verifier
      || ends.length!==1 || ends[0].type!=='verification.accepted' || ends[0].payload.receiptHash!==expected.receipt.receiptHash
      || !step || step.status!=='succeeded' || step.outputHash!==input.candidateHash
      || !(saved.event.sequence<confirmations[0].sequence && confirmations[0].sequence<starts[0].sequence && starts[0].sequence<stored!.event.sequence && stored!.event.sequence<ends[0].sequence)
      || b.snapshot.events.some(e=>['adoption.started','adoption.committed','runtime.candidate.adopted'].includes(e.type))) p.fail(new SfForwardedCopy2("/source_23a56287deb63488e73e2684",'原配音完成缺少真实的审阅、步骤和只读终验顺序'))
  }
  await b.original.owner.assertCurrent()
  return { review: checked.review, reviewArtifactHash: checked.reviewArtifactHash, runId: b.snapshot.run.id, runState: b.snapshot.projection.state,
    complete, receiptHash: complete ? expected.receipt.receiptHash : null, verificationArtifactHash: stored?.hash ?? null,
    generationAllowed: false as const, adoptionAllowed: false as const, independentListening: 'unproven' as const }
}

export async function acceptTtrpgOpenVoiceCandidateReviewV1(request: Input & {
  decision: typeof decision; listening: 'self-reported-original-listening'; judgment: 'acceptable-to-me'
}) {
  const input = structuredClone(request)
  p.literal(input.decision,decision,new SfForwardedCopy3("/source_8089e4aeb038718948f713ff",'explicit original quality review'))
  p.literal(input.listening,'self-reported-original-listening',new SfForwardedCopy3("/source_902d64c5f5b18b9bbceeb0a6",'explicit personal original listening'))
  p.literal(input.judgment,'acceptable-to-me',new SfForwardedCopy3("/source_9e00624573b30f732036b812",'personal original quality judgment'))
  p.hash(input.candidateHash,new SfForwardedCopy3("/source_896f859eefde25bf331c1294",'exact original reviewed candidate'))
  for (let attempt=0;attempt<12;attempt++) {
    try {
      const b = await loadTtrpgOpenVoiceJobReadStateForKernelV1(input), saved = await artifacts(b,schema)
      if(await artifacts(b,rejectionSchema))p.fail(new SfForwardedCopy2("/source_7f7a23ccc00495dc99689856",'本人已经拒绝这条原配音；不能改成接受或补造成功终验'))
      if (!saved) {
        if (b.snapshot.projection.state !== 'awaiting_confirmation' || b.original.owner.runtime.product.safety.status !== 'active') p.fail(new SfForwardedCopy2("/source_8266ab4669c48b93a7ca9fcc",'请先核对实际原候选并恢复有效的本人审阅状态'))
        const original = await freezeTtrpgOpenVoiceSourceEvidenceV1({ ...input, decision:'freeze-this-original-voice-source-evidence' })
        const current = await loadTtrpgOpenVoiceJobReadStateForKernelV1(input)
        if(await artifacts(current,rejectionSchema))p.fail(new SfForwardedCopy2("/source_0b08ca2a72f9d4174f597c9b",'原配音已先保存拒绝决定，不能再接受'))
        if (await artifacts(current,schema)) continue
        if (current.snapshot.projection.state !== 'awaiting_confirmation' || current.original.owner.runtime.product.safety.status !== 'active') p.fail(new SfForwardedCopy2("/source_03d7c2ece51103d5e86c77bb",'原候选审阅状态已变化'))
        const owner=current.original.owner, reviewedAt=Date.now()
        const review: TtrpgOpenVoiceQualityReviewV1 = parseTtrpgOpenVoiceQualityReviewV1({ schema,version:1,decision,candidateHash:input.candidateHash,
          sourceEvidenceArtifactHash:original.evidenceArtifactHash,runId:current.snapshot.run.id,contractHash:current.snapshot.run.contractHash,
          reviewer:{viewerKey:input.viewerKey,seatKey:original.request.script.scope.issuerSeatKey},audioContentHash:original.audio.contentHash,
          sourceTextHash:original.request.textHash,normalizedTextSha256:original.request.reading!.normalizedTextSha256,
          listening:input.listening,judgment:input.judgment,independentListening:'unproven',
          runtimeReadEvidence:{sessionKey:owner.runtime.sessionKey,runtimeSourceHash:owner.session.runtimeSourceHash,sequence:owner.state.lastSequence,stateHash:owner.stateHash},reviewedAt })
        await source(current,input,original.evidenceArtifactHash); await owner.assertCurrent()
        await recordAgentRunArtifactV1({scope:input.scope,productRuntimeSessionId:input.sessionId,runId:current.snapshot.run.id,artifactKind:'source-snapshot',
          content:stable(review),expectedLastSequence:current.snapshot.projection.lastSequence,now:reviewedAt});continue
      }
      const checked=await checkedReview(b,input,saved), step=b.snapshot.projection.steps[stepId]
      if (!step || step.candidateHash!==input.candidateHash || step.attempt!==1) p.fail(new SfForwardedCopy2("/source_f3596d08775eb23ae1671c5c",'原审阅缺少同一实际候选步骤'))
      if (b.snapshot.events.some(e=>['adoption.started','adoption.committed','runtime.candidate.adopted'].includes(e.type))) p.fail(new SfForwardedCopy2("/source_4021b32729623aa2210ca224",'只读语音生成不能冒充产品采用'))
      const confirmation=confirmationPayload(input.candidateHash,saved.hash)
      const confirmations=b.snapshot.events.filter(e=>e.type==='confirmation.recorded')
      if (confirmations.length>1 || confirmations.some(e=>stable(e.payload)!==stable(confirmation))) p.fail(new SfForwardedCopy2("/source_1e7bcf76d78bc9cbf4fd05f8",'原语音候选存在不同确认，不能补造审阅终态'))
      const append=(type:'confirmation.recorded'|'step.succeeded'|'verification.started'|'verification.accepted',payload:unknown)=>appendAgentRunEventV1({
        scope:input.scope,productRuntimeSessionId:input.sessionId,runId:b.snapshot.run.id,type,payload,expectedLastSequence:b.snapshot.projection.lastSequence
      } as Parameters<typeof appendAgentRunEventV1>[0])
      await b.original.owner.assertCurrent()
      if (!confirmations.length) { await append('confirmation.recorded',confirmation);continue }
      if (step.status==='running') { await append('step.succeeded',{stepId,attempt:1,outputHash:input.candidateHash});continue }
      if (step.status!=='succeeded' || step.outputHash!==input.candidateHash) p.fail(new SfForwardedCopy2("/source_c1edaf28d73da32462768cbb",'原生成步骤不在可终验状态'))
      if (b.snapshot.projection.state==='running') { await append('verification.started',{verifierSetVersion:verifier});continue }
      if (!['verifying','completed'].includes(b.snapshot.projection.state)) p.fail(new SfForwardedCopy2("/source_41c422be5e74b54206a3476a",'原生成任务已暂停或终止，请保留原审阅'))
      const expected=await terminal(b,checked), stored=await artifacts(b,verificationSchema)
      if (stored && (stored.hash!==expected.artifactHash || stable(stored.body)!==expected.content)) p.fail(new SfForwardedCopy2("/source_3485c48f68036b26f6904bea",'原生成终验正文已变化'))
      if (!stored) {
        if (b.snapshot.projection.state==='completed') p.fail(new SfForwardedCopy2("/source_e8e75e5c973e54da047cd1c9",'已完成原生成任务缺少真实终验正文'))
        await recordAgentRunArtifactV1({scope:input.scope,productRuntimeSessionId:input.sessionId,runId:b.snapshot.run.id,artifactKind:'source-snapshot',
          content:expected.content,expectedLastSequence:b.snapshot.projection.lastSequence});continue
      }
      if (b.snapshot.projection.state==='completed') {
        if (b.snapshot.projection.terminalReceiptHash!==expected.receipt.receiptHash) p.fail(new SfForwardedCopy2("/source_fbf92ea7bda014f9ee1fd3b9",'原生成终态回执不一致'))
        return readTtrpgOpenVoiceCandidateReviewV1(input)
      }
      await append('verification.accepted',{receiptHash:expected.receipt.receiptHash})
    } catch(error) {
      if (!(error instanceof AgentRunStoreError && error.code==='sequence_conflict') && !(error instanceof AgentRunArtifactStoreError && error.code==='sequence-conflict')) throw error
    }
  }
  p.fail(new SfForwardedCopy2("/source_391d2b9ae89cbbf1b3a14ede",'原配音审阅终验持续竞争，请明确恢复同一记录；没有重新生成或采用音轨'))
}

const rejectionFailure=(artifactHash:string)=>'ttrpg-voice-quality-rejected:'+artifactHash
const rejectionConfirmation=(candidateHash:string)=>({stepId,candidateHash,decision:'reject' as const})
async function rejectionControls(b:Basis){
  const controlled=await readTtrpgOpenVoiceExecutionControlsForKernelV1({scope:b.input.scope,sessionId:b.input.sessionId,runId:b.snapshot.run.id,inputArtifactHash:b.inputArtifactHash})
  if(stable(controlled.snapshot)!==stable(b.snapshot))throw new AgentRunStoreError('sequence_conflict',new SfForwardedCopy("/source_0df7e72d3f39ef8f51bf85a1",'原配音审阅期间账本已变化'))
  const responses=b.snapshot.events.filter(e=>e.type==='model.responded')
  if(responses.length!==1||controlled.controls.some(c=>c.payload.action==='recover-original-raw-only'&&c.payload.expectedRawResponseHash!==responses[0].payload.outputHash))p.fail(new SfForwardedCopy2("/source_567be11f5349bb2851168100",'拒绝决定缺少准确原返回或与现有取回屏障冲突'))
  return controlled.controls
}

/** Read a native original's actual negative declaration, including failed
 * terminal history. This read grants no recovery, inference or media rights. */
export async function readTtrpgOpenVoiceCandidateRejectionV1(request:TtrpgOpenVoiceJobLocatorV1&{candidateHash?:string}){
  const locator=structuredClone(request),b=await loadTtrpgOpenVoiceJobReadStateForKernelV1(locator),saved=await artifacts(b,rejectionSchema)
  if(!saved)return null
  if(await artifacts(b,schema))p.fail(new SfForwardedCopy2("/source_b123850289c481e8339a4971",'原配音有相互冲突的接受与拒绝，保留原始证据'))
  const declared=parseTtrpgOpenVoiceQualityRejectionV1(saved.body)
  const input={...locator,candidateHash:locator.candidateHash===undefined?declared.candidateHash:p.hash(locator.candidateHash,new SfForwardedCopy3("/source_ee5d78afccc676f5bc704d46",'exact rejected candidate'))}
  const checked=await checkedQuality(b,input,saved,parseTtrpgOpenVoiceQualityRejectionV1),step=b.snapshot.projection.steps[stepId]
  const controls=await rejectionControls(b),beforeDeclaration=controls.some(c=>b.snapshot.events.some(e=>e.type==='checkpoint.created'
    &&e.payload.checkpointHash===c.checkpointHash&&e.sequence<saved.event.sequence))
  const confirmations=b.snapshot.events.filter(e=>e.type==='confirmation.recorded'),failures=b.snapshot.events.filter(e=>e.type==='run.failed')
  if(!step||step.candidateHash!==input.candidateHash||step.attempt!==1||!beforeDeclaration||confirmations.length>1
    ||confirmations.some(e=>stable(e.payload)!==stable(rejectionConfirmation(input.candidateHash))||e.sequence<=saved.event.sequence)
    ||b.snapshot.events.some(e=>['verification.started','verification.accepted','adoption.started','adoption.committed','runtime.candidate.adopted'].includes(e.type)))p.fail(new SfForwardedCopy2("/source_8f6c254ece83bf5df1653acf",'原拒绝缺少唯一决定、真实先行推理屏障或被错误终验'))
  const complete=b.snapshot.projection.state==='failed'&&failures.length===1&&failures[0].payload.code===rejectionFailure(saved.hash)&&failures[0].payload.retryable===false
  if(complete&&(confirmations.length!==1||step.confirmation!=='reject'||step.status!=='failed'||failures[0].sequence<=confirmations[0].sequence))p.fail(new SfForwardedCopy2("/source_b6a8ea4a5d9ea4d836037b08",'原拒绝终态缺少准确决定与失败顺序'))
  await b.original.owner.assertCurrent()
  return {rejection:checked.review,rejectionArtifactHash:saved.hash,runId:b.snapshot.run.id,runState:b.snapshot.projection.state,complete,
    futureInferenceBlocked:true as const,generationAllowed:false as const,adoptionAllowed:false as const,independentListening:'unproven' as const}
}

export async function rejectTtrpgOpenVoiceCandidateReviewV1(request:Input&{
  decision:typeof rejectionDecision;listening:'self-reported-original-listening';judgment:'not-acceptable-to-me';reason:string
}){
  const input=structuredClone(request)
  p.literal(input.decision,rejectionDecision,new SfForwardedCopy3("/source_45d97994b9df38fa305e9a5f",'explicit original negative quality review'));p.literal(input.listening,'self-reported-original-listening',new SfForwardedCopy3("/source_1bd36ec5154cc7c970674925",'personal rejected original listening'))
  p.literal(input.judgment,'not-acceptable-to-me',new SfForwardedCopy3("/source_496cefe5eb4918a77bf2a916",'negative personal judgment'));p.hash(input.candidateHash,new SfForwardedCopy3("/source_f4120055e448f999b8e279a4",'rejected original candidate'))
  input.reason=p.text(input.reason,new SfForwardedCopy3("/source_6ed3b7f9ec93b060ca976924",'personal original rejection reason'),2000)
  let frozen:Awaited<ReturnType<typeof freezeTtrpgOpenVoiceSourceEvidenceV1>>|null=null
  for(let attempt=0;attempt<12;attempt++){
    try{
      const b=await loadTtrpgOpenVoiceJobReadStateForKernelV1(input),saved=await artifacts(b,rejectionSchema)
      if(await artifacts(b,schema))p.fail(new SfForwardedCopy2("/source_a68865ca2aa663b3f10e4baa",'本人已经保存接受声明；拒绝不能改写原决定或已采用音轨'))
      if(!saved){
        if(b.snapshot.projection.state!=='awaiting_confirmation'||b.original.owner.runtime.product.safety.status!=='active')p.fail(new SfForwardedCopy2("/source_0fac8b1956c9568b8fa7b223",'请先明确恢复准确原候选审阅，再保存拒绝'))
        frozen??=await freezeTtrpgOpenVoiceSourceEvidenceV1({...input,decision:'freeze-this-original-voice-source-evidence'})
        const current=await loadTtrpgOpenVoiceJobReadStateForKernelV1(input)
        if(await artifacts(current,schema))p.fail(new SfForwardedCopy2("/source_87f2392f4c10919b576a1055",'原配音已先保存接受声明，不能再拒绝'))
        if(await artifacts(current,rejectionSchema))continue
        if(current.snapshot.projection.state!=='awaiting_confirmation'||current.original.owner.runtime.product.safety.status!=='active')p.fail(new SfForwardedCopy2("/source_9c671cd57ac19f07e1f05e1b",'原拒绝前的审阅状态已变化'))
        await source(current,input,frozen.evidenceArtifactHash)
        const controls=await rejectionControls(current)
        await current.original.owner.assertCurrent()
        if(!controls.length){
          await createAgentRunCheckpointV1({scope:input.scope,productRuntimeSessionId:input.sessionId,runId:current.snapshot.run.id,
            expectedLastSequence:current.snapshot.projection.lastSequence,resumePayload:{schema:TTRPG_OPEN_VOICE_CONTROL_SCHEMA_V1,version:1,action:'stop-original-job',jobKey:current.jobKey,inputArtifactHash:current.inputArtifactHash}});continue
        }
        const owner=current.original.owner,reviewedAt=Date.now()
        const rejection:TtrpgOpenVoiceQualityRejectionV1=parseTtrpgOpenVoiceQualityRejectionV1({schema:rejectionSchema,version:1,decision:rejectionDecision,
          candidateHash:input.candidateHash,sourceEvidenceArtifactHash:frozen.evidenceArtifactHash,runId:current.snapshot.run.id,contractHash:current.snapshot.run.contractHash,
          reviewer:{viewerKey:input.viewerKey,seatKey:frozen.request.script.scope.issuerSeatKey},audioContentHash:frozen.audio.contentHash,sourceTextHash:frozen.request.textHash,
          normalizedTextSha256:frozen.request.reading!.normalizedTextSha256,listening:input.listening,judgment:input.judgment,independentListening:'unproven',
          runtimeReadEvidence:{sessionKey:owner.runtime.sessionKey,runtimeSourceHash:owner.session.runtimeSourceHash,sequence:owner.state.lastSequence,stateHash:owner.stateHash},reviewedAt,reason:input.reason})
        await recordAgentRunArtifactV1({scope:input.scope,productRuntimeSessionId:input.sessionId,runId:current.snapshot.run.id,artifactKind:'source-snapshot',
          content:stable(rejection),expectedLastSequence:current.snapshot.projection.lastSequence,now:reviewedAt});continue
      }
      const checked=await checkedQuality(b,input,saved,parseTtrpgOpenVoiceQualityRejectionV1)
      if(checked.review.reason!==input.reason)p.fail(new SfForwardedCopy2("/source_dc78ac01af13990aec9de416",'原拒绝原因已保存，不能用另一原因覆盖原决定'))
      const read=await readTtrpgOpenVoiceCandidateRejectionV1(input)
      if(read?.complete)return read
      if(!['awaiting_confirmation','running'].includes(b.snapshot.projection.state))p.fail(new SfForwardedCopy2("/source_e5084b4220974791bc06a0b7",'原拒绝尚待收尾；暂停须明确恢复，已失败或取消不能复活'))
      const confirmations=b.snapshot.events.filter(e=>e.type==='confirmation.recorded')
      await b.original.owner.assertCurrent()
      const owner={scope:input.scope,productRuntimeSessionId:input.sessionId,runId:b.snapshot.run.id,expectedLastSequence:b.snapshot.projection.lastSequence}
      if(!confirmations.length){await appendAgentRunEventV1({...owner,type:'confirmation.recorded',payload:rejectionConfirmation(input.candidateHash)});continue}
      await appendAgentRunEventV1({...owner,type:'run.failed',payload:{code:rejectionFailure(saved.hash),retryable:false}})
    }catch(error){
      if(error instanceof AgentRunStoreError&&error.code==='sequence_conflict'||error instanceof AgentRunArtifactStoreError&&error.code==='sequence-conflict')continue
      throw error
    }
  }
  p.fail(new SfForwardedCopy2("/source_c256dc4d79b71538e230833a",'原拒绝回执持续竞争，请读取并明确补齐同一决定；没有重新生成或采用'))
}
