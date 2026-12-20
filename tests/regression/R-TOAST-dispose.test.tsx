import { StrictMode, act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { ToastProvider, useToast } from '../../src/components/shared/Toast'

function Trigger() {
  const toast = useToast()
  return <>
    <button onClick={() => toast.info('temporary')}>notify</button>
    <button onClick={() => toast.error({ render: () => 'review', diagnostic: 'details' })}>diagnostic</button>
  </>
}

it.each(['unmount', 'close', 'expire'] as const)('releases transient toast callbacks on %s and keeps diagnostics until dismissal', mode => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame'] })
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const host = document.createElement('div')
  const root = createRoot(host)
  let mounted = true
  try {
    act(() => root.render(<StrictMode><ToastProvider><Trigger /></ToastProvider></StrictMode>))
    const [notify, diagnostic] = host.querySelectorAll('button')
    const initial = vi.getTimerCount()
    act(() => notify.click())
    expect(host.textContent).toContain('temporary')
    if (mode === 'unmount') {
      act(() => root.unmount())
      mounted = false
    } else if (mode === 'close') {
      act(() => host.querySelector<HTMLButtonElement>('button[aria-label]')!.click())
      expect(host.textContent).not.toContain('temporary')
    } else {
      act(() => vi.advanceTimersByTime(3499))
      act(() => diagnostic.click())
      expect(host.textContent).toContain('temporary')
      act(() => vi.advanceTimersByTime(1))
      expect(host.textContent).not.toContain('temporary')
      act(() => vi.advanceTimersByTime(4000))
      expect(host.querySelector('details')?.textContent).toContain('details')
      act(() => host.querySelector<HTMLButtonElement>('button[aria-label]')!.click())
      expect(host.querySelector('details')).toBeNull()
    }
    expect(vi.getTimerCount()).toBe(initial)
  } finally {
    if (mounted) act(() => root.unmount())
    vi.useRealTimers()
    vi.unstubAllGlobals()
  }
})
