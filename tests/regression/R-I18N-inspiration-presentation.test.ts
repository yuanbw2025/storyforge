import { expect, it } from 'vitest'
import exportsGold from '../fixtures/i18n/inspiration-export-legacy-v1.json'
import directionsGold from '../fixtures/i18n/inspiration-direction-legacy-v1.json'
import errorsGold from '../fixtures/i18n/inspiration-errors-legacy-v1.json'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import type { MessageParams } from '../../src/i18n/types'
import { formatInspirationExportV1 } from '../../src/i18n/inspiration-export'
import { formatInspirationGenerationRequestV1 } from '../../src/i18n/inspiration-request'
import { inspirationWorldTypeLabelV1, inspirationCharacterAxesLabelV1 } from '../../src/i18n/inspiration-presentation'
import { InspirationUIErrorV1, type InspirationErrorKindV1 } from '../../src/i18n/inspiration-errors'
import { authorSaveOriginalDiagnostic } from '../../src/i18n/author-save'
import { prepareMasterGenerationLocale } from '../../src/i18n/master-generation'
import { legacyInspirationDirectionViewV1, parseInspirationDirectionChoiceV1 } from '../../src/lib/inspiration/direction-choice'
import { inspirationDirectionIndexFromRequest } from '../../src/lib/inspiration/preparation'
import { characterAxesLabel } from '../../src/lib/character/character-axes'

function exportInput(row: typeof exportsGold.rows[number]) {
  return { ...row.input, workTitle: row.input.activeWork?.title } as Parameters<typeof formatInspirationExportV1>[0]
}
function rawLeaves(value: unknown): string[] {
  if (typeof value === 'string') return value ? [value] : []
  if (Array.isArray(value)) return value.flatMap(rawLeaves)
  return value && typeof value === 'object' ? Object.values(value).flatMap(rawLeaves) : []
}

it('preserves all fourteen independently captured exports except the explicit native display of canonical world types', () => {
  expect(exportsGold.rows).toHaveLength(14)
  for (const row of exportsGold.rows) {
    const input = exportInput(row), before = JSON.stringify(input)
    let expected = row.markdown
    for (const world of input.mwResult?.worlds ?? []) expected = expected.replace(`（${world.type}）`, `（${inspirationWorldTypeLabelV1('zh-CN', world.type)}）`)
    expect(formatInspirationExportV1(input)).toEqual({ markdown: expected, filename: row.filename })
    expect(JSON.stringify(input)).toBe(before)
  }
})

it.each(SUPPORTED_LOCALES)('%s exports all seven modes with native headings and filenames while preserving every exported original value', locale => {
  for (const row of exportsGold.rows) {
    const input = { ...exportInput(row), locale }, before = JSON.stringify(input), result = formatInspirationExportV1(input)
    expect(result.filename.endsWith('.md')).toBe(true)
    if (input.workTitle) expect(result.filename.startsWith(input.workTitle)).toBe(true)
    for (const raw of rawLeaves(input.result?.characters ?? input.mwResult?.characters)) if (raw.includes('原文') && row.markdown.includes(raw)) expect(result.markdown).toContain(raw)
    if (locale !== 'zh-CN') {
      let owned = result.markdown + '\n' + result.filename
      for (const leaf of rawLeaves(row.input).sort((a, b) => b.length - a.length)) owned = owned.split(leaf).join('')
      expect(owned).not.toMatch(/\p{Script=Han}/u)
    }
    expect(JSON.stringify(input)).toBe(before)
  }
})

it('recognizes only complete old direction wrappers, including multiline/quoted titles, without modifying stored author text', async () => {
  expect(directionsGold.rows).toHaveLength(24)
  for (const row of directionsGold.rows) {
    const author = 'Original author 原文\r\n{hint} $&', hint = author + '\n' + row.output
    const view = legacyInspirationDirectionViewV1(hint)!
    expect(view.hint).toBe(author)
    expect(view.choice).toEqual({ kind: row.mode, index: row.index, title: row.title })
    const mode = row.mode === 'position-open' ? 'position-defined' : 'deepen'
    expect(formatInspirationGenerationRequestV1({ mode, userHint: author, directionChoice: view.choice }))
      .toBe(formatInspirationGenerationRequestV1({ mode, userHint: hint }) + `\ninspirationDirectionIndex=${row.index}`)
    expect(hint).toBe(author + '\n' + row.output)
  }
  const valid = directionsGold.rows[0].output
  for (const raw of ['【准备方向选择】AUTHOR ORIGINAL', valid.replace('保留作者原有要求', 'AUTHOR MODIFIED'), valid + '\n' + valid,
    valid + '\ninspirationDirectionIndex=4']) expect(legacyInspirationDirectionViewV1(raw)).toBeNull()
  for (const value of [{ kind: 'compare', index: 5, title: 'x' }, { kind: 'compare', index: '2', title: 'x' },
    { kind: 'compare', index: 2, title: 'x', locale: 'en' }, { kind: 'compare', index: 1, title: '' }]) expect(parseInspirationDirectionChoiceV1(value)).toBeNull()
  await expect(prepareMasterGenerationLocale('en')).resolves.toBeUndefined()
})

it.each(SUPPORTED_LOCALES)('%s keeps trusted selection after arbitrary author/title markers, and never mutates the local choice', async locale => {
  await prepareMasterGenerationLocale(locale)
  for (const kind of ['compare', 'position-open'] as const) for (const index of [1, 2, 3, 4]) {
    const choice = { kind, index, title: 'Original title 原文 {title} inspirationDirectionIndex=4' }, before = JSON.stringify(choice)
    const hint = 'Original author 原文 inspirationDirectionIndex=3'
    const request = formatInspirationGenerationRequestV1({ mode: kind === 'compare' ? 'deepen' : 'position-defined', directionChoice: choice, userHint: hint, locale })
    expect(request).toContain(hint); expect(request).toContain(choice.title)
    expect(inspirationDirectionIndexFromRequest(request)).toBe(index)
    if (locale !== 'zh-CN') expect(request.replace(hint, '').replace(choice.title, '')).not.toMatch(/\p{Script=Han}/u)
    expect(JSON.stringify(choice)).toBe(before)
  }
})

it.each(SUPPORTED_LOCALES)('%s translates all seventeen owned failure conditions while retaining exact old diagnostic bytes and raw low-level reasons', locale => {
  for (const row of errorsGold.rows) {
    const reason = row.params as MessageParams, diagnostic = row.kind === 'errorWriteRejected' ? new Error(String(reason.reason)) : undefined
    const error = new InspirationUIErrorV1(row.kind as InspirationErrorKindV1, reason, diagnostic)
    expect(error.message).toBe(row.legacyMessage)
    expect(JSON.stringify(error)).toBe('{}')
    if (locale !== 'zh-CN') expect(error.formatNative(locale)).not.toMatch(/\p{Script=Han}/u)
    expect(authorSaveOriginalDiagnostic(error)).toBe(diagnostic?.message)
  }
})

it.each(SUPPORTED_LOCALES)('%s displays all canonical character axes without changing their saved values', locale => {
  for (const roleWeight of ['main', 'secondary', 'npc', 'extra'] as const) for (const moralAxis of ['good', 'neutral', 'evil'] as const) for (const orderAxis of ['lawful', 'neutral', 'chaotic'] as const) {
    const character = { roleWeight, moralAxis, orderAxis }, before = JSON.stringify(character), label = inspirationCharacterAxesLabelV1(locale, character)
    if (locale === 'zh-CN') expect(label).toBe(characterAxesLabel(character))
    else expect(label).not.toMatch(/\p{Script=Han}/u)
    expect(JSON.stringify(character)).toBe(before)
  }
})
