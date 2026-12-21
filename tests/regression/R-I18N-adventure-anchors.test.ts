import { expect, it } from 'vitest'
import { prepareProjectCopyLocale, projectCopyTranslator } from '../../src/i18n/project-copy'
import { joinProjectCopyMessages, ProjectCopyFragment } from '../../src/i18n/project-copy-value'
import {
  textAdventureNarrativeLocationDiagnosticsV1, validateTextAdventureNarrativeLocationPlanV1,
} from '../../src/lib/adventure/narrative-location-plan'

it('keeps legacy adventure errors and renders both original place names in every language', async () => {
  const nodes = ['scene.start', 'scene.end'].map(key => ({
    key, kind: 'scene' as const, title: key, summary: '', conditionJson: '{}', effectsJson: '[]', successorKeys: [],
  }))
  const locationTitles = ['Le port {p0}', '雾都 ABC']
  const input = { nodes, beats: [], choices: [], locationTitles }
  const errors = textAdventureNarrativeLocationDiagnosticsV1(input)
  expect(errors).toHaveLength(2)
  const original = validateTextAdventureNarrativeLocationPlanV1(input)
  expect(errors.map(error => error.original)).toEqual(original)
  const nested = joinProjectCopyMessages(errors, '；')
  expect(String(nested)).toBe(original.join('；'))
  if (!(nested instanceof ProjectCopyFragment)) throw new Error('Expected structured diagnostic')
  for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await prepareProjectCopyLocale(locale)
    const copy = projectCopyTranslator(locale)
    const expected = nodes.map((node, i) => copy.text('/source_54e938cdad78a3d4b843be59', {
      p0: node.key, p1: locationTitles[i]!,
    })).join('；')
    expect(nested.formatNative(locale)).toBe(expected)
    for (const title of locationTitles) expect(expected).toContain(title)
    if (locale === 'zh-CN') expect(expected).toBe(String(nested))
    else expect(expected).not.toBe(String(nested))
  }
})
