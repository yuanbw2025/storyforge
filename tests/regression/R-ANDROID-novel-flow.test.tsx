import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { ShortNovelMessageErrorV1 } from '../../src/i18n/short-novel'
import ShortNovelFields, { shortFieldIssue } from '../../src/components/short-novel/ShortNovelFields'

it('keeps the chapter plan intact across Android card switches and preserves the full web form', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const cards = Array.from({ length: 8 }, (_, i) => ({
    title: 'Chapter ' + (i + 1), stableKey: 'chapter-' + (i + 1), targetWordCount: 1200,
  }))
  let text = JSON.stringify(cards)
  const render = () => root.render(<ShortNovelFields kind="scene-plan" text={text} onChange={next => { text = next }} />)
  const titles = () => host.querySelectorAll<HTMLInputElement>('[data-short-field="title"] input')
  try {
    vi.stubEnv('MODE', 'android')
    await act(render)
    expect(titles()).toHaveLength(1)
    const buttons = host.querySelectorAll<HTMLButtonElement>('.an-plan nav button')
    expect(buttons).toHaveLength(8)
    await act(() => buttons[7].click())
    expect(buttons[7].getAttribute('aria-current')).toBe('step')
    expect(titles()[0].value).toBe(cards[7].title)
    await act(() => {
      const input = titles()[0]
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'After the rain')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(JSON.parse(text)).toEqual(cards.map((card, i) => i === 7 ? { ...card, title: 'After the rain' } : card))
    await act(render)
    await act(() => buttons[0].click())
    expect(titles()[0].value).toBe(cards[0].title)
    await act(() => buttons[7].click())
    expect(titles()[0].value).toBe('After the rain')
    const failure = new ShortNovelMessageErrorV1('contract_text_d51326', { p0: 'ChapterPlan[2].conflict' })
    expect(shortFieldIssue('design', failure)).toBeUndefined()
    expect(shortFieldIssue('plan', new Error('stale'))).toBeUndefined()
    const issue = shortFieldIssue('plan', failure)
    await act(() => root.render(<ShortNovelFields kind="scene-plan" text={text}
      onChange={vi.fn()} issue={issue} />))
    expect(buttons[2].getAttribute('aria-current')).toBe('step')
    expect(host.querySelector('[data-short-field="conflict"] [aria-invalid="true"]')).toBeTruthy()
    expect(host.querySelector('[role="alert"]')?.textContent).not.toMatch(/ChapterPlan|short-novel/)
    await act(render)
    expect(host.querySelector('[role="alert"]')).toBeNull()
    expect(titles()[0].value).toBe(cards[2].title)
    vi.stubEnv('MODE', 'production')
    await act(render)
    expect(host.querySelector('.an-plan')).toBeNull()
    expect(titles()).toHaveLength(8)
  } finally {
    await act(() => root.unmount())
    host.remove()
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  }
})
