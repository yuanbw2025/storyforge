import {getProjectCopy as getSfHelperCopy2} from "../../i18n/project-copy-browser"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage4 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useTranslation } from '../../i18n'
import { registeredFirstFieldLabels } from '../../i18n/registered-field-captions'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { listWorldReleases } from '../../lib/world-engine/releases'
import { resolveScopeLike } from '../../lib/workspace/scope'
import { openWorldReleaseAuthorBrowserV1, listWorldReleaseV1, searchWorldReleaseV1, readWorldResourceV1, readWorldOriginalEvidenceV1, closeWorldQueryAccessV1, WORLD_RELEASE_RESOURCE_KINDS_V1, type OpenWorldReleaseV1 } from '../../lib/context-gateway/world-release-client'
import type { ContextResourceDescriptorV1, ContextResourceKind, ContextSourceRefV1 } from '../../lib/registry/types'
import { worldNarrativePreviewEnabled } from '../../lib/world-engine/narrative-preview'
import type { WorldRelease } from '../../lib/types'
import type { WorldQueryAccessV1 } from '../../lib/types/world-query'
const NarrativeResourceBrowser = lazy(() => import('./NarrativeResourceBrowser'))





export default function WorldResourceBrowser({projectId,worldId,onEdit,onVersions,initialReleaseId}:{projectId:number;worldId:number;onEdit?:()=>void;onVersions:()=>void;initialReleaseId?:number}){
 const sfDisplayCopy=useSfDisplayCopy()
const areas:Record<string,string>={foundation:sfDisplayCopy.text("/source_6d01362bf29a06e010d0f80f"),story:sfDisplayCopy.text("/source_b35e04efc7676e5b1094076b"),characters:sfDisplayCopy.text("/source_acae74bd42b4e88a0af84292"),relations:sfDisplayCopy.text("/source_9e6d92b58304bb201eb43318"),entities:sfDisplayCopy.text("/source_d5adc89af15adff1cfa3d809"),storylines:sfDisplayCopy.text("/source_3d6f54d600799fd34cb089d7"),outline:sfDisplayCopy.text("/source_dbd2d7ec9164bc7885374631"),'detailed-outline':sfDisplayCopy.text("/source_91fd6216ac904fb779664963"),manuscript:sfDisplayCopy.text("/source_3513151e59e09b1bfc2b54d3"),'multi-world':sfDisplayCopy.text("/source_a34e1e8c80e6faa1ca64d7ca")}

  const sfProjectCopy = useSfProjectCopy()
const { lang } = useTranslation()
const fieldLabels = useMemo(() => registeredFirstFieldLabels(lang), [lang])
const kinds:Record<string,string>={world:sfProjectCopy.text("/source_73460a56b628a5f9adee9d12"),'worldview-field':sfProjectCopy.text("/source_d6f797d2b20b25d2b323f1fc"),'story-core-field':sfProjectCopy.text("/source_d6a46897afa83acc4a2219e3"),character:sfProjectCopy.text("/source_1be1b87e201a88ce09544aef"),'character-relation':sfProjectCopy.text("/source_a55f0fa9010ad40c6a53778f"),'story-arc':sfProjectCopy.text("/source_e8968d4c3efe641c08dc456a"),'storyline-progress':sfProjectCopy.text("/source_3a54c8a9474f7d42e52d16dd"),'outline-node':sfProjectCopy.text("/source_dbd2d7ec9164bc7885374631"),'detailed-outline':sfProjectCopy.text("/source_91fd6216ac904fb779664963"),chapter:sfProjectCopy.text("/source_3513151e59e09b1bfc2b54d3"),foreshadow:sfProjectCopy.text("/source_be43b8623bc39d80e135142e"),location:sfProjectCopy.text("/source_55b8aaed71d132f626a13a11"),'codex-entry':sfProjectCopy.text("/source_d1773b37499eb27b26dfcd72"),'world-link':sfProjectCopy.text("/source_c72199261e5af1d55d6d2d9c"),fact:sfProjectCopy.text("/source_932ec54e1387791214fa40a8")}

const resourceTitle=(item:ContextResourceDescriptorV1)=>/^[a-z][a-z-]* \d+$/.test(item.title)?`${kinds[item.kind]??getSfHelperCopy2().text("/source_28eec4abe16e54c3eecd0908")} ${item.title.match(/\d+$/)?.[0]??''}`:item.title

function readableContent(content:string):string {
 try {
  const value=JSON.parse(content)
  if(!value || typeof value!=='object' || Array.isArray(value))return content
  const labels:Record<string,string>={...fieldLabels,name:sfProjectCopy.text("/source_f28f5f1437ab025bf0720afa"),title:sfProjectCopy.text("/source_ec979d0ea0239265c896b373"),description:sfProjectCopy.text("/source_867aeb088228d20eacd5c3af"),summary:sfProjectCopy.text("/source_9a377ae82211e65af4c270ed"),content:sfProjectCopy.text("/source_8ae21d45574370d0f90ee476"),background:sfProjectCopy.text("/source_86e680b4050db8a4c104b5cd"),appearance:sfProjectCopy.text("/source_b5dc5087577b341126c8c9c8"),personality:sfProjectCopy.text("/source_60aa84bb4ccb405283e099ce"),motivation:sfProjectCopy.text("/source_72cc836becb7f86d33f99f7d"),globalNote:sfProjectCopy.text("/source_3dbf202f6c56308c74d85663"),entries:sfProjectCopy.text("/source_6c07429739934158ef0d0321"),customNodes:sfProjectCopy.text("/source_51c22886b57358bde2f20b05")}
  return Object.entries(value).filter(([key,v])=>!key.startsWith('_')&&!key.endsWith('Id')&&!key.endsWith('Ids')&&!['id','createdAt','updatedAt','fieldSchema','order','hidden'].includes(key)&&v!==null&&v!==''&&v!=='[]'&&v!=='{}').map(([key,v])=>`${labels[key]??key}：${typeof v==='string'?v:JSON.stringify(v,null,2)}`).join('\n\n') || getSfHelperCopy().text("/source_29ff400fb1b913b6e90b058d")
 }catch{return content}
}


 const [narrativeAccess,setNarrativeAccess]=useState<WorldQueryAccessV1|null>(null)
 const narrativePreview=worldNarrativePreviewEnabled()
 const [releases,setReleases]=useState<WorldRelease[]>([]),[releaseId,setReleaseId]=useState<number|null>(null),[opened,setOpened]=useState<OpenWorldReleaseV1|null>(null),[query,setQuery]=useState(''),[search,setSearch]=useState(''),[kind,setKind]=useState(''),[items,setItems]=useState<ContextResourceDescriptorV1[]>([]),[cursor,setCursor]=useState<string|null>(null),[selected,setSelected]=useState<ContextResourceDescriptorV1|null>(null),[content,setContent]=useSfProjectMessageState(''),[refs,setRefs]=useState<ContextSourceRefV1[]>([]),[error,setError]=useSfProjectMessageState(''),[busy,setBusy]=useState(false)
 const request=useRef(0),detailRequest=useRef(0)
 useEffect(()=>{let active=true;void resolveScopeLike(projectId).then(scope=>listWorldReleases(scope)).then(rows=>{if(active){setReleases(rows);setReleaseId(initialReleaseId??rows[0]?.id??null)}}).catch(c=>{if(active)setError(preserveSfProjectMessage(c, String(c), "string"))});return()=>{active=false}},[projectId, initialReleaseId, setError])
 useEffect(()=>{let active=true;let issued:WorldQueryAccessV1|null=null;request.current++;detailRequest.current++;setOpened(null);setNarrativeAccess(null);setSelected(null);setContent('');setRefs([]);setItems([]);setCursor(null);setError('');if(releaseId)void openWorldReleaseAuthorBrowserV1({localReleaseRecordId:releaseId,expectedProjectId:projectId,expectedWorldId:worldId}).then(value=>{if(value.version===3){if(active)setOpened(value.opened);return}issued=value.access;if(!active){void closeWorldQueryAccessV1(issued);return}if(narrativePreview)setNarrativeAccess(issued);else{void closeWorldQueryAccessV1(issued);setError(new SfProjectCopyText("/source_c6f2502927b56a44b188afcf", '此版本使用实验叙事索引，请在已开启实验预览的作者工作区查看。'))}}).catch(c=>{if(active)setError(preserveSfProjectMessage(c, String(c), "string"))});return()=>{active=false;if(issued)void closeWorldQueryAccessV1(issued)}},[releaseId, projectId, worldId, narrativePreview, setError, setContent])
 const load=async(next?:string)=>{
  if(!opened)return
  const ticket=++request.current;setBusy(true);setError('')
  try{const input={scope:opened.scope,kinds:kind?[kind as ContextResourceKind]:undefined,limit:30,cursor:next};const result=search.trim()?await searchWorldReleaseV1({...input,query:search}):await listWorldReleaseV1(input);if(ticket===request.current){setItems(previous=>next?[...previous,...result.items]:result.items);setCursor(result.nextCursor)}}
  catch(c){if(ticket===request.current)setError(preserveSfProjectMessage(c, String(c), "string"))}finally{if(ticket===request.current)setBusy(false)}
 }
 useEffect(()=>{setItems([]);setSelected(null);setContent('');setRefs([]);detailRequest.current++;void load();return()=>{
 // Invalidate outstanding asynchronous reads; this ref is a request counter.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 request.current++
 }
 // load is driven by these immutable query inputs; pagination calls it separately.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[opened,search,kind,setContent])
 const read=async(item:ContextResourceDescriptorV1,sourceRef?:ContextSourceRefV1)=>{
  if(!opened)return
  const ticket=++detailRequest.current;setSelected(item);setContent(new SfProjectCopyText('/source_346ff60e6c7c51814d92ae38','读取中…'));setError('')
  try{const result=sourceRef?await readWorldOriginalEvidenceV1({scope:opened.scope,resourceKey:item.resourceKey,sourceRef,maxTokens:100000}):await readWorldResourceV1({scope:opened.scope,resourceKey:item.resourceKey,depth:'full',maxTokens:100000});if(ticket===detailRequest.current){setContent(result.content);setRefs('sourceRefs' in result?result.sourceRefs:item.sourceRefs)}}catch(c){if(ticket===detailRequest.current){setContent('');setError(preserveSfProjectMessage(c, String(c), "string"))}}
 }
 return <>
 <section className="lf-paper"><h3><SfProjectMessage id="/source_e404d5b689102ad376198b82" /></h3><p><SfProjectMessage id="/source_30154484df00a2a7c19484e2" /></p><div className="we-actions"><label><SfProjectMessage id="/source_70e365612bbfd9be5c730335" params={{p0: (<select aria-label={sfProjectCopy.text("/source_407072a7634d43b8db41c19e")} value={releaseId??''} onChange={e=>setReleaseId(Number(e.target.value)||null)}><option value=""><SfProjectMessage id="/source_06ad304222ebe25f17f302a0" /></option>{releases.map(r=><option key={r.id} value={r.id}><SfProjectMessage id="/source_cc6d4ea1e502c5fdddb707ad" params={{p0: (r.version), p1: (r.label)}} /></option>)}</select>)}} /></label>{onEdit&&<button className="lf-action" onClick={onEdit}><SfProjectMessage id="/source_01f6c6cf223ade3413be247c" /></button>}<button className="lf-action" onClick={onVersions}><SfProjectMessage id="/source_189597bdb495e20be3c39481" /></button></div>{!releases.length&&<p><SfProjectMessage id="/source_e4e66d24766eb78dcd78c6bd" /></p>}
 {opened&&<><p><SfProjectMessage id="/source_4b52757a242e057ede2abb64" params={{p0: (opened.description.identity.worldCode), p1: (opened.description.identity.releaseVersion), p2: (opened.description.identity.workTitle)}} /></p><details><summary><SfProjectMessage id="/source_62825fee1187529cf9d5cd0e" /></summary><p><SfProjectMessage id="/source_83322f690a30016c88195ef2" params={{p0: (<code>{opened.description.identity.releaseHash}</code>)}} /></p><p><SfProjectMessage id="/source_de17e2a44ad346d531ca84d2" params={{p0: (<code>{opened.description.sourceManifestHash}</code>)}} /></p></details><details open><summary><SfProjectMessage id="/source_3451bc98637e965aacd44d59" /></summary><div className="we-table-scroll"><table className="we-capabilities"><thead><tr><th><SfProjectMessage id="/source_f45c770a968ef0fdde518b8b" /></th><th><SfProjectMessage3 id="/source_c1ef0406bbcdc2c335c112d3" /></th><th><SfProjectMessage id="/source_e8c295dcabfaa917f9fb59e1" /></th><th><SfProjectMessage3 id="/source_d91004e5dddcc3c956e39b25" /></th><th><SfProjectMessage4 id="/source_81a94c80a57b05213ab735d0" /></th><th><SfProjectMessage3 id="/source_4ade93319dec35c842ab01f9" /></th><th><SfProjectMessage id="/source_01c47b74d0e5a51398775af0" /></th><th><SfProjectMessage id="/source_7a602e855e6db68b28d09c88" /></th></tr></thead><tbody>{opened.description.capabilities.map(c=><tr key={c.area}><td>{areas[c.area]}</td><td>{{selected:sfDisplayCopy.text("/source_7ecf1cde648680d2e477ad95"),'partial-selection':sfDisplayCopy.text("/source_32bcab90f6d1916ed19f8f98"),omitted:sfDisplayCopy.text("/source_61494e8916b18d7456cb3f26")}[c.selectionStatus]}</td><td>{{missing:sfDisplayCopy.text("/source_853b524b99987b681941c233"),partial:sfDisplayCopy.text("/source_932996720dc431681ee2cde7"),available:sfDisplayCopy.text("/source_4d99c976beb8827ecac5f423")}[c.status]}</td><td>{c.confirmedRowCount}</td><td>{c.candidateRowCount}</td><td>{c.conflictRowCount}</td><td>{c.omittedRowCount}</td><td>{c.originalEvidenceAvailable?<SfProjectMessage2 id="/source_51edc92bd94a4763f62d5aea" />:<SfProjectMessage2 id="/source_ca045cfe2bef5de0c565752d" />} · {c.queryableIndexAvailable?<SfProjectMessage2 id="/source_06a98557a6a65732617e1a86" />:<SfProjectMessage2 id="/source_9125007e02d7b801d9b24a82" />}</td></tr>)}</tbody></table></div><p><SfProjectMessage id="/source_8589867c8f1de7daac3f5666" /></p></details></>}
 </section>
 {error&&<p role="alert" className="we-error">{error}</p>}
 {narrativeAccess&&narrativePreview&&<Suspense fallback={<p><SfProjectMessage id="/source_8dae2d4d471b78b02e076996" /></p>}><NarrativeResourceBrowser key={narrativeAccess.reference.referenceHash} access={narrativeAccess}/></Suspense>}
 {opened&&<div className="we-outlet-grid"><section className="lf-paper"><h3><SfProjectMessage id="/source_fe84173a0bf875b5d3399d7a" /></h3><form onSubmit={e=>{e.preventDefault();setSearch(query)}}><label><SfProjectMessage id="/source_3247867a2d4ce63825497bdb" params={{p0: (<input aria-label={sfProjectCopy.text("/source_d95b3cdb07c915a4548f68b1")} value={query} onChange={e=>setQuery(e.target.value)}/>)}} /></label><label><SfProjectMessage id="/source_6be9e1bc5f64757578ab78d5" params={{p0: (<select value={kind} onChange={e=>setKind(e.target.value)}><option value=""><SfProjectMessage id="/source_267c4a7a86dd1849959b0724" /></option>{WORLD_RELEASE_RESOURCE_KINDS_V1.map(k=><option key={k} value={k}>{kinds[k]??k}</option>)}</select>)}} /></label><button className="lf-action" disabled={busy}><SfProjectMessage3 id="/source_b441e4478e34f038682f3267" /></button></form><div className="we-resource-list">{items.map(item=><button key={item.resourceKey} aria-current={selected?.resourceKey===item.resourceKey?'true':undefined} onClick={()=>void read(item)}>{resourceTitle(item)}<small>{kinds[item.kind]??item.kind} · {item.shortSummary}</small></button>)}</div>{!busy&&!items.length&&<p><SfProjectMessage id="/source_ce0f4c98140be409f8d9bb42" /></p>}{cursor&&<button className="lf-action" disabled={busy} onClick={()=>void load(cursor)}><SfProjectMessage id="/source_9eafd8bb1ae970d070f527e6" /></button>}</section><section className="lf-paper"><h3>{selected?resourceTitle(selected):<SfProjectMessage2 id="/source_9a84733cc9ab17067f6cb482" />}</h3>{selected?<><pre className="we-evidence">{readableContent(content)}</pre><details><summary><SfProjectMessage id="/source_a87b35346acc2a4d188df023" /></summary><pre className="we-evidence">{content}</pre></details><div className="we-actions">{refs.map((ref,index)=><button className="lf-action" key={index} onClick={()=>void read(selected,ref)}><SfProjectMessage id="/source_3ab473f3ffb089f8a1e0497a" params={{p0: (index+1)}} /></button>)}</div><details><summary><SfProjectMessage id="/source_2fa4557450ba93504fcbe97e" /></summary><pre className="we-evidence">{JSON.stringify({revision:selected.contentRevision,contentHash:selected.contentHash,sourceRefs:refs,relations:selected.relations},null,2)}</pre></details></>:<p><SfProjectMessage id="/source_c753669335ab0959fbfb713a" /></p>}</section></div>}
 </>
}
