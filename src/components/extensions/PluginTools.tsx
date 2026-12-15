import {ProjectCopyText as SfFeedbackText} from "../../i18n/project-copy-value"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useRef, useState } from 'react'
import { liveQuery } from 'dexie'
import { db } from '../../lib/db/schema'
import {localizeReferenceConnectorTitle} from '../../lib/extensions/reference-copy'
import { resolveScopeLike } from '../../lib/workspace/scope'
import type { WorkspaceScope } from '../../lib/types'
import { connectExtensionMcp } from '../../lib/extensions/mcp-client'
import { formatExtensionToolResult, previewExtensionTool, readExtensionToolRun, refreshExtensionToolRun, runReviewedExtensionTool } from '../../lib/extensions/mcp-run'
import type { ExtensionReviewRequest } from '../../lib/extensions/types'

type Preview = Awaited<ReturnType<typeof previewExtensionTool>>
type Saved = Awaited<ReturnType<typeof readExtensionToolRun>>
export default function PluginTools({ projectId, workId, request }: { projectId: number; workId?: number; request?: ExtensionReviewRequest }) {
  const sfProjectCopy = useSfProjectCopy()

  const [scope,setScope]=useState<WorkspaceScope>(),[preview,setPreview]=useState<Preview>(),[saved,setSaved]=useState<Saved>(),[runs,setRuns]=useState<{id:number;name:string}[]>([])
  const [token,setToken]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useSfProjectMessageState(''),[message,setMessage]=useSfProjectMessageState('')
  const controller=useRef<AbortController|null>(null)
  useEffect(()=>()=>controller.current?.abort(),[])
  useEffect(()=>{let active=true;setPreview(undefined);setSaved(undefined);setToken('');const load=async()=>{const project=await db.projects.get(projectId),work=await db.works.get(workId??project?.activeWorkId??-1);if(!work||work.projectId!==projectId)throw new SfProjectCopyError("/source_c0f156f57ed8bc47c0d577eb", '请先选择作品');const scope=await resolveScopeLike({projectId,workId:work.id!,worldId:work.worldId});if(active)setScope(scope);if(request){const value=await previewExtensionTool(request);if(active)setPreview(value)}};void load().catch(e=>active&&setError(preserveSfProjectMessage(e, String(e), "string")));return()=>{active=false;controller.current?.abort()}},[projectId,workId,request, setError])
  useEffect(()=>{if(!scope)return;const sub=liveQuery(async()=>(await db.agentRuns.where('projectId').equals(projectId).toArray()).filter(row=>row.workId===scope.workId&&row.contractJson.includes('"extension-mcp-v1"')).sort((a,b)=>b.createdAt-a.createdAt).map(row=>({id:row.id!,name:JSON.parse(row.contractJson).objective as string}))).subscribe({next:setRuns,error:e=>setError(preserveSfProjectMessage(e, String(e), "string"))});return()=>sub.unsubscribe()},[projectId,scope, setError])
  async function act(fn:()=>Promise<void>){if(busy)return;setBusy(true);setError('');setMessage('');try{await fn()}catch(e){setError(preserveSfProjectMessage(e, e instanceof Error?e.message:String(e)))}finally{setBusy(false)}}
  async function execute(cancel=false){if(!scope || (!saved && (!request ||!preview)))return; if(saved?.historicalOnly)throw new SfProjectCopyError("/source_f4dbd4032c154f1d8cbdfd99", '历史副本只能查看'); controller.current=new AbortController(); const options ={token:token||undefined,signal:controller.current.signal}; setToken(''); let run: Saved['snapshot']
    if (saved) {
      const connection = await connectExtensionMcp(saved.checkpoint.connector, options)
      try{run=await refreshExtensionToolRun(scope,saved.snapshot.run.id,connection,cancel,options.signal)}
      finally { await connection.close() }
    } else {
      run = await runReviewedExtensionTool(request!,preview!.hash,options)}
    setSaved(await readExtensionToolRun(scope,run.run.id)); setMessage(run.projection.state==='completed'?new SfFeedbackText("/source_2829095efe141fda570b7146", '工具结果已保存。'):new SfFeedbackText("/source_b15e7b22177ed0fad3470e8f", '任务状态已保存，可稍后继续查看。'))}
  const value=saved?.checkpoint??preview?.checkpoint
  return <section className="sf-extension-surface" aria-label={sfProjectCopy.text("/source_c95bcecac9b578bab4448481")}><h3><SfProjectMessage id="/source_c95bcecac9b578bab4448481" /></h3><p><SfProjectMessage id="/source_a7fe3877cb3b1d4037e4caab" /></p>{error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}{value&&<><h4>{localizeReferenceConnectorTitle(value,sfProjectCopy)} · {value.tool}</h4><p><SfProjectMessage id="/source_be08dbd8f821ef02d4279496" params={{p0: (value.connector.url), p1: (value.connector.protocol)}} /></p><details><summary><SfProjectMessage id="/source_b76fb071f4139c56da633837" /></summary><pre>{JSON.stringify(value.input,null,2)}</pre></details>{!saved?.historicalOnly&&<label><SfProjectMessage id="/source_a090bd1caffa269188cebeec" params={{p0: (<input type="password" autoComplete="off" aria-label={sfProjectCopy.text("/source_2b620cd80d41226d00d53a06")} value={token} onChange={e=>setToken(e.target.value)}/>)}} /></label>}{saved?.checkpoint.result!==undefined&&<pre aria-label={sfProjectCopy.text("/source_7615dda6cdcca45d6afe208b")}>{formatExtensionToolResult(saved.checkpoint.result)}</pre>}{saved?.checkpoint.reference&&<p><SfProjectMessage id="/source_f90e7c628a9a3734d0e2d723" params={{p0: (saved.checkpoint.reference.taskId), p1: (saved.checkpoint.remoteStatus)}} /></p>}{saved?.historicalOnly?<p><SfProjectMessage id="/source_6942c2ad413562c6e2bd6027" /></p>:!saved?<button disabled={busy} onClick={()=>void act(()=>execute())}><SfProjectMessage id="/source_be0d8aca992c29612126cddd" /></button>:saved.checkpoint.reference&&!['completed','failed','cancelled'].includes(saved.snapshot.projection.state)?<div className="sf-extension-actions"><button disabled={busy} onClick={()=>void act(()=>execute())}><SfProjectMessage id="/source_0f72db85bf2b72e8ea97c443" /></button><button disabled={busy} onClick={()=>void act(()=>execute(true))}><SfProjectMessage id="/source_3b1caafa2b5251c5299b8e1a" /></button></div>:saved.checkpoint.result===undefined?<p><SfProjectMessage id="/source_6bed1f35721ed16ec658d6b8" /></p>:null}{busy&&<button onClick={()=>controller.current?.abort()}><SfProjectMessage2 id="/source_a05d2ba20af6edb605b1b150" /></button>}</>}
  <div className="sf-extension-actions">{runs.map(run=><button key={run.id} disabled={busy} onClick={()=>void act(async()=>{setSaved(await readExtensionToolRun(scope!,run.id));setPreview(undefined);setToken('')})}>{run.name}</button>)}</div>{!runs.length&&!preview&&<p><SfProjectMessage id="/source_aa9e6a20132239568e3eac54" /></p>}<small><SfProjectMessage id="/source_659b203607b71b9c64bf1817" /></small></section>
}
