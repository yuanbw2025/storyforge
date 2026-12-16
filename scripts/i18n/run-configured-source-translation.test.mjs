import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { parseConfiguredTranslation, buildConfiguredTranslationRequest } from './run-configured-source-translation.mjs'
import { assertConfiguredSourceTranslationEntry, assertSourceTranslationEntry } from './translate-source-table.mjs'

test('configured translation is explicitly registered without author adoption or changing native transport', () => {
  const registry = JSON.parse(fs.readFileSync(new URL('../../src/lib/agent/ai-entry-registry.json', import.meta.url), 'utf8'))
  assert.equal(assertSourceTranslationEntry(registry).transport, 'local-codex-subscription')
  assert.equal(assertConfiguredSourceTranslationEntry(registry).transport, 'configured-chat-text-v1')
  for (const patch of [{ adoptAllowed: true }, { boundary: 'formal' }, { transport: 'local-codex-subscription' }, { caller: 'scripts/other.mjs' }]) {
    const changed = structuredClone(registry)
    Object.assign(changed.offlineDevelopment[1], patch)
    assert.throws(() => assertConfiguredSourceTranslationEntry(changed))
  }
  const duplicate = structuredClone(registry)
  duplicate.offlineDevelopment.push(duplicate.offlineDevelopment[1])
  assert.throws(() => assertConfiguredSourceTranslationEntry(duplicate))
})

test('configured response binds every alias and locale and retains control failures for review', () => {
  const groups = [{ id: 1, tasks: [{ id: 'task1', key: 'key1', sourceHash: 'hash1', source: '保存 {p0}', targetLocale: 'en' }] }]
  /** @param {Record<string, string>} translations */
  const response = translations => JSON.stringify({ results: [{ id: 1, translations }] })
  assert.equal(parseConfiguredTranslation(response({ en: 'Save {p0}' }), groups)[0].validation.valid, true)
  assert.equal(parseConfiguredTranslation(response({ en: 'Save' }), groups)[0].validation.valid, false)
  for (const text of ['{"results":[],"results":[]}', '{"results":[{"id":2,"translations":{"en":"Save {p0}"}}]}', response({ en: '' }), response({ en: 'Save {p0}', fr: 'Enregistrer {p0}' }), '{"results":[' ]) {
    assert.throws(() => parseConfiguredTranslation(text, groups))
  }
})

test('configured translation reuses source hints and filled terminology without requesting filled columns', () => {
  const task = { id: 't', catalog: 'domain:project-source', key: '/source_example', sourceHash: 'hash', source: '车卡', sourceLocale: 'zh-CN', targetLocale: 'fr' }
  /** @type {Parameters<typeof buildConfiguredTranslationRequest>[1]} */
  const table = { columns: ['catalog', 'key', 'zh-CN', 'en', 'fr', 'de', 'it', 'es'], rows: [[task.catalog, task.key, '车卡', 'Character creation', null, null, null, null]] }
  const files = [{ path: 'src/components/ttrpg/CharacterSetup.tsx', disposition: 'project-source', occurrences: [{ purpose: 'project-fixed-text', context: 'title', references: [[task.catalog, task.key]] }] }]
  const request = buildConfiguredTranslationRequest([task], table, files)
  const body = JSON.parse(request.messages[1].content)
  assert.equal(body.sources[0].id, 1)
  assert.deepEqual(body.sources[0].targets, ['fr'])
  assert.equal(body.sources[0].existingTranslations.en, 'Character creation')
  assert.equal(body.sources[0].sourceHints[0].path, files[0].path)
  assert.match(request.messages[0].content, /never means a vehicle card/)
})
