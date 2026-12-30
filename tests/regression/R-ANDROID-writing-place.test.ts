import { describe, it, expect, afterEach, vi } from 'vitest'
import {
  writingOwner, rememberChapter, rememberPage, readingPosition, rememberPosition, resumePath, lastPlace,
} from '../../src/lib/workspace/android-writing-place'
import type { Work } from '../../src/lib/types'

const work = { id: 8, projectId: 27, worldId: 31, kind: 'novel', code: 'SF-fixture', novelProfile: 'short' } as Work
const android = import.meta.env.MODE === 'android'
afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('Android writing position', () => {
  it('only resumes the same work, with Android-only and lifetime boundaries', () => {
    const key = writingOwner(work)
    rememberChapter(key, 16, 42)
    expect(resumePath(work, 'start')).toBe(android ? '/short/editor?project=27&work=8' : 'start')
    expect(resumePath({ ...work, code: 'reused-id' }, 'start')).toBe('start')
    expect(resumePath({ ...work, worldId: 128 }, 'start')).toBe('start')
    expect(resumePath({ ...work, projectId: 29 }, 'start')).toBe('start')
    expect(resumePath({ ...work, kind: 'ttrpg' }, 'game')).toBe('game')
    if (!android) expect(localStorage.length).toBe(0)
  })

  it('keeps chapter identity when leaving short prose to review or plan', () => {
    const key = writingOwner(work)
    rememberChapter(key, 17, 33)
    rememberPage(key, 'review')
    rememberPage(key, 'settings')
    expect(lastPlace(key).node).toBe(android ? 17 : undefined)
    expect(resumePath(work, 'start')).toBe(android ? '/short/review?project=27&work=8' : 'start')
  })

  it('never routes from arbitrary persisted strings or stale coordinates', () => {
    const key = writingOwner(work)
    localStorage.setItem(key, JSON.stringify({ step: 'external', node: -2, top: -1, width: 0 }))
    expect(resumePath(work, 'start')).toBe('start')
    expect(readingPosition(key)).toBeUndefined()
    localStorage.setItem(key, '{')
    expect(resumePath(work, 'start')).toBe('start')
  })

  it('routes long works with a bookmark to the existing chapter module', () => {
    const long = { ...work, novelProfile: 'long' } as Work
    const key = writingOwner(long)
    expect(resumePath(long, 'info')).toBe('info')
    rememberChapter(key, 22, 337)
    expect(resumePath(long, 'info')).toBe(android ? '/workspace/27?module=chapters-list' : 'info')
  })

  it('drops incompatible caret positions but keeps the reading offset', () => {
    const key = 'test-position'
    rememberPosition(key, { top: 600, width: 800, cursor: 400, size: 820 })
    expect(readingPosition(key)?.cursor).toBe(400)
    rememberPosition(key, { top: 600, width: 800, cursor: 900, size: 820 })
    expect(readingPosition(key)).toEqual({ top: 600, width: 800 })
  })

  it('aligns at the saved caret when changing surfaces, even at identical widths', () => {
    const key = 'test-mode'
    const caret = { top: 440, width: 412, cursor: 202, size: 203 }
    rememberPosition(key, { ...caret, fromMarkdown: true })
    expect(readingPosition(key)).toEqual({ ...caret, fromMarkdown: true })
    rememberPosition(key, { ...caret, cursor: 204, fromMarkdown: true })
    expect(readingPosition(key)).toEqual({ top: 440, width: 412 })
    rememberPosition(key, caret)
    expect(readingPosition(key)).toEqual(caret)
  })

  it('falls back when local preferences are unavailable', () => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => { throw Error('quota') } })
    expect(() => rememberChapter(writingOwner(work), 18, 37)).not.toThrow()
    expect(resumePath(work, 'start')).toBe('start')
    vi.stubGlobal('localStorage', { getItem: () => { throw Error('storage blocked') } })
    expect(resumePath(work, 'start')).toBe('start')
  })
})
