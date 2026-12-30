import { useTranslation } from '../../i18n'
import { formatNumber } from '../../i18n/format'
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { useEffect, useState } from 'react'
import { liveQuery } from 'dexie'
import type { Project } from '../../lib/types'
import { resolveScope } from '../../lib/workspace/scope'
import { downloadAndCommitLongformCompletionV1, readLongformCompletionV1 } from '../../lib/longform/completion'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import { useProjectStore } from '../../stores/project'

export default function LongformCompletion({ project, compact }: { project: Project; compact?: boolean }) {
  const { lang } = useTranslation()
  const [report, setReport] = useState<Awaited<ReturnType<typeof readLongformCompletionV1>> | null>(null)
  const [accepted, setAccepted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useSfProjectMessageState('')
  useEffect(() => {
    const sub = liveQuery(async () => readLongformCompletionV1(await resolveScope({ projectId: project.id! }))).subscribe({ next: setReport, error: cause => setMessage(preserveSfProjectMessage(cause, String(cause), "string")) })
    return () => sub.unsubscribe()
  }, [project.id, setMessage])
  useEffect(() => setAccepted(false), [report?.contentHash])
  const complete = async () => {
    if (!accepted || !report?.ready || busy) return
    setBusy(true); setMessage('')
    try {
      await flushPendingEditsV1()
      const scope = await resolveScope({ projectId: project.id! })
      await downloadAndCommitLongformCompletionV1(scope, report.contentHash, { locale: lang })
      await useProjectStore.getState().loadProjects()
      setMessage(new SfProjectCopyText("/source_08ff3bff339714341cb00af2", '已记录作品完成，并生成完稿前的完整备份。下方仍可导出正文及最新状态。'))
    } catch (cause) { setMessage(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) }
    finally { setBusy(false) }
  }
  if (!report) return null
  return <details className="lf-paper" open={!compact}><summary className="cursor-pointer text-lg"><SfProjectMessage id="/source_21d73e9c1a8ddee28c2aaaba" /></summary><p><SfProjectMessage id="/source_5919b8f39558f2fc3b589003" params={{p0: (report.chapterCount), p1: (formatNumber(lang, report.words)), p2: (formatNumber(lang, report.work.targetWordCount))}} /></p>{report.problems.length ? <ul className="my-3 max-h-40 overflow-auto text-sm">{report.notices.map((notice, index) => <li key={index}>{notice.formatNative(lang)}</li>)}</ul> : <p><SfProjectMessage id="/source_7d99ff7aedc271d7cd314c40" /></p>}<label className="flex gap-2 items-start my-4"><input type="checkbox" checked={accepted} disabled={!report.ready || busy} onChange={event => setAccepted(event.target.checked)}/><span><SfProjectMessage id="/source_c54e0a5670832fe7bca3baec" /></span></label><button className="lf-action lf-action-primary" disabled={!accepted || !report.ready || busy} onClick={() => void complete()}>{busy ? <SfProjectMessage2 id="/source_315addcfa0de2c493397b273" /> : <SfProjectMessage2 id="/source_51ddf0d8d8c605e57a798c11" />}</button>{message && <p role="status">{message}</p>}</details>
}
