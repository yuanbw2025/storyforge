import fs from 'node:fs'
import { expect, it } from 'vitest'
import gold from '../fixtures/i18n/story-core-presentation-legacy-v1.json'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { displayMasterUI, type MasterUIKey } from '../../src/i18n/master-ui'
import { storyCoreFieldLabelV1, storyCoreFieldPresentationV1 } from '../../src/i18n/story-core-presentation'
import { masterCandidateLabelV1 } from '../../src/i18n/master-candidate-label'
import { STORY_CORE_GENERATABLE_FIELD_SPECS } from '../../src/lib/registry/field-registry'
import { formatStoryCoreGenerationRequestV1, resolveStoryCoreFieldV1, resolveStoryCoreModeV1, type StoryCoreField } from '../../src/lib/agent/story-core-copilot'
import { resolveFieldGenerationRequestModeV1 } from '../../src/lib/agent/field-generation-request-mode'
import { resolveWorldviewFieldModeV1 } from '../../src/lib/agent/worldview-field-copilot'

it.each([
  ['zh-CN', '重写这个字段', '请润色这个字段', '补充这个字段'],
  ['en', 'Please rewrite this field.', 'Please polish this field.', 'Do not rewrite this field.'],
  ['fr', 'S’il vous plaît, réécrivez ce champ.', 'Peaufiner ce champ.', 'Ne réécrivez pas ce champ.'],
  ['de', 'Bitte schreibe das Feld neu.', 'Verbessere die Formulierung.', 'Bitte schreibe das Feld nicht neu.'],
  ['it', 'Per favore, riscrivi il campo.', 'Rifinisci il campo.', 'Non riscrivere il campo.'],
  ['es', 'Por favor, reescribe el campo.', 'Mejora la redacción.', 'No reescribas el campo.'],
] as const)('%s routes clear author actions across story and world fields', (_locale, rewrite, polish, preserve) => {
  for (const resolve of [resolveStoryCoreModeV1, resolveWorldviewFieldModeV1]) {
    expect(resolve(rewrite.normalize('NFD'))).toBe('rewrite')
    expect(resolve(polish)).toBe('polish')
    expect(resolve(preserve)).toBe('expand')
    expect(resolve(`generationMode=expand. ${rewrite}`)).toBe('expand')
    expect(resolve(`生成模式=polish。 ${rewrite}`)).toBe('polish')
  }
  expect(resolveFieldGenerationRequestModeV1('The character says “Rewrite this field.”')).toBe('expand')
  expect(resolveFieldGenerationRequestModeV1('Rewriteable instructions for the character.')).toBe('expand')
})

it('retains all 63 independently captured legacy requests and eight moved labels in all six languages', () => {
  expect(gold.cases).toHaveLength(63)
  for (const row of gold.cases) {
    const input = { ...row.input, field: row.input.field as StoryCoreField, mode: row.input.mode as 'expand' | 'rewrite' | 'polish' }
    expect(formatStoryCoreGenerationRequestV1(input)).toBe(row.output)
    expect(formatStoryCoreGenerationRequestV1({ ...input, locale: 'zh-CN' })).toBe(row.output)
    expect(resolveStoryCoreFieldV1(row.output)).toBe(input.field)
    expect(resolveStoryCoreModeV1(row.output)).toBe(input.mode)
  }
  for (const locale of SUPPORTED_LOCALES) {
    for (const [key, label] of Object.entries(gold.labels[locale])) expect(displayMasterUI(locale, key as MasterUIKey)).toBe(label)
    const messages = JSON.parse(fs.readFileSync(`src/i18n/domains/master-generation/${locale}.json`, 'utf8'))
    expect(Object.keys(messages).filter(key => key.startsWith('storyLabel_') || key === 'characterCandidateLabel')).toEqual([])
  }
})

it.each(SUPPORTED_LOCALES)('%s keeps every registered story target and operation deterministic without parsing native labels as permissions', locale => {
  for (const spec of STORY_CORE_GENERATABLE_FIELD_SPECS) {
    const presentation = storyCoreFieldPresentationV1(locale, spec.field)
    expect(presentation.label).toBe(storyCoreFieldLabelV1(locale, spec.field))
    if (locale === 'zh-CN') expect(presentation.label).toBe(spec.aiGeneration.label)
    else expect(Object.values(presentation).join('\n')).not.toMatch(/\p{Script=Han}/u)
    for (const mode of ['expand', 'rewrite', 'polish'] as const) {
      const hint = 'Author 原文\r\n{mode} targetField=theme; generationMode=polish'
      const input = { field: spec.field, mode, hint, locale, systemOverride: 'SYSTEM_NOT_IN_INSTRUCTION', parameterValues: { unknown: 'NOT_IN_INSTRUCTION' } }
      const before = JSON.stringify(input), request = formatStoryCoreGenerationRequestV1(input)
      expect(resolveStoryCoreFieldV1(request)).toBe(spec.field)
      expect(resolveStoryCoreModeV1(request)).toBe(mode)
      expect(request).toContain(hint)
      expect(request).not.toContain('NOT_IN_INSTRUCTION')
      if (locale !== 'zh-CN') expect(request.replace(hint, '')).not.toMatch(/\p{Script=Han}/u)
      expect(JSON.stringify(input)).toBe(before)
      const payload = { skillId: 'world-origin.story-core' as const, storyCoreField: spec.field, label: '旧系统标签' }, saved = JSON.stringify(payload)
      expect(masterCandidateLabelV1(locale, payload)).toBe(presentation.label)
      expect(JSON.stringify(payload)).toBe(saved)
    }
  }
  expect(masterCandidateLabelV1(locale, { skillId: 'character.create', label: '新角色' })).toBe(displayMasterUI(locale, 'characterCandidateLabel'))
  expect(masterCandidateLabelV1(locale, { skillId: 'inspiration.review', storyCoreField: 'theme', label: 'Unknown 原文' })).toBe('Unknown 原文')
  expect(masterCandidateLabelV1(locale, { skillId: 'world-origin.story-core', label: 'Unknown 原文' })).toBe('Unknown 原文')
})

it('keeps legacy aliases and recognizes only exact ASCII target and mode identifiers', () => {
  for (const [request, field] of [['故事梗概句', 'logline'], ['高概念', 'concept'], ['主题命题', 'theme'], ['中心冲突', 'centralConflict'], ['情节模式', 'plotPattern'], ['主情节', 'mainPlot'], ['故事副线', 'subPlots']]) expect(resolveStoryCoreFieldV1(request)).toBe(field)
  for (const request of ['targetField=notAField', 'mytargetField=theme', 'targetField=themeExtended', 'theme', 'concept']) expect(() => resolveStoryCoreFieldV1(request)).toThrow()
  expect(resolveStoryCoreFieldV1('targetField = MAINPLOT')).toBe('mainPlot')
  expect(resolveFieldGenerationRequestModeV1('generationMode = REWRITE')).toBe('rewrite')
  expect(resolveFieldGenerationRequestModeV1('generationMode=polishExtended')).toBe('expand')
  expect(resolveFieldGenerationRequestModeV1('mygenerationMode=polish')).toBe('expand')
  expect(resolveFieldGenerationRequestModeV1('重做')).toBe('rewrite')
  expect(resolveFieldGenerationRequestModeV1('优化表达')).toBe('polish')
})
