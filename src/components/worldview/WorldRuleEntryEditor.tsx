import { useTranslation } from '../../i18n'
import { worldRulesUiTranslator, worldRulePrioritiesPresentation } from '../../i18n/world-rules-ui'
import ResizableInputArea, { type AreaControlV1 } from '../shared/ResizableInputArea'
import { inputAreaLayoutV1 } from '../../lib/input-area-layout'
import { Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { useWorldSettingsLayout, WorldSettingsToolbar } from '../longform/WorldSettingsLayout'
import {
  isEntryEmpty,
} from '../../lib/types/world-rules'
import type { ConflictPriority, WorldRuleEntry } from '../../lib/types/world-rules'
import { CTextarea } from '../shared/CompositionInput'

interface Props {
  resizableInputs?: boolean
  toolbarActions?: ReactNode
  saveFeedback?: ReactNode
  selectedNode: string | null
  currentLabel: string
  currentHints: string[]
  currentEntry: WorldRuleEntry
  isCustomNode: boolean
  onFieldChange: (field: keyof WorldRuleEntry, value: string | ConflictPriority) => void
  onDeleteNode: () => void
  onClearEntry: () => void
}

export default function WorldRuleEntryEditor({
  resizableInputs = false,
  selectedNode,
  currentLabel,
  currentHints,
  currentEntry,
  isCustomNode,
  onFieldChange,
  onDeleteNode,
  onClearEntry,
  toolbarActions,
  saveFeedback,
}: Props) {
  const { lang } = useTranslation(), t = worldRulesUiTranslator(lang)
  const compact = useWorldSettingsLayout()
  const entryActions = selectedNode && <div className="flex items-center gap-2">
    {isCustomNode && <button onClick={onDeleteNode} className="text-xs text-red-400 hover:text-red-300 flex items-center gap-1">
      <Trash2 className="w-3 h-3" />{t('deleteNode')}</button>}
    {!isEntryEmpty(currentEntry) && <button onClick={onClearEntry} className="text-xs text-text-muted hover:text-red-400 flex items-center gap-1">
      <Trash2 className="w-3 h-3" />{t('clear')}</button>}
  </div>
  const renderHistoricalAnchors = (control?: AreaControlV1) => (
    <CTextarea
      ref={control?.ref}
      style={control?.style}
      onCompositionStartCapture={control?.compositionStart}
      onCompositionEndCapture={control?.compositionEnd}
      value={currentEntry.historicalAnchors ?? ''}
      onChange={event => onFieldChange('historicalAnchors', event.target.value)}
      placeholder={t('referencePlaceholder')}
      rows={5}
      className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-bg-base text-text-primary placeholder:text-text-muted/50 focus:ring-1 focus:ring-accent focus:border-accent resize-y"
    />
  )
  const historicalAnchorsLayout = inputAreaLayoutV1(resizableInputs, 'rules.historical')
  const renderFictionalAdaptations = (control?: AreaControlV1) => (
    <CTextarea
      ref={control?.ref}
      style={control?.style}
      onCompositionStartCapture={control?.compositionStart}
      onCompositionEndCapture={control?.compositionEnd}
      value={currentEntry.fictionalAdaptations ?? ''}
      onChange={event => onFieldChange('fictionalAdaptations', event.target.value)}
      placeholder={t('fictionPlaceholder')}
      rows={5}
      className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-bg-base text-text-primary placeholder:text-text-muted/50 focus:ring-1 focus:ring-accent focus:border-accent resize-y"
    />
  )
  const fictionalAdaptationsLayout = inputAreaLayoutV1(resizableInputs, 'rules.fictional')
  return (
    <div className={`flex-1 overflow-y-auto ${compact ? 'lf-world-rule-editor' : 'p-5'}`}>
      {compact && <WorldSettingsToolbar title={selectedNode ? currentLabel : t('selectDimension')} actions={<>
        {toolbarActions}
        {entryActions}
      </>} />}
      {selectedNode ? (
        <div className="space-y-5">
          {!compact && <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-text-primary">{currentLabel}</h3>
            {entryActions}
          </div>}

          {currentHints.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {currentHints.map(hint => (
                <span key={hint} className="text-xs px-2 py-0.5 rounded-full bg-bg-elevated text-text-muted border border-border">
                  {hint}
                </span>
              ))}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-text-secondary mb-1.5">{t('referenceLabel')}</label>
            {historicalAnchorsLayout ? <ResizableInputArea options={historicalAnchorsLayout}>{renderHistoricalAnchors}</ResizableInputArea> : renderHistoricalAnchors()}
            {saveFeedback}
          </div>

          <div>
            <label className="block text-sm font-medium text-text-secondary mb-1.5">{t('fictionLabel')}</label>
            {fictionalAdaptationsLayout ? <ResizableInputArea options={fictionalAdaptationsLayout}>{renderFictionalAdaptations}</ResizableInputArea> : renderFictionalAdaptations()}
            {saveFeedback}
          </div>

          <div>
            <label className="block text-sm font-medium text-text-secondary mb-2">{t('conflictLabel')}</label>
            <div className="flex gap-2">
              {worldRulePrioritiesPresentation(lang).map(({ value, label }) => (
                <button
                  key={value}
                  onClick={() => onFieldChange('priority', value)}
                  className={`px-3 py-1.5 text-xs rounded-lg border transition-colors ${
                    currentEntry.priority === value
                      ? value === 'historical'
                        ? 'bg-amber-500/20 border-amber-500/40 text-amber-400'
                        : value === 'fictional'
                          ? 'bg-purple-500/20 border-purple-500/40 text-purple-400'
                          : 'bg-accent/20 border-accent/40 text-accent'
                      : 'border-border text-text-muted hover:border-text-muted'
                  }`}
                >
                  {value === 'historical' ? '📜 ' : value === 'fictional' ? '✨ ' : '⚖️ '}
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center h-full text-text-muted">
          <span className="text-4xl mb-3">⚖️</span>
          <p className="text-sm">{t('selectSubcategoryHelp')}</p>
          <p className="text-xs mt-1">{t('overviewHelp')}</p>
        </div>
      )}
    </div>
  )
}
