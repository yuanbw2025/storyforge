import { useEffect, useState } from 'react'
import type { Reference, ReferenceAnalysisRun, ReferenceChunkAnalysis } from '../../lib/types/reference'
import type { FictionDimension } from '../../lib/types/import-session-data'
import { FICTION_DIMENSIONS } from '../../lib/types/import-session-data'
import { db } from '../../lib/db/schema'
import { loadSelectedBookAnalysisPreview } from '../../lib/community-works/local-preview'
import CommunityShareFlow from './CommunityShareFlow'
import { useTranslation } from '../../i18n'
import { communityDimensionLabel, displayCommunitySharing, type CommunitySharingKey } from '../../i18n/community-sharing'
import type { MessageParams } from '../../i18n/types'
import { CommunitySharingError } from '../../i18n/community-sharing-error'
import { CommunitySharingNotice } from './CommunitySharingNotice'

export default function AnalysisSharePanel({ reference, run, chunks, onClose }: {
  reference: Reference; run: ReferenceAnalysisRun; chunks: ReferenceChunkAnalysis[]; onClose: () => void
}) {
  const { lang, t: core } = useTranslation()
  const text = (key: CommunitySharingKey, params?: MessageParams) => displayCommunitySharing(lang, key, params)
  const [selectedIndices, setSelectedIndices] = useState<number[]>([])
  const [selectedDimensions, setSelectedDimensions] = useState<FictionDimension[]>([])
  const [commentary, setCommentary] = useState('')
  const [worldId, setWorldId] = useState<number | null>(null)
  const [failure, setFailure] = useState<{ cause: unknown } | null>(null)
  useEffect(() => {
    let active = true
    setWorldId(null); setFailure(null); setSelectedIndices([]); setSelectedDimensions([])
    void db.works.get(reference.workId).then(work => {
      if (!active) return
      if (work?.projectId === reference.projectId && work.worldId) setWorldId(work.worldId)
      else setFailure({ cause: new CommunitySharingError('errorAnalysisMissing') })
    }).catch(cause => { if (active) setFailure({ cause }) })
    return () => { active = false }
  }, [reference.projectId, reference.workId, run.id])
  const indices = [...new Set(chunks.map(chunk => chunk.chunkIndex))].sort((a, b) => a - b)
  const chosen = indices.filter(index => selectedIndices.includes(index))
  const dimensions = FICTION_DIMENSIONS.filter(key => selectedDimensions.includes(key))
  return <section aria-label={text('analysisSection')} className="space-y-4 bg-bg-surface border border-border rounded-xl p-4 mt-4">
    <div className="flex items-center justify-between gap-2"><h3 className="font-semibold">{text('analysisHeading')}</h3>
      <button type="button" onClick={onClose} aria-label={text('closeAnalysis')}>{core('common.close')}</button></div>
    <p className="text-xs text-text-muted">{text('analysisIntro', { version: run.version })}</p>
    {failure ? <CommunitySharingNotice locale={lang} notice={{ cause: failure.cause, fallback: 'ownerFailed' }} /> : !worldId && <p role="status">{text('ownerChecking')}</p>}
    <fieldset className="space-y-2" disabled={!worldId}>
      <legend className="text-sm font-medium">{text('chooseAnalysisItems', { selected: chosen.length, total: indices.length })}</legend>
      <div className="flex flex-wrap gap-3 text-xs"><button type="button" onClick={() => setSelectedIndices(indices)}>{text('selectAll')}</button>
        <button type="button" onClick={() => setSelectedIndices([])}>{text('clearSelections')}</button></div>
      <div className="max-h-44 overflow-y-auto space-y-1">{indices.map(index => {
        const chunk = chunks.find(item => item.chunkIndex === index)
        return <label key={index} className="flex gap-2 text-xs p-2 border border-border rounded">
          <input type="checkbox" className="shrink-0" checked={selectedIndices.includes(index)} onChange={event => setSelectedIndices(current =>
            event.target.checked ? [...current, index] : current.filter(value => value !== index))} />
          <span className="min-w-0 break-words" data-i18n-origin={chunk?.label ? 'author-original' : undefined}>{chunk?.label || text('part', { number: index + 1 })}</span></label>
      })}</div>
    </fieldset>
    <fieldset className="space-y-2" disabled={!worldId}>
      <legend className="text-sm font-medium">{text('chooseDimensions', { selected: dimensions.length, total: FICTION_DIMENSIONS.length })}</legend>
      <div className="flex flex-wrap gap-3 text-xs"><button type="button" onClick={() => setSelectedDimensions([...FICTION_DIMENSIONS])}>{text('selectAll')}</button>
        <button type="button" onClick={() => setSelectedDimensions([])}>{text('clearSelections')}</button></div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">{FICTION_DIMENSIONS.map(key => <label key={key} className="flex min-w-0 gap-2 text-xs p-2 border border-border rounded">
        <input type="checkbox" className="shrink-0" checked={selectedDimensions.includes(key)} onChange={event => setSelectedDimensions(current =>
          event.target.checked ? [...current, key] : current.filter(value => value !== key))} /><span className="min-w-0 break-words">{communityDimensionLabel(lang, key)}</span></label>)}</div>
    </fieldset>
    <label className="block text-xs">{text('commentaryLabel')}<textarea className="w-full p-2 border border-border rounded bg-bg-base"
      maxLength={100000} rows={3} value={commentary} onChange={event => setCommentary(event.target.value)} /></label>
    {worldId && chosen.length > 0 && dimensions.length > 0 && reference.id && run.id &&
      <CommunityShareFlow selectionRevision={`${run.id}:${chosen.join(',')}:${dimensions.join(',')}:${commentary}`}
        buildSnapshot={locale => loadSelectedBookAnalysisPreview({
          scope: { projectId: reference.projectId, worldId, workId: reference.workId },
          referenceId: reference.id!, analysisRunId: run.id!, selectedChunkIndices: chosen,
          selectedDimensions: dimensions, authorCommentary: commentary, publicRightsConfirmed: true, locale,
        })} />}
  </section>
}
