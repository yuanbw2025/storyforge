import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import PromptRunPanel from '../../src/components/shared/PromptRunPanel'
import { DialogProvider } from '../../src/components/shared/Dialog'
import { ToastProvider } from '../../src/components/shared/Toast'
import { usePromptStore } from '../../src/stores/prompt'
import { db } from '../../src/lib/db/schema'
import type { PromptTemplate } from '../../src/lib/types/prompt'

let root: Root, host: HTMLDivElement
const originalInit = usePromptStore.getState().init
const props = { moduleKey: 'worldview.dimension' as const, parameterValues: {}, onParamChange: vi.fn(),
  systemOverride: null, onSystemOverrideChange: vi.fn(), userOverride: null, onUserOverrideChange: vi.fn() }
const author: PromptTemplate = { name: '作者自己的世界设定模板', moduleKey: 'worldview.dimension',
  scope: 'user', promptType: 'worldview', systemPrompt: '作者原提示词', userPromptTemplate: '{{content}}',
  description: '', variables: ['content'], isActive: true, createdAt: 1, updatedAt: 1 }
async function mount(children: React.ReactNode) {
  await act(async () => root.render(<DialogProvider><ToastProvider>{children}</ToastProvider></DialogProvider>))
}
async function ready() {
  await act(async () => { await vi.waitFor(() => expect(usePromptStore.getState().loaded).toBe(true)) })
}
beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  await db.delete(); await db.open()
  usePromptStore.setState({ templates: [], loaded: false, init: originalInit })
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove()
  vi.restoreAllMocks(); vi.unstubAllGlobals(); await db.delete()
})

describe('Prompt panel initialization after a hot update', () => {
  it('reloads persisted templates once for concurrent panels and preserves the active author template', async () => {
    const id = await db.promptTemplates.add(author)
    const init = vi.spyOn(usePromptStore.getState(), 'init')
    await mount(<><PromptRunPanel {...props} /><PromptRunPanel {...props} /></>)
    expect(host.textContent).not.toContain('找不到')
    await ready()
    expect(init).toHaveBeenCalledOnce()
    expect(host.textContent).toContain(author.name)
    expect(host.textContent).not.toContain('找不到')
    expect(usePromptStore.getState().getActive('worldview.dimension').id).toBe(id)
    expect(await db.promptTemplates.get(id)).toEqual({ ...author, id })
  })

  it('shows a read failure with an explicit retry instead of claiming the template is absent', async () => {
    await db.promptTemplates.add(author)
    const init = vi.spyOn(usePromptStore.getState(), 'init').mockRejectedValueOnce(new Error('数据库暂时不可读'))
    await mount(<PromptRunPanel {...props} />)
    await act(async () => { await Promise.resolve() })
    expect(host.textContent).toContain('模板读取失败')
    expect(host.textContent).not.toContain('找不到')
    await act(async () => host.querySelector<HTMLButtonElement>('button')!.click())
    await ready()
    expect(init).toHaveBeenCalledTimes(2)
    expect(host.textContent).toContain(author.name)
  })

  it('keeps missing Work-bound configuration under its own retry without global fallback', async () => {
    await db.promptTemplates.add(author)
    const init = vi.spyOn(usePromptStore.getState(), 'init')
    const retry = vi.fn().mockResolvedValue(undefined)
    await mount(<PromptRunPanel {...props} configuration={{ template: null, mode: 'bound', choices: [],
      loading: false, saving: false, error: '原作品绑定待核对', onSelect: vi.fn(), onFollowDefault: vi.fn(),
      onSaveAs: vi.fn(), onRetry: retry, onTemperatureChange: vi.fn() }} />)
    expect(init).not.toHaveBeenCalled()
    expect(host.textContent).toContain('原作品绑定待核对')
    expect(host.textContent).not.toContain(author.name)
    await act(async () => host.querySelector<HTMLButtonElement>('button')!.click())
    expect(retry).toHaveBeenCalledOnce()
    expect(usePromptStore.getState().loaded).toBe(false)
  })
})
