import type { WorkspaceContentRevisionVectorV1 } from '../authoring/content-revision'
import type { AgentContextEvidence } from './context-policy'
import type { PromptExecutionEvidenceV1 } from './prompt-execution'

export const HARNESS_LIFECYCLE_STAGE_IDS_V1 = [
  'author-edits-saved',
  'context-frozen',
  'candidate-persisted',
  'adoptable',
  'terminal-verified',
] as const

export type HarnessLifecycleStageIdV1 = typeof HARNESS_LIFECYCLE_STAGE_IDS_V1[number]
export type HarnessLifecycleStageStatusV1 = 'passed' | 'pending' | 'blocked' | 'unavailable'

export interface HarnessLifecycleStageEvidenceV1 {
  id: HarnessLifecycleStageIdV1
  label: string
  status: HarnessLifecycleStageStatusV1
  detail: string
}

export interface HarnessLifecycleEvidenceV1 {
  version: 1
  runId: number | null
  candidateEventId: number | null
  contentRevisionHash?: string
  contextManifestHash?: string
  candidateHash?: string
  adoptionHash?: string
  terminalReceiptHash?: string
  contextEvidence?: AgentContextEvidence
  promptExecutionEvidence?: PromptExecutionEvidenceV1
  stages: HarnessLifecycleStageEvidenceV1[]
}

export const HARNESS_LIFECYCLE_STAGE_LABELS_V1: Readonly<Record<HarnessLifecycleStageIdV1, string>> = Object.freeze({
  'author-edits-saved': '作者编辑已保存',
  'context-frozen': '上下文已冻结',
  'candidate-persisted': '候选已持久化',
  adoptable: '候选可采纳',
  'terminal-verified': '终态已验证',
})

/** Canonical V1 evidence bytes. Display resources may evolve independently;
 * these existing record values remain the compatibility witness. */
export const HARNESS_LIFECYCLE_DETAIL_TEXTS_V1 = Object.freeze({
  stageRevisionFrozen: '内容修订向量已冻结', stageLegacyNoSave: '旧候选没有保存屏障证据',
  stageManifestBound: 'Context Manifest 已绑定', stageLegacyNoManifest: '旧候选没有 Context Manifest',
  stageCandidateEvent: '候选事件 #', stageMissingCandidate: '缺少候选事件或候选哈希',
  stageWaitingAuthor: '等待作者确认', stageMissingEvidence: '缺少完整前置证据',
  stageReceiptAfterAdoption: '采纳后由确定性终态验证器签发回执',
  stageAdoptionCommitted: '作者确认且正式采纳已提交',
  stageReceiptIssued: '确定性终验已签发回执', stageWaitingCandidates: '等待本轮其余候选完成确认',
  stageBlockedCodes: '终验阻断：', stageReliabilityBlocked: '创作可靠性门禁尚未通过',
} as const)
export const HARNESS_LIFECYCLE_CODE_SEPARATOR_V1 = '、'

function stage(
  id: HarnessLifecycleStageIdV1,
  status: HarnessLifecycleStageStatusV1,
  detail: string,
): HarnessLifecycleStageEvidenceV1 {
  return { id, label: HARNESS_LIFECYCLE_STAGE_LABELS_V1[id], status, detail }
}

export function buildPendingHarnessLifecycleEvidenceV1(input: {
  runId?: number
  candidateEventId?: number
  contentRevision?: WorkspaceContentRevisionVectorV1
  contextManifestHash?: string
  candidateHash?: string
  contextEvidence?: AgentContextEvidence
  promptExecutionEvidence?: PromptExecutionEvidenceV1
  blockedReason?: string
}): HarnessLifecycleEvidenceV1 {
  const saved = Boolean(input.contentRevision?.vectorHash)
  const contextFrozen = Boolean(input.contextEvidence && input.contextManifestHash)
  const persisted = Boolean(input.candidateEventId && input.candidateHash)
  const adoptable = saved && contextFrozen && persisted && !input.blockedReason
  return {
    version: 1,
    runId: input.runId ?? null,
    candidateEventId: input.candidateEventId ?? null,
    ...(input.contentRevision ? { contentRevisionHash: input.contentRevision.vectorHash } : {}),
    ...(input.contextManifestHash ? { contextManifestHash: input.contextManifestHash } : {}),
    ...(input.candidateHash ? { candidateHash: input.candidateHash } : {}),
    ...(input.contextEvidence ? { contextEvidence: input.contextEvidence } : {}),
    ...(input.promptExecutionEvidence ? { promptExecutionEvidence: input.promptExecutionEvidence } : {}),
    stages: [
      stage(
        'author-edits-saved',
        saved ? 'passed' : 'unavailable',
        saved ? HARNESS_LIFECYCLE_DETAIL_TEXTS_V1.stageRevisionFrozen : HARNESS_LIFECYCLE_DETAIL_TEXTS_V1.stageLegacyNoSave,
      ),
      stage(
        'context-frozen',
        contextFrozen ? 'passed' : 'unavailable',
        contextFrozen ? HARNESS_LIFECYCLE_DETAIL_TEXTS_V1.stageManifestBound : HARNESS_LIFECYCLE_DETAIL_TEXTS_V1.stageLegacyNoManifest,
      ),
      stage(
        'candidate-persisted',
        persisted ? 'passed' : 'unavailable',
        persisted ? `${HARNESS_LIFECYCLE_DETAIL_TEXTS_V1.stageCandidateEvent}${input.candidateEventId}` : HARNESS_LIFECYCLE_DETAIL_TEXTS_V1.stageMissingCandidate,
      ),
      stage(
        'adoptable',
        adoptable ? 'passed' : input.blockedReason ? 'blocked' : 'unavailable',
        input.blockedReason ?? (adoptable ? HARNESS_LIFECYCLE_DETAIL_TEXTS_V1.stageWaitingAuthor : HARNESS_LIFECYCLE_DETAIL_TEXTS_V1.stageMissingEvidence),
      ),
      stage('terminal-verified', 'pending', HARNESS_LIFECYCLE_DETAIL_TEXTS_V1.stageReceiptAfterAdoption),
    ],
  }
}

export function buildSettledHarnessLifecycleEvidenceV1(input: {
  pending: HarnessLifecycleEvidenceV1
  adoptionHash: string
  terminal: 'passed' | 'pending' | 'blocked'
  terminalReceiptHash?: string
  terminalDetail: string
}): HarnessLifecycleEvidenceV1 {
  return {
    ...input.pending,
    adoptionHash: input.adoptionHash,
    ...(input.terminalReceiptHash ? { terminalReceiptHash: input.terminalReceiptHash } : {}),
    stages: input.pending.stages.map(item => (
      item.id === 'adoptable'
        ? stage('adoptable', 'passed', HARNESS_LIFECYCLE_DETAIL_TEXTS_V1.stageAdoptionCommitted)
        : item.id === 'terminal-verified'
          ? stage('terminal-verified', input.terminal, input.terminalDetail)
          : item
    )),
  }
}
