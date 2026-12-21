import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'

// This compiler replays V1 artifacts. A wording change needs a new revision
// that still reconstructs the previous labels for existing documents.
test('compiled V1 quest label resources stay byte-stable across releases', () => {
  const source = readFileSync(new URL('../../src/lib/open-world/quest-finalize-production.ts', import.meta.url), 'utf8')
  const body = source.slice(source.indexOf('export function compileTextOpenWorldQuestFinalizeItemRuntimeContractV1('),
    source.indexOf('function assertQuestArtifact('))
  const keys = [...body.matchAll(/sfProductionInstructionText\(locale, "(\/source_[0-9a-f]{24})"/gu)].map(match => match[1])
  /** @type {{rows: import('./translation-table.mjs').TranslationRow[]}} */
  const table = JSON.parse(readFileSync(new URL('../../i18n/translations.json', import.meta.url), 'utf8'))
  const resources = new Map(table.rows.filter(row => row[0] === 'domain:project-source').map(row => [row[1], row.slice(1)]))
  assert.equal(keys.length, 78)
  const digest = createHash('sha256').update(JSON.stringify(keys.map(key => resources.get(key)))).digest('hex')
  assert.equal(digest, 'f64b29b674cb753629abe3af77c438ded97bc84d82f2f1916565833fc9226c8d')
})
