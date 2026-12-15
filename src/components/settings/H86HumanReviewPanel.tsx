import { getProjectCopy as getSfDialogCopy } from '../../i18n/project-copy-browser'
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { ProjectCopyText as SfFeedbackText } from "../../i18n/project-copy-value"
import { renderProjectUiMessage as renderSfFeedback, useProjectMessageState, preserveProjectUiMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useMemo, useState } from 'react'
import { Download, Save, ShieldCheck, Trash2 } from 'lucide-react'
import {
  clearH86HumanReviewV1,
  createH86HumanReviewV1,
  exportH86HumanReviewV1,
  h86CheckpointHasCompletePairedOutputsV1,
  loadH86HumanReviewV1,
  persistH86HumanReviewV1,
  updateH86HumanReviewItemV1,
  type H86HumanCandidateReviewV1,
  type H86HumanReviewItemV1,
  type H86HumanReviewRecordV1,
} from '../../lib/evals/agent-harness/story-arc-human-review'
import type { H86CheckpointV1 } from '../../lib/evals/agent-harness/story-arc-main-path'
import { H86_STORY_ARC_DEVELOPMENT_FIXTURES_V1 } from '../../lib/evals/agent-harness/story-arc-main-path-fixtures'
import { useDialog } from '../shared/Dialog'

type ScoreField = 'constraintFaithfulness' | 'causalCoherence' | 'specificity' | 'authorUsability'



function downloadJson(raw: string, filename: string): void {
  const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

function initialReview(output: string, review: H86HumanCandidateReviewV1 | null): H86HumanCandidateReviewV1 {
  return review ?? {
    constraintFaithfulness: 3,
    causalCoherence: 3,
    specificity: 3,
    authorUsability: 3,
    editedOutput: output,
    notes: '',
  }
}

function reviewed(item: H86HumanReviewItemV1): boolean {
  return item.reviewA != null && item.reviewB != null && item.preference != null
}

function CandidateEditor(props: {
  label: 'A' | 'B'
  output: string
  value: H86HumanCandidateReviewV1
  onChange: (value: H86HumanCandidateReviewV1) => void
}) {
 const sfDisplayCopy=useSfDisplayCopy()
const SCORE_FIELDS: Array<{ key: ScoreField; label: string }> = [
  { key: 'constraintFaithfulness', label: sfDisplayCopy.text("/source_0dfe686d825babbaf12a5f01") },
  { key: 'causalCoherence', label: sfDisplayCopy.text("/source_28177f4bc352951e2f2183a6") },
  { key: 'specificity', label: sfDisplayCopy.text("/source_9a4c3939859362c82965b4ea") },
  { key: 'authorUsability', label: sfDisplayCopy.text("/source_6eec49595649a24043db36c9") },
]

  const sfProjectCopy2 = useSfProjectCopy2()

  return (
    <div className="rounded-md border border-border bg-bg-base p-2">
      <h6 className="text-xs font-medium text-text-primary"><SfProjectMessage id="/source_7dc081a3f9bd8883d591d6e1" params={{p0: (props.label)}} /></h6>
      <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded bg-bg-elevated p-2 text-[10px] text-text-secondary">
        {props.output}
      </pre>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {SCORE_FIELDS.map(field => (
          <label key={field.key} className="text-[10px] text-text-muted">
            {field.label}
            <select
              aria-label={sfProjectCopy2.text("/source_f2494ef9d23c451b6b13f2d6", {p0: (`${(props.label)}`), p1: (`${(field.label)}`)})}
              value={props.value[field.key]}
              onChange={event => props.onChange({ ...props.value, [field.key]: Number(event.target.value) })}
              className="mt-1 w-full rounded border border-border bg-bg-elevated px-2 py-1 text-xs text-text-primary"
            >
              {[1, 2, 3, 4, 5].map(score => <option key={score} value={score}>{score}</option>)}
            </select>
          </label>
        ))}
      </div>
      <label className="mt-2 block text-[10px] text-text-muted"><SfProjectMessage id="/source_a37d83ad078c19cc1f0a44c4" params={{p0: (<textarea
          aria-label={sfProjectCopy2.text("/source_881a353370ee2c4593ec7877", {p0: (`${(props.label)}`)})}
          value={props.value.editedOutput}
          onChange={event => props.onChange({ ...props.value, editedOutput: event.target.value })}
          className="mt-1 h-36 w-full resize-y rounded border border-border bg-bg-elevated p-2 font-mono text-[10px] text-text-secondary"
        />)}} /></label>
      <label className="mt-2 block text-[10px] text-text-muted"><SfProjectMessage id="/source_e81e476135b44c9a6055560f" params={{p0: (<textarea
          aria-label={sfProjectCopy2.text("/source_d1f0ccd0b6ce34f76f3b1256", {p0: (`${(props.label)}`)})}
          value={props.value.notes}
          maxLength={2_000}
          onChange={event => props.onChange({ ...props.value, notes: event.target.value })}
          className="mt-1 h-16 w-full resize-y rounded border border-border bg-bg-elevated p-2 text-[10px] text-text-secondary"
        />)}} /></label>
    </div>
  )
}

export default function H86HumanReviewPanel({ checkpoint }: { checkpoint: H86CheckpointV1 | null }) {
  const sfProjectCopy = useSfProjectCopy()

  const dialog = useDialog()
  const [record, setRecord] = useState<H86HumanReviewRecordV1 | null>(null)
  const [reviewer, setReviewer] = useState('')
  const [reviewA, setReviewA] = useState<H86HumanCandidateReviewV1>(() => initialReview('', null))
  const [reviewB, setReviewB] = useState<H86HumanCandidateReviewV1>(() => initialReview('', null))
  const [preference, setPreference] = useState<'A' | 'B' | 'tie'>('tie')
  const [error, setError] = useProjectMessageState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    if (checkpoint?.status !== 'completed') {
      setRecord(null)
      return () => { active = false }
    }
    void loadH86HumanReviewV1().then(value => {
      if (!active || !value) return
      if (value.checkpointHash !== checkpoint.checkpointHash) {
        setError(new SfFeedbackText('/source_329f2b450c2b8998671ca1bb', '本机盲评记录属于另一份 H86 checkpoint；请先导出或清除旧盲评。'))
        return
      }
      setRecord(value)
      setReviewer(value.reviewer)
    }).catch(cause => {
      if (active) setError(preserveProjectUiMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    })
    return () => { active = false }
  }, [checkpoint?.checkpointHash, checkpoint?.status, setError])

  const currentItem = useMemo(() => record?.items.find(item => !reviewed(item)) ?? null, [record])
  const fixture = currentItem
    ? H86_STORY_ARC_DEVELOPMENT_FIXTURES_V1.find(item => item.id === currentItem.fixtureId) ?? null
    : null
  const reviewedCount = record?.items.filter(reviewed).length ?? 0
  const canStartReview = checkpoint != null && h86CheckpointHasCompletePairedOutputsV1(checkpoint)

  useEffect(() => {
    if (!currentItem) return
    setReviewA(initialReview(currentItem.candidateA, currentItem.reviewA))
    setReviewB(initialReview(currentItem.candidateB, currentItem.reviewB))
    setPreference(currentItem.preference ?? 'tie')
  }, [currentItem])

  const start = async () => {
    if (!checkpoint || checkpoint.status !== 'completed') return
    setSaving(true)
    setError('')
    try {
      const next = await createH86HumanReviewV1({ checkpoint, reviewer })
      await persistH86HumanReviewV1(next)
      setRecord(next)
    } catch (cause) {
      setError(preserveProjectUiMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    } finally {
      setSaving(false)
    }
  }

  const saveCurrent = async () => {
    if (!record || !currentItem) return
    setSaving(true)
    setError('')
    try {
      const next = await updateH86HumanReviewItemV1({
        record,
        fixtureId: currentItem.fixtureId,
        reviewA,
        reviewB,
        preference,
      })
      await persistH86HumanReviewV1(next)
      setRecord(next)
    } catch (cause) {
      setError(preserveProjectUiMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    } finally {
      setSaving(false)
    }
  }

  const clearReview = async () => {
    const confirmed = await dialog.confirm({
      title: renderSfFeedback(new SfFeedbackText("/source_961e915582a6117b020a6a6f",'清除 H86 人工盲评？')),
      message: renderSfFeedback(new SfFeedbackText("/source_a654cfe00d18a65861f68889",'请先下载已完成的盲评证据。清除后不能恢复。')),
      confirmText: renderSfFeedback(new SfFeedbackText("/source_f3de6398b1c81c67417e9b78",'清除')),
      cancelText: getSfDialogCopy().text('/source_7bc9a1cfca9100cb8ca36374'),
      tone: 'danger',
    })
    if (!confirmed) return
    clearH86HumanReviewV1()
    setRecord(null)
    setReviewer('')
    setError('')
  }

  const exportReview = async () => {
    if (!record || record.status !== 'completed') return
    try {
      downloadJson(
        await exportH86HumanReviewV1(record),
        `storyforge-h86-human-review-${record.checkpointHash.slice(0, 12)}.json`,
      )
    } catch (cause) {
      setError(preserveProjectUiMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    }
  }

  if (checkpoint?.status !== 'completed') return null

  return (
    <div data-testid="h86-human-review" className="mt-3 rounded-md border border-border bg-bg-base p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h5 className="flex items-center gap-1.5 text-xs font-medium text-text-primary"><SfProjectMessage id="/source_808c394af6c05f27baeff08e" params={{p0: (<ShieldCheck className="h-3.5 w-3.5 text-accent" />)}} /></h5>
          <p className="mt-1 text-[10px] text-text-muted">
            <SfProjectMessage id="/source_67fafcd5c23e270f632681fd" /></p>
        </div>
        {record && (
          <span data-testid="h86-human-progress" className="text-[10px] text-text-muted">
            {record.status === 'completed' ? <SfProjectMessage2 id="/source_33d8af75535e9295398dd96d" /> : `${reviewedCount}/6`}
          </span>
        )}
      </div>

      {!record && !canStartReview && (
        <p data-testid="h86-human-unavailable" className="mt-3 text-[11px] text-warning">
          <SfProjectMessage id="/source_a017a297ec27130d7bc86b7e" /></p>
      )}

      {!record && canStartReview && (
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="min-w-56 flex-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_1097ffa68cc00f931b33fc61" params={{p0: (<input
              data-testid="h86-reviewer"
              value={reviewer}
              maxLength={80}
              onChange={event => setReviewer(event.target.value)}
              placeholder={sfProjectCopy.text("/source_4f1486c7301478d346404b34")}
              className="mt-1 w-full rounded border border-border bg-bg-elevated px-2 py-1.5 text-xs text-text-primary"
            />)}} /></label>
          <button
            type="button"
            data-testid="h86-start-human-review"
            disabled={saving || !reviewer.trim() || Boolean(error)}
            onClick={() => { void start() }}
            className="rounded bg-accent/10 px-2.5 py-1.5 text-xs text-accent disabled:opacity-40"
          >
            <SfProjectMessage id="/source_fe5d01394b2dd95b9e13dada" /></button>
          {error && (
            <button type="button" onClick={() => { void clearReview() }} className="inline-flex items-center gap-1 text-[10px] text-error"><SfProjectMessage id="/source_06ca94bd46e8a427a4d29015" params={{p0: (<Trash2 className="h-3 w-3" />)}} /></button>
          )}
        </div>
      )}

      {record?.status === 'running' && currentItem && fixture && (
        <div className="mt-3" data-testid="h86-human-current-case">
          <div className="rounded-md bg-bg-elevated p-2 text-[10px] text-text-secondary">
            <p className="font-medium text-text-primary">{fixture.projectName} · {fixture.id}</p>
            <p className="mt-1"><SfProjectMessage id="/source_13a8e831c5cd05ec8ea2f40b" params={{p0: (fixture.authorRequest)}} /></p>
            <p className="mt-1"><SfProjectMessage id="/source_783dfd8b70319fc568c419ef" params={{p0: (fixture.worldRules)}} /></p>
            <p className="mt-1"><SfProjectMessage id="/source_16eb37427f1ef9e784863564" params={{p0: (fixture.requiredFacts.map(item => item.description).join('；'))}} /></p>
            <p className="mt-1"><SfProjectMessage id="/source_381d0819a9c0f5a02e4cb95a" params={{p0: (fixture.forbiddenFacts.join('；'))}} /></p>
          </div>
          <div className="mt-2 grid gap-2 lg:grid-cols-2">
            <CandidateEditor label="A" output={currentItem.candidateA} value={reviewA} onChange={setReviewA} />
            <CandidateEditor label="B" output={currentItem.candidateB} value={reviewB} onChange={setReviewB} />
          </div>
          <div className="mt-2 flex flex-wrap items-end gap-2">
            <label className="text-[10px] text-text-muted"><SfProjectMessage id="/source_7cd3e0aceb44500b7e23cb1b" params={{p0: (<select
                aria-label={sfProjectCopy.text("/source_77bf269b7bbc0ce007b2a809")}
                value={preference}
                onChange={event => setPreference(event.target.value as 'A' | 'B' | 'tie')}
                className="ml-2 rounded border border-border bg-bg-elevated px-2 py-1 text-xs text-text-primary"
              >
                <option value="A"><SfProjectMessage id="/source_dfadfd4ac9b1c6026dfd48d4" /></option>
                <option value="B"><SfProjectMessage id="/source_c758d4fa2c6b9cac5ddf1c7b" /></option>
                <option value="tie"><SfProjectMessage id="/source_eff519ae471f0f2c1be2eb14" /></option>
              </select>)}} /></label>
            <button
              type="button"
              data-testid="h86-save-human-case"
              disabled={saving || !reviewA.editedOutput.trim() || !reviewB.editedOutput.trim()}
              onClick={() => { void saveCurrent() }}
              className="inline-flex items-center gap-1 rounded bg-emerald-500/10 px-2.5 py-1.5 text-xs text-emerald-400 disabled:opacity-40"
            ><SfProjectMessage id="/source_eadbf5bab9e77bd0ee1f2bcc" params={{p0: (<Save className="h-3.5 w-3.5" />)}} /></button>
          </div>
        </div>
      )}

      {record?.status === 'completed' && record.aggregate && record.gate && (
        <div className="mt-3" data-testid="h86-human-result">
          <p className={record.gate.passed ? 'text-[11px] text-success' : 'text-[11px] text-error'}><SfProjectMessage id="/source_63eb1fe0d15bdc4622e3ebb2" params={{p0: (record.gate.passed ? 'PASS' : `FAIL · ${record.gate.failures.join(', ')}`), p1: (' ')}} /></p>
          <div className="mt-2 overflow-x-auto text-[10px] text-text-secondary">
            <table className="w-full text-left">
              <thead className="text-text-muted"><tr><th><SfProjectMessage id="/source_f8d47b07de1eedb285097c5e" /></th><th><SfProjectMessage id="/source_d605104597df8661045d81e1" /></th><th><SfProjectMessage id="/source_da6640ba947bcbd46df2b914" /></th><th><SfProjectMessage id="/source_58cc643c3c0d4d5669a6acf7" /></th></tr></thead>
              <tbody>
                <tr className="border-t border-border/50">
                  <td><SfProjectMessage id="/source_5232efda5d85f50a08958db7" /></td>
                  <td>{record.aggregate.baselineDirect.averageScore.toFixed(2)}</td>
                  <td>{(record.aggregate.baselineDirect.averageLineEditRatio * 100).toFixed(1)}%</td>
                  <td>{record.aggregate.baselineDirect.preferredCount}</td>
                </tr>
                <tr className="border-t border-border/50">
                  <td>Agent/Harness</td>
                  <td>{record.aggregate.agentHarness.averageScore.toFixed(2)}</td>
                  <td>{(record.aggregate.agentHarness.averageLineEditRatio * 100).toFixed(1)}%</td>
                  <td>{record.aggregate.agentHarness.preferredCount}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="mt-2 flex flex-wrap gap-3">
            <button type="button" onClick={() => { void exportReview() }} className="inline-flex items-center gap-1 text-[10px] text-accent"><SfProjectMessage id="/source_8854288ad391b1e072b4840f" params={{p0: (<Download className="h-3 w-3" />)}} /></button>
            <button type="button" onClick={() => { void clearReview() }} className="inline-flex items-center gap-1 text-[10px] text-error"><SfProjectMessage id="/source_ae5d25fce4e40274fcfddd06" params={{p0: (<Trash2 className="h-3 w-3" />)}} /></button>
          </div>
        </div>
      )}

      {error && <p data-testid="h86-human-error" className="mt-2 text-[11px] text-error">{error}</p>}
    </div>
  )
}
