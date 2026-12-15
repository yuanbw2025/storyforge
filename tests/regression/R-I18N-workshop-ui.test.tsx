import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import fs from 'node:fs'
import ts from 'typescript'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import { setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { WorkshopUiErrorV1, workshopUiTranslatorV1 } from '../../src/i18n/outline-workshop-ui-source'
import { workshopIssuePresentationV1, workshopAdvisoryCategoryV1, workshopAdoptionFailureCauseV1 } from '../../src/i18n/outline-workshop-ui'
import { evaluateWorkshopQuality, confirmWorkshopArtifact, OUTLINE_WORKSHOP_STAGES } from '../../src/lib/outline/workshop'
import { withWorkshopIssuePresentationV1 } from '../../src/lib/outline/workshop-presentation'
import { adoptChapterOutlineWorkshopResult } from '../../src/lib/outline/adopt-workshop'
import { workshopQualityFixture } from '../fixtures/i18n/workshop-quality-fixture'
import legacy from '../fixtures/i18n/workshop-quality-legacy-v1.json'
import WorkshopQualityFeedback from '../../src/components/outline/WorkshopQualityFeedback'
import PromptPreviewGate from '../../src/components/shared/PromptPreviewGate'

prepareLanguageSwitches()

const adoption = vi.hoisted(() => ({ result: { written: [] as unknown[], typeErrors: [] as { field: string }[], fkErrors: [] as { field: string }[], skipped: [] as { reason: string }[] } }))
vi.mock('../../src/lib/registry/adopt', () => ({ adopt: vi.fn(async () => adoption.result) }))
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const mounts: { root: Root; host: HTMLDivElement }[] = []
async function mount(element: ReturnType<typeof createElement>) {
  const host = document.createElement('div'), root = createRoot(host); document.body.append(host); mounts.push({ root, host })
  await act(async () => root.render(element)); return host
}
function primary(host: HTMLElement) {
  const clone = host.cloneNode(true) as HTMLElement
  clone.querySelectorAll('[data-i18n-original-content], [data-i18n-original-diagnostic]').forEach(node => node.remove())
  return clone.textContent ?? ''
}
beforeEach(() => { vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN') })
afterEach(async () => { while (mounts.length) { const m = mounts.pop()!; await act(async () => m.root.unmount()); m.host.remove() } setLang('zh-CN'); vi.unstubAllEnvs() })

it('retains actual pre-edit quality results, plain serialized issue shapes and all old confirmation failures', () => {
  const quality = evaluateWorkshopQuality(workshopQualityFixture())
  expect(JSON.parse(JSON.stringify(quality))).toEqual(legacy.evaluation)
  expect(Object.keys(quality.gate.issues[0])).toEqual(['code', 'message'])
  const errors = OUTLINE_WORKSHOP_STAGES.slice(1).map(stage => { try { confirmWorkshopArtifact({}, stage, 'x') } catch (e) { return (e as Error).message } })
  try { confirmWorkshopArtifact({}, 'scan', '') } catch (e) { errors.push((e as Error).message) }
  expect(errors).toEqual(legacy.errors)
  const error = new WorkshopUiErrorV1('errorIdentity')
  expect(error.message).toBe('章节身份缺失。'); expect(error.name).toBe('Error'); expect(Object.keys(error)).toEqual([]); expect(JSON.stringify(error)).toBe('{}')
})

it.each(SUPPORTED_LOCALES)('%s displays owned quality framing while preserving original evidence and model advice', async locale => {
  setLang(locale)
  const quality = evaluateWorkshopQuality(workshopQualityFixture()), frozen = JSON.stringify(quality)
  const host = await mount(createElement(WorkshopQualityFeedback, { quality }))
  if (locale !== 'zh-CN') expect(primary(host)).not.toMatch(/\p{Script=Han}/u)
  expect(host.textContent).toContain('林舟'); expect(host.textContent).toContain('作者保留的原因'); expect(host.textContent).toContain('作者保留的建议')
  expect(host.querySelectorAll('li')).toHaveLength(4)
  expect(host.querySelector('[data-i18n-original-diagnostic]')).toBeNull()
  expect(quality.gate.status).toBe('blocked')
  await act(async () => setLang(locale === 'es' ? 'en' : 'es'))
  expect(primary(host)).not.toMatch(/\p{Script=Han}/u)
  expect(JSON.stringify(quality)).toBe(frozen)
})

it.each(SUPPORTED_LOCALES)('%s never guesses system identity from matching raw messages or authored category text', async locale => {
  const quality = evaluateWorkshopQuality(workshopQualityFixture()), original = quality.gate.issues[0]
  const cloned = structuredClone(original), unknown = workshopIssuePresentationV1(locale, cloned)
  expect(unknown.diagnostic).toBe(original.message)
  expect(unknown.parts.map(part => part.text).join('')).toBe(workshopUiTranslatorV1(locale)('issueUnknown'))
  original.message += ' changed'
  expect(workshopIssuePresentationV1(locale, original).diagnostic).toBe(original.message)
  const source = workshopQualityFixture(), raw = JSON.parse(source.raw); raw.advisories[0].category = '其它'; source.raw = JSON.stringify(raw)
  const authored = evaluateWorkshopQuality(source).advisories[0]
  expect(workshopAdvisoryCategoryV1(locale, authored)).toBe('其它')
  expect(workshopAdvisoryCategoryV1(locale, quality.advisories[0])).toBe(workshopUiTranslatorV1(locale)('other'))
})

it.each(SUPPORTED_LOCALES)('%s renders mistaken knowledge and missing evidence without changing either gate', async locale => {
  const fixture = workshopQualityFixture()
  fixture.cognition.projected = [{ characterId: 1, characterName: '林舟', knowledgeKey: 'door-code', statement: '密门密码', state: 'mistaken', belief: '错误记忆', evidence: [] }]
  const quality = evaluateWorkshopQuality(fixture)
  quality.gate.issues.push(withWorkshopIssuePresentationV1({ code: 'evidence-missing', message: '校验证据尚未准备完成。' }, { kind: 'evidence' }))
  setLang(locale)
  const host = await mount(createElement(WorkshopQualityFeedback, { quality }))
  if (locale !== 'zh-CN') expect(primary(host)).not.toMatch(/\p{Script=Han}/u)
  expect(quality.gate.status).toBe('blocked'); expect(host.textContent).toContain(workshopUiTranslatorV1(locale)('errorEvidence'))
})

it.each(SUPPORTED_LOCALES)('%s localizes finite adoption failures without adding serialized result fields', async locale => {
  const base = { projectId: 1, outlineNodeId: 2, chapterSummary: 'Author summary', validCharacterIds: new Set<number>(), validForeshadowIds: new Set<number>() }
  const valid = JSON.stringify({ scenes: [{ title: 'Author scene', summary: 'Author scene summary', location: '', conflict: '', pace: 'medium', characterIds: [], estimatedWords: 1200 }] })
  const scenarios = [
    { raw: 'bad', reason: '无法解析场景卡 JSON' }, { raw: '{"scenes":[]}', reason: '没有可采纳的场景' },
    { raw: valid, reason: 'scenes 类型错误', types: [{ field: 'scenes' }] },
    { raw: valid, reason: 'characterIds 引用失效', refs: [{ field: 'characterIds' }] },
    { raw: valid, reason: '写入未生效' }, { raw: valid, reason: '未知底层原因', skipped: [{ reason: '未知底层原因' }] },
  ]
  for (const scenario of scenarios) {
    adoption.result = { written: [], typeErrors: scenario.types ?? [], fkErrors: scenario.refs ?? [], skipped: scenario.skipped ?? [] }
    const result = await adoptChapterOutlineWorkshopResult({ ...base, raw: scenario.raw })
    expect(result).toEqual({ ok: false, sceneCount: 0, prohibitionCount: 0, reason: scenario.reason })
    const cause = workshopAdoptionFailureCauseV1(result)
    expect(cause).toBeInstanceOf(WorkshopUiErrorV1)
    if (locale !== 'zh-CN') expect((cause as WorkshopUiErrorV1).formatNative(locale)).not.toMatch(/\p{Script=Han}/u)
    expect(Object.keys(result)).toEqual(['ok', 'sceneCount', 'prohibitionCount', 'reason'])
    expect(workshopAdoptionFailureCauseV1(structuredClone(result))).toBe(scenario.reason)
  }
})

it.each(SUPPORTED_LOCALES)('%s keeps message drafts, focus and IME identity while all preview labels switch', async locale => {
  setLang(locale)
  const original = [{ role: 'system' as const, content: '冻结的系统原文' }, { role: 'assistant' as const, content: '原有上下文' }, { role: 'user' as const, content: '作者原文' }], onConfirm = vi.fn()
  const host = await mount(createElement(PromptPreviewGate, { messages: original, onBack: vi.fn(), onConfirm, backAction: 'cancel' }))
  const input = host.querySelector('textarea')!; input.focus()
  await act(async () => {
    input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(input, '作者未保存的修改')
    input.dispatchEvent(new Event('input', { bubbles: true }))
    setLang(locale === 'es' ? 'en' : 'es')
  })
  expect(host.querySelector('textarea')).toBe(input); expect(document.activeElement).toBe(input); expect(input.value).toBe('作者未保存的修改')
  expect(primary(host)).not.toMatch(/\p{Script=Han}/u)
  await act(async () => input.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true })))
  const send = Array.from(host.querySelectorAll('button')).find(button => button.textContent?.trim() === workshopUiTranslatorV1(locale === 'es' ? 'en' : 'es')('previewSend'))!
  await act(async () => send.click())
  expect(onConfirm.mock.calls[0][0][0].content).toBe('作者未保存的修改'); expect(original[0].content).toBe('冻结的系统原文')
})

it('contains no hard-coded visible UI or raw error rendering in the migrated workshop/preview components', () => {
  function violations(text: string) {
    const source = ts.createSourceFile('ui.tsx', text, ts.ScriptTarget.ES2020, true, ts.ScriptKind.TSX), found: string[] = []
    const visible = new Set(['aria-label', 'title', 'placeholder', 'backLabel'])
    function visit(node: ts.Node) {
      if (ts.isJsxText(node) && /\p{L}/u.test(node.text.trim())) found.push(node.text)
      if (ts.isJsxAttribute(node) && visible.has(node.name.getText(source)) && node.initializer && ts.isStringLiteral(node.initializer) && /\p{L}/u.test(node.initializer.text)) found.push(node.initializer.text)
      if (ts.isJsxExpression(node) && node.expression && /\.message\b/.test(node.expression.getText(source))) found.push(node.expression.getText(source))
      ts.forEachChild(node, visit)
    }
    visit(source); return found
  }
  for (const file of ['src/components/outline/ChapterOutlineWorkshop.tsx', 'src/components/outline/WorkshopQualityFeedback.tsx', 'src/components/shared/PromptPreviewGate.tsx']) expect(violations(fs.readFileSync(file, 'utf8')), file).toEqual([])
  expect(violations('<button>Save</button>')).not.toEqual([])
  expect(violations('<textarea placeholder="Write here"/>')).not.toEqual([])
  expect(violations('<div>{failure.message}</div>')).not.toEqual([])
})
