import { presentImpactPolicyReasonV1 } from '../../lib/agent/run/impact-downstream-policy'

import { editorUiTextV1 } from '../../i18n/editor-ui'
import type { LangCode } from '../../i18n/catalog'
import { getLang, useTranslation } from '../../i18n'
import { BookOpenCheck, Check, ClipboardList, Eye, GitBranch, Loader2, RefreshCw, Search, ShieldCheck, StickyNote, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { CInput, CTextarea } from '../shared/CompositionInput'
import type { ImpactPatchCandidateV1 } from '../../lib/agent/run/impact-patch-durable'
import type { ImpactOutlineRegenerationCandidateV1 } from '../../lib/agent/run/impact-outline-regeneration-durable'
import type { ImpactStoryTimelineRegenerationCandidateV1 } from '../../lib/agent/run/impact-story-timeline-regeneration-durable'
import type { ImpactDownstreamScheduleV1 } from '../../lib/agent/run/impact-downstream-schedule'
import type { ImpactAuthorReviewRecordV1, ImpactReviewDecisionV1 } from '../../lib/agent/run/impact-review-durable'
import type { ImpactRemediationPlanV1 } from '../../lib/consistency/impact-remediation-plan'
import { presentFutureStageTextV1, type FutureEvolutionPlanV1 } from '../../lib/outline/future-evolution'

interface ImpactPatchTarget {
  id: number
  title: string
  summary: string
}

interface ImpactOutlineRegenerationTarget extends ImpactPatchTarget {
  itemId: string
}

interface ImpactStoryTimelineRegenerationTarget {
  itemId: string
  id: number
  title: string
}

const IMPACT_REVIEW_ACTION_LABELS = (ownedLocale: LangCode): Record<string, string> => ({
  'review-source': editorUiTextV1(ownedLocale, 'ChapterEditorToolbar_4f8e2544'),
  'review-fact': editorUiTextV1(ownedLocale, 'ChapterEditorToolbar_c06d8d56'),
  'review-source-record': editorUiTextV1(ownedLocale, 'ChapterEditorToolbar_6969c222'),
  'review-derived-state': editorUiTextV1(ownedLocale, 'ChapterEditorToolbar_5b555cba'),
  'review-outline': editorUiTextV1(ownedLocale, 'ChapterEditorToolbar_de4bf4c7'),
  'review-downstream-chapter': editorUiTextV1(ownedLocale, 'ChapterEditorToolbar_b22cd1e0'),
})

interface Props {
  chapterTitle?: string
  isStreaming: boolean
  hasText: boolean
  organizingChapter: boolean
  hasOrganizationCandidate: boolean
  analyzingImpact: boolean
  impactInfo: string | null
  impactRemediationPlan: ImpactRemediationPlanV1 | null
  futureEvolutionPlan?: FutureEvolutionPlanV1 | null
  impactDownstreamSchedule: ImpactDownstreamScheduleV1 | null
  impactRemediationBusy: boolean
  impactRemediationReceipt: string | null
  impactRemediationError: string | null
  impactReviewItemId: string | null
  impactReviewDecision: ImpactReviewDecisionV1
  impactReviewNote: string
  impactReviewBusy: boolean
  impactReviewReceipt: string | null
  impactReviewError: string | null
  impactReviewRecords: ImpactAuthorReviewRecordV1[]
  impactPatchTargets: ImpactPatchTarget[]
  impactPatchTargetId: number | null
  impactPatchSummary: string
  impactPatchReason: string
  impactPatchCandidate: ImpactPatchCandidateV1 | null
  impactPatchBusy: boolean
  impactPatchError: string | null
  impactOutlineRegenerationTargets: ImpactOutlineRegenerationTarget[]
  impactOutlineRegenerationItemId: string | null
  impactOutlineRegenerationCandidate: ImpactOutlineRegenerationCandidateV1 | null
  impactOutlineRegenerationRecovering?: boolean
  impactOutlineRegenerationBusy: boolean
  impactOutlineRegenerationReceipt: string | null
  impactOutlineRegenerationError: string | null
  impactStoryTimelineRegenerationTargets: ImpactStoryTimelineRegenerationTarget[]
  impactStoryTimelineRegenerationItemId: string | null
  impactStoryTimelineRegenerationCandidate: ImpactStoryTimelineRegenerationCandidateV1 | null
  impactStoryTimelineRegenerationRecovering?: boolean
  impactStoryTimelineRegenerationBusy: boolean
  impactStoryTimelineRegenerationReceipt: string | null
  impactStoryTimelineRegenerationError: string | null
  hasOutline: boolean
  showOutlinePreview: boolean
  showReviewPanel: boolean
  consistencyAlertCount: number
  showNotePanel: boolean
  showSettingsLookup: boolean
  customInstruction: string
  perspectiveCharacterId: number | null
  perspectiveCharacters: Array<{ id: number; name: string }>
  omitContinue?: boolean
  omitGenerate?: boolean
  onGenerate: () => void
  onContinue: () => void
  onExpand: () => void
  onPolish: () => void
  onDeAI: () => void
  onOrganizeChapter: () => void
  onAnalyzeImpact: () => void
  onDismissImpact: () => void
  onImpactPatchTargetChange: (targetId: number | null) => void
  onImpactPatchSummaryChange: (value: string) => void
  onImpactPatchReasonChange: (value: string) => void
  onCreateImpactPatch: () => void
  onRunImpactRemediation: () => void
  onReplanImpactRemediation: () => void
  onImpactReviewItemChange: (itemId: string | null) => void
  onImpactReviewDecisionChange: (decision: ImpactReviewDecisionV1) => void
  onImpactReviewNoteChange: (value: string) => void
  onExecuteImpactReview: () => void
  onOpenImpactManualEntry: () => void
  onConfirmImpactPatch: () => void
  onRejectImpactPatch: () => void
  onImpactOutlineRegenerationItemChange: (itemId: string | null) => void
  onGenerateImpactOutlineRegeneration: () => void
  onConfirmImpactOutlineRegeneration: () => void
  onRejectImpactOutlineRegeneration: () => void
  onImpactStoryTimelineRegenerationItemChange: (itemId: string | null) => void
  onGenerateImpactStoryTimelineRegeneration: () => void
  onConfirmImpactStoryTimelineRegeneration: () => void
  onRejectImpactStoryTimelineRegeneration: () => void
  onToggleOutlinePreview: () => void
  onToggleReviewPanel: () => void
  onToggleNotePanel: () => void
  onToggleSettingsLookup: () => void
  onCustomInstructionChange: (value: string) => void
  onPerspectiveCharacterChange: (characterId: number | null) => void
}

export default function ChapterEditorToolbar({
  chapterTitle,
  isStreaming,
  hasText,
  organizingChapter,
  hasOrganizationCandidate,
  analyzingImpact,
  impactInfo,
  impactRemediationPlan,
  futureEvolutionPlan = null,
  impactDownstreamSchedule,
  impactRemediationBusy,
  impactRemediationReceipt,
  impactRemediationError,
  impactReviewItemId,
  impactReviewDecision,
  impactReviewNote,
  impactReviewBusy,
  impactReviewReceipt,
  impactReviewError,
  impactReviewRecords,
  impactPatchTargets,
  impactPatchTargetId,
  impactPatchSummary,
  impactPatchReason,
  impactPatchCandidate,
  impactPatchBusy,
  impactPatchError,
  impactOutlineRegenerationTargets,
  impactOutlineRegenerationItemId,
  impactOutlineRegenerationCandidate,
  impactOutlineRegenerationRecovering = false,
  impactOutlineRegenerationBusy,
  impactOutlineRegenerationReceipt,
  impactOutlineRegenerationError,
  impactStoryTimelineRegenerationTargets,
  impactStoryTimelineRegenerationItemId,
  impactStoryTimelineRegenerationCandidate,
  impactStoryTimelineRegenerationRecovering = false,
  impactStoryTimelineRegenerationBusy,
  impactStoryTimelineRegenerationReceipt,
  impactStoryTimelineRegenerationError,
  hasOutline,
  showOutlinePreview,
  showReviewPanel,
  consistencyAlertCount,
  showNotePanel,
  showSettingsLookup,
  customInstruction,
  perspectiveCharacterId,
  perspectiveCharacters,
  omitContinue,
  omitGenerate,
  onGenerate,
  onContinue,
  onExpand,
  onPolish,
  onDeAI,
  onOrganizeChapter,
  onAnalyzeImpact,
  onDismissImpact,
  onImpactPatchTargetChange,
  onImpactPatchSummaryChange,
  onImpactPatchReasonChange,
  onCreateImpactPatch,
  onRunImpactRemediation,
  onReplanImpactRemediation,
  onImpactReviewItemChange,
  onImpactReviewDecisionChange,
  onImpactReviewNoteChange,
  onExecuteImpactReview,
  onOpenImpactManualEntry,
  onConfirmImpactPatch,
  onRejectImpactPatch,
  onImpactOutlineRegenerationItemChange,
  onGenerateImpactOutlineRegeneration,
  onConfirmImpactOutlineRegeneration,
  onRejectImpactOutlineRegeneration,
  onImpactStoryTimelineRegenerationItemChange,
  onGenerateImpactStoryTimelineRegeneration,
  onConfirmImpactStoryTimelineRegeneration,
  onRejectImpactStoryTimelineRegeneration,
  onToggleOutlinePreview,
  onToggleReviewPanel,
  onToggleNotePanel,
  onToggleSettingsLookup,
  onCustomInstructionChange,
  onPerspectiveCharacterChange,
}: Props) {
  useTranslation()

  const [generationPromptOpen, setGenerationPromptOpen] = useState(false)
  const generateButtonRef = useRef<HTMLButtonElement>(null)
  const closeGenerationPrompt = () => {
    setGenerationPromptOpen(false)
    generateButtonRef.current?.focus()
  }
  const reviewedImpactItemIds = new Set(impactReviewRecords.map(record => record.output.itemId))
  const selectedImpactReview = impactReviewRecords.find(record => record.output.itemId === impactReviewItemId)
  const impactDownstreamFocus = impactDownstreamSchedule?.items.find(item => item.status === 'awaiting-confirmation')
    ?? impactDownstreamSchedule?.items.find(item => item.status === 'needs-manual-action')
    ?? impactDownstreamSchedule?.items.find(item => item.status === 'ready')
    ?? impactDownstreamSchedule?.items.find(item => item.status === 'blocked')
  return (
    <div className="flex flex-wrap gap-2 border-t border-border/60 bg-bg-surface/35 px-6 py-3">
      {!omitGenerate && <button ref={generateButtonRef} onClick={() => setGenerationPromptOpen(true)} disabled={isStreaming}
        className="rounded-md border border-accent/40 bg-accent/10 px-3 py-1.5 text-xs font-medium text-accent hover:bg-accent/20 disabled:opacity-50 transition-colors">
        {editorUiTextV1(getLang(), 'ChapterEditorToolbar_d3638872')}</button>}
      {generationPromptOpen && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/55 p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="chapter-generation-prompt-title"
            aria-describedby="chapter-generation-prompt-description"
            className="max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-2xl border border-border bg-bg-surface p-6 shadow-2xl"
            onKeyDown={event => {
              if (event.nativeEvent.isComposing) return
              if (event.key === 'Escape') { event.stopPropagation(); closeGenerationPrompt() }
              if (event.key === 'Tab') {
                const fields = event.currentTarget.querySelectorAll<HTMLElement>('textarea, button:not(:disabled)')
                const first = fields[0], last = fields[fields.length - 1]
                if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
                else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
              }
            }}>
            <h2 id="chapter-generation-prompt-title" className="text-lg font-medium text-text-primary">{editorUiTextV1(getLang(), 'ChapterEditorToolbar_b706c0dc')}</h2>
            {chapterTitle && <p className="mt-1 break-words text-sm text-text-secondary">{chapterTitle}</p>}
            <p id="chapter-generation-prompt-description" className="my-3 text-sm text-text-secondary">
              {editorUiTextV1(getLang(), 'ChapterEditorToolbar_937166cc')}</p>
            <CTextarea autoFocus aria-label={editorUiTextV1(getLang(), 'ChapterEditorToolbar_59ce491d')} rows={6} value={customInstruction}
              onChange={event => onCustomInstructionChange(event.target.value)}
              placeholder={editorUiTextV1(getLang(), 'ChapterEditorToolbar_05bbabb4')}
              className="w-full resize-y rounded-lg border border-border bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none" />
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={closeGenerationPrompt}
                className="rounded-lg border border-border px-4 py-2 text-sm text-text-secondary hover:bg-bg-elevated">{editorUiTextV1(getLang(), 'ChapterEditorToolbar_2cd0f3be')}</button>
              <button type="button" disabled={isStreaming} data-diagnostic-action="generate" onClick={() => { closeGenerationPrompt(); onGenerate() }}
                className="rounded-lg bg-accent px-4 py-2 text-sm text-white hover:bg-accent-hover disabled:opacity-50">{editorUiTextV1(getLang(), 'ChapterEditorToolbar_59dd45d3')}</button>
            </div>
          </div>
        </div>
      )}
      {!omitContinue && <button onClick={onContinue} disabled={isStreaming || !hasText}
        className="rounded-md border border-border bg-bg-elevated px-3 py-1.5 text-xs text-text-secondary hover:text-text-primary disabled:opacity-50 transition-colors">
        {editorUiTextV1(getLang(), 'ChapterEditorToolbar_602a65c8')}</button>}
      <button onClick={onExpand} disabled={isStreaming}
        className="rounded-md border border-border bg-bg-elevated px-3 py-1.5 text-xs text-text-secondary hover:text-text-primary disabled:opacity-50 transition-colors">
        {editorUiTextV1(getLang(), 'ChapterEditorToolbar_e06aa356')}</button>
      <button onClick={onPolish} disabled={isStreaming}
        className="rounded-md border border-border bg-bg-elevated px-3 py-1.5 text-xs text-text-secondary hover:text-text-primary disabled:opacity-50 transition-colors">
        {editorUiTextV1(getLang(), 'ChapterEditorToolbar_d98c4888')}</button>
      <button onClick={onDeAI} disabled={isStreaming}
        className="rounded-md border border-border bg-bg-elevated px-3 py-1.5 text-xs text-text-secondary hover:text-text-primary disabled:opacity-50 transition-colors">
        {editorUiTextV1(getLang(), 'ChapterEditorToolbar_164d7714')}</button>
      <button onClick={onOrganizeChapter} disabled={isStreaming || !hasText}
        title={editorUiTextV1(getLang(), 'ChapterEditorToolbar_7c31b6c1')}
        className="flex items-center gap-1 px-3 py-1.5 bg-emerald-500/10 text-emerald-400 text-xs rounded-md hover:bg-emerald-500/20 disabled:opacity-50 transition-colors">
        {organizingChapter
          ? <Loader2 className="w-3 h-3 animate-spin" />
          : <ClipboardList className="w-3 h-3" />}
        {organizingChapter ? editorUiTextV1(getLang(), 'ChapterEditorToolbar_d7c9ce1e') : hasOrganizationCandidate ? editorUiTextV1(getLang(), 'ChapterEditorToolbar_ae1ed165') : editorUiTextV1(getLang(), 'ChapterEditorToolbar_6f831059')}
      </button>
      <button onClick={onAnalyzeImpact} disabled={analyzingImpact || !hasText}
        title={editorUiTextV1(getLang(), 'ChapterEditorToolbar_79cb9ba7')}
        className="flex items-center gap-1 px-3 py-1.5 bg-amber-500/10 text-amber-400 text-xs rounded-md hover:bg-amber-500/20 disabled:opacity-50 transition-colors">
        <ClipboardList className="w-3 h-3" />
        {analyzingImpact ? editorUiTextV1(getLang(), 'ChapterEditorToolbar_0406d4e6') : editorUiTextV1(getLang(), 'ChapterEditorToolbar_b2a3fc7a')}
      </button>
      {impactInfo && (
        <div className="basis-full space-y-2 rounded-md border border-amber-500/20 bg-amber-500/5 px-3 py-2 text-xs text-warning">
          <div className="flex items-start gap-2">
            <span className="flex-1">{impactInfo}</span>
            <button onClick={onDismissImpact} aria-label={editorUiTextV1(getLang(), 'ChapterEditorToolbar_1dc9ee13')} className="text-text-secondary hover:text-text-primary"><X className="h-3.5 w-3.5" /><span className="sr-only">×</span></button>
          </div>
          {impactRemediationPlan && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded border border-border/70 bg-bg-elevated/60 px-2 py-1.5 text-xs text-text-secondary">
              <span>{editorUiTextV1(getLang(), 'ChapterEditorToolbar_1c9c198d')} {impactRemediationPlan.counts.total} {editorUiTextV1(getLang(), 'ChapterEditorToolbar_49ccde43')}</span>
              <span>{editorUiTextV1(getLang(), 'ChapterEditorToolbar_d9575e47')} {impactRemediationPlan.counts.deterministic}</span>
              <span>{editorUiTextV1(getLang(), 'ChapterEditorToolbar_f5a575c5')} {impactReviewRecords.length}/{impactRemediationPlan.counts.authorConfirmed}</span>
              <span className="ml-auto text-text-secondary">{editorUiTextV1(getLang(), 'ChapterEditorToolbar_0f6b1949')} {impactRemediationPlan.planHash.slice(0, 12)}</span>
              {impactRemediationPlan.counts.deterministic > 0 && (
                <button
                  onClick={onRunImpactRemediation}
                  disabled={impactRemediationBusy}
                  title={editorUiTextV1(getLang(), 'ChapterEditorToolbar_2454288d')}
                  className="flex items-center gap-1 rounded border border-amber-400/30 bg-amber-400/10 px-2 py-1 text-xs text-warning hover:bg-amber-400/20 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3 w-3 ${impactRemediationBusy ? 'animate-spin' : ''}`} />
                  {impactRemediationBusy ? editorUiTextV1(getLang(), 'ChapterEditorToolbar_a577d11b') : editorUiTextV1(getLang(), 'ChapterEditorToolbar_29be7f66')}
                </button>
              )}
              <button
                onClick={onReplanImpactRemediation}
                disabled={impactRemediationBusy}
                title={editorUiTextV1(getLang(), 'ChapterEditorToolbar_5b09ae2f')}
                className="flex items-center gap-1 rounded border border-sky-400/30 bg-sky-400/10 px-2 py-1 text-xs text-info hover:bg-sky-400/20 disabled:opacity-50"
              >
                <RefreshCw className={`h-3 w-3 ${impactRemediationBusy ? 'animate-spin' : ''}`} />
                {editorUiTextV1(getLang(), 'ChapterEditorToolbar_7e329748')}</button>
            </div>
          )}
          {futureEvolutionPlan && (
            <div
              aria-label={editorUiTextV1(getLang(), 'ChapterEditorToolbar_f4bf52de')}
              className="space-y-1.5 rounded border border-emerald-400/20 bg-bg-elevated px-2 py-2 text-xs text-text-secondary"
            >
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-success">{editorUiTextV1(getLang(), 'ChapterEditorToolbar_bbdbfd4c')}</span>
                <span>{editorUiTextV1(getLang(), 'ChapterEditorToolbar_2d3d64bf')} {futureEvolutionPlan.frontier.protectedOutlineNodeIds.length} {editorUiTextV1(getLang(), 'ChapterEditorToolbar_7b5a5d75')}</span>
                <span>{editorUiTextV1(getLang(), 'ChapterEditorToolbar_54401d21')} {futureEvolutionPlan.frontier.futureOutlineNodeIds.length} {editorUiTextV1(getLang(), 'ChapterEditorToolbar_7b5a5d75')}</span>
                <span>{editorUiTextV1(getLang(), 'ChapterEditorToolbar_5ad4bf65')} {futureEvolutionPlan.futureTargets.filter(target => target.detailStatus === 'missing').length} {editorUiTextV1(getLang(), 'ChapterEditorToolbar_7b5a5d75')}</span>
                <span className="ml-auto text-text-secondary">{editorUiTextV1(getLang(), 'ChapterEditorToolbar_0f6b1949')} {futureEvolutionPlan.planHash.slice(0, 12)}</span>
              </div>
              <div className="flex flex-wrap gap-1">
                {futureEvolutionPlan.stages.map((stage, index) => (
                  <span
                    key={stage.id}
                    className={`rounded border px-1.5 py-0.5 ${stage.readiness === 'ready'
                      ? 'border-emerald-400/20 text-success'
                      : 'border-border text-text-secondary'}`}
                    title={editorUiTextV1(getLang(), 'ChapterEditorToolbar_c0f6328a', { p0: presentFutureStageTextV1(getLang(), stage, 'purpose') })}
                  >
                    {index + 1}. {presentFutureStageTextV1(getLang(), stage, 'label')}{stage.readiness === 'empty-target' ? editorUiTextV1(getLang(), 'ChapterEditorToolbar_f26037cd') : ''}
                  </span>
                ))}
              </div>
              <div className="text-success">
                {editorUiTextV1(getLang(), 'ChapterEditorToolbar_e084a38d')}</div>
            </div>
          )}
          {impactDownstreamSchedule && (
            <div
              aria-label={editorUiTextV1(getLang(), 'ChapterEditorToolbar_224b2517')}
              className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded border border-indigo-400/20 bg-bg-elevated px-2 py-1.5 text-xs text-text-secondary"
            >
              <span className="text-info">
                {editorUiTextV1(getLang(), 'ChapterEditorToolbar_eca29e90')} {impactDownstreamSchedule.counts.completed}/{impactDownstreamSchedule.items.length}
              </span>
              <span>{editorUiTextV1(getLang(), 'ChapterEditorToolbar_37d7ba04')} {impactDownstreamSchedule.counts.ready}</span>
              <span>{editorUiTextV1(getLang(), 'ChapterEditorToolbar_a8b0bd9c')} {impactDownstreamSchedule.counts['awaiting-confirmation']}</span>
              <span>{editorUiTextV1(getLang(), 'ChapterEditorToolbar_750ed7bb')} {impactDownstreamSchedule.counts.blocked}</span>
              <span>{editorUiTextV1(getLang(), 'ChapterEditorToolbar_d36e244d')} {impactDownstreamSchedule.counts['needs-manual-action']}</span>
              <span className={`ml-auto ${impactDownstreamSchedule.settled ? 'text-success' : 'text-text-secondary'}`}>
                {impactDownstreamSchedule.settled ? editorUiTextV1(getLang(), 'ChapterEditorToolbar_de7d101c') : editorUiTextV1(getLang(), 'ChapterEditorToolbar_c4ed9515', { p0: String(impactDownstreamSchedule.scheduleHash.slice(0, 12)) })}
              </span>
              {impactDownstreamFocus && (
                <span aria-label={editorUiTextV1(getLang(), 'ChapterEditorToolbar_97d18c99')} className="basis-full text-info">
                  {editorUiTextV1(getLang(), 'ChapterEditorToolbar_9c8eb75c')} {impactDownstreamFocus.policyId}：{presentImpactPolicyReasonV1(getLang(), impactDownstreamFocus.policyId, impactDownstreamFocus.policyReason)}
                  {impactDownstreamFocus.manualModule ? editorUiTextV1(getLang(), 'ChapterEditorToolbar_55b09d83', { p0: String(impactDownstreamFocus.manualModule) }) : ''}
                </span>
              )}
            </div>
          )}
          {impactRemediationPlan && impactRemediationPlan.counts.authorConfirmed > 0 && (
            <div className="space-y-2 rounded border border-sky-400/20 bg-bg-elevated px-2 py-2 text-xs text-text-secondary">
              <div className="text-info">{editorUiTextV1(getLang(), 'ChapterEditorToolbar_74fffa83')}</div>
              <div className="grid gap-2 md:grid-cols-[minmax(180px,1.2fr)_auto_minmax(180px,1fr)_auto]">
                <label className="flex min-w-0 items-center gap-2 rounded border border-border bg-bg-elevated px-2 text-text-secondary">
                  <span className="sr-only">{editorUiTextV1(getLang(), 'ChapterEditorToolbar_f878b3e2')}</span>
                  <select
                    aria-label={editorUiTextV1(getLang(), 'ChapterEditorToolbar_f878b3e2')}
                    value={impactReviewItemId ?? ''}
                    onChange={event => onImpactReviewItemChange(event.target.value || null)}
                    className="min-w-0 flex-1 bg-transparent py-1.5 text-xs text-text-primary outline-none"
                    disabled={impactReviewBusy}
                  >
                    <option value="">{editorUiTextV1(getLang(), 'ChapterEditorToolbar_9f45c579')}</option>
                    {impactRemediationPlan.items
                      .filter(item => item.mode === 'author-confirmed')
                      .map(item => (
                        <option key={item.id} value={item.id}>
                          {IMPACT_REVIEW_ACTION_LABELS(getLang())[item.action] ?? editorUiTextV1(getLang(), 'ChapterEditorToolbar_4a573aef')} · {item.table}#{item.recordId ?? editorUiTextV1(getLang(), 'ChapterEditorToolbar_63ec276c')}
                          {reviewedImpactItemIds.has(item.id) ? editorUiTextV1(getLang(), 'ChapterEditorToolbar_2dabf532') : ''}
                        </option>
                      ))}
                  </select>
                </label>
                <div className="flex items-center rounded border border-border bg-bg-elevated p-0.5" role="group" aria-label={editorUiTextV1(getLang(), 'ChapterEditorToolbar_f0860cf6')}>
                  <button
                    type="button"
                    onClick={() => onImpactReviewDecisionChange('acknowledged')}
                    aria-pressed={impactReviewDecision === 'acknowledged'}
                    className={`rounded px-2 py-1 text-xs transition-colors ${impactReviewDecision === 'acknowledged' ? 'bg-emerald-500/15 text-success' : 'text-text-secondary hover:text-text-primary'}`}
                    disabled={impactReviewBusy}
                  >
                    {editorUiTextV1(getLang(), 'ChapterEditorToolbar_d56a511f')}</button>
                  <button
                    type="button"
                    onClick={() => onImpactReviewDecisionChange('needs-manual-action')}
                    aria-pressed={impactReviewDecision === 'needs-manual-action'}
                    className={`rounded px-2 py-1 text-xs transition-colors ${impactReviewDecision === 'needs-manual-action' ? 'bg-amber-500/15 text-warning' : 'text-text-secondary hover:text-text-primary'}`}
                    disabled={impactReviewBusy}
                  >
                    {editorUiTextV1(getLang(), 'ChapterEditorToolbar_a02d4027')}</button>
                </div>
                <CInput
                  aria-label={editorUiTextV1(getLang(), 'ChapterEditorToolbar_fe355ec1')}
                  value={impactReviewNote}
                  onChange={event => onImpactReviewNoteChange(event.target.value)}
                  placeholder={editorUiTextV1(getLang(), 'ChapterEditorToolbar_f71f01bf')}
                  className="rounded border border-border bg-bg-elevated px-2 py-1.5 text-xs text-text-primary focus:outline-none focus:border-accent"
                  disabled={impactReviewBusy}
                />
                <button
                  type="button"
                  onClick={onExecuteImpactReview}
                  disabled={impactReviewBusy || !impactReviewItemId || impactReviewNote.trim().length < 2}
                  title={editorUiTextV1(getLang(), 'ChapterEditorToolbar_e663e485')}
                  className="flex items-center justify-center gap-1 rounded border border-sky-400/30 bg-sky-400/10 px-3 py-1.5 text-xs text-info hover:bg-sky-400/20 disabled:opacity-50"
                >
                  {impactReviewBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                  {impactReviewBusy ? editorUiTextV1(getLang(), 'ChapterEditorToolbar_be001aba') : editorUiTextV1(getLang(), 'ChapterEditorToolbar_c843e1cf')}
                </button>
              </div>
              {selectedImpactReview && (
                <div className="flex flex-wrap gap-x-2 gap-y-1 text-[10px] text-text-secondary">
                  <span className={selectedImpactReview.output.decision === 'needs-manual-action' ? 'text-warning' : 'text-success'}>
                    {editorUiTextV1(getLang(), 'ChapterEditorToolbar_0da2cf29')}{selectedImpactReview.output.decision === 'needs-manual-action' ? editorUiTextV1(getLang(), 'ChapterEditorToolbar_a02d4027') : editorUiTextV1(getLang(), 'ChapterEditorToolbar_d56a511f')}
                  </span>
                  <span>{selectedImpactReview.output.note}</span>
                  <span>{editorUiTextV1(getLang(), 'ChapterEditorToolbar_976dfb62')} {selectedImpactReview.receiptHash.slice(0, 12)}</span>
                  {selectedImpactReview.output.decision === 'needs-manual-action' && (
                    <button
                      type="button"
                      onClick={onOpenImpactManualEntry}
                      className="inline-flex items-center gap-1 rounded border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-[10px] text-warning hover:bg-amber-400/20"
                      title={editorUiTextV1(getLang(), 'ChapterEditorToolbar_c86f8354')}
                    >
                      <BookOpenCheck className="h-3 w-3" />{editorUiTextV1(getLang(), 'ChapterEditorToolbar_27ece161')}</button>
                  )}
                </div>
              )}
              {impactReviewReceipt && <div className="text-[10px] text-success">{editorUiTextV1(getLang(), 'ChapterEditorToolbar_99916bd1')} {impactReviewReceipt.slice(0, 12)}</div>}
              {impactReviewError && <div role="alert" className="text-xs text-error">{impactReviewError}</div>}
            </div>
          )}
          {impactOutlineRegenerationTargets.length > 0
            && !impactOutlineRegenerationCandidate
            && !impactStoryTimelineRegenerationCandidate
            && !impactPatchCandidate && (
            <div className="space-y-2 rounded border border-violet-400/20 bg-violet-400/5 p-2">
              <div className="text-xs text-violet-200">
                {editorUiTextV1(getLang(), 'ChapterEditorToolbar_43a74cc9')}</div>
              <div className="grid gap-2 md:grid-cols-[minmax(220px,1fr)_auto]">
                <label className="flex items-center gap-2 rounded border border-border bg-bg-elevated px-2 text-text-secondary">
                  <RefreshCw className="h-3.5 w-3.5 shrink-0" />
                  <span className="sr-only">{editorUiTextV1(getLang(), 'ChapterEditorToolbar_48614fea')}</span>
                  <select
                    aria-label={editorUiTextV1(getLang(), 'ChapterEditorToolbar_48614fea')}
                    value={impactOutlineRegenerationItemId ?? ''}
                    onChange={event => onImpactOutlineRegenerationItemChange(event.target.value || null)}
                    className="min-w-0 flex-1 bg-transparent py-1.5 text-xs text-text-primary outline-none"
                    disabled={impactOutlineRegenerationBusy}
                  >
                    <option value="">{editorUiTextV1(getLang(), 'ChapterEditorToolbar_2a6b47ef')}</option>
                    {impactOutlineRegenerationTargets.map(target => (
                      <option key={target.itemId} value={target.itemId}>{target.title} · {target.summary || editorUiTextV1(getLang(), 'ChapterEditorToolbar_8cac884b')}</option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  onClick={onGenerateImpactOutlineRegeneration}
                  disabled={impactOutlineRegenerationBusy || !impactOutlineRegenerationItemId}
                  title={editorUiTextV1(getLang(), 'ChapterEditorToolbar_5aafde7e')}
                  className="flex items-center justify-center gap-1 rounded border border-violet-400/30 bg-violet-400/10 px-3 py-1.5 text-xs text-violet-200 hover:bg-violet-400/20 disabled:opacity-50"
                >
                  {impactOutlineRegenerationBusy
                    ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    : <RefreshCw className="h-3.5 w-3.5" />}
                  {impactOutlineRegenerationBusy ? editorUiTextV1(getLang(), 'ChapterEditorToolbar_a577d11b') : editorUiTextV1(getLang(), 'ChapterEditorToolbar_cec5c9bf')}
                </button>
              </div>
            </div>
          )}
          {impactOutlineRegenerationCandidate && !impactStoryTimelineRegenerationCandidate && (
            <div className="space-y-2 rounded border border-violet-400/25 bg-bg-elevated/70 p-2 text-text-secondary">
              <div className="text-xs text-text-secondary">{impactOutlineRegenerationRecovering
                ? editorUiTextV1(getLang(), 'ChapterEditorToolbar_9915830f')
                : editorUiTextV1(getLang(), 'ChapterEditorToolbar_185a350f')}</div>
              <div className="whitespace-pre-wrap text-xs text-text-primary">{impactOutlineRegenerationCandidate.result.summary}</div>
              <div className="text-xs text-text-secondary">{editorUiTextV1(getLang(), 'ChapterEditorToolbar_da3ce9b4')}{impactOutlineRegenerationCandidate.result.reason}</div>
              <div className="text-[10px] text-text-secondary">{editorUiTextV1(getLang(), 'ChapterEditorToolbar_b64148c1')}{impactOutlineRegenerationCandidate.result.evidenceRefs.join('、')}</div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onConfirmImpactOutlineRegeneration}
                  disabled={impactOutlineRegenerationBusy}
                  className="flex items-center gap-1 rounded border border-emerald-400/30 bg-emerald-400/10 px-3 py-1.5 text-xs text-success hover:bg-emerald-400/20 disabled:opacity-50"
                >
                  {impactOutlineRegenerationBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                  {impactOutlineRegenerationRecovering ? editorUiTextV1(getLang(), 'ChapterEditorToolbar_0b959194') : editorUiTextV1(getLang(), 'ChapterEditorToolbar_18cfc98f')}
                </button>
                <button
                  type="button"
                  onClick={onRejectImpactOutlineRegeneration}
                  disabled={impactOutlineRegenerationBusy || impactOutlineRegenerationRecovering}
                  className="flex items-center gap-1 rounded border border-border bg-bg-surface px-3 py-1.5 text-xs text-text-secondary hover:text-text-primary disabled:opacity-50"
                >
                  <X className="h-3.5 w-3.5" />{editorUiTextV1(getLang(), 'ChapterEditorToolbar_287a54ae')}</button>
                <span className="text-[10px] text-text-secondary">{editorUiTextV1(getLang(), 'editorChildRun')} {impactOutlineRegenerationCandidate.candidateHash.slice(0, 12)}</span>
              </div>
            </div>
          )}
          {impactStoryTimelineRegenerationTargets.length > 0
            && !impactStoryTimelineRegenerationCandidate
            && !impactOutlineRegenerationCandidate
            && !impactPatchCandidate && (
            <div className="space-y-2 rounded border border-cyan-400/20 bg-cyan-400/5 p-2">
              <div className="text-xs text-cyan-200">
                {editorUiTextV1(getLang(), 'ChapterEditorToolbar_4e20ce36')}</div>
              <div className="grid gap-2 md:grid-cols-[minmax(220px,1fr)_auto]">
                <label className="flex items-center gap-2 rounded border border-border bg-bg-elevated px-2 text-text-secondary">
                  <RefreshCw className="h-3.5 w-3.5 shrink-0" />
                  <span className="sr-only">{editorUiTextV1(getLang(), 'ChapterEditorToolbar_db5568f9')}</span>
                  <select
                    aria-label={editorUiTextV1(getLang(), 'ChapterEditorToolbar_db5568f9')}
                    value={impactStoryTimelineRegenerationItemId ?? ''}
                    onChange={event => onImpactStoryTimelineRegenerationItemChange(event.target.value || null)}
                    className="min-w-0 flex-1 bg-transparent py-1.5 text-xs text-text-primary outline-none"
                    disabled={impactStoryTimelineRegenerationBusy}
                  >
                    <option value="">{editorUiTextV1(getLang(), 'ChapterEditorToolbar_b202ab7e')}</option>
                    {impactStoryTimelineRegenerationTargets.map(target => (
                      <option key={target.itemId} value={target.itemId}>{target.title} {editorUiTextV1(getLang(), 'ChapterEditorToolbar_59035b62')}{target.id}</option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  onClick={onGenerateImpactStoryTimelineRegeneration}
                  disabled={impactStoryTimelineRegenerationBusy || !impactStoryTimelineRegenerationItemId}
                  title={editorUiTextV1(getLang(), 'ChapterEditorToolbar_05abf6f2')}
                  className="flex items-center justify-center gap-1 rounded border border-cyan-400/30 bg-cyan-400/10 px-3 py-1.5 text-xs text-cyan-200 hover:bg-cyan-400/20 disabled:opacity-50"
                >
                  {impactStoryTimelineRegenerationBusy
                    ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    : <RefreshCw className="h-3.5 w-3.5" />}
                  {impactStoryTimelineRegenerationBusy ? editorUiTextV1(getLang(), 'ChapterEditorToolbar_a577d11b') : editorUiTextV1(getLang(), 'ChapterEditorToolbar_ec9f1a1d')}
                </button>
              </div>
            </div>
          )}
          {impactStoryTimelineRegenerationCandidate && !impactOutlineRegenerationCandidate && (
            <div className="space-y-2 rounded border border-cyan-400/25 bg-bg-elevated/70 p-2 text-text-secondary">
              <div className="text-xs text-text-secondary">
                {editorUiTextV1(getLang(), 'editorH57Child')}{impactStoryTimelineRegenerationCandidate.targetBaseline.title}；{impactStoryTimelineRegenerationRecovering
                  ? editorUiTextV1(getLang(), 'ChapterEditorToolbar_64d84faf')
                  : editorUiTextV1(getLang(), 'ChapterEditorToolbar_3f1bca27')}
              </div>
              <div className="grid gap-1 text-xs md:grid-cols-2">
                <div className="rounded border border-border/70 bg-bg-surface/60 p-2">
                  <div className="text-text-secondary">{editorUiTextV1(getLang(), 'ChapterEditorToolbar_1220fd23')}</div>
                  <div>{editorUiTextV1(getLang(), 'ChapterEditorToolbar_2bfff958')}{impactStoryTimelineRegenerationCandidate.targetBaseline.storyTime || editorUiTextV1(getLang(), 'ChapterEditorToolbar_97cdcdb8')}</div>
                  <div>{editorUiTextV1(getLang(), 'ChapterEditorToolbar_dc84d157')}{impactStoryTimelineRegenerationCandidate.targetBaseline.importance}</div>
                  <div className="whitespace-pre-wrap">{impactStoryTimelineRegenerationCandidate.targetBaseline.description || editorUiTextV1(getLang(), 'ChapterEditorToolbar_4172af0c')}</div>
                </div>
                <div className="rounded border border-cyan-400/20 bg-cyan-400/5 p-2">
                  <div className="text-cyan-200">{editorUiTextV1(getLang(), 'ChapterEditorToolbar_23a6f405')}</div>
                  <div>{editorUiTextV1(getLang(), 'ChapterEditorToolbar_2bfff958')}{impactStoryTimelineRegenerationCandidate.result.storyTime || editorUiTextV1(getLang(), 'ChapterEditorToolbar_97cdcdb8')}</div>
                  <div>{editorUiTextV1(getLang(), 'ChapterEditorToolbar_dc84d157')}{impactStoryTimelineRegenerationCandidate.result.importance}</div>
                  <div className="whitespace-pre-wrap text-text-primary">{impactStoryTimelineRegenerationCandidate.result.description || editorUiTextV1(getLang(), 'ChapterEditorToolbar_4172af0c')}</div>
                </div>
              </div>
              <div className="text-xs text-text-secondary">{editorUiTextV1(getLang(), 'ChapterEditorToolbar_da3ce9b4')}{impactStoryTimelineRegenerationCandidate.result.reason}</div>
              <div className="text-[10px] text-text-secondary">{editorUiTextV1(getLang(), 'ChapterEditorToolbar_b64148c1')}{impactStoryTimelineRegenerationCandidate.result.evidenceRefs.join('、')}</div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onConfirmImpactStoryTimelineRegeneration}
                  disabled={impactStoryTimelineRegenerationBusy}
                  className="flex items-center gap-1 rounded border border-emerald-400/30 bg-emerald-400/10 px-3 py-1.5 text-xs text-success hover:bg-emerald-400/20 disabled:opacity-50"
                >
                  {impactStoryTimelineRegenerationBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                  {impactStoryTimelineRegenerationRecovering ? editorUiTextV1(getLang(), 'ChapterEditorToolbar_33086f0b') : editorUiTextV1(getLang(), 'ChapterEditorToolbar_5c5a3f2d')}
                </button>
                <button
                  type="button"
                  onClick={onRejectImpactStoryTimelineRegeneration}
                  disabled={impactStoryTimelineRegenerationBusy || impactStoryTimelineRegenerationRecovering}
                  className="flex items-center gap-1 rounded border border-border bg-bg-surface px-3 py-1.5 text-xs text-text-secondary hover:text-text-primary disabled:opacity-50"
                >
                  <X className="h-3.5 w-3.5" />{editorUiTextV1(getLang(), 'ChapterEditorToolbar_b859a053')}</button>
                <span className="text-[10px] text-text-secondary">{editorUiTextV1(getLang(), 'editorChildRun')} {impactStoryTimelineRegenerationCandidate.candidateHash.slice(0, 12)}</span>
              </div>
            </div>
          )}
          {impactPatchTargets.length > 0 && !impactPatchCandidate
            && !impactOutlineRegenerationCandidate && !impactStoryTimelineRegenerationCandidate && (
            <div className="grid gap-2 md:grid-cols-[minmax(150px,0.7fr)_minmax(200px,1.5fr)_minmax(160px,1fr)_auto]">
              <label className="flex items-center gap-2 rounded border border-border bg-bg-elevated px-2 text-text-secondary">
                <GitBranch className="h-3.5 w-3.5 shrink-0" />
                <span className="sr-only">{editorUiTextV1(getLang(), 'ChapterEditorToolbar_bbfd4777')}</span>
                <select
                  aria-label={editorUiTextV1(getLang(), 'ChapterEditorToolbar_bbfd4777')}
                  value={impactPatchTargetId ?? ''}
                  onChange={event => onImpactPatchTargetChange(event.target.value ? Number(event.target.value) : null)}
                  className="min-w-0 flex-1 bg-transparent py-1.5 text-xs text-text-primary outline-none"
                  disabled={impactPatchBusy}
                >
                  <option value="">{editorUiTextV1(getLang(), 'ChapterEditorToolbar_b013b906')}</option>
                  {impactPatchTargets.map(target => (
                    <option key={target.id} value={target.id}>{target.title}</option>
                  ))}
                </select>
              </label>
              <textarea
                aria-label={editorUiTextV1(getLang(), 'ChapterEditorToolbar_5a8b35f0')}
                value={impactPatchSummary}
                onChange={event => onImpactPatchSummaryChange(event.target.value)}
                placeholder={editorUiTextV1(getLang(), 'ChapterEditorToolbar_5c6f9df5')}
                className="min-h-9 resize-y rounded border border-border bg-bg-elevated px-2 py-1.5 text-xs text-text-primary outline-none focus:border-accent"
                disabled={impactPatchBusy}
              />
              <CInput
                aria-label={editorUiTextV1(getLang(), 'ChapterEditorToolbar_615d3f3c')}
                value={impactPatchReason}
                onChange={event => onImpactPatchReasonChange(event.target.value)}
                placeholder={editorUiTextV1(getLang(), 'ChapterEditorToolbar_5762639e')}
                className="rounded border border-border bg-bg-elevated px-2 py-1.5 text-xs text-text-primary focus:outline-none focus:border-accent"
                disabled={impactPatchBusy}
              />
              <button
                onClick={onCreateImpactPatch}
                disabled={impactPatchBusy || !impactPatchTargetId || !impactPatchSummary.trim() || !impactPatchReason.trim()}
                title={editorUiTextV1(getLang(), 'ChapterEditorToolbar_bb983f54')}
                className="flex items-center justify-center gap-1 rounded border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-xs text-warning hover:bg-amber-400/20 disabled:opacity-50"
              >
                {impactPatchBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <GitBranch className="h-3.5 w-3.5" />}
                {impactPatchBusy ? editorUiTextV1(getLang(), 'ChapterEditorHeader_917b1c1f') : editorUiTextV1(getLang(), 'ChapterEditorToolbar_861fccd6')}
              </button>
            </div>
          )}
          {impactPatchCandidate && !impactOutlineRegenerationCandidate && !impactStoryTimelineRegenerationCandidate && (
            <div className="space-y-2 rounded border border-accent/20 bg-bg-elevated/70 p-2 text-text-secondary">
              <div className="text-xs text-text-secondary">{editorUiTextV1(getLang(), 'ChapterEditorToolbar_6579fe7e')}</div>
              <div className="whitespace-pre-wrap text-xs text-text-primary">{impactPatchCandidate.proposal.fields.summary}</div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={onConfirmImpactPatch}
                  disabled={impactPatchBusy}
                  className="flex items-center gap-1 rounded border border-emerald-400/30 bg-emerald-400/10 px-3 py-1.5 text-xs text-success hover:bg-emerald-400/20 disabled:opacity-50"
                >
                  {impactPatchBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                  {editorUiTextV1(getLang(), 'ChapterEditorToolbar_024643d1')}</button>
                <button
                  onClick={onRejectImpactPatch}
                  disabled={impactPatchBusy}
                  className="flex items-center gap-1 rounded border border-border bg-bg-surface px-3 py-1.5 text-xs text-text-secondary hover:text-text-primary disabled:opacity-50"
                >
                  <X className="h-3.5 w-3.5" />
                  {editorUiTextV1(getLang(), 'ChapterEditorToolbar_37fd3a2d')}</button>
                <span className="text-[10px] text-text-secondary">{editorUiTextV1(getLang(), 'ChapterEditorToolbar_d883c636')} {impactPatchCandidate.durable.candidateHash.slice(0, 12)}</span>
              </div>
            </div>
          )}
          {impactPatchError && <div role="alert" className="text-xs text-error">{impactPatchError}</div>}
          {impactOutlineRegenerationReceipt && <div className="text-[10px] text-success">{editorUiTextV1(getLang(), 'ChapterEditorToolbar_2a0de15d')} {impactOutlineRegenerationReceipt.slice(0, 12)}</div>}
          {impactOutlineRegenerationError && <div role="alert" className="text-xs text-error">{impactOutlineRegenerationError}</div>}
          {impactStoryTimelineRegenerationReceipt && <div className="text-[10px] text-success">{editorUiTextV1(getLang(), 'ChapterEditorToolbar_1ed8919f')} {impactStoryTimelineRegenerationReceipt.slice(0, 12)}</div>}
          {impactStoryTimelineRegenerationError && <div role="alert" className="text-xs text-error">{impactStoryTimelineRegenerationError}</div>}
          {impactRemediationReceipt && <div className="text-[10px] text-success">{editorUiTextV1(getLang(), 'ChapterEditorToolbar_ce65e2b8')} {impactRemediationReceipt.slice(0, 12)}</div>}
          {impactRemediationError && <div role="alert" className="text-xs text-error">{impactRemediationError}</div>}
        </div>
      )}
      {hasOutline && (
        <button onClick={onToggleOutlinePreview}
          title={editorUiTextV1(getLang(), 'ChapterEditorToolbar_ef655f4d')}
          aria-pressed={showOutlinePreview}
          className={`flex items-center gap-1 px-3 py-1.5 text-xs rounded-md transition-colors ${
            showOutlinePreview
              ? 'bg-accent/10 text-accent'
              : 'bg-bg-elevated text-text-secondary hover:text-text-primary'
          }`}>
          <BookOpenCheck className="w-3 h-3" />
          {editorUiTextV1(getLang(), 'ChapterEditorToolbar_ef655f4d')}</button>
      )}
      <button onClick={onToggleReviewPanel}
        disabled={!hasText}
        title={editorUiTextV1(getLang(), 'ChapterEditorToolbar_4e8b55ee')}
        aria-label={editorUiTextV1(getLang(), 'ChapterEditorToolbar_4e8b55ee')}
        aria-pressed={showReviewPanel}
        className={`flex items-center gap-1 px-3 py-1.5 text-xs rounded-md transition-colors disabled:opacity-50 ${
          showReviewPanel
            ? 'bg-success/10 text-success'
            : 'bg-bg-elevated text-text-secondary hover:text-text-primary'
        }`}>
        <ShieldCheck className="w-3 h-3" />
        {editorUiTextV1(getLang(), 'ChapterEditorToolbar_4e8b55ee')}{consistencyAlertCount > 0 && (
          <span className="min-w-4 rounded-full bg-error/15 px-1 text-center text-[10px] text-error">
            {consistencyAlertCount}
          </span>
        )}
      </button>
      <button onClick={onToggleNotePanel}
        title={editorUiTextV1(getLang(), 'ChapterEditorToolbar_e3c5f4c9')}
        aria-pressed={showNotePanel}
        className={`flex items-center gap-1 px-3 py-1.5 text-xs rounded-md transition-colors ${
          showNotePanel
            ? 'bg-yellow-500/10 text-yellow-600'
            : 'bg-bg-elevated text-text-secondary hover:text-text-primary'
        }`}>
        <StickyNote className="w-3 h-3" />
        {editorUiTextV1(getLang(), 'ChapterEditorToolbar_e3c5f4c9')}</button>
      <label className="flex min-w-[180px] items-center gap-2 rounded-md border border-border bg-bg-elevated px-2 text-xs text-text-secondary">
        <Eye className="h-3.5 w-3.5 shrink-0" />
        <span className="sr-only">{editorUiTextV1(getLang(), 'ChapterEditorToolbar_09495367')}</span>
        <select
          aria-label={editorUiTextV1(getLang(), 'ChapterEditorToolbar_09495367')}
          value={perspectiveCharacterId ?? ''}
          onChange={event => onPerspectiveCharacterChange(
            event.target.value ? Number(event.target.value) : null,
          )}
          className="min-w-0 flex-1 bg-transparent py-1.5 text-xs text-text-primary outline-none"
        >
          <option value="">{editorUiTextV1(getLang(), 'ChapterEditorToolbar_be4d3637')}</option>
          {perspectiveCharacters.map(character => (
            <option key={character.id} value={character.id}>{character.name}</option>
          ))}
        </select>
      </label>
      <button onClick={onToggleSettingsLookup}
        title={editorUiTextV1(getLang(), 'ChapterEditorToolbar_1972a5e4')}
        aria-pressed={showSettingsLookup}
        className={`flex items-center gap-1 px-3 py-1.5 text-xs rounded-md transition-colors ${
          showSettingsLookup
            ? 'bg-purple-500/10 text-purple-400'
            : 'bg-bg-elevated text-text-secondary hover:text-text-primary'
        }`}>
        <Search className="w-3 h-3" />
        {editorUiTextV1(getLang(), 'ChapterEditorToolbar_1972a5e4')}</button>
      <CInput value={customInstruction} onChange={event => onCustomInstructionChange(event.target.value)}
        placeholder={editorUiTextV1(getLang(), 'ChapterEditorToolbar_a01acaee')}
        className="min-w-[220px] flex-1 rounded-md border border-border bg-bg-elevated px-3 py-1.5 text-xs text-text-primary focus:outline-none focus:border-accent" />
    </div>
  )
}
