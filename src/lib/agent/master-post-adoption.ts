import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { appendAgentEvent, readAgentEvents } from './conversations'
import { publishLongformContinuationV1 } from './longform-stage-queue'
import { parseAgentEventPayload } from '../types'
import { readLatestChapterPostAdoptionRunV1 } from './run/chapter-post-adoption-durable'
import { db } from '../db/schema'
import type { Chapter, Project, WorkspaceScope } from '../types'
import { readOwnedRows } from '../workspace/scope'
import { restoreMasterAgentCandidatesV1 } from './run/master-durable'
import { isMasterAgentCandidateBusinessStateMatchingV1 } from './run/master-adoption'
import { prepareChapterPostAdoptionV1, runChapterPostAdoptionV1 } from '../prose/post-adoption-runner'
import { hashChapterText } from '../ai/chapter-memory/text-normalization'
import { htmlToPlainText } from '../utils/html'
import { useAIConfigStore } from '../../stores/ai-config'
import { getLang } from '../../i18n'
import { readAgentRunV1 } from './run/event-store'
import { legacyCandidateVersionWarningV1 } from './candidate-version-history'

/** Once a master phase is verified, link each adopted chapter to the shared downstream chain. */
export async function prepareMasterChapterPostAdoptionV1(input: {
  scope: WorkspaceScope; runId: number; signal?: AbortSignal; prepareOnly?: boolean; assertMayDispatch?: () => Promise<void>
}): Promise<string[]> {
  const instructionLocale = getLang()
  const copy = getProjectCopy(instructionLocale)
  const separator = instructionLocale === 'zh-CN' ? '：' : ': '
  const restored = await restoreMasterAgentCandidatesV1(input)
  const parent = restored.snapshot
  if (parent.projection.state !== 'completed' || !parent.projection.terminalReceiptHash) throw new SfProjectCopyError("/source_57c01d61f2229b31f0a1abde", '主 Agent 本阶段尚未通过终验。')
  const project = await db.projects.get(input.scope.projectId) as Project | undefined
  if (!project) throw new SfProjectCopyError("/source_df6db35ba49457ad28d2dff0", '长篇工作区已不存在。')
  const chapters = await readOwnedRows<Chapter>(input.scope, 'chapters', { owner: 'work' })
  const messages: string[] = []
  const processed = new Set<number>()
  for (const candidate of restored.candidates) {
    if (candidate.payload.agentId !== 'prose' || !candidate.event.id || !candidate.payload.runStepId
      || parent.projection.steps[candidate.payload.runStepId]?.status !== 'succeeded') continue
    const chapter = chapters.find(row => row.outlineNodeId === candidate.payload.proseOutlineNodeId)
    if (!chapter?.id || processed.has(chapter.id)) continue
    if (!await isMasterAgentCandidateBusinessStateMatchingV1({ ...input, candidateEventId: candidate.event.id }, candidate)) continue
    processed.add(chapter.id)
    const existing = await readLatestChapterPostAdoptionRunV1({ scope: input.scope, chapterId: chapter.id })
    if (existing?.contract.lineage?.parent.runId === input.runId) {
      messages.push(copy.text('/source_e02a2116652575624da695e3', { p0: chapter.title }))
      continue
    }
    const task = { instructionLocale, chapterId: chapter.id, chapterTitle: chapter.title, chapterContent: chapter.content, chapterPlainText: htmlToPlainText(chapter.content), parent: { runId: input.runId, receiptHash: parent.projection.terminalReceiptHash, artifactHash: await hashChapterText(chapter.content) } }
    const aiConfig = useAIConfigStore.getState().config
    await input.assertMayDispatch?.()
    const prepared = await prepareChapterPostAdoptionV1({ project, aiConfig, task })
    if (!prepared.snapshot) { messages.push(chapter.title + separator + (prepared.reason ?? copy.text('/source_ab19b9e5121b70d92a66202e'))); continue }
    if (input.prepareOnly) {
      messages.push(copy.text('/source_6e2da182b2e11de26468b7af', { p0: chapter.title }))
    } else if (prepared.settings.policy === 'suggest') {
      messages.push(copy.text('/source_4fefdcde996748575eca13c9', { p0: chapter.title }))
    } else if (prepared.snapshot.projection.state !== 'completed') {
      const errors: string[] = []
      await runChapterPostAdoptionV1({ project, aiConfig, task: { ...task, resumeRunId: prepared.snapshot.run.id }, signal: input.signal,
        assertMayDispatch: input.assertMayDispatch, callbacks: { onError: error => errors.push(error) } })
      messages.push(chapter.title + separator + (errors.length ? errors.join(instructionLocale === 'zh-CN' ? '；' : '\n') : copy.text('/source_e34add22e347c4a9ece7e8cc')))
    }
  }
  return messages
}

/** Recover only the latest settled phase. Refresh never retries any model operation. */
export async function recoverLongformPhaseHandoffV1(scope: WorkspaceScope, conversationId: number): Promise<void> {
  const events = await readAgentEvents(conversationId, scope)
  const last = [...events].reverse().find(event => event.kind === 'candidate' && event.durableRunId != null)
  if (last?.durableRunId == null) return
  const runId = last.durableRunId
  if (events.some(event => parseAgentEventPayload<{ handoffRunId?: number }>(event, {}).handoffRunId === runId)) return
  // Only a completed, compatible phase can have a chapter handoff. An old
  // pending candidate is history to review, not an interrupted chapter commit.
  const snapshot = await readAgentRunV1(scope, runId)
  if (snapshot.projection.state !== 'completed'
    || events.some(event => event.durableRunId === runId && legacyCandidateVersionWarningV1(event))) return
  const restored = await restoreMasterAgentCandidatesV1({ scope, runId })
  if (restored.snapshot.projection.state !== 'completed') return
  const continued = await publishLongformContinuationV1(scope, runId)
  const messages = await prepareMasterChapterPostAdoptionV1({ scope, runId, prepareOnly: true })
  await appendAgentEvent({ projectId: scope.projectId, scope, conversationId, kind: 'message', role: 'assistant', content: [continued ? getProjectCopy().text('/source_beaf1eb212faadbc11e7cff1') : getProjectCopy().text('/source_b5e2881feecba7a35cc3ed2a'), ...messages].join('\n'), payload: { type: 'longform-phase-handoff-v1', handoffRunId: runId } })
}
