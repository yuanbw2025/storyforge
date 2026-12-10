import { describe, expect, it } from 'vitest'
import {
  buildChapterOutlinePrompt,
  buildSingleChapterOutlinePrompt,
  buildVolumeOutlinePrompt,
} from '../../src/lib/ai/adapters/outline-adapter'
import {
  buildChapterContentPrompt,
  buildContinuePrompt,
} from '../../src/lib/ai/adapters/chapter-adapter'
import {
  findTextAdventurePlayerVisibleLanguageIssuesV1,
  groupTextAdventurePlayerVisibleLanguageIssuesV1,
  repairKnownTextAdventureLanguageLeaksV1,
} from '../../src/lib/adventure/language-quality'

const textOf = (messages: { content: string }[]) => messages.map(m => m.content).join('\n\n')

function expectChineseGuard(messages: { content: string }[]) {
  const text = textOf(messages)
  expect(text).toContain('语言输出硬约束')
  expect(text).toContain('简体中文')
  expect(text).toContain('禁止中英夹杂')
  expect(text).toContain('禁止输出整句英文')
  expect(text).toContain('不要原样扩散到大纲或正文')
}

describe('R-CF20260702-language-guard', () => {
  it('旧版卷纲 / 章纲渲染器仍可读取历史输出纪律', () => {
    expectChineseGuard(buildVolumeOutlinePrompt('测试书', '玄幻', '世界观', '故事主线', 1000000))
    expectChineseGuard(buildChapterOutlinePrompt('第一卷', '本卷推进主线', '世界观', '上一卷'))
    expectChineseGuard(buildSingleChapterOutlinePrompt('第一卷', '本卷推进主线', '第一章', '已有第二章', '世界观', '上一卷'))
  })

  it('旧版正文 / 续写渲染器保留历史请求原件', () => {
    expectChineseGuard(buildChapterContentPrompt('第一章', '主角 enters a mysterious world', '世界观', '角色', '上一章'))
    expectChineseGuard(buildContinuePrompt('已有正文', '本章目标 tangledfuture', '世界观'))
  })

  it('does not rewrite or reject deliberate foreign text for any project locale', () => {
    const payload = {
      title: 'Nobody / personne / niemand',
      beats: [{ text: '他 carefully 记录 mana、stamina 与 objective.02。' }],
      choices: [{ description: 'français e\u0301 / Deutsch / italiano / español {p0}' }],
      machineKey: 'Nobody.must-remain',
    }
    const original = JSON.stringify(payload)
    for (const locale of [undefined, 'zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
      for (const artifactKey of ['content.narrative', 'content.scene-script.act-1.part-2', 'content.quest-script.main.act-2.single']) {
        const result = repairKnownTextAdventureLanguageLeaksV1({ artifactKey, payload, locale })
        expect(result.payload).toBe(payload)
        expect(result.repairedFields).toEqual([])
        expect(findTextAdventurePlayerVisibleLanguageIssuesV1([{ artifactKey, payload }], locale)).toEqual([])
      }
    }
    expect(JSON.stringify(payload)).toBe(original)
  })

  it('can group immutable historical language-issue records without producing new ones', () => {
    const records = [{ artifactKey: 'content.quest-script', path: 'outcomes[0].text', tokens: ['actively'], excerpt: 'old receipt' }]
    const original = JSON.stringify(records)
    expect(groupTextAdventurePlayerVisibleLanguageIssuesV1(records)).toEqual([{
      artifactKey: 'content.quest-script', examples: records, tokens: ['actively'],
    }])
    expect(JSON.stringify(records)).toBe(original)
  })
})
