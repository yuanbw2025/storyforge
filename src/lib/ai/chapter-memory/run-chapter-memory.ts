import Dexie from 'dexie'
import type { ChatMessage } from '../../types'
import { adopt, adoptionTransactionTablesV1 } from '../../registry/adopt'
import {
  parseChapterMemoryOutput,
  prepareChapterMemoryRequest,
  type ParsedChapterMemory,
} from '../adapters/chapter-memory-adapter'
import { CHAPTER_TEXT_NORMALIZATION_VERSION } from './text-normalization'
import { loadChapterPlanSnapshot } from './plan-reconciliation'
import { assertRecordInScope, resolveScopeLike, scopeTransactionTables } from '../../workspace/scope'
import { db } from '../../db/schema'

export interface ChapterMemoryTaskResult {
  status: 'written' | 'stale' | 'parse-error'
  memory?: ParsedChapterMemory
}

export function chapterMemoryAdoptionFieldsV1(memory: ParsedChapterMemory, includePlan: boolean) {
  return {
    summary: memory.summary,
    summarySourceTextHash: memory.handoff.sourceTextHash,
    summaryTextNormalizationVersion: CHAPTER_TEXT_NORMALIZATION_VERSION,
    continuityHandoff: memory.handoff,
    ...(includePlan && memory.planReconciliation ? { planReconciliation: memory.planReconciliation } : {}),
  }
}

/**
 * 捕获固定 chapterId/content，单次调用生成 summary + handoff，再经原子 CAS 写回。
 * 调用方不得在完成回调中重新读取 currentChapter。
 */
export async function runChapterMemoryTask(args: {
  projectId: number
  chapterId: number
  chapterTitle: string
  chapterContent: string
  signal?: AbortSignal
  call: (messages: ChatMessage[]) => Promise<string>
  assertMayCommit?: () => Promise<void>
}): Promise<ChapterMemoryTaskResult> {
  const scope = await resolveScopeLike(args.projectId)
  const chapter = await db.chapters.get(args.chapterId)
  if (!await assertRecordInScope(scope, 'chapters', chapter, { owner: 'work' })) {
    return { status: 'stale' }
  }
  const planSnapshot = await loadChapterPlanSnapshot(args.projectId, args.chapterId, scope)
  const prepared = await prepareChapterMemoryRequest(
    args.chapterTitle,
    args.chapterContent,
    planSnapshot.currentPlan,
    planSnapshot.nextChapterPlan,
  )
  const raw = await args.call(prepared.messages)
  if (args.signal?.aborted) throw new DOMException('章节记忆已取消', 'AbortError')
  const memory = parseChapterMemoryOutput({
    raw,
    chapterId: args.chapterId,
    normalizedText: prepared.normalizedText,
    sourceTextHash: prepared.sourceTextHash,
    planSourceHash: planSnapshot.currentPlan ? planSnapshot.planSourceHash : undefined,
  })
  if (!memory) return { status: 'parse-error' }
  const latestPlan = await loadChapterPlanSnapshot(args.projectId, args.chapterId, scope)
  const planStillCurrent = latestPlan.planSourceHash === planSnapshot.planSourceHash

  const data = chapterMemoryAdoptionFieldsV1(memory, planStillCurrent)
  const write = () => adopt({
    projectId: args.projectId,
    scope,
    recordId: args.chapterId,
    target: 'chapters',
    mode: 'replace',
    compareAndSet: {
      kind: 'chapter-source-text-hash',
      expectedHash: prepared.sourceTextHash,
      textNormalizationVersion: CHAPTER_TEXT_NORMALIZATION_VERSION,
    },
    data,
  })
  const result = args.assertMayCommit
    ? await db.transaction('rw', scopeTransactionTables(...adoptionTransactionTablesV1('chapters', data), db.outlineNodes, db.detailedOutlines), async () => {
      await Dexie.Promise.resolve(args.assertMayCommit!())
      if ((await loadChapterPlanSnapshot(args.projectId, args.chapterId, scope)).planSourceHash !== planSnapshot.planSourceHash)
        throw Error('计划或章纲已变化，请重新核对章节记忆。')
      const result = await Dexie.Promise.resolve(write())
      await Dexie.Promise.resolve(args.assertMayCommit!())
      return result
    })
    : await write()

  return result.written.length > 0
    ? { status: 'written', memory }
    : { status: 'stale', memory }
}
