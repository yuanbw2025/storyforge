import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { TextAdventurePlaytestAssessmentFields } from '../../src/components/product/TextAdventurePlaytestAssessmentFields'
import { changeLanguage } from '../../src/i18n'
import { createTextAdventurePlaytestAssessmentDraft } from '../../src/lib/product-production/playtest-assessment'

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

it('switches the full assessment UI while preserving scores, author feedback and write identities', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const draft = createTextAdventurePlaytestAssessmentDraft()
  draft.ratings.comprehension = 3
  draft.feedback.errors = '作者记录的实际问题'
  draft.note = '保存的试玩笔记'
  const original = structuredClone(draft)
  const onChange = vi.fn()

  try {
    await act(async () => {
      await changeLanguage('zh-CN')
      root.render(<TextAdventurePlaytestAssessmentFields draft={draft} onChange={onChange} />)
    })
    const score = host.querySelector('select')
    expect(score).toBeInstanceOf(HTMLSelectElement)
    if (!score) throw Error('Missing rating select')
    const feedback = host.querySelectorAll('textarea')
    expect(feedback).toHaveLength(7)
    for (const [locale, name, empty] of [
      ['zh-CN', '目标与规则理解', '无'], ['en', 'Understanding goals and rules', 'None'],
      ['fr', 'Compréhension des objectifs et règles', 'Aucun'], ['de', 'Verständnis von Zielen und Regeln', 'Keine'],
      ['it', 'Comprensione di obiettivi e regole', 'Nessuno'], ['es', 'Comprensión de objetivos y reglas', 'Ninguno'],
    ] as const) {
      await act(async () => { await changeLanguage(locale) })
      expect(host.querySelector('select')).toBe(score)
      expect(score.getAttribute('aria-label')).toBe(name)
      expect([...score.options].map(option => option.value)).toEqual(['0', '1', '2', '3', '4', '5'])
      expect(score.value).toBe('3')
      expect(feedback[2].value).toBe(original.feedback.errors)
      expect(feedback[6].value).toBe(original.note)
      expect(feedback[2].closest('label')?.textContent).toContain(empty)
    }
    expect(draft).toEqual(original)
    expect(onChange).not.toHaveBeenCalled()
    await act(async () => {
      score.value = '4'
      score.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ ...original, ratings: { ...original.ratings, comprehension: 4 } })
  } finally {
    await act(async () => { root.unmount(); await changeLanguage('zh-CN') })
    host.remove()
  }
})
