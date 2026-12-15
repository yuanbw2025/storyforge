import { flushPendingEditsV1 } from '../../authoring/pending-edit-coordinator'
import { buildChapterContentRequestV1 } from '../../ai/adapters/chapter-adapter'
import { prepareChapterMemoryRequest } from '../../ai/adapters/chapter-memory-adapter'
import { buildChapterOutlinePrompt, buildVolumeOutlinePrompt } from '../../ai/adapters/outline-adapter'
import {
  BOOK_CHAPTER_PLAN_FORMAT, BOOK_PROSE_EXPANSIONS, bookContinuityContext, bookFoundationPrompt, bookProseInsertionPoint,
  parseBookChapters, parseBookFoundation, parseBookMemory, parseBookVolumes,
} from '../../longform/book-draft-contract'
import type { ChatMessage } from '../../types'
import { plainTextToHtml } from '../../utils/html'
import { parseProseCandidateDraft } from '../prose-copilot'
import { beginAgentRunRecoveryV1, completeAgentRunRecoveryV1, createAgentRunCheckpointV1, readLatestVerifiedAgentRunCheckpointV1 } from './checkpoint'
import { readAgentRunV1, type AgentRunSnapshotV1 } from './event-store'
import {
  BOOK_FOUNDATION_STEP, BOOK_OUTLINE_STEP, BOOK_REVIEW_STEP, BOOK_VOLUMES_STEP, bookMemoryStep, bookProseStep, bookProseReadyForHandoffV1, keepBookProseV1,
  assertBookFreshV1, certifyBookContentV1, createBookVolumeRunV1, ensureBookVolumeCheckpointV1, inspectLongformBookV1,
  readBookContentV1, readBookDesignV1, readBookProseV1, readBookRootV1, verifyBookSectionV1,
  type BookCommitAuthority, type BookOperationProof, type BookSetup, type BookWrittenChapter,
} from './longform-book-durable'
import { longformDraftOperationFingerprintV1, pausedReason, startLongformDraftStepV1, withLongformDraftControlsV1,
  withLongformDraftLockV1, type LongformDraftTarget } from './longform-draft-durable'
import {
  appendLongformDraftEventV1, LongformDraftOutputError, LongformDraftStepError, MAX_DRAFT_ATTEMPTS, readLongformDraftStepV1, runLongformModelStepV1, type BookModelStage,
  type LongformDraftModelReviewV1,
} from './longform-draft-writing'

export interface LongformBookProgress {
  stage: '全书设定' | '全书卷纲' | '卷内章纲与细纲' | '逐章写作' | '章节交接记忆' | '输出格式校正'
  volume: number
  volumeCount: number
  ready: number
  total: number
  savedWords: number
  targetWords: number
}

type Controls = {
  shouldPause?: () => boolean
  onProgress?: (progress: LongformBookProgress) => void
  signal?: AbortSignal
  expectedRevision?: string
  operationId?: string
  assertAuthority?: BookCommitAuthority['assertAuthority']
  assertModelAuthority?: (model: LongformDraftModelReviewV1<BookModelStage>) => Promise<void>
}

class BookPaused extends Error {}

function deliverPlanContext(messages: ChatMessage[], context: string, direction: string) {
  const rendered = messages.map(message => message.role === 'system'
    ? { ...message, content: message.content + '\n\n本次全书任务优先执行这份输出约定：\n' + direction }
    : message)
  if (!rendered.some(message => message.content.includes(context))) rendered.push({ role: 'user', content: context })
  rendered.push({ role: 'user', content: direction })
  return rendered
}

type StageInput = Pick<Parameters<typeof runLongformModelStepV1>[0], 'stepId' | 'predecessors' | 'render' | 'parse'> & { stage: BookModelStage }

async function runBookSection(
  target: LongformDraftTarget, initial: AgentRunSnapshotV1, setup: BookSetup,
  controls: Controls & { onRepair: () => void; recordContinuation(snapshot: AgentRunSnapshotV1): Promise<AgentRunSnapshotV1> },
  execute: (run: { call: (input: StageInput) => ReturnType<typeof readLongformDraftStepV1>; snapshot: () => AgentRunSnapshotV1 }) => Promise<void>,
) {
  let snapshot = initial
  let activeStep: string | undefined
  const { scope } = target
  const runId = snapshot.run.id
  const { authorization } = setup
  const assertFresh = async () => {
    await controls.assertAuthority?.()
    try { await assertBookFreshV1(target, authorization) } catch (cause) {
      throw new LongformDraftStepError('原作品资料或会谈已变更。已生成的初稿可查看和导出。', false, cause)
    }
  }

  try {
    if (snapshot.projection.state === 'paused' || snapshot.projection.state === 'recovering') {
      if (pausedReason(snapshot)?.recoverable === false) throw new Error('本段写作无法继续，可查看和导出已保存的内容。')
      await assertFresh()
      const recovery = await beginAgentRunRecoveryV1({ scope, runId, expectedLastSequence: snapshot.projection.lastSequence })
      snapshot = await completeAgentRunRecoveryV1({ scope, runId, checkpointHash: recovery.checkpointHash })
    }
    if (!['planned', 'running'].includes(snapshot.projection.state)) throw new Error('当前全书初稿无法继续写作。')
    snapshot = await controls.recordContinuation(snapshot)
    await execute({
      snapshot: () => snapshot,
      call: async step => {
        const existing = await readLongformDraftStepV1(snapshot, step.stepId)
        if (existing) return existing
        if (controls.shouldPause?.() || controls.signal?.aborted) throw new BookPaused()
        activeStep = step.stepId
        snapshot = await startLongformDraftStepV1(target, snapshot, step.stepId)
        const dispatch = async (correction?: string) => runLongformModelStepV1({
          ...step, scope, snapshot, model: authorization.models[step.stage], brief: authorization.brief,
          assertFresh, signal: controls.signal, assertModelAuthority: controls.assertModelAuthority,
          render: async (context, template) => {
            const messages = await step.render(context, template)
            if (correction) messages.push({ role: 'user', content: '上次输出未通过结构校验。' + correction
              + '\n仍按原任务和输出约定，重新提交完整结果。' })
            return messages
          },
        })
        let result
        try {
          result = await dispatch()
        } catch (cause) {
          const attempt = snapshot.projection.steps[step.stepId].attempt
          if (!(cause instanceof LongformDraftOutputError) || attempt >= MAX_DRAFT_ATTEMPTS) throw cause
          snapshot = await readAgentRunV1(scope, runId)
          snapshot = await appendLongformDraftEventV1(scope, snapshot, 'step.failed', {
            stepId: step.stepId, attempt, code: 'longform-book-output-invalid', category: 'deterministic', action: 'retry', retryable: true,
          })
          if (controls.shouldPause?.() || controls.signal?.aborted) throw new BookPaused()
          controls.onRepair()
          snapshot = await startLongformDraftStepV1(target, snapshot, step.stepId)
          result = await dispatch(cause.message.slice(0, 650))
        }
        snapshot = result.snapshot
        activeStep = undefined
        return result.candidate
      },
    })
    await assertFresh()
    return snapshot
  } catch (error) {
    const current = await readAgentRunV1(scope, runId)
    if (current.projection.state === 'running') {
      const step = activeStep ? current.projection.steps[activeStep] : undefined
      const requested = !!step && current.events.some(event => event.type === 'model.requested'
        && event.payload.stepId === step.stepId && event.payload.attempt === step.attempt)
      const retryable = error instanceof BookPaused
        || error instanceof LongformDraftStepError && error.canRetry && !!step && (!requested || step.attempt < MAX_DRAFT_ATTEMPTS)
      let next = current
      if (retryable && requested && step?.status === 'running') {
        next = await appendLongformDraftEventV1(scope, current, 'step.failed', {
          stepId: step.stepId, attempt: step.attempt, code: 'longform-book-step-stopped', retryable: true, action: 'pause-for-author',
        })
      }
      const reason = error instanceof BookPaused ? '已暂停。继续后将从下一步开始。'
        : error instanceof Error ? error.message : '写作中断。已生成的章节可查看和导出。'
      await appendLongformDraftEventV1(scope, next, 'run.paused', { reason: reason.slice(0, 1000), recoverable: retryable })
    }
    if (error instanceof BookPaused) return null
    throw error
  }
}

export async function continueLongformBookV1(target: LongformDraftTarget, runId: number, options: Controls = {}) {
  return withLongformDraftLockV1(target, () => withLongformDraftControlsV1(target, runId, options, async controls => {
    await flushPendingEditsV1()
    const saved = await readBookRootV1(target, runId)
    const { setup } = saved
    if (!setup?.local) throw new Error('该全书初稿没有本机执行授权。')
    if (controls.expectedRevision !== undefined) {
      const current = await inspectLongformBookV1(target, runId, saved)
      if (current.revision !== controls.expectedRevision || !['in-progress', 'paused'].includes(current.view.state)) {
        throw new Error('全书初稿状态已改变，请刷新。')
      }
    }
    await controls.assertAuthority?.()
    let fingerprint = controls.operationId ? await longformDraftOperationFingerprintV1(controls.operationId) : undefined
    const recordContinuation = async (snapshot: AgentRunSnapshotV1) => {
      if (!fingerprint) return snapshot
      const original = await readLatestVerifiedAgentRunCheckpointV1(target.scope, snapshot.run.id)
      const { snapshot: next } = await createAgentRunCheckpointV1({ scope: target.scope, runId: snapshot.run.id,
        expectedLastSequence: snapshot.projection.lastSequence, assertCommitAuthority: controls.assertAuthority, resumePayload: {
          ...(original?.resumePayload as Record<string, unknown> | undefined), portable: false,
          bookOperation: { kind: 'continue', fingerprint } satisfies BookOperationProof,
        },
      })
      fingerprint = undefined
      return next
    }
    const { size, authorization } = setup
    const stopped = () => controls.shouldPause?.() || controls.signal?.aborted
    const prior: BookWrittenChapter[] = []
    let savedWords = 0
    const report = (stage: LongformBookProgress['stage'], volume = 0) => controls.onProgress?.({
      stage, volume, volumeCount: size.volumes.length, ready: prior.length, total: size.chapterCount,
      savedWords, targetWords: authorization.targetWords,
    })
    let root = saved.root
    if (root.projection.state !== 'completed') {
      const certified = await runBookSection(target, root, setup, { ...controls, recordContinuation, onRepair: () => report('输出格式校正') }, async ({ call }) => {
        report('全书设定')
        const direction = bookFoundationPrompt(authorization.targetWords, size.volumes.length)
        const foundation = await call({
          stepId: BOOK_FOUNDATION_STEP, stage: 'foundation',
          render: context => [{ role: 'system', content: direction }, { role: 'user', content: context }],
          parse: raw => JSON.stringify(parseBookFoundation(raw, size.volumes.length)),
        })
        const bible = parseBookFoundation(foundation!.text, size.volumes.length)
        report('全书卷纲')
        const volumeDirection = '设计恰好 ' + size.volumes.length + ' 卷，卷与卷的因果必须接续。给出每卷的主支线阶段、转折、伏笔回收和结尾交接。最后一卷收束全书。只输出 [{title,summary}]。'
        await call({
          stepId: BOOK_VOLUMES_STEP, stage: 'volumes', predecessors: '【本轮全书设定】\n' + foundation!.text,
          render: context => deliverPlanContext(buildVolumeOutlinePrompt(
            bible.title, '', context, bible.storyCore.mainPlot, authorization.targetWords, volumeDirection,
            { parameterValues: { volumeCount: size.volumes.length } },
          ), context, volumeDirection),
          parse: raw => JSON.stringify(parseBookVolumes(raw, size.volumes.length)),
        })
      })
      if (!certified) return
      const { foundationStep, volumesStep } = await readBookDesignV1(certified, size.volumes.length)
      root = await verifyBookSectionV1(target, certified, [foundationStep!, volumesStep!], { authorization }, controls.assertAuthority)
    }

    const content = await readBookContentV1(target, root, setup)
    const { design } = content
    if (!design.foundation || !design.foundationStep || !design.volumesStep) throw new Error('全书设定或卷纲缺失。')
    const names = new Set(design.foundation.characters.map(character => character.name))
    const bible = '【本轮全书设定、人物、故事主支线】\n' + design.foundationStep.text
    const volumePlan = '【本轮全书卷纲】\n' + design.volumes.map((volume, index) => '第 ' + (index + 1) + ' 卷 ' + volume.title + '\n' + volume.summary).join('\n')
    const bookContext = bible + '\n\n' + volumePlan
    const remember = (chapter: BookWrittenChapter) => { prior.push(chapter); savedWords += chapter.words }

    for (const [index, volumeSize] of size.volumes.entries()) {
      if (stopped()) return
      const savedVolume = content.volumes[index]
      const isLast = index === size.volumes.length - 1
      if (savedVolume?.snapshot.projection.state === 'completed') {
        savedVolume.content.written.forEach(remember)
        continue
      }
      if (savedVolume?.snapshot.projection.state === 'awaiting_confirmation') return
      const volume = design.volumes[index]
      const volumeNumber = index + 1
      savedVolume?.content.written.forEach(remember)
      report(savedVolume?.content.outlineStep ? '逐章写作' : '卷内章纲与细纲', volumeNumber)
      const snapshot = savedVolume
        ? await ensureBookVolumeCheckpointV1(target, savedVolume.snapshot, root.run.id, index, controls.assertAuthority)
        : await createBookVolumeRunV1(target, root, design, size, index, controls.assertAuthority)
      const section = await runBookSection(target, snapshot, setup, { ...controls, recordContinuation, onRepair: () => report('输出格式校正', volumeNumber) }, async run => {
        const volumeContext = bookContext + '\n\n【当前写作卷】\n' + JSON.stringify(volume)
        const outlineDirection = '规划第 ' + volumeNumber + ' 卷的恰好 ' + volumeSize.length + ' 章。从全书第 '
          + volumeSize[0].number + ' 章开始。' + BOOK_CHAPTER_PLAN_FORMAT
        const outlineStep = await run.call({
          stepId: BOOK_OUTLINE_STEP, stage: 'outline',
          predecessors: [volumeContext, bookContinuityContext(prior.map(row => ({ ...row, text: row.prose.text })), [...names])].join('\n\n'),
          render: context => deliverPlanContext(buildChapterOutlinePrompt(volume.title, volume.summary, context,
            design.volumes[index - 1]?.summary ?? '', outlineDirection, { parameterValues: { chapterCount: volumeSize.length } }),
          context, outlineDirection),
          parse: raw => JSON.stringify(parseBookChapters(raw, volumeSize.length, names)),
        })
        const outline = parseBookChapters(outlineStep!.text, volumeSize.length, names)
        const alreadyWritten = savedVolume?.content.written.length ?? 0
        for (let chapterIndex = alreadyWritten; chapterIndex < volumeSize.length; chapterIndex++) {
          const chapter = volumeSize[chapterIndex]
          const plan = outline[chapterIndex]
          const relevant = [...new Set(plan.scenes.flatMap(scene => scene.characters))]
          const context = [
            volumeContext, '【本卷章纲】', ...outline.map(row => row.title + '\n' + row.summary),
            '【当前章场景细纲】', JSON.stringify(plan.scenes),
            bookContinuityContext(prior.map(row => ({ ...row, text: row.prose.text })), relevant),
          ].join('\n\n')
          let { best, nextExpansion } = await readBookProseV1(run.snapshot(), chapter, authorization.lengthPolicy)
          const readyForHandoff = () => bookProseReadyForHandoffV1(best, chapter.minWords, nextExpansion, authorization.lengthPolicy)
          report('逐章写作', volumeNumber)
          while (!readyForHandoff() && nextExpansion <= BOOK_PROSE_EXPANSIONS) {
            const expansion = nextExpansion++
            const previous = best
            const insertion = previous && !previous.step.truncated && previous.words >= 80
              ? bookProseInsertionPoint(previous.step.text) : null
            const extraWords = previous ? Math.max(140, Math.ceil((chapter.minWords - previous.words) * 1.35)) : 0
            const direction = [
              '全书第 ' + chapter.number + ' 章，共 ' + size.chapterCount + ' 章。',
              insertion
                ? '以现稿为准。只输出一段可以直接插入【保留的前文】与【保留的章尾】之间的新增正文，至少 ' + extraWords + ' 字。'
                  + '补足当前场景的行动、对话、人物选择与后果，承接前文并自然引到现有章尾。省略整章标题，省略已有段落。'
                : previous?.step.truncated
                  ? '上一稿在服务输出上限处中断。接着上一次停笔续写，只输出新增段落，至少再写 '
                    + extraWords + ' 字并完成章尾。已有段落会接在续稿之前。'
                  : '按当前章纲和场景细纲写完整正文，至少 ' + chapter.minWords + ' 字。以约 '
                    + Math.ceil(chapter.minWords * 1.1) + ' 字规划场景内的叙事节拍。直接从场景开始，仅输出正文，省略章名。'
                    + (previous ? '上一稿篇幅太短。完整重写这一章，保留已写的事件与结尾。' : ''),
              !insertion && (chapter.number === size.chapterCount
                ? '本章为最终章，兑现主要伏笔，收束主线和人物结局。'
                : '停在本章约定的交接点，把后续事件留给下一章。'),
            ].filter(Boolean).join('\n')
            const revisionContext = insertion
              ? '【保留的前文】\n' + insertion.before + '\n\n【保留的章尾】\n' + insertion.after
              : previous ? '【需补写的整章短稿】\n' + previous.step.text : ''
            const prose = await run.call({
              stepId: bookProseStep(chapter.number, expansion), stage: 'prose',
              predecessors: revisionContext ? context + '\n\n' + revisionContext : context,
              render: assembled => buildChapterContentRequestV1(plan.title, plan.summary, assembled, '',
                prior.length ? '见已写章节交接与上一章实际结尾' : '', '', direction, { requiredGatewayContext: assembled }).messages,
              parse: (raw, truncated) => {
                const next = parseProseCandidateDraft(raw, 1)
                if (insertion && previous) {
                  // Keep a cut-off insertion as evidence, and leave the complete draft unchanged.
                  if (truncated || previous.step.text.includes(next)) return previous.step.text
                  return [insertion.before, next, insertion.after].join('\n\n')
                }
                return previous?.step.truncated ? previous.step.text + '\n\n' + next : next
              },
            })
            best = keepBookProseV1(best, prose!, chapter.minWords, authorization.lengthPolicy)
          }
          if (!best || !readyForHandoff()) {
            if (best?.step.truncated) throw new Error('第 ' + chapter.number + ' 章仍被截断，未完成章尾。可导出已写内容。')
            throw new Error('第 ' + chapter.number + ' 章已扩写 ' + BOOK_PROSE_EXPANSIONS + ' 次，实际正文 '
              + (best?.words ?? 0) + ' 字，需达到 ' + chapter.minWords + ' 字并写完章尾。可导出已写内容。')
          }
          const { step: prose, words } = best
          const html = plainTextToHtml(prose.text)
          const generatedAt = snapshot.run.createdAt
          const nextPlan = outline[chapterIndex + 1]?.summary ?? design.volumes[index + 1]?.summary ?? ''
          report('章节交接记忆', volumeNumber)
          const memoryStep = await run.call({
            stepId: bookMemoryStep(chapter.number), stage: 'memory',
            predecessors: '【本章计划】\n' + JSON.stringify(plan) + '\n\n【下一章或卷计划】\n' + nextPlan
              + '\n\n【本章实际正文】\n' + prose.text,
            render: async assembled => {
              const request = await prepareChapterMemoryRequest(plan.title, html, JSON.stringify(plan), nextPlan)
              request.messages.push({ role: 'user', content: assembled + '\n\n必须填写 handoff.finalScene.lastAction，并至少引用一句能逐字定位的正文。' })
              return request.messages
            },
            parse: async raw => { await parseBookMemory(raw, html, chapter.number, generatedAt); return raw },
          })
          const memory = await parseBookMemory(memoryStep!.text, html, chapter.number, generatedAt)
          remember({ ...chapter, plan, prose, words, memoryStep: memoryStep!, memory })
          report('逐章写作', volumeNumber)
        }
      })
      if (!section) return
      if (isLast) {
        const full = await readBookContentV1(target, root, setup)
        const proof = await certifyBookContentV1(full, setup)
        await controls.assertAuthority?.()
        const pending = await startLongformDraftStepV1(target, section, BOOK_REVIEW_STEP)
        await appendLongformDraftEventV1(target.scope, pending, 'candidate.persisted', {
          stepId: BOOK_REVIEW_STEP, attempt: 1, candidateHash: proof.hash, requiresConfirmation: true,
        })
      } else {
        const outline = await readLongformDraftStepV1(section, BOOK_OUTLINE_STEP)
        const chapters = prior.slice(-volumeSize.length)
        await verifyBookSectionV1(target, section, [outline!, ...chapters.flatMap(row => [row.prose, row.memoryStep])], { rootRunId: runId, index }, controls.assertAuthority)
      }
    }
  }))
}
