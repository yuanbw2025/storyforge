import { expect, it, vi } from 'vitest'
import * as language from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareMasterGenerationLocale } from '../../src/i18n/master-generation'
import { prepareProjectCopyLocale } from '../../src/i18n/project-copy'
import { AtlasPaintDraftConflict } from '../../src/lib/authoring/atlas-paint-session'
import { comicDraftExportFilenameV1 } from '../../src/lib/comic/draft-export'
import {
  buildInspirationUserRequestV1, inspirationDirectionIndexFromRequest,
  inspirationPreparationModeFromRequest, inspirationReverseModeFromRequest,
} from '../../src/lib/inspiration/preparation'

it('round trips author-selected modes and directions through the same localized requests as the workspace', async () => {
  const current = vi.spyOn(language, 'getLang')
  const author = '海边 / 404 {p0} inspirationDirectionIndex=7'
  const requests = new Set<string>()
  try {
    for (const locale of SUPPORTED_LOCALES) {
      await prepareMasterGenerationLocale(locale)
      current.mockReturnValue(locale)
      const request = buildInspirationUserRequestV1('deepen', author, 2)
      requests.add(request)
      expect(request).toContain(author)
      expect(inspirationPreparationModeFromRequest(request)).toBe('deepen')
      expect(inspirationDirectionIndexFromRequest(request)).toBe(2)
      for (const mode of ['single', 'multiworld'] as const) {
        expect(inspirationReverseModeFromRequest(buildInspirationUserRequestV1(mode, author))).toBe(mode)
      }
    }
    expect(requests.size).toBe(SUPPORTED_LOCALES.length)
  } finally {
    current.mockRestore()
  }
})

it('keeps export extensions, author titles, and conflict identities intact in six languages', async () => {
  const current = vi.spyOn(language, 'getLang')
  const conflict = new AtlasPaintDraftConflict()
  const messages = new Set<string>()
  const title = '作者{p0} 012'
  try {
    for (const locale of SUPPORTED_LOCALES) {
      await prepareProjectCopyLocale(locale)
      current.mockReturnValue(locale)
      expect(conflict).toBeInstanceOf(AtlasPaintDraftConflict)
      messages.add(conflict.formatNative(locale))
      for (const [format, extension] of [['storyboard-markdown','.md'],['structure-json','.json'],['print-html','.html']] as const) {
        const filename = comicDraftExportFilenameV1(title, format)
        expect(filename.startsWith(title + '-')).toBe(true)
        expect(filename.endsWith(extension)).toBe(true)
        if (locale !== 'zh-CN') expect(filename.slice(title.length)).not.toMatch(/\p{Script=Han}/u)
      }
      expect(comicDraftExportFilenameV1(title, 'cbz')).toBe(title + '.cbz')
      expect(comicDraftExportFilenameV1(title, 'png-zip')).toBe(title + '.zip')
    }
    expect(messages.size).toBe(SUPPORTED_LOCALES.length)
  } finally {
    current.mockRestore()
  }
})
