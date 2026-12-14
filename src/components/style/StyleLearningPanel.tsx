import { useTranslation } from '../../i18n'
import { useProjectMessageState } from '../../i18n/project-message-state'
import { ProjectCopyText as SfFeedbackText } from "../../i18n/project-copy-value"
import { renderProjectUiMessage as renderSfFeedback } from "../../i18n/project-message-state"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage4, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useState, useEffect, useMemo, useRef } from 'react'
import { Sparkles, Brain, Loader2, Check, AlertCircle, Power, RotateCcw, Trash2, X } from 'lucide-react'
import { useChapterStore } from '../../stores/chapter'
import { useUserStyleStore } from '../../stores/user-style'
import { useAIConfigStore } from '../../stores/ai-config'
import {
  parseStyleRevisionPairs,
} from '../../lib/style/style-learning'
import { countWords, htmlToPlainText } from '../../lib/utils/html'
import type { Project, ChapterStatus } from '../../lib/types'
import StyleCalibrationPanel from './StyleCalibrationPanel'
import StyleRevisionPairsPanel from './StyleRevisionPairsPanel'
import { useStyleLearningAI } from './useStyleLearningAI'
import { useDialog } from '../shared/Dialog'

interface Props {
  project: Project
}

/** 可作为文风语料的章节状态:用户亲手打磨过的 */
const CORPUS_STATUSES: ChapterStatus[] = ['revised', 'polished', 'final']


function formatRecordedSampleCount(value: unknown, lang: import('../../i18n/catalog').LangCode): string {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
    ? value.toLocaleString(lang)
    : getSfHelperCopy().text("/source_9a6dbcd5859149446567fd83")
}

export default function StyleLearningPanel({ project }: Props) {
 const { lang } = useTranslation()
 const sfDisplayCopy=useSfDisplayCopy()
const STATUS_LABEL: Record<string, string> = { revised: sfDisplayCopy.text("/source_d7170475b77e02d63efc16e6"), polished: sfDisplayCopy.text("/source_61855e098944d3124956d3f1"), final: sfDisplayCopy.text("/source_7f2a0520efffc2491a351dab") }

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const dialog = useDialog()
  const { chapters, loadAll } = useChapterStore()
  const {
    profile,
    loadProfile,
    updateProfileText,
    setEnabled,
    clearLearnedStyle,
    updateRevisionPairNote,
    removeRevisionPair,
  } = useUserStyleStore()
  const aiConfig = useAIConfigStore(s => s.config)

  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [error, setError] = useProjectMessageState('')
  const [draft, setDraft] = useState('')
  const taRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => { loadAll(project.id!); loadProfile(project.id!) }, [project.id, loadAll, loadProfile])
  useEffect(() => { setDraft(profile?.profile || '') }, [profile?.profile])

  // 候选语料章节(已修改/已润色/定稿 + 有正文)
  const candidates = useMemo(
    () => chapters
      .filter(c => CORPUS_STATUSES.includes(c.status) && (c.content?.trim().length ?? 0) > 0)
      .sort((a, b) => a.order - b.order),
    [chapters],
  )

  // 默认显示最近章节的选择，作者可以继续勾选全部所需章节。
  useEffect(() => {
    setSelectedIds(new Set(candidates.slice(-6).map(c => c.id!)))
  }, [candidates])

  const selected = candidates.filter(c => selectedIds.has(c.id!))
  const sampleWords = selected.reduce((sum, chapter) => {
    const sample = htmlToPlainText(chapter.content).trim()
    return sum + countWords(sample)
  }, 0)
  const revisionPairs = useMemo(
    () => parseStyleRevisionPairs(profile?.revisionPairs),
    [profile?.revisionPairs],
  )
  const hasLearnableSources = selected.length > 0 || revisionPairs.length > 0
  const hasProfile = !!profile?.profile.trim()
  const styleAI = useStyleLearningAI({
    projectId: project.id!,
    aiConfig,
    onCommitted: () => loadProfile(project.id!),
    onError: setError,
  })

  const toggle = (id: number) => {
    setError('')
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleLearn = () => {
    if (!hasLearnableSources) return
    setError('')
    void styleAI.run(selected.map(chapter => chapter.id!))
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-3xl mx-auto p-5 space-y-5">
        {/* 标题 */}
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-text-primary"><SfProjectMessage id="/source_126f0f6690f89ed00e4fc3b7" params={{p0: (<Brain className="w-5 h-5 text-accent" />)}} /></h2>
          <p className="text-xs text-text-muted mt-1">
            <SfProjectMessage id="/source_0863d9af9eb893d0c1cdae2c" /></p>
        </div>

        {/* 语料选择 */}
        <div className="bg-bg-surface border border-border rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-text-primary"><SfProjectMessage id="/source_c026ef76a3e2c527440251c9" /></span>
            <span className="text-xs text-text-muted"><SfProjectMessage id="/source_2380a59eb7b6dc4fb06f3f75" params={{p0: (selected.length), p1: (sampleWords.toLocaleString(lang))}} /></span>
          </div>

          {candidates.length === 0 ? (
            <div className="flex items-start gap-2 text-xs text-text-muted bg-bg-base rounded p-3">
              <AlertCircle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
              <span>
                <SfProjectMessage id="/source_ada9a9ad6ffb6713011b97b7" /></span>
            </div>
          ) : (
            <div className="space-y-1 max-h-56 overflow-y-auto">
              {candidates.map(c => (
                <label key={c.id} className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-bg-base cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedIds.has(c.id!)}
                    onChange={() => toggle(c.id!)}
                    className="accent-accent"
                  />
                  <span className="text-sm text-text-primary flex-1 truncate">{c.title}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-accent/10 text-accent shrink-0">
                    {STATUS_LABEL[c.status] || c.status}
                  </span>
                  <span className="text-[10px] text-text-muted shrink-0"><SfProjectMessage4 id="/source_7dc3fb221de0ea16dbfbc59d" params={{p0: ((c.wordCount || c.content.length).toLocaleString(lang))}} /></span>
                </label>
              ))}
            </div>
          )}

          <button
            onClick={handleLearn}
            disabled={styleAI.lane.busy || !!styleAI.lane.candidate || styleAI.lane.unsafeRunId != null || !hasLearnableSources}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-accent text-white rounded-md text-sm font-medium hover:bg-accent-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {styleAI.lane.busy
              ? <><SfProjectMessage id="/source_9e5bd3a76eff88d2e6c8e502" params={{p0: (<Loader2 className="w-4 h-4 animate-spin" />)}} /></>
              : <><Sparkles className="w-4 h-4" /> {hasProfile ? <SfProjectMessage2 id="/source_ed3854e63c685adcf4772181" /> : <SfProjectMessage2 id="/source_93ab79c0ca0127ce5c8e5d33" />}</>}
          </button>

          <p className="text-[11px] leading-5 text-text-muted">
            <SfProjectMessage id="/source_83ee6e50d8782675a5c7d910" /></p>

          {error && (
            <div className="flex items-start gap-2 text-xs text-error bg-error/10 rounded p-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /> <span>{error}</span>
            </div>
          )}

          {styleAI.lane.message && (
            <p className="rounded bg-bg-base p-2 text-xs leading-5 text-text-muted">{styleAI.lane.message}</p>
          )}

          {styleAI.lane.unsafeRunId != null && (
            <button
              type="button"
              onClick={() => { void styleAI.abandonUnsafe() }}
              disabled={styleAI.lane.busy}
              className="w-full rounded border border-warning/40 px-3 py-2 text-xs font-medium text-warning hover:bg-warning/10 disabled:opacity-50"
            >
              <SfProjectMessage id="/source_8b1586e170112f75e08984ee" /></button>
          )}
        </div>

        {styleAI.lane.candidate && (
          <div className="space-y-3 rounded-lg border border-accent/40 bg-accent/5 p-4" data-testid="style-learning-candidate">
            <div>
              <h3 className="text-sm font-medium text-text-primary"><SfProjectMessage id="/source_f3ffcdbeef764a06f22ea44c" /></h3>
              <p className="mt-1 text-[11px] leading-5 text-text-muted"><SfProjectMessage id="/source_1e9a2aa9c31840f550604363" params={{p0: (styleAI.lane.candidate.baseline.sampleCount), p1: (styleAI.lane.candidate.baseline.sampleWords.toLocaleString(lang))}} /></p>
            </div>
            <textarea
              value={styleAI.lane.candidate.result}
              readOnly
              rows={16}
              aria-label={sfProjectCopy.text("/source_f3ffcdbeef764a06f22ea44c")}
              className="w-full resize-y rounded border border-accent/30 bg-bg-base px-3 py-2 font-mono text-sm leading-relaxed text-text-secondary focus:outline-none"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => { void styleAI.accept() }}
                disabled={styleAI.lane.busy}
                className="inline-flex items-center gap-1.5 rounded bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover disabled:opacity-50"
              ><SfProjectMessage id="/source_d3437b46c9edcac71ce2ada8" params={{p0: (styleAI.lane.busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />)}} /></button>
              <button
                type="button"
                onClick={() => { void styleAI.reject() }}
                disabled={styleAI.lane.busy || styleAI.lane.adoptionPending}
                className="inline-flex items-center gap-1.5 rounded border border-border px-3 py-1.5 text-xs font-medium text-text-secondary hover:border-error hover:text-error disabled:opacity-50"
              ><SfProjectMessage id="/source_d8a2f54e2b38325e80e91713" params={{p0: (<X className="h-3.5 w-3.5" />)}} /></button>
              <button
                type="button"
                onClick={() => { void styleAI.retry() }}
                disabled={styleAI.lane.busy || styleAI.lane.adoptionPending}
                className="inline-flex items-center gap-1.5 rounded border border-border px-3 py-1.5 text-xs font-medium text-text-secondary hover:border-accent hover:text-accent disabled:opacity-50"
              ><SfProjectMessage id="/source_03b81ac258b7a56cf7c19813" params={{p0: (<RotateCcw className="h-3.5 w-3.5" />)}} /></button>
            </div>
          </div>
        )}

        <div className="space-y-3 rounded-lg border border-border bg-bg-surface p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-medium text-text-primary"><SfProjectMessage id="/source_5660ac76d37e66ccd226641a" /></h3>
              <p className="mt-1 text-[11px] text-text-muted"><SfProjectMessage id="/source_78748e10a8d5a2d995ee4055" params={{p0: (revisionPairs.length)}} /></p>
            </div>
          </div>
          <StyleRevisionPairsPanel
            pairs={revisionPairs}
            onUpdateNote={updateRevisionPairNote}
            onRemove={removeRevisionPair}
          />
        </div>

        {/* 画像展示 + 开关 */}
        {profile && hasProfile && (
          <div className="bg-bg-surface border border-border rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-sm font-medium text-text-primary"><SfProjectMessage id="/source_e815e641971a8519c3b3143d" params={{p0: (<Check className="w-4 h-4 text-success" />)}} /></span>
              <button
                onClick={() => setEnabled(!profile.enabled)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                  profile.enabled ? 'bg-success/15 text-success' : 'bg-text-muted/15 text-text-muted'
                }`}
                title={profile.enabled ? sfProjectCopy2.text("/source_358a773fc6f1a638b4c9111b") : sfProjectCopy2.text("/source_ada1d1564fb594f78b653bd2")}
              >
                <Power className="w-3.5 h-3.5" /> {profile.enabled ? <SfProjectMessage2 id="/source_0d2bec8d0897ce2076e61be2" /> : <SfProjectMessage3 id="/source_4f7b75a8f5ef2925a24a21e9" />}
              </button>
            </div>

            <p className="text-[11px] text-text-muted"><SfProjectMessage id="/source_faa622cd567fff49ff156b6e" params={{p0: (formatRecordedSampleCount(profile.sampleCount, lang)), p1: (formatRecordedSampleCount(profile.sampleWords, lang))}} /></p>

            <textarea
              ref={taRef}
              value={draft}
              onChange={e => setDraft(e.target.value)}
              onBlur={() => { if (draft !== (profile.profile || '')) updateProfileText(draft) }}
              rows={16}
              placeholder={sfProjectCopy.text("/source_6b4d698fd13736e5c03d7cff")}
              className="w-full px-3 py-2 bg-bg-base border border-border rounded text-sm text-text-secondary leading-relaxed resize-y focus:outline-none focus:border-accent font-mono"
            />
            <button
              type="button"
              onClick={async () => {
                if (await dialog.confirm({
                  title: renderSfFeedback(new SfFeedbackText("/source_93783eebf93533e120431d83",'删除已学习的文风')),
                  message: renderSfFeedback(new SfFeedbackText("/source_884a8c7500d740229059dd99",'将删除当前作品的文风画像、改稿样本和校准反馈。此操作不可撤销。')),
                  confirmText: renderSfFeedback(new SfFeedbackText("/source_8dfc5e51292c06073fccf196",'确认删除')),
                  tone: 'danger',
                })) await clearLearnedStyle()
              }}
              className="inline-flex items-center gap-1.5 rounded border border-error/30 px-2.5 py-1.5 text-xs text-error hover:bg-error/10"
            ><SfProjectMessage id="/source_50058e99a87d87c844b682f4" params={{p0: (<Trash2 className="h-3.5 w-3.5" />)}} /></button>
          </div>
        )}

        {profile && hasProfile && (
          <StyleCalibrationPanel projectId={project.id!} profile={profile} />
        )}
      </div>
    </div>
  )
}
