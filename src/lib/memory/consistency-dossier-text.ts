import { isLangCode, type LangCode } from '../../i18n/catalog'
import { translateRegisteredContextSource, type RegisteredContextKey, type RegisteredContextTranslator } from '../../i18n/registered-context-source'
import type { LongTermConsistencyDossierV1, ConsistencyCheckLevelV1, ConsistencyDossierFindingV1 } from '../types/memory-engineering'
import type { KnowledgeLedgerEntry } from '../types/knowledge-ledger'
import type { StateCategory, StateField } from '../types/state-card'

export interface DossierPresentationGroupsV1 {
  structuredFacts: Array<{ subject: string; predicate: string; value: string }>
  characterKnowledge: Array<{ character: string; action: KnowledgeLedgerEntry['action']; key: string; text: string }>
  currentStates: Array<{ category: StateCategory; entity: string; fields: StateField[] }>
  inventory: Array<{ holder: string; item: string; quantity: string }>
  timeline: Array<{ time: string; order: string; title: string }>
  keywordEvidence: Array<{ chapterId: string; text: string }>
}
export type DossierFindingMessageV1 = (
  | { kind: 'source-review'; exportId: string }
  | { kind: 'simultaneous-canon-values'; subject: string; predicate: string }
  | { kind: 'keyword-evidence-review'; count: string }
  | { kind: 'model-review-authorized' }
)
export type DossierFindingPresentationV1 = { findingId: string } & DossierFindingMessageV1
export interface DossierPresentationV1 extends DossierPresentationGroupsV1 {
  version: 1
  dossierHash: string
  origin: Pick<LongTermConsistencyDossierV1, 'projectId' | 'workspaceUid' | 'worldCode' | 'workCode' | 'boundaryChapterId'>
  findings: DossierFindingPresentationV1[]
}
const LEVELS: Record<ConsistencyCheckLevelV1, RegisteredContextKey> = { 'L0-structural': 'dossierLevelL0', 'L1-state': 'dossierLevelL1', 'L2-semantic': 'dossierLevelL2', 'L3-generative': 'dossierLevelL3' }
const SEVERITIES: Record<ConsistencyDossierFindingV1['severity'], RegisteredContextKey> = { info: 'dossierSeverityInfo', warning: 'dossierSeverityWarning', blocking: 'dossierSeverityBlocking' }
const ACTIONS: Record<KnowledgeLedgerEntry['action'], RegisteredContextKey> = { learn: 'dossierActionLearn', forget: 'dossierActionForget', mislearn: 'dossierActionMislearn', correct: 'dossierActionCorrect' }
const CATEGORIES: Record<StateCategory, RegisteredContextKey> = { character: 'dossierCategoryCharacter', location: 'dossierCategoryLocation', item: 'dossierCategoryItem', faction: 'dossierCategoryFaction', event: 'dossierCategoryEvent' }
const GROUPS = ['structuredFacts', 'characterKnowledge', 'currentStates', 'inventory', 'timeline', 'keywordEvidence'] as const

function displayCode<K extends string>(labels: Record<K, RegisteredContextKey>, code: K, t: RegisteredContextTranslator): string {
  return Object.prototype.hasOwnProperty.call(labels, code) ? t(labels[code]) : code
}

function findingText(p: DossierFindingPresentationV1, t: RegisteredContextTranslator): string {
  switch (p.kind) {
    case 'source-review': return t('dossierSourceReview', { exportId: p.exportId })
    case 'simultaneous-canon-values': return t('dossierConflict', { subject: p.subject, predicate: p.predicate })
    case 'keyword-evidence-review': return t('dossierKeywordReview', { count: p.count })
    case 'model-review-authorized': return t('dossierModelAuthorized')
    default: throw new Error(t('dossierPresentationInvalid'))
  }
}

/** Renders the already selected same-version material. It performs no DB read,
 * selection, model call, hash replacement or semantic authorization. */
export function formatLongTermConsistencyDossierV1(dossier: LongTermConsistencyDossierV1, options?: {
  locale: LangCode
  translate: RegisteredContextTranslator
  presentation?: DossierPresentationV1
}): string {
  const t = typeof options?.translate === 'function' ? options.translate : translateRegisteredContextSource, p = options?.presentation
  if (options !== undefined && (!options || !isLangCode(options.locale) || typeof options.translate !== 'function')) throw new Error(t('dossierPresentationInvalid'))
  if (!p && options && options.locale !== 'zh-CN') throw new Error(t('dossierPresentationMissing'))
  if (p) {
    if (p.version !== 1 || !p.origin || GROUPS.some(key => !Array.isArray(p[key])) || !Array.isArray(p.findings)) throw new Error(t('dossierPresentationInvalid'))
    if (p.dossierHash !== dossier.dossierHash || Object.keys(p.origin).length !== 5
      || (['projectId', 'workspaceUid', 'worldCode', 'workCode', 'boundaryChapterId'] as const).some(key => p.origin[key] !== dossier[key])
      || GROUPS.some(key => p[key].length !== dossier[key].length) || p.findings.length !== dossier.findings.length
      || p.findings.some((row, index) => row.findingId !== dossier.findings[index].findingId)) throw new Error(t('dossierPresentationMismatch'))
  }
  const groups = p ? {
    structuredFacts: p.structuredFacts.map(row => t('dossierFactRow', row)),
    characterKnowledge: p.characterKnowledge.map(row => t('dossierKnowledgeRow', { ...row, action: displayCode(ACTIONS, row.action, t) })),
    currentStates: p.currentStates.map(row => t('dossierStateRow', { category: displayCode(CATEGORIES, row.category, t), entity: row.entity, fields: row.fields.map(field => t('dossierStateField', { key: field.key, value: field.value })).join(t('continuityListSeparator')) })),
    inventory: p.inventory.map(row => t('dossierInventoryRow', row)),
    timeline: p.timeline.map(row => t('dossierTimelineRow', { time: row.time || t('dossierOrdinal', { order: row.order }), title: row.title })),
    keywordEvidence: p.keywordEvidence.map(row => t('dossierKeywordRow', row)),
  } : dossier
  const section = (title: RegisteredContextKey, lines: readonly string[]) => lines.length ? [t('dossierSection', { title: t(title) }), ...lines] : []
  return [
    t('dossierHeading', { chapterId: String(dossier.boundaryChapterId), hash: dossier.dossierHash }),
    t('dossierRetrieval', { embedding: dossier.retrievalPolicy.embedding.enabled ? 'on' : 'off' }),
    ...section('dossierFacts', groups.structuredFacts), ...section('dossierKnowledge', groups.characterKnowledge),
    ...section('dossierStates', groups.currentStates), ...section('dossierInventory', groups.inventory),
    ...section('dossierTimeline', groups.timeline), ...section('dossierKeywords', groups.keywordEvidence),
    ...section('dossierFindings', dossier.findings.map((row, index) => t('dossierFindingRow', { level: displayCode(LEVELS, row.level, t), severity: displayCode(SEVERITIES, row.severity, t), message: p ? findingText(p.findings[index], t) : row.message }))),
    t('dossierBudget', { estimated: String(dossier.tokenBudget.estimatedTokens), maximum: String(dossier.tokenBudget.maxTokens), truncated: dossier.tokenBudget.truncated ? t('dossierTruncated') : '', calls: String(dossier.tokenBudget.modelCalls) }),
  ].join('\n')
}
