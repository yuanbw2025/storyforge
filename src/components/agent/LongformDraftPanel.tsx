import { useCallback, useEffect, useRef, useState } from 'react'
import { BookOpen, Loader2 } from 'lucide-react'
import { adoptLongformBookV1 } from '../../lib/agent/run/longform-book-adoption'
import { createLongformBookV1, endLongformBookV1, listLongformBooksV1, readLongformBookV1, type LongformBookView } from '../../lib/agent/run/longform-book-durable'
import { continueLongformBookV1, type LongformBookProgress } from '../../lib/agent/run/longform-book-runner'
import { DEFAULT_BOOK_CHAPTER_WORDS, DEFAULT_BOOK_WORDS, planBookSize } from '../../lib/longform/book-draft-contract'
import { FIELD_BY_TARGET } from '../../lib/registry/field-registry'
import { downloadTextFile } from '../../lib/export/text-export'
import { adoptLongformDraftV1, endLongformDraftV1 } from '../../lib/agent/run/longform-draft-adoption'
import {
  continueLongformDraftV1, formatLongformDraftTextV1, listLongformDraftsV1, readLongformDraftV1, type LongformDraftTarget, type LongformDraftView,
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

type RunListItem = { id: number; startedAt: number; kind: 'book' | 'legacy' }
type DraftProgress = LongformBookProgress | { ready: number; total: number }

function FieldList({ table, values }: { table: string; values: Record<string, unknown> }) {
  const specs = FIELD_BY_TARGET.get(table)
  return <dl className="mt-1 space-y-1">{Object.entries(values).map(([key, value]) => value !== '' && (
    <div key={key}><dt className="font-medium">{specs?.find(spec => spec.field === key)?.labels?.[0] ?? key}</dt>
      <dd className="whitespace-pre-wrap break-words text-text-secondary">
        {value && typeof value === 'object'
          ? Object.values(value).filter(item => typeof item === 'string' && item).join('\n') || '无'
          : String(value)}
      </dd>
    </div>
  ))}</dl>
}

function BookPlanPreview({ draft }: { draft: LongformBookView }) {
  const [volumeIndex, setVolumeIndex] = useState(0)
  const design = draft.design
  const foundation = design?.foundation
  if (!foundation) return null
  const chapters = draft.outlines?.[volumeIndex] ?? []
  return (
    <details>
      <summary className="cursor-pointer">查看全书设定与大纲</summary>
      <div className="mt-2 max-h-[38vh] space-y-2 overflow-auto rounded bg-bg-base p-2">
        <details><summary className="cursor-pointer">世界观与历史</summary>
          <FieldList table="worldviews" values={foundation.worldview} />
          <FieldList table="histories" values={foundation.history} />
        </details>
        <details><summary className="cursor-pointer">人物 · {foundation.characters.length} 位</summary>
          {foundation.characters.map(({ name, ...character }) => (
            <details key={name} className="ml-2"><summary className="cursor-pointer">{name}</summary>
              <FieldList table="characters" values={character} />
            </details>
          ))}
        </details>
        <details><summary className="cursor-pointer">故事核心与主支线</summary>
          <FieldList table="storyCores" values={foundation.storyCore} />
          {foundation.storyArcs.map(arc => (
            <details key={arc.name} className="ml-2"><summary className="cursor-pointer">{arc.name}</summary>
              <p>{arc.description}</p>
              {arc.stages.map(stage => <p key={stage.title}>{stage.title} · {stage.description}</p>)}
            </details>
          ))}
        </details>
        {!!design.volumes.length && (
          <div className="space-y-2">
            <label className="flex flex-wrap items-center gap-2">卷纲
              <select value={volumeIndex} onChange={event => setVolumeIndex(Number(event.target.value))}
                className="min-w-0 rounded border border-border bg-bg-base p-1">
                {design.volumes.map((row, index) => <option key={index} value={index}>第 {index + 1} 卷 {row.title}</option>)}
              </select>
            </label>
            <p className="whitespace-pre-wrap break-words">{design.volumes[volumeIndex]?.summary}</p>
            {chapters.map((chapter, index) => (
              <details key={chapter.title}>
                <summary className="cursor-pointer">本卷第 {index + 1} 章 {chapter.title}</summary>
                <p>{chapter.summary}</p>
                {chapter.scenes.map((scene, i) => <p key={i} className="mt-1 text-text-secondary">{scene.title} · {scene.summary}</p>)}
              </details>
            ))}
          </div>
        )}
      </div>
    </details>
  )
}

export default function LongformDraftPanel({ target, instruction, hasAuthorMessages, discussionBusy, onStart, onOpenChapters }: Props) {
  const [runs, setRuns] = useState<RunListItem[]>([])
  const [draft, setDraft] = useState<LongformDraftView | LongformBookView | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<DraftProgress | null>(null)
  const [pauseMode, setPauseMode] = useState<'next' | 'now' | null>(null)
  const [expandShortChapters, setExpandShortChapters] = useState(false)
  const [targetWords, setTargetWords] = useState(String(DEFAULT_BOOK_WORDS))
  const [wordsPerChapter, setWordsPerChapter] = useState(String(DEFAULT_BOOK_CHAPTER_WORDS))
  const [previewIndex, setPreviewIndex] = useState(0)
  const [showSettings, setShowSettings] = useState(false)
  const action = useRef(false)
  const pause = useRef(false)
  const abort = useRef<AbortController | null>(null)
  const message = (cause: unknown) => cause instanceof Error ? cause.message : '无法读取或处理初稿。'

  const reload = useCallback(async (selectedId?: number) => {
    const [books, drafts] = await Promise.all([listLongformBooksV1(target), listLongformDraftsV1(target)])
    const history: RunListItem[] = [...books, ...drafts.map(row => ({ ...row, kind: 'legacy' as const }))].sort((a, b) => b.id - a.id)
    const selected = history.find(row => row.id === selectedId) ?? history[0]
    const view = !selected ? null : selected.kind === 'book'
      ? await readLongformBookV1(target, selected.id) : await readLongformDraftV1(target, selected.id)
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

  const words = Number(wordsPerChapter)
  const goal = Number(targetWords)
  let size: ReturnType<typeof planBookSize> | null = null
  try { size = planBookSize(goal, words) } catch { /* Invalid user input is shown beside the button. */ }
  const canStart = !runs[0] || draft?.runId === runs[0].id && ENDED.has(draft.state)
  const book = draft && 'targetWords' in draft ? draft as LongformBookView : null
  const progressText = progress && (pauseMode === 'now' ? '正在停止本次请求'
    : pauseMode === 'next' ? '正在完成本步，随后暂停'
    : 'stage' in progress ? (progress.stage === '输出格式校正' ? '正在校正模型输出' : '正在生成' + progress.stage) + (progress.volume ? ' · 第 ' + progress.volume + '/' + progress.volumeCount + ' 卷' : '')
    : progress.ready ? '正在逐章写作' : '正在准备章纲和正文')
  const chapter = draft?.chapters[Math.min(previewIndex, draft.chapters.length - 1)]
  async function write(runId: number, kind: RunListItem['kind']) {
    const controller = new AbortController()
    abort.current = controller
    try {
      const controls = { signal: controller.signal, shouldPause: () => pause.current }
      if (kind === 'book') {
        await continueLongformBookV1(target, runId, { ...controls, onProgress: setProgress })
      } else {
        await continueLongformDraftV1(target, runId, { ...controls, onProgress: (ready, total) => setProgress({ ready, total }) })
      }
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
          {'savedWords' in progress && (
            <div className="space-y-1">
              <p>已校验 {progress.savedWords.toLocaleString('zh-CN')} / {progress.targetWords.toLocaleString('zh-CN')} 字</p>
              <progress aria-label="全书字数进度" className="h-1.5 w-full accent-accent" value={Math.min(progress.savedWords, progress.targetWords)} max={progress.targetWords} />
            </div>
          )}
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
          <p role="status"><strong>{draft.title}</strong> · {book && draft.state === 'adopted' ? '全书已采纳' : STATUS[draft.state]}
            {' '}· 已生成 {book?.completedChapters ?? draft.chapters.length}/{draft.chapterCount} 章
            {book && book.targetWords > 0 && <> · 已校验 {book.savedWords.toLocaleString('zh-CN')} / {book.targetWords.toLocaleString('zh-CN')} 字</>}
          </p>
          {draft.notice && <p className="text-text-secondary">{draft.notice}</p>}
          <div className="flex flex-wrap items-center gap-2">
            {['paused', 'in-progress'].includes(draft.state) && (
              <button type="button" className={PRIMARY} disabled={busy || discussionBusy} onClick={() => {
                onStart()
                void perform(() => write(draft.runId, book ? 'book' : 'legacy'), draft.runId)
              }}>继续写作</button>
            )}
            {draft.candidateHash && (
              <button type="button" className={PRIMARY} disabled={busy || discussionBusy} onClick={() => void perform(async () => {
                if (book) await adoptLongformBookV1(target, draft.runId, draft.candidateHash!)
                else await adoptLongformDraftV1(target, draft.runId, draft.candidateHash!)
                return draft.runId
              }, draft.runId)}>{book ? '采纳全书' : '采纳为新卷'}</button>
            )}
            {draft.state === 'adopted' && onOpenChapters && <button type="button" className={BUTTON} onClick={onOpenChapters}>打开正文</button>}
            {draft.chapters.length > 0 && (
              <button type="button" className={BUTTON} onClick={() => {
                void downloadTextFile(formatLongformDraftTextV1(draft.chapters), draft.title + '.txt').catch(cause => setError(message(cause)))
              }}>导出初稿</button>
            )}
            {!ENDED.has(draft.state) && (
              <button type="button" className={BUTTON} disabled={busy} onClick={() => void perform(async () => {
                if (book) await endLongformBookV1(target, draft.runId)
                else await endLongformDraftV1(target, draft.runId)
                return draft.runId
              }, draft.runId)}>结束任务</button>
            )}
          </div>
          {book && <BookPlanPreview key={book.runId} draft={book} />}
          {chapter && (
            <details>
              <summary className="cursor-pointer">预览初稿</summary>
              <label className="mt-2 flex items-center gap-2">
                章节
                <select value={Math.min(previewIndex, draft.chapters.length - 1)} onChange={e => setPreviewIndex(Number(e.target.value))}
                  className="min-w-0 rounded border border-border bg-bg-base p-1">
                  {draft.chapters.map((row, index) => <option key={index} value={index}>第 {index + 1} 章 {row.title}</option>)}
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
              disabled={loading || busy || discussionBusy || !size || (!instruction.trim() && !hasAuthorMessages)}
              onClick={() => {
                onStart()
                setPreviewIndex(0)
                void perform(async () => {
                  const runId = await createLongformBookV1(target, { instruction, targetWords: goal, chapterWords: words,
                    lengthPolicy: expandShortChapters ? 'expand-then-review' : 'advisory' })
                  setExpandShortChapters(false)
                  return write(runId, 'book')
                })
              }}><BookOpen size={14} aria-hidden />一键写长篇</button>
            <button type="button" className={BUTTON} aria-expanded={showSettings} onClick={() => setShowSettings(!showSettings)}>篇幅设置</button>
          </div>
          <p className="text-text-muted">
            {size ? goal.toLocaleString('zh-CN') + ' 字 · ' + size.volumes.length + ' 卷 · ' + size.chapterCount + ' 章 · 预计 ' + size.expectedCalls + ' 次模型调用。格式校正或续接截断内容可能增加调用次数。' : '请填写有效的全书字数和单章字数。'}
            {' '}炉娘根据一句构思自动完成设定、人物、卷章场景和整书正文。保持页面打开可连续写作，关闭后可继续。
          </p>
          <label className="flex items-center gap-2 text-text-secondary">
            <input type="checkbox" checked={expandShortChapters} disabled={busy || loading || discussionBusy}
              onChange={event => setExpandShortChapters(event.target.checked)} />
            本次自动补写偏短章节（每章最多两次，可能额外计费）
          </label>
          {showSettings && (
            <div className="flex flex-wrap gap-3">
              <label>全书目标字数 <input type="number" min={1} value={targetWords}
                onChange={e => setTargetWords(e.target.value)} className="w-24 rounded border border-border bg-bg-base p-1" /></label>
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
            {runs.map(row => <option key={row.id} value={row.id}>{row.kind === 'book' ? '全书' : '初稿'} · {new Date(row.startedAt).toLocaleString('zh-CN')}</option>)}
          </select>
        </label>
      )}
    </section>
  )
}
