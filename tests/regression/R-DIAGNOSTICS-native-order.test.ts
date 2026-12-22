import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import {
  readRuntimeDiagnosticErrors, resetRuntimeDiagnostics, subscribeRuntimeDiagnostics,
} from '../../src/lib/diagnostics/runtime-errors'
import { collectNativeDiagnostics } from '../../src/lib/platform/native-diagnostics'
import {
  flushClientTelemetry, recordClientError, setTelemetryPreferences, TELEMETRY_KEY,
} from '../../src/lib/feedback/client-telemetry'

beforeEach(() => {
  localStorage.clear()
  resetRuntimeDiagnostics()
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  resetRuntimeDiagnostics()
  localStorage.clear()
})

function historyWithGap(gapMs: number) {
  const start = Date.now() - 180_000
  const times = [start, start + gapMs].map(time => new Date(time).toISOString())
  const rows = times.map(occurredAt => ({
    source: 'native', name: 'NativeCrash', build: 'v4.0.12+local', frames: [], occurredAt,
  }))
  vi.stubGlobal('storyforgeClient', { diagnostics: async () => rows })
  return times
}

it.each([-120_000, -1_000, -999, 0, 999, 1_000, 120_000])(
  'keeps the same one-second deduplication window for a native history gap of %i ms',
  async gap => {
    const times = historyWithGap(gap)
    const expected = gap > -1_000 && gap < 1_000 ? times.slice(0, 1) : times
    const requests = vi.fn()
    vi.stubGlobal('fetch', requests)
    const stop = subscribeRuntimeDiagnostics(recordClientError)
    try {
      await collectNativeDiagnostics()
      await collectNativeDiagnostics()
      expect(readRuntimeDiagnosticErrors().map(row => row.occurredAt)).toEqual(expected)
      await flushClientTelemetry()
      expect(localStorage.getItem(TELEMETRY_KEY)).toBeNull()
      expect(requests).not.toHaveBeenCalled()
    } finally { stop() }
  },
)

it('preserves both distinct native times once in the opted-in queue across replay', async () => {
  const times = historyWithGap(-120_000)
  expect(setTelemetryPreferences(false, true)).toBe(true)
  const stop = subscribeRuntimeDiagnostics(recordClientError)
  try {
    await collectNativeDiagnostics()
    await collectNativeDiagnostics()
    const state = JSON.parse(localStorage.getItem(TELEMETRY_KEY)!)
    expect(state.queue.map((row: { occurredAt: string }) => row.occurredAt)).toEqual(times)
    expect(new Set(state.queue.map((row: { id: string }) => row.id)).size).toBe(2)
    expect(setTelemetryPreferences(false, false)).toBe(true)
    expect(JSON.parse(localStorage.getItem(TELEMETRY_KEY)!).queue).toEqual([])
  } finally { stop() }
})
