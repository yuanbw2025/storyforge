import { expect, it } from 'vitest'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { parseCodexInstructionLanguageV1 } from '../../src/lib/agent/run/codex-instruction-language'
import { assertCodexExtractionRootV2, type CodexExtractionRootV2 } from '../../src/lib/agent/run/codex-extraction-v2-contract'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import gold from '../fixtures/i18n/codex-root-legacy-v1.json'

it('reads a pre-edit validated legacy root byte-for-byte without filling absent language metadata', async () => {
  const root = structuredClone(gold) as CodexExtractionRootV2, before = JSON.stringify(root)
  await assertCodexExtractionRootV2(root)
  expect(root.rootHash).toBe('0bf917356c4a392203de914183ebcd15955460254aac1e3386393fa2d922c515')
  const { rootHash, ...body } = root
  expect(await hashCanonicalValue(body)).toBe(rootHash)
  expect(JSON.stringify(root)).toBe(before)
  expect(Object.prototype.hasOwnProperty.call(root, 'instructionLanguage')).toBe(false)
})
it.each(SUPPORTED_LOCALES)('%s roundtrips immutable instruction identity in the original root hash and retains owner/source identities', async locale => {
  const raw = { version: 1, locale, resourceVersion: 'e'.repeat(64) }
  const language = parseCodexInstructionLanguageV1(raw)
  const { rootHash: _legacyHash, ...legacyBody } = gold
  const body = { ...legacyBody, instructionLanguage: language }
  const root = { ...body, rootHash: await hashCanonicalValue(body) } as CodexExtractionRootV2
  await assertCodexExtractionRootV2(root)
  const restored = JSON.parse(JSON.stringify(root)) as CodexExtractionRootV2
  await assertCodexExtractionRootV2(restored)
  expect(restored).toEqual(root)
  expect(restored.scope).toEqual(gold.scope)
  expect(restored.sourceCaptureHash).toBe(gold.sourceCaptureHash)
  expect(restored.baselineStateHash).toBe(gold.baselineStateHash)
  expect(restored.promptTemplateHash).toBe(gold.promptTemplateHash)
  expect(restored.rootHash).not.toBe(gold.rootHash)
  raw.locale = locale === 'fr' ? 'de' : 'fr'
  expect(language.locale).toBe(locale)
  await expect(assertCodexExtractionRootV2({ ...root, instructionLanguage: { ...language, locale: raw.locale } })).rejects.toThrow()
})
it.each([
  undefined, null, [], {},
  { version: 2, locale: 'en', resourceVersion: 'e'.repeat(64) },
  { version: 1, locale: 'en-US', resourceVersion: 'e'.repeat(64) },
  { version: 1, locale: 'EN', resourceVersion: 'e'.repeat(64) },
  { version: 1, locale: 'en', resourceVersion: 'z'.repeat(64) },
  { version: 1, locale: 'en', resourceVersion: 'e'.repeat(64) + '\n' },
  { version: 1, locale: 'en', resourceVersion: 'e'.repeat(64), authorOverride: true },
])('rejects malformed language metadata even with a newly calculated root hash: %j', async language => {
  const { rootHash: _legacyHash, ...legacyBody } = gold
  const body = { ...legacyBody, instructionLanguage: language }
  const root = { ...body, rootHash: await hashCanonicalValue(body) } as unknown as CodexExtractionRootV2
  await expect(assertCodexExtractionRootV2(root)).rejects.toThrow('CODEX_INSTRUCTION_LANGUAGE_INVALID')
})
