import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { checkResources, parseResourceJSON } from './check-resources.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

test('the actual six-language CI checker bootstraps on a fresh checkout with no installed dependencies', () => {
  const fixtureRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'storyforge-i18n-clean-checkout-'))
  try {
    fs.cpSync(path.join(root, 'src/i18n'), path.join(fixtureRoot, 'src/i18n'), { recursive: true,
      filter: source => fs.lstatSync(source).isDirectory() || /\.(?:json|mjs)$/.test(source) })
    for (const file of ['package.json', 'scripts/i18n/check-resources.mjs', 'src/lib/ai/builtin-prompt-identities.json',
      'src/lib/ai/builtin-workflow-identities.json', 'docs/roadmap/internationalization-work-matrix.json',
      'public/demo-assets/last-letter/locales.json', 'public/demo-assets/last-letter/index.html']) {
      const target = path.join(fixtureRoot, file)
      fs.mkdirSync(path.dirname(target), { recursive: true }); fs.copyFileSync(path.join(root, file), target)
    }
    assert.equal(fs.existsSync(path.join(fixtureRoot, 'node_modules')), false)
    const output = execFileSync(process.execPath, ['scripts/i18n/check-resources.mjs', '--resources-only'], { cwd: fixtureRoot,
      env: { ...process.env, NODE_OPTIONS: '', NODE_PATH: '' }, encoding: 'utf8', timeout: 15_000 })
    assert.match(output, /i18n resources passed: 6 locales/)
    assert.match(output, /Product acceptance was not checked/)
  } finally { fs.rmSync(fixtureRoot, { recursive: true, force: true }) }
})

test('duplicate/escaped resource keys cannot silently replace a message', () => {
  assert.throws(() => parseResourceJSON('{"save":"a","save":"b"}', 'test'), /Duplicate/)
  assert.throws(() => parseResourceJSON(String.raw`{"a":"x","\u0061":"y"}`, 'test'), /Duplicate/)
  assert.deepEqual(parseResourceJSON('{"a":{"save":"a"},"b":{"save":"b"},"x":["{",":"]}', 'test'), {
    a: { save: 'a' }, b: { save: 'b' }, x: ['{', ':'],
  })
})

test('six current core dictionaries pass the runtime-shared contract', () => {
  assert.equal(checkResources(root, { resourcesOnly: true }).locales, 6)
})

test('missing translation, hidden Chinese, mismatched slots and premature release fail', () => {
  const fixtureRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'storyforge-i18n-resources-'))
  const files = ['catalog.json', 'catalog-source-hashes.json', 'emergency.json', 'prompts/catalog.json', 'workflows/catalog.json', ...['en','fr','de','it','es'].flatMap(code => [`prompts/${code}.json`, `workflows/${code}.json`]), ...['zh-CN','en','fr','de','it','es'].flatMap(code => [`locales/${code}.json`, `preview/${code}.json`])]
  try {
    fs.cpSync(path.join(root, 'public/demo-assets/last-letter'), path.join(fixtureRoot, 'public/demo-assets/last-letter'), { recursive: true, filter: source => fs.lstatSync(source).isDirectory() || /\/(?:locales\.json|index\.html)$/.test(source) })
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
    const workflowIdentities = 'src/lib/ai/builtin-workflow-identities.json'
    fs.copyFileSync(path.join(root, workflowIdentities), path.join(fixtureRoot, workflowIdentities))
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
    const movieFile = path.join(fixtureRoot, 'public/demo-assets/last-letter/locales.json')
    const movieOriginal = fs.readFileSync(movieFile, 'utf8')
    for (const kind of ['missing', 'chinese', 'slot', 'storage']) {
      const data = JSON.parse(movieOriginal)
      if (kind === 'missing') delete data.locales.fr.caption0
      if (kind === 'chinese') data.locales.fr.caption0 = '\u4e2d\u6587'
      if (kind === 'slot') data.locales.fr.hint = '{wrong}'
      if (kind === 'storage') data.languageStorageKey = 'movie_lang'
      fs.writeFileSync(movieFile, JSON.stringify(data))
      assert.throws(() => checkResources(fixtureRoot), /I18N_|Untranslated|movie locale contract/, kind)
    }
    fs.writeFileSync(movieFile, movieOriginal)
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
    const sourceFile = path.join(fixtureRoot, 'src/i18n/domains/prompt-library/zh-CN.json')
    const sourceOriginal = fs.readFileSync(sourceFile, 'utf8')
    const changedSource = JSON.parse(sourceOriginal)
    changedSource.templates += '源文含义发生变化'
    fs.writeFileSync(sourceFile, JSON.stringify(changedSource))
    assert.throws(() => checkResources(fixtureRoot), /I18N_CATALOG_SOURCE_STALE/)
    fs.writeFileSync(sourceFile, sourceOriginal)
    fs.renameSync(domain, domain.replace('fr.json', 'xx.json'))
    assert.throws(() => checkResources(fixtureRoot), /Domain locale files differ/)
    fs.renameSync(domain.replace('fr.json', 'xx.json'), domain)
    const workflowFile = path.join(fixtureRoot, 'src/i18n/workflows/fr.json')
    const workflowOriginal = fs.readFileSync(workflowFile, 'utf8')
    for (const kind of ['missing', 'chinese', 'hint', 'control', 'hash', 'empty', 'reorder', 'source-id']) {
      const data = JSON.parse(workflowOriginal)
      const entry = data.entries['WF-QUICKSTART']
      if (kind === 'missing') delete data.entries['WF-CHAPTER']
      if (kind === 'chinese') entry.name = '\u5de5\u4f5c\u6d41'
      if (kind === 'hint') delete entry.steps[0].userHint
      if (kind === 'control') entry.steps[0].promptModuleKey = 'chapter.content'
      if (kind === 'hash') entry.sourceHash = '0'.repeat(64)
      if (kind === 'empty') entry.steps[0].userHint = ''
      if (kind === 'reorder') [entry.steps[0], entry.steps[1]] = [entry.steps[1], entry.steps[0]]
      if (kind === 'source-id') entry.steps[0].sourceStepId = 'translated-identity'
      fs.writeFileSync(workflowFile, JSON.stringify(data))
      assert.throws(() => checkResources(fixtureRoot), /I18N_WORKFLOW/, kind)
    }
    fs.writeFileSync(workflowFile, workflowOriginal)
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
    const matrixFile = path.join(fixtureRoot, matrix)
    const acceptance = JSON.parse(fs.readFileSync(matrixFile, 'utf8'))
    for (const row of [...acceptance.products, ...acceptance.surfaces]) {
      for (const locale of acceptance.locales) row.localeStatus[locale] = 'verified'
    }
    fs.writeFileSync(matrixFile, JSON.stringify(acceptance))
    assert.equal(checkResources(fixtureRoot).locales, 6)
    acceptance.products[0].localeStatus.fr = 'pending'
    fs.writeFileSync(matrixFile, JSON.stringify(acceptance))
    assert.throws(() => checkResources(fixtureRoot), /before product\/surface acceptance: fr/)
  } finally {
    fs.rmSync(fixtureRoot, { recursive: true, force: true })
  }
})
