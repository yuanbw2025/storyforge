import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { projectSourceResources } from './project-source-projection.mjs'
import { createProjectCopyService } from '../../src/i18n/project-copy-core.mjs'

const locales = ['zh-CN', 'en', 'fr', 'de', 'it', 'es']
const source = '项目规则：{p0}；索引={{"index":{p1}}}'
const key = '/source_' + createHash('sha256').update(source).digest('hex').slice(0, 24)
const secondSource = '固定按钮'
const secondKey = '/source_' + createHash('sha256').update(secondSource).digest('hex').slice(0, 24)
const table = { version: 1, columns: ['catalog', 'key', ...locales], rows: [
  ['domain:project-source', key, source, 'Project rule: {p0}; index={{"index":{p1}}}', 'Règle : {p0} ; index={{"index":{p1}}}', 'Regel: {p0}; Index={{"index":{p1}}}', 'Regola: {p0}; indice={{"index":{p1}}}', 'Regla: {p0}; índice={{"index":{p1}}}'],
  ['domain:project-source', secondKey, secondSource, 'Fixed button', 'Bouton fixe', 'Feste Schaltfläche', 'Pulsante fisso', 'Botón fijo'],
] }
const projection = () => projectSourceResources(table, [key, secondKey])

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
  const changed = structuredClone(table); changed.rows[0][2] += '新增规则'
  assert.throws(() => projectSourceResources(changed, [key]), /Source key does not match/)
  const slots = structuredClone(table); slots.rows[0][4] = slots.rows[0][4].replace('{p0}', '{p2}')
  assert.throws(() => projectSourceResources(slots, [key]), /I18N_PROJECT_PARAMETERS_CHANGED/)
  assert.throws(() => projectSourceResources(table, [key, key]), /I18N_PROJECT_PROJECTION_INVALID/)
  assert.throws(() => projectSourceResources(table, ['/source_000000000000000000000000']), /I18N_PROJECT_SOURCE_MISSING/)
})
