import { act, forwardRef, useImperativeHandle } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { changeLanguage } from '../../src/i18n'
import { getProjectCopy } from '../../src/i18n/project-copy-browser'
import RelationGraph from '../../src/components/relations/RelationGraph'
import KnowledgeLedgerPanel from '../../src/components/facts/KnowledgeLedgerPanel'
import { useKnowledgeLedgerStore } from '../../src/stores/knowledge-ledger'
import type { Character, CharacterRelation, Project } from '../../src/lib/types'

const graph = vi.hoisted(() => ({ data: undefined as any, draw: undefined as any }))
vi.mock('react-force-graph-2d', () => ({ default: forwardRef((props: any, ref) => {
  graph.data = props.graphData; graph.draw = props.linkCanvasObject
  useImperativeHandle(ref, () => ({ zoomToFit: vi.fn() }))
  return <div data-testid="graph">{props.graphData.links.map((link: any, index: number) => <span key={index}>{link.label}</span>)}</div>
}) }))
const author = '作者 Original {keep} 😀', initial = useKnowledgeLedgerStore.getState(), oldUrl = location.href
const priorAct = Reflect.get(globalThis, 'IS_REACT_ACT_ENVIRONMENT')
let host: HTMLDivElement, root: ReturnType<typeof createRoot>
beforeAll(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  history.replaceState(null, '', '/?i18nPreview=1')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') }))
})
beforeEach(async () => {
  await changeLanguage('en'); host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove(); useKnowledgeLedgerStore.setState(initial, true)
  await changeLanguage('zh-CN'); vi.restoreAllMocks()
})
afterAll(() => {
  expect(fetch).not.toHaveBeenCalled(); vi.unstubAllGlobals(); history.replaceState(null, '', oldUrl)
  if (priorAct === undefined) Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT'); else Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', priorAct)
})
const copy = (key: Parameters<ReturnType<typeof getProjectCopy>['text']>[0]) => getProjectCopy().text(key)

it('refreshes graph captions in place while retaining graph identities, simulation positions and author labels', async () => {
  const characters = [1, 2].map(id => ({ id, name: author + id, roleWeight: 'main', orderAxis: 'lawful', moralAxis: 'good' })) as Character[]
  const relations = [{ fromCharacterId: 1, toCharacterId: 2, relationType: 'friend', isBidirectional: true },
    { fromCharacterId: 2, toCharacterId: 1, relationType: 'other', label: author, isBidirectional: false }] as CharacterRelation[]
  const original = JSON.stringify({ characters, relations })
  await act(async () => root.render(<RelationGraph characters={characters} relations={relations}/>))
  const data = graph.data, draw = graph.draw, node = data.nodes[0]
  node.x = 42; node.y = 17
  expect(host.querySelector('[data-testid="graph"]')!.textContent).toBe(copy('/source_677aad1a0ee44cd64f798872') + author)
  await act(async () => { await changeLanguage('fr') })
  expect(graph.data).toBe(data); expect(graph.data.nodes[0]).toBe(node); expect(node).toMatchObject({ x: 42, y: 17 })
  expect(graph.draw).not.toBe(draw)
  expect(host.querySelector('[data-testid="graph"]')!.textContent).toBe(copy('/source_677aad1a0ee44cd64f798872') + author)
  expect(JSON.stringify({ characters, relations })).toBe(original)
})

it('switches knowledge labels and choices without changing machine values, current input or repeating reads', async () => {
  const load = vi.fn(async () => {}), characters = [{ id: 7, name: author }] as Character[]
  useKnowledgeLedgerStore.setState({ events: [], characters, chapters: [], loading: false, load })
  const project = { id: 1 } as Project, original = JSON.stringify(characters)
  await act(async () => root.render(<KnowledgeLedgerPanel project={project} onShowFacts={vi.fn()}/>))
  const selects = host.querySelectorAll<HTMLSelectElement>('select'), action = selects[1]
  expect([...action.options].map(option => option.value)).toEqual(['learn', 'mislearn', 'forget', 'correct'])
  await act(async () => { action.value = 'mislearn'; action.dispatchEvent(new Event('change', { bubbles: true })) })
  const input = host.querySelector<HTMLInputElement>('input')!
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, author); input.dispatchEvent(new Event('input', { bubbles: true })) })
  expect(load).toHaveBeenCalledTimes(1)
  await act(async () => { await changeLanguage('de') })
  expect(action.isConnected).toBe(true); expect(action.value).toBe('mislearn'); expect(input.isConnected).toBe(true); expect(input.value).toBe(author)
  expect([...action.options].map(option => option.value)).toEqual(['learn', 'mislearn', 'forget', 'correct'])
  expect(action.options[1].textContent).toBe(copy('/source_0361b164e5ea4477d5cd761e'))
  expect(host.textContent).toContain(author); expect(load).toHaveBeenCalledTimes(1); expect(JSON.stringify(characters)).toBe(original)
})
