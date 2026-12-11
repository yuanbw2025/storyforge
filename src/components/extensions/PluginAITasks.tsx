import {getProjectCopy as getSfHelperCopy2} from "../../i18n/project-copy-browser"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useRef, useState } from 'react'
import {localizeReferenceManifest} from '../../lib/extensions/reference-copy'
import { liveQuery } from 'dexie'
import { db } from '../../lib/db/schema'
import { useAIConfigStore } from '../../stores/ai-config'
import { getAIConfigRequiredMessage, isAIConfigReady } from '../../lib/ai/config-readiness'
import { adoptExtensionCandidate, cancelExtensionCandidate, generateExtensionCandidate, readExtensionCandidate, saveExtensionDraft } from '../../lib/extensions/ai-run'
import { domainScope } from '../../lib/extensions/domain'
import type { ExtensionReviewRequest } from '../../lib/extensions/types'
import type { WorkspaceScope } from '../../lib/types'
import { resolveScopeLike } from '../../lib/workspace/scope'

import PluginCandidateEditor from './PluginCandidateEditor'

const statusLabel = (status: string) => ({ awaiting_confirmation: getSfHelperCopy().text("/source_e90dc4ecfa880241f57b8acc"), completed: getSfHelperCopy().text("/source_d91004e5dddcc3c956e39b25"), paused: getSfHelperCopy().text("/source_66b0fa12f6f0bcb22abe382d"), cancelled: getSfHelperCopy().text("/source_b6719689189554a458cc745a"), failed: getSfHelperCopy().text("/source_772d834db49ccda1adb7a8b4"), running: getSfHelperCopy().text("/source_8f92757ece6bfabcc5366eb0") }[status] ?? getSfHelperCopy().text("/source_8fb3a3261b4386457f8adef2"))
type CandidateState = Awaited<ReturnType<typeof readExtensionCandidate>>
export default function PluginAITasks({ projectId, workId, request }: { projectId: number; workId?: number; request?: ExtensionReviewRequest }) {
  const sfProjectCopy = useSfProjectCopy()

  const [scope, setScope] = useState<WorkspaceScope>(), [runs, setRuns] = useState<{id:number;name:string;status:string}[]>([])
  const [state, setState] = useState<CandidateState>(), [draft, setDraft] = useState(''), [instruction, setInstruction] = useState(request?.instruction ?? '')
  const [busy, setBusy] = useState(false), [error, setError] = useSfProjectMessageState(''), [message, setMessage] = useSfProjectMessageState('')
  const controller = useRef<AbortController | null>(null)
  const config = useAIConfigStore(value => value.config)
  useEffect(() => () => controller.current?.abort(), [])
  useEffect(() => {
    let active = true
    setState(undefined); setError(''); setScope(undefined)
    const resolve = async () => {
      if (request?.profileId) { const profile = await db.extensionProfiles.get(request.profileId); if (!profile || profile.digest !== request.digest) throw new SfProjectCopyError("/source_5c951e23f1e72db03535113d", '插件已变化，请重新打开任务'); return domainScope(profile) }
      const project = await db.projects.get(projectId), work = await db.works.get(workId ?? project?.activeWorkId ?? -1)
      if (!work || work.projectId !== projectId) throw new SfProjectCopyError("/source_2e0b4c7d71a084984200b4d6", '请选择作品查看插件 AI 任务')
      return resolveScopeLike({projectId,worldId:work.worldId,workId:work.id!})
    }
    void resolve().then(value => active && setScope(value)).catch(e => active && setError(preserveSfProjectMessage(e, String(e), "string")))
    return () => { active = false; controller.current?.abort() }
  }, [projectId, workId, request?.profileId, request?.digest, setError])
  useEffect(() => {
    if (!scope) return
    const sub = liveQuery(async () => (await db.agentRuns.where('projectId').equals(projectId).toArray()).filter(run => run.workId === scope.workId && run.contractJson.includes('"extensions.generate"')).sort((a,b)=>b.createdAt-a.createdAt).map(run=>({id:run.id!,name:JSON.parse(run.contractJson).objective as string,status:run.status}))).subscribe({next:setRuns,error:e=>setError(preserveSfProjectMessage(e, String(e), "string"))})
    return () => sub.unsubscribe()
  },[scope, projectId, setError])
  async function act(action:()=>Promise<void>) { if(busy)return;setBusy(true);setError('');setMessage('');try{await action()}catch(e){setError(preserveSfProjectMessage(e, e instanceof Error ? e.message : String(e)))}finally{setBusy(false)} }
  async function open(runId:number) { if(!scope)return;const next=await readExtensionCandidate(scope,runId);setState(next);setDraft(next.adopted ?? next.draft) }
  const candidateManifest = state && localizeReferenceManifest(state.candidate.registry.manifest,sfProjectCopy)
  return <section className="sf-extension-surface" aria-label={sfProjectCopy.text("/source_8079883e2baa7637fbbebaca")}>
    <h3><SfProjectMessage id="/source_743194c34bd939f2324eb35a" /></h3><p><SfProjectMessage id="/source_092151da1321bcbbed80a571" /></p>
    {request?.kind==='task' && <><p><SfProjectMessage id="/source_86bd29f25b4bec35c1cc06fa" params={{p0: (request.pluginId), p1: (request.taskId), p2: (request.recordKey)}} /></p><label><SfProjectMessage id="/source_03f509a5680e567aa9de9daa" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_1778a7def3054d38d4fb5de3")} value={instruction} maxLength={8000} onChange={e=>setInstruction(e.target.value)} disabled={busy}/>)}} /></label><button disabled={busy || !scope} onClick={()=>void act(async()=>{if(!isAIConfigReady(config))throw new Error(getAIConfigRequiredMessage(config));controller.current=new AbortController();const next=await generateExtensionCandidate({profileId:request.profileId!,taskId:request.taskId!,recordKey:request.recordKey!,instruction,aiConfig:config,signal:controller.current.signal});setState({...next,historicalOnly:false,draft:next.candidate.artifact.editableText,adopted:undefined});setDraft(next.candidate.artifact.editableText)})}><SfProjectMessage id="/source_4bb03a2d3093d05f62c52b22" /></button>{busy && <button onClick={()=>controller.current?.abort()}><SfProjectMessage id="/source_8469678bc7615eaa2045e192" /></button>}</>}
    {error && <p role="alert" className="sf-extension-error">{error}</p>}{message && <p role="status">{message}</p>}
    {state && <section><h4>{candidateManifest!.name} · {candidateManifest!.aiTasks!.find(task=>task.id===state.candidate.registry.taskId)!.title}</h4><small><SfProjectMessage id="/source_08fbeb6501d0fcf703406f31" params={{p0: (candidateManifest!.version), p1: (state.historicalOnly ? getSfHelperCopy2().text("/source_27022a8437959c45add68c3e") : statusLabel(state.snapshot.projection.state))}} /></small>{state.candidate.artifact.issues.map(issue=><p key={issue.code}>{issue.message}</p>)}<PluginCandidateEditor schema={candidateManifest!.schemas[candidateManifest!.aiTasks!.find(task=>task.id===state.candidate.registry.taskId)!.outputSchema].schema} value={draft} disabled={busy || state.historicalOnly || state.snapshot.projection.state !== 'awaiting_confirmation'} onChange={setDraft}/>{!state.historicalOnly && state.snapshot.projection.state==='awaiting_confirmation' && <div className="sf-extension-actions"><button disabled={busy} onClick={()=>void act(async()=>{await saveExtensionDraft(scope!,state.snapshot.run.id,draft);setMessage(new SfProjectCopyText("/source_4513934d123dbda093635cd9", '候选修改已保存，刷新后可以继续。'))})}><SfProjectMessage2 id="/source_5d27f1f42f19079f4f78aa31" /></button><button disabled={busy} onClick={()=>void act(async()=>{await adoptExtensionCandidate(scope!,state.snapshot.run.id,draft);await open(state.snapshot.run.id);setMessage(new SfProjectCopyText("/source_7dce23fb6faedd5539e0c3b5", '已确认写入插件记录，完整回执已保存。'))})}><SfProjectMessage id="/source_2fc9b83350fa212fd2feef07" /></button><button disabled={busy} onClick={()=>void act(async()=>{await cancelExtensionCandidate(scope!,state.snapshot.run.id);await open(state.snapshot.run.id)})}><SfProjectMessage id="/source_2c92d1d7426a880f5b08d863" /></button></div>}</section>}
    <div className="sf-extension-actions">{runs.map(run=><button key={run.id} disabled={busy} onClick={()=>void act(()=>open(run.id))}>{run.name} · {statusLabel(run.status)}</button>)}</div>{!runs.length && <p><SfProjectMessage id="/source_963f99ba665f1f3af2e9df47" /></p>}
  </section>
}
