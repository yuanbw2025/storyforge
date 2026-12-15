import { HistoryGuardErrorV1 } from './guard-errors'
import type { HistoryAuthorScopeV1 } from '../types/history'
import type {
  HistoricalKeyword,
  HistoricalTimelineEvent,
  History,

} from '../types'
import { readOwnedRows } from '../workspace/scope'
import { translateHistoryAnalysisSource, historyAnalysisEra, historyAnalysisCategory, historyAnalysisYear, type HistoryAnalysisTranslator } from '../../i18n/history-analysis-source'
import type { LangCode } from '../../i18n/catalog'

export type HistoryAgentModeV1 = 'consult' | 'storm'
export type HistoryAgentTargetKindV1 = 'event' | 'keyword'

export interface HistoryAgentOverviewSnapshotV1 {
  id: number
  overview: string
  eraSystem: string
  events: string
  worldGroupId: number | null
  worldId: number
  createdAt: number
  updatedAt: number
}

export interface HistoryAgentEventSnapshotV1 {
  id: number
  projectId: number
  era: string
  year: number | null
  date: string
  title: string
  description: string
  conceptNote: string
  impact: string
  isHistorical: boolean
  source: string
  aiBrainstorm: string | null
  aiBrainstormPresent: boolean
  aiConsult: string | null
  aiConsultPresent: boolean
  consultPrompt: string
  stormPrompt: string
  relatedChapterIds: number[]
  customTimeRange: string
  location: string
  worldGroupId: number | null
  worldId: number
  createdAt: number
  updatedAt: number
}

export interface HistoryAgentKeywordSnapshotV1 {
  id: number
  projectId: number
  keyword: string
  category: string
  era: string
  description: string
  conceptNote: string
  aiBrainstorm: string | null
  aiBrainstormPresent: boolean
  aiConsult: string | null
  aiConsultPresent: boolean
  consultPrompt: string
  stormPrompt: string
  relatedChapterIds: number[]
  customTimeRange: string
  location: string
  worldGroupId: number | null
  worldId: number
  createdAt: number
  updatedAt: number
}

export type HistoryAgentTargetSnapshotV1 =
  | { kind: 'event'; item: HistoryAgentEventSnapshotV1 }
  | { kind: 'keyword'; item: HistoryAgentKeywordSnapshotV1 }

export interface HistoryAgentBaselineV1 {
  version: 1
  mode: HistoryAgentModeV1
  worldGroupId: number | null
  history: HistoryAgentOverviewSnapshotV1 | null
  target: HistoryAgentTargetSnapshotV1
}

function nullableString(value: unknown): string | null {
  return typeof value === 'string' ? value : null
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function ownerWorldId(row: Record<string, unknown>): number {
  const worldId = Number(row.worldId)
  if (!Number.isInteger(worldId) || worldId <= 0) throw new HistoryGuardErrorV1('analysisTargetOwner')
  return worldId
}

function sameWorldGroup(row: { worldGroupId?: number | null }, worldGroupId: number | null): boolean {
  return (row.worldGroupId ?? null) === worldGroupId
}

function historySnapshot(row: History & { id: number }): HistoryAgentOverviewSnapshotV1 {
  return {
    id: row.id,
    overview: row.overview,
    eraSystem: row.eraSystem,
    events: row.events,
    worldGroupId: row.worldGroupId ?? null,
    worldId: ownerWorldId(row as unknown as Record<string, unknown>),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

function eventSnapshot(row: HistoricalTimelineEvent & { id: number }): HistoryAgentEventSnapshotV1 {
  return {
    id: row.id,
    projectId: row.projectId,
    era: String(row.era),
    year: row.year,
    date: row.date,
    title: row.title,
    description: row.description,
    conceptNote: text(row.conceptNote),
    impact: text(row.impact),
    isHistorical: row.isHistorical,
    source: text(row.source),
    aiBrainstorm: nullableString(row.aiBrainstorm),
    aiBrainstormPresent: Object.prototype.hasOwnProperty.call(row, 'aiBrainstorm'),
    aiConsult: nullableString(row.aiConsult),
    aiConsultPresent: Object.prototype.hasOwnProperty.call(row, 'aiConsult'),
    consultPrompt: text(row.consultPrompt),
    stormPrompt: text(row.stormPrompt),
    relatedChapterIds: Array.isArray(row.relatedChapterIds) ? [...row.relatedChapterIds] : [],
    customTimeRange: text(row.customTimeRange),
    location: text(row.location),
    worldGroupId: row.worldGroupId ?? null,
    worldId: ownerWorldId(row as unknown as Record<string, unknown>),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

function keywordSnapshot(row: HistoricalKeyword & { id: number }): HistoryAgentKeywordSnapshotV1 {
  return {
    id: row.id,
    projectId: row.projectId,
    keyword: row.keyword,
    category: String(row.category),
    era: String(row.era),
    description: row.description,
    conceptNote: text(row.conceptNote),
    aiBrainstorm: nullableString(row.aiBrainstorm),
    aiBrainstormPresent: Object.prototype.hasOwnProperty.call(row, 'aiBrainstorm'),
    aiConsult: nullableString(row.aiConsult),
    aiConsultPresent: Object.prototype.hasOwnProperty.call(row, 'aiConsult'),
    consultPrompt: text(row.consultPrompt),
    stormPrompt: text(row.stormPrompt),
    relatedChapterIds: Array.isArray(row.relatedChapterIds) ? [...row.relatedChapterIds] : [],
    customTimeRange: text(row.customTimeRange),
    location: text(row.location),
    worldGroupId: row.worldGroupId ?? null,
    worldId: ownerWorldId(row as unknown as Record<string, unknown>),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

export async function readHistoryAgentBaselineV1(input: {
  scope: HistoryAuthorScopeV1
  worldGroupId: number | null
  mode: HistoryAgentModeV1
  targetKind: HistoryAgentTargetKindV1
  targetId: number
}): Promise<HistoryAgentBaselineV1> {
  if (!Number.isInteger(input.targetId) || input.targetId <= 0) throw new HistoryGuardErrorV1('analysisTargetId')
  const [histories, targets] = await Promise.all([
    readOwnedRows<History>(input.scope, 'histories', { owner: 'world' }),
    input.targetKind === 'event'
      ? readOwnedRows<HistoricalTimelineEvent>(input.scope, 'historicalTimelineEvents', { owner: 'world' })
      : readOwnedRows<HistoricalKeyword>(input.scope, 'historicalKeywords', { owner: 'world' }),
  ])
  const history = histories.find(row => row.id != null && sameWorldGroup(row, input.worldGroupId)) ?? null
  const target = targets.find(row => row.id === input.targetId && sameWorldGroup(row, input.worldGroupId))
  if (!target?.id) throw new HistoryGuardErrorV1('analysisTargetMissing')
  return {
    version: 1,
    mode: input.mode,
    worldGroupId: input.worldGroupId,
    history: history ? historySnapshot(history as History & { id: number }) : null,
    target: input.targetKind === 'event'
      ? { kind: 'event', item: eventSnapshot(target as HistoricalTimelineEvent & { id: number }) }
      : { kind: 'keyword', item: keywordSnapshot(target as HistoricalKeyword & { id: number }) },
  }
}

function eventMeta(item: HistoryAgentEventSnapshotV1, mode: HistoryAgentModeV1, t: HistoryAnalysisTranslator): string[] {
  return [
    t('title', { value: item.title }),
    t('era', { value: historyAnalysisEra(item.era, t) }),
    t('numericYear', { value: item.year === null ? t('unspecified') : String(item.year), display: historyAnalysisYear(item.year, t) }),
    t('date', { value: item.date || t('missing') }),
    t('range', { value: item.customTimeRange || t('missing') }),
    t('location', { value: item.location || t('missing') }),
    t('marker', { value: t(item.isHistorical ? 'factual' : 'fictional') }),
    ...(mode === 'consult' ? [t('source', { value: item.source || t('none') })] : []),
  ]
}

function keywordMeta(item: HistoryAgentKeywordSnapshotV1, t: HistoryAnalysisTranslator): string[] {
  return [
    t('keyword', { value: item.keyword }),
    t('category', { value: historyAnalysisCategory(item.category, t) }),
    t('applicableEra', { value: historyAnalysisEra(item.era, t) }),
    t('range', { value: item.customTimeRange || t('missing') }),
    t('location', { value: item.location || t('missing') }),
  ]
}

/** This is the exact registered text delivered to the model. Saved AI outputs are deliberately excluded. */
export function formatHistoryAgentBaselineV1(baseline: HistoryAgentBaselineV1, t: HistoryAnalysisTranslator = translateHistoryAnalysisSource): string {
  const item = baseline.target.item
  const instruction = baseline.mode === 'consult'
    ? item.consultPrompt
    : item.stormPrompt
  return [
    t('baselineHeading'),
    t('task', { value: t(baseline.mode === 'consult' ? 'modeConsult' : 'modeStorm') }),
    t('targetType', { value: t(baseline.target.kind === 'event' ? 'kindEvent' : 'kindKeyword') }),
    '',
    t('overviewHeading'),
    baseline.history?.overview || t('missing'),
    t('calendarHeading'),
    baseline.history?.eraSystem || t('missing'),
    '',
    t('metadataHeading'),
    ...(baseline.target.kind === 'event' ? eventMeta(baseline.target.item, baseline.mode, t) : keywordMeta(baseline.target.item, t)),
    '',
    t('finalHeading'),
    item.description || t('missing'),
    t('conceptHeading'),
    item.conceptNote || t('missing'),
    t(baseline.mode === 'consult' ? 'consultInstructionHeading' : 'stormInstructionHeading'),
    instruction || t('missing'),
  ].join('\n')
}

export async function readHistoryAgentBaselineContextV1(input: {
  scope: HistoryAuthorScopeV1
  worldGroupId: number | null
  mode: HistoryAgentModeV1
  targetKind: HistoryAgentTargetKindV1
  targetId: number
  locale?: LangCode
}): Promise<string> {
  const locale = input.locale ?? 'zh-CN'
  if (locale === 'zh-CN') return formatHistoryAgentBaselineV1(await readHistoryAgentBaselineV1(input))
  const { prepareHistoryAnalysisLocale, historyAnalysisTranslator } = await import('../../i18n/history-analysis')
  await prepareHistoryAnalysisLocale(locale)
  return formatHistoryAgentBaselineV1(await readHistoryAgentBaselineV1(input), historyAnalysisTranslator(locale))
}
