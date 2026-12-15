import Dexie from 'dexie'
import type { LangCode } from '../../i18n/catalog'
import { isProjectCopyLocalePrepared, prepareProjectCopyLocale } from '../../i18n/project-copy'
import { canonicalProductProductionJsonV2 } from '../product-production/hash'
import { composeAvgCharacterFamilyRequirementsV1, type AvgCharacterFamilyPlanV1 } from './character-family-contract'
import { composeAvgCharacterFamilyRequirementsV2, type AvgCharacterFamilyPlanV2 } from './character-family-contract-v2'
import type { AvgVisualProductionRequirementV1 } from './media-production-contract'
import type { AvgVisualProductionRequirementV2 } from './media-production-contract-v2'
import { avgPlannedImagePromptV1, rejectChangedAvgVisualSourceV1 as mismatch } from './media-source'
import { parseAvgMediaBriefV1, parseAvgVisualBibleV1, type AvgMediaBriefV1, type AvgVisualBibleV1 } from './visual-planning-contract'

/** Only carried between the authority check and request construction. The
 * accepted batch, source hashes, author instructions and assets never change. */
export interface AvgImageInstructionsV1 {
  locale: LangCode
  planning?: { bible: AvgVisualBibleV1; briefs: AvgMediaBriefV1[] }
}

export function avgCompiledImageInstructionsV1(locale: LangCode | undefined, bible: unknown, briefs: unknown[]): { instructions?: AvgImageInstructionsV1 } {
  if (locale === undefined) return {}
  return { instructions: { locale, planning: { bible: parseAvgVisualBibleV1(bible), briefs: briefs.map(parseAvgMediaBriefV1) } } }
}

type FamilyPlan = AvgCharacterFamilyPlanV1 | AvgCharacterFamilyPlanV2
type Requirement = AvgVisualProductionRequirementV1 | AvgVisualProductionRequirementV2

function familyRequirement(plan: FamilyPlan, key: string, locale?: LangCode) {
  const requirements = plan.version === 1
    ? composeAvgCharacterFamilyRequirementsV1(plan, locale)
    : composeAvgCharacterFamilyRequirementsV2(plan, locale)
  return requirements.find(item => item.requirementKey === key) ?? mismatch()
}

export async function prepareAvgImageInstructionsV1(locale: LangCode | undefined) {
  if (locale === undefined || isProjectCopyLocalePrepared(locale)) return
  const load = () => prepareProjectCopyLocale(locale)
  if (Dexie.currentTransaction) await Dexie.waitFor(Dexie.ignoreTransaction(load))
  else await load()
}

/** Use exact structured inputs for the software-owned parts. Never split,
 * search or replace text inside a user prompt or an uploaded reference. */
export async function avgImageRequestRequirementV1<R extends Requirement>(
  r: R, plan: FamilyPlan | undefined, instructions?: AvgImageInstructionsV1,
): Promise<R> {
  if (!instructions) return r
  const { locale, planning } = instructions
  await prepareAvgImageInstructionsV1(locale)
  if (plan) {
    const original = familyRequirement(plan, r.requirementKey)
    if (planning || canonicalProductProductionJsonV2(original) !== canonicalProductProductionJsonV2(r)) mismatch()
    const localized = familyRequirement(plan, r.requirementKey, locale)
    const references = r.references.map((ref, i) => ({ ...ref, allowedChange: localized.references[i].allowedChange }))
    return { ...r, prompt: localized.prompt, references }
  }
  if (!planning) return r
  const { bible, briefs } = planning
  const subject = bible.subjects.find(item => item.subjectKey === r.family.subjectKey)
  const brief = briefs.find(item => item.subjectKey === r.family.subjectKey)
  const output = brief?.outputs.find(item => item.requirementKey === r.requirementKey)
  if (!subject || !brief || !output || avgPlannedImagePromptV1(bible.style, subject, brief, output) !== r.prompt) mismatch()
  return { ...r, prompt: avgPlannedImagePromptV1(bible.style, subject, brief, output, locale) }
}

/** An envelope recorded before locale capture must still match the exact
 * original request. A localized envelope must match its own frozen Brief. */
export function avgRecordedImageInstructionsV1(locale: LangCode | undefined, instructions?: AvgImageInstructionsV1) {
  if (locale === undefined) return undefined
  if (locale !== instructions?.locale) mismatch()
  return instructions
}
