import { useProjectCopy } from '../../i18n/project-copy-react'
import { inputAreaLayoutV1 } from '../../lib/input-area-layout'
import { ChevronDown, ChevronRight } from 'lucide-react'
import type {
  Chapter,
  HistoricalEra,
  HistoricalKeyword,
  HistoricalKeywordCategory,
} from '../../lib/types'
import { useTranslation } from '../../i18n'
import { historyUITranslator, historyEraLabel, historyCategoryLabel, historyEraOptions, historyCategoryOptions } from '../../i18n/history-ui'
import { CInput, CTextarea } from '../shared/CompositionInput'
import HistoryAgentWorkspace, { type HistoryAgentViewState } from './HistoryAgentWorkspace'
import HistoryChapterPicker from './HistoryChapterPicker'
import { InlineTextarea } from '../shared/InlineEdit'
import MarkdownReadView from '../shared/MarkdownReadView'
import { HistoryKeywordRefineButtonV1 } from './HistoryKeywordRefineAuthoring'

import type { LocalSaveAckV1, LocalSaveContractV1, LocalSaveIntentV1 } from '../../lib/authoring/local-save-evidence'

interface Props {
  localSaves?: Partial<Record<'description' | 'conceptNote', LocalSaveContractV1>>
  resizableInputs?: boolean
  keyword: HistoricalKeyword
  chapters: Chapter[]
  expanded: boolean
  canEdit: boolean
  consultActive: boolean
  stormActive: boolean
  consultAI: HistoryAgentViewState
  stormAI: HistoryAgentViewState
  onToggle: () => void
  onChange: (patch: Partial<HistoricalKeyword>, intent?: LocalSaveIntentV1) => void | Promise<void | LocalSaveAckV1>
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

export default function HistoryKeywordCard({
  resizableInputs = false, localSaves,
  keyword,
  chapters,
  expanded,
  canEdit,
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
  const eraLabel = historyEraLabel(lang, keyword.era), categoryLabel = historyCategoryLabel(lang, keyword.category)

  return (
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
            <span className="text-xs font-semibold text-accent">#{keyword.keyword}</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-bg-elevated text-text-muted">
              {categoryLabel}
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-bg-elevated text-text-muted">
              {eraLabel}
            </span>
          </div>
          {keyword.description && !expanded && (
            <p className="text-xs text-text-muted line-clamp-1 mt-1">{keyword.description}</p>
          )}
        </div>
        {expanded
          ? <ChevronDown className="w-4 h-4 text-text-muted shrink-0 mt-1" />
          : <ChevronRight className="w-4 h-4 text-text-muted shrink-0 mt-1" />}
      </button>

      {expanded && (
        <div className="px-4 pb-4 border-t border-border/50 pt-4 space-y-4">
          {canEdit && keyword.id != null && <HistoryKeywordRefineButtonV1 id={keyword.id} title={keyword.keyword}/>}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] text-text-muted mb-1">{t('keywordName')}</label>
              <CInput
                value={keyword.keyword}
                onChange={event => onChange({ keyword: event.target.value })}
                className="w-full px-2.5 py-1.5 bg-bg-base border border-border rounded-lg text-xs text-text-primary focus:outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="block text-[11px] text-text-muted mb-1">{t('categoryLabel')}</label>
              <select
                aria-label={t('keywordCategory')}
                value={keyword.category}
                onChange={event => onChange({ category: event.target.value as HistoricalKeywordCategory })}
                className="w-full px-2 py-1.5 bg-bg-base border border-border rounded-lg text-xs text-text-primary focus:outline-none focus:border-accent"
              >
                {historyCategoryOptions(lang).map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-text-muted mb-1">{t('applicablePeriod')}</label>
              <select
                aria-label={t('applicablePeriod')}
                value={keyword.era}
                onChange={event => onChange({ era: event.target.value as HistoricalEra })}
                className="w-full px-2 py-1.5 bg-bg-base border border-border rounded-lg text-xs text-text-primary focus:outline-none focus:border-accent"
              >
                {historyEraOptions(lang).map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-text-muted mb-1">{t('timeRangeOptional')}</label>
              <CInput
                value={keyword.customTimeRange || ''}
                onChange={event => onChange({ customTimeRange: event.target.value })}
                placeholder={t('timeRangeExample')}
                className="w-full px-2.5 py-1.5 bg-bg-base border border-border rounded-lg text-xs text-text-primary focus:outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="block text-[11px] text-text-muted mb-1">{t('locationOptional')}</label>
              <CInput
                value={keyword.location || ''}
                onChange={event => onChange({ location: event.target.value })}
                placeholder={t('locationExample')}
                className="w-full px-2.5 py-1.5 bg-bg-base border border-border rounded-lg text-xs text-text-primary focus:outline-none focus:border-accent"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-text-muted mb-1">
              {t('finalEntryBefore')}<span className="text-amber-500">{t('finalEntryProtected')}</span>{t('finalEntryAfter')}
            </label>
            {canEdit ? <InlineTextarea markdownRead minRows={3}
              inputAreaLayout={inputAreaLayoutV1(resizableInputs, 'history.keyword.description')}
              value={keyword.description}
              localSave={localSaves?.description}
                onChange={(description, intent) => intent ? onChange({ description }, intent) : onChange({ description })}
              placeholder={t('keywordEntryExample')}
              className="w-full h-24 p-2 bg-bg-base border border-border rounded-lg text-xs text-text-primary resize-y focus:outline-none focus:border-accent"
            /> : <MarkdownReadView value={keyword.description} label={copy.text('/source_9ada026d68ba2aa84aefa54e', { p0: keyword.keyword })} sourceField={localSaves?.description?.identity} readOnly />}
          </div>

          <div>
            <label className="block text-[11px] text-text-muted mb-1">{t('linkedChapters')}</label>
            <HistoryChapterPicker
              chapters={chapters}
              relatedChapterIds={keyword.relatedChapterIds}
              spacious
              onChange={relatedChapterIds => onChange({ relatedChapterIds })}
            />
          </div>

          <div>
            <label className="block text-[11px] text-text-muted mb-1">
              {t('conceptDirectionHelp')}
            </label>
            {canEdit ? <InlineTextarea markdownRead minRows={3}
              inputAreaLayout={inputAreaLayoutV1(resizableInputs, 'history.keyword.conceptNote')}
              value={keyword.conceptNote || ''}
              localSave={localSaves?.conceptNote}
                onChange={(conceptNote, intent) => intent ? onChange({ conceptNote }, intent) : onChange({ conceptNote })}
              placeholder={t('keywordDirectionExample')}
              className="w-full h-24 p-2 bg-bg-base border border-border rounded-lg text-xs text-text-primary resize-y focus:outline-none focus:border-accent"
            /> : <MarkdownReadView value={keyword.conceptNote ?? ''} label={copy.text('/source_ac7469c8dcb7a60b512a1e21', { p0: keyword.keyword })} sourceField={localSaves?.conceptNote?.identity} readOnly />}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-text-muted mb-1">
                {t('consultInstructionsLabel')}
              </label>
              <CTextarea
                inputAreaLayout={inputAreaLayoutV1(resizableInputs, 'history.keyword.consultPrompt')}
                value={keyword.consultPrompt || ''}
                onChange={event => onChange({ consultPrompt: event.target.value })}
                placeholder={t('keywordConsultExample')}
                className="w-full h-20 p-2 bg-bg-base border border-border rounded-lg text-xs text-text-primary resize-y focus:outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="block text-[11px] text-text-muted mb-1">
                {t('stormInstructionsLabel')}
              </label>
              <CTextarea
                inputAreaLayout={inputAreaLayoutV1(resizableInputs, 'history.keyword.stormPrompt')}
                value={keyword.stormPrompt || ''}
                onChange={event => onChange({ stormPrompt: event.target.value })}
                placeholder={t('keywordStormExample')}
                className="w-full h-20 p-2 bg-bg-base border border-border rounded-lg text-xs text-text-primary resize-y focus:outline-none focus:border-accent"
              />
            </div>
          </div>

          <HistoryAgentWorkspace
            canEdit={canEdit}
            consultActive={consultActive}
            stormActive={stormActive}
            consultAI={consultAI}
            stormAI={stormAI}
            savedConsult={keyword.aiConsult}
            savedStorm={keyword.aiBrainstorm}
            savedStormLabel={t('savedPeriodDetails')}
            savedStormMaxHeight="80"
            deleteLabel={t('deleteKeyword')}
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
  )
}
