import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareProjectCopyLocale } from '../../src/i18n/project-copy'
import { ProjectCopyDiagnosticError } from '../../src/i18n/project-copy-value'
import { validateData } from '../../src/lib/extensions/schema'
import {afterEach, expect, it, vi} from 'vitest'
import {act, createElement, useState, useSyncExternalStore} from 'react'
import {createRoot} from 'react-dom/client'
import {createExtensionLanguageBridgeV1} from '../../src/lib/extensions/language'
import type {ExtensionContext} from '../../src/lib/extensions/types'

type Locale = ReturnType<ExtensionContext['i18n']['getLocale']>
it('reports schema errors in the selected language and preserves arbitrary field names', async () => {
  const field = '字段-{p0}'
  const schema = { type: 'object' as const, required: [field] }
  let error: unknown
  try { validateData(schema, {}) } catch (cause) { error = cause }
  if (!(error instanceof ProjectCopyDiagnosticError)) throw new Error('Missing schema diagnostic')
  expect(error.message).toBe(`$：缺少 ${field}`)
  for (const locale of SUPPORTED_LOCALES) {
    await prepareProjectCopyLocale(locale)
    const text = error.formatNative(locale)
    expect(text).toContain(field)
    if (locale !== 'zh-CN') expect(text.replace(field, '')).not.toMatch(/\p{Script=Han}|\/source_|\{p\d+\}/u)
  }
  expect(error.formatNative('en')).toContain(`Missing: ${field}`)
  expect(error.message).toBe(`$：缺少 ${field}`)
})

function fixture() {
  let locale: Locale = 'en', live = true
  const listeners = new Set<() => void>(), cleanups: Array<() => void> = [], reads = vi.fn()
  const bridge = createExtensionLanguageBridgeV1({
    getLocale: () => locale,
    subscribe: callback => {listeners.add(callback); return () => {listeners.delete(callback)}},
    getTranslator: selected => ({text: (key, params) => {reads(selected, key, params); return selected + ':' + (params?.name ?? '')}}),
    assertLive: () => {if (!live) throw Error('STOPPED')},
    onDispose: cleanup => {cleanups.push(cleanup)},
  })
  return {bridge, listeners, reads,
    change(value: Locale) {locale = value; for (const listener of [...listeners]) listener()},
    dispose() {live = false; for (const cleanup of cleanups) cleanup()},
  }
}
afterEach(() => vi.unstubAllGlobals())

it('reads all supported locale snapshots and fixed text through the same read-only host service', () => {
  const f = fixture(), params = Object.freeze({name: 'Author 原文 {keep} 😀'})
  expect(Object.isFrozen(f.bridge)).toBe(true)
  expect(Object.keys(f.bridge).sort()).toEqual(['getLocale', 'subscribe', 'text'])
  for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    f.change(locale)
    expect(f.bridge.getLocale()).toBe(locale)
    expect(f.bridge.text('/source_test', params)).toBe(locale + ':' + params.name)
    expect(f.reads).toHaveBeenLastCalledWith(locale, '/source_test', params)
  }
  expect(params.name).toBe('Author 原文 {keep} 😀')
})

it('isolates plugin observers, removes released subscriptions and stops all reads on disposal', () => {
  const f = fixture(), normal = vi.fn(), stopped = vi.fn()
  f.bridge.subscribe(() => {throw Error('PLUGIN_OBSERVER_FAILURE')})
  f.bridge.subscribe(normal)
  const unsubscribe = f.bridge.subscribe(stopped)
  expect(() => f.change('de')).not.toThrow(); expect(normal).toHaveBeenCalledTimes(1)
  unsubscribe(); unsubscribe(); expect(f.listeners.size).toBe(2)
  f.change('fr'); expect(stopped).toHaveBeenCalledTimes(1)
  f.dispose(); expect(f.listeners.size).toBe(0)
  f.change('es'); expect(normal).toHaveBeenCalledTimes(2)
  expect(() => f.bridge.getLocale()).toThrow('STOPPED')
  expect(() => f.bridge.text('/source_test')).toThrow('STOPPED')
  expect(() => f.bridge.subscribe(() => {})).toThrow('STOPPED')
})

it('updates the existing React view in place while retaining input and avoiding activation or data calls', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const f = fixture(), host = document.createElement('div'), root = createRoot(host), mounts = vi.fn()
  let setAuthor: ((value: string) => void) | undefined
  function View() {
    useSyncExternalStore(f.bridge.subscribe, f.bridge.getLocale, f.bridge.getLocale)
    const [author, setValue] = useState(() => {mounts(); return 'Author 原文'})
    setAuthor = setValue
    return createElement('label', {}, f.bridge.text('/source_test', {name: author}), createElement('input', {value: author, readOnly: true}))
  }
  try {
    await act(async () => root.render(createElement(View)))
    const input = host.querySelector('input')!
    await act(async () => setAuthor!('Uncommitted français 原文 {keep}'))
    await act(async () => f.change('de'))
    expect(host.textContent).toBe('de:Uncommitted français 原文 {keep}')
    expect(host.querySelector('input')).toBe(input)
    expect(input.value).toBe('Uncommitted français 原文 {keep}')
    expect(mounts).toHaveBeenCalledTimes(1)
  } finally {await act(async () => root.unmount()); f.dispose()}
  expect(f.listeners.size).toBe(0)
})
