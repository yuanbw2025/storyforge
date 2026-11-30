import type { LangCode } from './catalog'
import { formatMessageParts } from './message-contract.mjs'
import { authorSaveFailureText, isKnownAuthorSaveFailure } from './author-save'
import { consistencyFindingMessageParts, type ConsistencyFindingDisplayPart } from './consistency-findings'
import { inspectConsistencyFindingMessagesV1 } from '../lib/consistency/finding-messages'
import { OUTLINE_WORKSHOP_STAGES, OUTLINE_WORKSHOP_STAGE_META, type WorkshopAdvisory } from '../lib/outline/workshop'
import { readWorkshopIssuePresentationV1, hasWorkshopDefaultCategoryV1, readWorkshopAdoptionFailureV1 } from '../lib/outline/workshop-presentation'
import type { GenerationGateIssue } from '../lib/generation/generation-node'
import type { AdoptWorkshopResult } from '../lib/outline/adopt-workshop'
import { OUTLINE_WORKSHOP_UI_CATALOGS, WorkshopUiErrorV1, workshopUiTranslatorV1, type WorkshopUiKeyV1 } from './outline-workshop-ui-source'

export type WorkshopFailureKeyV1 = Extract<WorkshopUiKeyV1, `failed${string}`>
export interface WorkshopFailureV1 { cause: unknown; fallback: WorkshopFailureKeyV1 }
export function workshopFailureTextV1(locale: LangCode, failure: WorkshopFailureV1): string {
  return isKnownAuthorSaveFailure(failure.cause) ? authorSaveFailureText(locale, failure.cause) : workshopUiTranslatorV1(locale)(failure.fallback)
}
export function workshopStagePresentationV1(locale: LangCode) {
  const u = workshopUiTranslatorV1(locale), source = workshopUiTranslatorV1('zh-CN')
  return Object.fromEntries(OUTLINE_WORKSHOP_STAGES.map(stage => {
    const original = OUTLINE_WORKSHOP_STAGE_META[stage]
    if (source(`stage_${stage}`) !== original.title || source(`description_${stage}`) !== original.description) throw new Error('I18N_WORKSHOP_STAGE_SOURCE_CHANGED:' + stage)
    return [stage, { ...original, title: u(`stage_${stage}`), description: u(`description_${stage}`) }]
  })) as typeof OUTLINE_WORKSHOP_STAGE_META
}
export function workshopUiPartsV1(locale: LangCode, key: WorkshopUiKeyV1, params: Record<string, string>): ConsistencyFindingDisplayPart[] {
  workshopUiTranslatorV1(locale)(key, params)
  return formatMessageParts(locale, key, OUTLINE_WORKSHOP_UI_CATALOGS[locale][key], params).map(part => ({ ...part, original: part.kind === 'parameter' }))
}
export function workshopIssuePresentationV1(locale: LangCode, issue: GenerationGateIssue): { parts: ConsistencyFindingDisplayPart[]; diagnostic?: string } {
  const presentation = readWorkshopIssuePresentationV1(issue), u = workshopUiTranslatorV1(locale)
  if (presentation?.kind === 'canon') {
    const { kind: _kind, ...params } = presentation
    return { parts: workshopUiPartsV1(locale, 'canonConflict', params) }
  }
  if (presentation?.kind === 'evidence') return { parts: [{ kind: 'literal', text: u('errorEvidence'), original: false }] }
  if (presentation?.kind === 'consistency') {
    const inspected = inspectConsistencyFindingMessagesV1(presentation.finding)
    if (inspected.state === 'system') return { parts: [
      ...consistencyFindingMessageParts(locale, inspected.messages.reason),
      ...workshopUiPartsV1(locale, 'quoteSuffix', { quote: presentation.finding.quote }),
    ] }
  }
  return { parts: [{ kind: 'literal', text: u('issueUnknown'), original: false }], diagnostic: issue.message }
}
export function workshopAdvisoryCategoryV1(locale: LangCode, advisory: WorkshopAdvisory): string {
  return hasWorkshopDefaultCategoryV1(advisory) ? workshopUiTranslatorV1(locale)('other') : advisory.category
}
export function workshopAdoptionFailureCauseV1(result: AdoptWorkshopResult): unknown {
  const presentation = readWorkshopAdoptionFailureV1(result)
  if (!presentation) return result.reason
  switch (presentation.kind) {
    case 'parse': return new WorkshopUiErrorV1('adoptParse')
    case 'empty': return new WorkshopUiErrorV1('adoptEmpty')
    case 'type': return new WorkshopUiErrorV1('adoptType', { field: presentation.field })
    case 'reference': return new WorkshopUiErrorV1('adoptReference', { field: presentation.field })
    case 'diagnostic': return new WorkshopUiErrorV1('adoptNoWrite', undefined, presentation.diagnostic)
    case 'no-write': return new WorkshopUiErrorV1('adoptNoWrite')
  }
}
