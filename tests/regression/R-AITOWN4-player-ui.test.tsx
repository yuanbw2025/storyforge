import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Dexie } from 'dexie'
import AiTownPanel from '../../src/components/ai-town/AiTownPanel'
import { db } from '../../src/lib/db/schema'
import { readProductRuntimeState, readProductRuntimeStateVersion } from '../../src/lib/product/runtime-api'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { useAiTownPlayerStore } from '../../src/stores/ai-town-player'
import { seedAiTownRuntimeFixture } from '../helpers/ai-town-runtime'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

async function waitFor(assertion: () => void | Promise<void>): Promise<void> {
  const started = Date.now(); let last: unknown
  while (Date.now() - started < 5_000) {
    try { await act(async () => { await assertion() }); return }
    catch (cause) { last = cause; await act(async () => { await new Promise(resolve => setTimeout(resolve, 10)) }) }
  }
  throw last
}

function button(host: ParentNode, label: string): HTMLButtonElement {
  const result = [...host.querySelectorAll('button')].find(item => item.textContent?.includes(label))
  if (!result) throw new Error(`找不到按钮:${label}`)
  return result
}

function deferred() {
  let resolve!: () => void
  const promise = new Promise<void>(done => { resolve = done })
  return { promise, resolve }
}

describe('R-AITOWN4 · AI 小镇真实玩家面', () => {
  let host: HTMLDivElement
  let root: ReturnType<typeof createRoot>

  beforeEach(async () => {
    localStorage.clear(); sessionStorage.clear(); await db.delete(); await db.open()
    useAIConfigStore.setState(current => ({ config: { ...current.config, apiKey: '' } }))
    useAiTownPlayerStore.setState({ selectedSessionId: null, error: '', generatingRunId: null, directorRunId: null })
    host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  })
  afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.restoreAllMocks() })
  afterAll(() => db.close())

  it('从冻结 Build 恢复地图，并经界面保存对话、关系记忆和时间推进', async () => {
    const seeded = await seedAiTownRuntimeFixture({ reverseInteractionProfiles: true })
    await act(async () => {
      root.render(createElement(AiTownPanel, {
        project: seeded.project,
        workspaceScope: seeded.scope,
        worldGroupId: null,
        initialSessionId: seeded.session.id!,
      }))
    })
    await waitFor(() => {
      expect(host.querySelector('[data-testid="ai-town-player"]')).not.toBeNull()
      expect(host.querySelector('[data-testid="ai-town-map"]')).not.toBeNull()
      expect(host.textContent).toContain('第 1 日 · 早上 · 晴朗')
      expect(host.textContent).toContain('修复旧茶屋')
    })
    await act(async () => { button(host, '林舟').click() })
    const textarea = host.querySelector<HTMLTextAreaElement>('textarea[placeholder*="林舟"]')!
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set?.call(textarea, '今天一起照看茶屋吧。')
      textarea.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: '今天一起照看茶屋吧。' }))
    })
    await act(async () => { button(host, '仅保存').click() })
    await waitFor(() => expect(host.textContent).toContain('今天一起照看茶屋吧。'))
    const state = await readProductRuntimeState(seeded.session.id!)
    const memories = state.town?.memories ?? []
    expect(memories[memories.length - 1]).toMatchObject({
      ownerResidentKey: 'town.resident.1', visibility: 'shared', salience: 45,
    })
    expect(state.town?.relationships['town.relationship.player.1'].evidenceSequences).toHaveLength(1)
    await act(async () => { button(host, '等待一个时段').click() })
    await waitFor(() => expect(host.textContent).toContain('第 1 日 · 上午'))
    const version = await readProductRuntimeStateVersion(seeded.session.id!)
    expect(version.sequence).toBeGreaterThan(3)
  }, 15_000)

  it('切换小镇后丢弃迟到的旧库读取，指定失效存档时保留当前作品的存档列表', async () => {
    const old = await seedAiTownRuntimeFixture()
    const own = await seedAiTownRuntimeFixture()
    await db.productRuntimeSessions.update(old.session.id!, { title: '旧作品私有旅程' })
    await db.productRuntimeSessions.update(own.session.id!, { title: '当前作品原生旅程' })
    const entered = deferred()
    const release = deferred()
    const where = db.productReleases.where.bind(db.productReleases)
    vi.spyOn(db.productReleases, 'where').mockImplementation(((index: string) => {
      const clause = where(index)
      if (index === 'projectId') {
        const equals = clause.equals.bind(clause)
        vi.spyOn(clause, 'equals').mockImplementation(value => {
          const collection = equals(value)
          if (value === old.scope.projectId) {
            const toArray = collection.toArray.bind(collection)
            vi.spyOn(collection, 'toArray').mockImplementation(thenShortcut => {
              entered.resolve()
              return Dexie.Promise.resolve(release.promise).then(() => toArray()).then(thenShortcut)
            })
          }
          return collection
        })
      }
      return clause
    }) as typeof db.productReleases.where)

    const readOld = useAiTownPlayerStore.getState().load(old.scope, null, old.session.id!)
    try {
      await entered.promise
      await act(async () => root.render(createElement(AiTownPanel, {
        project: own.project, workspaceScope: own.scope, worldGroupId: null, initialSessionId: own.session.id!,
      })))
      await waitFor(() => expect(host.textContent).toContain('当前作品原生旅程'))
      await act(async () => { release.resolve(); await readOld })
      const current = useAiTownPlayerStore.getState()
      expect(current).toMatchObject({ scope: own.scope, selectedSessionId: own.session.id, loading: false, error: '' })
      expect(current.sessions.map(session => session.id)).toEqual([own.session.id])
      expect(current.events.every(event => event.sessionId === own.session.id)).toBe(true)
      expect(host.textContent).not.toContain('旧作品私有旅程')

      await act(async () => useAiTownPlayerStore.getState().load(own.scope, null, old.session.id!))
      expect(useAiTownPlayerStore.getState()).toMatchObject({ scope: own.scope, selectedSessionId: null, events: [], error: '当前小镇没有这份存档。' })
      expect(host.querySelector('[data-testid="ai-town-map"]')).toBeNull()
      expect(host.textContent).toContain('当前作品原生旅程')
    } finally { release.resolve(); await readOld }
  }, 15_000)
})
