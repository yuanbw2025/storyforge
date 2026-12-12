import { assertProductRuntimeIntegerV1 } from '../../src/lib/product/runtime-values'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { changeLanguage, setLang } from '../../src/i18n'
import { ProjectCopyError } from '../../src/i18n/project-copy-value'
import { preserveProjectUiMessage, renderProjectUiMessage } from '../../src/i18n/project-message-state'
import { createInitialInteractionState, parseInteractionState } from '../../src/lib/character-interaction/runtime'
import { assertTtrpgAction, assertTtrpgScene } from '../../src/lib/ttrpg/runtime-state'
import { parseAuthoringGraph } from '../../src/lib/node-authoring/graph-codec'
import { emptyAuthoringGraph } from '../../src/lib/node-authoring/contracts'

const author = 'Author 原文 {keep} 😀', originalUrl = location.href
beforeEach(async () => {
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') }))
  history.replaceState(null, '', '/?i18nPreview=1'); await changeLanguage('en')
})
afterEach(() => {
  expect(fetch).not.toHaveBeenCalled(); vi.unstubAllGlobals(); setLang('zh-CN'); history.replaceState(null, '', originalUrl)
})
function failure(run: () => unknown): ProjectCopyError {
  try { run() } catch (error) { expect(error).toBeInstanceOf(ProjectCopyError); return error as ProjectCopyError }
  throw Error('EXPECTED_DIAGNOSTIC')
}

it('renders a retained character field rejection natively and switches its language without parsing again or changing original diagnostics', async () => {
  const input = createInitialInteractionState({ profiles: [], sceneTemplates: [] })
  input.profiles.push({ participantKey: 'actor.one', characterKey: 'character.one', name: '', roleLabel: author, voiceRules: author, maxMemoryEntries: 8 })
  const original = JSON.stringify(input), error = failure(() => parseInteractionState(input)), raw = error.message
  expect(raw).toBe('互动角色名称无效。'); expect(JSON.stringify(error)).toBe('{}')
  const display = renderProjectUiMessage(preserveProjectUiMessage(error, raw)), english = display()
  expect(english).not.toMatch(/\p{Script=Han}/u)
  await changeLanguage('de'); expect(display()).not.toBe(english); expect(display()).not.toMatch(/\p{Script=Han}/u)
  expect(error.message).toBe(raw); expect(JSON.stringify(input)).toBe(original)
})

it('retains arbitrary author language in valid runtime profiles and scene values while exact-key failures use translated labels', () => {
  const state = createInitialInteractionState({ profiles: [], sceneTemplates: [] })
  state.profiles.push({ participantKey: 'actor.one', characterKey: 'character.one', name: author, roleLabel: author, voiceRules: author, maxMemoryEntries: 8 })
  const raw = JSON.stringify(state)
  expect(parseInteractionState(state)).toEqual(state); expect(JSON.stringify(state)).toBe(raw)
  const scene = { sceneId: 'scene-1', sceneKey: 'scene.one', title: author, description: author, locationKey: null, status: 'active' }
  expect(assertTtrpgScene(scene)).toEqual(scene)
  const invalid = { ...scene, extra: author }, before = JSON.stringify(invalid), error = failure(() => assertTtrpgScene(invalid))
  expect(error.message).toBe('跑团场景 字段不精确：description, extra, locationKey, sceneId, sceneKey, status, title')
  expect(error.formatNative('en')).not.toMatch(/\p{Script=Han}/u)
  expect(error.formatNative('en')).toContain('extra'); expect(JSON.stringify(invalid)).toBe(before)
})

it('keeps graph identity and empty output while translating an invalid root label', () => {
  const error = failure(() => parseAuthoringGraph('[]')), raw = error.message
  expect(raw).toBe('节点图 必须是对象。'); expect(error.formatNative('en')).not.toMatch(/\p{Script=Han}/u)
  const graph = emptyAuthoringGraph(), original = JSON.stringify(graph)
  expect(parseAuthoringGraph(original)).toEqual(graph); expect(JSON.stringify(graph)).toBe(original)
  expect(error.message).toBe(raw)
})


it('keeps nested runtime integer diagnostics native without revalidating or changing author values', async () => {
  const input = { eventSequence: 0, actorKey: author, text: author }, snapshot = JSON.stringify(input)
  const validate = vi.fn(() => assertTtrpgAction(input)), error = failure(validate), raw = error.message
  expect(raw).toBe('跑团动作事件序号 必须是 1..9007199254740991 的整数。')
  const display = renderProjectUiMessage(preserveProjectUiMessage(error, raw)), english = display()
  expect(english).not.toMatch(/\p{Script=Han}/u)
  expect(english).toContain('9007199254740991')
  await changeLanguage('de')
  expect(display()).not.toBe(english); expect(display()).not.toMatch(/\p{Script=Han}/u)
  expect(validate).toHaveBeenCalledOnce(); expect(error.message).toBe(raw); expect(JSON.stringify(input)).toBe(snapshot)
  const custom = failure(() => assertProductRuntimeIntegerV1(1.5, author, 1, 2))
  expect(custom.formatNative('en')).toContain(author)
  expect(custom.message).toBe(`${author} 必须是 1..2 的整数。`)
  for (const invalid of [NaN, Infinity, 1.5, '2', null]) expect(() => assertProductRuntimeIntegerV1(invalid, 'field.value', 1, 3)).toThrow()
  expect(assertProductRuntimeIntegerV1(2, 'field.value', 1, 3)).toBe(2)
})
