import { SUPPORTED_LOCALES } from '../../i18n/catalog'
import { prepareBuiltinPromptLocale, resolveBuiltinPrompt } from '../../i18n/builtin-prompts'
import { worldFieldGenerationTranslator, WorldFieldGenerationErrorV1 } from '../../i18n/world-field-generation'
import { usePromptStore } from '../../stores/prompt'
import type { WorldviewFieldPromptV2 } from './worldview-field-v2-contract'
import { hashCanonicalValue } from './run/hash'

/** Check the captured instruction view, never a later display preference.
 * Legacy native snapshots may establish an exact source-view witness solely
 * for freshness; this does not infer or rewrite their instruction language. */
export async function assertWorldFieldTemplateCurrentV1(prompt: WorldviewFieldPromptV2): Promise<void> {
  const raw = structuredClone(usePromptStore.getState().getActive('worldview.dimension', 'zh-CN'))
  if (!prompt.instructionLanguage && await hashCanonicalValue(raw) === prompt.templateHash) return
  const locales = prompt.instructionLanguage ? [prompt.instructionLanguage.locale] : SUPPORTED_LOCALES
  for (const locale of locales) {
    await prepareBuiltinPromptLocale(locale)
    if (await hashCanonicalValue(resolveBuiltinPrompt(raw, locale)) === prompt.templateHash) return
  }
  throw new WorldFieldGenerationErrorV1('error_templateChanged')
}

/** Remove only the exact shipped system instruction's default length band.
 * Frozen bytes, author overrides and edited/user instructions stay intact. */
export async function worldFieldRenderingTemplateV1(prompt: WorldviewFieldPromptV2) {
  const template = prompt.template, locale = prompt.instructionLanguage?.locale ?? 'zh-CN'
  const t = worldFieldGenerationTranslator(locale)
  if (template.scope !== 'system') return template
  if (!prompt.instructionLanguage) return { ...template, systemPrompt: template.systemPrompt.replace(t('detail_band'), t('detail_replacement')) }
  if (template.assetId !== 'SF-CORE-worldview.dimension') return template
  const { SYSTEM_PROMPT_SEEDS } = await import('../ai/prompt-seeds')
  const seed = SYSTEM_PROMPT_SEEDS.find(row => row.assetId === template.assetId)!
  await prepareBuiltinPromptLocale(locale)
  const source = resolveBuiltinPrompt({ ...seed, createdAt: 0, updatedAt: 0 }, locale)
  if (source.systemPrompt !== template.systemPrompt) return template
  return { ...template, systemPrompt: template.systemPrompt.replace(t('detail_band'), t('detail_replacement')) }
}
