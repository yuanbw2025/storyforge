import { expect, it, vi } from 'vitest'
import { ADVENTURE_AUTHOR_PAGES, textGameAuthorSectionId } from '../../src/components/text-game/author-navigation'
import * as language from '../../src/i18n'
import { adventurePages } from '../../src/i18n/adventure-navigation'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareProjectCopyLocale } from '../../src/i18n/project-copy'
import { getProjectCopy } from '../../src/i18n/project-copy-browser'
import { historyKeywordRunMetadata } from '../../src/lib/storyforge-mcp/history-keyword-authoring'

it('reads the selected language at the time of review and preserves skill and adventure routes', async () => {
  const current = vi.spyOn(language, 'getLang')
  const metadata = historyKeywordRunMetadata({ kind: 'suggestions', request: { draftIds: ['kept-id'] } })
  const captions = new Set<string>()
  const ids = ADVENTURE_AUTHOR_PAGES.map(([id]) => textGameAuthorSectionId(false, id))
  expect(ids.length).toBeGreaterThan(0)
  try {
    for (const locale of SUPPORTED_LOCALES) {
      await prepareProjectCopyLocale(locale)
      current.mockReturnValue(locale)
      const copy = getProjectCopy(locale)
      expect(metadata.skillId).toBe('world-origin.history-keyword-suggestions')
      expect(metadata.label).toBe(copy.text('/source_77c7cf64379f2fb4eaf2dcf7'))
      captions.add(metadata.label)
      const pages = adventurePages()
      expect(Object.keys(pages).filter(id => pages[id].mode === 'production').map(id => textGameAuthorSectionId(false, id))).toEqual(ids)
      for (const [id, original] of ADVENTURE_AUTHOR_PAGES) {
        const { label, ...rest } = pages[id]
        expect({ ...rest, label: original.label }).toEqual(original)
        expect(label.trim()).not.toBe('')
        if (locale === 'zh-CN') expect(label).toBe(original.label)
        else expect(label).not.toMatch(/\p{Script=Han}/u)
      }
    }
    expect(captions.size).toBe(SUPPORTED_LOCALES.length)
  } finally {
    current.mockRestore()
  }
})
