import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { comicSourceChangeTextV1, comicChoiceTextV1 } from '../../src/i18n/comic-choice-labels'
import { ComicMessageErrorV1, comicOwnedDiagnosticTextV1, comicDiagnosticTextV1 } from '../../src/i18n/comic-diagnostics'
import { ScreenplayMessageErrorV1, screenplayDiagnosticLabelV1, screenplayOwnedDiagnosticTextV1 } from '../../src/i18n/screenplay-diagnostics'
import { screenplayReviewLabelV1 } from '../../src/i18n/screenplay-ui'
import { motionChoiceTextV1 } from '../../src/i18n/motion-choice-labels'
import { assertNormalizedFrameV1 } from '../../src/lib/comic/contracts'
import ScreenplayFields from '../../src/components/screenplay/ScreenplayFields'
import ComicFields from '../../src/components/comic/ComicFields'
import MotionFields from '../../src/components/motion-drama/MotionFields'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

it('switches three open review forms without exposing field keys or changing their values', async () => {
  const original = '原文 {p0} · Le texte'
  const issue = { category: 'continuity', severity: 'major', problem: original, evidence: 'A', suggestion: 'B' }
  const onChange = vi.fn()
  const host = document.createElement('div')
  const root = createRoot(host)
  try {
    await act(async () => root.render(<>
      <ScreenplayFields value={issue} onChange={onChange} />
      <ComicFields value={{ ...issue, pageKey: 'p1', panelKey: 'p2', assetKey: 'a1' }} onChange={onChange} />
      <MotionFields value={issue} onChange={onChange} />
    </>))
    const fields = [...host.querySelectorAll('select')]
    expect(fields).toHaveLength(6)
    for (const locale of SUPPORTED_LOCALES) {
      await act(async () => { await changeLanguage(locale) })
      expect([...host.querySelectorAll('select')]).toEqual(fields)
      expect(fields.map(field => field.value)).toEqual(['continuity', 'major', 'continuity', 'major', 'continuity', 'major'])
      expect(fields.map(field => field.selectedOptions[0].textContent)).toEqual([
        screenplayReviewLabelV1(locale, 'continuity'), screenplayReviewLabelV1(locale, 'major'),
        comicChoiceTextV1(locale, 'continuity'), comicChoiceTextV1(locale, 'major'),
        motionChoiceTextV1(locale, 'continuity'), motionChoiceTextV1(locale, 'major'),
      ])
      const visible = [...host.querySelectorAll('label, option')].map(el => el.textContent?.split(original).join('')).join(' ')
      expect(visible).not.toMatch(/pageKey|panelKey|assetKey|\b(?:category|severity|evidence|problem|suggestion)\b|\/source_|enum_/)
      if (locale !== 'zh-CN') expect(visible).not.toMatch(/\p{Script=Han}/u)
      const inputs = [...host.querySelectorAll('input, textarea')] as (HTMLInputElement | HTMLTextAreaElement)[]
      expect(inputs.filter(el => el.value === original)).toHaveLength(3)
    }
    expect(onChange).not.toHaveBeenCalled()
    await act(async () => {
      fields[0].value = 'format'
      fields[0].dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ ...issue, category: 'format' })
  } finally {
    await act(async () => root.unmount())
    setLang('zh-CN')
  }
}, 30000)

it('resolves source changes by origin and preserves even a title matching a software message', () => {
  const label = '来源小说不可用'
  for (const locale of SUPPORTED_LOCALES) {
    const missing = comicSourceChangeTextV1(locale, { sourceUnitKey: 'work', kind: 'missing', label })
    if (locale !== 'zh-CN') expect(missing).not.toMatch(/\p{Script=Han}/u)
    if (locale === 'en') expect(missing).toBe('Source novel unavailable')
    for (const kind of ['missing', 'changed', 'added', 'removed', 'reordered'] as const) {
      const change = comicSourceChangeTextV1(locale, { sourceUnitKey: 'asu_1', kind, label })
      expect(change.startsWith(label + ' · ')).toBe(true)
      expect(change.endsWith(' · ' + kind)).toBe(false)
      if (locale !== 'zh-CN') expect(change.slice(label.length)).not.toMatch(/\p{Script=Han}/u)
    }
    for (const value of ['independent-start', 'independent-cut', 'match-cut', 'tail-frame-chain', 'multimodal-reference', 'image-to-video', 'text-to-video']) {
      const text = motionChoiceTextV1(locale, value)
      expect(text).not.toBe(value)
      if (locale !== 'zh-CN') expect(text).not.toMatch(/\p{Script=Han}/u)
    }
    expect(comicChoiceTextV1(locale, 'extreme-close-up')).not.toBe('extreme-close-up')
  }
})

it('keeps the field identifier when localizing both live and recorded validation messages', () => {
  const source = new ScreenplayMessageErrorV1('msg_c57af41d6c', {
    p0: screenplayDiagnosticLabelV1('来源事实 fact-17'), p1: 'asu_19',
  })
  let panel: unknown
  try {
    assertNormalizedFrameV1({ x: -1, y: 0, width: 1, height: 1 }, '格 panel-3 protectedAreas[2]')
  } catch (error) { panel = error }
  expect(panel).toBeInstanceOf(ComicMessageErrorV1)
  const failure = panel as ComicMessageErrorV1
  for (const locale of SUPPORTED_LOCALES) {
    const sourceText = source.formatNative(locale)
    const panelText = failure.formatNative(locale)
    expect(screenplayOwnedDiagnosticTextV1(locale, source.message)).toBe(sourceText)
    expect(comicOwnedDiagnosticTextV1(locale, failure.message)).toBe(panelText)
    expect(sourceText).toContain('fact-17')
    expect(sourceText).toContain('asu_19')
    expect(panelText).toContain('panel-3')
    expect(panelText).toContain('2')
    if (locale !== 'zh-CN') expect(sourceText + panelText).not.toMatch(/\p{Script=Han}/u)
    expect(comicOwnedDiagnosticTextV1(locale, '[comic] 导入格 panel-4 必须使用有限数值')).toBe(
      comicDiagnosticTextV1(locale, 'msg_2ebcb5c710', { p0: comicDiagnosticTextV1(locale, 'importedPanel', { p0: 'panel-4' }) }),
    )
  }
})
