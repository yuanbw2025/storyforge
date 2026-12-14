import { useEffect, useRef, useState } from 'react'
import { listTextOpenWorldCreatorBriefRunsV1, readTextOpenWorldCreatorBriefRunEvidenceV1,
  type TextOpenWorldCreatorBriefSessionV1 } from '../../lib/open-world/creator-brief'

/** Existing Run/checkpoint/exact-artifact readers only. Opening an archived
 * consultation must never become a new request or a reconstructed adoption. */
export default function TextOpenWorldCreatorBriefEvidence({ session }: { session: TextOpenWorldCreatorBriefSessionV1 }) {
  const [runs, setRuns] = useState<Awaited<ReturnType<typeof listTextOpenWorldCreatorBriefRunsV1>>>([])
  const [evidence, setEvidence] = useState('')
  const [error, setError] = useState('')
  const generation = useRef(0)
  useEffect(() => {
    const current = ++generation.current
    setRuns([]); setEvidence(''); setError('')
    void listTextOpenWorldCreatorBriefRunsV1(session).then(rows => {
      if (current === generation.current) setRuns(rows.sort((a, b) => b.createdAt - a.createdAt))
    }).catch(cause => {
      if (current === generation.current) setError(cause instanceof Error ? cause.message : String(cause))
    })
    return () => { generation.current += 1 }
  }, [session])

  const inspect = async (runId: number) => {
    const current = ++generation.current
    setEvidence(''); setError('')
    try {
      const detail = await readTextOpenWorldCreatorBriefRunEvidenceV1(session, runId)
      if (current === generation.current) setEvidence(JSON.stringify(detail, null, 2))
    } catch (cause) {
      if (current === generation.current) setError(cause instanceof Error ? cause.message : String(cause))
    }
  }

  return <section className="space-y-3 rounded-xl border border-border bg-bg-elevated p-5" data-testid="text-open-world-legacy-novel-brief-readonly">
    <h2 className="text-base font-semibold">历史小说会谈 · 只读记录</h2>
    <p className="text-xs leading-6">原草稿、候选、调用状态、已记录用量和原文证据保留。没有保存的原文无法从 Hash 还原；查看不会重新调用模型、确认 Brief 或继续旧制作。请返回来源选择，先派生世界草稿并检查封存。</p>
    <details><summary className="cursor-pointer text-xs">原会谈草稿与候选</summary><pre className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap break-all text-xs">{JSON.stringify({ draft: session.draft, candidate: session.candidate }, null, 2)}</pre></details>
    {runs.map(run => <button key={run.id} type="button" onClick={() => void inspect(run.id!)} className="mr-2 rounded border border-border px-3 py-2 text-xs">查看原调用 #{run.id} · {run.status}</button>)}
    {evidence && <pre className="max-h-96 overflow-auto whitespace-pre-wrap break-all text-xs" aria-label="原会谈调用证据">{evidence}</pre>}
    {error && <p role="alert" className="text-xs text-danger">{error}</p>}
  </section>
}
