import type { LangCode } from './catalog'
import { masterGenerationTranslator } from './master-generation'
import { INSPIRATION_PREPARATION_MODES } from '../lib/inspiration/preparation-contract'
import type { InspirationResultMode } from '../lib/types/inspiration-workspace'

export function formatInspirationGenerationRequestV1(input: {
  mode: InspirationResultMode
  userHint?: string
  locale?: LangCode
}): string {
  const preparation = INSPIRATION_PREPARATION_MODES.some(mode => mode === input.mode)
  if (!preparation && input.mode !== 'single' && input.mode !== 'multiworld') throw new Error('I18N_UNSUPPORTED_INSPIRATION_MODE')
  const t = masterGenerationTranslator(input.locale ?? 'zh-CN'), hint = (input.userHint ?? '').trim()
  return [t(preparation ? 'inspirationPreparationRequest' : 'inspirationReverseRequest', { mode: input.mode }),
    ...(hint ? [t('inspirationAuthorRequirements', { hint })] : []),
  ].join('\n')
}
