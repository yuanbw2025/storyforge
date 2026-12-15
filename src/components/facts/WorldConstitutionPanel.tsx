import { factPredicateLabel } from '../../i18n/fact-predicate-copy'
import {getProjectCopy as getSfMappedCopy} from "../../i18n/project-copy-browser"
import {ProjectCopyText as SfFeedbackText, captureProjectCopyParameter as captureSfFeedbackParameter} from "../../i18n/project-copy-value"
import {projectUiMessageParameter as nativeSfFeedbackParameter} from "../../i18n/project-message-state"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useMemo, useState } from 'react'
import { Check, Landmark, Loader2, ScanSearch, X } from 'lucide-react'
import type { FactStatus, Project, WorkspaceScope } from '../../lib/types'
import { useAIConfigStore } from '../../stores/ai-config'
import { useFactLedgerStore } from '../../stores/fact-ledger'
import { isConstitutionPredicate } from '../../lib/registry/fact-predicate-registry'
import {
  abandonConstitutionExtractionRunV1,
  adoptConstitutionExtractionCandidateV1,
  generateConstitutionExtractionCandidateV1,
  readPendingConstitutionExtractionCandidateV1,
  readRecoverableConstitutionExtractionRunV1,
  rejectConstitutionExtractionCandidateV1,
  type ConstitutionExtractionCandidateV1,
} from '../../lib/agent/run/constitution-extraction-durable'
import { resolveScopeLike } from '../../lib/workspace/scope'

type ConstitutionTab = 'candidate' | 'confirmed' | 'exceptions' | 'rejected'
const EXCEPTIONS: FactStatus[] = ['stale', 'source-missing', 'invalid-range']

const TAB_LABEL: Record<ConstitutionTab, string> = {
  get candidate() { return getSfMappedCopy().text("/source_0bf3a4f69b03769a8f0fd885") },
  get confirmed() { return getSfMappedCopy().text("/source_d91004e5dddcc3c956e39b25") },
  get exceptions() { return getSfMappedCopy().text("/source_7fba1b7d5215a1d143f791d4") },
  get rejected() { return getSfMappedCopy().text("/source_2b5c73a052bfabc555af5dce") },
}

const ADOPTION_RECOVERY_MESSAGE = new SfProjectCopyText("/source_acc15762cb0b82d43db5e02a", "上次扫描批次已确认但尚未完成事实候选写入；请继续原运行完成写入与终验，不会重复调用模型。")

export default function WorldConstitutionPanel({ project, onShowFacts }: {
  project: Project
  onShowFacts: () => void
}) {
  const sfProjectCopy = useSfProjectCopy()

  const {
    facts, loading, load, confirmFact, replaceConstitutionFact, rejectFact,
  } = useFactLedgerStore()
  const aiConfig = useAIConfigStore(state => state.config)
  const [tab, setTab] = useState<ConstitutionTab>('candidate')
  const [message, setMessage] = useSfProjectMessageState('')
  const [replacementCandidateId, setReplacementCandidateId] = useState<number | null>(null)
  const [scope, setScope] = useState<WorkspaceScope | null>(null)
  const [scanCandidate, setScanCandidate] = useState<ConstitutionExtractionCandidateV1 | null>(null)
  const [scanRunId, setScanRunId] = useState<number | null>(null)
  const [unsafeRunId, setUnsafeRunId] = useState<number | null>(null)
  const [resumeAdoption, setResumeAdoption] = useState(false)
  const [scanBusy, setScanBusy] = useState(false)

  useEffect(() => {
    if (project.id == null) return
    let cancelled = false
    setScope(null)
    setScanCandidate(null)
    setScanRunId(null)
    setUnsafeRunId(null)
    setResumeAdoption(false)
    setMessage('')
    void (async () => {
      const resolved = await resolveScopeLike(project.id!)
      if (cancelled) return
      setScope(resolved)
      await load(project.id!)
      const pending = await readPendingConstitutionExtractionCandidateV1({ scope: resolved })
      if (cancelled) return
      if (pending) {
        setScanCandidate(pending.candidate)
        setScanRunId(pending.snapshot.run.id)
        setMessage(((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_da47ef4b89163e175ffef63d", `已恢复待确认扫描批次：${sfFeedbackP0} 条候选，尚未写入事实库。`, {p0: sfFeedbackP0}))(captureSfFeedbackParameter(pending.candidate.assertions.length)))
        return
      }
      const recoverable = await readRecoverableConstitutionExtractionRunV1({ scope: resolved })
      if (cancelled || !recoverable) return
      if (recoverable.safeToResume && recoverable.candidate && recoverable.adoptionPending) {
        setScanCandidate(recoverable.candidate)
        setScanRunId(recoverable.snapshot.run.id)
        setResumeAdoption(true)
        setMessage(ADOPTION_RECOVERY_MESSAGE)
      } else if (!recoverable.safeToResume) {
        setUnsafeRunId(recoverable.snapshot.run.id)
        setMessage(new SfProjectCopyText("/source_a1ea611d68f50689797f3f28", '上次设定扫描停在模型结果不可判定窗口，系统不会自动重试。请放弃后重新扫描。'))
      }
    })().catch(reason => {
      if (!cancelled) setMessage(preserveSfProjectMessage(reason, reason instanceof Error ? reason.message : String(reason)))
    })
    return () => { cancelled = true }
  }, [load, project.id, project.activeWorldId, project.activeWorkId, setMessage])

  const constitutionFacts = useMemo(
    () => facts.filter(fact => isConstitutionPredicate(fact.predicate)),
    [facts],
  )
  const rows = constitutionFacts.filter(fact =>
    tab === 'exceptions' ? EXCEPTIONS.includes(fact.status) : fact.status === tab)
  const counts = useMemo(() => ({
    candidate: constitutionFacts.filter(fact => fact.status === 'candidate').length,
    confirmed: constitutionFacts.filter(fact => fact.status === 'confirmed').length,
    exceptions: constitutionFacts.filter(fact => EXCEPTIONS.includes(fact.status)).length,
    rejected: constitutionFacts.filter(fact => fact.status === 'rejected').length,
  }), [constitutionFacts])

  const extractFromSettings = async () => {
    if (project.id == null || !scope || scanBusy || scanCandidate || unsafeRunId != null) return
    setScanBusy(true)
    setMessage('')
    try {
      const generated = await generateConstitutionExtractionCandidateV1({
        scope,
        aiConfig,
      })
      setScanCandidate(generated.candidate)
      setScanRunId(generated.snapshot.run.id)
      setResumeAdoption(false)
      setMessage(((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>, sfFeedbackP1: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_dc2f36bb7219d552eed4ec1a", `扫描 ${sfFeedbackP0} 个登记来源，得到 ${sfFeedbackP1} 条待批次确认候选；事实库仍为零写入。`, {p0: sfFeedbackP0, p1: sfFeedbackP1}))(captureSfFeedbackParameter(generated.candidate.sources.length), captureSfFeedbackParameter(generated.candidate.assertions.length)))
    } catch (reason) {
      setMessage(((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_110b50a0c33d74d1ad478c1c", `设定扫描失败：${sfFeedbackP0}`, {p0: sfFeedbackP0}))(captureSfFeedbackParameter((reason instanceof Error ? nativeSfFeedbackParameter(reason, `${(reason.message)}`) : String(reason)))))
      const pending = await readPendingConstitutionExtractionCandidateV1({ scope }).catch(() => null)
      if (pending) {
        setScanCandidate(pending.candidate)
        setScanRunId(pending.snapshot.run.id)
        setMessage(((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_da47ef4b89163e175ffef63d", `已恢复待确认扫描批次：${sfFeedbackP0} 条候选，尚未写入事实库。`, {p0: sfFeedbackP0}))(captureSfFeedbackParameter(pending.candidate.assertions.length)))
      } else {
        const recoverable = await readRecoverableConstitutionExtractionRunV1({ scope }).catch(() => null)
        if (recoverable?.safeToResume && recoverable.candidate && recoverable.adoptionPending) {
          setScanCandidate(recoverable.candidate)
          setScanRunId(recoverable.snapshot.run.id)
          setResumeAdoption(true)
          setMessage(ADOPTION_RECOVERY_MESSAGE)
        } else if (recoverable && !recoverable.safeToResume) {
          setUnsafeRunId(recoverable.snapshot.run.id)
        }
      }
    } finally {
      setScanBusy(false)
    }
  }

  const handleAdoptScan = async () => {
    if (!scope || scanRunId == null || !scanCandidate || scanBusy) return
    setScanBusy(true)
    setMessage('')
    try {
      const result = await adoptConstitutionExtractionCandidateV1({ scope, runId: scanRunId })
      await load(project.id!)
      setTab('candidate')
      setScanCandidate(null)
      setScanRunId(null)
      setResumeAdoption(false)
      setMessage(((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_d7c5af6d8468316fa124a837", `已原子写入 ${sfFeedbackP0} 条事实候选；它们仍需下方逐条确认后才会成为世界宪法。`, {p0: sfFeedbackP0}))(captureSfFeedbackParameter(result.written)))
    } catch (reason) {
      setMessage(preserveSfProjectMessage(reason, reason instanceof Error ? reason.message : String(reason)))
      const recoverable = await readRecoverableConstitutionExtractionRunV1({ scope }).catch(() => null)
      if (recoverable?.safeToResume && recoverable.candidate && recoverable.adoptionPending) {
        setScanCandidate(recoverable.candidate)
        setScanRunId(recoverable.snapshot.run.id)
        setResumeAdoption(true)
        setMessage(ADOPTION_RECOVERY_MESSAGE)
      }
    } finally {
      setScanBusy(false)
    }
  }

  const handleRejectScan = async () => {
    if (!scope || scanRunId == null || scanBusy || resumeAdoption) return
    setScanBusy(true)
    try {
      await rejectConstitutionExtractionCandidateV1({ scope, runId: scanRunId })
      setScanCandidate(null)
      setScanRunId(null)
      setMessage(new SfProjectCopyText("/source_c5f2a4a352810ed98c4054dd", '已否决本批扫描候选，事实库没有写入。'))
    } catch (reason) {
      setMessage(preserveSfProjectMessage(reason, reason instanceof Error ? reason.message : String(reason)))
    } finally {
      setScanBusy(false)
    }
  }

  const handleAbandonScan = async () => {
    if (!scope || unsafeRunId == null || scanBusy) return
    setScanBusy(true)
    try {
      await abandonConstitutionExtractionRunV1({ scope, runId: unsafeRunId })
      setUnsafeRunId(null)
      setMessage(new SfProjectCopyText("/source_748933ff1ff44a8629350c8a", '已放弃结果不可判定的旧运行，可以重新扫描。'))
    } catch (reason) {
      setMessage(preserveSfProjectMessage(reason, reason instanceof Error ? reason.message : String(reason)))
    } finally {
      setScanBusy(false)
    }
  }

  const handleConfirm = async (factId: number) => {
    const result = await confirmFact(project.id!, factId)
    if (result.confirmed) {
      setReplacementCandidateId(null)
      setMessage(new SfProjectCopyText("/source_497e6806d5a55f2276760cdf", '已确认为世界宪法，并会回注后续生成与一致性审校。'))
      return
    }
    if (result.clashes.length) {
      setReplacementCandidateId(factId)
      const values = result.clashes.map(item => `“${item.confirmed.value}”`).join('、')
      setMessage(((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_5384ae220d47da1f144e6ae5", `确认被阻止：同一主体和主题已有互斥 Canon ${sfFeedbackP0}。请否决候选、修改来源，或先人工处理旧断言。`, {p0: sfFeedbackP0}))(captureSfFeedbackParameter(values)))
      return
    }
    if (result.reason === 'source-stale' || result.reason === 'source-missing') {
      setMessage(result.reason === 'source-stale'
        ? new SfFeedbackText("/source_1b11e0ef6a4066c933897c42", '确认被阻止：来源字段在提取后已经修改。请重新扫描设定，旧候选不会继续注入。')
        : new SfFeedbackText("/source_fd7e0de83cf37cb3cbe732a1", '确认被阻止：来源记录或登记字段已缺失。请检查设定并重新扫描。'))
      return
    }
    setMessage(new SfProjectCopyText("/source_5de9569a6ce9be324a713b22", '该断言当前不可确认，请刷新后重试。'))
  }

  const handleExplicitReplacement = async () => {
    if (replacementCandidateId == null) return
    const result = await replaceConstitutionFact(project.id!, replacementCandidateId)
    if (result.confirmed) {
      setMessage(((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_08a0ee134d91fed9bf334228", `已明确取代 ${sfFeedbackP0} 条旧世界宪法；旧断言保留为“已取代”审计记录。`, {p0: sfFeedbackP0}))(captureSfFeedbackParameter(result.replaced)))
      setReplacementCandidateId(null)
    } else if (result.reason === 'locked-conflict') {
      setMessage(new SfProjectCopyText("/source_6f415cd7943a985fde15d9e2", '旧世界宪法已锁定，不能取代。请先在事实库解除锁定或保留旧断言。'))
    } else {
      setMessage(new SfProjectCopyText("/source_09abe8b118e1c55dc740b7ff", '取代失败：候选或来源状态已变化，请重新扫描并复核。'))
      setReplacementCandidateId(null)
    }
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between gap-3 mb-1">
        <div className="flex items-center gap-2">
          <Landmark className="w-5 h-5 text-amber-400" />
          <h1 className="text-lg font-bold text-text-primary"><SfProjectMessage id="/source_a90253389da03963c15f0ab0" /></h1>
        </div>
        <button onClick={onShowFacts}
          className="px-3 py-1.5 text-xs rounded-md bg-bg-elevated text-text-secondary hover:text-text-primary">
          <SfProjectMessage id="/source_f03fcbfab8e109fea647a647" /></button>
      </div>
      <p className="text-xs text-text-muted mb-4">
        <SfProjectMessage id="/source_3278ee5ad49f4842aa168359" /></p>

      <div className="mb-4 p-3 rounded-lg border border-border bg-bg-elevated/60">
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={() => void extractFromSettings()} disabled={scanBusy || !!scanCandidate || unsafeRunId != null || !scope}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-amber-500/15 text-xs text-amber-300 hover:bg-amber-500/25 disabled:opacity-50">
            {scanBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ScanSearch className="w-3.5 h-3.5" />}
            {scanBusy ? <SfProjectMessage2 id="/source_afe6b57d2002bb42bbd6a4cc" /> : <SfProjectMessage2 id="/source_c5256f885ac8da9d60a36d1a" />}
          </button>
          {unsafeRunId != null && (
            <button onClick={() => void handleAbandonScan()} disabled={scanBusy}
              className="px-3 py-1.5 rounded-md border border-rose-500/40 bg-rose-500/10 text-xs text-rose-300 hover:bg-rose-500/20 disabled:opacity-50">
              <SfProjectMessage id="/source_72b1b818be27da3a386b72ba" /></button>
          )}
          {message && <span className="text-[11px] text-text-muted">{message}</span>}
        </div>
        {scanCandidate && (
          <div className="mt-3 p-3 rounded-md border border-amber-500/30 bg-amber-500/5">
            <p className="text-xs font-medium text-amber-300"><SfProjectMessage id="/source_94733e99f558354d00309941" params={{p0: (scanCandidate.assertions.length)}} /></p>
            <p className="text-[11px] text-text-muted mt-1">
              <SfProjectMessage id="/source_9d40919547002ae0c7102649" /></p>
            <div className="mt-2 space-y-1.5 max-h-48 overflow-y-auto">
              {scanCandidate.assertions.length === 0 && (
                <p className="text-xs text-text-muted"><SfProjectMessage id="/source_05d4f04e34b75e39d9680968" /></p>
              )}
              {scanCandidate.assertions.map((item, index) => (
                <div key={`${item.sourceKey}:${index}`} className="text-xs text-text-secondary">
                  <span className="text-text-primary">{item.value}</span>
                  <span className="text-text-muted"> · {factPredicateLabel(item.predicate)} · “{item.quote}”</span>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-2 mt-3">
              <button onClick={() => void handleAdoptScan()} disabled={scanBusy}
                className="px-3 py-1.5 rounded-md bg-emerald-500/15 text-xs text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-50">
                {resumeAdoption ? <SfProjectMessage2 id="/source_da2d95695d32a2e5623bf5cd" /> : (scanCandidate.assertions.length ? <SfProjectMessage2 id="/source_f378dccb28d2a54944531ff5" /> : <SfProjectMessage2 id="/source_c0637e2197b0f255ce7f88b2" />)}
              </button>
              {!resumeAdoption && (
                <button onClick={() => void handleRejectScan()} disabled={scanBusy}
                  className="px-3 py-1.5 rounded-md bg-rose-500/10 text-xs text-rose-300 hover:bg-rose-500/20 disabled:opacity-50">
                  <SfProjectMessage id="/source_38ec7c645c4d5a4ab76e2ed4" /></button>
              )}
            </div>
          </div>
        )}
        {replacementCandidateId != null && (
          <button onClick={() => void handleExplicitReplacement()}
            className="mt-2 px-3 py-1.5 rounded-md border border-rose-500/40 bg-rose-500/10 text-xs text-rose-300 hover:bg-rose-500/20">
            <SfProjectMessage id="/source_f1ee84fc2ce8bf7e682923f6" /></button>
        )}
      </div>

      <div className="flex gap-2 mb-4 flex-wrap">
        {(Object.keys(TAB_LABEL) as ConstitutionTab[]).map(key => (
          <button key={key} onClick={() => setTab(key)}
            className={`px-3 py-1.5 text-xs rounded-md ${tab === key ? 'bg-amber-500/20 text-amber-300' : 'bg-bg-elevated text-text-muted hover:text-text-secondary'}`}>
            {TAB_LABEL[key]}{counts[key] ? `（${counts[key]}）` : ''}
          </button>
        ))}
      </div>

      {loading && <p className="text-sm text-text-muted"><SfProjectMessage3 id="/source_0220f09db77a1f08d04700c7" /></p>}
      {!loading && rows.length === 0 && (
        <p className="text-sm text-text-muted py-8 text-center"><SfProjectMessage id="/source_9732786afd1afa16829c0428" params={{p0: (TAB_LABEL[tab])}} /></p>
      )}
      <div className="space-y-2">
        {rows.map(fact => (
          <div key={fact.id} className="flex items-start gap-3 p-3 bg-bg-elevated rounded-lg border border-border">
            <div className="flex-1 min-w-0">
              <p className="text-sm text-text-primary">
                <span className="font-medium">{fact.subjectName}</span>
                <span className="text-text-muted"> · {factPredicateLabel(fact.predicate)}：</span>
                <span>{fact.value}</span>
              </p>
              <p className="text-[11px] text-text-muted mt-1"><SfProjectMessage id="/source_d075e7f48dd86f2787cde1fa" params={{p0: (fact.sourceRecordTable ?? getSfHelperCopy().text("/source_f1632d9b47563ba85c183880")), p1: (fact.sourceField ?? getSfHelperCopy().text("/source_0b9b8cf05cc0aa912843b45b")), p2: (fact.sourceQuote ? getSfHelperCopy().text("/source_e34c7220fe375161243f71fe",{p0:(`${(fact.sourceQuote)}`)}) : '')}} /></p>
            </div>
            {(['candidate', ...EXCEPTIONS] as FactStatus[]).includes(fact.status) && fact.id != null && (
              <div className="flex items-center gap-1 shrink-0">
                <button onClick={() => void handleConfirm(fact.id!)} title={sfProjectCopy.text("/source_e04fd646d0d112d6d9524546")}
                  className="p-1.5 text-emerald-400 hover:bg-emerald-500/15 rounded">
                  <Check className="w-4 h-4" />
                </button>
                <button onClick={() => void rejectFact(project.id!, fact.id!)} title={sfProjectCopy.text("/source_84ffb3e8bb88cd3c25da3b0f")}
                  className="p-1.5 text-rose-400 hover:bg-rose-500/15 rounded">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
