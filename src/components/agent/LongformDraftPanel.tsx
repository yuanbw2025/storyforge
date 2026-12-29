import { useTranslation } from "../../i18n"
import { useProjectMessageState, preserveProjectUiMessage } from "../../i18n/project-message-state"
import { ProjectCopyText } from "../../i18n/project-copy-value"
import { registeredFieldFirstLabelText } from "../../i18n/registered-field-captions"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { BookOpen, Loader2 } from 'lucide-react'
import { adoptLongformBookV1 } from '../../lib/agent/run/longform-book-adoption'
import { createLongformBookV1, endLongformBookV1, listLongformBooksV1, readLongformBookV1, type LongformBookView } from '../../lib/agent/run/longform-book-durable'
import { continueLongformBookV1, type LongformBookProgress } from '../../lib/agent/run/longform-book-runner'
import { DEFAULT_BOOK_CHAPTER_WORDS, DEFAULT_BOOK_WORDS, planBookSize } from '../../lib/longform/book-draft-contract'
import { downloadTextFile } from '../../lib/export/text-export'
import { adoptLongformDraftV1, endLongformDraftV1 } from '../../lib/agent/run/longform-draft-adoption'
import {
  continueLongformDraftV1, formatLongformDraftTextV1, listLongformDraftsV1, readLongformDraftV1, type LongformDraftTarget, type LongformDraftView,
} from '../../lib/agent/run/longform-draft-durable'

interface Props {
  androidCompact?: boolean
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


type RunListItem = { id: number; startedAt: number; kind: 'book' | 'legacy' }
type DraftProgress = LongformBookProgress | { ready: number; total: number }

function FieldList({ table, values }: { table: string; values: Record<string, unknown> }) {
  const { lang } = useTranslation()
  const sfProjectCopy = useSfProjectCopy()
  return <dl className="mt-1 space-y-1">{Object.entries(values).map(([key, value]) => value !== '' && (
    <div key={key}><dt className="font-medium">{registeredFieldFirstLabelText(lang, table, key)}</dt>
      <dd className="whitespace-pre-wrap break-words text-text-secondary">
        {value && typeof value === 'object'
          ? Object.values(value).filter(item => typeof item === 'string' && item).join('\n') || sfProjectCopy.text("/source_030b6e817d46a1f57ec1c1aa")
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
      <summary className="cursor-pointer"><SfProjectMessage id="/source_89563dc762ba83e0d4f86f09" /></summary>
      <div className="mt-2 max-h-[38vh] space-y-2 overflow-auto rounded bg-bg-base p-2">
        <details><summary className="cursor-pointer"><SfProjectMessage id="/source_12ecde0138b10a61946265d5" /></summary>
          <FieldList table="worldviews" values={foundation.worldview} />
          <FieldList table="histories" values={foundation.history} />
        </details>
        <details><summary className="cursor-pointer"><SfProjectMessage id="/source_d095fb154594f292defb25cc" params={{p0: (foundation.characters.length)}} /></summary>
          {foundation.characters.map(({ name, ...character }) => (
            <details key={name} className="ml-2"><summary className="cursor-pointer">{name}</summary>
              <FieldList table="characters" values={character} />
            </details>
          ))}
        </details>
        <details><summary className="cursor-pointer"><SfProjectMessage id="/source_b557d024e1d59af4b0db7e94" /></summary>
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
            <label className="flex flex-wrap items-center gap-2"><SfProjectMessage id="/source_257c338c3a92be94b5d23537" params={{p0: (<select value={volumeIndex} onChange={event => setVolumeIndex(Number(event.target.value))}
                className="min-w-0 rounded border border-border bg-bg-base p-1">
                {design.volumes.map((row, index) => <option key={index} value={index}><SfProjectMessage id="/source_07702995fe0ff0bbf26dd29c" params={{p0: (index + 1), p1: (row.title)}} /></option>)}
              </select>)}} /></label>
            <p className="whitespace-pre-wrap break-words">{design.volumes[volumeIndex]?.summary}</p>
            {chapters.map((chapter, index) => (
              <details key={chapter.title}>
                <summary className="cursor-pointer"><SfProjectMessage id="/source_4fd0329e8e6ed4c90e829758" params={{p0: (index + 1), p1: (chapter.title)}} /></summary>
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

export default function LongformDraftPanel({ androidCompact, target, instruction, hasAuthorMessages, discussionBusy, onStart, onOpenChapters }: Props) {
 const sfDisplayCopy=useSfDisplayCopy()
 const { lang } = useTranslation()
const STATUS: Record<LongformDraftView['state'], string> = {
  'in-progress': sfDisplayCopy.text("/source_98c9c5c8261f69b84c63b83f"),
  paused: sfDisplayCopy.text("/source_403697b177162c200116c36c"),
  unresolved: sfDisplayCopy.text("/source_1bb0ffd61d61ad51d4d0478b"),
  review: sfDisplayCopy.text("/source_f55b965420ae1b083959a04b"),
  adopted: sfDisplayCopy.text("/source_68d0557954a19fcf41b4bf45"),
  ended: sfDisplayCopy.text("/source_c96bfa69be2ccf84ac720862"),
  history: sfDisplayCopy.text("/source_1f30d5972cc22523ed6979b1"),
}

  const sfProjectCopy = useSfProjectCopy()

  const [runs, setRuns] = useState<RunListItem[]>([])
  const [draft, setDraft] = useState<LongformDraftView | LongformBookView | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useProjectMessageState('')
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
  const message = (cause: unknown) => preserveProjectUiMessage(cause, cause instanceof Error ? cause.message : new ProjectCopyText("/source_e42487d1291314385e52833a", '无法读取或处理初稿。'))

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
  }, [reload, setError])

  async function perform(task: () => Promise<number | undefined>, selectedId?: number) {
    if (action.current) return
    action.current = true
    pause.current = false
    setBusy(true)
    setError('')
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
  const stageLabels: Record<LongformBookProgress["stage"], string> = {
"全书设定": sfProjectCopy.text("/source_0a8eda918e28357f4d7d5336"),
"全书卷纲": sfProjectCopy.text("/source_6d8ee7a3d07ef55248505af8"),
"卷内章纲与细纲": sfProjectCopy.text("/source_fd178709e7c93617e089e864"),
"逐章写作": sfProjectCopy.text("/source_5bd0b6a0ea25df2bd8764f77"),
"章节交接记忆": sfProjectCopy.text("/source_7514a88d2aa9dcfac8c823af"),
"输出格式校正": sfProjectCopy.text("/source_9726b3a973c605065f87210a")
  }
  const StartOptions = androidCompact ? 'details' : Fragment
  const progressText = progress && (pauseMode === 'now' ? sfProjectCopy.text("/source_fffef753f86c778b775d3c64")
    : pauseMode === 'next' ? sfProjectCopy.text("/source_765f8eb52a79d33a66640d94")
    : 'stage' in progress ? (progress.stage === '输出格式校正' ? sfProjectCopy.text("/source_41006fa3af7962c6d5dff92b") : sfProjectCopy.text("/source_5f4cb1600865971cdf030c8e", { p0: stageLabels[progress.stage] })) + (progress.volume ? sfProjectCopy.text("/source_075aaba205a1b265af1b487b", { p0: progress.volume, p1: progress.volumeCount }) : '')
    : progress.ready ? sfProjectCopy.text("/source_391dafcc5d92f47a4178c955") : sfProjectCopy.text("/source_b20582c20f1a44c954cce4ed"))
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
    <section aria-label={sfProjectCopy.text("/source_fabd28599dc60be280bd1803")} className="mt-2 space-y-2 rounded-lg border border-border bg-bg-surface px-3 py-2 text-xs">
      {error && <p role="alert" className="text-error">{error}</p>}
      {progress && (
        <>
          <p role="status" className="flex flex-wrap items-center gap-2"><SfProjectMessage id="/source_a3067ed24058493d6c872971" params={{p0: (<Loader2 size={14} className="animate-spin" aria-hidden />), p1: (progressText), p2: (progress.ready), p3: (progress.total)}} /></p>
          {'savedWords' in progress && (
            <div className="space-y-1">
              <p><SfProjectMessage id="/source_b8d2fb7b004d5b0f119d9885" params={{p0: (progress.savedWords.toLocaleString(lang)), p1: (progress.targetWords.toLocaleString(lang))}} /></p>
              <progress aria-label={sfProjectCopy.text("/source_d5f3a42293361a2cc0808ccf")} className="h-1.5 w-full accent-accent" value={Math.min(progress.savedWords, progress.targetWords)} max={progress.targetWords} />
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={BUTTON} disabled={pauseMode !== null} onClick={() => { pause.current = true; setPauseMode('next') }}>
              <SfProjectMessage id="/source_cf708c782bbbf623ffe5d26d" /></button>
            <button type="button" className={BUTTON} disabled={pauseMode === 'now'} onClick={() => { abort.current?.abort(); setPauseMode('now') }}>
              <SfProjectMessage id="/source_98f67088bdb4c891e16ae97b" /></button>
          </div>
        </>
      )}
      {draft && !progress && (
        <>
          <p role="status"><SfProjectMessage id="/source_4fc4c6d819485ed11ccf619b" params={{p0: (<strong>{draft.title}</strong>), p1: (book && draft.state === 'adopted' ? <SfProjectMessage id="/source_b48ee0c9d1ebc310e9885b17" /> : STATUS[draft.state]), p2: (' '), p3: (book?.completedChapters ?? draft.chapters.length), p4: (draft.chapterCount), p5: (book && book.targetWords > 0 && <><SfProjectMessage id="/source_fe5bf8c9e2bee664960387d7" params={{p0: (book.savedWords.toLocaleString(lang)), p1: (book.targetWords.toLocaleString(lang))}} /></>)}} /></p>
          {draft.notice && <p className="text-text-secondary">{draft.notice}</p>}
          <div className="flex flex-wrap items-center gap-2">
            {['paused', 'in-progress'].includes(draft.state) && (
              <button type="button" className={PRIMARY} disabled={busy || discussionBusy} onClick={() => {
                onStart()
                void perform(() => write(draft.runId, book ? 'book' : 'legacy'), draft.runId)
              }}><SfProjectMessage id="/source_cb1c6be849ab46b85ab56be6" /></button>
            )}
            {draft.candidateHash && (
              <button type="button" className={PRIMARY} disabled={busy || discussionBusy} onClick={() => void perform(async () => {
                if (book) await adoptLongformBookV1(target, draft.runId, draft.candidateHash!)
                else await adoptLongformDraftV1(target, draft.runId, draft.candidateHash!)
                return draft.runId
              }, draft.runId)}>{book ? <SfProjectMessage id="/source_0fdb3cdae4f525cd1731b7fc" /> : <SfProjectMessage id="/source_e58e10adf4771bbe8fb51b75" />}</button>
            )}
            {draft.state === 'adopted' && onOpenChapters && <button type="button" className={BUTTON} onClick={onOpenChapters}><SfProjectMessage id="/source_23d1a165fd7acfa947ffbc9b" /></button>}
            {draft.chapters.length > 0 && (
              <button type="button" className={BUTTON} onClick={() => {
                void downloadTextFile(formatLongformDraftTextV1(draft.chapters), draft.title + '.txt').catch(cause => setError(message(cause)))
              }}><SfProjectMessage id="/source_9d86f1b0bf2a9c7940957151" /></button>
            )}
            {!ENDED.has(draft.state) && (
              <button type="button" className={BUTTON} disabled={busy} onClick={() => void perform(async () => {
                if (book) await endLongformBookV1(target, draft.runId)
                else await endLongformDraftV1(target, draft.runId)
                return draft.runId
              }, draft.runId)}><SfProjectMessage id="/source_4a76abda9fc03c6df5080258" /></button>
            )}
          </div>
          {book && <BookPlanPreview key={book.runId} draft={book} />}
          {chapter && (
            <details>
              <summary className="cursor-pointer"><SfProjectMessage id="/source_250456355b710f9cb1a84cb0" /></summary>
              <label className="mt-2 flex items-center gap-2"><SfProjectMessage id="/source_074c5869efcdfc2639499657" params={{p0: (<select value={Math.min(previewIndex, draft.chapters.length - 1)} onChange={e => setPreviewIndex(Number(e.target.value))}
                  className="min-w-0 rounded border border-border bg-bg-base p-1">
                  {draft.chapters.map((row, index) => <option key={index} value={index}><SfProjectMessage id="/source_02e9c5a5d5d40944e35f4a65" params={{p0: (index + 1), p1: (row.title)}} /></option>)}
                </select>)}} /></label>
              <p className="mt-2 max-h-[24vh] overflow-auto whitespace-pre-wrap break-words rounded bg-bg-base p-2 text-sm leading-relaxed">{chapter.text}</p>
            </details>
          )}
        </>
      )}
      {canStart && !progress && (
        <StartOptions>
          {androidCompact && <summary className="an-book-options"><SfProjectMessage id="/source_f95a100d10650c5809568d26" params={{p0: (<BookOpen size={16} aria-hidden />)}} /></summary>}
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
              }}><SfProjectMessage id="/source_f95a100d10650c5809568d26" params={{p0: (<BookOpen size={14} aria-hidden />)}} /></button>
            <button type="button" className={BUTTON} aria-expanded={showSettings} onClick={() => setShowSettings(!showSettings)}><SfProjectMessage id="/source_531695663fa8cb0870e46f2b" /></button>
          </div>
          <p className="text-text-muted"><SfProjectMessage id="/source_896a53ade3eaa40cf2f701d6" params={{p0: (size ? sfProjectCopy.text("/source_7f48e7b2436223ec2d172027", { p0: goal.toLocaleString(lang), p1: size.volumes.length, p2: size.chapterCount, p3: size.expectedCalls }) : <SfProjectMessage id="/source_2420e7b89f42f7d9b8249cef" />), p1: (' ')}} /></p>
          <label className="flex items-center gap-2 text-text-secondary">
            <input type="checkbox" checked={expandShortChapters} disabled={busy || loading || discussionBusy}
              onChange={event => setExpandShortChapters(event.target.checked)} />
            <SfProjectMessage id="/source_a6af98ce2cde40c5788fb33d" />
          </label>
          {showSettings && (
            <div className="flex flex-wrap gap-3">
              <label><SfProjectMessage id="/source_bafd47da94b40a86c0bb1ee6" params={{p0: (<input type="number" min={1} value={targetWords}
                onChange={e => setTargetWords(e.target.value)} className="w-28 rounded border border-border bg-bg-base p-1" />)}} /></label>
              <label><SfProjectMessage id="/source_63e98e354e6a3184f78b7dc1" params={{p0: (<input type="number" min={1} value={wordsPerChapter}
                onChange={e => setWordsPerChapter(e.target.value)} className="w-28 rounded border border-border bg-bg-base p-1" />)}} /></label>
            </div>
          )}
        </StartOptions>
      )}
      {!progress && runs.length > 1 && (
        <label className="flex items-center gap-2"><SfProjectMessage id="/source_87fd9516a2202ab150ec28f7" params={{p0: (<select disabled={busy} value={draft?.runId ?? ''} onChange={e => {
            setPreviewIndex(0)
            const id = Number(e.target.value)
            void perform(async () => id, id)
          }} className="min-w-0 rounded border border-border bg-bg-base p-1">
            {runs.map(row => <option key={row.id} value={row.id}>{row.kind === 'book' ? <SfProjectMessage id="/source_dfa682163b6370edafb3aa99" /> : sfProjectCopy.text("/source_6fe89af255dc51102b3e3858")} · {new Date(row.startedAt).toLocaleString(lang)}</option>)}
          </select>)}} /></label>
      )}
    </section>
  )
}
