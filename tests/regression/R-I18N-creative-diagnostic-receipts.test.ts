import { beforeAll, expect, it } from 'vitest'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { creativeIssueText } from '../../src/i18n/creative-issues'
import type { ProjectCopyKey } from '../../src/i18n/project-copy-core.mjs'
import { prepareProjectCopyLocale, projectCopyTranslator } from '../../src/i18n/project-copy'

const author = '作者的「原始字段」 {p0} e\u0301 🌒'
const cases: readonly { code: string; message: string; key: ProjectCopyKey; params: Record<string, string> }[] = [
  { code: 'creative-repair-pre-dispatch-cancelled', message: `未发送定向修复；已保留首次产物。${author}`, key: '/source_7c63be18868fdbfd2f3bb565', params: { p0: author } },
  { code: 'ttrpg-situation-protocol', message: `局势私域验证未通过：${author}；原始回答已保存。`, key: '/source_b8d1c093f04516d697f3f813', params: { p0: author } },
  { code: 'outline-count-exceeded', message: '本轮只允许 3 项，候选包含 15 项。请删除多余项后再采纳。', key: '/source_3cd51074f5d18fe4b729e554', params: { p0: '3', p1: '15' } },
  { code: 'outline-duplicate-title', message: `当前层级已存在标题“${author}”。`, key: '/source_88f897cc1ca9d82faa2061f1', params: { p0: author } },
  { code: 'story-arc-duplicate-name', message: `当前作品已存在故事线“${author}”。`, key: '/source_098baadcde53fe3e2701540c', params: { p0: author } },
  { code: 'story-arc-stage-id-unknown', message: `故事线变换引用了未知 stageId：${author}。`, key: '/source_7b9193f656cceeb12951d014', params: { p0: author } },
  { code: 'story-arc-assumption-item-invalid', message: '第 23 项临时假设无效，已忽略；合法故事线仍保留。', key: '/source_2899a92872f12786a360e940', params: { p0: '23' } },
]

beforeAll(async () => {
  await Promise.all(SUPPORTED_LOCALES.map(prepareProjectCopyLocale))
}, 30_000)

it.each(SUPPORTED_LOCALES)('%s renders only recognized diagnostic frames and preserves captured values and original receipts', locale => {
  const translator = projectCopyTranslator(locale)
  for (const { code, message, key, params } of cases) {
    const receipt = Object.freeze({ code, message })
    const displayed = creativeIssueText(locale, receipt)
    expect(displayed).toBe(translator.text(key, params))
    if (locale === 'zh-CN') expect(displayed).toBe(message)
    else expect(displayed.replace(author, '')).not.toMatch(/\p{Script=Han}|\/source_|\{p\d+\}/u)
    for (const value of Object.values(params)) expect(displayed).toContain(value)
    expect(creativeIssueText(locale, { code: 'external', message })).toBe(message)
    expect(receipt.message).toBe(message)
  }
})
