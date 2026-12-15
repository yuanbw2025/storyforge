import { beforeEach, afterEach, it, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { registeredContextTranslator, prepareRegisteredContextLocale } from '../../src/i18n/registered-context'
import { RegisteredContextError, registeredContextErrorText } from '../../src/i18n/registered-context-error'
import { translateRegisteredContextSource } from '../../src/i18n/registered-context-source'
import source from '../../src/i18n/domains/registered-context/zh-CN.json'
import { db } from '../../src/lib/db/schema'
import { exportProjectJSON } from '../../src/lib/export/json-export'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import { assertOutlineRequestTargetsUnwrittenFutureV1, assertDetailedOutlineTargetsUnwrittenFutureV1 } from '../../src/lib/outline/future-boundary'
import { seedPreparationErrorFixture, capturePreparationRefusals } from '../fixtures/i18n/preparation-error-fixture'
import legacy from '../fixtures/i18n/preparation-error-legacy-v1.json'

beforeEach(async () => {
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('NO_NETWORK_OR_MODEL') }))
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(1_900_000_000_000)
  await db.delete(); await db.open()
})
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); db.close(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals() })

it('preserves the previous exact assembly/guard messages and leaves fixture exports unchanged', async () => {
  const f = await seedPreparationErrorFixture(), before = await hashCanonicalValue(await exportProjectJSON(f.scope.projectId))
  const actual = await capturePreparationRefusals(f)
  expect(actual.map(({ name, message }) => ({ name, message }))).toEqual(legacy.cases)
  expect(await hashCanonicalValue(await exportProjectJSON(f.scope.projectId))).toBe(before)
})

it.each(SUPPORTED_LOCALES)('%s rejects actual invalid preparation and protected written regions with native retained identities', async locale => {
  const f = await seedPreparationErrorFixture(), before = await hashCanonicalValue(await exportProjectJSON(f.scope.projectId))
  const actual = await capturePreparationRefusals(f, locale), t = registeredContextTranslator(locale)
  expect(actual.map(({ name }) => name)).toEqual(legacy.cases.map(({ name }) => name))
  for (const failure of actual) {
    expect(failure.key).toBeDefined(); expect(failure.message).toBe(t(failure.key!, failure.params))
    if (locale !== 'zh-CN') expect(failure.message.replaceAll('作者 {title} 😀', '')).not.toMatch(/\p{Script=Han}/u)
  }
  expect(actual.find(e => e.name === 'future-outline-title')!.params).toEqual({ title: '作者 {title} 😀' })
  expect(actual.find(e => e.name === 'future-detail-title')!.params).toEqual({ title: '作者 {title} 😀' })
  expect(actual.find(e => e.name === 'future-detail-fallback')!.params).toEqual({ id: String(f.current.chapterId) })
  expect(await hashCanonicalValue(await exportProjectJSON(f.scope.projectId))).toBe(before)
})

it.each(SUPPORTED_LOCALES)('%s keeps valid unwritten/append permissions while retaining every written-region refusal', async locale => {
  await prepareRegisteredContextLocale(locale)
  const f = await seedPreparationErrorFixture(), t = registeredContextTranslator(locale), scope = f.scope
  await expect(assertOutlineRequestTargetsUnwrittenFutureV1({ scope, worldGroupId: null, request: { kind: 'volumes' } }, t)).resolves.toBeUndefined()
  await expect(assertOutlineRequestTargetsUnwrittenFutureV1({ scope, worldGroupId: null, request: { kind: 'chapters', volumeId: f.volumes[2] } }, t)).resolves.toBeUndefined()
  await expect(assertOutlineRequestTargetsUnwrittenFutureV1({ scope, worldGroupId: null, request: { kind: 'single-chapter', chapterId: f.nextOutlineId } }, t)).resolves.toBeUndefined()
  await expect(assertDetailedOutlineTargetsUnwrittenFutureV1({ scope, worldGroupId: null, outlineNodeId: f.nextOutlineId }, t)).resolves.toBeUndefined()
  await expect(assertOutlineRequestTargetsUnwrittenFutureV1({ scope, worldGroupId: null, request: { kind: 'single-volume', volumeId: f.volumes[2] } }, t)).rejects.toBeInstanceOf(RegisteredContextError)
  await expect(assertDetailedOutlineTargetsUnwrittenFutureV1({ scope, worldGroupId: null, outlineNodeId: f.current.outlineNodeId }, t)).rejects.toBeInstanceOf(RegisteredContextError)
})

it.each(SUPPORTED_LOCALES)('%s re-renders immutable author parameters and distinguishes opaque diagnostics', async locale => {
  await prepareRegisteredContextLocale(locale)
  const params = { title: '作者 {title} 😀' }, error = new RegisteredContextError(translateRegisteredContextSource, 'errorFutureDetailWrittenTitle', params)
  params.title = 'MUTATED'
  expect(Object.isFrozen(error.params)).toBe(true)
  expect(registeredContextErrorText(error, registeredContextTranslator(locale))).toBe(registeredContextTranslator(locale)('errorFutureDetailWrittenTitle', { title: '作者 {title} 😀' }))
  expect(registeredContextErrorText(error, translateRegisteredContextSource)).toBe(error.message)
  expect(registeredContextErrorText(new Error('opaque 中文'), registeredContextTranslator(locale))).toBeUndefined()
  // The concurrent missing-Work guard is not forced through an invalid scope:
  // verify its retained identity without claiming a real race was exercised.
  const concurrent = new RegisteredContextError(registeredContextTranslator(locale), 'errorGatewayProseWork')
  expect(concurrent.message).toBe(registeredContextTranslator(locale)('errorGatewayProseWork'))
})

it('covers all owned assembly and future-boundary throw sites with finite registered keys', () => {
  const keys: string[] = []
  for (const file of ['src/lib/prose/gateway-context.ts', 'src/lib/outline/detail-gateway-context.ts', 'src/lib/outline/future-boundary.ts']) {
    const text = readFileSync(file, 'utf8'), ast = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true)
    const walk = (node: ts.Node) => {
      if (ts.isNewExpression(node)) {
        expect(node.expression.getText(ast)).not.toBe('Error')
        if (node.expression.getText(ast) === 'RegisteredContextError') {
          expect(ts.isStringLiteral(node.arguments![1])).toBe(true)
          keys.push((node.arguments![1] as ts.StringLiteral).text)
        }
      }
      ts.forEachChild(node, walk)
    }
    walk(ast)
  }
  expect(keys.length).toBe(19)
  // Work-intent refusals share this catalog and have their own source boundary.
  expect([...new Set(keys)].sort()).toEqual(Object.keys(source).filter(key => /^error(?:Gateway|Future)/.test(key)).sort())
})
