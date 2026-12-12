import { getProjectCopy as getSfFixedCopy } from "../../i18n/project-copy-browser"
import { ProjectCopyText as SfFixedText, captureProjectCopyParameter as captureSfFixedParameter } from "../../i18n/project-copy-value"
import { useProjectMessageState as useSfFixedMessageState, projectUiMessageParameter as sfFixedErrorParameter } from "../../i18n/project-message-state"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
/**
 * NS-4 · 事实库面板 — 审阅事实账本候选、确认升 Canon / 否决。
 * 所有变更走 useFactLedgerStore（→ lib/fact-ledger 单一入口），面板不裸写 db。
 */
import { useEffect, useMemo, useState } from 'react'
import { Check, X, Database, Download, Upload } from 'lucide-react'
import type { Project } from '../../lib/types'
import { useFactLedgerStore } from '../../stores/fact-ledger'
import { getFactPredicate } from '../../lib/registry/fact-predicate-registry'
import type { FactStatus } from '../../lib/types/temporal-fact'
import { exportFactMemoryMarkdown } from '../../lib/fact-ledger/human-readable-io'
import KnowledgeLedgerPanel from './KnowledgeLedgerPanel'
import WorldConstitutionPanel from './WorldConstitutionPanel'
import NarrativeAnnotationPanel from './NarrativeAnnotationPanel'
import {
  INITIAL_RECORD_TARGET_CLASS,
  initialRecordTargetAttributes,
  useInitialRecordTarget,
} from '../shared/initial-record-target'

type FactTab = FactStatus | 'exceptions'

const STATUS_TABS: { key: FactTab; label: string }[] = [
  { key: 'exceptions', get label() { return getSfFixedCopy().text("/source_83fa06995ef1f978f33f5995") } },
  { key: 'candidate', get label() { return getSfFixedCopy().text("/source_ead8cc295b25966255fc42b5") } },
  { key: 'confirmed', get label() { return getSfFixedCopy().text("/source_5da8a221b71df913c409e820") } },
  { key: 'superseded', get label() { return getSfFixedCopy().text("/source_266f7c9bb09d4d48419221ea") } },
  { key: 'rejected', get label() { return getSfFixedCopy().text("/source_2b5c73a052bfabc555af5dce") } },
]

const EXCEPTION_STATUSES: FactStatus[] = ['stale', 'source-missing', 'invalid-range']





export default function FactLibraryPanel({
  project,
  initialFactId,
}: {
  project: Project
  initialFactId?: number | null
}) {
 const sfDisplayCopy=useSfDisplayCopy()
const STATUS_LABEL: Record<FactStatus, string> = {
  candidate: getSfFixedCopy().text("/source_81a94c80a57b05213ab735d0"),
  confirmed: sfDisplayCopy.text("/source_7780172200243361b7df5062"),
  superseded: sfDisplayCopy.text("/source_196f9a26cba752304f6b17b6"),
  rejected: sfDisplayCopy.text("/source_2b5c73a052bfabc555af5dce"),
  stale: sfDisplayCopy.text("/source_e41b628cafd75e7c9b9bf6af"),
  'source-missing': sfDisplayCopy.text("/source_17451d02c6fe6589b1c6501b"),
  'invalid-range': sfDisplayCopy.text("/source_0a061bdae5c8ff2c45af0205"),
}
const STATUS_HINT: Partial<Record<FactStatus, string>> = {
  stale: sfDisplayCopy.text("/source_1d858e48fafe8475861287a5"),
  'source-missing': sfDisplayCopy.text("/source_f91c675a1d9da229521b73ca"),
  'invalid-range': sfDisplayCopy.text("/source_129f1e6272d71d4881cc76dd"),
}

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const { facts, loading, load, confirmFact, rejectFact, importCandidateDiff } = useFactLedgerStore()
  const [tab, setTab] = useState<FactTab>('exceptions')
  const [diffText, setDiffText] = useState('')
  const [ioMsg, setIoMsg] = useSfFixedMessageState('')
  const [confirmationMsg, setConfirmationMsg] = useSfFixedMessageState('')
  const [libraryMode, setLibraryMode] = useState<'facts' | 'knowledge' | 'constitution' | 'narrative'>('facts')

  useEffect(() => { if (project.id != null) void load(project.id) }, [project.id, load])

  const handleConfirm = async (factId: number) => {
    try {
      const result = await confirmFact(project.id!, factId)
      setConfirmationMsg(result.confirmed ? new SfFixedText("/source_c5e79dd722fcb35366b331bc", "已确认为 Canon，旧区间记录已保留。")
        : result.reason === 'locked-conflict' ? new SfFixedText("/source_bee6b53e626739afce5e564c", "确认被阻止：同一时段的事实已锁定，请先复核旧事实。")
          : result.reason === 'invalid-range' ? new SfFixedText("/source_54c2838e632465de77182794", "确认被阻止：章节或有效区间已失效，请先复核章界。")
            : result.reason === 'source-stale' || result.reason === 'source-missing' ? new SfFixedText("/source_318a5fb37eceb09aaf57cf20", "确认被阻止：来源已修改或缺失，请重新提取并复核。")
              : result.clashes.length ? new SfFixedText("/source_b1585cb717e51a48c6576f51", "确认被阻止：已有互斥世界宪法，请在世界宪法面板复核。")
                : new SfFixedText("/source_7528b6390ded26bfbd2637ba", "候选已变化或已被处理，请刷新并复核。"))
    } catch (error) {
      setConfirmationMsg(((sfFixedP0) => new SfFixedText("/source_2e339c60e94931179c65a75a", `确认未完成：${sfFixedP0}`, {p0: sfFixedP0}))(captureSfFixedParameter((error instanceof Error ? sfFixedErrorParameter(error, `${error.message}`) : String(error)))))
    }
  }

  const counts = useMemo(() => {
    const c: Record<string, number> = {}
    for (const f of facts) c[f.status] = (c[f.status] ?? 0) + 1
    c.exceptions = EXCEPTION_STATUSES.reduce((sum, status) => sum + (c[status] ?? 0), 0)
    return c
  }, [facts])

  const rows = useMemo(() => tab === 'exceptions'
    ? facts.filter(f => EXCEPTION_STATUSES.includes(f.status))
    : facts.filter(f => f.status === tab), [facts, tab])
  const targetFact = useMemo(
    () => facts.find(fact => fact.id === initialFactId) ?? null,
    [facts, initialFactId],
  )

  useEffect(() => {
    if (!targetFact) return
    setLibraryMode('facts')
    setTab(EXCEPTION_STATUSES.includes(targetFact.status) ? 'exceptions' : targetFact.status)
  }, [targetFact])
  useInitialRecordTarget(
    initialFactId,
    libraryMode === 'facts' && rows.some(fact => fact.id === initialFactId),
  )

  const handleExport = async () => {
    if (project.id == null) return
    const markdown = await exportFactMemoryMarkdown(project.id)
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `storyforge-fact-memory-${project.id}.md`
    a.click()
    URL.revokeObjectURL(url)
    setIoMsg(new SfFixedText("/source_99d880e2c3cd39f32d188e9f", "已导出事实/派生记忆 Markdown。"))
  }

  const handleImportDiff = async () => {
    if (project.id == null || !diffText.trim()) return
    try {
      const raw = JSON.parse(diffText)
      const result = await importCandidateDiff(project.id, raw)
      setIoMsg(((sfFixedP0, sfFixedP1, sfFixedP2) => new SfFixedText("/source_eb92c63eb3500fc5c203def9", `候选 diff 已导入：写入 ${sfFixedP0} 条，跳过重复 ${sfFixedP1} 条，跳过无效 ${sfFixedP2} 条。`, {p0: sfFixedP0, p1: sfFixedP1, p2: sfFixedP2}))(captureSfFixedParameter(result.written), captureSfFixedParameter(result.skippedDuplicate), captureSfFixedParameter(result.skippedInvalid)))
      if (result.written > 0) setDiffText('')
    } catch (err) {
      setIoMsg(((sfFixedP0) => new SfFixedText("/source_1525c80ef682dffa445ca8e3", `候选 diff 导入失败：${sfFixedP0}`, {p0: sfFixedP0}))(captureSfFixedParameter((err instanceof Error ? sfFixedErrorParameter(err, `${err.message}`) : String(err)))))
    }
  }

  const narrativePreview = import.meta.env.DEV && new URLSearchParams(window.location.search).has('narrative-preview')
  if (narrativePreview && libraryMode === 'narrative') {
    return <NarrativeAnnotationPanel project={project} onBack={() => setLibraryMode('facts')} />
  }
  if (libraryMode === 'knowledge') {
    return <KnowledgeLedgerPanel project={project} onShowFacts={() => setLibraryMode('facts')} />
  }
  if (libraryMode === 'constitution') {
    return <WorldConstitutionPanel project={project} onShowFacts={() => setLibraryMode('facts')} />
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between gap-3 mb-1">
        <div className="flex items-center gap-2">
          <Database className="w-5 h-5 text-sky-400" />
          <h1 className="text-lg font-bold text-text-primary"><SfProjectMessage id="/source_51567e598d1a4dfa60e5b854" /></h1>
        </div>
        <div className="flex items-center gap-2">
          {narrativePreview && <button onClick={() => setLibraryMode('narrative')} className="px-3 py-1.5 text-xs rounded-md bg-sky-500/10 text-sky-300"><SfProjectMessage id="/source_7b86e7d115692fac71d0d623" /></button>}
          <button onClick={() => setLibraryMode('constitution')}
            className="px-3 py-1.5 text-xs rounded-md bg-amber-500/10 text-amber-300 hover:bg-amber-500/20">
            <SfProjectMessage id="/source_2f6f0a606fd14aabe3b2e06e" /></button>
          <button onClick={() => setLibraryMode('knowledge')}
            className="px-3 py-1.5 text-xs rounded-md bg-violet-500/10 text-violet-300 hover:bg-violet-500/20">
            <SfProjectMessage id="/source_442f4a8441d501cb415a8a83" /></button>
        </div>
      </div>
      <p className="text-xs text-text-muted mb-4">
        <SfProjectMessage id="/source_6745bbfc5f21887a67d10881" /></p>

      <div className="mb-4 p-3 rounded-lg border border-border bg-bg-elevated/60">
        <div className="flex flex-wrap gap-2 items-center mb-2">
          <button onClick={() => void handleExport()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-bg-base text-xs text-text-secondary hover:text-text-primary"><SfProjectMessage id="/source_5b1c5e0e3a558a74d015647a" params={{p0: (<Download className="w-3.5 h-3.5" />)}} /></button>
          <button onClick={() => void handleImportDiff()} disabled={!diffText.trim()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-sky-500/10 text-xs text-sky-300 hover:bg-sky-500/20 disabled:opacity-40"><SfProjectMessage id="/source_e1b38310a8b923c820b883f5" params={{p0: (<Upload className="w-3.5 h-3.5" />)}} /></button>
          {ioMsg && <span className="text-[11px] text-text-muted">{ioMsg}</span>}
        </div>
        <textarea value={diffText} onChange={e => setDiffText(e.target.value)}
          placeholder={sfProjectCopy2.text("/source_2ef9621e4d8a5e419243d45d")}
          className="w-full min-h-[76px] px-3 py-2 text-xs rounded bg-bg-base border border-border text-text-primary placeholder:text-text-muted focus:outline-none focus:border-sky-500" />
      </div>

      <div className="flex gap-2 mb-4 flex-wrap">
        {STATUS_TABS.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`px-3 py-1.5 text-xs rounded-md transition-colors ${tab === t.key ? 'bg-sky-500/20 text-sky-300' : 'bg-bg-elevated text-text-muted hover:text-text-secondary'}`}>
            {t.label}{counts[t.key] ? `（${counts[t.key]}）` : ''}
          </button>
        ))}
      </div>

      {loading && <p className="text-sm text-text-muted"><SfProjectMessage2 id="/source_0220f09db77a1f08d04700c7" /></p>}
      {confirmationMsg && <p role="status" className="text-xs text-amber-300 mb-3">{confirmationMsg}</p>}
      {!loading && rows.length === 0 && (
        <p className="text-sm text-text-muted py-8 text-center"><SfProjectMessage id="/source_a427274c115a088e65321227" params={{p0: (STATUS_TABS.find(t => t.key === tab)?.label)}} /></p>
      )}

      <div className="space-y-2">
        {rows.map(f => {
          const spec = getFactPredicate(f.predicate)
          return (
            <div
              key={f.id}
              {...initialRecordTargetAttributes(f.id === initialFactId, f.id)}
              className={`flex items-start gap-3 p-3 bg-bg-elevated rounded-lg border border-border ${
                f.id === initialFactId ? INITIAL_RECORD_TARGET_CLASS : ''
              }`}
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm text-text-primary">
                  <span className="font-medium">{f.subjectName}</span>
                  <span className="text-text-muted"> · {spec?.label ?? f.predicate}：</span>
                  <span>{f.value}</span>
                  <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-bg-base text-text-muted">{STATUS_LABEL[f.status]}</span>
                  {f.locked && <span className="ml-2 text-[10px] text-amber-400"><SfProjectMessage id="/source_3a0f99004dd6238b3a6cdaaa" /></span>}
                </p>
                {STATUS_HINT[f.status] && <p className="text-xs text-amber-300/90 mt-1">{STATUS_HINT[f.status]}</p>}
                {f.sourceQuote && <p className="text-xs text-text-muted mt-1 truncate"><SfProjectMessage id="/source_86e0d03ef4afce4a5a0900d2" params={{p0: (f.sourceQuote)}} /></p>}
              </div>
              {(['candidate', ...EXCEPTION_STATUSES] as FactStatus[]).includes(f.status) && f.id != null && (
                <div className="flex items-center gap-1 shrink-0">
                  <button onClick={() => void handleConfirm(f.id!)} title={sfProjectCopy.text("/source_b9c5429473daa5f8572ff562")}
                    className="p-1.5 text-emerald-400 hover:bg-emerald-500/15 rounded">
                    <Check className="w-4 h-4" />
                  </button>
                  <button onClick={() => void rejectFact(project.id!, f.id!)} title={sfProjectCopy.text("/source_84ffb3e8bb88cd3c25da3b0f")}
                    className="p-1.5 text-rose-400 hover:bg-rose-500/15 rounded">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
