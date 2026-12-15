import { useProjectCopy } from '../../i18n/project-copy-react'
import { HistoryEventRefineButtonV1 } from './HistoryEventAuthoring'
import { inputAreaLayoutV1 } from '../../lib/input-area-layout'
import { ChevronDown, ChevronRight } from 'lucide-react'
import type { Chapter, HistoricalEra, HistoricalTimelineEvent } from '../../lib/types'
import { useTranslation } from '../../i18n'
import { historyUITranslator, historyEraLabel, historyEraOptions, historyYearLabel } from '../../i18n/history-ui'
import { parseHistoricalYearInputV1 } from '../../lib/history/year'
import { CInput, CTextarea } from '../shared/CompositionInput'
import HistoryAgentWorkspace, { type HistoryAgentViewState } from './HistoryAgentWorkspace'
import HistoryChapterPicker from './HistoryChapterPicker'
import { InlineInput, InlineTextarea } from '../shared/InlineEdit'
import MarkdownReadView from '../shared/MarkdownReadView'

import { AuthorSaveGuardErrorV1 } from '../../lib/authoring/save-errors'
import type { LocalSaveAckV1, LocalSaveContractV1, LocalSaveIntentV1 } from '../../lib/authoring/local-save-evidence'

interface Props {
  localSaves?: Partial<Record<'description' | 'conceptNote', LocalSaveContractV1>>
  resizableInputs?: boolean
  event: HistoricalTimelineEvent
  chapters: Chapter[]
  expanded: boolean
  canEdit: boolean
  worldBadge?: { icon: string; name: string }
  consultActive: boolean
  stormActive: boolean
  consultAI: HistoryAgentViewState
  stormAI: HistoryAgentViewState
  onToggle: () => void
  onChange: (patch: Partial<HistoricalTimelineEvent>, intent?: LocalSaveIntentV1) => void | Promise<void | LocalSaveAckV1>
  onConsult: () => void
  onStorm: () => void
  onDelete: () => void
  onAcceptConsult: () => void
  onAcceptStorm: () => void
  onRejectConsult: () => void
  onRejectStorm: () => void
  onRetryConsult: () => void
  onRetryStorm: () => void
}

export default function HistoryTimelineEventCard({
  resizableInputs = false, localSaves,
  event,
  chapters,
  expanded,
  canEdit,
  worldBadge,
  consultActive,
  stormActive,
  consultAI,
  stormAI,
  onToggle,
  onChange,
  onConsult,
  onStorm,
  onDelete,
  onAcceptConsult,
  onAcceptStorm,
  onRejectConsult,
  onRejectStorm,
  onRetryConsult,
  onRetryStorm,
}: Props) {
  const { lang } = useTranslation(), t = historyUITranslator(lang)
  const copy = useProjectCopy()
  const eraLabel = historyEraLabel(lang, event.era), yearText = historyYearLabel(lang, event.year)

  return (
    <div className="relative">
      <span className={`absolute -left-[31px] top-3.5 w-2.5 h-2.5 rounded-full border-2 bg-bg-base transition-colors ${
        event.isHistorical
          ? 'border-blue-500 ring-4 ring-blue-500/10'
          : 'border-purple-500 ring-4 ring-purple-500/10'
      }`} />

      <div className={`rounded-xl border bg-bg-surface transition-all ${
        expanded
          ? 'border-accent/40 shadow-sm'
          : 'border-border hover:border-border-hover'
      }`}>
        <button
          type="button"
          onClick={onToggle}
          className="w-full flex items-start gap-3 px-4 py-3.5 text-left"
        >
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className="text-xs font-mono font-semibold text-text-secondary">
                {event.date} ({yearText})
              </span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-bg-elevated text-text-muted">
                {eraLabel}
              </span>
              <span className={`text-[10px] px-1.5 py-0.5 rounded border ${
                event.isHistorical
                  ? 'border-blue-500/20 text-blue-400 bg-blue-500/5'
                  : 'border-purple-500/20 text-purple-400 bg-purple-500/5'
              }`}>
                {event.isHistorical ? t('historicalAnchor') : t('fictionalEvent')}
              </span>
              {event.isHistorical && (
                <span className="text-[10px] text-amber-400/70" title={t('historicalAnchorHelp')}>
                  {t('aiMustRespect')}
                </span>
              )}
              {worldBadge && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-accent/10 text-accent border border-accent/20">
                  {worldBadge.icon}{worldBadge.name}
                </span>
              )}
            </div>
            <h4 className="text-sm font-medium text-text-primary truncate">{event.title}</h4>
            {!expanded && event.description && (
              <p className="text-xs text-text-muted line-clamp-1 mt-1">{event.description}</p>
            )}
          </div>
          {expanded
            ? <ChevronDown className="w-4 h-4 text-text-muted shrink-0 mt-1" />
            : <ChevronRight className="w-4 h-4 text-text-muted shrink-0 mt-1" />}
        </button>

        {expanded && (
          <div className="px-4 pb-4 border-t border-border/50 pt-4 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-text-muted mb-1">{t('eventNameLabel')}</label>
                <CInput
                  value={event.title}
                  onChange={change => onChange({ title: change.target.value })}
                  className="w-full px-2.5 py-1.5 bg-bg-base border border-border rounded-lg text-xs text-text-primary focus:outline-none focus:border-accent"
                />
              </div>
              <div>
                <label className="block text-[11px] text-text-muted mb-1">{t('historicalPeriod')}</label>
                <select
                  aria-label={t('historicalPeriod')}
                  value={event.era}
                  onChange={change => onChange({ era: change.target.value as HistoricalEra })}
                  className="w-full px-2 py-1.5 bg-bg-base border border-border rounded-lg text-xs text-text-primary focus:outline-none focus:border-accent"
                >
                  {historyEraOptions(lang).map(([key, label]) => (
                    <option key={key} value={key}>{label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-text-muted mb-1">{t('numericYearOptional')}</label>
                <InlineInput label={t('numericYear')}
                  value={event.year === null ? '' : String(event.year)}
                  onChange={value => {
                    let year: number | null
                    try { year = parseHistoricalYearInputV1(value) } catch { throw new AuthorSaveGuardErrorV1('invalidHistoricalYear') }
                    return onChange({ year })
                  }}
                  placeholder={t('numericYearPlaceholder')}
                  className="w-full px-2.5 py-1.5 bg-bg-base border border-border rounded-lg text-xs text-text-primary"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-text-muted mb-1">{t('dateDescription')}</label>
                <CInput
                  value={event.date}
                  onChange={change => onChange({ date: change.target.value })}
                  placeholder={t('dateExample')}
                  className="w-full px-2.5 py-1.5 bg-bg-base border border-border rounded-lg text-xs text-text-primary focus:outline-none focus:border-accent"
                />
              </div>
              <div>
                <label className="block text-[11px] text-text-muted mb-1">{t('timeRangeOptional')}</label>
                <CInput
                  value={event.customTimeRange || ''}
                  onChange={change => onChange({ customTimeRange: change.target.value })}
                  placeholder={t('timeRangeExample')}
                  className="w-full px-2.5 py-1.5 bg-bg-base border border-border rounded-lg text-xs text-text-primary focus:outline-none focus:border-accent"
                />
              </div>
              <div>
                <label className="block text-[11px] text-text-muted mb-1">{t('locationOptional')}</label>
                <CInput
                  value={event.location || ''}
                  onChange={change => onChange({ location: change.target.value })}
                  placeholder={t('locationExample')}
                  className="w-full px-2.5 py-1.5 bg-bg-base border border-border rounded-lg text-xs text-text-primary focus:outline-none focus:border-accent"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-text-muted mb-1">{t('eventAttributes')}</label>
                <div className="flex gap-2 h-[30px] items-center">
                  <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                    <input
                      type="radio"
                      checked={event.isHistorical}
                      onChange={() => onChange({ isHistorical: true })}
                      className="accent-blue-500"
                    />
                    <span className="text-text-secondary">{t('historicalFact')}</span>
                  </label>
                  <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                    <input
                      type="radio"
                      checked={!event.isHistorical}
                      onChange={() => onChange({ isHistorical: false })}
                      className="accent-purple-500"
                    />
                    <span className="text-text-secondary">{t('fictionalFact')}</span>
                  </label>
                </div>
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] text-text-muted mb-1">
                  {event.isHistorical ? t('historicalSource') : t('fictionalNotes')}
                </label>
                <CInput
                  value={event.source || ''}
                  onChange={change => onChange({ source: change.target.value })}
                  placeholder={event.isHistorical ? t('historicalSourceExample') : t('fictionalSourceExample')}
                  className="w-full px-2.5 py-1.5 bg-bg-base border border-border rounded-lg text-xs text-text-primary focus:outline-none focus:border-accent"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-text-muted mb-1">
                {t('finalEntryBefore')}<span className="text-amber-500">{t('finalEntryProtected')}</span>{t('finalEntryAfter')}
              </label>
              {canEdit ? <InlineTextarea markdownRead minRows={3}
                inputAreaLayout={inputAreaLayoutV1(resizableInputs, 'history.timeline.description')}
                value={event.description}
                localSave={localSaves?.description}
                onChange={(description, intent) => intent ? onChange({ description }, intent) : onChange({ description })}
                placeholder={t('eventEntryExample')}
                className="w-full h-24 p-2 bg-bg-base border border-border rounded-lg text-xs text-text-primary resize-y focus:outline-none focus:border-accent"
              /> : <MarkdownReadView value={event.description} label={copy.text('/source_edbb8c9f585bc593b1eb48b9', { p0: event.title })} sourceField={localSaves?.description?.identity} readOnly />}
            </div>

            <div>
              <label className="block text-[11px] text-text-muted mb-1">{t('plotImpactOptional')}</label>
              {canEdit ? <InlineTextarea markdownRead minRows={2}
                inputAreaLayout={inputAreaLayoutV1(resizableInputs, 'history.timeline.impact')}
                value={event.impact || ''}
                onChange={impact => onChange({ impact })}
                placeholder={t('plotImpactExample')}
                className="w-full h-20 p-2 bg-bg-base border border-border rounded-lg text-xs text-text-primary resize-y focus:outline-none focus:border-accent"
              /> : <MarkdownReadView value={event.impact ?? ''} label={copy.text('/source_02d743b18fffea09abcdb6cc', { p0: event.title })} sourceScope={localSaves?.description?.identity} readOnly />}
            </div>

            <div>
              <label className="block text-[11px] text-text-muted mb-1">{t('linkedChapters')}</label>
              <HistoryChapterPicker
                chapters={chapters}
                relatedChapterIds={event.relatedChapterIds}
                onChange={relatedChapterIds => onChange({ relatedChapterIds })}
              />
            </div>

            <div>
              <label className="block text-[11px] text-text-muted mb-1">
                {t('conceptDirectionHelp')}
              </label>
              {canEdit ? <InlineTextarea markdownRead minRows={3}
                inputAreaLayout={inputAreaLayoutV1(resizableInputs, 'history.timeline.conceptNote')}
                value={event.conceptNote || ''}
                localSave={localSaves?.conceptNote}
                onChange={(conceptNote, intent) => intent ? onChange({ conceptNote }, intent) : onChange({ conceptNote })}
                placeholder={t('eventDirectionExample')}
                className="w-full h-24 p-2 bg-bg-base border border-border rounded-lg text-xs text-text-primary resize-y focus:outline-none focus:border-accent"
              /> : <MarkdownReadView value={event.conceptNote ?? ''} label={copy.text('/source_ac7469c8dcb7a60b512a1e21', { p0: event.title })} sourceField={localSaves?.conceptNote?.identity} readOnly />}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-text-muted mb-1">
                  {t('consultInstructionsLabel')}
                </label>
                <CTextarea
                  inputAreaLayout={inputAreaLayoutV1(resizableInputs, 'history.timeline.consultPrompt')}
                  value={event.consultPrompt || ''}
                  onChange={change => onChange({ consultPrompt: change.target.value })}
                  placeholder={t('eventConsultExample')}
                  className="w-full h-20 p-2 bg-bg-base border border-border rounded-lg text-xs text-text-primary resize-y focus:outline-none focus:border-accent"
                />
              </div>
              <div>
                <label className="block text-[11px] text-text-muted mb-1">
                  {t('stormInstructionsLabel')}
                </label>
                <CTextarea
                  inputAreaLayout={inputAreaLayoutV1(resizableInputs, 'history.timeline.stormPrompt')}
                  value={event.stormPrompt || ''}
                  onChange={change => onChange({ stormPrompt: change.target.value })}
                  placeholder={t('eventStormExample')}
                  className="w-full h-20 p-2 bg-bg-base border border-border rounded-lg text-xs text-text-primary resize-y focus:outline-none focus:border-accent"
                />
              </div>
            </div>

            {canEdit && event.id != null && <HistoryEventRefineButtonV1 id={event.id} title={event.title}/>}
            <HistoryAgentWorkspace
              canEdit={canEdit}
              consultActive={consultActive}
              stormActive={stormActive}
              consultAI={consultAI}
              stormAI={stormAI}
              savedConsult={event.aiConsult}
              savedStorm={event.aiBrainstorm}
              savedStormLabel={t('savedBrainstormResult')}
              deleteLabel={t('deleteEvent')}
              onConsult={onConsult}
              onStorm={onStorm}
              onDelete={onDelete}
              onAcceptConsult={onAcceptConsult}
              onAcceptStorm={onAcceptStorm}
              onRejectConsult={onRejectConsult}
              onRejectStorm={onRejectStorm}
              onRetryConsult={onRetryConsult}
              onRetryStorm={onRetryStorm}
              onClearConsult={() => onChange({ aiConsult: undefined })}
              onClearStorm={() => onChange({ aiBrainstorm: undefined })}
            />
          </div>
        )}
      </div>
    </div>
  )
}
