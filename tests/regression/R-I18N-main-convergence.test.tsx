import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { stampNewRecord } from '../../src/lib/workspace/scope'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { prepareCanonContextLocale, canonContextTranslator } from '../../src/i18n/canon-context'
import { UNCACHED_CANON_RESOURCE_PROVIDER_V1 as provider, canonRowResourceKeysV1, canonScopeFingerprintV1 } from '../../src/lib/context-gateway/canon-provider'
import { canonicalResourceDescriptorV1, verifiedResourceReadPresentationV1 } from '../../src/lib/context-gateway/resource-presentation'
import { canonContextError, localizeCanonContextError } from '../../src/i18n/canon-context-error'
import { LocalSaveStatus } from '../../src/components/shared/InlineEdit'
import { displayLocalSave } from '../../src/i18n/local-save'
import { WorldGroupSafetyError, translateWorldGroupSafety } from '../../src/i18n/world-group-safety'
import Issue from '../../src/components/world-group/WorldGroupIssueMessage'
import { worldGroupFailure } from '../../src/i18n/world-group'
import legacy from '../fixtures/i18n/canon-error-legacy-v1.json'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let root: ReturnType<typeof createRoot> | undefined, node: HTMLDivElement | undefined
const language = async (locale: LangCode) => { await act(async () => { await changeLanguage(locale) }) }
const next = (locale: LangCode) => SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length]
beforeEach(async () => { vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN'); vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') })); await db.delete(); await db.open() })
afterEach(async () => { if (root) await act(async () => root!.unmount()); node?.remove(); root = undefined; node = undefined; expect(fetch).not.toHaveBeenCalled(); db.close(); setLang('zh-CN'); vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks() })
it.each(SUPPORTED_LOCALES)('%s keeps World-only Canon reads independent of Work and preserves distinct same-name power records', async locale => {
 const f = await seedCurrentWorkspace('Original World', { purpose: 'world-engine' })
 const ids = await db.powerSystems.bulkAdd([1, 2].map(n => stampNewRecord(f.scope, 'powerSystems', { projectId: f.scope.projectId, name: 'Same author title', description: `Original rule ${n}`, levels: '', rules: `Original law ${n}`, createdAt: n, updatedAt: n }, { owner: 'world' })), { allKeys: true })
 const rows = await db.powerSystems.bulkGet(ids), keys = await Promise.all(rows.map(row => canonRowResourceKeysV1('powerSystems', row ? { ...row } : undefined)))
 const scope = { projectId: f.scope.projectId, worldId: f.scope.worldId }, before = await db.powerSystems.toArray()
 const noWorkRead = () => { throw Error('WORLD_CATALOG_MUST_NOT_READ_WORK') }; db.works.hook('reading', noWorkRead)
 try {
  const raw = await provider.listMetadata({ scope, limit: 100 }), native = await provider.listMetadata({ scope, locale, limit: 100 })
  const canonical = raw.items.filter(item => keys.some(key => key.record === item.resourceKey)), translated = native.items.filter(item => keys.some(key => key.record === item.resourceKey))
  expect(canonical).toHaveLength(2); expect(translated).toHaveLength(2); expect(new Set(translated.map(item => item.presentation?.title ?? item.title)).size).toBe(2)
  for (const item of translated) {
   expect(canonicalResourceDescriptorV1(item)).toEqual(canonical.find(raw => raw.resourceKey === item.resourceKey))
   const read = await provider.read({ scope, locale, resourceKey: item.resourceKey, depth: 'full', maxTokens: 100_000 }), view = await verifiedResourceReadPresentationV1(read, locale)
   expect(view.content).toContain('Same author title'); expect(view.content).toMatch(/[a-f0-9]{64}/)
   if (locale !== 'zh-CN') expect(view.content).not.toMatch(/\p{Script=Han}/u)
  }
  expect(await canonScopeFingerprintV1(scope, locale)).toBe(await canonScopeFingerprintV1(scope))
  await expect(provider.listMetadata({ scope: { ...scope, chapterId: 1 }, locale, limit: 100 })).rejects.toMatchObject({ identity: { key: 'errorWorldScopeIdentityBorrowed' } })
  await expect(provider.searchMetadata({ scope, locale, query: 'Original', storyArcKeys: ['story-arc:original'], limit: 100 })).rejects.toMatchObject({ identity: { key: 'errorWorldSourceFilter' } })
  expect(await db.powerSystems.toArray()).toEqual(before)
 } finally { db.works.hook('reading').unsubscribe(noWorkRead) }
})
it.each(SUPPORTED_LOCALES)('%s keeps frozen legacy Canon error identities available alongside the new main scope contract', async locale => {
 await prepareCanonContextLocale(locale); const e = canonContextError('scope-incomplete', 'errorScopeIncomplete')
 expect(e.message).toBe(legacy.cases.find(row => row.name === 'scope-incomplete')!.message)
 const rendered = localizeCanonContextError(e, canonContextTranslator(locale)); expect(rendered).toMatchObject({ code: e.code, identity: { key: 'errorScopeIncomplete' }, message: `[canon-resource:${e.code}] ${canonContextTranslator(locale)('errorScopeIncomplete')}` })
})
it.each(SUPPORTED_LOCALES)('%s follows the current UI for verified-save labels and typed errors without retrying on a language switch', async locale => {
 await language(locale); const retry = vi.fn(), issue = worldGroupFailure(new WorldGroupSafetyError('errorLinkCreateReadUnconfirmed'), 'saveFailed')
 node = document.createElement('div'); document.body.append(node); root = createRoot(node)
 await act(async () => root!.render(<LocalSaveStatus status="failed" error={<Issue issue={issue}/>} retry={retry}/>))
 expect(node.textContent).toContain(translateWorldGroupSafety(locale, 'errorLinkCreateReadUnconfirmed')); expect(node.querySelector('pre')).toBeNull()
 await language(next(locale)); expect(node.textContent).toContain(translateWorldGroupSafety(next(locale), 'errorLinkCreateReadUnconfirmed')); expect(node.textContent).toContain(displayLocalSave(next(locale), 'failed')); expect(retry).not.toHaveBeenCalled()
 await act(async () => node!.querySelector('button')!.click()); expect(retry).toHaveBeenCalledTimes(1)
 const original = 'Original raw diagnostic 原因 {{literal}}'; await act(async () => root!.render(<LocalSaveStatus status="failed" error={original} retry={retry}/>))
 if (next(locale) !== 'zh-CN') { expect(node.querySelector('pre')!.textContent).toBe(original); expect(node.querySelector('span')!.textContent).toBe(displayLocalSave(next(locale), 'failedHelp')); expect(node.querySelector('[data-local-save-status]')!.getAttribute('title')).toBe(displayLocalSave(next(locale), 'help')) }
})

it.each(SUPPORTED_LOCALES)('%s translates all verified-save states while language changes leave callbacks untouched', async locale => {
 const states = ['saved', 'saving', 'dirty', 'failed', 'unconfirmed'] as const, retry = vi.fn(); await language(locale)
 node = document.createElement('div'); document.body.append(node); root = createRoot(node)
 await act(async () => root!.render(<>{states.map(status => <LocalSaveStatus key={status} status={status} error="" retry={retry}/>)}</>))
 for (const status of states) expect(node.querySelector(`[data-local-save-status=${status}]`)!.textContent).toContain(displayLocalSave(locale, status))
 await language(next(locale)); for (const status of states) expect(node.querySelector(`[data-local-save-status=${status}]`)!.textContent).toContain(displayLocalSave(next(locale), status)); expect(retry).not.toHaveBeenCalled()
})
