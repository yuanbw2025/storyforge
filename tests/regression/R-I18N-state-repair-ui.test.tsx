import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest'
import { changeLanguage } from '../../src/i18n'
import { getProjectCopy } from '../../src/i18n/project-copy-browser'
import { stateFieldsFailureText, stateFieldsPresentationCause } from '../../src/i18n/state-card'
import { parseFields, inspectStateFields, type StateCard } from '../../src/lib/types/state-card'
import * as fields from '../../src/lib/types/state-card'
import StateCardRepair from '../../src/components/state/StateCardRepair'

const oldUrl = location.href, priorAct = Reflect.get(globalThis, 'IS_REACT_ACT_ENVIRONMENT')
let host: HTMLDivElement, root: ReturnType<typeof createRoot>
beforeAll(() => { Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true); history.replaceState(null, '', '/?i18nPreview=1'); vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') })) })
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.restoreAllMocks(); await changeLanguage('zh-CN') })
afterAll(() => { expect(fetch).not.toHaveBeenCalled(); vi.unstubAllGlobals(); history.replaceState(null, '', oldUrl); if (priorAct === undefined) Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT'); else Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', priorAct) })
const text = (key: Parameters<ReturnType<typeof getProjectCopy>['text']>[0]) => getProjectCopy().text(key)
async function button(key: Parameters<typeof text>[0]) { const node = [...host.querySelectorAll<HTMLButtonElement>('button')].find(node => node.textContent?.trim() === text(key).trim())!; expect(node).toBeDefined(); await act(async () => node.click()) }

it('keeps warning and save failures native across switches while retaining the exact repair draft, diagnostic and original callback payload', async () => {
  await changeLanguage('en'); host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  const card: StateCard = { id: 7, projectId: 1, category: 'character', entityName: '作者 {keep}', fields: '[{"key":2,"value":"作者原文"}]', createdAt: 1, updatedAt: 1 }
  const inspection = inspectStateFields(card.fields); expect(inspection.ok).toBe(false)
  if (inspection.ok) throw Error('EXPECTED_DAMAGED_FIXTURE')
  let failure: unknown; try { parseFields(card.fields) } catch (cause) { failure = cause }
  const diagnostic = (failure as Error).message, onSave = vi.fn(async () => undefined), original = JSON.stringify(card), parse = vi.spyOn(fields, 'parseFields')
  await act(async () => root.render(<StateCardRepair card={card} error={inspection.error} onSave={onSave}/>))
  const warning = host.querySelector('article > p')!, english = stateFieldsFailureText('en', failure)!
  expect(warning.textContent).toContain(english); expect(warning.textContent).not.toMatch(/\p{Script=Han}/u)
  const reads = parse.mock.calls.length
  await act(async () => { await changeLanguage('fr') })
  expect(warning.textContent).toContain(stateFieldsFailureText('fr', failure)); expect(parse).toHaveBeenCalledTimes(reads)
  await button('/source_a1b2425cfd2d8daa200e9c30'); await button('/source_4d7bfe71caf0f694a5d3ec9d')
  const draft = host.querySelector<HTMLTextAreaElement>('textarea')!; expect(draft.value).toBe(card.fields)
  await button('/source_9503d1165aca28c7f7ef0cd3')
  expect(onSave).not.toHaveBeenCalled(); expect(host.querySelector('[role="alert"]')!.textContent).toBe(stateFieldsFailureText('fr', failure))
  await act(async () => { await changeLanguage('de') })
  expect(host.querySelector('[role="alert"]')!.textContent).toBe(stateFieldsFailureText('de', failure)); expect(draft.isConnected).toBe(true); expect(draft.value).toBe(card.fields)
  const valid = '[{"key":"作者字段","value":"author 原文 {keep}"}]'
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(draft, valid); draft.dispatchEvent(new Event('input', { bubbles: true })) })
  await button('/source_9503d1165aca28c7f7ef0cd3'); expect(onSave).toHaveBeenCalledExactlyOnceWith(valid, card.fields)
  expect(JSON.stringify(card)).toBe(original); expect((failure as Error).message).toBe(diagnostic)
  const unknown = new Error('Original 外部诊断'); expect(stateFieldsPresentationCause(unknown)).toBe(unknown)
})
