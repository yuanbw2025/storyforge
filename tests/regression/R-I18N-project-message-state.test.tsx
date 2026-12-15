import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { changeLanguage, setLang } from '../../src/i18n'
import { ProjectCopyError, ProjectCopyText } from '../../src/i18n/project-copy-value'
import { preserveProjectUiMessage, useProjectMessageState, type ProjectUiMessageSetter } from '../../src/i18n/project-message-state'

;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
beforeAll(() => {
  vi.stubEnv('DEV', true)
  window.history.replaceState(null, '', '/?i18nPreview=1')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_MODEL_OR_NETWORK') }))
})
afterAll(() => {
  setLang('zh-CN')
  expect(fetch).not.toHaveBeenCalled()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

it('retains error/status identities through language changes while preserving diagnostics and an active author input', async () => {
  const host = document.createElement('div'), root = createRoot(host)
  document.body.append(host)
  let post: ProjectUiMessageSetter = () => { throw Error('NOT_MOUNTED') }
  function Feedback() {
    const [text, setText] = useProjectMessageState('')
    post = setText
    return <><input defaultValue="Auteur / 作者原文" /><p role="alert">{text}</p></>
  }
  const error = new ProjectCopyError('/source_d45f4a6d542ca2ce73aceed4', '没有找到可恢复的备份。')
  try {
    await act(async () => root.render(<Feedback />))
    const input = host.querySelector('input')!
    input.value = 'En cours / 正在输入 {p1}'
    await act(async () => post(preserveProjectUiMessage(error, String(error), 'string')))
    expect(host.querySelector('p')?.textContent).toBe('Error: 没有找到可恢复的备份。')
    await act(async () => { expect(await changeLanguage('en')).toBe(true) })
    expect(host.querySelector('p')?.textContent).toBe('Error: No backup available to restore was found.')
    expect(host.querySelector('input')).toBe(input)
    expect(input.value).toBe('En cours / 正在输入 {p1}')
    expect(error.message).toBe('没有找到可恢复的备份。')
    expect(JSON.stringify(error)).toBe('{}')
    await act(async () => post(new ProjectCopyText('/source_f61fae05bf37849b73aa88e6', '封面已保存。')))
    expect(host.querySelector('p')?.textContent).toBe('Cover saved.')
    await act(async () => { expect(await changeLanguage('fr')).toBe(true) })
    expect(host.querySelector('p')?.textContent).toBe('Couverture enregistrée.')
    expect(host.querySelector('input')).toBe(input)
    expect(input.value).toBe('En cours / 正在输入 {p1}')
    expect(preserveProjectUiMessage({ message: 'raw caller value' }, 'texte externe / 原始技术记录')).toBe('texte externe / 原始技术记录')
  } finally {
    await act(async () => root.unmount())
    host.remove()
  }
})
