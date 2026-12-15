import { changeLanguage, getLang } from '../../src/i18n'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { appendAgentEvent, getOrCreateAgentConversation } from '../../src/lib/agent/conversations'
import * as transport from '../../src/lib/agent/formal-ai-entry'
import { adoptLongformDraftV1, endLongformDraftV1 } from '../../src/lib/agent/run/longform-draft-adoption'
import { continueLongformDraftV1, createLongformDraftV1, describeLongformDraftV1, listLongformDraftsV1, readLongformDraftV1 } from '../../src/lib/agent/run/longform-draft-durable'
import { readAgentRunV1 } from '../../src/lib/agent/run/event-store'
import { adopt } from '../../src/lib/registry/adopt'
import { validateRegistry } from '../../src/lib/registry/validate'
import { db } from '../../src/lib/db/schema'
import { exportProjectJSON, importProjectJSON } from '../../src/lib/export/json-export'
import { htmlToPlainText, plainTextToHtml } from '../../src/lib/utils/html'
import { resolveScope } from '../../src/lib/workspace/scope'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { installEvalWebLocksFixtureV1 } from '../helpers/eval-web-locks'

const plan = [
  { title: '第十三响', summary: '修钟师在一座停摆的港口收到来自三天后的求救信，辨认出邮戳。' },
  { title: '还信', summary: '她让失踪的邮船赶在潮水前回港，把信交还给寄信人。' },
]
const first = '午夜，港口所有的钟都停在第十三响。季禾打开值班室的门，一封信从门缝滑到她的脚边。薄薄的信纸上写着她的名字，可邮戳的日期却在三天以后。她把右手伸进大衣，发现怀表的秒针正在倒走。门外海风忽然停了，灯塔亮起约好的三道短光。她记下方向，决定赶在落潮前去码头。'
const last = '第一缕日光照到防波堤时，邮船顺着季禾留下的三道灯光穿过雾。船长站在最前面，手里握着一只分针松动的旧表。她把信递给他，指着空白的落款。船长在柜台上慢慢写下自己的名字，和她出发前猜的一样。等墨水干透，镇上的时钟重新向前走，港口终于响起了正常的报时。'

async function fixture() {
  const { scope } = await seedCurrentWorkspace('停摆的港口')
  const conversation = await getOrCreateAgentConversation({ scope, projectId: scope.projectId, worldGroupId: null, purpose: 'master-authoring' })
  const target = { scope, worldGroupId: null, conversationId: conversation.id! }
  await appendAgentEvent({ ...target, projectId: scope.projectId, kind: 'message', role: 'user', content: '让季禾在停摆的港口收到三天后的求救信。' })
  return target
}

function model(outputs: Array<string | Error>) {
  let index = 0
  return vi.spyOn(transport, 'executeFrozenFormalAIEntryV1').mockImplementation(async (_entry, _binding, _skill, _caller, _messages, _config, _meta, _signal, result) => {
    await result?.beforeModelDispatch?.()
    const output = outputs[index++]
    if (output instanceof Error || output === undefined) {
      if (result) result.requestLifecycle = { phase: 'request-dispatched', responseStatus: null }
      throw output ?? new Error('unexpected extra request')
    }
    if (result) {
      result.finishReason = 'stop'
      result.requestLifecycle = { phase: 'response-observed', responseStatus: 200 }
    }
    return output
  })
}

const options = { instruction: '结局让邮船回到港口。', chapterCount: 2, wordsPerChapter: 250 }

describe('炉娘一键写长篇初稿', () => {
  let restoreLocks: () => void
  beforeEach(async () => { restoreLocks = installEvalWebLocksFixtureV1(); await db.delete(); await db.open() })
  afterEach(() => { restoreLocks(); vi.restoreAllMocks(); db.close() })

  it('uses the English instructions captured at start for planning and every chapter', async () => {
    const original = getLang()
    try {
      await changeLanguage('en')
      const target = await fixture()
      const calls = model([JSON.stringify(plan), first, last])
      const runId = await createLongformDraftV1(target, options)
      await changeLanguage('de')
      await continueLongformDraftV1(target, runId)
      expect(calls.mock.calls.map(call => call[0])).toEqual(['longform.draft.plan', 'longform.draft.chapter', 'longform.draft.chapter'])
      const allowed = [options.instruction, '让季禾在停摆的港口收到三天后的求救信。', '停摆的港口',
        ...plan.flatMap(row => [row.title, row.summary]), first, last].sort((a, b) => b.length - a.length)
      const requests = calls.mock.calls.map(call => call[4].map(message => message.content).join('\n'))
      expect(requests[0]).toContain(options.instruction)
      expect(requests[0]).toContain('plan exactly 2 chapters')
      expect(requests[1]).toContain('Chapter 1 of 2')
      expect(requests[2]).toContain('This chapter is the ending.')
      expect(requests[2]).toContain(first)
      for (const request of requests) {
        const fixed = allowed.reduce((text, value) => text.split(value).join(''), request)
        expect([...new Set(fixed.match(/\p{Script=Han}+/gu))]).toEqual([])
        expect(fixed).not.toContain('/source_')
      }
      expect((await readLongformDraftV1(target, runId)).chapters.map(row => row.text)).toEqual([first, last])
      expect(await db.chapters.count()).toBe(0)
    } finally {
      await changeLanguage(original)
    }
  })

  it('同时点击只创建一份有授权的初稿', async () => {
    const target = await fixture()
    const entries = await Promise.allSettled([createLongformDraftV1(target, options), createLongformDraftV1(target, options)])
    expect(entries.map(entry => entry.status)).toEqual(['fulfilled', 'rejected'])
    expect(await listLongformDraftsV1(target)).toHaveLength(1)
  })

  it('沿会谈连续生成全篇，作者一次采纳，再由常规章节入口读出新卷', async () => {
    expect(() => validateRegistry()).not.toThrow()
    const target = await fixture()
    const calls = model([JSON.stringify(plan), first, last])
    const runId = await createLongformDraftV1(target, options)
    await expect(createLongformDraftV1(target, options)).rejects.toThrow('已有的初稿')
    expect(calls).not.toHaveBeenCalled()
    await continueLongformDraftV1(target, runId)
    const ready = await readLongformDraftV1(target, runId)
    expect(ready.state).toBe('review')
    expect(ready.chapters.map(row => row.text)).toEqual([first, last])
    expect(await db.chapters.count()).toBe(0)
    expect(await db.outlineNodes.count()).toBe(0)
    expect(calls.mock.calls.map(call => call[0])).toEqual(['longform.draft.plan', 'longform.draft.chapter', 'longform.draft.chapter'])
    const texts = calls.mock.calls.map(call => call[4].map(message => message.content).join('\n'))
    expect(texts[0]).toContain('让季禾在停摆的港口收到三天后的求救信')
    expect(texts[0]).toContain(options.instruction)
    expect(texts[2]).toContain(first)
    expect(texts[2]).toContain('本章是结局')
    await adoptLongformDraftV1(target, runId, ready.candidateHash!)
    await adoptLongformDraftV1(target, runId, ready.candidateHash!)
    const volume = await db.outlineNodes.filter(row => row.type === 'volume').first()
    expect(volume?.title).toBe('炉娘初稿')
    expect(await db.outlineNodes.filter(row => row.parentId === volume?.id).sortBy('order')).toMatchObject(plan)
    expect((await db.chapters.orderBy('order').toArray()).map(row => htmlToPlainText(row.content))).toEqual([first, last])
    expect((await readAgentRunV1(target.scope, runId)).projection.state).toBe('completed')
    expect(calls).toHaveBeenCalledTimes(3)
  })

  it('暂停和恢复只写余章，保留并避开已有手稿', async () => {
    const target = await fixture()
    const write = async (table: 'chapters' | 'outlineNodes', data: Record<string, unknown>) => (await adopt({
      projectId: target.scope.projectId, scope: target.scope, target: table, mode: 'add', data,
    })).written[0].id
    const outlineNodeId = await write('outlineNodes', { type: 'chapter', title: '作者旧章', order: 0 })
    const oldId = await write('chapters', { outlineNodeId, title: '作者旧章', content: plainTextToHtml('作者原稿'), status: 'draft', order: 0, wordCount: 4 })
    const calls = model([JSON.stringify(plan), first, last])
    const runId = await createLongformDraftV1(target, options)
    let pause = false
    await continueLongformDraftV1(target, runId, {
      onProgress: ready => { pause = ready === 1 }, shouldPause: () => pause,
    })
    expect(await readLongformDraftV1(target, runId)).toMatchObject({ state: 'paused', chapters: [{ title: plan[0].title, text: first }] })
    expect(calls).toHaveBeenCalledTimes(2)
    await continueLongformDraftV1(target, runId)
    const ready = await readLongformDraftV1(target, runId)
    await adoptLongformDraftV1(target, runId, ready.candidateHash!)
    expect(htmlToPlainText((await db.chapters.get(oldId))!.content)).toBe('作者原稿')
    expect(await db.chapters.count()).toBe(3)
    expect(calls).toHaveBeenCalledTimes(3)
  })

  it('模型回了错误章数时只在作者明确继续后重试，结果未知时保留已写内容', async () => {
    const target = await fixture()
    const calls = model([JSON.stringify(plan.slice(0, 1)), JSON.stringify(plan), first, new Error('连接断开')])
    const runId = await createLongformDraftV1(target, options)
    await expect(continueLongformDraftV1(target, runId)).rejects.toThrow('恰好 2 章')
    expect(calls).toHaveBeenCalledTimes(1)
    expect((await readLongformDraftV1(target, runId)).state).toBe('paused')
    await expect(continueLongformDraftV1(target, runId)).rejects.toThrow('结果未知')
    expect(await readLongformDraftV1(target, runId)).toMatchObject({ state: 'unresolved', chapters: [{ text: first }] })
    await expect(continueLongformDraftV1(target, runId)).rejects.toThrow('无法继续')
    expect(calls).toHaveBeenCalledTimes(4)
    await endLongformDraftV1(target, runId)
    expect((await readLongformDraftV1(target, runId)).state).toBe('ended')
    expect(await db.chapters.count()).toBe(0)
  })

  it('拒绝错作品或变更后的候选，原稿和未采纳初稿均保留', async () => {
    const target = await fixture()
    const other = await fixture()
    model([JSON.stringify(plan), first, last])
    const runId = await createLongformDraftV1(target, options)
    await continueLongformDraftV1(target, runId)
    const draft = await readLongformDraftV1(target, runId)
    await expect(adoptLongformDraftV1(other, runId, draft.candidateHash!)).rejects.toThrow()
    await db.works.update(target.scope.workId, { description: '生成以后手动补充的要求' })
    await expect(adoptLongformDraftV1(target, runId, draft.candidateHash!)).rejects.toThrow('变更')
    expect(await db.outlineNodes.count()).toBe(0)
    expect((await readLongformDraftV1(target, runId)).chapters).toHaveLength(2)
  })

  it('第二章保存失败时回滚整卷与确认，重试采纳不重发模型', async () => {
    const target = await fixture()
    const calls = model([JSON.stringify(plan), first, last])
    const runId = await createLongformDraftV1(target, options)
    await continueLongformDraftV1(target, runId)
    const draft = await readLongformDraftV1(target, runId)
    const original = db.chapters.add.bind(db.chapters)
    const writer = vi.spyOn(db.chapters, 'add').mockImplementation((row, key) => {
      if (row.title === plan[1].title) throw new Error('本机写入中断')
      return original(row, key)
    })
    await expect(adoptLongformDraftV1(target, runId, draft.candidateHash!)).rejects.toThrow('本机写入中断')
    expect(await db.outlineNodes.count()).toBe(0)
    expect(await db.chapters.count()).toBe(0)
    expect((await readLongformDraftV1(target, runId)).state).toBe('review')
    writer.mockRestore()
    const review = await describeLongformDraftV1(target, runId)
    const assertCommitAuthority = vi.fn<() => Promise<void>>()
      .mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('作者在提交前撤销了连接'))
    await expect(adoptLongformDraftV1(target, runId, draft.candidateHash!, {
      operationId: 'op_' + crypto.randomUUID(), expectedLastSequence: review.lastSequence, assertCommitAuthority,
    })).rejects.toThrow('作者在提交前撤销了连接')
    expect(assertCommitAuthority).toHaveBeenCalledTimes(2)
    expect(await describeLongformDraftV1(target, runId)).toEqual(review)
    expect(await db.outlineNodes.count()).toBe(0)
    expect(await db.chapters.count()).toBe(0)
    await adoptLongformDraftV1(target, runId, draft.candidateHash!)
    expect(await db.chapters.count()).toBe(2)
    expect(calls).toHaveBeenCalledTimes(3)
  })

  it('备份恢复保留未采纳正文供查看，同时隔离原模型执行授权', async () => {
    const target = await fixture()
    model([JSON.stringify(plan), first, last])
    const runId = await createLongformDraftV1(target, options)
    await continueLongformDraftV1(target, runId)
    const copyId = await importProjectJSON(await exportProjectJSON(target.scope.projectId))
    const scope = await resolveScope({ projectId: copyId })
    const copy = await getOrCreateAgentConversation({ scope, projectId: copyId, worldGroupId: null, purpose: 'master-authoring' })
    const restoredTarget = { scope, worldGroupId: null, conversationId: copy.id! }
    const [restoredRun] = await listLongformDraftsV1(restoredTarget)
    expect(await readLongformDraftV1(restoredTarget, restoredRun.id)).toMatchObject({ state: 'history', chapters: [{ text: first }, { text: last }] })
    await expect(continueLongformDraftV1(restoredTarget, restoredRun.id)).rejects.toThrow('无法继续')
    expect(await db.chapters.count()).toBe(0)
  })
})
