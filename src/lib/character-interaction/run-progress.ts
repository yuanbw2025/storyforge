import { ProjectCopyError as SfProjectCopyError, ProjectCopyText } from "../../i18n/project-copy-value"
import {readInstanceAgentRunV1} from '../agent/run/event-store'
import {db} from '../db/schema'
import {assertInstanceBinding} from '../product/runtime-instances'
import type {WorkspaceScope} from '../types'

// Persisted Harness identifiers. This reader does not inspect prompts, raw
// responses, candidate bodies or reviewer reasons, including on failed runs.
const GENERATION_STEP = 'interaction:runtime-candidate'
const LABELS: Record<string, ProjectCopyText> = {
  'character.interaction-reply': new ProjectCopyText('/source_728b57b2ee191db7db68c002', '角色回复'),
  'character.chat-narrative-action': new ProjectCopyText('/source_89545d9224b47354ca2c961f', '角色行动'),
  'character.chat-action-revision': new ProjectCopyText('/source_ba135704b8a68332d64826c2', '行动后果修订'),
  'character.chat-narrative-options': new ProjectCopyText('/source_157b015d645b05627c17b181', '行动候选'),
  'character.chat-situation-construction': new ProjectCopyText('/source_e01faf2c1cdda35a36cead97', '局面补充'),
  'prose.interaction-scene-director': new ProjectCopyText('/source_6a6592d1fdbb40a05d53eeb7', '角色接续安排'),
  'character.interaction-memory-curator': new ProjectCopyText('/source_aad2313b5de69080cd53f1d6', '记忆候选'),
}

/** A display-only projection of verified durable events, never a liveness or
 * retry decision. The caller must distinguish a local operation from history. */
export async function readChatRunProgressMessagesV1(scope: WorkspaceScope, sessionId: number, runId: number) {
  // Establish the reactive dependency before ownership verification crosses
  // WebCrypto boundaries. Every Harness event updates this materialized row;
  // its contents are never displayed without the verified replay below.
  const observed = await db.agentRuns.get(runId)
  if (!observed || observed.productRuntimeSessionId !== sessionId) throw new SfProjectCopyError("/source_69ea295448a6f1e7d96db9d8", '无法核对当前聊天的运行阶段。')
  const owner = await assertInstanceBinding(sessionId, scope)
  const snapshot = await readInstanceAgentRunV1(scope, runId)
  const binding = snapshot.contract.executionBindings?.find(b => b.stepId === GENERATION_STEP)
  if (owner.kind !== 'character-interaction' || snapshot.run.productRuntimeSessionId !== sessionId
    || snapshot.contract.scope.runtime?.releaseHash !== owner.runtimeSourceHash || !binding || !LABELS[binding.skillId]) {
    throw new SfProjectCopyError("/source_69ea295448a6f1e7d96db9d8", '无法核对当前聊天的运行阶段。')
  }
  const events = snapshot.events, state = snapshot.projection.state
  const result = (phase: string, label: ProjectCopyText, detail: ProjectCopyText, since = events[events.length - 1]?.createdAt ?? snapshot.run.createdAt) =>
    ({phase, label, detail, since})
  if (state === 'cancelled') return result('cancelled',
    new ProjectCopyText('/source_af6b207630a90de6fae3da7b', '已停止本次处理'),
    new ProjectCopyText('/source_7ad8141f56cad14d34863c2f', '已发出的请求可能仍会计费；不会自动重发。')
  )
  if (state === 'failed') return result('failed',
    new ProjectCopyText('/source_69a71a71cb35ec621ee288c5', '本次处理未完成'),
    new ProjectCopyText('/source_fa7dea6556df52582f50c0c9', '请查看失败或恢复提示；已保存的故事与调用记录会保留，不会自动重发。')
  )
  if (state === 'completed') return result('completed',
    new ProjectCopyText('/source_b94b8ac30af36f9c9acadae9', '本次处理已完成'),
    new ProjectCopyText('/source_f3f415817bd13616024e70a4', '结果已保存。')
  )
  if (['paused', 'recovering', 'recovery_required'].includes(state)
    || events[events.length - 1]?.type === 'verification.staled'
    || Object.values(snapshot.projection.steps).some(step => step.status === 'stale')) {
    return result('attention',
      new ProjectCopyText('/source_970ffda1a9e0b6c2f68d0190', '运行需要处理'),
      new ProjectCopyText('/source_933a584afc4ca56c82f4bd88', '请按恢复提示核对原运行；不会自动生成新结果。')
    )
  }
  if (events.some(event => event.type === 'runtime.candidate.adopted')) {
    return result('applied',
      new ProjectCopyText('/source_0455fb81fdc494a4edd7b365', '结果已应用，正在核对保存记录'),
      new ProjectCopyText('/source_a2a936207776c4947accfcf1', '已经发生的故事不会因停止等待而撤销。')
    )
  }
  if (state === 'awaiting_confirmation') return result('choice',
    new ProjectCopyText('/source_f1254d3d941d32648bc01268', '候选已保存，等待选择'),
    new ProjectCopyText('/source_f503063a93eec4fe85fd1a19', '选定前不会应用候选的行动后果。')
  )
  const review = snapshot.contract.executionBindings?.find(b => ['interaction:action-review', 'interaction:situation-review', 'interaction:memory-review'].includes(b.stepId))
  const reviewing = review && snapshot.projection.steps[review.stepId]
  if (reviewing?.status === 'succeeded') return result('ready',
    new ProjectCopyText('/source_e9f2e0984353f41a975c67c0', '检查已通过，等待保存结果'),
    new ProjectCopyText('/source_fded38e06d00d440e0366c7d', '保存完成后才会更新故事。')
  )
  const choosing = snapshot.projection.steps['interaction:action-choice']
  if (choosing && !reviewing && !events.some(event => event.type === 'model.requested' && event.payload.stepId === GENERATION_STEP)) {
    if (choosing.status === 'succeeded') return result('preparing',
      new ProjectCopyText('/source_997275b5bacb75dde3abad80', '行动进度已保存，等待继续表达'),
      new ProjectCopyText('/source_c6a7d296e922de9dfffac76e', '尚未改变故事；继续后仍需完成回复和检查。')
    )
    const response = events.find(event => event.type === 'model.responded' && event.payload.stepId === 'interaction:action-choice')
    if (response) return result('response',
      new ProjectCopyText('/source_19e0f198762140bcbd63e012', '正在核对行动方向'),
      new ProjectCopyText('/source_4d349c10c8c9d60325220e3c', '回复和后果尚未生效。'),
      response.createdAt
    )
    const request = events.find(event => event.type === 'model.requested' && event.payload.stepId === 'interaction:action-choice')
    if (request) return result('generation',
      new ProjectCopyText('/source_bee2a49c310b0e47c3038fff', '正在选择角色的下一步行动'),
      new ProjectCopyText('/source_a3b0fcecbb4d4b00cf2a5ffc', '依据角色已知的情况准备下一步；尚未改变故事。'),
      request.createdAt
    )
  }
  const stepId = reviewing ? review!.stepId : GENERATION_STEP
  const requested = [...events].reverse().find(event => event.type === 'model.requested' && event.payload.stepId === stepId)
  const responded = [...events].reverse().find(event => event.type === 'model.responded' && event.payload.stepId === stepId)
  if (responded && (!requested || responded.sequence > requested.sequence)) {
    return result(reviewing ? 'review-result' : 'response',
      reviewing
        ? new ProjectCopyText('/source_932e3b955f8f39b1519fa52b', '正在验证检查结果')
        : new ProjectCopyText('/source_25333dc62c59fbff28cc906c', `已收到${LABELS[binding.skillId]}，正在检查格式`, { p0: LABELS[binding.skillId] }),
      new ProjectCopyText('/source_184f9fae26c4c45b1b281926', '完整检查通过并保存后才会更新故事。'),
      responded.createdAt
    )
  }
  if (requested) return result(reviewing ? 'review' : 'generation',
    reviewing
      ? new ProjectCopyText('/source_3e8903a34468e1a194e2e030', '正在核对候选与故事后果')
      : new ProjectCopyText('/source_d11855cbe6a28d3bc9799202', `等待${LABELS[binding.skillId]}`, { p0: LABELS[binding.skillId] }),
    reviewing
      ? new ProjectCopyText('/source_27266b6a67d04e319570e191', '候选尚未应用；正在核对人物、已知事实和玩家选择。')
      : new ProjectCopyText('/source_74db8733d3dbbd3f416d034f', '正在等待完整回复；收到并检查后才会应用。'),
    requested.createdAt
  )
  return result('preparing',
    reviewing
      ? new ProjectCopyText('/source_5b0a4143f3e8a55de8a426e9', '正在准备候选检查')
      : new ProjectCopyText('/source_440153b85ce0827292547954', `正在准备${LABELS[binding.skillId]}`, { p0: LABELS[binding.skillId] }),
    new ProjectCopyText('/source_b909a4866c37205cf8b4d169', '正在读取本次处理所需的已有资料。')
  )
}

export type ChatRunProgressMessagesV1 = Awaited<ReturnType<typeof readChatRunProgressMessagesV1>>

/** Non-UI callers keep the original text and the same serializable fields. */
export async function readChatRunProgressV1(scope: WorkspaceScope, sessionId: number, runId: number) {
  const progress = await readChatRunProgressMessagesV1(scope, sessionId, runId)
  return { ...progress, label: progress.label.original, detail: progress.detail.original }
}

export type ChatRunProgressV1 = Awaited<ReturnType<typeof readChatRunProgressV1>>
