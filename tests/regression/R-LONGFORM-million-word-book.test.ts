import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { changeLanguage, getLang } from '../../src/i18n'
import { readBookRootV1 } from '../../src/lib/agent/run/longform-book-durable'
import { getOrCreateAgentConversation } from '../../src/lib/agent/conversations'
import * as transport from '../../src/lib/agent/formal-ai-entry'
import { adoptLongformBookV1 } from '../../src/lib/agent/run/longform-book-adoption'
import { createLongformBookV1, endLongformBookV1, inspectLongformBookV1, listLongformBooksV1, readBookOperationProofV1, readLongformBookV1 } from '../../src/lib/agent/run/longform-book-durable'
import { continueLongformBookV1 } from '../../src/lib/agent/run/longform-book-runner'
import { db } from '../../src/lib/db/schema'
import { exportProjectJSON, importProjectJSON } from '../../src/lib/export/json-export'
import { bookProseWords, DEFAULT_BOOK_CHAPTER_WORDS, DEFAULT_BOOK_WORDS, planBookSize } from '../../src/lib/longform/book-draft-contract'
import { adopt } from '../../src/lib/registry/adopt'
import { validateRegistry } from '../../src/lib/registry/validate'
import { htmlToPlainText } from '../../src/lib/utils/html'
import { resolveScope } from '../../src/lib/workspace/scope'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { installEvalWebLocksFixtureV1 } from '../helpers/eval-web-locks'
import { bookChapterOutline, bookFoundation, bookMemory, bookVolumeOutline, BOOK_IDEA, finale, prologue } from '../helpers/longform-book-fixture'

async function bookTarget(projectId?: number) {
  const scope = projectId == null ? (await seedCurrentWorkspace('作者已有书名')).scope : await resolveScope({ projectId })
  const conversation = await getOrCreateAgentConversation({ scope, projectId: scope.projectId, worldGroupId: null, purpose: 'master-authoring' })
  return { scope, worldGroupId: null, conversationId: conversation.id! }
}

function model(outputs: Array<string | Error | { text: string; truncated: true }>) {
  let index = 0
  return vi.spyOn(transport, 'executeFrozenFormalAIEntryV1').mockImplementation(async (_entry, _binding, _skill, _caller, _messages, _config, _meta, _signal, result) => {
    await result?.beforeModelDispatch?.()
    const output = outputs[index++]
    if (output instanceof Error || output === undefined) {
      if (result) result.requestLifecycle = { phase: 'request-dispatched', responseStatus: null }
      throw output ?? new Error('Unexpected extra model request')
    }
    if (result) {
      result.finishReason = typeof output === 'string' ? 'stop' : 'length'
      result.requestLifecycle = { phase: 'response-observed', responseStatus: 200 }
    }
    return typeof output === 'string' ? output : output.text
  })
}

const shortBook = { instruction: BOOK_IDEA, targetWords: 100, chapterWords: 50 }
const twoChapters = [bookFoundation, bookVolumeOutline(1), bookChapterOutline([1, 2]), prologue, bookMemory(prologue, 1), finale, bookMemory(finale, 2)]

describe('炉娘全书一键写作', () => {
  let restoreLocks: () => void
  beforeEach(async () => {
    restoreLocks = installEvalWebLocksFixtureV1()
    await db.delete()
    await db.open()
  })
  afterEach(() => { restoreLocks(); vi.restoreAllMocks(); db.close() })

  it('默认按百万正文实字切成 21 卷 334 章，最后一章有独立最低字数', () => {
    const size = planBookSize(DEFAULT_BOOK_WORDS, DEFAULT_BOOK_CHAPTER_WORDS)
    expect(size).toMatchObject({ chapterCount: 334, expectedCalls: 691 })
    expect(size.volumes).toHaveLength(21)
    expect(size.volumes.flat().map(chapter => chapter.number)).toEqual(Array.from({ length: 334 }, (_, index) => index + 1))
    expect(size.volumes.flat().reduce((total, chapter) => total + chapter.minWords, 0)).toBe(1_000_000)
    expect(size.volumes.every(volume => volume.length >= 15 && volume.length <= 16)).toBe(true)
  })

  it('全书采纳事务中的外部授权失效会一并回滚写入和凭据', async () => {
    const target = await bookTarget()
    model([...twoChapters])
    const runId = await createLongformBookV1(target, shortBook)
    await continueLongformBookV1(target, runId)
    const ready = await inspectLongformBookV1(target, runId)
    const operationId = 'revoked-external-book-adoption'
    let checks = 0
    await expect(adoptLongformBookV1(target, runId, ready.view.candidateHash!, { operationId, expectedRevision: ready.revision,
      async assertAuthority() {
        checks++
        if (checks === 2) throw new Error('author revoked the connection')
      },
    })).rejects.toThrow('author revoked the connection')
    const after = await inspectLongformBookV1(target, runId)
    expect(after.view.state).toBe('review')
    expect(after.revision).toBe(ready.revision)
    expect(await readBookOperationProofV1(target, after, operationId)).toBeUndefined()
    expect(await db.chapters.count()).toBe(0)
    expect(await db.outlineNodes.count()).toBe(0)
    expect(await db.detailedOutlines.count()).toBe(0)
    expect(await db.characters.count()).toBe(0)
  })

  it('一句话自动写出设定、卷章场景、正文和有引文的记忆，整书一次采纳', async () => {
    expect(() => validateRegistry()).not.toThrow()
    const target = await bookTarget()
    const { scope } = target
    const oldWorld = await adopt({ target: 'worldviews', mode: 'replace', projectId: scope.projectId, scope, data: { worldOrigin: '作者指定的世界来源' } })
    const calls = model([...twoChapters])
    const runId = await createLongformBookV1(target, shortBook)
    await expect(createLongformBookV1(target, shortBook)).rejects.toThrow('已有的全书初稿')
    await continueLongformBookV1(target, runId)
    const ready = await readLongformBookV1(target, runId)
    expect(ready).toMatchObject({
      title: '第十三响', state: 'review', chapterCount: 2, completedChapters: 2,
      savedWords: bookProseWords(prologue) + bookProseWords(finale),
      chapters: [{ text: prologue }, { text: finale }],
    })
    expect(await db.chapters.count()).toBe(0)
    expect(await db.storyArcs.count()).toBe(0)
    expect(await db.characters.count()).toBe(0)
    expect(calls.mock.calls.map(call => call[6]?.category)).toEqual([
      'story.generate', 'outline.volume', 'outline.chapter', 'chapter.content', 'chapter.memory', 'chapter.content', 'chapter.memory',
    ])
    expect(calls.mock.calls[0][4].map(message => message.content).join('\n')).toContain(BOOK_IDEA)
    expect(calls.mock.calls[5][4].map(message => message.content).join('\n')).toContain('第 1 章实际交接')
    expect(calls.mock.calls[5][4].map(message => message.content).join('\n')).toContain('本章为最终章')

    await adoptLongformBookV1(target, runId, ready.candidateHash!)
    await adoptLongformBookV1(target, runId, ready.candidateHash!)
    expect((await db.works.get(scope.workId))?.title).toBe('作者已有书名')
    expect(await db.worldviews.get(oldWorld.written[0].id)).toMatchObject({ worldOrigin: '作者指定的世界来源', races: expect.any(String) })
    expect((await db.histories.toArray())[0]).toMatchObject({ overview: expect.stringContaining('邮船失踪') })
    expect((await db.storyCores.toArray())[0]).toMatchObject({ mainPlot: expect.stringContaining('第十三响') })
    const storyArcs = await db.storyArcs.toArray()
    expect(storyArcs).toHaveLength(2)
    expect(JSON.parse(storyArcs.find(arc => arc.type === 'main')!.stages)[0]).not.toHaveProperty('endVolume')
    expect(JSON.parse(storyArcs.find(arc => arc.type === 'sub')!.stages)).toHaveLength(1)
    expect(await db.characters.count()).toBe(2)
    expect((await db.characters.toArray()).find(row => row.name === '季禾')).toMatchObject({
      keyEvents: '修理钟楼。\n辨认邮戳。', relationships: '船长：信任老船长。',
    })
    const chapters = await db.chapters.orderBy('order').toArray()
    expect(chapters.map(chapter => htmlToPlainText(chapter.content))).toEqual([prologue, finale])
    expect(chapters[0].continuityHandoff).toMatchObject({ chapterId: chapters[0].id, sourceTextHash: chapters[0].summarySourceTextHash })
    const [detail] = await db.detailedOutlines.orderBy('id').toArray()
    expect(detail).toMatchObject({ outlineNodeId: chapters[0].outlineNodeId, appearingCharacterIds: [expect.any(Number)] })
    expect((await readLongformBookV1(target, runId)).state).toBe('adopted')
    expect(calls).toHaveBeenCalledTimes(7)
  }, 30_000)

  it.each(['advisory', 'expand-then-review'] as const)('篇幅建议 %s 保留完整短稿，逐章交接，按实测字数确认全书', async lengthPolicy => {
    const target = await bookTarget()
    const short = '她从值班人手里接过旧信，核对了邮戳。'
    const answers = lengthPolicy === 'advisory' ? [short] : [short, '她接过信。', '她核对邮戳。']
    const calls = model([bookFoundation, bookVolumeOutline(1), bookChapterOutline([1]), ...answers, bookMemory(short, 1)])
    const runId = await createLongformBookV1(target, { ...shortBook, targetWords: 50, lengthPolicy })
    await continueLongformBookV1(target, runId)
    const view = await readLongformBookV1(target, runId)
    expect(view).toMatchObject({ state: 'review', completedChapters: 1, targetWords: 50, savedWords: bookProseWords(short) })
    expect(view.notice).toContain('未达')
    expect(await db.chapters.count()).toBe(0)
    await adoptLongformBookV1(target, runId, view.candidateHash!)
    const [chapter] = await db.chapters.toArray()
    expect(htmlToPlainText(chapter.content)).toBe(short)
    expect(chapter.wordCount).toBe(bookProseWords(short))
    expect((await readLongformBookV1(target, runId)).notice).toContain('未达')
    expect(calls).toHaveBeenCalledTimes(4 + answers.length)
  }, 30_000)

  it('补写返回的截断内容更长时，交接和恢复仍取已有完整短稿', async () => {
    const target = await bookTarget()
    const short = '她从信封里找到了邮戳。'
    const truncated = { text: prologue, truncated: true as const }
    const calls = model([bookFoundation, bookVolumeOutline(1), bookChapterOutline([1]), short, truncated, truncated, bookMemory(short, 1)])
    const runId = await createLongformBookV1(target, { ...shortBook, targetWords: 50, lengthPolicy: 'expand-then-review' })
    await continueLongformBookV1(target, runId)
    const view = await readLongformBookV1(target, runId)
    expect(view).toMatchObject({ state: 'review', completedChapters: 1, savedWords: bookProseWords(short), chapters: [{ text: short }] })
    expect(calls).toHaveBeenCalledTimes(7)
  }, 25_000)

  it('篇幅提示不能使连续截断的正文进入采纳', async () => {
    const target = await bookTarget()
    const calls = model([bookFoundation, bookVolumeOutline(1), bookChapterOutline([1]),
      ...[prologue, finale, prologue].map(text => ({ text, truncated: true as const }))])
    const runId = await createLongformBookV1(target, { ...shortBook, targetWords: 50, lengthPolicy: 'advisory' })
    await expect(continueLongformBookV1(target, runId)).rejects.toThrow('章尾')
    const draft = await readLongformBookV1(target, runId)
    expect(draft.candidateHash).toBeUndefined()
    expect(draft.chapters[0].text).toContain(prologue)
    expect(calls).toHaveBeenCalledTimes(6)
    expect(await db.chapters.count()).toBe(0)
  }, 25_000)

  it('旧授权下不足时扩写到最低字数，失败时保留部分候选且无采纳按钮', async () => {
    const target = await bookTarget()
    const prefix = twoChapters.slice(0, 3)
    const calls = model([...prefix, '只有五个字。', prologue, bookMemory(prologue, 1), '短稿。', '还是短稿。', '仍旧只有短稿。'])
    const runId = await createLongformBookV1(target, shortBook)
    await expect(continueLongformBookV1(target, runId)).rejects.toThrow('第 2 章已扩写 2 次')
    expect(calls).toHaveBeenCalledTimes(9)
    const draft = await readLongformBookV1(target, runId)
    expect(draft).toMatchObject({ state: 'unresolved', completedChapters: 1, savedWords: bookProseWords(prologue) })
    expect(draft.chapters[1].text).toBe('仍旧只有短稿。')
    expect(draft.candidateHash).toBeUndefined()
    await expect(continueLongformBookV1(target, runId)).rejects.toThrow('无法继续')
    expect(await db.chapters.count()).toBe(0)
    await endLongformBookV1(target, runId)
    expect((await readLongformBookV1(target, runId)).state).toBe('ended')
  }, 25_000)

  it('有确切的结构校验错误时自动校正一次，保留原始失败和重试证据', async () => {
    const target = await bookTarget()
    const calls = model(['{"title":"缺少世界和故事"}', ...twoChapters])
    const runId = await createLongformBookV1(target, shortBook)
    const stages: string[] = []
    await continueLongformBookV1(target, runId, { onProgress: progress => stages.push(progress.stage) })
    expect((await readLongformBookV1(target, runId)).state).toBe('review')
    expect(stages).toContain('输出格式校正')
    expect(calls.mock.calls[1][4].map(message => message.content).join('\n')).toContain('全书设定缺少必填字段 worldview、history、storyCore、characters、storyArcs')
    expect(calls).toHaveBeenCalledTimes(8)
  }, 25_000)

  it('已写完但略短的章节补入场景，保留真实章尾并按新正文提取记忆', async () => {
    const target = await bookTarget()
    const before = prologue
    const after = '她抬手敲响了值班室的门。'
    const base = before + '\n\n' + after
    const joined = [before, finale, after].join('\n\n')
    const calls = model([bookFoundation, bookVolumeOutline(1), bookChapterOutline([1]), base, finale, bookMemory(joined, 1)])
    const runId = await createLongformBookV1(target, { ...shortBook, targetWords: 180, chapterWords: 180 })
    await continueLongformBookV1(target, runId)
    const draft = await readLongformBookV1(target, runId)
    expect(draft).toMatchObject({ state: 'review', completedChapters: 1, chapters: [{ text: joined }] })
    expect(calls.mock.calls[4][4].map(message => message.content).join('\n')).toContain('【保留的章尾】')
    expect(calls.mock.calls[5][4].map(message => message.content).join('\n')).toContain(joined)
  }, 25_000)

  it('服务因输出上限中断时从原文续写，长度达标也必须补全章尾', async () => {
    const target = await bookTarget()
    const joined = prologue + '\n\n' + finale
    const truncated = { text: prologue, truncated: true as const }
    const calls = model([bookFoundation, bookVolumeOutline(1), bookChapterOutline([1]), truncated, finale, bookMemory(joined, 1)])
    const runId = await createLongformBookV1(target, { ...shortBook, targetWords: 50 })
    await continueLongformBookV1(target, runId)
    const draft = await readLongformBookV1(target, runId)
    expect(draft).toMatchObject({ state: 'review', completedChapters: 1, chapters: [{ text: joined }] })
    expect(calls.mock.calls[4][4].map(message => message.content).join('\n')).toContain('只输出新增段落')
    expect(calls).toHaveBeenCalledTimes(6)
  }, 25_000)

  it('跨卷暂停和恢复只写剩余内容，并在备份还原时隔离执行授权', async () => {
    const target = await bookTarget()
    const options = { instruction: BOOK_IDEA, targetWords: 680, chapterWords: 40 }
    const size = planBookSize(options.targetWords, options.chapterWords)
    const calls = model([bookFoundation, bookVolumeOutline(2), ...size.volumes.flatMap(volume => [
      bookChapterOutline(volume.map(chapter => chapter.number)),
      ...volume.flatMap(chapter => [prologue, bookMemory(prologue, chapter.number)]),
    ])])
    const runId = await createLongformBookV1(target, options)
    let pause = false
    await continueLongformBookV1(target, runId, {
      onProgress: progress => { pause = progress.ready === 3 }, shouldPause: () => pause,
    })
    expect(await readLongformBookV1(target, runId)).toMatchObject({ state: 'paused', completedChapters: 3 })
    expect(calls).toHaveBeenCalledTimes(9)
    const resumedProgress: number[] = []
    await continueLongformBookV1(target, runId, { onProgress: progress => resumedProgress.push(progress.savedWords) })
    expect(resumedProgress[0]).toBe(3 * bookProseWords(prologue))
    expect(await readLongformBookV1(target, runId)).toMatchObject({ state: 'review', completedChapters: 17 })
    expect(calls).toHaveBeenCalledTimes(size.expectedCalls)
    const volume2 = calls.mock.calls.find(call => call[6]?.category === 'outline.chapter' && call[4].some(message => message.content.includes('第 2 卷的恰好')))
    expect(volume2?.[4].map(message => message.content).join('\n')).toContain('第 8 章实际交接')
    const copy = await bookTarget(await importProjectJSON(await exportProjectJSON(target.scope.projectId)))
    const [restoredRun] = await listLongformBooksV1(copy)
    expect(await readLongformBookV1(copy, restoredRun.id)).toMatchObject({ state: 'history', completedChapters: 17 })
    await expect(continueLongformBookV1(copy, restoredRun.id)).rejects.toThrow('本机执行授权')
  }, 60_000)

  it('未知结果不重发，已验证章节仍能预览', async () => {
    const target = await bookTarget()
    const calls = model([...twoChapters.slice(0, 5), new Error('测试网络断开')])
    const runId = await createLongformBookV1(target, shortBook)
    await expect(continueLongformBookV1(target, runId)).rejects.toThrow('结果未知')
    expect(await readLongformBookV1(target, runId)).toMatchObject({ state: 'unresolved', completedChapters: 1 })
    await expect(continueLongformBookV1(target, runId)).rejects.toThrow('无法继续')
    expect(calls).toHaveBeenCalledTimes(6)
    expect(await db.chapters.count()).toBe(0)
  }, 25_000)

  it.skipIf(process.env.STORYFORGE_BOOK_SCALE_TEST !== '1')('百万字规模门完整持久化并采纳 334 章的模拟正文', async () => {
    const target = await bookTarget()
    const options = { instruction: BOOK_IDEA, targetWords: DEFAULT_BOOK_WORDS, chapterWords: DEFAULT_BOOK_CHAPTER_WORDS }
    const size = planBookSize(options.targetWords, options.chapterWords)
    const outputs = [bookFoundation, bookVolumeOutline(size.volumes.length), ...size.volumes.flatMap(volume => [
      bookChapterOutline(volume.map(chapter => chapter.number)),
      ...volume.flatMap(chapter => {
        const passage = '潮讯抵达港口第' + chapter.number + '次。季禾抬头望向钟楼。'
        const full = passage + prologue.repeat(Math.ceil(chapter.minWords / bookProseWords(prologue)))
        return [full, bookMemory(full, chapter.number)]
      }),
    ])]
    model(outputs)
    const runId = await createLongformBookV1(target, options)
    let pause = false
    await continueLongformBookV1(target, runId, { onProgress: progress => { pause = progress.ready >= 120 }, shouldPause: () => pause })
    expect(await readLongformBookV1(target, runId)).toMatchObject({ state: 'paused', completedChapters: 120 })
    await continueLongformBookV1(target, runId)
    const draft = await readLongformBookV1(target, runId)
    expect(draft).toMatchObject({ state: 'review', completedChapters: 334 })
    expect(draft.savedWords).toBeGreaterThanOrEqual(1_000_000)
    await adoptLongformBookV1(target, runId, draft.candidateHash!)
    expect(await db.chapters.count()).toBe(334)
    expect(await db.detailedOutlines.count()).toBe(334)
    const entries = await db.chapters.toArray()
    const adoptedWords = entries.reduce((sum, row) => sum + row.wordCount, 0)
    expect(adoptedWords).toBe(draft.savedWords)
    expect(entries.every(row => row.continuityHandoff?.chapterId === row.id)).toBe(true)
    console.info('百万字规模门', { volumes: size.volumes.length, chapters: entries.length, adoptedWords })
  }, 720_000)

  it('采纳失败会连同设定与章卷一起回滚，后续重试无需重复模型调用', async () => {
    const target = await bookTarget()
    const calls = model([...twoChapters])
    const runId = await createLongformBookV1(target, shortBook)
    await continueLongformBookV1(target, runId)
    const draft = await readLongformBookV1(target, runId)
    const add = db.chapters.add.bind(db.chapters)
    const writer = vi.spyOn(db.chapters, 'add').mockImplementation((row, key) => {
      if (row.title.startsWith('港口的预兆')) throw new Error('磁盘写入中断')
      return add(row, key)
    })
    await expect(adoptLongformBookV1(target, runId, draft.candidateHash!)).rejects.toThrow('磁盘写入中断')
    expect(await db.characters.count()).toBe(0)
    expect(await db.chapters.count()).toBe(0)
    expect(await db.outlineNodes.count()).toBe(0)
    expect((await readLongformBookV1(target, runId)).state).toBe('review')
    writer.mockRestore()
    await adoptLongformBookV1(target, runId, draft.candidateHash!)
    expect(await db.chapters.count()).toBe(2)
    expect(calls).toHaveBeenCalledTimes(7)
  }, 30_000)

  it('keeps English project instructions across a resumed book run and preserves author text', async () => {
    const previousLocale = getLang()
    try {
      await changeLanguage('en')
      const target = await bookTarget()
      const before = await db.works.get(target.scope.workId)
      const calls = model([...twoChapters])
      const runId = await createLongformBookV1(target, shortBook)
      const saved = await readBookRootV1(target, runId)
      expect(Object.values(saved.setup!.authorization.models).map(row => row.instructionLocale))
        .toEqual(['en', 'en', 'en', 'en', 'en'])
      expect(saved.setup!.authorization.brief).toContain(BOOK_IDEA)
      await changeLanguage('de')
      await continueLongformBookV1(target, runId)
      expect(calls).toHaveBeenCalledTimes(7)
      const requests = calls.mock.calls.map(call => call[4])
      const foundation = requests[0].find(message => message.role === 'system')!.content
      expect(foundation).toMatch(/JSON/)
      expect(foundation).toContain('roleWeight')
      expect(foundation).not.toMatch(/\p{Script=Han}/u)
      expect(requests.flat().map(message => message.content).join('\n'))
        .not.toContain('本次全书任务优先执行这份输出约定')
      const view = await readLongformBookV1(target, runId)
      expect(view.state).toBe('review')
      expect(view.chapters.map(chapter => chapter.text)).toEqual([prologue, finale])
      expect(await db.works.get(target.scope.workId)).toEqual(before)
      expect(await db.chapters.count()).toBe(0)
    } finally {
      await changeLanguage(previousLocale)
    }
  }, 30_000)

  it('renders the pending book caption and unknown-outcome notice in English without extra dispatch', async () => {
    const previousLocale = getLang()
    try {
      await changeLanguage('en')
      const target = await bookTarget()
      const calls = model([new Error('fixture transport interruption')])
      const runId = await createLongformBookV1(target, shortBook)
      const pending = await readLongformBookV1(target, runId)
      expect(pending.title).toBeTruthy()
      expect(pending.title).not.toMatch(/\p{Script=Han}/u)
      await expect(continueLongformBookV1(target, runId)).rejects.toThrow()
      const paused = await readLongformBookV1(target, runId)
      expect(paused.state).toBe('unresolved')
      expect(paused.notice).toBeTruthy()
      expect(paused.notice).not.toMatch(/\p{Script=Han}/u)
      expect(calls).toHaveBeenCalledTimes(1)
    } finally {
      await changeLanguage(previousLocale)
    }
  }, 30_000)
})
