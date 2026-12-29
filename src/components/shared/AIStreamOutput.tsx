import { useTranslation } from '../../i18n'
import { streamUITranslator } from '../../i18n/stream-ui'
import { legacyStreamHeadlineV1 } from '../../i18n/stream-legacy-status'
import { isKnownAuthorSaveFailure } from '../../i18n/author-save'
import MasterFailure from '../agent/MasterFailure'
import PromptFailure from './PromptFailure'
import { useEffect, useRef, useState } from 'react'
import { CTextarea } from './CompositionInput'
import { Save, Square, Check, RotateCcw, Loader2, ThumbsUp, ThumbsDown, Braces, ChevronDown, ChevronRight, X } from 'lucide-react'
import { usePromptStore } from '../../stores/prompt'
import type { PromptModuleKey, PromptExample } from '../../lib/types/prompt'
import type { TokenUsage } from '../../lib/ai/logger'
import { registerPendingDraftFlusherV1 } from '../../lib/authoring/pending-edit-coordinator'

interface AIStreamOutputProps {
  /** 流式输出的文本 */
  output: string
  /** 是否正在生成 */
  isStreaming: boolean
  /** 流已结束，但正式候选仍在校验或持久化。 */
  isFinalizing?: boolean
  /** 错误信息 */
  error: string | null
  errorCause?: unknown
  /** 本次生成的 token 用量 */
  tokenUsage?: TokenUsage | null
  /** 停止生成 */
  onStop: () => void
  /** 采纳内容；结构化结果由调用方单独审查/应用时可省略 */
  onAccept?: (text: string) => void | Promise<void>
  /** Some structured results require a separate review before formal adoption. */
  acceptMode?: 'adopt' | 'preview'
  /** 重试 */
  onRetry?: () => void
  /** 关闭/弃用本次结果（不写回正文）。传入则显示「关闭」按钮 */
  onDismiss?: () => void
  /** 占位提示 */
  placeholder?: string
  /** P15：传入则显示「⭐ 好示例 / 💩 坏示例」标记按钮，写入对应模板的 examples */
  moduleKey?: PromptModuleKey
  /** 允许作者在确认前修订；由采纳或可选的 onSaveDraft 持久化。 */
  editable?: boolean
  countOutput?: (text: string) => number
  /** Opt-in durable candidate draft save, separate from formal adoption. */
  onSaveDraft?: (text: string) => Promise<void>
}

/**
 * AI 流式输出展示组件
 * 显示 AI 生成的文字 + 操作按钮（停止/采纳/重试）
 */
export default function AIStreamOutput({
  output,
  isStreaming,
  isFinalizing = false,
  error,
  errorCause,
  onStop,
  onAccept,
  acceptMode = 'adopt',
  onRetry,
  onDismiss,
  placeholder,
  moduleKey,
  tokenUsage,
  editable = false,
  countOutput,
  onSaveDraft,
}: AIStreamOutputProps) {
  const { lang } = useTranslation(), t = streamUITranslator(lang)
  const acceptingRef = useRef(false)
  const [accepting, setAccepting] = useState(false)
  const [acceptFailure, setAcceptFailure] = useState<{ cause: unknown } | null>(null)
  const [editableOutput, setEditableOutput] = useState(output)
  const draftRef = useRef(output)
  const savedDraftRef = useRef(output)
  const [savedDraft, setSavedDraft] = useState(output)
  const [savingDraft, setSavingDraft] = useState(false)
  const [draftFailure, setDraftFailure] = useState<{ cause: unknown } | null>(null)
  const draftSaveRef = useRef<Promise<void> | null>(null)
  const saveCallbackRef = useRef(onSaveDraft)
  saveCallbackRef.current = onSaveDraft
  const durableDraft = Boolean(onSaveDraft)
  useEffect(() => {
    if (!durableDraft || isStreaming || isFinalizing || draftRef.current === savedDraftRef.current || output === draftRef.current) {
      draftRef.current = output
      setEditableOutput(output)
    }
    savedDraftRef.current = output
    setSavedDraft(output)
  }, [output, isStreaming, isFinalizing, durableDraft])
  const persistDraft = async () => {
    const saveDraft = saveCallbackRef.current
    if (!saveDraft || draftRef.current === savedDraftRef.current) return
    if (draftSaveRef.current) return draftSaveRef.current
    const text = draftRef.current
    setSavingDraft(true)
    setDraftFailure(null)
    const operation = Promise.resolve().then(() => saveDraft(text)).then(() => {
      savedDraftRef.current = text
      setSavedDraft(text)
    }).catch(error => {
      setDraftFailure({ cause: error })
      throw error
    }).finally(() => { draftSaveRef.current = null; setSavingDraft(false) })
    draftSaveRef.current = operation
    return operation
  }
  const persistDraftRef = useRef(persistDraft)
  persistDraftRef.current = persistDraft
  const canSaveDraft = Boolean(editable && onSaveDraft && !isStreaming && !isFinalizing)
  useEffect(() => {
    if (!canSaveDraft) return
    return registerPendingDraftFlusherV1(() => acceptingRef.current ? undefined : persistDraftRef.current())
  }, [canSaveDraft])
  const displayedOutput = editable && !isStreaming && !isFinalizing ? editableOutput : output
  const hasOutput = displayedOutput.length > 0
  const [marked, setMarked] = useState<'good' | 'bad' | null>(null)
  const [markFailure, setMarkFailure] = useState<{ cause: unknown } | null>(null)
  const [marking, setMarking] = useState(false)
  const markingRef = useRef(false)
  const [showRaw, setShowRaw] = useState(false)

  // 检测是否结构化输出（JSON）——这类内容是给程序解析的，不该让用户直接读原始 JSON
  const trimmed = displayedOutput.trimStart()
  const isStructured = hasOutput && (
    trimmed.startsWith('{') || trimmed.startsWith('[') || /^```(?:json)?\s*[[{]/.test(trimmed)
  )

  const handleAccept = async () => {
    if (!onAccept || acceptingRef.current) return
    acceptingRef.current = true
    setAccepting(true)
    setAcceptFailure(null)
    try { await onAccept(displayedOutput) }
    catch (cause) { setAcceptFailure({ cause }) }
    finally { acceptingRef.current = false; setAccepting(false) }
  }

  /** 把当前输出存为模板的好/坏示例 */
  const handleMark = async (kind: 'good' | 'bad') => {
    if (!moduleKey || !output.trim() || markingRef.current) return
    markingRef.current = true; setMarking(true); setMarkFailure(null)
    try {
    const state = usePromptStore.getState()
    const active = state.getActive(moduleKey, 'zh-CN')
    const tpl = structuredClone(state.templates.find(row => active.id != null && row.id === active.id && row.moduleKey === moduleKey) ?? active)
    const example: PromptExample = {
      id: `ex-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      text: output.trim(),
      source: 'user-marked',
      rating: kind === 'good' ? 5 : 1,
      createdAt: Date.now(),
    }
    const examples = tpl.examples || {}
    const updated = {
      ...examples,
      [kind]: [...(examples[kind] || []), example],
    }
    await usePromptStore.getState().saveTemplate({ ...tpl, examples: updated })
    setMarked(kind)
    } catch (cause) { setMarkFailure({ cause }) }
    finally { markingRef.current = false; setMarking(false) }
  }


  return (
    <div data-ai-output="" className="border border-border rounded-lg overflow-hidden border-l-2 border-l-accent">
      {canSaveDraft && <div className="px-4 py-2 text-xs border-b border-border">
        <p role="status">{savingDraft ? t('savingDraft') : editableOutput === savedDraft ? t('savedDraft') : t('unsavedDraft')}</p>
        {draftFailure && <MasterFailure cause={draftFailure.cause} message={isKnownAuthorSaveFailure(draftFailure.cause) ? undefined : t('draftFailed')} className="mt-1 text-error" />}
      </div>}
      {/* 输出区域 */}
      <div className={`${isStructured && acceptMode === 'preview' && !isStreaming ? '' : 'min-h-[200px]'} max-h-[500px] overflow-y-auto p-4 bg-accent-soft`}>
        {error ? (
          <MasterFailure cause={errorCause ?? error} message={legacyStreamHeadlineV1(error) !== 'failed' ? t(legacyStreamHeadlineV1(error)) : isKnownAuthorSaveFailure(errorCause) ? undefined : t('failed')} className="text-error text-sm">
            {hasOutput && <details open className="mt-3 text-text-primary"><summary>{t('partialOutput')}</summary><div data-i18n-origin="model-original" className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{displayedOutput}</div></details>}
            {error.includes('Failed to fetch') && <p className="mt-2 text-xs text-warning">{t('networkHelp')}</p>}
            {error.includes('API Key') && <p className="mt-2 text-xs text-warning">{t('keyHelp')}</p>}
          </MasterFailure>
        ) : editable && output.length > 0 && !isStreaming && !isFinalizing ? (
          <CTextarea
            data-i18n-origin="candidate-original"
            aria-label={t('editorAria')}
            disabled={accepting || savingDraft}
            value={editableOutput}
            onChange={event => { draftRef.current = event.target.value; setEditableOutput(event.target.value); setDraftFailure(null) }}
            className="min-h-[260px] w-full resize-y rounded border border-border bg-bg-surface p-3 text-sm leading-7 text-text-primary outline-none focus:border-accent"
          />
        ) : isStructured ? (
          // 结构化（JSON）输出：不直接展示原始 JSON，给友好提示 + 可折叠原文
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm text-text-secondary">
              <Braces className="w-4 h-4 text-accent shrink-0" />
              {isFinalizing ? (
                <span className="flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />{t('validating')}</span>
              ) : isStreaming ? (
                <span className="flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  {onAccept
                    ? acceptMode === 'preview' ? t('streamPreview') : t('streamAdopt')
                    : t('streamReview')}
                </span>
              ) : (
                <span>
                  {onAccept
                    ? acceptMode === 'preview' ? t('readyPreview') : t('readyAdopt')
                    : t('readyReview')}
                </span>
              )}
            </div>
            <button
              onClick={() => setShowRaw(v => !v)}
              className="flex items-center gap-1 text-xs text-text-muted hover:text-text-secondary transition-colors"
            >
              {showRaw ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
              {showRaw ? t('hideRaw') : t('showRaw')}
            </button>
            {showRaw && (
              <pre data-i18n-origin="model-original" className="text-xs text-text-muted bg-bg-base/50 rounded p-2 overflow-x-auto whitespace-pre-wrap max-h-60">{displayedOutput}</pre>
            )}
          </div>
        ) : hasOutput ? (
          <div data-i18n-origin="model-original" className="text-text-primary text-sm leading-relaxed whitespace-pre-wrap">
            {displayedOutput}
            {isStreaming && (
              <span className="inline-block w-1.5 h-4 bg-accent ml-0.5 animate-pulse" />
            )}
          </div>
        ) : isStreaming ? (
          <div className="flex items-center gap-2 text-text-muted text-sm">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>{t('thinking')}</span>
          </div>
        ) : (
          <p className="text-text-muted text-sm">{placeholder ?? t('placeholder')}</p>
        )}
      </div>

      {acceptFailure && <MasterFailure cause={acceptFailure.cause} message={isKnownAuthorSaveFailure(acceptFailure.cause) ? undefined : t('acceptFailed')} className="p-3 text-sm text-error" />}
      {markFailure && <div className="p-3 text-sm text-error"><p>{t('markFailed')}</p>{isKnownAuthorSaveFailure(markFailure.cause)
        ? <MasterFailure cause={markFailure.cause} /> : <PromptFailure cause={markFailure.cause} kind="saveFailed" />}</div>}
      {/* 操作栏 */}
      <div className="flex flex-wrap gap-2 items-center justify-between px-4 py-2 bg-bg-elevated border-t border-border">
        <span className="text-text-muted text-xs flex items-center gap-2">
          {hasOutput && <span>{t('characters', { count: countOutput?.(displayedOutput) ?? displayedOutput.length })}</span>}
          {tokenUsage ? (
            <span title={t('tokenDetails', { input: tokenUsage.inputTokens, output: tokenUsage.outputTokens })}>
              {t('tokenUsage', { input: tokenUsage.inputTokens, output: tokenUsage.outputTokens })}
            </span>
          ) : null}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {isStreaming ? (
            <button
              onClick={onStop}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-error/10 text-error rounded-md hover:bg-error/20 transition-colors"
            >
              <Square className="w-3 h-3" />{t('stop')}</button>
          ) : isFinalizing ? (
            <span className="flex items-center gap-1.5 text-xs text-text-muted" role="status">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />{t('finalizing')}</span>
          ) : (
            <>
              {canSaveDraft && output.length > 0 && !error && <button type="button"
                disabled={accepting || savingDraft || editableOutput === savedDraft}
                onClick={() => { void persistDraft().catch(() => undefined) }}
                className="flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs text-text-secondary disabled:opacity-50">
                <Save className="w-3 h-3" />{savingDraft ? t('saving') : t('saveDraft')}
              </button>}
              {onRetry && (output.length > 0 || hasOutput || error) && (
                <button
                  disabled={accepting || savingDraft}
                  data-diagnostic-action="retry" onClick={onRetry}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-bg-hover text-text-secondary rounded-md hover:text-text-primary transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />{t('retry')}</button>
              )}
              {/* P15: 标记好/坏示例（仅在已有输出 + moduleKey 提供时） */}
              {hasOutput && !error && moduleKey && (
                <>
                  <button
                    onClick={() => handleMark('good')}
                    disabled={marking || marked === 'good'}
                    title={t('goodTitle')}
                    className={`flex items-center gap-1.5 px-2 py-1.5 text-xs rounded-md transition-colors ${
                      marked === 'good'
                        ? 'bg-success/20 text-success'
                        : 'bg-bg-hover text-text-secondary hover:text-success hover:bg-success/10'
                    }`}
                  >
                    <ThumbsUp className="w-3 h-3" />
                    {marked === 'good' ? t('markedGood') : t('good')}
                  </button>
                  <button
                    onClick={() => handleMark('bad')}
                    disabled={marking || marked === 'bad'}
                    title={t('badTitle')}
                    className={`flex items-center gap-1.5 px-2 py-1.5 text-xs rounded-md transition-colors ${
                      marked === 'bad'
                        ? 'bg-error/20 text-error'
                        : 'bg-bg-hover text-text-secondary hover:text-error hover:bg-error/10'
                    }`}
                  >
                    <ThumbsDown className="w-3 h-3" />
                    {marked === 'bad' ? t('markedBad') : t('bad')}
                  </button>
                </>
              )}
              {(hasOutput || output.length > 0) && !error && onAccept && (
                <button
                  disabled={accepting || savingDraft || !displayedOutput.trim()}
                  data-diagnostic-action={acceptMode === 'preview' ? 'button' : 'adopt'} onClick={() => { void handleAccept() }}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-accent text-white rounded-md hover:bg-accent-hover transition-colors"
                >
                  <Check className="w-3 h-3" />
                  {accepting ? t('processing') : acceptMode === 'preview' ? t('preview') : t('adopt')}
                </button>
              )}
              {/* G2：关闭/弃用——不满意可直接关掉，保留原文不写回 */}
              {onDismiss && (output.length > 0 || hasOutput || error) && (
                <button
                  disabled={accepting || savingDraft}
                  data-diagnostic-action="dismiss" onClick={onDismiss}
                  title={t('dismissTitle')}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-bg-hover text-text-muted rounded-md hover:text-text-primary transition-colors"
                >
                  <X className="w-3 h-3" />{t('dismiss')}</button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
