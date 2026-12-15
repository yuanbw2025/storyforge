import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { installEvalWebLocksFixtureV1 } from '../helpers/eval-web-locks'
import { seedModelAllocationFixtureV1 } from '../helpers/model-capacity-fixture'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { stampCurrentFixtureResourceUidsV1 } from '../helpers/current-resource-identity'
import { db } from '../../src/lib/db/schema'
import { useCodexStore } from '../../src/stores/codex'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { useWorldGroupStore } from '../../src/stores/world-group'
import { resetModelCapacityForTestsV1 } from '../../src/lib/ai/model-capacity'
import { resetPendingEditCoordinatorForTestsV1 } from '../../src/lib/authoring/pending-edit-coordinator'
import * as artifacts from '../../src/lib/memory/artifact-store'
import { generateCodexExtractionCandidateV2, readCodexExtractionStateV2, resumeCodexExtractionCandidateV2 } from '../../src/lib/agent/run/codex-extraction-v2-runtime'
import { readPendingCodexExtractionCandidateV1 } from '../../src/lib/agent/run/codex-extraction-durable'
import { formatCodexExtractionBaselineV1 } from '../../src/lib/codex/extraction'
import { captureCodexInstructionLanguageV1 } from '../../src/lib/agent/run/codex-instruction-language'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { changeLanguage, setLang } from '../../src/i18n'
import { codexUiTranslator } from '../../src/i18n/codex-ui'
import { codexFieldPresentation } from '../../src/i18n/codex-fields'
import { parseFieldSchema } from '../../src/lib/types/codex'
import type { AIConfig, Project } from '../../src/lib/types'
import { DialogProvider } from '../../src/components/shared/Dialog'
import { ToastProvider } from '../../src/components/shared/Toast'
import CodexPanel from '../../src/components/codex/CodexPanel'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const config: AIConfig = { provider: 'custom', model: 'native-codex-ui-synthetic', apiKey: 'synthetic-only', baseUrl: 'https://native-codex.invalid/v1', temperature: 0, maxTokens: 4000 }
const sourceText = 'Moonstone is an ordinary magical material found beside the harbor.'
const modelEntry = { name: 'Moonstone', icon: '💎', summary: 'A magical material', description: 'Found beside the harbor.', fields: { rank: '凡品' }, tags: ['mineral'],
  importance: 2, evidenceQuotes: ['Moonstone'], provenance: 'verbatim-extraction' }
let host: HTMLDivElement, root: ReturnType<typeof createRoot>, restoreLocks: () => void, posts: string[]
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1')
  restoreLocks = installEvalWebLocksFixtureV1()
  await db.delete(); await db.open(); resetModelCapacityForTestsV1(); resetPendingEditCoordinatorForTestsV1()
  useAIConfigStore.setState({ config, presets: [], taskRoutes: {} })
  useWorldGroupStore.setState({ groups: [], activeGroupId: null })
  posts = []
  vi.stubGlobal('fetch', vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
    if (init?.method !== 'POST') throw Error('UNEXPECTED_NETWORK')
    const raw = String(init.body)
    posts.push(raw)
    const enrichment = raw.includes('ai-created-suggestion')
    const result = enrichment ? { ...modelEntry, name: 'New crystal', tags: ['mineral', 'crafting'], evidenceQuotes: [], provenance: 'ai-created-suggestion' } : modelEntry
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify([result]) }, finish_reason: 'stop' }] }),
      { headers: { 'Content-Type': 'application/json' } })
  }))
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove(); restoreLocks()
  vi.restoreAllMocks(); vi.unstubAllGlobals(); resetPendingEditCoordinatorForTestsV1(); await db.delete()
  await act(async () => setLang('zh-CN')); window.history.replaceState(null, '', '/'); vi.unstubAllEnvs()
})
async function fixture() {
  const f = await seedCurrentWorkspace('Native Codex UI')
  await useCodexStore.getState().ensureBuiltIns(f.scope)
  await stampCurrentFixtureResourceUidsV1(f.scope.projectId)
  await useCodexStore.getState().loadExisting(f.scope)
  return { ...f, category: useCodexStore.getState().categories.find(category => category.builtInKey === 'mineral')! }
}
async function mount(project: Project, options: { compact?: boolean; locked?: boolean } = {}) {
  await act(async () => root.render(<ToastProvider><DialogProvider><CodexPanel project={project} compact={options.compact}
    {...options.locked ? { fixedDomain: 'natural', fixedCategoryKeys: ['mineral'], embedded: true } : {}}
    extractionSourceText={sourceText} /></DialogProvider></ToastProvider>))
  await settled(() => expect(useCodexStore.getState().loading).toBe(false))
}
async function settled(check: () => void | Promise<void>, timeout = 1_000) {
  await vi.waitFor(async () => { await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) }); await check() }, { timeout })
}
async function click(text: string, scope: HTMLElement = host) {
  const button = [...scope.querySelectorAll('button')].find(button => button.textContent?.trim() === text)!
  expect(button).toBeTruthy(); await act(async () => button.click())
}
async function edit(input: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, value: string) {
  await act(async () => {
    const prototype = input instanceof HTMLSelectElement ? HTMLSelectElement.prototype : input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
    Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event(input instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }))
  })
}
function native(locale: LangCode) {
  if (locale === 'zh-CN') return
  const copy = host.cloneNode(true) as HTMLElement
  copy.querySelectorAll('[data-i18n-original-diagnostic]').forEach(node => node.remove())
  expect(copy.textContent).not.toMatch(/\p{Script=Han}/u)
  for (const node of host.querySelectorAll('[aria-label],[title],[placeholder]')) for (const attr of ['aria-label', 'title', 'placeholder']) expect(node.getAttribute(attr) || '').not.toMatch(/\p{Script=Han}/u)
}
function nativeRequest(raw: string, baseline: string, locale: LangCode) {
  const body = JSON.parse(raw) as { messages: Array<{ role: string; content: string }> }
  const messages = body.messages.map(message => message.content).join('\n')
  expect(messages).toContain(baseline)
  const schemaLine = baseline.split('\n').find(line => line.includes('[{"key":'))!
  const schemaText = schemaLine.slice(schemaLine.indexOf('[{'))
  const schema = JSON.parse(schemaText) as Array<{ key: string; type: string; label: string; options: string[]; optionLabels?: Record<string, string> }>
  const sanitized = schema.map(field => ({ ...field, options: field.options.map((_, index) => 'CANONICAL_OPTION_' + index),
    ...(field.optionLabels ? { optionLabels: Object.fromEntries(field.options.map((value, index) => ['CANONICAL_OPTION_' + index, field.optionLabels![value]])) } : {}) }))
  const cleanBaseline = baseline.replace(schemaText, JSON.stringify(sanitized))
  if (locale !== 'zh-CN') {
    const remaining = messages.split(baseline).join(cleanBaseline)
    const untranslated = remaining.match(/[^\n]*\p{Script=Han}[^\n]*/gu) || []
    expect(untranslated, untranslated.join('\n')).toEqual([])
  }
}

const manualCases = SUPPORTED_LOCALES.flatMap(locale => [false, true].map(compact => ({ locale, compact })))
it.each(manualCases)('$locale / compact=$compact keeps an open category dialog native, then creates and deletes through the real owner store', async ({ locale, compact }) => {
  await act(async () => { await changeLanguage(locale) })
  const f = await fixture(); await mount(f.project, { compact }); native(locale)
  await click(codexUiTranslator(locale)('panelAddCategory'))
  const dialog = host.querySelector<HTMLElement>('[role="dialog"]')!, input = dialog.querySelector('input')!
  await edit(input, 'Author category'); input.focus(); input.setSelectionRange(1, 5)
  const before = await db.codexCategories.toArray(), next = locale === 'fr' ? 'de' : 'fr'
  await act(async () => { await changeLanguage(next) })
  expect(dialog.querySelector('input')).toBe(input); expect(input.value).toBe('Author category')
  expect(document.activeElement).toBe(input); expect([input.selectionStart, input.selectionEnd]).toEqual([1, 5])
  expect(await db.codexCategories.toArray()).toEqual(before); native(next)
  const confirm = [...dialog.querySelectorAll('button')].slice(-1)[0]
  await act(async () => confirm.click())
  await settled(() => expect(useCodexStore.getState().categories.some(row => row.name === 'Author category')).toBe(true))
  const cat = useCodexStore.getState().categories.find(row => row.name === 'Author category')!
  await click(codexUiTranslator(next)('panelAddEntry'))
  await settled(async () => expect(await db.codexEntries.count()).toBe(1))
  const entry = (await db.codexEntries.toArray())[0]
  expect(entry.name).toBe(codexUiTranslator(next)('newEntry')); expect(entry.categoryId).toBe(cat.id)
  expect(Reflect.get(entry, 'worldId')).toBe(f.scope.worldId); expect(entry.origin).toBe('manual')
  await settled(() => expect(host.querySelector<HTMLInputElement>('input[placeholder="' + codexUiTranslator(next)('name') + '"]')?.value).toBe(entry.name))
  const remove = host.querySelector<HTMLButtonElement>('[title="' + codexUiTranslator(next)('panelDeleteCategoryAction') + '"]')!
  await act(async () => remove.click())
  await settled(() => expect(host.querySelector('[role="dialog"]'), host.querySelector('[role="alert"]')?.textContent).not.toBeNull())
  const confirmation = host.querySelector<HTMLElement>('[role="dialog"]')!
  const snapshot = await db.codexEntries.toArray()
  await act(async () => { await changeLanguage('es') })
  expect(confirmation.textContent).toContain(codexUiTranslator('es')('panelDeleteCategory', { name: 'Author category' }))
  expect(await db.codexEntries.toArray()).toEqual(snapshot); native('es')
  await act(async () => [...confirmation.querySelectorAll('button')].slice(-1)[0].click())
  await settled(async () => expect(await db.codexEntries.count()).toBe(0))
  expect(await db.codexCategories.get(cat.id!)).toBeUndefined(); expect(posts).toEqual([])
})
it.each(SUPPORTED_LOCALES)('%s preserves actual V2 candidate evidence and IME across switching, then saves canonical values and adopts only on confirmation', async locale => {
  await act(async () => { await changeLanguage(locale) })
  const f = await fixture(); await mount(f.project, { locked: true, compact: true })
  await click(codexUiTranslator(locale)('panelExtract'))
  await settled(() => expect([...host.querySelectorAll('button')].find(button => button.textContent?.trim() === codexUiTranslator(locale)('extractStart'))!.disabled).toBe(false))
  await click(codexUiTranslator(locale)('extractStart'))
  await settled(() => expect(host.querySelector('[aria-label="' + codexUiTranslator(locale)('candidateName', { index: 1 }) + '"]'), host.querySelector('[role="alert"]')?.textContent).not.toBeNull())
  expect(posts).toHaveLength(1); expect(await db.codexEntries.count()).toBe(0); native(locale)
  const run = (await db.agentRuns.toArray())[0]
  const captured = await readCodexExtractionStateV2({ scope: f.scope, runId: run.id! })
  expect(captured.materials.root.instructionLanguage).toEqual(await captureCodexInstructionLanguageV1(locale))
  nativeRequest(posts[0], captured.materials.baseline.rawText, locale)
  const name = host.querySelector<HTMLInputElement>('[aria-label="' + codexUiTranslator(locale)('candidateName', { index: 1 }) + '"]')!
  const before = { runs: await db.agentRuns.toArray(), events: await db.agentRunEvents.toArray(), artifacts: await db.agentRunArtifacts.toArray() }
  await act(async () => name.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true })))
  await edit(name, 'Moonstone revised'); name.focus(); name.setSelectionRange(1, 4)
  const next = locale === 'fr' ? 'de' : 'fr'
  await act(async () => { await changeLanguage(next) })
  expect(host.contains(name)).toBe(true); expect(name.value).toBe('Moonstone revised')
  expect(document.activeElement).toBe(name); expect([name.selectionStart, name.selectionEnd]).toEqual([1, 4])
  expect([...host.querySelectorAll('button')].find(button => button.textContent?.trim() === codexUiTranslator(next)('candidateWriteSelected', { count: 1 }))!.disabled).toBe(true)
  expect({ runs: await db.agentRuns.toArray(), events: await db.agentRunEvents.toArray(), artifacts: await db.agentRunArtifacts.toArray() }).toEqual(before)
  expect(posts).toHaveLength(1); native(next)
  await act(async () => name.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true })))
  const field = parseFieldSchema(f.category.fieldSchema).find(field => field.key === 'rank')!
  const select = host.querySelector<HTMLSelectElement>('select[aria-label="' + codexFieldPresentation(next, f.category, field).label + '"]')!
  expect(select.value).toBe('凡品')
  await edit(select, '神品')
  await click(codexUiTranslator(next)('candidateSave'))
  await settled(() => {
    expect([...host.querySelectorAll('button')].find(button => button.textContent?.trim() === codexUiTranslator(next)('candidateSave'))!.disabled).toBe(true)
    expect([...host.querySelectorAll('button')].find(button => button.textContent?.trim() === codexUiTranslator(next)('candidateWriteSelected', { count: 1 }))!.disabled).toBe(false)
  })
  expect(await db.codexEntries.count()).toBe(0)
  await click(codexUiTranslator(next)('candidateWriteSelected', { count: 1 }))
  await settled(async () => expect(await db.codexEntries.count(), host.querySelector('[role="alert"]')?.textContent).toBe(1))
  const adopted = (await db.codexEntries.toArray())[0]
  expect(adopted.name).toBe('Moonstone revised'); expect(JSON.parse(adopted.fields).rank).toBe('神品')
  expect(adopted.origin).toBe('manual'); expect(Reflect.get(adopted, 'worldId')).toBe(f.scope.worldId)
  await settled(() => expect(host.textContent).toContain(codexUiTranslator(next)('extractWritten', { count: 1 })))
  await act(async () => { await changeLanguage('it') })
  expect(host.textContent).toContain(codexUiTranslator('it')('extractWritten', { count: 1 }))
  expect(posts).toHaveLength(1); expect(await db.codexEntries.get(adopted.id!)).toEqual(adopted); native('it')
})
it.each(SUPPORTED_LOCALES)('%s renders an actual incomplete evidence run read-only without resending or changing it when language switches', async locale => {
  await act(async () => { await changeLanguage(locale) })
  const f = await fixture(), record = artifacts.recordAgentRunArtifactV1
  const fail = vi.spyOn(artifacts, 'recordAgentRunArtifactV1').mockImplementation(async input => {
    if (JSON.parse(input.content).version === 'codex-extraction-plan-v2') throw Error('SYNTHETIC_PLAN_SAVE_FAILURE')
    return record(input)
  })
  await expect(generateCodexExtractionCandidateV2({ scope: f.scope, aiConfig: config,
    request: { categoryId: f.category.id!, worldGroupId: null, sourceText, supplementTags: true } })).rejects.toThrow()
  fail.mockRestore()
  const before = { runs: await db.agentRuns.toArray(), events: await db.agentRunEvents.toArray(), artifacts: await db.agentRunArtifacts.toArray() }
  await mount(f.project, { locked: true }); await click(codexUiTranslator(locale)('panelExtract'))
  await settled(() => expect(host.querySelector('aside'), host.querySelector('[role="alert"]')?.textContent).not.toBeNull())
  const aside = host.querySelector('aside')!
  expect(aside.querySelectorAll('button')).toHaveLength(0); native(locale)
  const next = locale === 'fr' ? 'de' : 'fr'
  await act(async () => { await changeLanguage(next) })
  expect(host.querySelector('aside')).toBe(aside)
  expect(aside.textContent).toContain(codexUiTranslator(next)('blockedEvidence'))
  expect([...host.querySelectorAll('button')].find(button => button.textContent?.trim() === codexUiTranslator(next)('extractStart'))!.disabled).toBe(true)
  expect({ runs: await db.agentRuns.toArray(), events: await db.agentRunEvents.toArray(), artifacts: await db.agentRunArtifacts.toArray() }).toEqual(before)
  expect(posts).toEqual([]); expect(await db.codexEntries.count()).toBe(0); native(next)
})

it.each(SUPPORTED_LOCALES)('%s creates an actual V1 enrichment candidate and adopts with the original language after a preference switch', async locale => {
  await act(async () => { await changeLanguage(locale) })
  const modelCapacity = await seedModelAllocationFixtureV1(config, 32768)
  useAIConfigStore.setState({ config: { ...config, modelCapacity } })
  const f = await fixture(); await mount(f.project, { locked: true, compact: true })
  await click(codexUiTranslator(locale)('panelEnrich'))
  // The panel verifies the original workspace before displaying its input.
  await settled(() => expect(host.querySelector('textarea')?.placeholder).toBe(codexUiTranslator(locale)('enrichPlaceholder')))
  const input = host.querySelector<HTMLTextAreaElement>('textarea')!
  await edit(input, 'Propose a new material with a distinct practical use.')
  await settled(() => expect([...host.querySelectorAll('button')].find(button => button.textContent?.trim() === codexUiTranslator(locale)('enrichStart'))!.disabled).toBe(false))
  await click(codexUiTranslator(locale)('enrichStart'))
  // A posted request is not yet a persisted, selectable V1 candidate.
  const writeLabel = codexUiTranslator(locale)('candidateWriteSelected', { count: 1 })
  await settled(() => {
    expect(host.textContent, host.querySelector('[role="alert"]')?.textContent).toContain(codexUiTranslator(locale)('candidateSuggestion'))
    expect([...host.querySelectorAll('button')].find(button => button.textContent?.trim() === writeLabel)?.disabled).toBe(false)
  }, 5_000)
  expect(posts).toHaveLength(1); expect(await db.codexEntries.count()).toBe(0); native(locale)
  const pending = await readPendingCodexExtractionCandidateV1({ scope: f.scope, categoryId: f.category.id!, worldGroupId: null, operation: 'enrich' })
  expect(pending).not.toBeNull()
  expect(pending!.candidate.plan.instructionLanguage).toEqual(await captureCodexInstructionLanguageV1(locale))
  nativeRequest(posts[0], formatCodexExtractionBaselineV1(pending!.candidate.plan.baseline, locale), locale)
  const before = { runs: await db.agentRuns.toArray(), events: await db.agentRunEvents.toArray(), artifacts: await db.agentRunArtifacts.toArray() }
  const next = locale === 'fr' ? 'de' : 'fr'
  await act(async () => { await changeLanguage(next) })
  expect({ runs: await db.agentRuns.toArray(), events: await db.agentRunEvents.toArray(), artifacts: await db.agentRunArtifacts.toArray() }).toEqual(before)
  expect(posts).toHaveLength(1); native(next)
  await click(codexUiTranslator(next)('candidateWriteSelected', { count: 1 }))
  await settled(() => expect(host.textContent, host.querySelector('[role="alert"]')?.textContent).toContain(codexUiTranslator(next)('extractWritten', { count: 1 })), 5_000)
  expect(await db.codexEntries.count()).toBe(1)
  const adopted = (await db.codexEntries.toArray())[0]
  expect(adopted.name).toBe('New crystal'); expect(adopted.origin).toBe('ai-created-suggestion')
  expect(JSON.parse(adopted.sourceEvidenceQuotes)).toEqual([])
  expect(JSON.parse(adopted.fields).rank).toBe('凡品'); expect(posts).toHaveLength(1)
})

it.each(SUPPORTED_LOCALES)('%s keeps the original V2 instruction language when display preference changes before the model response returns', async locale => {
  await act(async () => { await changeLanguage(locale) })
  const f = await fixture(), next = locale === 'fr' ? 'de' : 'fr'
  const respond = vi.mocked(fetch).getMockImplementation()!
  vi.mocked(fetch).mockImplementation(async (...args) => {
    const response = await respond(...args)
    await act(async () => { await changeLanguage(next) })
    return response
  })
  const generated = await generateCodexExtractionCandidateV2({ scope: f.scope, aiConfig: config,
    request: { categoryId: f.category.id!, worldGroupId: null, sourceText, supplementTags: true } })
  const read = await readCodexExtractionStateV2({ scope: f.scope, runId: generated.snapshot.run.id! })
  expect(read.materials.root.instructionLanguage).toEqual(await captureCodexInstructionLanguageV1(locale))
  expect(posts).toHaveLength(1); nativeRequest(posts[0], read.materials.baseline.rawText, locale)
  const before = { events: await db.agentRunEvents.toArray(), artifacts: await db.agentRunArtifacts.toArray() }
  const resumed = await resumeCodexExtractionCandidateV2({ scope: f.scope, runId: generated.snapshot.run.id!, aiConfig: config })
  expect(resumed.candidate).toEqual(generated.candidate)
  expect({ events: await db.agentRunEvents.toArray(), artifacts: await db.agentRunArtifacts.toArray() }).toEqual(before)
  expect(posts).toHaveLength(1); expect(await db.codexEntries.count()).toBe(0)
})
