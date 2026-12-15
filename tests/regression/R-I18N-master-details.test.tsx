import { creativeIssueSummary, creativeIssueText } from '../../src/i18n/creative-issues'
import { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import CandidateDraftEditor from '../../src/components/agent/CandidateDraftEditor'
import { ProjectCopyDiagnosticError, ProjectCopyText } from '../../src/i18n/project-copy-value'
import MasterFailure from '../../src/components/agent/MasterFailure'
import LongformAgentProgress from '../../src/components/longform/LongformAgentProgress'
import CreativeArtifactSummary from '../../src/components/agent/CreativeArtifactSummary'
import { parseCreativeArtifactV1 } from '../../src/lib/agent/creative-reliability'
import { formatNumber } from '../../src/i18n/format'
import { FIELD_REGISTRY } from '../../src/lib/registry/field-registry'
import type { MasterCandidatePayload } from '../../src/lib/agent/orchestrator'
import { masterCandidateFieldLabel, masterCandidateEnumLabel } from '../../src/i18n/master-candidate-fields'
import { displayMasterUI } from '../../src/i18n/master-ui'
import { MasterUIErrorV1 } from '../../src/i18n/master-ui-errors'
import { longformNextRequestSpecV1 } from '../../src/lib/agent/longform-next-request'
import { longformNextRequestTextV1 } from '../../src/i18n/longform-next-request'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { changeLanguage, setLang } from '../../src/i18n'
import { db } from '../../src/lib/db/schema'
import { stampNewRecord } from '../../src/lib/workspace/scope'
import * as progressReader from '../../src/lib/agent/longform-progress'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import legacy from '../fixtures/i18n/master-detail-legacy-v1.json'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let root: ReturnType<typeof createRoot>, host: HTMLDivElement
beforeEach(async () => {
  window.history.replaceState(null, '', '/'); setLang('zh-CN')
  await db.delete(); await db.open()
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('MASTER_DETAIL_TEST_FORBIDS_NETWORK') }))
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove(); expect(fetch).not.toHaveBeenCalled()
  db.close(); setLang('zh-CN'); window.history.replaceState(null, '', '/')
  vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})
async function settled(check: () => void) {
  let last: unknown
  for (let attempt = 0; attempt < 100; attempt++) {
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 5)) })
    try { check(); return } catch (cause) { last = cause }
  }
  throw last
}
async function snapshot() { return JSON.stringify(await Promise.all(db.tables.map(async table => [table.name, await table.toArray()]))) }

it('keeps the three original next-step requests and all owned legacy Error messages byte-compatible', () => {
  for (const item of legacy.cases) expect(longformNextRequestTextV1('zh-CN', longformNextRequestSpecV1(item.rows))).toBe(item.expected)
  const expected = legacy.files['src/lib/agent/legacy-setting-history.ts'].errors
  for (const [kind, message] of [['legacyFormat', expected[0]], ['legacyOwnerChanged', expected[1]], ['longformOwnerChanged', legacy.files['src/lib/agent/longform-progress.ts'].errors[0]]] as const) {
    const error = new MasterUIErrorV1(kind)
    expect(error).toBeInstanceOf(Error); expect(error.message).toBe(message); expect(error.name).toBe('Error')
    expect(Object.keys(error)).toEqual([]); expect(JSON.stringify(error)).toBe('{}')
    expect(Reflect.set(error, 'kind', 'legacyFormat')).toBe(false)
  }
})

it.each(SUPPORTED_LOCALES)('%s covers every live registry field and enum without changing their identities or translating author content', async locale => {
  const specs = FIELD_REGISTRY.filter(spec => spec.target === 'characters' || spec.target === 'outlineNodes')
  expect(specs).toHaveLength(57)
  for (const spec of specs) {
    const label = masterCandidateFieldLabel(locale, spec.target as 'characters' | 'outlineNodes', spec.field)
    expect(label.trim()).not.toBe('')
    if (locale !== 'zh-CN') expect(label).not.toMatch(/\p{Script=Han}/u)
    for (const option of spec.enums ?? []) {
      const native = masterCandidateEnumLabel(locale, spec.field, option)
      expect(native.trim()).not.toBe(''); if (locale !== 'zh-CN') expect(native).not.toMatch(/\p{Script=Han}/u)
    }
  }
  const original = JSON.stringify({ name: 'Author 原文 · {name}', roleWeight: 'main', moralAxis: 'neutral', orderAxis: 'lawful', narrativeStatus: 'active' }, null, 2)
  const changed = vi.fn()
  let current = original
  const payload = { version: 1, taskId: 'fixture', agentId: 'character', skillId: 'character.create', label: '新角色', contextSources: [], baseSnapshot: {} } satisfies MasterCandidatePayload
  function Editor() {
    const [value, setValue] = useState(original); current = value
    return <CandidateDraftEditor payload={payload} value={value} disabled={false} onChange={value => { changed(value); setValue(value) }} />
  }
  await act(async () => root.render(<Editor />))
  const area = host.querySelector('textarea')!; area.focus(); area.setSelectionRange(2, 8)
  const options = [...host.querySelectorAll('option')].map(option => option.value), before = await snapshot()
  await act(async () => { await changeLanguage(locale) })
  expect(host.querySelector('textarea')).toBe(area); expect(document.activeElement).toBe(area)
  expect(area.selectionStart).toBe(2); expect(area.selectionEnd).toBe(8); expect(area.value).toBe('Author 原文 · {name}')
  expect(current).toBe(original); expect(changed).not.toHaveBeenCalled(); expect(await snapshot()).toBe(before)
  expect([...host.querySelectorAll('option')].map(option => option.value)).toEqual(options)
  expect(area.getAttribute('aria-label')).toBe(displayMasterUI(locale, 'candidateIndexed', { label: masterCandidateFieldLabel(locale, 'characters', 'name'), index: '1' }))
})

it.each(SUPPORTED_LOCALES)('%s fills a native next-step request only on explicit click and does not re-read saved progress when switching language', async locale => {
  const { project, scope } = await seedCurrentWorkspace('Work 原文')
  await db.outlineNodes.add(stampNewRecord(scope, 'outlineNodes', { projectId: scope.projectId, title: 'Original 原文 · {title}', type: 'chapter', parentId: null, order: 0, summary: '', worldGroupId: null, createdAt: 1, updatedAt: 1 }, { owner: 'work' }))
  const reader = vi.spyOn(progressReader, 'readLongformProgressV1'), request = vi.fn()
  await act(async () => root.render(<MemoryRouter><LongformAgentProgress project={project} worldGroupId={null} busy={false} onRequest={request} /></MemoryRouter>))
  await settled(() => expect(host.querySelector('.lf-agent-progress')).not.toBeNull())
  const before = await snapshot(), reads = reader.mock.calls.length
  await act(async () => { await changeLanguage(locale) })
  expect(request).not.toHaveBeenCalled(); expect(reader).toHaveBeenCalledTimes(reads); expect(await snapshot()).toBe(before)
  await act(async () => host.querySelector('button')!.click())
  const actual = request.mock.calls[0][0]
  expect(actual).toBe(longformNextRequestTextV1(locale, { kind: 'chapter', ordinal: 1, title: 'Original 原文 · {title}' }))
  expect(actual).toContain('Original 原文 · {title}')
  const next = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length]
  await act(async () => { await changeLanguage(next) })
  expect(request).toHaveBeenCalledTimes(1); expect(reader).toHaveBeenCalledTimes(reads); expect(await snapshot()).toBe(before)
})

it('keeps a separate software error detail collapsed and re-renders it in the selected language', async () => {
  const error = new ProjectCopyDiagnosticError(new ProjectCopyText('/source_1f2bf0ff978689d098bdd34d',
    '对象 JSON 无效：detail {keep}', { p0: 'detail {keep}' }))
  for (const locale of SUPPORTED_LOCALES) {
    await act(async () => {
      await changeLanguage(locale)
      root.render(<MasterFailure cause={error} message={displayMasterUI(locale, 'operationFailed')} />)
    })
    expect(host.querySelector('details')?.open).toBe(false)
    expect(host.querySelector('details p')?.textContent).toBe(error.formatNative(locale))
    expect(host.textContent).toContain('detail {keep}')
    if (locale !== 'zh-CN') expect(host.textContent).not.toContain('对象 JSON 无效')
  }
})

it.each(SUPPORTED_LOCALES)('%s renders owned error identities natively and retains an unknown identical diagnostic only in collapsed details', async locale => {
  const error = new MasterUIErrorV1('legacyOwnerChanged')
  await act(async () => { await changeLanguage(locale); root.render(<MasterFailure cause={error} />) })
  expect(host.querySelector('[role=alert] p')?.textContent).toBe(displayMasterUI(locale, 'legacyOwnerChanged'))
  expect(host.querySelector('details')).toBeNull()
  await act(async () => root.render(<MasterFailure cause={new Error(error.message)} />))
  expect(host.querySelector('[role=alert] p')?.textContent).toBe(displayMasterUI(locale, 'operationFailed'))
  expect(host.querySelector('details')?.open).toBe(false)
  expect(host.querySelector('[data-i18n-original-diagnostic=master]')?.textContent).toBe(error.message)
})

it('updates software validation reasons on the same artifact and keeps authored and external text intact', async () => {
  const name = '作者“原文” {p0} / Chapter'
  const reason = '外部诊断 {p1}'
  const issue = (code: string, message: string) => ({ version: 1, code, message, path: '$', severity: 'warning',
    disposition: 'advisory', suggestedAction: 'none', evidenceRefs: [], deterministic: true })
  const artifact = parseCreativeArtifactV1({
    version: 1, policyVersion: 'creative-reliability-v1', qualityMode: 'balanced', status: 'usable-with-warnings',
    originalText: name, editableText: name, validFragments: [], rejectedFragments: [], assumptions: [], canonEvidenceRefs: [],
    callEvidence: [{ version: 1, callIndex: 1, purpose: 'generate', status: 'succeeded', provider: 'fixture', model: 'fixture', usageSource: 'provider', inputTokens: 1000, outputTokens: 200, totalTokens: 1200, latencyMs: 1234, estimatedCostUsd: 0.000123, outputHash: null }], repair: null,
    issues: [
      issue('story-arc-duplicate-name', `当前作品已存在故事线“${name}”。`),
      issue('outline-count-exceeded', '本轮只允许 3 项，候选包含 15 项。请删除多余项后再采纳。'),
      issue('story-arc-empty-response', '模型没有返回故事线内容。'),
      issue('creative-repair-pre-dispatch-cancelled', `未发送定向修复；已保留首次产物。${reason}`),
    ],
  })
  const original = JSON.stringify(artifact)
  const summary = creativeIssueSummary(artifact.issues)
  expect(String(summary)).toBe(artifact.issues.map(issue => issue.message).join('；'))
  await act(async () => { root.render(<CreativeArtifactSummary artifact={artifact} />) })
  const results = new Set<string>()
  for (const locale of SUPPORTED_LOCALES) {
    await act(async () => { await changeLanguage(locale) })
    const lines = [...host.querySelectorAll('li')].map(item => item.textContent!)
    expect(lines).toHaveLength(4)
    expect(lines[0]).toContain(name)
    expect(lines[1]).toContain('15')
    expect(lines[3]).toContain(reason)
    if (locale === 'en') expect(lines[2]).toBe('The model returned no storyline content.')
    if (locale !== 'zh-CN') expect(lines.join('').replace(name, '').replace(reason, '')).not.toMatch(/\p{Script=Han}|\/source_|\{p\d+\}/u)
    results.add(lines.join(''))
    expect(creativeIssueText(locale, {code:'external', message:artifact.issues[0].message})).toBe(artifact.issues[0].message)
    expect(creativeIssueText(locale, {code:'story-arc-duplicate-name', message:reason})).toBe(reason)
    if (typeof summary !== 'string') for (const line of lines) expect(summary.formatNative(locale)).toContain(line)
  }
  expect(results.size).toBe(SUPPORTED_LOCALES.length)
  expect(JSON.stringify(artifact)).toBe(original)
})

it.each(SUPPORTED_LOCALES)('%s renders plural evidence and the stated USD estimate without mutating saved artifact text or amounts', async locale => {
  const artifact = parseCreativeArtifactV1({
    version: 1, policyVersion: 'creative-reliability-v1', qualityMode: 'balanced', status: 'ready',
    originalText: 'Author 原文 {value}', editableText: 'Author 原文 {value}', validFragments: [], rejectedFragments: [], issues: [],
    assumptions: [1, 2].map(id => ({ version: 1, id: String(id), text: 'Author 原文 {value}', derivedFrom: [], confidence: 'low', conflictsWith: [], status: 'provisional' })), canonEvidenceRefs: [],
    callEvidence: [{ version: 1, callIndex: 1, purpose: 'generate', status: 'succeeded', provider: 'fixture', model: 'fixture', usageSource: 'provider', inputTokens: 1000, outputTokens: 200, totalTokens: 1200, latencyMs: 1234, estimatedCostUsd: 0.000123, outputHash: null }], repair: null,
  })
  const original = JSON.stringify(artifact)
  await act(async () => { await changeLanguage(locale); root.render(<CreativeArtifactSummary artifact={artifact} />) })
  const body = host.querySelector('section')!.textContent!
  expect(body).toContain(displayMasterUI(locale, 'modelCallCount', { count: 1 }))
  expect(body).toContain(displayMasterUI(locale, 'assumptionsCount', { count: 2 }))
  expect(body).toContain(formatNumber(locale, 0.000123, { style: 'currency', currency: 'USD', minimumFractionDigits: 6, maximumFractionDigits: 6 }))
  expect(body).toContain('Author 原文 {value}')
  if (locale !== 'zh-CN') expect(body.replaceAll('Author 原文 {value}', '')).not.toMatch(/\p{Script=Han}/u)
  expect(JSON.stringify(artifact)).toBe(original)
})
