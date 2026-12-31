import { createHash } from 'node:crypto'
import { expect, onTestFinished } from 'vitest'
import type { PromptTemplate } from '../../src/lib/types'
import { usePromptStore } from '../../src/stores/prompt'
import legacyTemplates from '../fixtures/i18n/longform-legacy-seeds-9710b6eba.json'
import legacyInstructions from '../fixtures/i18n/longform-legacy-instructions-9710b6eba.json'

// Recreate only the library inputs for historical request captures. No adapter,
// generated messages, token counts, candidate hashes or write checks are mocked.
// The pre-locale polish capture used the English body and Chinese wrappers.
export function installCapturedLongformTemplates(...keys: PromptTemplate['moduleKey'][]) {
  const previous = usePromptStore.getState().templates
  const templates = legacyTemplates.filter(row => keys.some(key => key === row.moduleKey))
    .map(row => ({ ...structuredClone(row), createdAt: Date.now(), updatedAt: Date.now() })) as PromptTemplate[]
  expect(templates).toHaveLength(keys.length)
  onTestFinished(() => usePromptStore.setState({ templates: previous }))
  usePromptStore.setState({ templates: [...templates, ...previous.filter(row => !keys.includes(row.moduleKey))] })
}

// Isolate old byte-for-byte cases from the current six-locale runs. Confirm
// the exact reviewed changes before loading the original Chinese strings.
export function useCapturedLongformInstructions(domain: keyof typeof legacyInstructions, catalog: Record<string, unknown>) {
  const saved: Record<string, unknown> = {}
  onTestFinished(() => { Object.assign(catalog, saved) })
  for (const [key, value] of Object.entries(legacyInstructions[domain])) {
    saved[key] = catalog[key]
    expect(createHash('sha256').update(JSON.stringify(catalog[key])).digest('hex'), key).toBe(value.currentSha256)
    catalog[key] = value.previous
  }
}
