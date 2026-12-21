import { useTranslation } from '../../i18n'
import { TEXT_OPEN_WORLD_FEEDBACK_MESSAGES_V1 } from '../../lib/open-world/experience-feedback-form'
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useRef, useState } from 'react'
import type { WorkspaceScope } from '../../lib/types'
import { downloadTextFile } from '../../lib/export/text-export'
import {
  createTextOpenWorldExperienceFeedbackV1, readTextOpenWorldExperienceV1, textOpenWorldExperienceFeedbackFileV1,
  type TextOpenWorldFeedbackCategoryV1,
} from '../../lib/open-world/experience-feedback'

type Summary = Awaited<ReturnType<typeof readTextOpenWorldExperienceV1>>

export default function TextOpenWorldExperienceFeedback(props: { scope: WorkspaceScope; sessionId: number }) {
  const { lang } = useTranslation()
  const sfProjectCopy = useSfProjectCopy()

  const [summary, setSummary] = useState<Summary | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useSfProjectMessageState('')
  const [notice, setNotice] = useSfProjectMessageState('')
  const [category, setCategory] = useState<TextOpenWorldFeedbackCategoryV1>('narrative')
  const [note, setNote] = useState('')
  const [sourceExcluded, setSourceExcluded] = useState(false)
  const request = useRef({ generation: 0 })
  const { projectId, worldId, workId } = props.scope
  useEffect(() => {
    const token = request.current
    token.generation++
    setSummary(null); setNote(''); setSourceExcluded(false); setError(''); setNotice(''); setBusy(false)
    return () => { token.generation++ }
  }, [projectId, worldId, workId, props.sessionId, setError, setNotice])
  const load = async () => {
    const id = ++request.current.generation
    setBusy(true); setError(''); setSummary(null); setNotice('')
    try {
      const value = await readTextOpenWorldExperienceV1({ scope: props.scope, sessionId: props.sessionId })
      if (request.current.generation === id) setSummary(value)
    } catch (cause) { if (request.current.generation === id) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : new SfProjectCopyText("/source_6aa27f14bff16faad05a7738", '读取失败'))) }
    finally { if (request.current.generation === id) setBusy(false) }
  }
  const exportFeedback = async () => {
    if (!summary || !sourceExcluded || note.trim().length < 5) return
    const id = ++request.current.generation
    setBusy(true); setError(''); setNotice('')
    try {
      const value = await createTextOpenWorldExperienceFeedbackV1({ summary, category, note, sourceTextExcluded: true })
      if (request.current.generation !== id) return
      const file = textOpenWorldExperienceFeedbackFileV1(value)
      await downloadTextFile(file.content, file.filename)
      if (request.current.generation !== id) return
      setNotice(new SfProjectCopyText("/source_928c9bce99d48f0383a2cee8", '已导出到本机文件。尚未发送给作者，也未生成试玩验收回执。'))
    } catch (cause) { if (request.current.generation === id) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : new SfProjectCopyText("/source_cf9cd0252ab0c20bf4d00bab", '导出失败'))) }
    finally { if (request.current.generation === id) setBusy(false) }
  }
  return <section aria-label={sfProjectCopy.text("/source_6ceadab2b9db1ec1f2edd331")} data-testid="text-open-world-experience-feedback"
    className="rounded border border-border bg-bg-surface p-4 text-xs">
    <h2 className="text-sm font-semibold"><SfProjectMessage id="/source_5fa95f63329226da042f1966" /></h2>
    <p className="mt-2 leading-5 text-text-muted"><SfProjectMessage id="/source_9f4d76b142db92f57830ef67" /></p>
    <button type="button" onClick={() => void load()} disabled={busy}
      className="mt-3 rounded border border-border px-3 py-2 disabled:opacity-40">{busy ? <SfProjectMessage3 id="/source_049138548e538f9dbb874c4a" /> : <SfProjectMessage2 id="/source_a82f44e4e28b18959d5081e2" />}</button>
    {error && <p role="alert" className="mt-3 break-words text-error">{error}</p>}
    {summary && <>
      <dl className="mt-3 grid gap-2 sm:grid-cols-2">
        <div><dt className="text-text-muted"><SfProjectMessage id="/source_cc962f1d2f67e0956daae7a1" /></dt><dd><SfProjectMessage id="/source_008c99e0520c094423655a35" params={{p0: (summary.mainline.steps), p1: (summary.mainline.completedQuests)}} /></dd></div>
        <div><dt className="text-text-muted"><SfProjectMessage id="/source_2a35b39554c96a32ba459dc4" /></dt><dd>{summary.mainline.wallClockSpanMinutes == null ? <SfProjectMessage2 id="/source_237a052b92e379fa9cb5759d" /> : <SfProjectMessage2 id="/source_e8df3355518afc5f8575af28" params={{p0: (`${(summary.mainline.wallClockSpanMinutes.toFixed(1))}`)}} />}</dd></div>
        <div><dt className="text-text-muted"><SfProjectMessage id="/source_72ec672b08a12996e38741fd" /></dt><dd><SfProjectMessage id="/source_37540861e0a55f5aeb5b74b1" params={{p0: (summary.sideQuests.accepted), p1: (summary.sideQuests.completed)}} /></dd></div>
        <div><dt className="text-text-muted"><SfProjectMessage id="/source_8ad0d4857703c442294b396d" /></dt><dd><SfProjectMessage id="/source_468c4715d1e00e45038ac6f5" params={{p0: (summary.quests.abandoned), p1: (summary.quests.expired)}} /></dd></div>
        <div><dt className="text-text-muted"><SfProjectMessage id="/source_a642a31e11820a4e919881ad" /></dt><dd><SfProjectMessage id="/source_5eb6fb484644ad4bc49e2fb5" params={{p0: (summary.combat.defeated), p1: (summary.combat.escaped), p2: (summary.combat.respawned)}} /></dd></div>
        <div><dt className="text-text-muted"><SfProjectMessage id="/source_41ab2e0ecbec6674679cf06c" /></dt><dd><SfProjectMessage id="/source_06be1ff07d767dc26be706f0" params={{p0: (summary.map.knownVisitedLocations), p1: (summary.map.fastTravel)}} /></dd></div>
        <div><dt className="text-text-muted"><SfProjectMessage id="/source_248b7c46d4827ed2d943c833" /></dt><dd><SfProjectMessage id="/source_ca46358e893b04d2b1522640" params={{p0: (summary.freeInput.mappingOffered), p1: (summary.freeInput.mappedCommands), p2: (summary.freeInput.boundaryResponses)}} /></dd></div>
        <div><dt className="text-text-muted"><SfProjectMessage id="/source_4f8e19495b0d99128f820659" /></dt><dd><SfProjectMessage id="/source_d7f04dd7f2a022821676c3a9" params={{p0: (summary.freeInput.mainlineAfterBoundary)}} /></dd></div>
        <div><dt className="text-text-muted"><SfProjectMessage id="/source_67b1ed54eefd0fb1de4c903a" /></dt><dd><SfProjectMessage id="/source_8cf43fdbea93c8af3208a401" params={{p0: (summary.repetition.sameFingerprint), p1: (summary.repetition.sameSource)}} /></dd></div>
      </dl>
      <p className="mt-3 text-text-muted"><SfProjectMessage id="/source_ba50e7dcb4dc15fff20f4f95" params={{p0: (summary.throughSequence), p1: (summary.freeInput.unavailableRuns), p2: (summary.inheritedFromBranch ? getSfHelperCopy().text("/source_385b0def4ce32dc0baf67558") : '')}} /></p>
      <label className="mt-3 block"><SfProjectMessage id="/source_a463d41d76a59a591609eb22" params={{p0: (<select value={category} onChange={event => setCategory(event.target.value as TextOpenWorldFeedbackCategoryV1)}
          className="ml-2 max-w-full rounded border border-border bg-bg-base p-2">
          {Object.entries(TEXT_OPEN_WORLD_FEEDBACK_MESSAGES_V1).map(([key, label]) => <option key={key} value={key}>{label.formatNative(lang)}</option>)}
        </select>)}} /></label>
      <label className="mt-3 block"><SfProjectMessage id="/source_09091276d420f13447af1c4f" params={{p0: (<textarea value={note} maxLength={2000}
        onChange={event => setNote(event.target.value)} placeholder={sfProjectCopy.text("/source_d0271c50756c303844ea0483")}
        className="mt-2 w-full rounded border border-border bg-bg-base p-2" />)}} /></label>
      <label className="mt-2 flex items-start gap-2"><SfProjectMessage id="/source_103ab2330b8dc27835dd2afd" params={{p0: (<input type="checkbox" checked={sourceExcluded}
        onChange={event => setSourceExcluded(event.target.checked)} />)}} /></label>
      <button type="button" disabled={busy || !sourceExcluded || note.trim().length < 5} onClick={() => void exportFeedback()}
        className="mt-3 rounded bg-accent px-4 py-2 text-white disabled:opacity-40"><SfProjectMessage id="/source_b5133d1db11a5ab2da5badaf" /></button>
      {notice && <p role="status" className="mt-3">{notice}</p>}
    </>}
  </section>
}
