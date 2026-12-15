import type { LangCode } from '../../i18n/catalog'
import { SUPPORTED_LOCALES } from '../../i18n/catalog'
import { prepareBuiltinPromptLocale, resolveBuiltinPrompt } from '../../i18n/builtin-prompts'
import { canonicalContentSignature } from '../../i18n/content-signature'
import { PromptUiError } from '../../i18n/prompt-failure'
import { SYSTEM_PROMPT_SEEDS } from '../ai/prompt-seeds'
import type { PromptSeed } from '../ai/prompt-seed-type'
import { freezePromptExecutionOptionsV1, parsePromptTemplateSelectionV1, verifyPromptTemplateSelectionV1,
  snapshotPromptTemplateV1,
  type PromptTemplateSelectionV1, type PromptTemplateSnapshotV1 } from '../agent/prompt-execution'
import type { PromptTemplate } from '../types/prompt'

/** Identity/timestamps and the author's model settings do not own instruction
 * language. Names and descriptions are projected only when still unchanged.
 * These two built-ins have no shipped examples; any added examples stay raw. */
function instructionIdentity(template: PromptTemplateSnapshotV1, hasBuiltinExamples: boolean): string {
  const { id: _id, scope: _scope, createdAt: _created, updatedAt: _updated,
    modelOverride: _model, name: _name, description: _description, examples, ...body } = template
  return canonicalContentSignature({ ...body, ...(hasBuiltinExamples ? { examples } : {}) })
}

interface Witness { seed: PromptSeed; locale: LangCode; variant: PromptTemplateSnapshotV1 }
const witnesses: Witness[] = [] // Derived code assets only; no Work data or preferences.
const originalSelections = new WeakSet<PromptTemplateSelectionV1>()

function remember(seed: PromptSeed, locale: LangCode): Witness {
  const existing = witnesses.find(item => item.seed.assetId === seed.assetId && item.locale === locale)
  if (existing) return existing
  const moduleKey = seed.moduleKey
  if (moduleKey !== 'inspiration.reverse' && moduleKey !== 'inspiration.reverse.multiworld') throw new PromptUiError('selectCurrentModule')
  const source: PromptTemplate = { ...seed, createdAt: 0, updatedAt: 0 }
  const value = { seed, locale, variant: snapshotPromptTemplateV1(resolveBuiltinPrompt(source, locale), moduleKey) }
  witnesses.push(value)
  return value
}

function matching(template: PromptTemplateSnapshotV1): Witness[] {
  return witnesses.filter(item => item.seed.moduleKey === template.moduleKey
    && instructionIdentity(template, item.seed.examples !== undefined) === instructionIdentity(item.variant, item.seed.examples !== undefined))
}

function metadataScore(template: PromptTemplateSnapshotV1, witness: Witness): number {
  return Number(template.name === witness.variant.name) + Number(!!template.description && template.description === witness.variant.description)
}

function project(template: PromptTemplateSnapshotV1, locale: LangCode, found: Witness[]): PromptTemplateSnapshotV1 {
  if (new Set(found.map(item => item.seed.assetId)).size !== 1) throw new PromptUiError('selectCurrentModule')
  const witness = [...found].sort((a, b) => metadataScore(template, b) - metadataScore(template, a))[0]
  const native = remember(witness.seed, locale).variant
  const result = {
    ...structuredClone(native), id: template.id, scope: template.scope,
    createdAt: template.createdAt, updatedAt: template.updatedAt,
    name: template.name === witness.variant.name ? native.name : template.name,
    description: template.description === witness.variant.description ? native.description : template.description,
  }
  delete result.modelOverride
  if (template.modelOverride !== undefined) result.modelOverride = structuredClone(template.modelOverride)
  if (witness.seed.examples === undefined) {
    delete result.examples
    if (template.examples !== undefined) result.examples = structuredClone(template.examples)
  }
  return result
}

/** Synchronous after the initial read establishes a witness. changeLanguage()
 * prepares the target catalog before committing, so editors stay mounted. */
export function inspirationPromptSelectionViewV1(selection: PromptTemplateSelectionV1, locale: LangCode): PromptTemplateSnapshotV1 | undefined {
  if (selection.template.scope === 'user' || originalSelections.has(selection)) return selection.template
  const found = matching(selection.template)
  return found.length ? project(selection.template, locale, found) : undefined
}

/** Read-only view/new-request projection of an existing Work selection. Never
 * call this while restoring or executing a previously frozen durable run. */
export async function localizeInspirationPromptSelectionV1(
  input: PromptTemplateSelectionV1,
  locale: LangCode,
): Promise<PromptTemplateSelectionV1> {
  const selection = parsePromptTemplateSelectionV1(structuredClone(input), input.template.moduleKey)
  await verifyPromptTemplateSelectionV1(selection)
  const original = selection.template, moduleKey = original.moduleKey
  if (moduleKey !== 'inspiration.reverse' && moduleKey !== 'inspiration.reverse.multiworld') throw new PromptUiError('selectCurrentModule')
  if (original.scope === 'user') return selection
  const seeds = SYSTEM_PROMPT_SEEDS.filter(seed => seed.moduleKey === moduleKey)
  // Target first avoids additional catalog loads for an already current view.
  // A cold imported native snapshot may require at most the five cached locale
  // catalogs to establish an exact body witness; no language/name guessing.
  const locales = [locale, ...SUPPORTED_LOCALES.filter(code => code !== locale)]
  for (const candidateLocale of locales) {
    await prepareBuiltinPromptLocale(candidateLocale)
    for (const seed of seeds) {
      remember(seed, candidateLocale)
    }
    if (matching(original).some(item => metadataScore(original, item) > 0)) break
  }
  const found = matching(original)
  if (!found.length) {
    originalSelections.add(input)
    originalSelections.add(selection)
    return selection
  }
  await prepareBuiltinPromptLocale(locale)
  const projected = project(original, locale, found)
  const frozen = await freezePromptExecutionOptionsV1({ request: { version: 1, moduleKey }, template: {
    ...projected, id: original.id ?? undefined, isActive: false,
  } })
  return { template: frozen.template, templateHash: frozen.templateHash }
}
