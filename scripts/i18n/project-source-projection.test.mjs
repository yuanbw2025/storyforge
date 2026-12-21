import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { appProjectSourceKeys, playerProjectSourceFiles, projectSourceResources } from './project-source-projection.mjs'
import { createProjectCopyService, projectCopyBucket, projectCopyBuckets } from '../../src/i18n/project-copy-core.mjs'

const locales = ['zh-CN', 'en', 'fr', 'de', 'it', 'es']
const source = '项目规则：{p0}；索引={{"index":{p1}}}'
/** @type {import('../../src/i18n/project-copy-core.mjs').ProjectCopyKey} */
const key = `/source_${createHash('sha256').update(source).digest('hex').slice(0, 24)}`
const secondSource = '固定按钮'
/** @type {import('../../src/i18n/project-copy-core.mjs').ProjectCopyKey} */
const secondKey = `/source_${createHash('sha256').update(secondSource).digest('hex').slice(0, 24)}`
/** @type {import('./translation-table.mjs').TranslationTable} */
const table = { version: 1, columns: ['catalog', 'key', ...locales], rows: [
  ['domain:project-source', key, source, 'Project rule: {p0}; index={{"index":{p1}}}', 'Règle : {p0} ; index={{"index":{p1}}}', 'Regel: {p0}; Index={{"index":{p1}}}', 'Regola: {p0}; indice={{"index":{p1}}}', 'Regla: {p0}; índice={{"index":{p1}}}'],
  ['domain:project-source', secondKey, secondSource, 'Fixed button', 'Bouton fixe', 'Feste Schaltfläche', 'Pulsante fisso', 'Botón fijo'],
] }
const projection = () => projectSourceResources(table, [key, secondKey])

test('new imported pure consumers are projected before discovery refresh, while unrelated text methods are ignored', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'storyforge-current-copy-'))
  try {
    fs.mkdirSync(path.join(root, 'src'), {recursive:true})
    fs.mkdirSync(path.join(root, 'docs/roadmap/internationalization-source-index'), {recursive:true})
    fs.writeFileSync(path.join(root, 'docs/roadmap/internationalization-source-index/application.json'), JSON.stringify({files:[]}))
    fs.writeFileSync(path.join(root, 'src/new.ts'), `import {readPreparedProjectCopy} from './i18n/project-copy-value'; const copy=readPreparedProjectCopy(locale); copy.text('${key}');`)
    fs.writeFileSync(path.join(root, 'src/other.ts'), `import {readPreparedProjectCopy} from './other-reader'; const copy=readPreparedProjectCopy(locale); copy.text('${secondKey}');`)
    assert.deepEqual(appProjectSourceKeys(root), [key])
    assert.deepEqual(appProjectSourceKeys(root, new Set(['src/other.ts'])), [])
    fs.mkdirSync(path.join(root, 'ui-preview/src'), {recursive:true})
    fs.writeFileSync(path.join(root, 'ui-preview/src/view.tsx'), `import {useProjectCopy} from '../../src/i18n/project-copy-react'; const copy=useProjectCopy(); copy.text('${secondKey}');`)
    assert.deepEqual(appProjectSourceKeys(root), [key, secondKey].sort())
    assert.deepEqual(appProjectSourceKeys(root, new Set(['src/new.ts','ui-preview/src/view.tsx'])), [key])
  } finally { fs.rmSync(root, {recursive:true,force:true}) }
})

test('rejects Chinese text inside translated examples and visible source keys in shipped copy', () => {
  const edited = structuredClone(table)
  edited.rows[1][4] = 'Exemple http://主机:1234/v1'
  assert.throws(() => projectSourceResources(edited, [secondKey]), /I18N_PROJECT_UNTRANSLATED_TEXT fr/)
  edited.rows[1][4] = 'Étiquette ' + key
  assert.throws(() => projectSourceResources(edited, [secondKey]), /I18N_PROJECT_EXPOSED_KEY fr/)
  // Other material in the source table is outside this projection.
  assert.doesNotThrow(() => projectSourceResources(edited, [key]))
})

test('projects six columns once and renders a shared instruction without changing author text or JSON numbers', async () => {
  const { manifest, resources } = projection(), calls = []
  const service = createProjectCopyService(manifest, async (locale, bucket) => { calls.push([locale, bucket]); return resources[locale][bucket] })
  assert.throws(() => service.translator('en'), /I18N_LOCALE_NOT_PREPARED/)
  await Promise.all([service.prepare('en'), service.prepare('en')])
  const authorText = '作者原文 / texte français / 日本語 {p1}', english = service.translator('en')
  assert.equal(english.text(key, { p0: authorText, p1: 10000 }), `Project rule: ${authorText}; index={"index":10000}`)
  assert.equal(english.parts(key, { p0: authorText, p1: 10000 }).filter(p => p.kind === 'parameter')[0].text, authorText)
  const englishCalls = calls.length
  assert.equal(englishCalls, Object.values(manifest.buckets).filter(e => e.count).length)
  for (const locale of locales.filter(l => l !== 'en')) {
    await service.prepare(locale)
    const rendered = service.translator(locale).text(key, { p0: authorText, p1: 10000 })
    assert.ok(rendered.includes(authorText))
    assert.ok(rendered.endsWith('{"index":10000}'))
  }
  assert.equal(calls.length, englishCalls * locales.length)
  assert.equal(english.text(secondKey), 'Fixed button')
  assert.throws(() => english.text('/source_000000000000000000000000'), /I18N_MISSING_MESSAGE/)
})

test('does not publish a partial locale or fall back after a corrupt or failed resource load', async () => {
  const { manifest, resources } = projection()
  let corrupt = true, calls = 0
  const service = createProjectCopyService(manifest, async (locale, bucket) => {
    calls++
    if (corrupt && Object.hasOwn(resources[locale][bucket], key)) return { ...resources[locale][bucket], [key]: 'Changed resource' }
    return resources[locale][bucket]
  })
  await assert.rejects(service.prepare('en'), /I18N_PROJECT_RESOURCE_CHANGED/)
  assert.throws(() => service.translator('en'), /I18N_LOCALE_NOT_PREPARED/)
  const failedCalls = calls
  await Promise.resolve()
  assert.equal(calls, failedCalls)
  corrupt = false
  await service.prepare('en')
  assert.equal(service.translator('en').text(secondKey), 'Fixed button')
  const failed = createProjectCopyService(manifest, async () => { throw Error('fixture unavailable') })
  await assert.rejects(failed.prepare('fr'), /fixture unavailable/)
  assert.throws(() => failed.translator('fr'), /I18N_LOCALE_NOT_PREPARED/)
})

test('rejects missing translations, changed source identities and changed parameter names before projection', () => {
  const missing = structuredClone(table); missing.rows[0][4] = null
  assert.throws(() => projectSourceResources(missing, [key]), /I18N_PROJECT_TRANSLATION_MISSING/)
  const changed = structuredClone(table); changed.rows[0][2] = source + '新增规则'
  assert.throws(() => projectSourceResources(changed, [key]), /Source key does not match/)
  const slots = structuredClone(table)
  const french = slots.rows[0][4]
  assert.ok(typeof french === 'string')
  slots.rows[0][4] = french.replace('{p0}', '{p2}')
  assert.throws(() => projectSourceResources(slots, [key]), /I18N_PROJECT_PARAMETERS_CHANGED/)
  assert.throws(() => projectSourceResources(table, [key, key]), /I18N_PROJECT_PROJECTION_INVALID/)
  assert.throws(() => projectSourceResources(table, ['/source_000000000000000000000000']), /I18N_PROJECT_SOURCE_MISSING/)
})

test('player dependency projection excludes editor-only text and never executes imported source', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'storyforge-project-copy-scope-'))
  /** @param {string} file @param {string} value */
  const write = (file, value) => { const target = path.join(root, file); fs.mkdirSync(path.dirname(target), { recursive: true }); fs.writeFileSync(target, value) }
  try {
    write('src/adventure-web-entry.ts', 'import "./player"; import "#project-copy-host"; throw Error("DO_NOT_EXECUTE");')
    write('src/player.ts', 'import type { Editor } from "./editor"; void import("./shared");')
    write('src/shared.ts', 'import "./player";')
    write('src/editor.ts', 'throw Error("EDITOR_ONLY");')
    write('src/i18n/project-copy-host.ts', 'import "../editor";')
    write('src/i18n/project-copy-player-host.ts', 'export {};')
    write('docs/roadmap/internationalization-source-index/application.json', JSON.stringify({ files: [
      { path: 'src/player.ts', occurrences: [{ references: [['domain:project-source', key]] }] },
      { path: 'src/editor.ts', occurrences: [{ references: [['domain:project-source', secondKey]] }] },
    ] }))
    const files = playerProjectSourceFiles(root)
    assert.ok(files.has('src/shared.ts'))
    assert.ok(files.has('src/i18n/project-copy-player-host.ts'))
    assert.equal(files.has('src/i18n/project-copy-host.ts'), false)
    assert.equal(files.has('src/editor.ts'), false)
    assert.deepEqual(appProjectSourceKeys(root, files), [key])
    assert.deepEqual(appProjectSourceKeys(root), [key, secondKey].sort())
  } finally { fs.rmSync(root, { recursive: true }) }
})

test('every digest prefix has one of 32 destinations and rejects the previous layout', () => {
  const destinations = Array.from({ length: 256 }, (_, prefix) =>
    projectCopyBucket('/source_' + prefix.toString(16).padStart(2, '0') + '0'.repeat(22)))
  assert.equal(projectCopyBuckets.length, 32)
  assert.deepEqual([...new Set(destinations)], projectCopyBuckets)
  for (const bucket of projectCopyBuckets) assert.equal(destinations.filter(value => value === bucket).length, 8)
  assert.equal(projectCopyBucket('/source_070000000000000000000000'), '0')
  assert.equal(projectCopyBucket('/source_080000000000000000000000'), '0h')
  const { manifest } = projection()
  assert.throws(() => createProjectCopyService({ ...manifest, schema: 'storyforge.i18n.project-copy.v1' },
    async () => ({})), /I18N_PROJECT_MANIFEST_INVALID/)
})

test('historical messages verify one bucket and leave UI readiness untouched', async () => {
  const { manifest, resources } = projection()
  /** @type {Array<[string, string]>} */
  const calls = []
  const service = createProjectCopyService(manifest, async (locale, bucket) => {
    calls.push([locale, bucket])
    return resources[locale][bucket]
  })
  const params = { p0: 'A {p1} / 原文', p1: 15000 }
  const parts = await service.historicalParts('en', key, params)
  assert.deepEqual(calls, [['en', projectCopyBucket(key)]])
  assert.equal(service.isPrepared('en'), false)
  assert.throws(() => service.translator('en'), /I18N_LOCALE_NOT_PREPARED/)
  await service.prepare('en')
  const preparedCalls = calls.length
  assert.deepEqual(parts, service.translator('en').parts(key, params))
  assert.deepEqual(await service.historicalParts('en', key, params), parts)
  assert.equal(calls.length, preparedCalls)
  const changed = createProjectCopyService(manifest, async (locale, bucket) => ({
    ...resources[locale][bucket], [key]: 'substituted',
  }))
  await assert.rejects(changed.historicalParts('de', key, params), /I18N_PROJECT_RESOURCE_CHANGED/)
  assert.equal(changed.isPrepared('de'), false)
})
