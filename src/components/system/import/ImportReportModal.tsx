import { useTranslation } from '../../../i18n'
import { buildFinalReport } from '../../../lib/import/unified-merge'
import { getProjectCopy as getSfNativeCaptionCopy } from "../../../i18n/project-copy-browser"
import {getProjectCopy as getSfHelperCopy} from "../../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage4 } from "../../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../../i18n/project-copy-react"
import { useEffect, useMemo, useState } from 'react'
import { X, CheckCircle2, AlertTriangle, RotateCcw, FileText, Trash2, ArrowRight, BookOpenCheck } from 'lucide-react'
import type { UnifiedParseResult } from '../../../lib/types'
import type { Character, OutlineNode, WorkspaceScope } from '../../../lib/types'
import type { DocumentImportChunkCandidateV1, readDocumentImportChunkEvidenceV1 } from '../../../lib/import/document-parse-durable'
import type { ImportSession } from '../../../lib/types/import-session'
import { readOwnedRows } from '../../../lib/workspace/scope'
import { detectSameNameConflictsV1, type SameNameConflictItemV1 } from '../../../lib/import/dedup'

interface Props {
  session: ImportSession
  onRetryFailed: () => void
  onClose: () => void
  onDiscard: () => void
  onDownloadOriginal?: () => void
  /** 「前往查看」—— 跳到导入数据的落点（当前项目=设定库 / 项目参考页）。不传则不显示该按钮。 */
  onNavigate?: () => void
  /** Phase 35-c：进入 Codex 候选审查；候选未确认前不会入库。 */
  onReviewCodex?: () => void
  evidence?: Awaited<ReturnType<typeof readDocumentImportChunkEvidenceV1>>
  onStartAnalysis?: () => void
  review?: {
    candidate: DocumentImportChunkCandidateV1
    raw: string | null
    canConfirm: boolean
    onConfirm: (result: UnifiedParseResult) => Promise<void>
  }
}

/**
 * 解析结束后汇报弹窗 —— Phase 18「事后汇报」。
 *
 * 无论全部成功还是部分失败，都弹一次，告诉用户：
 *   · 最终入库了多少东西
 *   · 哪些块失败了、原因是什么
 *   · 要不要对失败块单独重试
 */
export default function ImportReportModal({
  session, onRetryFailed, onClose, onDiscard, onNavigate, onReviewCodex, review, evidence, onStartAnalysis, onDownloadOriginal,
}: Props) {
  const sfProjectCopy = useSfProjectCopy()
  const { lang } = useTranslation()
  // Render the software summary from its counters. Keep the original receipt intact.
  const reportText = useMemo(() => session.finalReport && buildFinalReport(session, lang), [session, lang])

  const toReference = session.importTarget === 'reference'
  const { done, failed, totalWv, totalChars, totalOl, failedChunks } = useMemo(() => {
    const done = session.chunks.filter(c => c.status === 'done').length
    const failed = session.chunks.filter(c => c.status === 'failed').length
    const totalWv = session.chunks.reduce(
      (a, c) => a + (c.extractedCounts?.worldviewFields || 0), 0,
    )
    const totalChars = session.chunks.reduce(
      (a, c) => a + (c.extractedCounts?.characters || 0), 0,
    )
    const totalOl = session.chunks.reduce(
      (a, c) => a + (c.extractedCounts?.outlineNodes || 0), 0,
    )
    const failedChunks = session.chunks.filter(c => c.status === 'failed')
    return { done, failed, totalWv, totalChars, totalOl, failedChunks }
  }, [session])

  const allSuccess = session.status === 'done'
  const archived = session.status === 'archived'
  const observation = evidence?.observation as {
    usage?: { inputTokens?: number; outputTokens?: number; totalTokens?: number } | null
    requestLifecycle?: { phase?: string; responseStatus?: number | null } | null
  } | null | undefined
  const attemptNote = observation?.usage?.totalTokens != null
    ? sfProjectCopy.text('/source_faad31da24236876a5d4cfe9', { p0: observation.usage.inputTokens ?? '—', p1: observation.usage.outputTokens ?? '—', p2: observation.usage.totalTokens })
    : observation?.requestLifecycle?.phase === 'pre-dispatch' ? sfProjectCopy.text('/source_12061fe35a36321c3c63bee7')
      : observation?.requestLifecycle?.responseStatus ? sfProjectCopy.text('/source_4838b3dc36db8e66ad601ea8', { p0: observation.requestLifecycle.responseStatus }) : null
  if (review) return <ImportChunkReview key={review.candidate.candidateHash} filename={session.filename}
    review={review} onClose={onClose} attemptNote={attemptNote} targetScope={session.targetScope} />
  const codexCandidates = session.merged?.codexCandidates?.length || 0

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-bg-surface border border-border rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className={`flex items-center justify-between px-5 py-4 border-b border-border ${
          allSuccess ? 'bg-success/10' : 'bg-warning/10'
        }`}>
          <div className="flex items-center gap-2">
            {allSuccess
              ? <CheckCircle2 className="w-5 h-5 text-success" />
              : <AlertTriangle className="w-5 h-5 text-warning" />}
            <h3 className="text-base font-semibold text-text-primary">
              {archived ? <SfProjectMessage2 id="/source_88cda758bac8299b7099eefe" /> : allSuccess ? <SfProjectMessage2 id="/source_8bb7d5a4d8f180a0eb54480c" /> : <SfProjectMessage2 id="/source_5afb1c3aaed79bcae6013c40" params={{p0: (`${(done)}`), p1: (`${(failed)}`)}} />}
            </h3>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-bg-hover rounded">
            <X className="w-4 h-4 text-text-muted" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* 文件信息 */}
          <div className="bg-bg-base border border-border rounded-lg p-3">
            <div className="flex items-center gap-1.5 text-xs text-text-muted mb-1"><SfProjectMessage id="/source_7133c24858781cc11ca1f94c" params={{p0: (<FileText className="w-3 h-3" />)}} /></div>
            <div className="text-sm text-text-primary font-medium break-all">{session.filename}</div>
            {!archived && <div className="text-xs text-text-muted mt-1"><SfProjectMessage id="/source_248e5f89b05e5d47ce0e986f" params={{p0: (session.totalChars.toLocaleString(lang)), p1: (session.totalChunks), p2: (session.chunkSize.toLocaleString(lang))}} /></div>}
          </div>

          {/* 结果摘要 */}
          {!archived && <><div className="grid grid-cols-5 gap-2">
            <StatCard label={sfProjectCopy.text("/source_47f3bfee03412af6f881aec4")} value={done} color="text-success" />
            <StatCard label={sfProjectCopy.text("/source_676d0488224678e97c9db8b5")} value={failed} color={failed > 0 ? 'text-error' : 'text-text-muted'} />
            <StatCard label={sfProjectCopy.text("/source_1737bd4172e68a432fcfa18c")} value={totalWv} color="text-accent" />
            <StatCard label={sfProjectCopy.text("/source_944a6a61761cb12f6caa468c")} value={totalChars} color="text-accent" />
            <StatCard label={sfProjectCopy.text("/source_f0d3867da8c0de08546f8a6e")} value={codexCandidates} color="text-accent" />
          </div>
          <div className="text-xs text-text-muted"><SfProjectMessage id="/source_470ae7635046516222dfa9e9" params={{p0: (totalOl)}} /></div></>}

          {/* 已导入提示 —— 数据在解析时已实时入库,无需再点「导入」 */}
          {done > 0 && (
            <div className="bg-success/10 border border-success/30 rounded-lg p-3 text-sm">
              <div className="flex items-center gap-1.5 text-success font-medium mb-1">
                <CheckCircle2 className="w-4 h-4" />
                {toReference ? (allSuccess ? <SfProjectMessage2 id="/source_5da5985c580b4296b1c4133f" /> : <SfProjectMessage2 id="/source_f076988706240c13f5c4110c" />) : <SfProjectMessage2 id="/source_1bd41aa781bae0a1f714d263" />}
              </div>
              <div className="text-text-secondary text-xs leading-relaxed">
                {toReference
                  ? allSuccess ? <SfProjectMessage2 id="/source_f80732c5006ef3f6832cfc62" /> : <SfProjectMessage2 id="/source_ce5831847d3fcd3b73e5bb77" />
                  : <SfProjectMessage2 id="/source_70b667a003ce7d6c89e62960" />}
              </div>
            </div>
          )}

          {codexCandidates > 0 && (
            <div className={`border rounded-lg p-3 text-sm ${
              session.codexAdoption
                ? 'bg-success/10 border-success/30'
                : 'bg-accent/10 border-accent/30'
            }`}>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className={`flex items-center gap-1.5 font-medium ${
                    session.codexAdoption ? 'text-success' : 'text-accent'
                  }`}>
                    <BookOpenCheck className="w-4 h-4" />
                    {session.codexAdoption
                      ? <SfProjectMessage2 id="/source_d1d1851803e63dd10d16fb7f" params={{p0: (`${(session.codexAdoption.imported)}`), p1: (`${(session.codexAdoption.updated)}`), p2: (`${(session.codexAdoption.skipped)}`)}} />
                      : <SfProjectMessage2 id="/source_35fd6f9162c68ee61be74150" params={{p0: (`${(codexCandidates)}`)}} />}
                  </div>
                  <div className="text-xs text-text-secondary mt-1">
                    <SfProjectMessage id="/source_628388da272ffa9419cc1433" /></div>
                </div>
                {onReviewCodex && !session.codexAdoption && (
                  <button
                    onClick={onReviewCodex}
                    className="px-3 py-2 bg-accent text-white text-xs rounded hover:bg-accent-hover shrink-0"
                  >
                    <SfProjectMessage id="/source_4e8d07e7d781dedf4021c578" /></button>
                )}
              </div>
            </div>
          )}

          {/* finalReport 详文 */}
          {reportText && (
            <div className="bg-bg-base border border-border rounded-lg p-3">
              <div className="text-xs text-text-secondary mb-1.5">{archived ? <SfProjectMessage id="/source_69fe8a2c5cc13c92591e3eda" /> : <SfProjectMessage id="/source_8384cb87aca5ab555cc12d6b" />}</div>
              <pre className="text-xs text-text-primary font-mono whitespace-pre-wrap max-h-64 overflow-y-auto leading-relaxed">
                {reportText}
              </pre>
            </div>
          )}

          {/* 失败块明细 */}
          {failedChunks.length > 0 && (
            <div className="bg-error/5 border border-error/30 rounded-lg p-3">
              <div className="flex items-center gap-1.5 text-xs text-error mb-2">
                <AlertTriangle className="w-3.5 h-3.5" />
                <strong><SfProjectMessage id="/source_368b7e7aef336d7b0bf8c8e0" params={{p0: (failedChunks.length)}} /></strong>
              </div>
              <div className="max-h-40 overflow-y-auto space-y-1 text-xs">
                {failedChunks.map(c => (
                  <div key={c.index} className="bg-bg-base p-2 rounded border border-error/20">
                    <div className="text-text-primary font-medium"><SfProjectMessage id="/source_281852c72e062046fc1bb2b3" params={{p0: (c.index + 1), p1: (c.label ? ` · ${c.label}` : '')}} /></div>
                    <div className="text-text-muted mt-0.5 break-all">
                      {c.errorMessage || <SfProjectMessage2 id="/source_13a46616e16fe5e684349b20" />}
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-2 text-[11px] text-text-muted leading-relaxed">
                <SfProjectMessage id="/source_04c6bdfae28d2b0fe7bfe75f" /></div>
            </div>
          )}

          {evidence && !evidence.candidate && (
            <div className="bg-warning/5 border border-warning/30 rounded-lg p-3 text-sm">
              <p><SfProjectMessage id="/source_5d00a0025e02212cc1f20d3f" /></p>
              {attemptNote && <p className="mt-1 text-xs text-text-secondary">{attemptNote}</p>}
              {evidence.raw !== null && <details className="mt-2">
                <summary><SfProjectMessage id="/source_675547702c125e2e471383dd" /></summary>
                <pre className="whitespace-pre-wrap max-h-40 overflow-y-auto">{evidence.raw}</pre>
              </details>}
            </div>
          )}
          {session.fatalError && !failedChunks.length && (
            <div className="bg-error/10 border border-error/30 rounded-lg p-3 text-xs text-error">
              <AlertTriangle className="inline w-3 h-3 mr-1" />
              {session.fatalError}
            </div>
          )}
        </div>

        {onDownloadOriginal && <p className="px-5 pb-3 text-xs text-text-muted"><SfProjectMessage id="/source_a1b0b1de29a92b5544f0626b" /></p>}
        {/* Footer */}
        <div className="flex items-center justify-between gap-2 px-5 py-3 border-t border-border bg-bg-base">
          <button
            onClick={onDiscard}
            className="flex items-center gap-1.5 px-3 py-2 text-xs text-text-muted hover:text-error hover:bg-error/10 rounded"
            title={sfProjectCopy.text("/source_ab2114d460d5800ca7cc25e9")}
          ><SfProjectMessage id="/source_2c078a7c512e57271b67e3ad" params={{p0: (<Trash2 className="w-3.5 h-3.5" />)}} /></button>
          <div className="flex items-center gap-2">
            {onDownloadOriginal && <button type="button" onClick={onDownloadOriginal} className="px-3 py-2 text-xs text-accent border border-border rounded"><SfProjectMessage id="/source_aa1d4263667a808615b73785" /></button>}
            {failedChunks.length > 0 && !evidence && (
              <button
                onClick={onRetryFailed}
                className="flex items-center gap-1.5 px-4 py-2 bg-warning text-white text-sm rounded hover:bg-warning/90"
              ><SfProjectMessage id="/source_b9b6eef17cdce0abf149d23f" params={{p0: (<RotateCcw className="w-4 h-4" />)}} /></button>
            )}
            {onStartAnalysis && <button onClick={onStartAnalysis}
              className="px-3 py-2 bg-accent text-white text-sm rounded"><SfProjectMessage id="/source_77d82265f2199f9cc2487feb" params={{p0: (session.analysisDepth === 'deep' ? getSfHelperCopy().text("/source_d94c1ab9bb5845d0906fa358") : getSfHelperCopy().text("/source_ee59c2bb4b341e728added36"))}} /></button>}
            {onNavigate && done > 0 && (
              <button
                onClick={onNavigate}
                className="flex items-center gap-1.5 px-4 py-2 bg-accent text-white text-sm rounded hover:bg-accent-hover"
              >
                {toReference ? <SfProjectMessage2 id="/source_24132e661d28f5c78a946413" /> : <SfProjectMessage2 id="/source_34721cb1c0c74e88beb301b2" />}
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={onClose}
              className={`px-4 py-2 text-sm rounded ${
                onNavigate && done > 0
                  ? 'border border-border text-text-secondary hover:bg-bg-hover'
                  : 'bg-accent text-white hover:bg-accent-hover'
              }`}
            >
              <SfProjectMessage3 id="/source_9a9fe1df2ddbe9fc886114cc" /></button>
          </div>
        </div>
      </div>
    </div>
  )
}

function StatCard({ label, value, color }: {
  label: string; value: number; color: string
}) {
  return (
    <div className="bg-bg-base border border-border rounded-lg p-3 text-center">
      <div className={`text-2xl font-bold ${color}`}>{value}</div>
      <div className="text-[10px] text-text-muted mt-0.5">{label}</div>
    </div>
  )
}

function ImportChunkReview({ filename, review, onClose, attemptNote, targetScope }: {
  filename: string
  review: NonNullable<Props['review']>
  attemptNote: string | null
  onClose: () => void
  /** 目标 scope（session.targetScope）：同名对照只在该实际写入范围内做，避免跨世界误报。 */
  targetScope?: WorkspaceScope
}) {
  const sfProjectCopy2 = useSfProjectCopy()

  const [draft, setDraft] = useState(() => structuredClone(review.candidate.result))
  const [error, setError] = useSfProjectMessageState('')
  const [saving, setSaving] = useState(false)
  /** 032-L1-d-CHAR：候选角色/大纲与目标世界既有条目的同名清单（只读展示）。 */
  const [sameNameConflicts, setSameNameConflicts] = useState<SameNameConflictItemV1[]>([])

  // 该面已持有已解析的 UnifiedParseResult，因此可以就地做同名对照；
  // 只读取目标 scope 的真实行，不写库、不改 adopt/CAS/候选 hash。
  useEffect(() => {
    let active = true
    const compute = async () => {
      if (!targetScope) { setSameNameConflicts([]); return }
      try {
        const [characters, outlines] = await Promise.all([
          readOwnedRows<Character>(targetScope, 'characters', { owner: 'world' }),
          readOwnedRows<OutlineNode>(targetScope, 'outlineNodes', { owner: 'work' }),
        ])
        if (!active) return
        setSameNameConflicts(detectSameNameConflictsV1({
          existingCharacters: characters.map(character => ({ id: character.id, name: character.name })),
          existingOutlines: outlines.map(node => ({ id: node.id, title: node.title, summary: node.summary })),
          incomingCharacters: (review.candidate.result.characters ?? [])
            .map(character => (typeof (character as { name?: unknown }).name === 'string' ? ((character as { name: string }).name) : ''))
            .filter(name => name.trim().length > 0),
          incomingOutlines: (review.candidate.result.outline ?? []).flatMap(node => {
            const record = node as { title?: unknown; summary?: unknown }
            if (typeof record.title !== 'string' || !record.title.trim()) return []
            return [{ title: record.title, summary: typeof record.summary === 'string' ? record.summary : '' }]
          }),
        }))
      } catch {
        // 提示仅用于展示：读取失败时保持空清单，绝不阻断确认/保存流程。
        if (active) setSameNameConflicts([])
      }
    }
    void compute()
    return () => { active = false }
    // draft 编辑不影响"本次将保存哪些名字"以外的检测口径；只按候选来源算一次。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [review.candidate.candidateHash])

  const confirm = async () => {
    if (saving || !review.canConfirm) return
    setSaving(true)
    setError('')
    try { await review.onConfirm(draft) }
    catch (cause) { setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) }
    finally { setSaving(false) }
  }
  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <section role="dialog" aria-modal="true" aria-label={sfProjectCopy2.text("/source_3c35d12af414cfd991a9e73b")}
        className="bg-bg-surface border border-border rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-auto p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-semibold text-text-primary"><SfProjectMessage id="/source_88905bcfbebe9a7e502a05b4" params={{p0: (review.candidate.chunkIndex + 1)}} /></h3>
          <button aria-label={sfProjectCopy2.text("/source_e6ee5493ac00e93df3b6575c")} onClick={onClose} disabled={saving}><X className="w-4 h-4" /></button>
        </div>
        <p className="text-sm text-text-secondary break-all"><SfProjectMessage id="/source_0b1cc5c9ebe54c75cbd4b17e" params={{p0: (filename)}} /></p>

        {/* 032-L1-d-CHAR：同名提示（仅当候选与目标世界既有条目同名时出现） */}
        {sameNameConflicts.length > 0 && (
          <div role="status" className="rounded-lg border border-warning/30 bg-warning/10 p-3 text-xs leading-relaxed">
            <div className="flex items-start gap-1.5 mb-1.5 text-warning">
              <AlertTriangle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
              <span className="font-medium"><SfProjectMessage id="/source_3182c99bb379ff6a2e64322d" params={{p0: (sameNameConflicts.length)}} /></span>
            </div>
            <ul className="space-y-1 mb-2">
              {sameNameConflicts.map((conflict, index) => (
                <li key={`${conflict.kind}-${conflict.incomingName}-${index}`} className="text-text-secondary">
                  <span className="text-text-primary font-medium"><SfProjectMessage id="/source_4cdd3f2f45aeea251afb5226" params={{p0: (conflict.kind === 'character' ? getSfHelperCopy().text("/source_1be1b87e201a88ce09544aef") : getSfHelperCopy().text("/source_dbd2d7ec9164bc7885374631")), p1: (conflict.incomingName)}} /></span>
                  <span className="text-text-muted"><SfProjectMessage id="/source_5b3b778db23af08ea4d0e13a" params={{p0: (conflict.kind === 'character' ? getSfHelperCopy().text("/source_1be1b87e201a88ce09544aef") : getSfHelperCopy().text("/source_dbd2d7ec9164bc7885374631")), p1: (conflict.existingName), p2: (conflict.similarity != null && conflict.similarity !== 1 && getSfHelperCopy().text("/source_029fa9b64b271155db38106e",{p0:(`${(Math.round(conflict.similarity * 100))}`)}))}} /></span>
                </li>
              ))}
            </ul>
            <p className="text-text-muted"><SfProjectMessage id="/source_eb0a3bac6973a214697a4e5d" params={{p0: sfProjectCopy2.text('/source_f2c05b386b39c8819527cd06') + ' ', p1: sfProjectCopy2.text('/source_22ea92b5b7c421ab2fd9fe23') + ' '}} /></p>
          </div>
        )}

        <div className="space-y-2">
          {Object.entries(draft).filter(([key, value]) => key !== 'codexCandidates' && value && Object.keys(value).length > 0)
            .map(([key, value]) => (
              <details key={key} open className="rounded border border-border bg-bg-base p-3 text-sm">
                <summary className="font-medium text-text-primary">{labelForField(key)}</summary>
                <EditableImportValue value={value} label={labelForField(key)}
                  onChange={next => setDraft(current => ({ ...current, [key]: next }))} />
              </details>
            ))}
          {Boolean(draft.codexCandidates?.length) && <p className="text-sm text-text-secondary"><SfProjectMessage id="/source_07555f6ccb8f9b142b9ba876" params={{p0: (draft.codexCandidates?.length)}} /></p>}
          {!Object.values(draft).some(value => value && Object.keys(value).length > 0) &&
            <p className="text-sm text-text-secondary"><SfProjectMessage id="/source_cd9f61426b607cf06996e62e" /></p>}
        </div>
        {attemptNote && <p className="text-xs text-text-secondary">{attemptNote}</p>}
        {review.raw !== null && <details className="text-sm text-text-secondary">
          <summary><SfProjectMessage id="/source_73ea7686cac497f93ba58562" /></summary>
          <pre className="whitespace-pre-wrap max-h-40 overflow-y-auto mt-2">{review.raw}</pre>
        </details>}
        {!review.canConfirm && <p className="text-sm text-text-secondary"><SfProjectMessage id="/source_1195a6ba32817b8f43cc21b0" /></p>}
        {error && <p role="alert" className="text-sm text-error">{error}</p>}
        <div className="flex justify-end gap-3">
          <button onClick={onClose} disabled={saving} className="px-3 py-2 text-sm"><SfProjectMessage id="/source_e6ee5493ac00e93df3b6575c" /></button>
          <button onClick={confirm} disabled={saving || !review.canConfirm}
            className="px-4 py-2 rounded bg-accent text-white text-sm disabled:opacity-50">{saving ? <SfProjectMessage3 id="/source_996e0560b892f265c2024def" /> : <SfProjectMessage2 id="/source_cc4a51962dc580fd3098cc80" />}</button>
        </div>
      </section>
    </div>
  )
}


const IMPORT_REVIEW_LABELS: Record<string, string> = {
  get worldview() { return getSfNativeCaptionCopy().text("/source_9a4cf893935802e75d4e96c3") }, get geography() { return getSfNativeCaptionCopy().text("/source_f1e7386e066216091b057d51") }, get history() { return getSfNativeCaptionCopy().text("/source_ed765ef62edc158375a13c2d") }, get characters() { return getSfNativeCaptionCopy().text("/source_1be1b87e201a88ce09544aef") }, get outline() { return getSfNativeCaptionCopy().text("/source_dbd2d7ec9164bc7885374631") },
  get writingTechniques() { return getSfNativeCaptionCopy().text("/source_8c01495d912abccd71e2703a") }, get worldOrigin() { return getSfNativeCaptionCopy().text("/source_c3ad043725064e47ed8a95ee") }, get overview() { return getSfNativeCaptionCopy().text("/source_9a377ae82211e65af4c270ed") }, get summary() { return getSfNativeCaptionCopy().text("/source_be838a7279e04c92e00203cb") },
  get name() { return getSfNativeCaptionCopy().text("/source_f28f5f1437ab025bf0720afa") }, get title() { return getSfNativeCaptionCopy().text("/source_ec979d0ea0239265c896b373") }, get children() { return getSfNativeCaptionCopy().text("/source_21f10cd7289389021a1e5abb") }, get shortDescription() { return getSfNativeCaptionCopy().text("/source_616890516ca2bf51ddde7041") },
  get type() { return getSfNativeCaptionCopy().text("/source_7b656ed69c4053d6ec19aeb6") }, get roleWeight() { return getSfNativeCaptionCopy().text("/source_fe5ed6a7402af7c20ec9eb59") }, get moralAxis() { return getSfNativeCaptionCopy().text("/source_ac34b27bbbd9007714e9340a") }, get orderAxis() { return getSfNativeCaptionCopy().text("/source_438ffa6df465e34b2718790b") },
}
const labelForField = (key: string) => IMPORT_REVIEW_LABELS[key] ?? key

function EditableImportValue({ value, label, onChange, depth = 0 }: {
  value: unknown
  label: string
  onChange: (value: unknown) => void
  depth?: number
}) {
  const sfProjectCopy3 = useSfProjectCopy2()

  if (depth > 8 || value == null) return null
  if (typeof value === 'string') {
    return <textarea aria-label={label} rows={Math.min(5, Math.max(1, Math.ceil(value.length / 60)))}
      value={value} onChange={event => onChange(event.target.value)}
      className="w-full bg-bg-surface border border-border rounded px-2 py-1 text-sm" />
  }
  if (Array.isArray(value)) {
    return <div className="space-y-2 mt-2">{value.map((item, index) => (
      <div key={index} className="border border-border p-2 rounded">
        <div className="flex justify-between mb-1">
          <span>{label} {index + 1}</span>
          <button aria-label={sfProjectCopy3.text("/source_d53054f936288ae005431989", {p0: (`${(label)}`), p1: (`${(index + 1)}`)})} className="text-text-muted hover:text-error"
            onClick={() => onChange(value.filter((_, position) => position !== index))}><SfProjectMessage4 id="/source_d583eeb759c572581375e284" /></button>
        </div>
        <EditableImportValue label={`${label} ${index + 1}`} value={item} depth={depth + 1}
          onChange={next => onChange(value.map((previous, position) => position === index ? next : previous))} />
      </div>
    ))}</div>
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>
    return <div className="grid gap-2 mt-2">{Object.entries(record).map(([key, child]) => (
      <div key={key}>
        <span className="block text-xs text-text-secondary">{labelForField(key)}</span>
        <EditableImportValue label={labelForField(key)} value={child} depth={depth + 1}
          onChange={next => onChange({ ...record, [key]: next })} />
      </div>
    ))}</div>
  }
  return <span className="text-text-secondary">{String(value)}</span>
}
