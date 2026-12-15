import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import {z} from 'zod'
import type {AgentRunSnapshotV1} from '../agent/run/event-store'
import {hashCanonicalValue} from '../agent/run/hash'
import {parseVerificationReceiptV1, verifyVerificationReceiptIntegrityV1} from '../agent/run/verification-receipt'
import {readAgentRunArtifactExactV1, recordAgentRunArtifactV1} from '../memory/artifact-store'
import type {VerificationReceiptV1, WorkspaceScope} from '../types'

/** Frozen verifier identity opts new choice runs into full receipt retention.
 * Existing completed runs keep their original verifier and evidence boundary. */
export const CHAT_ACTION_TERMINAL_VERIFIER_V2 = 'character-chat-action-terminal-v2'
const envelope = z.object({schema: z.literal('storyforge.chat-action-terminal-receipt'), version: z.literal(1), receipt: z.unknown()}).strict()
const enabled = (snapshot: AgentRunSnapshotV1) => snapshot.contract.verificationPlan.some(plan => plan.id === 'runtime.terminal' && plan.verifier === CHAT_ACTION_TERMINAL_VERIFIER_V2)
function fail(message: string | SfProjectCopyFragment): never {throw ((sfErrorP0) => new SfProjectCopyError("/source_918bb192259dc6a278d73ccc", `[chat-terminal-receipt] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))}

export async function readChatActionTerminalReceiptV1(scope: WorkspaceScope, snapshot: AgentRunSnapshotV1): Promise<VerificationReceiptV1 | null> {
  if (!enabled(snapshot)) return null
  const found = []
  for (const event of snapshot.events) {
    if (event.type !== 'evidence.artifact.recorded' || event.payload.artifactKind !== 'tool-result' || event.payload.stepId != null) continue
    const value = JSON.parse(await readAgentRunArtifactExactV1({projectId: scope.projectId, artifactKind: 'tool-result', contentHash: event.payload.contentHash}))
    if (value?.schema !== 'storyforge.chat-action-terminal-receipt') continue
    const parsed = envelope.safeParse(value)
    if (!parsed.success) fail(new SfProjectCopyText("/source_0f3048573a73c686edb7619c",'终验回执正文格式无效'))
    const receipt = parseVerificationReceiptV1(parsed.data.receipt)
    const started = snapshot.events.find(item => item.type === 'verification.started')
    const accepted = snapshot.events.find(item => item.type === 'verification.accepted')
    if (!await verifyVerificationReceiptIntegrityV1(receipt) || receipt.runId !== snapshot.run.id
      || receipt.contractHash !== snapshot.run.contractHash || receipt.generation !== snapshot.projection.generation
      || receipt.verifierSetVersion !== CHAT_ACTION_TERMINAL_VERIFIER_V2 || !started || event.sequence <= started.sequence
      || (accepted && (event.sequence >= accepted.sequence || accepted.payload.receiptHash !== receipt.receiptHash))) fail(new SfProjectCopyText("/source_9d9b03b6afb5f8af7062da90",'终验回执与原运行不一致'))
    found.push(receipt)
  }
  if (found.length > 1) fail(new SfProjectCopyText("/source_5f511cc99d313738eaf50954",'终验回执正文不唯一'))
  if (snapshot.projection.state === 'completed' && (!found.length || found[0].receiptHash !== snapshot.projection.terminalReceiptHash)) fail(new SfProjectCopyText("/source_068fafc4e96ca8a2d4a441d6",'已完成运行缺少原终验回执正文'))
  return found[0] ?? null
}

/** A crash after saving the body reuses its exact timestamp/hash; it cannot
 * sign a different post-state or silently recreate pruned evidence. */
export async function retainChatActionTerminalReceiptV1(input: {
  scope: WorkspaceScope; snapshot: AgentRunSnapshotV1; receipt: VerificationReceiptV1
}): Promise<{snapshot: AgentRunSnapshotV1; receipt: VerificationReceiptV1}> {
  if (!enabled(input.snapshot)) return input
  const existing = await readChatActionTerminalReceiptV1(input.scope, input.snapshot)
  if (existing) {
    const body = ({acceptedAt: _time, receiptHash: _hash, ...rest}: VerificationReceiptV1) => rest
    if (await hashCanonicalValue(body(existing)) !== await hashCanonicalValue(body(input.receipt))) fail(new SfProjectCopyText("/source_73813ed101238ffd8105bd8a",'原终验回执与当前采用证据不同，不能重新签发'))
    return {snapshot: input.snapshot, receipt: existing}
  }
  const {snapshot} = await recordAgentRunArtifactV1({scope: input.scope, runId: input.snapshot.run.id,
    productRuntimeSessionId: input.snapshot.run.productRuntimeSessionId!, artifactKind: 'tool-result',
    content: JSON.stringify({schema: 'storyforge.chat-action-terminal-receipt', version: 1, receipt: input.receipt}),
    expectedLastSequence: input.snapshot.projection.lastSequence})
  const receipt = await readChatActionTerminalReceiptV1(input.scope, snapshot)
  if (!receipt) fail(new SfProjectCopyText("/source_4ed18cacbf305950873a9ced",'终验回执正文未持久化'))
  return {snapshot, receipt}
}
