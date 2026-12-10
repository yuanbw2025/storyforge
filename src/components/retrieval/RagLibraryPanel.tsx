import { getLang as getSfStatsLocale } from '../../i18n'
import { projectUiMessageParameter as sfTaggedFailureParameter } from "../../i18n/project-message-state"
import { ProjectCopyText as SfNestedFeedbackText, captureProjectCopyParameter as captureSfNestedParameter } from "../../i18n/project-copy-value"
import { renderProjectUiMessage as renderSfNestedFeedback } from "../../i18n/project-message-state"
import { renderProjectUiMessage as renderSfNativeFailure, preserveProjectUiMessage as preserveSfNativeFailure } from "../../i18n/project-message-state"
import { ProjectCopyText as SfFeedbackText } from "../../i18n/project-copy-value"
import { renderProjectUiMessage as renderSfFeedback } from "../../i18n/project-message-state"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useMemo, useState } from 'react'
import {
  ChevronDown,
  Database,
  FileSearch,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react'
import {
  buildRagLibrary,
  readRecentRagRecalls,
  updateRagDocumentPolicy,
  updateRagFieldPolicy,
  type RecentRagRecall,
} from '../../lib/retrieval/rag-library'
import {
  clearProjectRetrievalCache,
  rebuildProjectNarrativeSummaries,
  rebuildProjectRetrievalChunks,
} from '../../lib/retrieval/retrieval'
import type { Project, RagLibraryEntry } from '../../lib/types'
import { useWorldGroupStore } from '../../stores/world-group'
import { useDialog } from '../shared/Dialog'
import { useToast } from '../shared/Toast'

interface DocumentGroup {
  id: string
  tableName: string
  recordId: number
  sourceLabel: string
  title: string
  updatedAt: number
  fields: RagLibraryEntry[]
}



export default function RagLibraryPanel({ project }: { project: Project }) {
 const sfDisplayCopy=useSfDisplayCopy()
const VECTOR_LABELS: Record<RagLibraryEntry['vectorState'], string> = {
  none: sfDisplayCopy.text("/source_5c23afe7edcd429af7d155f8"),
  keyword: sfDisplayCopy.text("/source_6ba4c4c2a50cfc100ca684ff"),
  partial: sfDisplayCopy.text("/source_e0c3c87443adbcfa331de45c"),
  ready: sfDisplayCopy.text("/source_1a16d1577d33d6db4879af31"),
}

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const projectId = project.id!
  const activeWorldGroupId = useWorldGroupStore(state => state.activeGroupId)
  const worldGroupId = project.enableMultiWorld ? activeWorldGroupId : null
  const toast = useToast()
  const dialog = useDialog()
  const [entries, setEntries] = useState<RagLibraryEntry[]>([])
  const [recalls, setRecalls] = useState<RecentRagRecall[]>([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<'rebuild' | 'clear' | null>(null)
  const [error, setError] = useSfProjectMessageState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const [library, recent] = await Promise.all([
        buildRagLibrary({ projectId, worldGroupId }),
        readRecentRagRecalls(projectId),
      ])
      setEntries(library)
      setRecalls(recent)
    } catch (reason) {
      setError(preserveSfProjectMessage(reason, reason instanceof Error ? reason.message : String(reason)))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // load is scoped by project/world identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, worldGroupId])

  const groups = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('zh-CN')
    const visible = normalized
      ? entries.filter(entry => (
          `${entry.sourceLabel} ${entry.title} ${entry.fieldLabel} ${entry.content}`
            .toLocaleLowerCase('zh-CN')
            .includes(normalized)
        ))
      : entries
    const map = new Map<string, DocumentGroup>()
    for (const entry of visible) {
      const current = map.get(entry.documentId) ?? {
        id: entry.documentId,
        tableName: entry.tableName,
        recordId: entry.recordId,
        sourceLabel: entry.sourceLabel,
        title: entry.title,
        updatedAt: entry.updatedAt,
        fields: [],
      }
      current.fields.push(entry)
      map.set(entry.documentId, current)
    }
    return [...map.values()]
  }, [entries, query])

  const stats = useMemo(() => ({
    documents: new Set(entries.map(entry => entry.documentId)).size,
    fields: entries.length,
    enabled: entries.filter(entry => entry.enabled).length,
    tokens: entries.filter(entry => entry.enabled).reduce((sum, entry) => sum + entry.tokenEstimate, 0),
    chunks: Math.max(0, ...entries.map(entry => entry.chunkCount)),
    totalChunks: [...new Map(entries.map(entry => [entry.documentId, entry.chunkCount])).values()]
      .reduce((sum, count) => sum + count, 0),
  }), [entries])

  const mutate = async (operation: () => Promise<void>) => {
    try {
      await operation()
      await load()
    } catch (reason) {
      toast.error(reason instanceof Error ? ((sfNativeCause)=>{const sfNativeOriginal=sfNativeCause.message;const sfNativeRetained=preserveSfNativeFailure(sfNativeCause,sfNativeOriginal);return sfNativeRetained===sfNativeOriginal?sfNativeOriginal:{render:renderSfNativeFailure(sfNativeRetained)}})(reason) : ((sfNativeString,sfNativeCause2)=>{const sfNativeOriginal2=sfNativeString(sfNativeCause2);const sfNativeRetained2=preserveSfNativeFailure(sfNativeCause2,sfNativeOriginal2,"string");return sfNativeRetained2===sfNativeOriginal2?sfNativeOriginal2:{render:renderSfNativeFailure(sfNativeRetained2)}})(String,reason))
    }
  }

  const rebuild = async () => {
    setBusy('rebuild')
    try {
      const chunks = await rebuildProjectRetrievalChunks({ projectId })
      const summaries = await rebuildProjectNarrativeSummaries({ projectId })
      await load()
      toast.success(
        {render:renderSfNestedFeedback(((sfNestedP0,sfNestedP1)=>new SfNestedFeedbackText("/source_689d7be347a135fb5c512053",`索引已重建：${sfNestedP0} 个正文块，${sfNestedP1} 个叙事摘要。`,{p0:sfNestedP0,p1:sfNestedP1}))(captureSfNestedParameter(chunks.chunks),captureSfNestedParameter(summaries.chapterNodes + summaries.volumeNodes + summaries.bookNodes)))},
      )
    } catch (reason) {
      toast.error({render:renderSfFeedback(((sfFeedbackP0)=>new SfFeedbackText("/source_f3a9325405acad62d3feeacd",`重建失败：${sfFeedbackP0}`,{p0:sfFeedbackP0}))((reason instanceof Error ? ((sfTaggedCause)=>sfTaggedFailureParameter(sfTaggedCause,`${(sfTaggedCause.message)}`))(reason) : ((sfTaggedString,sfTaggedCause2)=>sfTaggedFailureParameter(sfTaggedCause2,`${(sfTaggedString(sfTaggedCause2))}`,"string"))(String,reason))))})
    } finally {
      setBusy(null)
    }
  }

  const clear = async () => {
    const confirmed = await dialog.confirm({
      title: renderSfFeedback(new SfFeedbackText("/source_953edb83c2a00fcab379411d",'删除可重建检索缓存？')),
      message: renderSfFeedback(new SfFeedbackText("/source_4c049ecfd78a9d995cc63219",'只会删除章节切块、向量和叙事摘要缓存；章节正文、角色、设定和资料策略不会删除。')),
      confirmText: renderSfFeedback(new SfFeedbackText("/source_0f043ada47372e2a22ea1ed7",'删除派生缓存')),
      tone: 'danger',
    })
    if (!confirmed) return
    setBusy('clear')
    try {
      const cleared = await clearProjectRetrievalCache(projectId)
      await load()
      toast.success({render:renderSfFeedback(((sfFeedbackP02,sfFeedbackP1)=>new SfFeedbackText("/source_cd2b63e766da4d70c2e4239d",`已删除 ${sfFeedbackP02} 个检索块和 ${sfFeedbackP1} 个派生摘要；Canon 未改动。`,{p0:sfFeedbackP02,p1:sfFeedbackP1}))(`${(cleared.chunks)}`,`${(cleared.summaries)}`))})
    } catch (reason) {
      toast.error({render:renderSfFeedback(((sfFeedbackP03)=>new SfFeedbackText("/source_9619d77cba3487e75b5cd343",`删除失败：${sfFeedbackP03}`,{p0:sfFeedbackP03}))((reason instanceof Error ? ((sfTaggedCause3)=>sfTaggedFailureParameter(sfTaggedCause3,`${(sfTaggedCause3.message)}`))(reason) : ((sfTaggedString2,sfTaggedCause4)=>sfTaggedFailureParameter(sfTaggedCause4,`${(sfTaggedString2(sfTaggedCause4))}`,"string"))(String,reason))))})
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="h-full overflow-y-auto bg-bg-base p-5">
      <div className="mx-auto max-w-6xl space-y-5">
        <header className="flex flex-wrap items-start gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Database className="h-5 w-5 text-accent" />
              <h1 className="text-lg font-semibold text-text-primary"><SfProjectMessage id="/source_88a6f81eb3e40128112875d5" /></h1>
            </div>
            <p className="mt-1 max-w-3xl text-xs leading-5 text-text-secondary">
              <SfProjectMessage id="/source_68758bd793a4550c5a3a5166" /></p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              disabled={!!busy}
              onClick={() => void rebuild()}
              className="flex items-center gap-1.5 rounded border border-border bg-bg-surface px-3 py-2 text-xs text-text-secondary hover:border-accent hover:text-accent disabled:opacity-50"
            ><SfProjectMessage id="/source_759f22a77400374076c5510d" params={{p0: (busy === 'rebuild' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />)}} /></button>
            <button
              type="button"
              disabled={!!busy}
              onClick={() => void clear()}
              className="flex items-center gap-1.5 rounded border border-error/40 px-3 py-2 text-xs text-error hover:bg-error/10 disabled:opacity-50"
            ><SfProjectMessage id="/source_bdade3d39686a39ec195296b" params={{p0: (busy === 'clear' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />)}} /></button>
          </div>
        </header>

        <section className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            ["documents", sfProjectCopy.text("/source_6c23a1c33f3562d095fc78bf"), stats.documents.toLocaleString(getSfStatsLocale())],
            ["fields", sfProjectCopy.text("/source_181377d98edf6e9d6f0da0fd"), `${stats.enabled}/${stats.fields}`],
            ["tokens", sfProjectCopy.text("/source_9b4e9bdc7fb1965bcd698e67"), sfProjectCopy.text("/source_61356a1259984590cf5a9f45",{p0:stats.tokens.toLocaleString(getSfStatsLocale())})],
            ["chunks", sfProjectCopy.text("/source_1236da95d5037272a3882b3e"), stats.totalChunks.toLocaleString(getSfStatsLocale())],
          ].map(([id, label, value]) => (
            <div key={id} className="rounded-lg border border-border bg-bg-surface p-3">
              <p className="text-[10px] text-text-muted">{label}</p>
              <p className="mt-1 text-sm font-medium text-text-primary">{value}</p>
            </div>
          ))}
        </section>

        <section className="rounded-xl border border-border bg-bg-surface">
          <div className="flex flex-wrap items-center gap-3 border-b border-border p-3">
            <div>
              <h2 className="text-sm font-medium text-text-primary"><SfProjectMessage id="/source_b981f85a63230913b23b6def" /></h2>
              <p className="text-[10px] text-text-muted"><SfProjectMessage id="/source_b6c1d7bd0505d9dc6dd0c972" /></p>
            </div>
            <label className="ml-auto flex min-w-64 items-center gap-2 rounded border border-border bg-bg-base px-2 py-1.5">
              <Search className="h-3.5 w-3.5 text-text-muted" />
              <input
                aria-label={sfProjectCopy.text("/source_3e7dc747d574c4f4878442f1")}
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder={sfProjectCopy.text("/source_e1ea371f81ddc74e49e62f8f")}
                className="min-w-0 flex-1 bg-transparent text-xs text-text-primary outline-none"
              />
            </label>
          </div>
          {loading && !entries.length ? (
            <p className="flex items-center justify-center gap-2 py-16 text-xs text-text-muted"><SfProjectMessage id="/source_a9b277dd13d6e40d031cbc99" params={{p0: (<Loader2 className="h-4 w-4 animate-spin" />)}} /></p>
          ) : error ? (
            <p className="m-4 rounded bg-error/10 p-3 text-xs text-error">{error}</p>
          ) : !groups.length ? (
            <p className="py-16 text-center text-xs text-text-muted"><SfProjectMessage id="/source_a415f36389511b891bd4b133" /></p>
          ) : (
            <div className="divide-y divide-border">
              {groups.map(group => {
                const first = group.fields[0]
                const totalTokens = group.fields.reduce((sum, entry) => sum + entry.tokenEstimate, 0)
                const chunkCount = Math.max(...group.fields.map(entry => entry.chunkCount))
                const vectorState = group.fields.find(entry => entry.vectorState === 'ready')?.vectorState
                  ?? group.fields.find(entry => entry.vectorState === 'partial')?.vectorState
                  ?? group.fields.find(entry => entry.vectorState === 'keyword')?.vectorState
                  ?? 'none'
                return (
                  <details key={group.id} className="group">
                    <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 hover:bg-bg-hover">
                      <ChevronDown className="h-3.5 w-3.5 text-text-muted transition-transform group-open:rotate-180" />
                      <input
                        type="checkbox"
                        aria-label={sfProjectCopy2.text("/source_ee74ea389fe2b066655385b1", {p0: (`${(group.title)}`)})}
                        checked={first.documentEnabled}
                        onClick={event => event.stopPropagation()}
                        onChange={event => void mutate(() => updateRagDocumentPolicy({
                          projectId,
                          tableName: group.tableName,
                          recordId: group.recordId,
                          patch: { enabled: event.target.checked },
                        }))}
                        className="accent-[var(--color-accent)]"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium text-text-primary">
                          <span className="mr-2 text-text-muted">{group.sourceLabel}</span>{group.title}
                        </p>
                        <p className="mt-0.5 text-[10px] text-text-muted"><SfProjectMessage id="/source_758c91e1f6fcc06026d3f749" params={{p0: (group.fields.length), p1: (totalTokens.toLocaleString()), p2: (' '), p3: (chunkCount ? getSfHelperCopy().text("/source_22c57aa61b9980f62c2c8866",{p0:(`${(chunkCount)}`)}) : ''), p4: (VECTOR_LABELS[vectorState]), p5: (' '), p6: (group.updatedAt ? new Date(group.updatedAt).toLocaleString() : getSfHelperCopy().text("/source_f1632d9b47563ba85c183880"))}} /></p>
                      </div>
                      <label className="text-[10px] text-text-muted" onClick={event => event.stopPropagation()}><SfProjectMessage id="/source_c3ac82f9696accb2918472ae" params={{p0: (<input
                          type="number"
                          min={0.1}
                          max={5}
                          step={0.1}
                          value={first.documentWeight}
                          onChange={event => void mutate(() => updateRagDocumentPolicy({
                            projectId,
                            tableName: group.tableName,
                            recordId: group.recordId,
                            patch: { weight: Number(event.target.value) },
                          }))}
                          className="ml-1 w-16 rounded border border-border bg-bg-base px-1.5 py-1 text-[10px] text-text-primary"
                        />)}} /></label>

                    </summary>
                    <div className="grid gap-2 bg-bg-base/50 px-10 pb-4 pt-1 lg:grid-cols-2">
                      {group.fields.map(entry => (
                        <div key={entry.key} className="rounded border border-border bg-bg-surface p-2.5">
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              aria-label={sfProjectCopy2.text("/source_a2ca9cf0f3d4d739ad2412c4", {p0: (`${(entry.fieldLabel)}`)})}
                              checked={entry.enabled}
                              disabled={!entry.documentEnabled}
                              onChange={event => void mutate(() => updateRagFieldPolicy({
                                projectId,
                                tableName: entry.tableName,
                                recordId: entry.recordId,
                                fieldKey: entry.fieldKey,
                                patch: { enabled: event.target.checked },
                              }))}
                              className="accent-[var(--color-accent)]"
                            />
                            <span className="text-[11px] font-medium text-text-secondary">{entry.fieldLabel}</span>
                            <span className="ml-auto text-[9px] text-text-muted"><SfProjectMessage id="/source_2fbb33ad7126b704104f00e8" params={{p0: (entry.tokenEstimate), p1: (entry.weight)}} /></span>
                          </div>
                          <pre className="mt-2 max-h-24 overflow-auto whitespace-pre-wrap text-[10px] leading-4 text-text-muted">
                            {entry.content}
                          </pre>
                        </div>
                      ))}
                    </div>
                  </details>
                )
              })}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-border bg-bg-surface">
          <div className="flex items-center gap-2 border-b border-border p-3">
            <FileSearch className="h-4 w-4 text-accent" />
            <div>
              <h2 className="text-sm font-medium text-text-primary"><SfProjectMessage id="/source_1414d226e8dde19c5b368a1d" /></h2>
              <p className="text-[10px] text-text-muted"><SfProjectMessage id="/source_741f264cb6a89f017adb44f3" /></p>
            </div>
          </div>
          {!recalls.length ? (
            <p className="p-6 text-center text-xs text-text-muted"><SfProjectMessage id="/source_e459db90205063375d7f0301" /></p>
          ) : (
            <div className="divide-y divide-border">
              {recalls.map(recall => (
                <details key={`${recall.runId}:${recall.nodeTitle}`} className="p-3">
                  <summary className="cursor-pointer text-xs text-text-secondary"><SfProjectMessage id="/source_0241b1b6c94888271bf5fab8" params={{p0: (recall.nodeTitle), p1: (new Date(recall.startedAt).toLocaleString()), p2: (' '), p3: (recall.included.length), p4: (recall.omitted.length), p5: (recall.trimmed.length)}} /></summary>
                  <div className="mt-2 grid gap-2 text-[10px] text-text-muted md:grid-cols-3">
                    <p><strong className="text-text-secondary"><SfProjectMessage id="/source_5ae158045e57334424645bbd" /></strong><br />{recall.included.join('\n') || <SfProjectMessage2 id="/source_030b6e817d46a1f57ec1c1aa" />}</p>
                    <p><strong className="text-text-secondary"><SfProjectMessage id="/source_4d7faeddb14932cac9c4df6a" /></strong><br />{recall.omitted.join('\n') || <SfProjectMessage2 id="/source_030b6e817d46a1f57ec1c1aa" />}</p>
                    <p><strong className="text-text-secondary"><SfProjectMessage id="/source_2b65185a1b003064e4cad9ae" /></strong><br />{recall.trimmed.join('\n') || <SfProjectMessage2 id="/source_030b6e817d46a1f57ec1c1aa" />}</p>
                  </div>
                </details>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
