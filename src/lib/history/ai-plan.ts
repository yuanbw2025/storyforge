import { renderPrompt } from '../ai/prompt-engine'
import { HistoryAnalysisProtocolErrorV1, HISTORY_ANALYSIS_HEADING_KEYS_V1 } from './analysis-errors'
import { usePromptStore } from '../../stores/prompt'
import type {
  ChatMessage,
  HistoricalKeyword,
  HistoricalTimelineEvent,
  PromptTemplate,
} from '../types'
import { historyAnalysisTranslator } from '../../i18n/history-analysis'
import { historyAnalysisEra, historyAnalysisCategory, historyAnalysisYear } from '../../i18n/history-analysis-source'
import type { LangCode } from '../../i18n/catalog'
import { resolveBuiltinPrompt } from '../../i18n/builtin-prompts'

export type HistoryAIMode = 'consult' | 'storm'
export type HistoryAITarget =
  | { kind: 'event'; item: HistoricalTimelineEvent }
  | { kind: 'keyword'; item: HistoricalKeyword }

export interface HistoryAIOperation {
  kind: HistoryAITarget['kind']
  id: number
}

export function encodeHistoryAIOperation(target: HistoryAITarget): string | null {
  return target.item.id == null ? null : `${target.kind}:${target.item.id}`
}

export function decodeHistoryAIOperation(operation: string | null): HistoryAIOperation | null {
  if (!operation) return null
  const [kind, rawId] = operation.split(':')
  const id = Number(rawId)
  if ((kind !== 'event' && kind !== 'keyword') || !Number.isFinite(id)) return null
  return { kind, id }
}

export function buildHistoryManualContext(overview: string, eraSystem: string, locale: LangCode = 'zh-CN'): string {
  const t = historyAnalysisTranslator(locale)
  return [
    overview.trim() ? t('manualOverview', { value: overview.trim() }) : '',
    eraSystem.trim() ? t('manualCalendar', { value: eraSystem.trim() }) : '',
  ].filter(Boolean).join('\n')
}

function eventMeta(event: HistoricalTimelineEvent, mode: HistoryAIMode, locale: LangCode): string {
  const t = historyAnalysisTranslator(locale)
  return [
    '- ' + t('title', { value: event.title }),
    '- ' + t('era', { value: historyAnalysisEra(event.era, t) }),
    '- ' + t('numericYear', { value: event.year === null ? t('unspecified') : String(event.year), display: historyAnalysisYear(event.year, t) }),
    '- ' + t('date', { value: event.date }),
    event.customTimeRange ? '- ' + t('helperRange', { value: event.customTimeRange }) : '',
    event.location ? '- ' + t('helperLocation', { value: event.location }) : '',
    mode === 'consult' ? t('helperConsultMarker', { value: t(event.isHistorical ? 'helperYes' : 'helperNo') }) : t('helperStormMarker', { value: t(event.isHistorical ? 'helperBased' : 'helperFiction') }),
    mode === 'consult' ? '- ' + t('source', { value: event.source || t('none') }) : '',
  ].filter(Boolean).join('\n')
}

function keywordMeta(keyword: HistoricalKeyword, locale: LangCode): string {
  const t = historyAnalysisTranslator(locale)
  return [
    '- ' + t('keyword', { value: keyword.keyword }),
    '- ' + t('category', { value: historyAnalysisCategory(keyword.category, t) }),
    '- ' + t('applicableEra', { value: historyAnalysisEra(keyword.era, t) }),
    keyword.customTimeRange ? '- ' + t('helperRange', { value: keyword.customTimeRange }) : '',
    keyword.location ? '- ' + t('helperLocation', { value: keyword.location }) : '',
  ].filter(Boolean).join('\n')
}

export function buildHistoryAIMessages(input: {
  mode: HistoryAIMode
  target: HistoryAITarget
  worldContext: string
  template: PromptTemplate
  locale?: LangCode
}) {
  const { mode, target, worldContext } = input
  const locale = input.locale ?? 'zh-CN', t = historyAnalysisTranslator(locale)
  const template = resolveBuiltinPrompt(input.template, locale)
  const rendered = renderPrompt(template, {
    itemMeta: target.kind === 'event' ? eventMeta(target.item, mode, locale) : keywordMeta(target.item, locale),
    finalText: target.item.description || t('emptyFinal'),
    conceptNote: (target.item.conceptNote || '').trim(),
    ...(mode === 'consult'
      ? { consultPrompt: (target.item.consultPrompt || '').trim() }
      : { stormPrompt: (target.item.stormPrompt || '').trim() }),
    worldContext,
  }, { locale }).messages
  return rendered
}

function strictProtocol(mode: HistoryAIMode, locale: LangCode): string {
  return historyAnalysisTranslator(locale)(mode === 'consult' ? 'protocolConsult' : 'protocolStorm')
}

export function readHistoryAgentPromptTemplateV1(mode: HistoryAIMode, locale: LangCode = 'zh-CN'): PromptTemplate {
  return usePromptStore.getState().getActive(mode === 'consult' ? 'history.consult' : 'history.storm', locale)
}

export function readHistoryAgentPromptTemplateSnapshotV1(
  mode: HistoryAIMode,
  template: PromptTemplate = readHistoryAgentPromptTemplateV1(mode),
  locale: LangCode = 'zh-CN',
) {
  return {
    moduleKey: template.moduleKey,
    systemPrompt: template.systemPrompt,
    userPromptTemplate: template.userPromptTemplate,
    variables: template.variables,
    modelOverride: template.modelOverride ?? null,
    examples: template.examples ?? null,
    parameters: template.parameters ?? null,
    strictProtocol: strictProtocol(mode, locale),
  }
}

/**
 * Durable history prompts consume the complete registered Context Gateway text
 * exactly once. Non-context template slots receive explicit pointers to the
 * registered input baseline, so customized templates cannot duplicate Canon.
 */
export function buildHistoryAgentMessagesV1(input: {
  mode: HistoryAIMode
  registeredContext: string
  template?: PromptTemplate
  locale?: LangCode
}): ChatMessage[] {
  const locale = input.locale ?? 'zh-CN', t = historyAnalysisTranslator(locale)
  const template = resolveBuiltinPrompt(input.template ?? readHistoryAgentPromptTemplateV1(input.mode, locale), locale)
  const rendered = renderPrompt(template, {
    itemMeta: t('metaPointer'),
    finalText: t('finalPointer'),
    conceptNote: '',
    consultPrompt: '',
    stormPrompt: '',
    worldContext: input.registeredContext,
  }, { locale }).messages
  const systemIndex = rendered.findIndex(message => message.role === 'system')
  if (systemIndex >= 0) {
    rendered[systemIndex] = {
      ...rendered[systemIndex],
      content: `${rendered[systemIndex].content}${strictProtocol(input.mode, locale)}`,
    }
  } else {
    rendered.unshift({ role: 'system', content: strictProtocol(input.mode, locale).trim() })
  }
  return rendered
}

export function parseHistoryAgentResultStrictV1(mode: HistoryAIMode, raw: string, locale: LangCode = 'zh-CN'): string {
  const t = historyAnalysisTranslator(locale)
  const result = raw.trim()
  if (!result || result.length < 40 || result.length > 20_000 || result.includes('\u0000')) {
    throw new HistoryAnalysisProtocolErrorV1('errorResultBounds', t('errorResultBounds'))
  }
  if (/^```[\s\S]*```$/.test(result)) throw new HistoryAnalysisProtocolErrorV1('errorFenced', t('errorFenced'))
  const required = mode === 'consult'
    ? [t('consultHeading1'), t('consultHeading2'), t('consultHeading3'), t('consultHeading4')]
    : [t('stormHeading1'), t('stormHeading2'), t('stormHeading3'), t('stormHeading4')]
  let cursor = -1
  for (const [index, heading] of required.entries()) {
    const next = result.indexOf(heading, cursor + 1)
    if (next < 0 || next < cursor) throw new HistoryAnalysisProtocolErrorV1('errorHeading', t('errorHeading', { heading }), HISTORY_ANALYSIS_HEADING_KEYS_V1[mode][index])
    cursor = next
  }
  return result
}
