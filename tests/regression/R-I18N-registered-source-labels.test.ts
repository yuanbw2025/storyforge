import { afterEach, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { formatMessage } from '../../src/i18n/message-contract.mjs'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { changeLanguage, setLang } from '../../src/i18n'
import { prepareRegisteredContextLocale, registeredContextSourceLabel } from '../../src/i18n/registered-context'
import { prepareOutlineRulesGenerationLocale } from '../../src/i18n/outline-rules-generation'
import { projectCopyTranslator } from '../../src/i18n/project-copy'
import { CONTEXT_SOURCES, CONTEXT_SOURCE_BY_KEY } from '../../src/lib/registry/context-sources'
import { assembleContext } from '../../src/lib/registry/assemble-context'
import { saveContextMemo, loadContextMemo, clearContextMemo } from '../../src/lib/export/context-snapshot'
import { db } from '../../src/lib/db/schema'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import proof from '../../docs/roadmap/internationalization-source-label-manifest.json'

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); setLang('zh-CN'); window.history.replaceState(null, '', '/'); db.close() })

it('reads all 181 registered labels in six locales while keeping registry metadata and unknown author labels intact', async () => {
  const before = CONTEXT_SOURCES.map(s => ({key:s.key,label:s.label,read:s.read}))
  const table = JSON.parse(readFileSync('i18n/translations.json','utf8')) as { rows: unknown[][] }
  const rows = new Map(table.rows.map(row => [String(row[0])+'\0'+String(row[1]),row]))
  expect(proof.entries).toHaveLength(CONTEXT_SOURCES.length)
  for (const locale of SUPPORTED_LOCALES) {
    await Promise.all([prepareRegisteredContextLocale(locale), prepareOutlineRulesGenerationLocale(locale)])
    for (const source of CONTEXT_SOURCES) {
      const label = registeredContextSourceLabel(source.key, locale, 'UNUSED_FALLBACK')
      expect(label).not.toBe('UNUSED_FALLBACK'); expect(label.trim()).not.toBe('')
      if (locale !== 'zh-CN') expect(label).not.toMatch(/\p{Script=Han}/u)
      const entry = proof.entries.find(e => e.sourceKey === source.key)!
      if ('key' in entry) expect(label).toBe(projectCopyTranslator(locale).text(entry.key as `/source_${string}`))
      const row = rows.get(entry.reference.join('\0'))!
      expect(row).toBeDefined()
      expect(label).toBe(formatMessage(locale,entry.reference[1],row[SUPPORTED_LOCALES.indexOf(locale)+2],{}))
    }
    expect(registeredContextSourceLabel('extension.custom', locale, '作者内容 Français {x}')).toBe('作者内容 Français {x}')
  }
  expect(CONTEXT_SOURCES.map(s => ({key:s.key,label:s.label,read:s.read}))).toEqual(before)
}, 20000)

it('assembles an English label and verbatim author body without writes or network when settings change mid-read', async () => {
  window.history.replaceState(null, '', '/')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') }))
  await changeLanguage('en')
  await db.delete(); await db.open()
  const { scope } = await seedCurrentWorkspace('Author 名称 {x}')
  const source = CONTEXT_SOURCE_BY_KEY.get('contextMemo')!, body = '作者原文 {p0}\nFrançais español 😀'
  vi.spyOn(source, 'read').mockImplementation(async input => {
    expect(input.locale).toBe('en'); await changeLanguage('de'); return body
  })
  const before = JSON.stringify(await db.works.toArray())
  const result = await assembleContext({locale:'en',projectId:scope.projectId,scope,sourceKeys:['contextMemo']})
  expect(result.included).toEqual(['contextMemo'])
  expect(result.segments[0].label).toBe(registeredContextSourceLabel('contextMemo','en',''))
  expect(result.segments[0].content).toBe(body)
  expect(JSON.stringify(await db.works.toArray())).toBe(before)
  expect(fetch).not.toHaveBeenCalled()
})

it('assembles the selected request language around the original memo even after a settings change', async () => {
  await db.delete()
  await db.open()
  const { scope } = await seedCurrentWorkspace('Author')
  const { projectId } = scope
  const body = '原文 {p0}\nLe texte de l’auteur'
  const input = { locale: 'en' as const, projectId, scope, sourceKeys: ['contextMemo'] }
  await changeLanguage('en')
  await changeLanguage('de')
  try {
    saveContextMemo(projectId, body)
    const result = await assembleContext(input)
    expect(result.text).toBe(`【Context Snapshot — Previous Story State】\n${body}\n【End of Snapshot】`)
    expect(loadContextMemo(projectId)).toBe(body)
  } finally {
    clearContextMemo(projectId)
  }
  expect((await assembleContext(input)).text).toBe('')
})

it('rejects a changed known registry label instead of silently showing its Chinese fallback', async () => {
  await prepareRegisteredContextLocale('en')
  const source = CONTEXT_SOURCE_BY_KEY.get('contextMemo')!, label = source.label
  try {
    source.label = 'Changed source metadata'
    expect(() => registeredContextSourceLabel(source.key,'en','UNUSED_FALLBACK')).toThrow(/I18N_REGISTERED_SOURCE_LABEL_CHANGED/)
  } finally { source.label = label }
})
