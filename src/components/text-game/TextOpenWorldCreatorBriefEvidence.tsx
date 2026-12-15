import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useRef, useState } from 'react'
import { listTextOpenWorldCreatorBriefRunsV1, readTextOpenWorldCreatorBriefRunEvidenceV1,
  type TextOpenWorldCreatorBriefSessionV1 } from '../../lib/open-world/creator-brief'

/** Existing Run/checkpoint/exact-artifact readers only. Opening an archived
 * consultation must never become a new request or a reconstructed adoption. */
export default function TextOpenWorldCreatorBriefEvidence({ session }: { session: TextOpenWorldCreatorBriefSessionV1 }) {
  const sfProjectCopy = useSfProjectCopy()

  const [runs, setRuns] = useState<Awaited<ReturnType<typeof listTextOpenWorldCreatorBriefRunsV1>>>([])
  const [evidence, setEvidence] = useState('')
  const [error, setError] = useSfProjectMessageState('')
  const generation = useRef(0)
  useEffect(() => {
    const current = ++generation.current
    setRuns([]); setEvidence(''); setError('')
    void listTextOpenWorldCreatorBriefRunsV1(session).then(rows => {
      if (current === generation.current) setRuns(rows.sort((a, b) => b.createdAt - a.createdAt))
    }).catch(cause => {
      if (current === generation.current) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    })
    return () => { generation.current += 1 }
  }, [session, setError])

  const inspect = async (runId: number) => {
    const current = ++generation.current
    setEvidence(''); setError('')
    try {
      const detail = await readTextOpenWorldCreatorBriefRunEvidenceV1(session, runId)
      if (current === generation.current) setEvidence(JSON.stringify(detail, null, 2))
    } catch (cause) {
      if (current === generation.current) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    }
  }

  return <section className="space-y-3 rounded-xl border border-border bg-bg-elevated p-5" data-testid="text-open-world-legacy-novel-brief-readonly">
    <h2 className="text-base font-semibold"><SfProjectMessage id="/source_7fecc5ab140fb9ed61035995" /></h2>
    <p className="text-xs leading-6"><SfProjectMessage id="/source_a1bac46801af1258f30990f4" /></p>
    <details><summary className="cursor-pointer text-xs"><SfProjectMessage id="/source_5844702baa47427b08bb61e5" /></summary><pre className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap break-all text-xs">{JSON.stringify({ draft: session.draft, candidate: session.candidate }, null, 2)}</pre></details>
    {runs.map(run => <button key={run.id} type="button" onClick={() => void inspect(run.id!)} className="mr-2 rounded border border-border px-3 py-2 text-xs"><SfProjectMessage id="/source_9e15d9670b3ed5bbc30bde20" params={{p0: (run.id), p1: (run.status)}} /></button>)}
    {evidence && <pre className="max-h-96 overflow-auto whitespace-pre-wrap break-all text-xs" aria-label={sfProjectCopy.text("/source_c4fd28d86e6e2ce7e7f1e05e")}>{evidence}</pre>}
    {error && <p role="alert" className="text-xs text-danger">{error}</p>}
  </section>
}
