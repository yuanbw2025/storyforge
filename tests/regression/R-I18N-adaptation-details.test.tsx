import { act } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { comicSourceChangeTextV1, comicChoiceTextV1 } from '../../src/i18n/comic-choice-labels'
import { comicUiTextV1 } from '../../src/i18n/comic-ui-text'
import { comicDiagnosticLabelV1, ComicMessageErrorV1, comicOwnedDiagnosticTextV1, comicDiagnosticTextV1 } from '../../src/i18n/comic-diagnostics'
import { validateScreenplayBlocksV1 } from '../../src/lib/screenplay/contracts'
import { projectCopyTranslator } from '../../src/i18n/project-copy'
import { ScreenplayValidationErrorV1, screenplayOwnedDiagnosticParamV1, ScreenplayMessageErrorV1, screenplayDiagnosticLabelV1, screenplayOwnedDiagnosticTextV1 } from '../../src/i18n/screenplay-diagnostics'
import { MotionMessageErrorV1, motionOwnedDiagnosticTextV1, motionDiagnosticTextV1 } from '../../src/i18n/motion-diagnostics'
import { assertScreenplayReviewIssueCandidateV1, assertScreenplayRewritePatchCandidateV1 } from '../../src/lib/screenplay/production-contracts'
import type { AdaptationProject } from '../../src/lib/types'
import ScreenplayPipelinePanel from '../../src/components/screenplay/ScreenplayPipelinePanel'
import { DialogProvider } from '../../src/components/shared/Dialog'
import { screenplayReviewLabelV1, screenplayUiTextV1 } from '../../src/i18n/screenplay-ui'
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

it('renders the two stage counts and both empty-list rules without changing protocol fields', async () => {
  const scope = { projectId: 1, workId: 2, worldId: 3 }
  const adaptation = { id: 1, revision: 1, activeSourceManifestVersion: 2 } as AdaptationProject
  const failure = (category: 'grounding' | 'continuity') => {
    try {
      assertScreenplayReviewIssueCandidateV1({
        stableKey: 'r1', sceneKey: 's1', severity: 'major', category, blockId: null,
        evidence: 'A', problem: 'B', suggestion: 'C', sourceUnitKeys: ['a', 'a'],
      })
    } catch (error) {
      expect(error).toBeInstanceOf(ScreenplayMessageErrorV1)
      return error as ScreenplayMessageErrorV1
    }
    throw new Error('Expected duplicate source unit rejection')
  }
  const optional = failure('continuity'), required = failure('grounding')
  const motion = new MotionMessageErrorV1('msg_8fa9cdb3e3', {
    p0: 'assetKeys', p1: locale => motionDiagnosticTextV1(locale, 'msg_6f0318cda6'),
  })
  try {
    for (const locale of SUPPORTED_LOCALES) {
      await changeLanguage(locale)
      const view = document.createElement('div')
      view.innerHTML = renderToStaticMarkup(<DialogProvider>
        <ScreenplayPipelinePanel scope={scope} adaptation={adaptation} sourceUnits={[]} scenes={[]}
          allowedStages={['beat-sheet', 'scene-card']} onChanged={async () => {}} />
      </DialogProvider>)
      expect([...view.querySelectorAll('.screenplay-pipeline-steps small')].map(el => el.textContent)).toEqual([
        screenplayUiTextV1(locale, 'beatCount', { p0: 0 }), screenplayUiTextV1(locale, 'sceneCardCount', { p0: 0 }),
      ])
      expect(optional.formatNative(locale)).not.toBe(required.formatNative(locale))
      for (const notice of [optional, required]) {
        expect(notice.key).toBe('msg_0f1b199ad6')
        expect(notice.formatNative(locale)).toContain('ReviewIssue.sourceUnitKeys')
        expect(screenplayOwnedDiagnosticTextV1(locale, notice.message)).toBe(notice.formatNative(locale))
        if (locale !== 'zh-CN') expect(notice.formatNative(locale)).not.toMatch(/\p{Script=Han}/u)
      }
      expect(motionOwnedDiagnosticTextV1(locale, motion.message)).toBe(motion.formatNative(locale))
    }
    expect(optional.formatNative('en')).toContain('The array may be empty.')
    expect(required.formatNative('en')).toContain('At least one key is required.')
  } finally { setLang('zh-CN') }
}, 30000)

it('uses the same specific block error in the editor, draft repair and rewrite validation', async () => {
  const blocks = [{ type: 'action' as const, id: 'b1', text: '' }]
  const { issues } = validateScreenplayBlocksV1(blocks)
  const editor = new ScreenplayValidationErrorV1(issues)
  const detail = screenplayOwnedDiagnosticParamV1(issues, true)
  const name = 'Renée；林 {p0}'
  const original = `角色“${name}”尚未绑定到目标 Work。`
  const quoted = screenplayOwnedDiagnosticParamV1([{ code: 'cast-binding', message: original }])
  let rejection: unknown
  try {
    assertScreenplayRewritePatchCandidateV1({ sceneKey: 's1', expectedSceneRevision: 1, issueKeys: ['r1'], summary: 'A', blocks })
  } catch (error) { rejection = error }
  expect(rejection).toBeInstanceOf(ScreenplayMessageErrorV1)
  try {
    for (const locale of SUPPORTED_LOCALES) {
      await changeLanguage(locale)
      const expected = projectCopyTranslator(locale).text('/source_dba385cb6a4ee013725bf159')
      expect(editor.formatNative(locale)).toBe(expected)
      expect(detail(locale)).toBe(`[b1] ${expected}`)
      expect((rejection as ScreenplayMessageErrorV1).formatNative(locale)).toContain(expected)
      expect(quoted(locale)).toContain(name)
      if (locale !== 'zh-CN') expect(quoted(locale).replace(name, '')).not.toMatch(/\p{Script=Han}/u)
    }
  } finally { setLang('zh-CN') }
  expect(editor.message).toBe('块文本不能为空。')
  expect(blocks[0].text).toBe('')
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
    for (const [field, key] of [
      ['costume', 'msg_be24524d45'], ['condition', 'msg_82b7cf40b5'], ['position', 'msg_1fb4d574da'],
    ] as const) {
      const error = new ComicMessageErrorV1('msg_3a33cf7fa1', { p0: comicDiagnosticLabelV1(`subject ${field}`) })
      expect(error.formatNative(locale)).toContain(comicUiTextV1(locale, key))
      expect(comicOwnedDiagnosticTextV1(locale, error.message)).toBe(error.formatNative(locale))
    }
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

it('names comic list controls by localized group, item and field across language changes', async () => {
  const host = document.createElement('div')
  const root = createRoot(host)
  const onChange = vi.fn()
  const value = {
    subjects: [{ label: 'A', design: { description: 'B' } }, { label: 'C' }],
    subjectStates: [{ note: 'D' }],
  }
  try {
    await act(async () => root.render(<ComicFields value={value} onChange={onChange} />))
    const controls = [...host.querySelectorAll('textarea')]
    for (const locale of SUPPORTED_LOCALES) {
      await act(async () => { await changeLanguage(locale) })
      const item = (n: number) => comicUiTextV1(locale, 'msg_9262812f48', { p0: '', p1: String(n) }).trim()
      const subjects = comicUiTextV1(locale, 'msg_029d9ed1aa')
      const name = comicUiTextV1(locale, 'msg_d44e9b3d3b')
      expect([...host.querySelectorAll('textarea')]).toEqual(controls)
      expect(controls.map(field => field.getAttribute('aria-label'))).toEqual([
        [subjects, item(1), name].join(' '),
        [subjects, item(1), comicUiTextV1(locale, 'msg_65dce09f64'), comicUiTextV1(locale, 'msg_f9da02744d')].join(' '),
        [subjects, item(2), name].join(' '),
        [comicUiTextV1(locale, 'msg_3704389453'), item(1), comicUiTextV1(locale, 'msg_b58272503a')].join(' '),
      ])
      expect(controls.map(field => field.value)).toEqual(['A', 'B', 'C', 'D'])
    }
    expect(onChange).not.toHaveBeenCalled()
  } finally {
    await act(async () => root.unmount())
    setLang('zh-CN')
  }
})
