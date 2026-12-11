import fs from 'node:fs'
import path from 'node:path'
import {afterEach, expect, it, vi} from 'vitest'
import {act, createElement, type ComponentType} from 'react'
import {createRoot} from 'react-dom/client'
import notes from '../../examples/plugins/writing-notes/src/index'
import research from '../../examples/plugins/research-desk/src/index'
import ideas from '../../examples/plugins/idea-cards/src/index'
import flow from '../../examples/plugins/plot-flow/src/index'
import tools from '../../examples/plugins/tool-desk/src/index'
import rules from '../../examples/plugins/harbor-rules/src/index'
import timeline from '../../examples/plugins/world-timeline/src/index'
import festivals from '../../examples/plugins/world-festivals/src/index'
import board from '../../examples/plugins/story-board/src/index'
import {createProjectCopyService} from '../../src/i18n/project-copy-core.mjs'
import {createExtensionLanguageBridgeV1} from '../../src/lib/extensions/language'
import type {ExtensionContext} from '../../src/lib/extensions/types'

type Locale = ReturnType<ExtensionContext['i18n']['getLocale']>
const read = (name: string) => JSON.parse(fs.readFileSync(path.resolve(name), 'utf8'))
const locales = ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const
afterEach(() => vi.unstubAllGlobals())

it('switches the nine shipped views in place using real resources and preserves author values and one-shot actions', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const copy = createProjectCopyService(read('src/i18n/project-copy/catalog.json'), async (locale, bucket) => read(`src/i18n/project-copy/${locale}/${bucket}.json`))
  await copy.prepare('en')
  let locale: Locale = 'en'
  const observers = new Set<() => void>(), cleanups: Array<() => void> = [], views = new Map<string, ComponentType>()
  const author = 'Auteur 原文 {keep} 😀', changed = 'Uncommitted français 中文 {keep}'
  const list = vi.fn(async (schema: string) => [{key: 'author-record', schemaId: schema, revision: 4,
    payload: schema === 'festival' ? {name: author, summary: author, customs: author, season: author, layout: 'cards'}
      : schema === 'idea' ? {title: author, premise: author, turn: author} : {text: author}}])
  const put = vi.fn(async (input: {key: string; schemaId: string; payload: unknown; expectedRevision: number | null}) => ({...input, revision: 5}))
  const history = vi.fn(async () => [{id: 1, title: author, time: author, description: author}])
  const propose = vi.fn(), review = vi.fn(), openFlow = vi.fn(), openTool = vi.fn(), install = vi.fn(), publish = vi.fn()
  const fetch = vi.fn(async () => null)
  const i18n = createExtensionLanguageBridgeV1({getLocale: () => locale,
    subscribe: observer => {observers.add(observer); return () => {observers.delete(observer)}},
    getTranslator: selected => copy.translator(selected), assertLive() {}, onDispose: cleanup => {cleanups.push(cleanup)},
  })
  const ctx = {i18n, ui: {registerView: (id: string, view: ComponentType) => {views.set(id, view)}},
    data: {list, put}, domain: {history: {list: history}}, services: {call: async (_id: string, _method: string, input: unknown) => input},
    ai: {propose, openReview: review}, flows: {open: openFlow}, tools: {open: openTool}, rules: {install}, world: {publish}, network: {fetch},
  } as unknown as ExtensionContext
  for (const definition of [notes, research, ideas, flow, tools, rules, timeline, festivals, board]) definition.activate(ctx)
  const host = document.createElement('div'), root = createRoot(host)
  document.body.append(host)
  const area = (id: string) => host.querySelector(`[data-view="${id}"]`)!
  const button = (id: string, key: `/source_${string}`) => [...area(id).querySelectorAll('button')].find(node => node.textContent === i18n.text(key))!
  async function edit(input: HTMLInputElement | HTMLTextAreaElement, value: string) {
    await act(async () => {
      const prototype = input instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype
      Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(input, value)
      input.dispatchEvent(new Event('input', {bubbles: true}))
    })
  }
  const headings = {notes: '/source_91c0c39dab4b1bd5a10816a4', research: '/source_97b76fe1f88e8aa299e0c3c4',
    ideas: '/source_9ba0bdc45805a386f694a163', flow: '/source_16955ec88539d972fd1f821e', tools: '/source_35a27c066d19280c728bfcc5',
    rules: '/source_c3353d890a844806a8ddf7ef', timeline: '/source_c33a2f55ae37e0ef62ff1b83',
    festivals: '/source_e7dc411e64876e32b48d448b', board: '/source_ef31175860ec475f1394a3bc'} as const
  try {
    await act(async () => root.render(createElement('main', {}, [...views].map(([id, View]) => createElement('div', {key: id, 'data-view': id}, createElement(View))))))
    expect(views.size).toBe(9)
    const noteInput = area('notes').querySelector('textarea')!, toolInput = area('tools').querySelector('input')!, festivalInput = area('festivals').querySelector('textarea')!
    expect(noteInput.value).toBe(author)
    expect(toolInput.value).toBe(copy.translator('en').text('/source_c499ec83c91d203a288b63f3'))
    await edit(noteInput, changed)
    await act(async () => button('notes', '/source_b29051d6c3f8caa417352226').click())
    expect(put).toHaveBeenLastCalledWith({key: 'main', schemaId: 'note', payload: {text: changed}, expectedRevision: 4})
    expect(area('notes').querySelector('[role="status"]')!.textContent).toBe(i18n.text('/source_33b0e536c6c9bf315963084c'))
    await edit(noteInput, changed + ' unsaved')
    await edit(toolInput, changed)
    await edit(festivalInput, changed)
    const query = area('research').querySelector('input')!
    await edit(query, changed)
    await act(async () => button('research', '/source_bf2f3471c073e0741023882b').click())
    expect(fetch).toHaveBeenCalledExactlyOnceWith(`https://en.wikipedia.org/w/api.php?action=opensearch&format=json&origin=*&limit=6&search=${encodeURIComponent(changed)}`)
    const reads = {list: list.mock.calls.length, history: history.mock.calls.length}
    for (const selected of locales) {
      await copy.prepare(selected)
      await act(async () => {locale = selected; for (const observer of [...observers]) observer()})
      for (const [id, key] of Object.entries(headings)) expect(area(id).querySelector('h3')!.textContent).toBe(i18n.text(key))
      expect(area('notes').querySelector('textarea')).toBe(noteInput)
      expect(noteInput.value).toBe(changed + ' unsaved')
      expect(toolInput.value).toBe(changed)
      expect(festivalInput.value).toBe(changed)
      expect(query.value).toBe(changed)
      expect(area('notes').querySelector('[role="status"]')!.textContent).toBe(i18n.text('/source_33b0e536c6c9bf315963084c'))
      expect(area('research').querySelector('[role="status"]')!.textContent).toBe(i18n.text('/source_e45442b32f9dacb8f2e63100'))
      expect(area('board').textContent).toContain(author)
      expect(area('festivals').querySelector('h4')!.textContent).toBe(author)
    }
    expect(list).toHaveBeenCalledTimes(reads.list); expect(history).toHaveBeenCalledTimes(reads.history)
    expect(put).toHaveBeenCalledTimes(1); expect(fetch).toHaveBeenCalledTimes(1)
    await act(async () => {
      button('ideas', '/source_f6b8a6487e40fc50c9e9763c').click()
      button('timeline', '/source_52a121ee787d9b83fd449195').click()
      button('board', '/source_de1a0e2be686dcfbaf1fe937').click()
      button('flow', '/source_0ac919787dbebfa1aa4668a6').click()
      button('tools', '/source_fd5900eabf52b0b6b6c91b3f').click()
      button('rules', '/source_703406036a273a707d3e9291').click()
    })
    expect(propose).toHaveBeenCalledExactlyOnceWith('brainstorm', expect.stringMatching(/^idea_\d+$/), i18n.text('/source_5f60f2484610521f8c6cacd7'))
    expect(review.mock.calls).toEqual([['history', i18n.text('/source_7fd41f18e7507e41f0ad1b1f')], ['timeline', i18n.text('/source_5c7077475b13f933f3f154d7')]])
    expect(openFlow).toHaveBeenCalledExactlyOnceWith('conflict-to-plot')
    expect(openTool).toHaveBeenCalledExactlyOnceWith('local', 'lookup', {query: changed})
    expect(install).toHaveBeenCalledExactlyOnceWith('harbor')
    expect(publish).not.toHaveBeenCalled()
  } finally {
    await act(async () => root.unmount()); host.remove(); for (const cleanup of cleanups) cleanup()
  }
  expect(observers.size).toBe(0)
})
