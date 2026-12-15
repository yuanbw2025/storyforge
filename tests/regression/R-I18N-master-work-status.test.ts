import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import gold from '../fixtures/i18n/master-work-status-legacy-v1.json'
import { db } from '../../src/lib/db/schema'
import { readAgentWorkStatus } from '../../src/lib/agent/read-sources'
import { executeAgentTool } from '../../src/lib/agent/tool-registry'
import { prepareRegisteredContextLocale, registeredContextTranslator } from '../../src/i18n/registered-context'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { setLang } from '../../src/i18n'

prepareLanguageSwitches(['de', 'fr'])

beforeEach(() => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('WORK_STATUS_NETWORK_FORBIDDEN') }))
})
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); db.close(); setLang('zh-CN'); window.history.replaceState(null, '', '/'); vi.unstubAllGlobals(); vi.unstubAllEnvs() })

it.each(SUPPORTED_LOCALES)('%s preserves four actual legacy projections while translating the registered read, next-step suggestion and chapter directory', async locale => {
  await prepareRegisteredContextLocale(locale)
  const t = registeredContextTranslator(locale)
  for (const row of gold.cases) {
    await db.delete(); await db.open()
    for (const [name, records] of Object.entries(row.tables)) if (records) await db.table(name).bulkAdd(structuredClone(records))
    const names = Object.keys(row.tables), snapshot = () => Promise.all(names.map(async name => [name, await db.table(name).toArray()]))
    const before = await snapshot()
    expect(await readAgentWorkStatus(row.input)).toBe(row.content)
    const pending = readAgentWorkStatus({ ...row.input, locale })
    setLang(locale === 'fr' ? 'de' : 'fr')
    const content = await pending
    if (locale === 'zh-CN') expect(content).toBe(row.content)
    else {
      let own = content
      const originals = [row.tables.works[0].title, ...(row.tables.outlineNodes ?? []).map(node => node.title)].sort((a, b) => b.length - a.length)
      for (const value of originals) { expect(content.includes(value) || value.includes('volume')).toBe(true); own = own.split(value).join('') }
      expect(own).not.toMatch(/\p{Script=Han}/u)
      expect(content).toContain(t('workStatusStateDrafting'))
    }
    const tool = await executeAgentTool('read_work_status', { ...row.input, locale })
    expect(tool.ok).toBe(true); expect(tool.content).toBe(content)
    expect(tool.meta.included).toEqual(['workStatus'])
    expect(tool.meta.sourceEvidence?.[0].key).toBe('workStatus')
    const injected = await executeAgentTool('read_work_status', { ...row.input, locale }, { locale: 'de' })
    expect(injected.ok).toBe(false)
    expect(await snapshot()).toEqual(before)
  }
})
