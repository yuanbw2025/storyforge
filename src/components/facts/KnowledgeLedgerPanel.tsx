import { getProjectCopy as getSfNativeCaptionCopy } from "../../i18n/project-copy-browser"
import {ProjectCopyText as SfFeedbackText, captureProjectCopyParameter as captureSfFeedbackParameter} from "../../i18n/project-copy-value"
import { useProjectMessageState as useSfProjectMessageState } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useMemo, useState } from 'react'
import { Brain, Check, Plus, X } from 'lucide-react'
import type { KnowledgeAction, KnowledgeEventStatus, Project } from '../../lib/types'
import { useKnowledgeLedgerStore } from '../../stores/knowledge-ledger'

const ACTION_LABEL: Record<KnowledgeAction, string> = {
  get learn() { return getSfNativeCaptionCopy().text("/source_93bd9a03a11a43b35ab4ca65") },
  get mislearn() { return getSfNativeCaptionCopy().text("/source_0361b164e5ea4477d5cd761e") },
  get forget() { return getSfNativeCaptionCopy().text("/source_e67024e284ae717872e4337c") },
  get correct() { return getSfNativeCaptionCopy().text("/source_a0789a5e63dff434cc0ce493") },
}

const STATUS_LABEL: Record<KnowledgeEventStatus, string> = {
  get candidate() { return getSfNativeCaptionCopy().text("/source_c4e96b245697f14155716ed5") },
  get confirmed() { return getSfNativeCaptionCopy().text("/source_d91004e5dddcc3c956e39b25") },
  get rejected() { return getSfNativeCaptionCopy().text("/source_2b5c73a052bfabc555af5dce") },
  get 'source-missing'() { return getSfNativeCaptionCopy().text("/source_06d999263f08999f161661aa") },
  get 'invalid-range'() { return getSfNativeCaptionCopy().text("/source_b8007c89d9ec105762279abb") },
}

const REVIEWABLE: KnowledgeEventStatus[] = ['candidate', 'source-missing', 'invalid-range']

export default function KnowledgeLedgerPanel({ project, onShowFacts }: {
  project: Project
  onShowFacts: () => void
}) {
  const sfProjectCopy = useSfProjectCopy()

  const { events, characters, chapters, loading, load, adopt, confirmEvent, rejectEvent } = useKnowledgeLedgerStore()
  const [status, setStatus] = useState<KnowledgeEventStatus>('candidate')
  const [characterId, setCharacterId] = useState('')
  const [knowledgeKey, setKnowledgeKey] = useState('')
  const [statement, setStatement] = useState('')
  const [action, setAction] = useState<KnowledgeAction>('learn')
  const [belief, setBelief] = useState('')
  const [sourceChapterId, setSourceChapterId] = useState('')
  const [message, setMessage] = useSfProjectMessageState('')

  useEffect(() => {
    if (project.id != null) void load(project.id)
  }, [load, project.id])

  const counts = useMemo(() => {
    const result = new Map<KnowledgeEventStatus, number>()
    for (const event of events) result.set(event.status, (result.get(event.status) ?? 0) + 1)
    return result
  }, [events])
  const rows = events.filter(event => event.status === status)

  const addCandidate = async () => {
    if (project.id == null) return
    const character = characters.find(item => item.id === Number(characterId))
    if (!character || !knowledgeKey.trim() || !statement.trim()) {
      setMessage(new SfProjectCopyText("/source_72e0f77e64d02690d58f0a24", '请选择角色，并填写稳定知识 key 与命题文本。'))
      return
    }
    if (action === 'mislearn' && !belief.trim()) {
      setMessage(new SfProjectCopyText("/source_1f1bf2e43e4cfbf3f0caf4ed", '误认事件必须填写角色实际相信的错误内容。'))
      return
    }
    const result = await adopt(project.id, [{
      characterId: character.id!,
      characterName: character.name,
      worldGroupId: character.homeWorldGroupId ?? null,
      knowledgeKey: knowledgeKey.trim(),
      statement: statement.trim(),
      action,
      belief: action === 'mislearn' ? belief.trim() : null,
      sourceType: sourceChapterId ? 'chapter' : 'manual',
      sourceChapterId: sourceChapterId ? Number(sourceChapterId) : null,
      sourceQuote: '',
    }])
    setMessage(result.written ? new SfFeedbackText("/source_866b72ccad32128a58e29194", '已加入待确认候选。') : ((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_8bfe86463ef4e30997bf0325", `未写入（跳过 ${sfFeedbackP0} 条），请检查重复项或字段。`, {p0: sfFeedbackP0}))(captureSfFeedbackParameter(result.skipped)))
    if (result.written) {
      setKnowledgeKey('')
      setStatement('')
      setBelief('')
      setStatus('candidate')
    }
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between gap-3 mb-1">
        <div className="flex items-center gap-2">
          <Brain className="w-5 h-5 text-violet-400" />
          <h1 className="text-lg font-bold text-text-primary"><SfProjectMessage id="/source_97e69eca9137e9f6d314bb8d" /></h1>
        </div>
        <button onClick={onShowFacts} className="px-3 py-1.5 text-xs rounded-md bg-bg-elevated text-text-secondary hover:text-text-primary">
          <SfProjectMessage id="/source_f03fcbfab8e109fea647a647" /></button>
      </div>
      <p className="text-xs text-text-muted mb-4">
        <SfProjectMessage id="/source_4aff88d33e32ef320f46b9ec" /></p>

      <div className="mb-4 p-3 rounded-lg border border-border bg-bg-elevated/60 space-y-2">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <select value={characterId} onChange={event => setCharacterId(event.target.value)}
            className="px-2 py-1.5 text-xs rounded bg-bg-base border border-border text-text-primary">
            <option value=""><SfProjectMessage id="/source_48712c79752e942d9725ae3d" /></option>
            {characters.map(character => <option key={character.id} value={character.id}>{character.name}</option>)}
          </select>
          <select value={action} onChange={event => setAction(event.target.value as KnowledgeAction)}
            className="px-2 py-1.5 text-xs rounded bg-bg-base border border-border text-text-primary">
            {(Object.keys(ACTION_LABEL) as KnowledgeAction[]).map(key =>
              <option key={key} value={key}>{ACTION_LABEL[key]}</option>)}
          </select>
          <select value={sourceChapterId} onChange={event => setSourceChapterId(event.target.value)}
            className="px-2 py-1.5 text-xs rounded bg-bg-base border border-border text-text-primary">
            <option value=""><SfProjectMessage id="/source_e931689e0ecee1bcbfea6236" /></option>
            {chapters.map(chapter => <option key={chapter.id} value={chapter.id}>{chapter.title}</option>)}
          </select>
        </div>
        <input value={knowledgeKey} onChange={event => setKnowledgeKey(event.target.value)}
          placeholder={sfProjectCopy.text("/source_3f495cc69b3eb5d3c6089022")}
          className="w-full px-2 py-1.5 text-xs rounded bg-bg-base border border-border text-text-primary placeholder:text-text-muted" />
        <textarea value={statement} onChange={event => setStatement(event.target.value)}
          placeholder={sfProjectCopy.text("/source_e5ef267a0eae2794a53e46c1")}
          className="w-full min-h-[56px] px-2 py-1.5 text-xs rounded bg-bg-base border border-border text-text-primary placeholder:text-text-muted" />
        {action === 'mislearn' && (
          <textarea value={belief} onChange={event => setBelief(event.target.value)}
            placeholder={sfProjectCopy.text("/source_067a61ee52e26bfa40696df4")}
            className="w-full min-h-[48px] px-2 py-1.5 text-xs rounded bg-bg-base border border-border text-text-primary placeholder:text-text-muted" />
        )}
        <div className="flex items-center gap-2">
          <button onClick={() => void addCandidate()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-violet-500/15 text-xs text-violet-300 hover:bg-violet-500/25"><SfProjectMessage id="/source_8001be208742992346e8ef3b" params={{p0: (<Plus className="w-3.5 h-3.5" />)}} /></button>
          {message && <span className="text-[11px] text-text-muted">{message}</span>}
        </div>
      </div>

      <div className="flex gap-2 mb-4 flex-wrap">
        {(Object.keys(STATUS_LABEL) as KnowledgeEventStatus[]).map(key => (
          <button key={key} onClick={() => setStatus(key)}
            className={`px-3 py-1.5 text-xs rounded-md ${status === key ? 'bg-violet-500/20 text-violet-300' : 'bg-bg-elevated text-text-muted hover:text-text-secondary'}`}>
            {STATUS_LABEL[key]}{counts.get(key) ? `（${counts.get(key)}）` : ''}
          </button>
        ))}
      </div>

      {loading && <p className="text-sm text-text-muted"><SfProjectMessage3 id="/source_0220f09db77a1f08d04700c7" /></p>}
      {!loading && !rows.length && <p className="text-sm text-text-muted py-8 text-center"><SfProjectMessage id="/source_2ca9b6fcb3a2451832a5256e" params={{p0: (STATUS_LABEL[status])}} /></p>}
      <div className="space-y-2">
        {rows.map(event => (
          <div key={event.id} className="flex items-start gap-3 p-3 bg-bg-elevated rounded-lg border border-border">
            <div className="flex-1 min-w-0">
              <p className="text-sm text-text-primary">
                <span className="font-medium">{event.characterName}</span>
                <span className="text-text-muted"> · {ACTION_LABEL[event.action]}：</span>
                <span>{event.statement}</span>
                <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-bg-base text-text-muted">{event.knowledgeKey}</span>
              </p>
              {event.belief && <p className="text-xs text-amber-300 mt-1"><SfProjectMessage id="/source_509749f324b6271c44b513ac" params={{p0: (event.belief)}} /></p>}
              <p className="text-[11px] text-text-muted mt-1"><SfProjectMessage3 id="/source_4adccd598c048015c0275a23" params={{p0: (event.sourceChapterId == null ? <SfProjectMessage2 id="/source_a7ac587ab52da3506faf9c73" /> : chapters.find(chapter => chapter.id === event.sourceChapterId)?.title ?? <SfProjectMessage2 id="/source_82477e02e0532c17874bdc2f" params={{p0: (`${(event.sourceChapterId)}`)}} />)}} /></p>
            </div>
            {REVIEWABLE.includes(event.status) && event.id != null && (
              <div className="flex items-center gap-1 shrink-0">
                <button onClick={() => void confirmEvent(project.id!, event.id!)} title={sfProjectCopy.text("/source_ccdc45d2fbfba7b94323f6dd")}
                  className="p-1.5 text-emerald-400 hover:bg-emerald-500/15 rounded"><Check className="w-4 h-4" /></button>
                <button onClick={() => void rejectEvent(project.id!, event.id!)} title={sfProjectCopy.text("/source_a2780332c7279485e5ec4d1c")}
                  className="p-1.5 text-rose-400 hover:bg-rose-500/15 rounded"><X className="w-4 h-4" /></button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
