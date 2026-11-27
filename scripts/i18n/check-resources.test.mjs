import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { checkResources, parseResourceJSON } from './check-resources.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

test('duplicate/escaped resource keys cannot silently replace a message', () => {
  assert.throws(() => parseResourceJSON('{"save":"a","save":"b"}', 'test'), /Duplicate/)
  assert.throws(() => parseResourceJSON(String.raw`{"a":"x","\u0061":"y"}`, 'test'), /Duplicate/)
  assert.deepEqual(parseResourceJSON('{"a":{"save":"a"},"b":{"save":"b"},"x":["{",":"]}', 'test'), {
    a: { save: 'a' }, b: { save: 'b' }, x: ['{', ':'],
  })
})

test('six current core dictionaries pass the runtime-shared contract', () => {
  assert.equal(checkResources(root).locales, 6)
})

test('missing translation, hidden Chinese, mismatched slots and premature release fail', () => {
  const fixtureRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'storyforge-i18n-resources-'))
  const files = ['catalog.json', 'emergency.json', 'prompts/catalog.json', ...['en','fr','de','it','es'].map(code => `prompts/${code}.json`), ...['zh-CN','en','fr','de','it','es'].flatMap(code => [`locales/${code}.json`, `preview/${code}.json`])]
  try {
    fs.cpSync(path.join(root, 'src/i18n/domains'), path.join(fixtureRoot, 'src/i18n/domains'), { recursive: true })
    for (const file of files) {
      const target = path.join(fixtureRoot, 'src/i18n', file)
      fs.mkdirSync(path.dirname(target), { recursive: true })
      fs.copyFileSync(path.join(root, 'src/i18n', file), target)
    }
    const matrix = 'docs/roadmap/internationalization-work-matrix.json'
    fs.mkdirSync(path.dirname(path.join(fixtureRoot, matrix)), { recursive: true })
    fs.copyFileSync(path.join(root, matrix), path.join(fixtureRoot, matrix))
    const identities = 'src/lib/ai/builtin-prompt-identities.json'
    fs.mkdirSync(path.dirname(path.join(fixtureRoot, identities)), { recursive: true })
    fs.copyFileSync(path.join(root, identities), path.join(fixtureRoot, identities))
    const target = path.join(fixtureRoot, 'src/i18n/locales/fr.json')
    const original = fs.readFileSync(target, 'utf8')
    const cases = {
      missing: /I18N_MISSING_MESSAGE/,
      chinese: /Untranslated core text/,
      slot: /I18N_MESSAGE_SHAPE/,
      plural: /I18N_INVALID_MESSAGE/,
    }
    for (const [kind, expected] of Object.entries(cases)) {
      const data = JSON.parse(original)
      if (kind === 'missing') delete data.common.cancel
      if (kind === 'chinese') data.common.cancel = '\u53d6\u6d88'
      if (kind === 'slot') data.nav.pageNavigation = '{wrong}'
      if (kind === 'plural') data.common.itemCount = { $plural: { one: '{count} item' } }
      fs.writeFileSync(target, JSON.stringify(data))
      assert.throws(() => checkResources(fixtureRoot), expected, kind)
    }
    fs.writeFileSync(target, original)
    const domain = path.join(fixtureRoot, 'src/i18n/domains/prompt-library/fr.json')
    const domainOriginal = fs.readFileSync(domain, 'utf8')
    for (const kind of ['missing', 'chinese', 'slot', 'empty']) {
      const data = JSON.parse(domainOriginal)
      if (kind === 'missing') delete data.templates
      if (kind === 'chinese') data.templates = '\u6a21\u677f'
      if (kind === 'slot') data.deleteTitle = '{wrong}'
      if (kind === 'empty') data.examplesSystem = ''
      fs.writeFileSync(domain, JSON.stringify(data))
      assert.throws(() => checkResources(fixtureRoot), /I18N_|Untranslated core text/, kind)
    }
    fs.writeFileSync(domain, domainOriginal)
    fs.renameSync(domain, domain.replace('fr.json', 'xx.json'))
    assert.throws(() => checkResources(fixtureRoot), /Domain locale files differ/)
    fs.renameSync(domain.replace('fr.json', 'xx.json'), domain)
    const previewFile = path.join(fixtureRoot, 'src/i18n/preview/fr.json')
    const previewOriginal = fs.readFileSync(previewFile, 'utf8')
    for (const kind of ['missing', 'number', 'flag', 'protocol', 'chinese']) {
      const preview = JSON.parse(previewOriginal)
      if (kind === 'missing') delete preview.text
      if (kind === 'number') preview.targetWordCount = 1
      if (kind === 'flag') preview.isSummary = 'true'
      if (kind === 'protocol') preview.locationTypes = 'montagne'
      if (kind === 'chinese') preview.text = '\u4e2d\u6587'
      fs.writeFileSync(previewFile, JSON.stringify(preview))
      assert.throws(() => checkResources(fixtureRoot), /Preview|Untranslated core text/, kind)
    }
    fs.writeFileSync(previewFile, previewOriginal)
    const catalogFile = path.join(fixtureRoot, 'src/i18n/catalog.json')
    const catalog = JSON.parse(fs.readFileSync(catalogFile, 'utf8'))
    catalog.fr.ready = true
    fs.writeFileSync(catalogFile, JSON.stringify(catalog))
    assert.throws(() => checkResources(fixtureRoot), /before product\/surface acceptance/)
  } finally {
    fs.rmSync(fixtureRoot, { recursive: true, force: true })
  }
})
