import { expect, it } from 'vitest'
import { canonContextSourceLabel, canonContextTranslator, prepareCanonContextLocale } from '../../src/i18n/canon-context'
import { PROJECT_TABLES } from '../../src/lib/registry/project-tables'
import { WORLD_SEMANTIC_REGISTRY_V4 } from '../../src/lib/world-engine/semantic-registry-v4'

it('checks the current registered source before reading each native heading without mutating semanticContract 4', async () => {
  const original = JSON.stringify(WORLD_SEMANTIC_REGISTRY_V4)
  expect(Object.isFrozen(WORLD_SEMANTIC_REGISTRY_V4.tables)).toBe(true)
  const inputs = PROJECT_TABLES.flatMap(spec => spec.resourceIdentity
    ? [{ key: 'table_' + spec.name, source: spec.resourceIdentity.label }] : [])
  expect(inputs.length).toBeGreaterThanOrEqual(41)
  for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await prepareCanonContextLocale(locale)
    const text = canonContextTranslator(locale)
    for (const { key, source } of inputs) {
      canonContextSourceLabel(key, source)
      expect(() => canonContextSourceLabel(key, source + ' changed')).toThrow(/I18N_CANON_LABEL_SOURCE_STALE/)
      const label = text(key)
      expect(label.trim().length).toBeGreaterThan(0)
      if (locale === 'zh-CN') expect(label).toBe(source)
      else expect(label).not.toMatch(/\p{Script=Han}|\/source_/u)
    }
  }
  expect(JSON.stringify(WORLD_SEMANTIC_REGISTRY_V4)).toBe(original)
})
