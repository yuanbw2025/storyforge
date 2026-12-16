import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { checkStyleLearningProtocolRows } from './style-learning-protocol.mjs'
import { assertStyleLearningProtocolAgreement, parseStyleLearningProtocolHeadings } from '../../src/i18n/style-learning-protocol-contract.mjs'

test('the actual six-language protocol and builtin template use the same six titles', () => {
  /** @type {import('./translation-table.mjs').TranslationTable} */
  const table = JSON.parse(fs.readFileSync(new URL('../../i18n/translations.json', import.meta.url), 'utf8'))
  assert.doesNotThrow(() => checkStyleLearningProtocolRows(table))
  const row = table.rows.find(r => r[1] === '/SF-TOOLS-style.learn')
  assert.ok(row)
  const index = table.rows.indexOf(row), changed = [...table.rows], native = structuredClone(row)
  const template = native[3]
  assert.ok(template && typeof template === 'object' && 'systemPrompt' in template && typeof template.systemPrompt === 'string')
  template.systemPrompt = template.systemPrompt.replace(/^##\s+.+$/m, '## Other heading')
  changed[index] = native
  assert.throws(() => checkStyleLearningProtocolRows({ ...table, rows: changed }), /HEADINGS_MISMATCH/)
})

test('missing, duplicate or reordered protocol titles cannot become a valid output contract', () => {
  const titles = ['One', 'Two', 'Three', 'Four', 'Five', 'Six'], protocol = titles.map(t => `“## ${t}”`).join(', ')
  const system = titles.map(t => `## ${t}\n- detail`).join('\n')
  assert.deepEqual(parseStyleLearningProtocolHeadings(protocol), titles)
  assert.doesNotThrow(() => assertStyleLearningProtocolAgreement(protocol, system))
  for (const value of [protocol.replace('“## Six”', ''), protocol.replace('Six', 'One')]) {
    assert.throws(() => parseStyleLearningProtocolHeadings(value), /PROTOCOL_INVALID/)
  }
  assert.throws(() => assertStyleLearningProtocolAgreement(protocol, system.replace('## One', '## Two').replace('## Six', '## One')), /HEADINGS_MISMATCH/)
})
