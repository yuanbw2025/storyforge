import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
/** General Oracle entry independent of dynamic entity templates. No AI or new domain owner. */
import type { FormalTtrpgCommandEnvelope } from './runtime-commands'
type CommitAuthority = FormalTtrpgCommandEnvelope['assertCurrentCommit']
import { loadTtrpgOpenConsultationStateV1, ttrpgOpenConsultationAvailabilityV1, ttrpgOpenConsultationEnvelopeV1,
  type TtrpgOpenConsultationInputV1 } from './open-human-consultation'
import { projectTtrpgOpenClueSharingV1 } from './open-knowledge-share-desk'
import { db } from '../db/schema'
import { startTtrpgOpenEpochV1, closeTtrpgOpenEpochV1, consultTtrpgOracleV1 } from './runtime-commands'

export async function readTtrpgOpenConsultationDeskV1(input: TtrpgOpenConsultationInputV1) {
  const loaded = await loadTtrpgOpenConsultationStateV1(input), { runtime, content, seat, authorization } = loaded, run = runtime.openRun!
  const flags = ttrpgOpenConsultationAvailabilityV1(loaded, input.viewerKey), gm = seat!.role === 'gm', actorKey = seat!.actorKey
  const tables = content.rulePack.content.oracles.filter(table => gm || table.audience !== 'gm-only').map(table => ({ key: table.oracleKey, title: table.title,
    tiers: table.likelihood?.tiers.map(tier => ({ key: tier.tierKey, label: tier.label })) ?? [] }))
  const history = (run.oracleReceipts ?? []).filter(receipt => gm || receipt.audience === 'public' || receipt.audience === 'party' && actorKey !== null
    && (receipt.sourceRef.sessionKey === runtime.sessionKey ? authorization : runtime.branchLineage?.ancestors.find(row => row.sessionKey === receipt.sourceRef.sessionKey)?.snapshot.authorization)?.selectedActorKeys.includes(actorKey))
    .map(receipt => {
      const outcome = receipt.resolution.outcome, result = outcome.rawResult
      const table = receipt.frozenRulePack.oracles.find(row => row.oracleKey === outcome.oracleKey)!
      return { sourceRef: receipt.sourceRef, question: outcome.question, worldTurn: receipt.worldTurn, audience: receipt.audience,
        result: typeof result === 'string' ? ({ yes: getProjectCopy().text('/source_d808f124af1f005a2bb4b9a8'), 'yes-but': getProjectCopy().text('/source_c1f1b5a674a95786ef9e8d58'), 'no-but': getProjectCopy().text('/source_f88864339e4e271e6901d036'), no: getProjectCopy().text('/source_9186c19174b82230df4ed7c8') }[result]) : table.entries?.find(row => row.entryKey === result.entryKey)?.text ?? getProjectCopy().text('/source_70a634df855860f067c19863') }
    })
  const sharing = await projectTtrpgOpenClueSharingV1(loaded, input.viewerKey)
  await loaded.assertCurrent()
  return { sequence: loaded.state.lastSequence, canStart: flags.canStart, canClose: flags.canClose, canConsult: flags.canConsult && tables.length > 0,
    unavailable: flags.unavailable, remainingConsultations: Math.max(0, 2 - run.consultedThisWorldTurn), tables, history, sharing }
}
export type TtrpgOpenConsultationDeskV1 = Awaited<ReturnType<typeof readTtrpgOpenConsultationDeskV1>>
export async function startTtrpgOpenConsultationDeskV1(input: TtrpgOpenConsultationInputV1 & { submissionKey: string; decision: 'start-this-consultation-and-sharing' }, assertCurrentCommit?: CommitAuthority) {
  if (input.decision !== 'start-this-consultation-and-sharing') throw new SfProjectCopyError("/source_7f7ec44eab39010392dbb74b", '请明确开始本次咨询与交流')
  const loaded = await loadTtrpgOpenConsultationStateV1(input)
  if (!ttrpgOpenConsultationAvailabilityV1(loaded, input.viewerKey).canStart) throw new SfProjectCopyError("/source_947563fafb12e1019c647249", '请先完成并结束原窗口，或恢复冒险')
  await loaded.assertCurrent()
  return startTtrpgOpenEpochV1({ assertCurrentCommit, ...await ttrpgOpenConsultationEnvelopeV1(input, loaded, 'consultation.start', input.submissionKey), viewerKey: input.viewerKey,
    triggerKind: loaded.seat!.role === 'gm' ? 'continue-host' : 'submit-action', rawInput: '真人明确开始本次受限咨询与已知线索交流' })
}
export async function consultTtrpgOpenConsultationDeskV1(input: TtrpgOpenConsultationInputV1 & { submissionKey: string; oracleKey: string; question: string; likelihoodTierKey: string | null }, assertCurrentCommit?: CommitAuthority) {
  const loaded = await loadTtrpgOpenConsultationStateV1(input), flags = ttrpgOpenConsultationAvailabilityV1(loaded, input.viewerKey)
  const envelope = await ttrpgOpenConsultationEnvelopeV1(input, loaded, 'consultation.oracle', input.submissionKey)
  const prior = await db.productRuntimeEvents.where('[sessionId+commandId]').equals([input.sessionId, envelope.commandId]).first()
  if (!flags.canConsult && !prior || !loaded.content.rulePack.content.oracles.some(row => row.oracleKey === input.oracleKey && (loaded.seat!.role === 'gm' || row.audience !== 'gm-only'))) throw new SfProjectCopyError("/source_0630d7aa40810ba948431e71", '当前不能咨询；请核对本人窗口、原结果和本轮剩余次数')
  if (prior) {
    if (prior.type !== 'ttrpg.oracle.consulted' || prior.baseSequence == null || prior.baseStateHash == null) throw new SfProjectCopyError("/source_bfaf49eeabe3238682d94bdf", '原咨询命令缺少准确的正式事件基线')
    envelope.baseSequence = prior.baseSequence; envelope.baseStateHash = prior.baseStateHash
  }
  await loaded.assertCurrent()
  return consultTtrpgOracleV1({ assertCurrentCommit, ...envelope, viewerKey: input.viewerKey,
    askedBy: loaded.seat!.role === 'gm' ? 'gm' : `player:${loaded.seat!.actorKey!}`, oracleKey: input.oracleKey, question: input.question, likelihoodTierKey: input.likelihoodTierKey })
}
export async function closeTtrpgOpenConsultationDeskV1(input: TtrpgOpenConsultationInputV1 & { submissionKey: string }, assertCurrentCommit?: CommitAuthority) {
  const loaded = await loadTtrpgOpenConsultationStateV1(input), flags = ttrpgOpenConsultationAvailabilityV1(loaded, input.viewerKey)
  if (!flags.canClose) throw new SfProjectCopyError("/source_206d7faa1dc477a755b81514", '请先处理原行动、请求或专用窗口，再明确结束')
  await loaded.assertCurrent()
  return closeTtrpgOpenEpochV1({ assertCurrentCommit, ...await ttrpgOpenConsultationEnvelopeV1(input, loaded, 'consultation.close', input.submissionKey), viewerKey: input.viewerKey,
    epochKey: flags.epoch!.epochKey, reason: '真人明确结束本次受限咨询与已知线索交流' })
}
