import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { parse } from 'yaml'
import { collectRepositorySource } from './collect-source-text.mjs'
import { findHan } from './inventory.mjs'
import { issueGuideLinks, reconcileIssueForms } from './project-issue-forms.mjs'

/** @param {string} file */
const readFile = file => fs.readFileSync(file, 'utf8')
const kinds = ['bug', 'documentation', 'feature']
const locales = ['en', 'fr', 'de', 'it', 'es']
test('the form translations cover each live YAML span, including both mandatory acknowledgements', () => {
  const files = kinds.map(kind => {
    const path = '.github/ISSUE_TEMPLATE/' + kind + '.yml'
    const text = readFile(path), form = parse(text)
    const first = form.body[0], last = form.body.at(-1)
    assert.equal(first.type, 'markdown')
    assert.equal(first.attributes.value, issueGuideLinks(kind))
    assert.equal(last.type, 'checkboxes')
    assert.deepEqual(last.attributes.options.map((/** @type {{required:boolean}} */ o) => o.required), [true, true])
    for (const locale of locales) {
      const guide = readFile('.github/locales/' + locale + '/issues.md')
      assert.equal(guide.split('<a id="' + kind + '"></a>').length, 2)
      assert.equal(guide.split('?template=' + kind + '.yml)').length, 2)
      assert.equal(guide.match(/^- \[ \] .*\x60\*\x60$/gm)?.length, 6)
    }
    return {path, status:'text-scanned', area:'tooling', sha256:createHash('sha256').update(text).digest('hex'), han:findHan(text)}
  })
  const { indexed } = collectRepositorySource({
    table:JSON.parse(readFile('i18n/translations.json')), files, readFile, includeEnglish:true,
  })
  assert.equal(reconcileIssueForms(process.cwd(), indexed).canonicalBindings, 144)
  assert.equal(reconcileIssueForms(process.cwd(), indexed).canonicalBindings, 144)
  assert.equal(indexed.flatMap(file => file.occurrences).filter(item => item.binding?.startsWith('requires-')).length, 0)
  indexed[0].occurrences[0].textHash = '0'.repeat(64)
  assert.throws(() => reconcileIssueForms(process.cwd(), indexed), /I18N_ISSUE_GUIDE_MISMATCH/)
})
