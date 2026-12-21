import { expect, it } from 'vitest'
import { prepareProjectCopyLocale, projectCopyTranslator } from '../../src/i18n/project-copy'
import { ComicMessageErrorV1 } from '../../src/i18n/comic-diagnostics'
import { ScreenplayMessageErrorV1 } from '../../src/i18n/screenplay-diagnostics'
import { assertComicScriptBeatCandidateV1 } from '../../src/lib/comic/production-contracts'
import { assertScreenplayBeatCandidateV1 } from '../../src/lib/screenplay/production-contracts'

function rejected(validate: (value: unknown) => void) {
  try { validate(null) } catch (error) {
    if (error instanceof ComicMessageErrorV1 || error instanceof ScreenplayMessageErrorV1) return error
    throw error
  }
  throw new Error('Expected invalid candidate to fail')
}

it('keeps the same rejection and original field identifier when inspecting it in six languages', async () => {
  const comic = rejected(assertComicScriptBeatCandidateV1)
  const screenplay = rejected(assertScreenplayBeatCandidateV1)
  expect(comic.message).toContain('script beat')
  expect(screenplay.message).toContain('Beat')
  const evidence = [comic.message, screenplay.message]
  for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await prepareProjectCopyLocale(locale)
    const copy = projectCopyTranslator(locale)
    expect(comic.formatNative(locale)).toContain(copy.text('/source_994751dbb7bf6179d361602d'))
    expect(screenplay.formatNative(locale)).toContain(copy.text('/source_ecbcc059d8765d6deadb6361'))
    expect([comic.message, screenplay.message]).toEqual(evidence)
  }
})
