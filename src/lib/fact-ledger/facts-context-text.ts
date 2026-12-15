import { FACT_CONTEXT_LABEL_KEYS, translateRegisteredContextSource, type RegisteredContextTranslator } from '../../i18n/registered-context-source'
import type { TemporalFact } from '../types/temporal-fact'

function label(predicate: string, t: RegisteredContextTranslator): string {
  const key = Object.prototype.hasOwnProperty.call(FACT_CONTEXT_LABEL_KEYS, predicate) ? FACT_CONTEXT_LABEL_KEYS[predicate] : undefined
  return key ? t(key) : predicate
}

export function formatCurrentFactsContext(facts: Pick<TemporalFact, 'subjectName' | 'predicate' | 'value'>[], t: RegisteredContextTranslator = translateRegisteredContextSource): string {
  return [t('currentFactsHeading'), ...facts.map(row => t('currentFactRow', { subject: row.subjectName, predicate: label(row.predicate, t), value: row.value }))].join('\n')
}

export function formatCharacterFactsContext(subject: string, facts: Pick<TemporalFact, 'predicate' | 'value'>[], t: RegisteredContextTranslator = translateRegisteredContextSource): string {
  return [t('characterFactsHeading', { subject }), ...facts.map(row => t('characterFactRow', { predicate: label(row.predicate, t), value: row.value }))].join('\n')
}
