import mainScope from '../fixtures/i18n/canon-main-scope-errors-v1.json'
import { beforeEach, afterEach, it, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareCanonContextLocale, canonContextTranslator } from '../../src/i18n/canon-context'
import { canonContextError, localizeCanonContextError, CanonResourceProviderError, type CanonContextErrorKey } from '../../src/i18n/canon-context-error'
import { createMessageDomainLocaleService } from '../../src/i18n/message-domain'
import { CANON_CONTEXT_CATALOGS } from '../../src/i18n/canon-context-catalogs'
import { registeredContextTranslator } from '../../src/i18n/registered-context'
import { LocalizedMessageError } from '../../src/i18n/message-error'
import { translate } from '../../src/i18n/core'
import manifest from '../../src/i18n/catalog-source-hashes.json'
import source from '../../src/i18n/domains/canon-context/zh-CN.json'
import { db } from '../../src/lib/db/schema'
import { UNCACHED_CANON_RESOURCE_PROVIDER_V1 as provider } from '../../src/lib/context-gateway/canon-provider'
import { exportProjectJSON } from '../../src/lib/export/json-export'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import { createContextGatewayToolSessionV1 } from '../../src/lib/context-gateway/tool-session'
import { createContextAccessPolicyFromSkillV1 } from '../../src/lib/context-gateway/skill-policy'
import { getAgentSkillV1 } from '../../src/lib/agent/skill-registry'
import { seedCanonErrorFixture, captureCanonErrorPaths } from '../fixtures/i18n/canon-error-fixture'
import { seedCanonAggregateFixture } from '../fixtures/i18n/canon-aggregate-fixture'
import legacy from '../fixtures/i18n/canon-error-legacy-v1.json'

beforeEach(async () => {
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('NO_NETWORK_OR_MODEL') }))
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(1_900_000_000_000)
  await db.delete(); await db.open()
})
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); db.close(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals() })

it('retains original error bytes except the two independently captured main World-or-Work scope changes', async () => {
  const f = await seedCanonErrorFixture(), before = await hashCanonicalValue(await exportProjectJSON(f.scope.projectId))
  const actual = await captureCanonErrorPaths(f)
  expect(actual.map(({ name, code, message }) => ({ name, code, message }))).toEqual(legacy.cases.map(row => { const change = mainScope.changes.find(change => change.case === row.name); return change ? { ...row, message: change.message } : row }))
  expect(await hashCanonicalValue(await exportProjectJSON(f.scope.projectId))).toBe(before)
})

it.each(SUPPORTED_LOCALES)('%s translates actual refusal paths without altering authority, author values, or exports', async locale => {
  const f = await seedCanonErrorFixture(), before = await hashCanonicalValue(await exportProjectJSON(f.scope.projectId))
  const actual = await captureCanonErrorPaths(f, locale), t = canonContextTranslator(locale)
  expect(actual.map(({ name, code }) => ({ name, code }))).toEqual(legacy.cases.map(({ name, code }) => ({ name, code })))
  for (const error of actual) {
    expect(error.identity).toBeDefined()
    expect(error.message).toBe(`[canon-resource:${error.code}] ${t(error.identity!.key, error.identity!.params)}`)
    if (locale !== 'zh-CN') expect(error.message.replaceAll('作者 {fields} 😀', '').replaceAll('作者 {table} 😀', '').replaceAll('作者 {resource} 😀', '')).not.toMatch(/\p{Script=Han}/u)
  }
  expect(actual.find(e => e.name === 'not-found')!.message).toContain('作者 {resource} 😀')
  expect(actual.find(e => e.name === 'time-unknown')!.message).toContain('作者 {fields} 😀')
  expect((await db.worldviews.get(f.worldviewId))!.worldOrigin).toBe(f.row.worldOrigin)
  expect(await hashCanonicalValue(await exportProjectJSON(f.scope.projectId))).toBe(before)
})

it('requires a finite registered error key at every Canon fail site', () => {
  const file = 'src/lib/context-gateway/canon-provider.ts', text = readFileSync(file, 'utf8')
  const ast = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true), keys: string[] = []
  function walk(node: ts.Node) {
    if (ts.isCallExpression(node) && node.expression.getText(ast) === 'fail') {
      expect(ts.isStringLiteral(node.arguments[0])).toBe(true)
      expect(ts.isStringLiteral(node.arguments[1])).toBe(true)
      keys.push((node.arguments[1] as ts.StringLiteral).text)
    }
    ts.forEachChild(node, walk)
  }
  walk(ast)
  // The prior frozen identity still renders historical errors; current main validates World or Work instead.
  expect(mainScope.legacyIdentityKeysRetained.every(key => legacy.cases.some(row => row.message.endsWith(source[key as keyof typeof source] as string)))).toBe(true)
  expect([...new Set([...keys, ...mainScope.legacyIdentityKeysRetained])].sort()).toEqual(Object.keys(source).filter(k => k.startsWith('error')).sort())
  expect(keys.length).toBe(mainScope.originalMainFailSites)
})

it.each(SUPPORTED_LOCALES)('%s retains immutable error identity for subsequent display-language changes and opaque diagnostics', async locale => {
  await prepareCanonContextLocale(locale)
  const params = { resource: '作者 {resource} 😀' }, original = canonContextError('not-found', 'errorNotFound', params)
  params.resource = 'MUTATED'
  const localized = localizeCanonContextError(original, canonContextTranslator(locale)) as CanonResourceProviderError
  expect(localized).toBeInstanceOf(CanonResourceProviderError); expect(localized.code).toBe(original.code)
  expect(localized.identity?.params?.resource).toBe('作者 {resource} 😀')
  expect(Object.isFrozen(localized.identity)).toBe(true); expect(Object.isFrozen(localized.identity?.params)).toBe(true)
  expect(localizeCanonContextError(localized, canonContextTranslator('zh-CN'))).toMatchObject({ message: original.message })
  if (locale !== 'zh-CN') expect(localized.cause).toBe(original)
  for (const error of [new CanonResourceProviderError('catalog-mutated', 'opaque 中文 diagnostic'), new Error('unowned 中文'), null, 'opaque']) {
    expect(localizeCanonContextError(error, canonContextTranslator(locale))).toBe(error)
  }
})

it.each(SUPPORTED_LOCALES)('%s passes the captured language into actual corrupt scene parsing', async locale => {
  const f = await seedCanonAggregateFixture('full')
  const detail = await db.detailedOutlines.where('projectId').equals(f.scope.projectId).first()
  expect(detail).toBeDefined()
  await db.detailedOutlines.update(detail!.id!, { scenes: 'corrupt-array' as never })
  await prepareCanonContextLocale(locale)
  await expect(provider.listMetadata({ locale, scope: f.resourceScope, limit: 100 })).rejects.toThrow(registeredContextTranslator(locale)('detailScenesArray'))
  expect((await db.detailedOutlines.get(detail!.id!))!.scenes).toBe('corrupt-array')
})

it.each(SUPPORTED_LOCALES)('%s localizes a Canon fingerprint refusal at the real Gateway session boundary', async locale => {
  const f = await seedCanonErrorFixture(), skill = getAgentSkillV1('world-origin.worldview-field')
  expect(skill).toBeDefined()
  await prepareCanonContextLocale(locale)
  await expect(createContextGatewayToolSessionV1({ locale, scope: { ...f.scope, worldId: undefined }, policy: createContextAccessPolicyFromSkillV1(skill) })).rejects.toThrow(canonContextTranslator(locale)('errorScopeOwnerIdentity'))
})

it('freezes the whole request before asynchronous locale preparation and supports prepared snapshot failures', async () => {
  const f = await seedCanonErrorFixture(), input = { locale: 'en' as const, scope: { ...f.scope }, limit: 0 }
  const pending = provider.listMetadata(input)
  input.limit = 100; input.scope.worldId = 900_000
  await expect(pending).rejects.toThrow(canonContextTranslator('en')('errorLimit', { max: 100 }))
  await prepareCanonContextLocale('fr')
  await expect(db.transaction('r', db.tables, async () => provider.read({ locale: 'fr', scope: f.scope, resourceKey: 'missing', depth: 'full', maxTokens: 0 }))).rejects.toThrow(canonContextTranslator('fr')('errorReadBudget'))
})

it.each(SUPPORTED_LOCALES.filter(l => l !== 'zh-CN'))('%s reports domain load failures with independent core resources, retains the cause, and recovers atomically', async locale => {
  const reason = new Error('original diagnostic 中文'), proof = { version: 1, catalogs: { 'domain:canon-context': manifest.catalogs['domain:canon-context'] } }
  let reject = true
  const load = vi.fn(async () => { if (reject) throw reason; return CANON_CONTEXT_CATALOGS })
  const service = createMessageDomainLocaleService('domain:canon-context', source, proof, load)
  expect(() => service.translator(locale)).toThrow(translate(locale, 'common.unavailable'))
  const error = await service.prepare(locale).catch(cause => cause)
  expect(error).toBeInstanceOf(LocalizedMessageError); expect(error.cause).toBe(reason)
  expect(error.key).toBe('common.unavailable'); expect(error.message).toBe(translate(locale, 'common.unavailable'))
  expect(service.translator('zh-CN')('errorQuery')).toBe(source.errorQuery)
  expect(() => service.translator(locale)).toThrow(translate(locale, 'common.unavailable'))
  reject = false; await service.prepare(locale)
  for (const key of Object.keys(source).filter(k => k.startsWith('error')) as CanonContextErrorKey[]) {
    const params = Object.fromEntries([...source[key].matchAll(/\{(\w+)\}/g)].map(match => [match[1], 'VALUE {opaque} 😀']))
    expect(service.translator(locale)(key, params)).not.toMatch(/\p{Script=Han}/u)
  }
  expect(load).toHaveBeenCalledTimes(2)
})
