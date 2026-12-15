import { CheckSquare, Square } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from '../../i18n'
import { displayContextPreview, displayContextPreviewFailure, contextPreviewOriginalDiagnostic, type ContextPreviewKey, type ContextPreviewFailureNotice } from '../../i18n/context-preview'
import { stateCardCategoryLabel } from '../../i18n/state-card'
import { RegisteredContextError } from '../../i18n/registered-context-error'
import { CanonResourceProviderError } from '../../i18n/canon-context-error'
import { prepareCanonContextLocale } from '../../i18n/canon-context'
import type { ChapterContextPreviewOperation } from '../../lib/editor/mounted-chapter-editor'
import type { StateCard } from '../../lib/types'
import type { ProseGatewayAssemblyV1 } from '../../lib/prose/gateway-context'

const OPERATION_LABELS: Record<ChapterContextPreviewOperation, ContextPreviewKey> = {
  generate: 'operationGenerate', continue: 'operationContinue', review: 'operationReview',
}

interface Props {
  operation: ChapterContextPreviewOperation
  assembly?: ProseGatewayAssemblyV1
  error?: ContextPreviewFailureNotice | string
  onOperationChange: (operation: ChapterContextPreviewOperation) => void
  onRefresh: () => void
  stateCards: StateCard[]
  matchedIds: number[]
  extraIds: number[]
  stateListExpanded: boolean
  onToggleStateList: () => void
  onToggleStateCard: (cardId: number) => void
}

export default function ChapterContextPreview({
  operation, assembly, error, onOperationChange, onRefresh,
  stateCards, matchedIds, extraIds, stateListExpanded, onToggleStateList, onToggleStateCard,
}: Props) {
  const { lang, t: core } = useTranslation()
  const t = (key: ContextPreviewKey, params?: import('../../i18n/types').MessageParams) => displayContextPreview(lang, key, params)
  const [, refreshResources] = useState(0)
  const [resourceFailure, setResourceFailure] = useState<{ locale: typeof lang; request: Props['error']; cause: unknown } | null>(null)
  useEffect(() => {
    const cause = typeof error === 'string' ? error : error?.cause
    if (!(cause instanceof RegisteredContextError || cause instanceof CanonResourceProviderError)) return
    let active = true
    setResourceFailure(null)
    void prepareCanonContextLocale(lang).then(() => { if (active) refreshResources(value => value + 1) })
      .catch(cause => { if (active) setResourceFailure({ locale: lang, request: error, cause }) })
    return () => { active = false }
  }, [lang, error])
  const failure = resourceFailure?.locale === lang && resourceFailure.request === error
    ? resourceFailure.cause : typeof error === 'string' ? error : error?.cause
  const diagnostic = error ? contextPreviewOriginalDiagnostic(failure) : undefined
  const execution = assembly?.contextGatewayExecution
  const packet = execution?.contextPacket
  const stateIds = [...new Set(packet?.sourceRefs.filter(ref => ref.table === 'stateCards').map(ref => ref.recordId) ?? [])]
  const mandatoryDossier = execution?.retrievalTrace.mandatory.some(ref => ref.resourceKey.endsWith(':consistency-dossier'))
  return (
    <section aria-label={t('sectionTitle')} className="mx-6 mb-3 max-h-80 overflow-y-auto rounded-xl border border-border bg-bg-elevated p-3 text-xs text-text-muted shadow-theme-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
        <label className="flex min-w-0 flex-wrap items-center gap-2 font-medium text-text-secondary">{t('purpose')}
          <select aria-label={t('purposeLabel')} value={operation} onChange={event => onOperationChange(event.target.value as ChapterContextPreviewOperation)} className="max-w-full rounded border border-border bg-bg-base p-1">
            {Object.entries(OPERATION_LABELS).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
          </select>
        </label>
        <button type="button" onClick={onRefresh} className="text-accent hover:text-accent-hover">{t('refresh')}</button>
      </div>
      <p>{t('snapshotHelp')}</p>
      {operation === 'review' && <p>{t('reviewHelp')}</p>}
      {error ? <div><p role="alert" className="mt-2 text-warning">{t('failed', { detail: displayContextPreviewFailure(lang, failure) })}</p>
        {diagnostic && <details className="mt-1"><summary>{core('startup.diagnostics')}</summary><pre className="whitespace-pre-wrap break-words" data-i18n-origin="original-diagnostic">{diagnostic}</pre></details>}</div>
        : !packet ? <p role="status" className="mt-2">{t('loading')}</p>
          : <div className="mt-2" data-testid="context-preview-packet">
            <p className="font-medium text-text-secondary">{t('packetSummary', { operation: t(OPERATION_LABELS[operation]), count: stateIds.length })}</p>
            {mandatoryDossier && <p>{t('dossierHelp')}</p>}
            <details className="mt-1">
              <summary>{t('sources')}</summary>
              <p className="break-all">{t('operationCode', { operation })} · {t('packetHashLabel')}<code data-i18n-origin="protocol">{packet.packetHash}</code></p>
              <p>{t('stateSourceIds', { ids: stateIds.length ? stateIds.join(t('listSeparator')) : t('none') })}</p>
              <pre className="mt-1 whitespace-pre-wrap break-words font-sans" data-context-packet-content>{packet.content}</pre>
            </details>
          </div>}

      {stateCards.length > 0 && (
        <div className="mt-2 pt-2 border-t border-border">
          <div className="flex items-center justify-between mb-1">
            <p className="font-medium text-text-secondary">{t('focusHeading', { matched: matchedIds.length, total: stateCards.length })}</p>
            <button
              type="button"
              onClick={onToggleStateList}
              className="text-accent hover:text-accent-hover text-xs"
            >
              {stateListExpanded ? t('collapseFocus') : t('expandFocus')}
            </button>
          </div>
          <p>{t('focusHelp')}</p>
          {stateListExpanded && (
            <div className="space-y-1 mt-1">
              {stateCards.map(card => {
                const cardId = card.id!
                const isMatched = matchedIds.includes(cardId)
                const isExtra = extraIds.includes(cardId)
                return (
                  <div key={cardId} className="flex items-center gap-1.5 rounded px-1 py-0.5">
                    <button
                      type="button"
                      aria-label={t('cardAria', { name: card.entityName })}
                      aria-pressed={isMatched || isExtra}
                      disabled={isMatched && !isExtra}
                      onClick={() => onToggleStateCard(cardId)}
                      className="flex-shrink-0"
                    >
                      {isMatched || isExtra
                        ? <CheckSquare className="w-3.5 h-3.5 text-accent" />
                        : <Square className="w-3.5 h-3.5 text-text-muted" />}
                    </button>
                    <span className="min-w-0 flex-1 break-words">{stateCardCategoryLabel(lang, card.category)} · <span data-i18n-origin="author">{card.entityName}</span></span>
                    {isMatched && !isExtra && <span className="text-accent/60">{t('ruleMatched')}</span>}
                    {isExtra && <span className="text-warning">{t('manualExtra')}</span>}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
