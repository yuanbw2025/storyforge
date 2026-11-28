import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ConsistencyFindingText, { ConsistencyFindingNotice } from '../../src/components/editor/ConsistencyFindingText'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { consistencyFindingMessageParts, translateConsistencyFinding } from '../../src/i18n/consistency-findings'
import { inspectConsistencyFindingMessagesV1 } from '../../src/lib/consistency/finding-messages'
import { checkHeldItemAcquisition } from '../../src/lib/consistency/held-items'
import { checkCognitionBoundary } from '../../src/lib/knowledge-ledger/knowledge-ledger'
import { checkCharacterLifecycleBoundary } from '../../src/lib/consistency/lifecycle-boundary'
import { parseConsistencyAuditResult, type ConsistencyFinding } from '../../src/lib/ai/adapters/consistency-audit-adapter'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import legacy from '../fixtures/i18n/consistency-finding-legacy-v1.json'
import systemV1 from '../fixtures/i18n/consistency-finding-system-v1.json'

function produce(row: typeof legacy.cases[number]): ConsistencyFinding[] {
  if (row.kind === 'held') return checkHeldItemAcquisition(...row.input as unknown as Parameters<typeof checkHeldItemAcquisition>)
  if (row.kind === 'knowledge') return checkCognitionBoundary(...row.input as unknown as Parameters<typeof checkCognitionBoundary>)
  return checkCharacterLifecycleBoundary(...row.input as unknown as Parameters<typeof checkCharacterLifecycleBoundary>)
}
const positive = systemV1.cases.flatMap(({ index, findings }) => findings.map(value => ({ index, finding: value as unknown as ConsistencyFinding })))
const corruptions: Array<[string, (value: Record<string, any>) => void]> = [
  ['unknown version', value => { value.systemText.version = 99 }],
  ['stale source', value => { value.systemText.sourceHash = 'a'.repeat(64) }],
  ['unknown kind', value => { value.systemText.kind = 'invented' }],
  ['extra identity key', value => { value.systemText.extra = true }],
  ['missing identity key', value => { delete value.systemText.sourceHash }],
  ['null identity', value => { value.systemText = null }],
  ['array identity', value => { value.systemText = [] }],
  ['array parameters', value => { value.systemText.params = [] }],
  ['extra parameter', value => { value.systemText.params.other = 'VALUE' }],
  ['wrong parameter type', value => { value.systemText.params.itemName = 42 }],
  ['noncanonical quantity', value => { value.systemText.params.quantityText = '1,234.5' }],
  ['nonfinite quantity', value => { value.systemText.params.quantityText = 'Infinity' }],
  ['mismatched parameters', value => { value.systemText.params.itemName += 'CHANGED' }],
  ['mismatched category', value => { value.category += 'CHANGED' }],
  ['mismatched reason', value => { value.reason += 'CHANGED' }],
  ['mismatched suggestion', value => { value.suggestion += 'CHANGED' }],
  ['mismatched severity', value => { value.severity = 'hard' }],
  ['mismatched owned evidence', value => { value.evidence[0].quote += 'CHANGED' }],
  ['invalid evidence ID', value => { value.evidence[0].sourceId = -1 }],
  ['wrong evidence type', value => { value.evidence[0].sourceType = 'chapter' }],
  ['position attached to synthetic evidence', value => { value.evidence[0].position = { sourceKey: 'canonAssertions', versionHash: 'a'.repeat(64), start: 0, end: 1 } }],
  ['missing evidence', value => { value.evidence = [] }],
  ['null evidence entry', value => { value.evidence = [null] }],
  ['model anchor attached', value => { value.anchorId = 'p1' }],
  ['redundant citation warning', value => { value.citationWarning = false }],
]
let host: HTMLDivElement, root: Root
async function render(finding: ConsistencyFinding) {
  await act(async () => root.render(<div><button type="button">FOCUS</button><ConsistencyFindingNotice finding={finding} />
    {(['category', 'reason', 'suggestion'] as const).map(field => <div key={field} data-field={field}><ConsistencyFindingText finding={finding} field={field} /></div>)}
    {finding.evidence.map((_, index) => <div key={index} data-field={`evidence-${index}`}><ConsistencyFindingText finding={finding} field={index} /></div>)}
  </div>))
}
function ownedText() {
  const clone = host.cloneNode(true) as HTMLElement
  clone.querySelectorAll('[data-i18n-original-content]').forEach(leaf => leaf.remove())
  return clone.textContent!
}
beforeEach(() => {
  vi.stubEnv('DEV', true); vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('NO_MODEL_OR_NETWORK') }))
  window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove(); expect(fetch).not.toHaveBeenCalled()
  setLang('zh-CN'); window.history.replaceState(null, '', '/'); vi.unstubAllEnvs(); vi.unstubAllGlobals()
})

describe('I18N · deterministic system finding identities', () => {
  it.each(legacy.cases.map((row, index) => ({ row, index })))('preserves every actual old Chinese field and verdict in case $index', async ({ row, index }) => {
    const actual = produce(row)
    const originals = actual.map(({ systemText: _identity, ...original }) => original)
    expect(originals).toEqual(row.result)
    expect(await hashCanonicalValue(originals)).toBe(row.hash)
    expect(actual).toEqual(systemV1.cases[index].findings)
    for (const finding of actual) expect(inspectConsistencyFindingMessagesV1(finding).state).toBe('system')
  })
  it.each(SUPPORTED_LOCALES.flatMap(locale => positive.map(({ index, finding }) => ({ locale, index, finding }))))('$locale/case$index translates only code-owned text and survives persistence/language changes', async ({ locale, finding }) => {
    const value = JSON.parse(JSON.stringify(finding)) as ConsistencyFinding, hash = await hashCanonicalValue(value)
    await changeLanguage(locale); await render(value)
    expect(host.querySelector('[data-testid="consistency-text-notice"]')).toBeNull()
    const inspected = inspectConsistencyFindingMessagesV1(value)
    expect(inspected.state).toBe('system')
    if (inspected.state !== 'system') throw new Error('Expected verified message identity')
    expect(host.querySelector('[data-field="category"]')!.textContent).toBe(translateConsistencyFinding(locale, inspected.messages.category.key))
    const before = host.textContent, focus = host.querySelector('button')!; focus.focus()
    await act(async () => { await changeLanguage(locale === 'fr' ? 'de' : 'fr'); await changeLanguage(locale) })
    expect(document.activeElement).toBe(focus); expect(host.textContent).toBe(before)
    expect(await hashCanonicalValue(value)).toBe(hash)
    if (locale !== 'zh-CN') expect(ownedText()).not.toMatch(/\p{Script=Han}/u)
    for (const leaf of host.querySelectorAll('[data-i18n-parameter]')) expect(leaf.children.length).toBe(0)
    expect(host.querySelector('script')).toBeNull()
  })
  it.each(SUPPORTED_LOCALES)('%s never guesses historical or model provenance from matching Chinese words', async locale => {
    await changeLanguage(locale)
    const original = structuredClone(legacy.cases.find(row => row.result.length)!.result[0]) as ConsistencyFinding
    expect(inspectConsistencyFindingMessagesV1(original).state).toBe('original')
    await render(original)
    expect(host.querySelector('[data-testid="consistency-text-notice"]')!.textContent).toBe(translateConsistencyFinding(locale, 'originalText'))
    expect(host.querySelector('[data-field="reason"]')!.textContent).toBe(original.reason)
    expect(host.querySelector('[data-field="reason"] [data-i18n-original-content]')!.textContent).toBe(original.reason)
  })
  it.each(SUPPORTED_LOCALES)('%s retains default system words as owned text instead of masking them as original parameters', async locale => {
    const finding = positive.find(({ finding }) => finding.systemText?.kind === 'held-item' && finding.systemText.params.holderName === null)!.finding
    await changeLanguage(locale); await render(finding)
    const fallback = translateConsistencyFinding(locale, 'fallbackHolder')
    expect(host.querySelector('[data-field="reason"]')!.textContent).toContain(fallback)
    expect([...host.querySelectorAll('[data-i18n-original-content]')].some(leaf => leaf.textContent === fallback)).toBe(false)
    expect(ownedText()).toContain(fallback)
  })
  it('retains arbitrary brace/markup-like original parameters as ordinary text leaves', async () => {
    const row = structuredClone(legacy.cases.find(row => row.kind === 'knowledge' && row.result.length)!)
    const input = row.input as unknown as Parameters<typeof checkCognitionBoundary>
    input[1][0].characterName = '作者 <script> {statement} }}'
    const finding = checkCognitionBoundary(...input)[0]
    await changeLanguage('en'); await render(finding)
    expect(host.textContent).toContain(input[1][0].characterName)
    expect(host.querySelector('script')).toBeNull()
    const inspected = inspectConsistencyFindingMessagesV1(finding)
    if (inspected.state !== 'system') throw new Error('Expected system finding')
    expect(consistencyFindingMessageParts('en', inspected.messages.reason).find(part => part.original && part.kind === 'parameter' && part.name === 'characterName')?.text).toBe(input[1][0].characterName)
  })
  it('model output cannot attach a system identity, even if its text copies a real deterministic finding', () => {
    const finding = positive[0].finding
    const result = parseConsistencyAuditResult({ raw: JSON.stringify({ findings: [{ ...finding, anchorId: 'p1', evidence: [], quote: undefined }] }), mode: 'fast', chapterContent: finding.quote, chapterVersionHash: 'a'.repeat(64), sources: [] })
    expect(result?.findings).toHaveLength(1)
    expect(result!.findings[0]).not.toHaveProperty('systemText')
    expect(inspectConsistencyFindingMessagesV1(result!.findings[0]).state).toBe('original')
  })
  it.each(corruptions)('%s is inspectable without translating or repairing its stored text', (_name, mutate) => {
    const value = structuredClone(positive[0].finding)
    mutate(value)
    const before = JSON.stringify(value)
    expect(inspectConsistencyFindingMessagesV1(value).state).toBe('unverified')
    expect(JSON.stringify(value)).toBe(before)
  })
  it.each(SUPPORTED_LOCALES)('%s folds unverified system fields with a localized notice and retains the exact record', async locale => {
    const value = structuredClone(positive[0].finding); value.reason += ' EXACT 原始诊断'
    const before = JSON.stringify(value)
    await changeLanguage(locale); await render(value)
    expect(host.querySelector('[data-testid="consistency-text-notice"]')!.textContent).toBe(translateConsistencyFinding(locale, 'invalidSystemText'))
    for (const details of host.querySelectorAll('details')) expect(details.open).toBe(false)
    expect(host.querySelector('[data-field="reason"] [data-i18n-original-content]')!.textContent).toBe(value.reason)
    if (locale !== 'zh-CN') expect(ownedText()).not.toMatch(/\p{Script=Han}/u)
    expect(JSON.stringify(value)).toBe(before)
  })
})
