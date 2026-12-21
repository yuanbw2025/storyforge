import { expect, it } from 'vitest'
import { prepareLocale } from '../../src/i18n'
import { ProjectCopyError, ProjectCopyText } from '../../src/i18n/project-copy-value'
import { avgKey, avgKeys, avgList } from '../../src/lib/avg/protocol-validation'
import { key, keys, list, nullable, texts } from '../../src/lib/ttrpg/open-contract-parse'

const marks = new ProjectCopyText('/source_b68cce93e177df45d1beaa77', 'voice marks')
const lines = new ProjectCopyText('/source_dad302c9316b03a80593d0e7', 'reading lines')

function rejection(run: () => unknown): ProjectCopyError {
  try {
    run()
  } catch (error) {
    if (error instanceof ProjectCopyError) return error
    throw error
  }
  throw Error('expected an invalid collection to fail')
}

it('retains the original rejection, machine index and nested localized label after changing language', async () => {
  const badKey = rejection(() => keys(['ok', '!'], marks))
  const badLine = rejection(() => avgKeys(['!'], lines))
  const sparse = rejection(() => avgList(new Array(1), lines, avgKey))
  const empty = rejection(() => list([], marks, key, 3, 1))
  const invalid = rejection(() => nullable(false, key, marks))
  for (const [locale, voice, reading] of [
    ['zh-CN', '语音标记', '阅读文本行'],
    ['en', 'voice marks', 'reading lines'],
    ['fr', 'marqueurs vocaux', 'lignes de texte à lire'],
    ['de', 'Sprachmarkierungen', 'Textzeilen zum Lesen'],
    ['it', 'marcatori vocali', 'righe di testo da leggere'],
    ['es', 'marcas de voz', 'líneas de texto para la lectura'],
  ] as const) {
    await prepareLocale(locale)
    expect(badKey.formatNative(locale)).toContain(voice + '[1]')
    expect(badLine.formatNative(locale)).toContain(reading + '[0]')
    expect(sparse.formatNative(locale)).toContain(reading)
    expect(empty.formatNative(locale)).toContain(voice)
    expect(invalid.formatNative(locale)).toContain(voice)
    expect(badKey.message).toBe(rejection(() => keys(['ok', '!'], 'voice marks')).message)
    expect(badLine.message).toBe(rejection(() => avgKeys(['!'], 'reading lines')).message)
  }
})

it('keeps valid parsed values, null, duplicate detection and untagged callback paths intact', () => {
  const original = '作者内容 {p0} voice marks'
  expect(texts([original], marks)).toEqual([original])
  expect(nullable(null, key, marks)).toBeNull()
  expect(nullable('id', key, marks)).toBe('id')
  expect(keys(['A', 'B'], marks)).toEqual(['A', 'B'])
  expect(avgKeys(['A', 'B'], lines)).toEqual(['A', 'B'])
  expect(list([0], 'author', (_, path) => path)).toEqual(['author[0]'])
  expect(avgList([0], 'author', (_, path) => path)).toEqual(['author[0]'])
  expect(() => keys(['A', 'A'], marks)).toThrow()
  expect(() => avgKeys(['A', 'A'], lines)).toThrow()
})
