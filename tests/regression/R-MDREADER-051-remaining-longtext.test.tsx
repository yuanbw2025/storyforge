import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { useCharacterStore } from '../../src/stores/character'
import { useChapterStore } from '../../src/stores/chapter'
import { useOutlineStore } from '../../src/stores/outline'
import { useNoteStore } from '../../src/stores/note'
import { useWorldGroupStore } from '../../src/stores/world-group'
import { flushPendingEditsV1, resetPendingEditCoordinatorForTestsV1 } from '../../src/lib/authoring/pending-edit-coordinator'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { AuthorRecordSaveScopeV1 } from '../../src/components/shared/AuthorRecordSaveScope'
import CharacterMinorPanel from '../../src/components/character/CharacterMinorPanel'
import ChapterAuthorNotes from '../../src/components/editor/ChapterAuthorNotes'
import NotePanel from '../../src/components/editor/NotePanel'

vi.mock('../../src/components/character/CharacterSupplementAction', () => ({ default: () => null }))
vi.mock('../../src/components/character/CharacterLifecycleAction', () => ({ default: () => null }))
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const raw = '# 原文标题\r\n\r\n**重点**：保留事实与尾空白。  '
let host: HTMLDivElement, root: ReturnType<typeof createRoot>
beforeEach(async () => {
  await db.delete(); await db.open(); resetPendingEditCoordinatorForTestsV1()
  useCharacterStore.setState({ characters: [], loadedScope: null })
  useChapterStore.setState({ chapters: [], currentChapter: null, loadedScope: null })
  useNoteStore.setState({ notes: [], loadedScope: null })
  useWorldGroupStore.setState({ groups: [], activeGroupId: null })
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('No model or external requests') }))
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove()
  expect(fetch).not.toHaveBeenCalled(); vi.restoreAllMocks(); vi.unstubAllGlobals()
  resetPendingEditCoordinatorForTestsV1(); await db.delete()
})
async function settle(check: () => boolean) {
  for (let i = 0; i < 60; i++) { await act(async () => { await new Promise(resolve => setTimeout(resolve, 5)) }); if (check()) return }
  expect(check()).toBe(true)
}
async function click(label: string) {
  const button = [...host.querySelectorAll('button')].find(node => node.textContent?.trim() === label)
  expect(button).toBeTruthy(); await act(async () => button!.click())
}

it.each(['minor-character', 'chapter-notes', 'work-note'] as const)('%s renders saved Markdown, preserves exact source, and keeps its existing owner writer', async kind => {
  const { project, scope } = await seedCurrentWorkspace()
  let read: () => Promise<unknown>, render: () => React.ReactElement, value: () => Promise<string | undefined>
  if (kind === 'minor-character') {
    const id = await useCharacterStore.getState().addCharacter({ projectId: scope.projectId, name: '# 字面姓名', roleWeight: 'secondary', moralAxis: 'neutral', orderAxis: 'neutral', shortDescription: raw,
      appearance: '', personality: '', background: '', motivation: '', abilities: '', relationships: '', arc: '' })
    await useCharacterStore.getState().loadAll(scope)
    read = () => db.characters.get(id); value = async () => (await db.characters.get(id))?.shortDescription
    render = () => <CharacterMinorPanel project={project} />
  } else if (kind === 'chapter-notes') {
    const node = await useOutlineStore.getState().addNode({ projectId: scope.projectId, parentId: null, type: 'chapter', title: '原章名', summary: '原章纲', order: 0 }, scope)
    const chapter = await useChapterStore.getState().getOrCreateByOutlineNode(scope.projectId, node, { title: '原章名', content: '<p>作者正文保持原样。</p>', notes: raw, wordCount: 10, status: 'draft', order: 0 })
    await useChapterStore.getState().loadAll(scope)
    read = () => db.chapters.get(chapter.id!); value = async () => (await db.chapters.get(chapter.id!))?.notes
    function ChapterHarness() {
      const current = useChapterStore(state => state.chapters.find(row => row.id === chapter.id)!)
      return <ChapterAuthorNotes chapter={current} sourceScope={scope} />
    }
    render = () => <ChapterHarness />
  } else {
    const id = await useNoteStore.getState().addNote(scope.projectId, raw, undefined, 'blue', scope)
    await useNoteStore.getState().loadAll(scope)
    read = () => db.notes.get(id); value = async () => (await db.notes.get(id))?.content
    render = () => <NotePanel projectId={scope.projectId} onClose={() => undefined} />
  }
  const before = await read()
  const mount = async () => act(async () => root.render(<AuthorRecordSaveScopeV1.Provider value={scope}>{render()}</AuthorRecordSaveScopeV1.Provider>))
  await mount(); await settle(() => host.querySelector('[data-markdown-read-view] h1')?.textContent === '原文标题')
  expect(host.querySelector('[data-markdown-read-view] strong')?.textContent).toBe('重点')
  await click('查看源码'); expect(host.querySelector('[data-markdown-source]')?.textContent).toBe(raw)
  expect(await read()).toEqual(before)
  await click('返回阅读'); await click('编辑源码')
  const area = host.querySelector('textarea')!
  expect(area.value).toBe(raw)
  const edited = '# 修订标题\n\n**重点**：中文尾字🌊  '
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(area, edited)
    area.dispatchEvent(new Event('input', { bubbles: true }))
    await flushPendingEditsV1()
  })
  expect(await value()).toBe(edited)
  await act(async () => area.dispatchEvent(new FocusEvent('focusout', { bubbles: true })))
  await settle(() => host.querySelector('[data-markdown-read-view] h1')?.textContent === '修订标题')
  const after = await read() as Record<string, unknown>, original = before as Record<string, unknown>
  for (const field of ['name', 'content', 'title', 'color', 'pinned', 'projectId', 'worldId', 'workId']) {
    if (field === 'content' && kind === 'work-note') continue
    expect(after[field]).toEqual(original[field])
  }
  await act(async () => root.unmount()); root = createRoot(host); await mount()
  await settle(() => host.querySelector('[data-markdown-read-view] h1')?.textContent === '修订标题')
  expect(await value()).toBe(edited)
})
