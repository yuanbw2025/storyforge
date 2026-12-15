import fs from 'node:fs'
import ts from 'typescript'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useTranslation, changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { displayMasterUI } from '../../src/i18n/master-ui'
import { MasterUIErrorV1, MASTER_RUNTIME_GUARD_LEGACY_V1 } from '../../src/i18n/master-ui-errors'
import { readOnlyCandidateMessageV1, ownedMasterMessageV1, masterMessageViewV1, projectOwnedMasterMessageV1, MASTER_SYSTEM_MESSAGE_KEYS_V1 } from '../../src/i18n/master-message-presentation'
import { masterBudgetMessagePartsV1 } from '../../src/i18n/master-budget-messages'
import { MASTER_MESSAGE_FIXTURE_PARAMS } from '../helpers/master-message-cases'
import MasterMessageText from '../../src/components/agent/MasterMessageText'
import MasterFailure from '../../src/components/agent/MasterFailure'
import type { AgentEvent } from '../../src/lib/types/agent-session'
import legacy from '../fixtures/i18n/master-runtime-guards-legacy-v1.json'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let root: ReturnType<typeof createRoot>, host: HTMLDivElement
beforeEach(() => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  vi.spyOn(indexedDB, 'open'); vi.stubGlobal('fetch', vi.fn(() => { throw Error('RUNTIME_TEXT_TEST_FORBIDS_NETWORK') }))
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove()
  expect(indexedDB.open).not.toHaveBeenCalled(); expect(fetch).not.toHaveBeenCalled()
  setLang('zh-CN'); window.history.replaceState(null, '', '/')
  vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})
function stored(value: ReturnType<typeof ownedMasterMessageV1>): Pick<AgentEvent, 'kind' | 'role' | 'content' | 'payload'> {
  return { kind: 'message', role: 'assistant', content: value.content, payload: JSON.stringify(value.payload) }
}
function ownText() {
  const copy = host.cloneNode(true) as HTMLElement
  copy.querySelectorAll('[data-i18n-original-content],[data-i18n-original-diagnostic]').forEach(node => node.remove())
  return copy.textContent ?? ''
}

it('retains the six legacy messages and Error shape, and checks the exact conditions after draft access moved to the shared session', () => {
  const source = ts.createSourceFile(legacy.source, fs.readFileSync(legacy.source, 'utf8'), ts.ScriptTarget.Latest, true)
  expect(Object.isFrozen(MASTER_RUNTIME_GUARD_LEGACY_V1)).toBe(true)
  for (const guard of legacy.guards) {
    const kind = guard.kind as keyof typeof MASTER_RUNTIME_GUARD_LEGACY_V1, error = new MasterUIErrorV1(kind)
    expect(error.message).toBe(guard.message); expect(error.name).toBe('Error'); expect(error).toBeInstanceOf(Error)
    expect(Object.keys(error)).toEqual([]); expect(JSON.stringify(error)).toBe('{}'); expect(Reflect.set(error, 'kind', 'legacyFormat')).toBe(false)
    const conditions: string[] = []
    const visit = (node: ts.Node) => {
      if (ts.isNewExpression(node) && node.expression.getText(source) === 'MasterUIErrorV1' && node.arguments?.[0] && ts.isStringLiteral(node.arguments[0]) && node.arguments[0].text === kind) {
        let parent = node.parent
        while (parent && !ts.isIfStatement(parent)) parent = parent.parent
        if (parent && ts.isIfStatement(parent)) conditions.push(parent.expression.getText(source))
      }
      ts.forEachChild(node, visit)
    }
    visit(source)
    if (kind === 'candidateEditsUnconfirmed') {
      expect(guard.condition).toBe('!visible && visibleCandidateDrafts.has(key)')
      expect(conditions).toEqual(['!visible && readVisibleCandidateDraft(key)'])
      expect(fs.readFileSync('src/lib/agent/master-copilot-session.ts', 'utf8')).toContain(
        'export const readVisibleCandidateDraft = (key: string) => visibleCandidateDrafts.get(key)',
      )
    } else expect(conditions, kind).toEqual([guard.condition])
  }
})

it.each(SUPPORTED_LOCALES)('%s renders owned guard identities natively and does not guess an unrelated identical Error', async locale => {
  await act(async () => { await changeLanguage(locale) })
  for (const { kind, message } of legacy.guards) {
    const cause = new MasterUIErrorV1(kind as keyof typeof MASTER_RUNTIME_GUARD_LEGACY_V1)
    await act(async () => root.render(<MasterFailure cause={cause} />))
    expect(host.querySelector('[role=alert] p')?.textContent).toBe(displayMasterUI(locale, cause.kind))
    expect(host.querySelector('details')).toBeNull()
    if (locale !== 'zh-CN') expect(ownText()).not.toMatch(/\p{Script=Han}/u)
    await act(async () => root.render(<MasterFailure cause={new Error(message)} />))
    expect(host.querySelector('[role=alert] p')?.textContent).toBe(displayMasterUI(locale, 'operationFailed'))
    expect(host.querySelector('details')?.open).toBe(false)
    expect(host.querySelector('[data-i18n-original-diagnostic]')?.textContent).toBe(message)
  }
})

it.each(SUPPORTED_LOCALES)('%s preserves all admitted parameters, original summaries and diagnostic bytes through native projections', locale => {
  expect(Object.keys(MASTER_MESSAGE_FIXTURE_PARAMS).sort()).toEqual([...MASTER_SYSTEM_MESSAGE_KEYS_V1].sort())
  for (const key of MASTER_SYSTEM_MESSAGE_KEYS_V1) {
    const source = stored(ownedMasterMessageV1('zh-CN', [{ key, params: MASTER_MESSAGE_FIXTURE_PARAMS[key] }], { kind: 'existing', proof: { id: 'immutable' } })), before = JSON.stringify(source)
    const projection = projectOwnedMasterMessageV1(source, locale)!, view = masterMessageViewV1(locale, source)
    expect(projection).toBeDefined(); expect(view.original).toBe(false)
    expect(JSON.parse(source.payload)).toMatchObject({ kind: 'existing', proof: { id: 'immutable' } })
    const owned = projection.chunks.flat().filter(part => part.kind !== 'parameter' || !['summary', 'diagnostic'].includes(part.name)).map(part => part.text).join('')
    if (locale !== 'zh-CN') expect(owned).not.toMatch(/\p{Script=Han}/u)
    if ('diagnostic' in MASTER_MESSAGE_FIXTURE_PARAMS[key]) expect(view.body).not.toContain('Exact 原始诊断 {value}')
    expect(JSON.stringify(source)).toBe(before)
  }
  for (const count of [0, 1, 2, 1234]) {
    const event = stored(ownedMasterMessageV1(locale, [{ key: 'systemCandidatesReady', params: { count } }]))
    expect(event.content).toBe(displayMasterUI(locale, 'systemCandidatesReady', { count }))
  }
})

it.each(SUPPORTED_LOCALES)('%s preserves real budget counters and distinguishes unreported usage from a reported zero', locale => {
  for (const profile of ['economy', 'balanced', 'expanded', 'service-capacity'] as const) {
    const evidence = { profile, maxTokens: profile === 'service-capacity' ? 0 : 80000, maxCalls: 7, maxCanonRetries: 1, usedTokens: 1234, calls: 1, canonRetries: 0 }, before = JSON.stringify(evidence)
    const parts = masterBudgetMessagePartsV1(evidence), event = stored(ownedMasterMessageV1(locale, parts))
    expect(parts[0].key).toBe(profile === 'service-capacity' ? 'systemBudgetUsed' : 'systemBudgetLimit')
    expect(parts[1].params).toEqual({ calls: 1, retries: 0 })
    if (locale !== 'zh-CN') expect(event.content).not.toMatch(/\p{Script=Han}/u)
    expect(JSON.stringify(evidence)).toBe(before)
  }
  for (const input of [null, 0]) for (const output of [null, 0]) {
    const evidence = { calls: 1, observedInputTokens: input, observedOutputTokens: output }
    const before = JSON.stringify(evidence), parts = masterBudgetMessagePartsV1(evidence)
    expect(parts).toEqual([{ key: input === null ? output === null ? 'systemBudgetMissingBoth' : 'systemBudgetMissingInput' : output === null ? 'systemBudgetMissingOutput' : 'systemBudgetReportedBoth', params: { calls: 1, ...(input === null ? {} : { input }), ...(output === null ? {} : { output }) } }])
    const event = stored(ownedMasterMessageV1(locale, parts)); expect(projectOwnedMasterMessageV1(event, locale)?.text).toBe(event.content)
    if (locale !== 'zh-CN') expect(event.content).not.toMatch(/\p{Script=Han}/u)
    expect(JSON.stringify(evidence)).toBe(before)
  }
})

it.each(SUPPORTED_LOCALES)('%s keeps open diagnostic details, exact original leaves and the same stored event across live switching', async locale => {
  const original = 'Model 原文\r\n{summary}<script>not executed</script>', diagnostic = 'Exact 原始诊断\r\n{value}  '
  const events = [
    stored(ownedMasterMessageV1('zh-CN', [{ key: 'systemPlanExecuting', params: { summary: original, count: 2 } }])),
    stored(ownedMasterMessageV1('zh-CN', [{ key: 'systemRunIncomplete', params: { diagnostic } }])),
    readOnlyCandidateMessageV1({ kind: 'candidate', content: original, payload: '{}' } as AgentEvent, 'imported'),
  ], before = JSON.stringify(events)
  function Harness() { const { lang } = useTranslation(); return <>{events.map((event, index) => <MasterMessageText key={index} view={masterMessageViewV1(lang, event)} />)}</> }
  await act(async () => root.render(<Harness />))
  const details = host.querySelector('details')!; expect(details.open).toBe(false); details.open = true
  await act(async () => { await changeLanguage(locale) })
  expect(host.querySelector('details')).toBe(details); expect(details.open).toBe(true)
  expect(host.querySelector('[data-i18n-original-content=model-plan-summary]')?.textContent).toBe(original)
  expect(host.querySelector('[data-i18n-original-content=candidate-body]')?.textContent).toBe(original)
  expect(host.querySelector('[data-i18n-original-diagnostic=master-event]')?.textContent).toBe(diagnostic)
  expect(host.querySelector('script')).toBeNull()
  expect(masterMessageViewV1(locale, events[1]).body).not.toContain(diagnostic)
  if (locale !== 'zh-CN') expect(ownText()).not.toMatch(/\p{Script=Han}/u)
  expect(JSON.stringify(events)).toBe(before)
})

it('rejects invalid parameter types, invalid quantities, extra fields and altered witnesses without granting authority to other record kinds', () => {
  for (const count of [-1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, '1', null]) expect(() => ownedMasterMessageV1('en', [{ key: 'systemCandidatesReady', params: { count } as never }])).toThrow('I18N_INVALID_MESSAGE_PRESENTATION')
  expect(() => ownedMasterMessageV1('en', [{ key: 'systemStopped', params: { count: 1 } }])).toThrow('I18N_INVALID_MESSAGE_PRESENTATION')
  expect(() => ownedMasterMessageV1('en', [{ key: 'systemPlanExecuting', params: { summary: {}, count: 1 } as never }])).toThrow('I18N_INVALID_MESSAGE_PRESENTATION')
  const source = stored(ownedMasterMessageV1('en', [{ key: 'systemCandidatesReady', params: { count: 1 } }]))
  const payload = JSON.parse(source.payload); payload.ownedText.parts[0].params.count = 2
  expect(projectOwnedMasterMessageV1({ ...source, payload: JSON.stringify(payload) }, 'en')).toBeUndefined()
  for (const kind of ['candidate', 'plan', 'task'] as const) expect(masterMessageViewV1('fr', { ...source, kind })).toEqual({ body: source.content, original: true })
})
