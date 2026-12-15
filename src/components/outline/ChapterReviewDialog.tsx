import { useTranslation } from '../../i18n'
import { projectUiFailure, projectUiMessageText, useProjectMessageState, type ProjectUiMessage } from '../../i18n/project-message-state'
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import type { OutlineReviewTarget } from '../../lib/outline/review-adoption'
import { useState } from 'react'
import { X, Loader2, AlertTriangle, AlertCircle, Info, ChevronDown, ChevronUp, Check, RotateCw, Sparkles, Wand2, ArrowRight, Trash2, Plus, RefreshCw, MessageSquare } from 'lucide-react'
import type { ChapterReviewIssue, ChapterReviewResult, RewriteResult, ChangeItem } from '../../lib/outline/chapter-reviewer'
import { applySelectedChapterReviewChanges, ChapterReviewError } from '../../lib/outline/chapter-reviewer'

interface Props {
  open: boolean
  onClose: () => void
  chapters: Array<{ index: number; title: string }>
  onApplyRewrite: (chapterIndex: number, newSummary: string, target?: OutlineReviewTarget) => void | Promise<void>
  onReview: (userQuestion?: string) => Promise<ChapterReviewResult>
  onRewrite: (issue: ChapterReviewIssue, customSuggestion?: string) => Promise<RewriteResult>
}

const SEVERITY_CONFIG = {
  high: { icon: AlertTriangle, color: 'text-error', bg: 'bg-error/10', border: 'border-error/30' },
  medium: { icon: AlertCircle, color: 'text-warning', bg: 'bg-warning/10', border: 'border-warning/30' },
  low: { icon: Info, color: 'text-accent', bg: 'bg-accent/10', border: 'border-accent/30' },
}



type RewriteMap = Record<string, RewriteResult>
type AcceptedChanges = Record<string, Set<string>> // issueId -> Set of changeIds
type EditMode = Record<string, boolean> // issueId -> 是否开启编辑建议模式
type CustomSuggestions = Record<string, string> // issueId -> 用户编辑的建议

function rewritePreview(rewrite: RewriteResult | undefined, accepted: ReadonlySet<string>) {
  if (!rewrite) return { text: '', error: '' }
  try { return { text: applySelectedChapterReviewChanges(rewrite, accepted), error: '' } }
  catch (cause) { return { text: '', error: projectUiFailure(cause) } }
}

export default function ChapterReviewDialog({
  open,
  onClose,
  chapters,
  onApplyRewrite,
  onReview,
  onRewrite,
}: Props) {
  const { lang } = useTranslation()
  const sfDisplayCopy = useSfDisplayCopy()
  const severityLabels = {
    high: sfDisplayCopy.text('/source_9d09222ccbcf9ad9f8e5e14d'),
    medium: sfDisplayCopy.text('/source_c7092c51fdcf2f654e49336d'),
    low: sfDisplayCopy.text('/source_178ec201602f7dbf3789a9d4'),
  }
const ISSUE_TYPE_LABELS: Record<string, string> = {
  logic: sfDisplayCopy.text("/source_0bb550784b89ee3e190fb41a"),
  consistency: sfDisplayCopy.text("/source_4cc3e4e05af75c16787458a2"),
  plot: sfDisplayCopy.text("/source_8c14187eab7336b5ef5d5bed"),
  character: sfDisplayCopy.text("/source_a3e38797e69831f137c73d49"),
  timeline: sfDisplayCopy.text("/source_11b3d8dacd5ba4c1f0c04959"),
  other: sfDisplayCopy.text("/source_8e78f846ac5474493dc683b9"),
}

  const sfProjectCopy = useSfProjectCopy()

  const [applyError, setApplyError] = useProjectMessageState('')
  const [failures, setFailures] = useState<Array<{ message: ProjectUiMessage; rawOutput?: string }>>([])
  const [applying, setApplying] = useState(false)
  const [diagnosing, setDiagnosing] = useState(false)
  const [rewriting, setRewriting] = useState<string | null>(null)
  const [diagnosis, setDiagnosis] = useState<ChapterReviewResult | null>(null)
  const [rewrites, setRewrites] = useState<RewriteMap>({})
  const [userQuestion, setUserQuestion] = useState('')
  const [expandedIssues, setExpandedIssues] = useState<Set<string>>(new Set())
  const [acceptedChanges, setAcceptedChanges] = useState<AcceptedChanges>({})
  const [ignoredIssues, setIgnoredIssues] = useState<Set<string>>(new Set())
  const [appliedChapters, setAppliedChapters] = useState<Set<number>>(new Set())
  const [editMode, setEditMode] = useState<EditMode>({})
  const [customSuggestions, setCustomSuggestions] = useState<CustomSuggestions>({})

  if (!open) return null

  const recordFailure = (cause: unknown) => {
    setFailures(previous => [...previous, {
      message: projectUiFailure(cause),
      rawOutput: cause instanceof ChapterReviewError ? cause.rawOutput : undefined,
    }])
  }

  const handleDiagnose = async () => {
    setDiagnosing(true)
    setDiagnosis(null)
    setRewrites({})
    setAcceptedChanges({})
    setIgnoredIssues(new Set())
    setAppliedChapters(new Set())
    setEditMode({})
    setCustomSuggestions({})
    try {
      const result = await onReview(userQuestion || undefined)
      setDiagnosis(result)
      // Auto expand high severity issues
      const highIssues = result.issues
        .filter(i => i.severity === 'high')
        .map(i => i.id)
      setExpandedIssues(new Set(highIssues))
    } catch (error) {
      recordFailure(error)
    } finally {
      setDiagnosing(false)
    }
  }

  const handleRewriteIssue = async (issue: ChapterReviewIssue) => {
    setRewriting(issue.id)
    try {
      // 使用自定义建议，如果没有则使用原始建议
      const customSuggestion = customSuggestions[issue.id] || issue.suggestion
      const result = await onRewrite(issue, customSuggestion)
      setRewrites(prev => ({ ...prev, [issue.id]: result }))
      // 关闭编辑模式，显示结果
      setEditMode(prev => ({ ...prev, [issue.id]: false }))
      // Auto accept all changes initially (user can deselect)
      if (result.changes.length > 0) {
        setAcceptedChanges(prev => ({
          ...prev,
          [issue.id]: new Set(result.changes.map(c => c.id)),
        }))
      }
    } catch (error) {
      recordFailure(error)
    } finally {
      setRewriting(null)
    }
  }

  const toggleExpand = (issueId: string) => {
    setExpandedIssues(prev => {
      const next = new Set(prev)
      if (next.has(issueId)) next.delete(issueId)
      else next.add(issueId)
      return next
    })
  }

  const toggleChangeAccept = (issueId: string, changeId: string) => {
    setAcceptedChanges(prev => {
      const issueChanges = prev[issueId] || new Set()
      const next = new Set(issueChanges)
      if (next.has(changeId)) next.delete(changeId)
      else next.add(changeId)
      return { ...prev, [issueId]: next }
    })
  }

  const toggleIssueIgnore = (issueId: string) => {
    setIgnoredIssues(prev => {
      const next = new Set(prev)
      if (next.has(issueId)) next.delete(issueId)
      else next.add(issueId)
      return next
    })
  }

  const acceptAllChanges = (issueId: string) => {
    const rewrite = rewrites[issueId]
    if (!rewrite) return
    setAcceptedChanges(prev => ({
      ...prev,
      [issueId]: new Set(rewrite.changes.map(c => c.id)),
    }))
  }

  const rejectAllChanges = (issueId: string) => {
    setAcceptedChanges(prev => ({ ...prev, [issueId]: new Set() }))
  }

  const applyIssueChanges = async (issue: ChapterReviewIssue) => {
    const rewrite = rewrites[issue.id]
    const accepted = acceptedChanges[issue.id] || new Set()
    if (!rewrite || accepted.size === 0) return

    if (issue.affectedChapters.length > 0) {
      if (applying) return
      setApplying(true); setApplyError('')
      try {
        const finalSummary = applySelectedChapterReviewChanges(rewrite, accepted)
        await onApplyRewrite(issue.affectedChapters[0], finalSummary, rewrite.target)
        setAppliedChapters(prev => new Set([...prev, issue.affectedChapters[0]]))
      } catch (cause) { setApplyError(projectUiFailure(cause)) }
      finally { setApplying(false) }
    }
  }

  // 编辑建议相关函数
  const toggleEditMode = (issue: ChapterReviewIssue) => {
    setEditMode(prev => {
      const newMode = !prev[issue.id]
      if (newMode && !customSuggestions[issue.id]) {
        // 初始化建议为 AI 给出的建议
        setCustomSuggestions(prevSuggestions => ({
          ...prevSuggestions,
          [issue.id]: issue.suggestion,
        }))
      }
      return { ...prev, [issue.id]: newMode }
    })
  }

  const updateCustomSuggestion = (issueId: string, text: string) => {
    setCustomSuggestions(prev => ({ ...prev, [issueId]: text }))
  }

  // 重新生成（重改）
  const regenerateRewrite = (issue: ChapterReviewIssue) => {
    // Retain the previous candidate and selection until a replacement succeeds.
    void handleRewriteIssue(issue)
  }

  const getChapterTitle = (index: number) => {
    return chapters.find(c => c.index === index)?.title || sfDisplayCopy.text('/source_8cc27bd2d9692135470e00b2', { p0: index + 1 })
  }

  const getAcceptedCount = (issueId: string) => acceptedChanges[issueId]?.size || 0
  const getTotalChanges = (issueId: string) => rewrites[issueId]?.changes.length || 0
  const isIssueApplied = (issue: ChapterReviewIssue) =>
    issue.affectedChapters.some(idx => appliedChapters.has(idx))

  const sortedIssues = diagnosis?.issues.slice().sort((a, b) => {
    const severityOrder = { high: 0, medium: 1, low: 2 }
    return severityOrder[a.severity] - severityOrder[b.severity]
  }) || []

  const totalIssues = diagnosis?.issues.length || 0
  const ignoredCount = ignoredIssues.size
  const appliedCount = appliedChapters.size
  const withRewrites = Object.keys(rewrites).length

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div
        className="w-[92%] max-w-3xl max-h-[88vh] bg-bg-base border border-border rounded-lg shadow-xl flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-accent" />
            <h2 className="text-sm font-medium text-text-primary"><SfProjectMessage id="/source_f55f3b23c12ee0489dfb8559" /></h2>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-bg-hover rounded">
            <X className="w-4 h-4 text-text-muted" />
          </button>
        </div>

        {/* Input area */}
        <div className="px-4 py-3 border-b border-border">
          <div className="text-xs text-text-muted mb-2"><SfProjectMessage id="/source_097a442d9a2a52fb40ff87c2" params={{p0: (chapters.length)}} /></div>
          <div className="flex gap-2">
            <input
              type="text"
              value={userQuestion}
              onChange={e => setUserQuestion(e.target.value)}
              placeholder={sfProjectCopy.text("/source_daa924a737b7c273ec58442b")}
              className="flex-1 px-3 py-1.5 bg-bg-surface border border-border rounded text-xs text-text-primary focus:outline-none focus:border-accent"
              onKeyDown={e => { if (e.key === 'Enter' && !diagnosing) void handleDiagnose() }}
            />
            <button
              onClick={() => { void handleDiagnose() }}
              disabled={diagnosing}
              className="flex items-center gap-1 px-3 py-1.5 bg-accent text-white text-xs rounded hover:bg-accent-hover disabled:opacity-50"
            >
              {diagnosing ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <RotateCw className={`w-3 h-3 ${diagnosis ? '' : ''}`} />
              )}
              {diagnosing ? <SfProjectMessage2 id="/source_dd0ac917ac1a3261e2098ff1" /> : (diagnosis ? <SfProjectMessage2 id="/source_471cada84e37316c03a2e883" /> : <SfProjectMessage2 id="/source_5ce51775a064d714f4ba5941" />)}
            </button>
          </div>
          {diagnosis && (
            <div className="text-[10px] text-text-muted mt-1"><SfProjectMessage id="/source_77a98e74d2d18bdc34474834" params={{p0: (totalIssues)}} /></div>
          )}
        </div>

        {/* Results area */}
        <div className="flex-1 overflow-y-auto px-4 py-3">
          {!diagnosis && !diagnosing && (
            <div className="text-center py-12 text-text-muted text-sm"><SfProjectMessage id="/source_0a8f29dd84beb328c19a3585" params={{p0: (<Sparkles className="w-8 h-8 mx-auto mb-2 opacity-50" />)}} /></div>
          )}

          {diagnosing && (
            <div className="flex flex-col items-center justify-center py-12 gap-2">
              <Loader2 className="w-8 h-8 text-accent animate-spin" />
              <div className="text-xs text-text-muted"><SfProjectMessage id="/source_4eb12037503059e01ebee1c3" /></div>
            </div>
          )}

          {applyError && <p role="alert" className="text-error p-3">{applyError}</p>}
          {failures.map((failure, index) => (
            <div key={index} role="alert" className="text-error text-xs border border-error/30 rounded p-3 mb-3">
              <p><SfProjectMessage id="/source_b57209ac0e92fd878e298297" params={{p0: (index + 1), p1: projectUiMessageText(failure.message, lang)}} /></p>
              <p><SfProjectMessage id="/source_7de3dec8c99d7c18fc7f5270" /></p>
              {failure.rawOutput !== undefined && (
                <details className="mt-2">
                  <summary><SfProjectMessage id="/source_05fab3f18272bb867cfc80ad" /></summary>
                  <pre className="whitespace-pre-wrap break-words">{failure.rawOutput || <SfProjectMessage2 id="/source_5b4303410069b9515e76182e" />}</pre>
                </details>
              )}
            </div>
          ))}
          {diagnosis && !diagnosing && (
            <div className="space-y-4">
              {/* Summary */}
              <div className="bg-bg-surface border border-border rounded-md px-3 py-2">
                <div className="text-[10px] text-text-muted mb-1"><SfProjectMessage id="/source_470ed97a54870e5d3f78685c" /></div>
                <div className="text-xs text-text-secondary" data-testid="chapter-review-summary">
                  {diagnosis.issues.length ? diagnosis.summary : <SfProjectMessage2 id="/source_c0c3b02a1f74ab7eb505ba6c" />}
                </div>
                {diagnosis.rawOutput !== undefined && (
                  <details className="text-xs text-text-muted mt-2">
                    <summary><SfProjectMessage id="/source_962abbfdeebcbee82c1899fe" /></summary>
                    <pre className="whitespace-pre-wrap break-words">{diagnosis.rawOutput}</pre>
                  </details>
                )}
              </div>

              {/* Stats */}
              <div className="flex flex-wrap gap-2 text-[10px]">
                <div className="px-2 py-1 bg-error/10 text-error rounded"><SfProjectMessage id="/source_3645cb76fa7d43c888d02b19" params={{p0: (diagnosis.issues.filter(i => i.severity === 'high').length)}} /></div>
                <div className="px-2 py-1 bg-warning/10 text-warning rounded"><SfProjectMessage id="/source_c52f1dd75690b3bd6e4aa27f" params={{p0: (diagnosis.issues.filter(i => i.severity === 'medium').length)}} /></div>
                <div className="px-2 py-1 bg-accent/10 text-accent rounded"><SfProjectMessage id="/source_f19e85b29570e8b4a9889087" params={{p0: (diagnosis.issues.filter(i => i.severity === 'low').length)}} /></div>
                {withRewrites > 0 && (
                  <div className="px-2 py-1 bg-accent/10 text-accent rounded flex items-center gap-1"><SfProjectMessage id="/source_b75f11fa6bdfa4947c337bb6" params={{p0: (<Wand2 className="w-3 h-3" />), p1: (withRewrites)}} /></div>
                )}
                {appliedCount > 0 && (
                  <div className="px-2 py-1 bg-success/10 text-success rounded flex items-center gap-1"><SfProjectMessage id="/source_6dc44ff0848e7f20a18295f3" params={{p0: (<Check className="w-3 h-3" />), p1: (appliedCount)}} /></div>
                )}
              </div>

              {/* Issue list */}
              {sortedIssues.length === 0 ? (
                <div className="text-center py-8 text-text-muted text-sm">
                  <SfProjectMessage id="/source_c0c3b02a1f74ab7eb505ba6c" /></div>
              ) : (
                <div className="space-y-3">
                  {sortedIssues.map((issue) => {
                    const config = SEVERITY_CONFIG[issue.severity]
                    const Icon = config.icon
                    const isExpanded = expandedIssues.has(issue.id)
                    const isIgnored = ignoredIssues.has(issue.id)
                    const rewrite = rewrites[issue.id]
                    const isRewriting = rewriting === issue.id
                    const accepted = acceptedChanges[issue.id] || new Set()
                    const preview = rewritePreview(rewrite, accepted)
                    const applied = isIssueApplied(issue)

                    return (
                      <div
                        key={issue.id}
                        className={`border rounded-md overflow-hidden transition-all ${config.border} ${
                          applied ? 'bg-success/5' : isIgnored ? 'bg-bg-base opacity-60' : 'bg-bg-surface'
                        }`}
                      >
                        {/* Issue header - always visible */}
                        <button
                          onClick={() => toggleExpand(issue.id)}
                          className="w-full flex items-center gap-2 px-3 py-2 hover:bg-bg-hover transition-colors text-left"
                        >
                          <Icon className={`w-3.5 h-3.5 ${config.color} flex-shrink-0`} />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 mb-0.5 flex-wrap">
                              <span className={`text-[10px] px-1.5 py-0.5 rounded ${config.bg} ${config.color}`}>
                                {severityLabels[issue.severity]}
                              </span>
                              <span className="text-[10px] text-text-muted">
                                {ISSUE_TYPE_LABELS[issue.issueType] || issue.issueType}
                              </span>
                              {isIgnored && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-text-muted/20 text-text-muted">
                                  <SfProjectMessage3 id="/source_3dfdf71765f7da6e007c3850" /></span>
                              )}
                              {applied && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-success/20 text-success flex items-center gap-0.5"><SfProjectMessage id="/source_ca8300e040c488406392b5c1" params={{p0: (<Check className="w-3 h-3" />)}} /></span>
                              )}
                            </div>
                            {isExpanded ? (
                              <div className="text-xs text-text-primary whitespace-pre-wrap break-words">
                                {issue.description}
                              </div>
                            ) : (
                              <div className="text-xs text-text-primary line-clamp-2">
                                {issue.description}
                              </div>
                            )}
                            <div className="text-[10px] text-text-muted mt-0.5"><SfProjectMessage id="/source_886fbbd4b1fd0abf0af39d7a" params={{p0: (issue.affectedChapters.map(c => getChapterTitle(c)).join('、'))}} /></div>
                          </div>
                          {applied ? (
                            <Check className="w-4 h-4 text-success flex-shrink-0" />
                          ) : (
                            isExpanded ? (
                              <ChevronUp className="w-4 h-4 text-text-muted flex-shrink-0" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-text-muted flex-shrink-0" />
                            )
                          )}
                        </button>

                        {/* Expanded content */}
                        {isExpanded && !applied && (
                          <div className="px-3 py-3 border-t border-border space-y-3 bg-bg-elevated/30">
                            {/* Suggestion */}
                            <div>
                              <div className="text-[10px] text-text-muted mb-1"><SfProjectMessage id="/source_a4bce1761167d45517ba1b1a" /></div>
                              <div className="text-xs text-text-secondary bg-bg-surface p-2 rounded border border-border">
                                {issue.suggestion}
                              </div>
                            </div>

                            {/* Action buttons */}
                            {!rewrite && (
                              <div className="flex gap-2 flex-wrap">
                                <button
                                  onClick={() => { void handleRewriteIssue(issue) }}
                                  disabled={isRewriting}
                                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-accent text-white rounded hover:bg-accent-hover disabled:opacity-50"
                                >
                                  {isRewriting ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <Wand2 className="w-3 h-3" />
                                  )}
                                  {isRewriting ? <SfProjectMessage2 id="/source_6d7d18514f244cd4e9c4f4e2" /> : <SfProjectMessage2 id="/source_0ca3cd559f1df25c02ea526b" />}
                                </button>
                                <button
                                  onClick={() => toggleEditMode(issue)}
                                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-bg-elevated text-text-secondary border border-border rounded hover:text-text-primary"
                                ><SfProjectMessage id="/source_be3616d8a3e3d119d366edcc" params={{p0: (<MessageSquare className="w-3 h-3" />)}} /></button>
                                <button
                                  onClick={() => toggleIssueIgnore(issue.id)}
                                  className="px-3 py-1.5 text-xs text-text-muted border border-border rounded hover:text-text-primary"
                                >
                                  {isIgnored ? <SfProjectMessage2 id="/source_0675fe996f00243e1e05ef3f" /> : <SfProjectMessage3 id="/source_22f1a38e15e47e72fde328ec" />}
                                </button>
                              </div>
                            )}

                            {/* Edit suggestion mode */}
                            {editMode[issue.id] && (
                              <div className="space-y-2 bg-bg-elevated p-2 rounded border border-border">
                                <div className="text-[10px] text-accent flex items-center gap-1"><SfProjectMessage id="/source_312bf24b3966b7f33b09afd3" params={{p0: (<MessageSquare className="w-3 h-3" />)}} /></div>
                                <div className="text-[10px] text-text-muted"><SfProjectMessage id="/source_47d26766f37f582dee4056c4" params={{p0: (<span className="text-text-secondary">{issue.suggestion}</span>)}} /></div>
                                <textarea
                                  value={customSuggestions[issue.id] || ''}
                                  onChange={e => updateCustomSuggestion(issue.id, e.target.value)}
                                  rows={3}
                                  className="w-full px-2 py-1 bg-bg-surface border border-border rounded text-xs text-text-primary focus:outline-none focus:border-accent resize-none"
                                  placeholder={sfProjectCopy.text("/source_fbfd31388c5a19f15b5361d2")}
                                />
                                <div className="flex gap-2">
                                  <button
                                    onClick={() => { void handleRewriteIssue(issue) }}
                                    disabled={!customSuggestions[issue.id] || isRewriting}
                                    className="flex items-center gap-1 px-3 py-1.5 text-xs bg-accent text-white rounded hover:bg-accent-hover disabled:opacity-50"
                                  ><SfProjectMessage id="/source_995af53915c640c2ccac94e5" params={{p0: (<Wand2 className="w-3 h-3" />)}} /></button>
                                  <button
                                    onClick={() => toggleEditMode(issue)}
                                    className="px-3 py-1.5 text-xs text-text-muted border border-border rounded hover:text-text-primary"
                                  >
                                    <SfProjectMessage3 id="/source_215e853d69bb5f2b982b1335" /></button>
                                </div>
                              </div>
                            )}

                            {/* Rewrite result with diff */}
                            {rewrite && !editMode[issue.id] && (
                              <div className="space-y-3">
                                {/* Rewrite summary */}
                                <div className="text-[10px] text-accent bg-accent/10 px-2 py-1 rounded">
                                  {rewrite.summary}
                                </div>
                                <details className="text-xs text-text-muted">
                                  <summary><SfProjectMessage id="/source_a3a578622c9c0ded832ad683" /></summary>
                                  <pre className="whitespace-pre-wrap break-words">{rewrite.rawOutput}</pre>
                                </details>

                                {/* Changes list */}
                                {rewrite.changes.length > 0 ? (
                                  <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                      <div className="text-[10px] text-text-muted"><SfProjectMessage id="/source_9c7d990fb5a9b62898c1cc35" params={{p0: (getAcceptedCount(issue.id)), p1: (getTotalChanges(issue.id))}} /></div>
                                      <div className="flex gap-1">
                                        <button
                                          onClick={() => acceptAllChanges(issue.id)}
                                          className="text-[10px] text-accent hover:underline"
                                        >
                                          <SfProjectMessage3 id="/source_96e004ac7993829c3ca96915" /></button>
                                        <span className="text-[10px] text-text-muted">|</span>
                                        <button
                                          onClick={() => rejectAllChanges(issue.id)}
                                          className="text-[10px] text-text-muted hover:underline"
                                        >
                                          <SfProjectMessage id="/source_ab9084a640fbb86405913a79" /></button>
                                      </div>
                                    </div>

                                    {rewrite.changes.map((change, idx) => {
                                      const isAccepted = accepted.has(change.id)
                                      return (
                                        <ChangeDiffItem
                                          key={change.id}
                                          change={change}
                                          index={idx + 1}
                                          accepted={isAccepted}
                                          onToggle={() => toggleChangeAccept(issue.id, change.id)}
                                        />
                                      )
                                    })}
                                  </div>
                                ) : (
                                  <div className="text-[10px] text-text-muted bg-bg-surface p-2 rounded border border-border text-center">
                                    <SfProjectMessage id="/source_2981ac742635da7697934e63" /></div>
                                )}

                                {/* Final preview */}
                                {getAcceptedCount(issue.id) > 0 && (
                                  <div className="bg-bg-surface border border-border rounded p-2">
                                    <div className="text-[10px] text-text-muted mb-1"><SfProjectMessage id="/source_32bf5f1a76d970943ae5638b" /></div>
                                    <div className="text-xs text-text-secondary whitespace-pre-wrap" data-testid="chapter-review-preview">
                                      {preview.error ? <p role="alert" className="text-error">{projectUiMessageText(preview.error, lang)}</p> : preview.text}
                                    </div>
                                  </div>
                                )}

                                {/* Action buttons */}
                                <div className="flex gap-2 pt-1 flex-wrap">
                                  <button
                                    onClick={() => { void applyIssueChanges(issue) }}
                                    disabled={applying || rewriting === issue.id || getAcceptedCount(issue.id) === 0 || Boolean(preview.error)}
                                    className="flex items-center gap-1 px-3 py-1.5 text-xs bg-success text-white rounded hover:bg-success/80 disabled:opacity-50"
                                  ><SfProjectMessage id="/source_fd8f22d1551c44f2421c0a01" params={{p0: (<Check className="w-3 h-3" />)}} /></button>
                                  <button
                                    onClick={() => regenerateRewrite(issue)}
                                    disabled={rewriting === issue.id}
                                    className="flex items-center gap-1 px-3 py-1.5 text-xs bg-bg-elevated text-accent border border-accent/30 rounded hover:bg-accent/10 disabled:opacity-50"
                                  ><SfProjectMessage id="/source_a9b175ebf80cb6d37704d3e0" params={{p0: (<RefreshCw className={`w-3 h-3 ${rewriting === issue.id ? 'animate-spin' : ''}`} />)}} /></button>
                                  <button
                                    onClick={() => toggleEditMode(issue)}
                                    className="flex items-center gap-1 px-3 py-1.5 text-xs bg-bg-elevated text-text-secondary border border-border rounded hover:text-text-primary"
                                  ><SfProjectMessage id="/source_be3616d8a3e3d119d366edcc" params={{p0: (<MessageSquare className="w-3 h-3" />)}} /></button>
                                  <button
                                    onClick={() => toggleIssueIgnore(issue.id)}
                                    className="px-3 py-1.5 text-xs text-text-muted border border-border rounded hover:text-text-primary"
                                  >
                                    {isIgnored ? <SfProjectMessage2 id="/source_0675fe996f00243e1e05ef3f" /> : <SfProjectMessage3 id="/source_22f1a38e15e47e72fde328ec" />}
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Applied indicator */}
                        {applied && (
                          <div className="px-3 py-2 border-t border-border bg-success/5">
                            <div className="text-[10px] text-success flex items-center gap-1"><SfProjectMessage id="/source_8b6db117e465473e36665948" params={{p0: (<Check className="w-3 h-3" />), p1: (issue.affectedChapters.map(c => getChapterTitle(c)).join('、'))}} /></div>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}

              {/* Ignored issues summary */}
              {ignoredCount > 0 && (
                <div className="border border-border bg-bg-base rounded-md px-3 py-2">
                  <div className="text-[10px] text-text-muted font-medium"><SfProjectMessage id="/source_d3e412e42d93d40e49d231a3" params={{p0: (ignoredCount)}} /></div>
                  <div className="text-[10px] text-text-muted mt-0.5">
                    <SfProjectMessage id="/source_71c3b4fad1c6f499ea5861ee" /></div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-border flex justify-between items-center">
          <div className="text-[10px] text-text-muted">
            {diagnosis ? <SfProjectMessage2 id="/source_09747179c5c5e04ef90c260e" params={{p0: (`${(totalIssues)}`), p1: (`${(appliedCount)}`), p2: (`${(ignoredCount)}`)}} /> : <SfProjectMessage2 id="/source_ef0092ec37340730df3f3fcf" />}
          </div>
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="px-3 py-1.5 text-xs text-accent border border-accent rounded hover:bg-accent/10"
            >
              <SfProjectMessage3 id="/source_49d87c0ac9f440b68c6d14f1" /></button>
          </div>
        </div>
      </div>
    </div>
  )
}

// Diff item subcomponent
function ChangeDiffItem({
  change,
  index,
  accepted,
  onToggle,
}: {
  change: ChangeItem
  index: number
  accepted: boolean
  onToggle: () => void
}) {
  const sfProjectCopy2 = useSfProjectCopy2()

  return (
    <div
      role="checkbox"
      aria-checked={accepted}
      aria-label={sfProjectCopy2.text("/source_6ba365f2782c47d818cbc813", {p0: (`${(index)}`)})}
      tabIndex={0}
      className={`border rounded p-2 transition-all cursor-pointer ${
        accepted ? 'border-accent/30 bg-accent/5' : 'border-border bg-bg-base opacity-60'
      }`}
      onClick={onToggle}
      onKeyDown={event => {
        if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); onToggle() }
      }}
    >
      <div className="flex items-start gap-2">
        <div className={`flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${
          accepted ? 'bg-accent text-white' : 'bg-text-muted/20 text-text-muted'
        }`}>
          {accepted ? <Check className="w-3 h-3" /> : index}
        </div>

        <div className="flex-1 min-w-0 space-y-1.5">
          {/* Before */}
          {change.before && (
            <div>
              <div className="text-[9px] text-error mb-0.5 flex items-center gap-0.5"><SfProjectMessage id="/source_93bd08d70692eeff520f7a5a" params={{p0: (<Trash2 className="w-2.5 h-2.5" />)}} /></div>
              <div className="text-xs text-text-secondary bg-error/10 px-2 py-1 rounded border border-error/20 line-through">
                {change.before}
              </div>
            </div>
          )}

          {/* Arrow */}
          <div className="flex justify-center py-0.5">
            <ArrowRight className="w-3 h-3 text-text-muted" />
          </div>

          {/* After */}
          {change.after && (
            <div>
              <div className="text-[9px] text-success mb-0.5 flex items-center gap-0.5"><SfProjectMessage id="/source_f149267fc9be4ec02675b0ed" params={{p0: (<Plus className="w-2.5 h-2.5" />)}} /></div>
              <div className="text-xs text-text-secondary bg-success/10 px-2 py-1 rounded border border-success/20">
                {change.after}
              </div>
            </div>
          )}

          {/* Reason */}
          {change.reason && (
            <div className="text-[10px] text-text-muted mt-1 pt-1 border-t border-border/50">
              💡 {change.reason}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
