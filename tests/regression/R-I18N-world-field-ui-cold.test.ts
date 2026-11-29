import { expect, it } from 'vitest'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { worldFieldUiTranslator } from '../../src/i18n/world-field-ui'
import { masterCandidateLabelV1 } from '../../src/i18n/master-candidate-label'

// First render after loading a saved preference does not call changeLanguage.
// This file deliberately never prepares either domain before reading labels.
it.each(SUPPORTED_LOCALES)('%s renders the first UI label synchronously without a previous language switch', locale => {
  const text=worldFieldUiTranslator(locale)('generate')
  expect(text).not.toBe('')
  if(locale!=='zh-CN')expect(text).not.toMatch(/\p{Script=Han}/u)
})
it.each(SUPPORTED_LOCALES)('%s renders the first restored candidate label synchronously without preparing generation', locale => {
  const text=masterCandidateLabelV1(locale,{skillId:'world-origin.worldview-field.v2',worldviewField:'worldOrigin',label:'旧系统标签'})
  expect(text).not.toBe('旧系统标签')
  if(locale!=='zh-CN')expect(text).not.toMatch(/\p{Script=Han}/u)
})
