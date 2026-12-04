import { useCallback, useEffect, useRef, useState } from 'react'
import { BookOpen, Loader2 } from 'lucide-react'
import { downloadTextFile } from '../../lib/export/text-export'
import { adoptLongformDraftV1, endLongformDraftV1 } from '../../lib/agent/run/longform-draft-adoption'
import {
  continueLongformDraftV1, createLongformDraftV1, DEFAULT_LONGFORM_DRAFT_CHAPTERS, DEFAULT_LONGFORM_DRAFT_CHAPTER_WORDS,
  listLongformDraftsV1, MAX_DRAFT_CHAPTERS, readLongformDraftV1, type LongformDraftTarget, type LongformDraftView,
} from '../../lib/agent/run/longform-draft-durable'

interface Props {
  target: LongformDraftTarget
  instruction: string
  hasAuthorMessages: boolean
  discussionBusy: boolean
  onStart: () => void
  onOpenChapters?: () => void
}

const BUTTON = 'rounded border border-border px-2.5 py-1.5 disabled:opacity-50'
const PRIMARY = 'rounded bg-accent px-2.5 py-1.5 text-white disabled:opacity-50'
const ENDED = new Set(['adopted', 'ended', 'history'])
const STATUS: Record<LongformDraftView['state'], string> = {
  'in-progress': '可继续写作',
  paused: '已暂停',
  unresolved: '本轮已中断',
  review: '初稿已写完，等待采纳',
  adopted: '已采纳为新卷',
  ended: '任务已结束',
  history: '从备份恢复的初稿',
}

export default function LongformDraftPanel({ target, instruction, hasAuthorMessages, discussionBusy, onStart, onOpenChapters }: Props) {
  const [runs, setRuns] = useState<Awaited<ReturnType<typeof listLongformDraftsV1>>>([])
  const [draft, setDraft] = useState<LongformDraftView | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<{ ready: number; total: number } | null>(null)
  const [pauseMode, setPauseMode] = useState<'next' | 'now' | null>(null)
  const [chapterCount, setChapterCount] = useState(String(DEFAULT_LONGFORM_DRAFT_CHAPTERS))
  const [wordsPerChapter, setWordsPerChapter] = useState(String(DEFAULT_LONGFORM_DRAFT_CHAPTER_WORDS))
  const [previewIndex, setPreviewIndex] = useState(0)
  const [showSettings, setShowSettings] = useState(false)
  const action = useRef(false)
  const pause = useRef(false)
  const abort = useRef<AbortController | null>(null)
  const message = (cause: unknown) => cause instanceof Error ? cause.message : '无法读取或处理初稿。'

  const reload = useCallback(async (selectedId?: number) => {
    const history = await listLongformDraftsV1(target)
    const id = selectedId ?? history[0]?.id
    const view = id == null ? null : await readLongformDraftV1(target, id)
    setRuns(history)
    setDraft(view)
  }, [target])

  useEffect(() => {
    pause.current = false
    void reload().catch(cause => setError(message(cause))).finally(() => setLoading(false))
    return () => { pause.current = true }
  }, [reload])

  async function perform(task: () => Promise<number | undefined>, selectedId?: number) {
    if (action.current) return
    action.current = true
    pause.current = false
    setBusy(true)
    setError(null)
    try {
      selectedId = await task() ?? selectedId
    } catch (cause) {
      setError(message(cause))
    } finally {
      try { await reload(selectedId) } catch (cause) { setError(message(cause)) }
      action.current = false
      setBusy(false)
      setProgress(null)
      setPauseMode(null)
    }
  }

  const count = Number(chapterCount)
  const words = Number(wordsPerChapter)
  const sizeValid = Number.isSafeInteger(count) && count >= 1 && count <= MAX_DRAFT_CHAPTERS
    && Number.isSafeInteger(words) && words >= 1 && Number.isSafeInteger(count * words)
  const noRunningDraft = !runs[0] || ['completed', 'cancelled', 'failed'].includes(runs[0].status)
  const canStart = noRunningDraft || draft?.state === 'history' && draft.runId === runs[0]?.id
  const progressText = progress && (pauseMode === 'now' ? '正在停止本次请求'
    : pauseMode === 'next' ? '正在完成本步，随后暂停'
    : progress.ready ? '正在逐章写作' : '正在准备章纲和正文')
  const chapter = draft?.chapters[Math.min(previewIndex, draft.chapters.length - 1)]
  async function write(runId: number) {
    const controller = new AbortController()
    abort.current = controller
    try {
      await continueLongformDraftV1(target, runId, {
        signal: controller.signal,
        shouldPause: () => pause.current,
        onProgress: (ready, total) => setProgress({ ready, total }),
      })
      return runId
    } finally {
      abort.current = null
    }
  }

  return (
    <section aria-label="炉娘长篇初稿" className="mt-2 space-y-2 rounded-lg border border-border bg-bg-surface px-3 py-2 text-xs">
      {error && <p role="alert" className="text-error">{error}</p>}
      {progress && (
        <>
          <p role="status" className="flex flex-wrap items-center gap-2">
            <Loader2 size={14} className="animate-spin" aria-hidden />
            {progressText} · 已生成 {progress.ready}/{progress.total} 章
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={BUTTON} disabled={pauseMode !== null} onClick={() => { pause.current = true; setPauseMode('next') }}>
              本步完成后暂停
            </button>
            <button type="button" className={BUTTON} disabled={pauseMode === 'now'} onClick={() => { abort.current?.abort(); setPauseMode('now') }}>
              停止当前请求
            </button>
          </div>
        </>
      )}
      {draft && !progress && (
        <>
          <p role="status"><strong>{draft.title}</strong> · {STATUS[draft.state]} · 已生成 {draft.chapters.length}/{draft.chapterCount} 章</p>
          {draft.notice && <p className="text-text-secondary">{draft.notice}</p>}
          <div className="flex flex-wrap items-center gap-2">
            {['paused', 'in-progress'].includes(draft.state) && (
              <button type="button" className={PRIMARY} disabled={busy || discussionBusy} onClick={() => {
                onStart()
                void perform(() => write(draft.runId), draft.runId)
              }}>继续写作</button>
            )}
            {draft.candidateHash && (
              <button type="button" className={PRIMARY} disabled={busy || discussionBusy} onClick={() => void perform(async () => {
                await adoptLongformDraftV1(target, draft.runId, draft.candidateHash!)
                return draft.runId
              }, draft.runId)}>采纳为新卷</button>
            )}
            {draft.state === 'adopted' && onOpenChapters && <button type="button" className={BUTTON} onClick={onOpenChapters}>打开正文</button>}
            {draft.chapters.length > 0 && (
              <button type="button" className={BUTTON} onClick={() => {
                const text = draft.chapters.map((row, index) => '第 ' + (index + 1) + ' 章 ' + row.title + '\n\n' + row.text).join('\n\n')
                void downloadTextFile(text, draft.title + '.txt').catch(cause => setError(message(cause)))
              }}>导出初稿</button>
            )}
            {!ENDED.has(draft.state) && (
              <button type="button" className={BUTTON} disabled={busy} onClick={() => void perform(async () => {
                await endLongformDraftV1(target, draft.runId)
                return draft.runId
              }, draft.runId)}>结束任务</button>
            )}
          </div>
          {chapter && (
            <details>
              <summary className="cursor-pointer">预览初稿</summary>
              <label className="mt-2 flex items-center gap-2">
                章节
                <select value={Math.min(previewIndex, draft.chapters.length - 1)} onChange={e => setPreviewIndex(Number(e.target.value))}
                  className="min-w-0 rounded border border-border bg-bg-base p-1">
                  {draft.chapters.map((row, index) => <option key={row.title} value={index}>第 {index + 1} 章 {row.title}</option>)}
                </select>
              </label>
              <p className="mt-2 max-h-[24vh] overflow-auto whitespace-pre-wrap break-words rounded bg-bg-base p-2 text-sm leading-relaxed">{chapter.text}</p>
            </details>
          )}
        </>
      )}
      {canStart && !progress && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={PRIMARY + ' inline-flex items-center gap-1.5'}
              disabled={loading || busy || discussionBusy || !sizeValid || (!instruction.trim() && !hasAuthorMessages)}
              onClick={() => {
                onStart()
                setPreviewIndex(0)
                void perform(async () => {
                  const runId = await createLongformDraftV1(target, { instruction, chapterCount: count, wordsPerChapter: words })
                  setProgress({ ready: 0, total: count })
                  return write(runId)
                })
              }}><BookOpen size={14} aria-hidden />一键写长篇</button>
            <button type="button" className={BUTTON} aria-expanded={showSettings} onClick={() => setShowSettings(!showSettings)}>篇幅设置</button>
          </div>
          <p className="text-text-muted">
            {sizeValid ? count + ' 章 · 每章约 ' + words.toLocaleString('zh-CN') + ' 字 · 预计 ' + (count + 1) + ' 次模型调用。' : '请填写有效的章数和单章字数。'}
            {' '}用当前会谈写整部初稿，采纳后保存为新卷。
          </p>
          {showSettings && (
            <div className="flex flex-wrap gap-3">
              <label>章数 <input type="number" min={1} max={MAX_DRAFT_CHAPTERS} value={chapterCount}
                onChange={e => setChapterCount(e.target.value)} className="w-16 rounded border border-border bg-bg-base p-1" /></label>
              <label>每章目标字数 <input type="number" min={1} value={wordsPerChapter}
                onChange={e => setWordsPerChapter(e.target.value)} className="w-24 rounded border border-border bg-bg-base p-1" /></label>
            </div>
          )}
        </>
      )}
      {!progress && runs.length > 1 && (
        <label className="flex items-center gap-2">
          历史初稿
          <select disabled={busy} value={draft?.runId ?? ''} onChange={e => {
            setPreviewIndex(0)
            const id = Number(e.target.value)
            void perform(async () => id, id)
          }} className="min-w-0 rounded border border-border bg-bg-base p-1">
            {runs.map(row => <option key={row.id} value={row.id}>{new Date(row.startedAt).toLocaleString('zh-CN')}</option>)}
          </select>
        </label>
      )}
    </section>
  )
}
