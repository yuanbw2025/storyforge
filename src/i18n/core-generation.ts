import type { LangCode } from './catalog'
import { masterGenerationTranslator } from './master-generation'
import { masterCandidateFieldLabel } from './master-candidate-fields'
import type { CharacterDimensionSpec } from '../lib/character/character-dimensions'
import type { StoryCoreGeneratableField } from '../lib/registry/field-registry'
import type { FieldGenerationMode } from '../lib/ai/field-generation-context'

/** Only natural-language schema descriptions change. Field order, required keys
 * and enum bytes are the original character contract. */
export function characterOutputContractV1(locale: LangCode, dimensions: readonly CharacterDimensionSpec[]): string {
  const t = masterGenerationTranslator(locale)
  const example = JSON.stringify({
    name: t('characterSchemaName'),
    roleWeight: 'main | secondary | npc | extra',
    moralAxis: 'good | neutral | evil',
    orderAxis: 'lawful | neutral | chaotic',
    relationships: t('characterSchemaRelationships'),
    ...Object.fromEntries(dimensions.map(dimension => [dimension.key, t('characterDimensionValue', {
      label: locale === 'zh-CN' ? dimension.label : masterCandidateFieldLabel(locale, 'characters', dimension.key),
    })])),
  }, null, 2)
  return t('characterOutputContract', { example })
}

export function characterHardSystemV1(locale: LangCode, guidance: string, dimensions: readonly CharacterDimensionSpec[]): string {
  return masterGenerationTranslator(locale)('characterHardSystem', { guidance, contract: characterOutputContractV1(locale, dimensions) })
}

export function storyCoreFieldLabelV1(locale: LangCode, field: StoryCoreGeneratableField): string {
  return masterGenerationTranslator(locale)(`storyLabel_${field}`)
}

export function storyCoreHardSystemV1(locale: LangCode, input: {
  field: StoryCoreGeneratableField
  mode: 'create' | FieldGenerationMode
  dependencies: readonly string[]
}): string {
  const t = masterGenerationTranslator(locale)
  return t('storyHardSystem', {
    field: input.field, label: storyCoreFieldLabelV1(locale, input.field),
    modeInstruction: t(`storyMode_${input.mode}`),
    dependencies: input.dependencies.length ? input.dependencies.join(t('inputSeparator')) : t('inputNone'),
    example: JSON.stringify({ field: input.field, value: t('storyCandidateValue') }),
  })
}
