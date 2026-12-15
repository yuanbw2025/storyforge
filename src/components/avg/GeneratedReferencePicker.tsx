import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useRef, useState } from 'react'
import type { WorkspaceScope } from '../../lib/types'
import { listAvgGeneratedReferenceImagesV1, prepareAvgGeneratedReferenceImageV1,prepareAvgGeneratedReferenceImageV2 } from '../../lib/avg/media-generated-reference'
import MediaAssetPreview from './MediaAssetPreview'

export type GeneratedReferenceSelection = Awaited<ReturnType<typeof prepareAvgGeneratedReferenceImageV1>>
type Selection2=Awaited<ReturnType<typeof prepareAvgGeneratedReferenceImageV2>>
type Prepared={version:1;value:GeneratedReferenceSelection}|{version:2;value:Selection2}
type Page = Awaited<ReturnType<typeof listAvgGeneratedReferenceImagesV1>>

type Props={scope:WorkspaceScope;disabled:boolean;visible:boolean;refreshKey:string;onAction:(action:()=>Promise<void>)=>Promise<void>}&(
  {version?:1;onSelect:(selected:GeneratedReferenceSelection|null)=>void}|{version:2;onSelect:(selected:Selection2|null)=>void})
export default function GeneratedReferencePicker(props:Props){
  const sfProjectCopy = useSfProjectCopy()

  const {scope,disabled,visible,refreshKey,onAction,onSelect}=props
  const [items,setItems]=useState<Page['items']>([]),[cursor,setCursor]=useState<number|null>(null),[choiceId,setChoiceId]=useState('')
  const [prepared,setPrepared]=useState<Prepared|null>(null),[observed,setObserved]=useState(''),[error,setError]=useSfProjectMessageState('')
  const request=useRef({generation:0})
  useEffect(()=>{setObserved('')},[visible])
  useEffect(()=>{
    const state=request.current,token=++state.generation
    setItems([]);setCursor(null);setChoiceId('');setPrepared(null);setObserved('');setError('')
    void listAvgGeneratedReferenceImagesV1(scope).then(page=>{if(token===state.generation){setItems(page.items);setCursor(page.nextCursor)}})
      .catch(cause=>{if(token===state.generation)setError(preserveSfProjectMessage(cause, String(cause), "string"))})
    return()=>{state.generation++}
  },[scope, refreshKey, props.version, setError])
  return <section aria-label={sfProjectCopy.text("/source_efd976e56d3cecbeea7c5165")}><p><SfProjectMessage id="/source_5b2291a6f10b49e35563c56d" /></p>
    {error&&<p role="alert">{error}</p>}
    <label><SfProjectMessage id="/source_372be78b83c0afa0f9274443" params={{p0: (<select value={choiceId} disabled={disabled} onChange={event=>{request.current.generation++;setChoiceId(event.target.value);setPrepared(null);setObserved('');onSelect(null)}}>
      <option value=""><SfProjectMessage3 id="/source_fee1e44469747a3414d3adcc" /></option>{items.map(item=><option key={item.choiceId} value={item.choiceId} disabled={item.tooLarge}>{item.name}{item.tooLarge?<SfProjectMessage2 id="/source_5ee5877929cde229f3c9eaea" />:''}</option>)}
    </select>)}} /></label>
    {cursor&&<button className="lf-action" disabled={disabled} onClick={()=>void onAction(async()=>{
      const token=++request.current.generation,page=await listAvgGeneratedReferenceImagesV1(scope,cursor)
      if(token===request.current.generation){setItems(old=>[...old,...page.items]);setCursor(page.nextCursor)}
    })}><SfProjectMessage id="/source_6fa275da09bc8674333007fb" /></button>}
    <button className="lf-action" disabled={disabled||!choiceId} onClick={()=>void onAction(async()=>{
      const token=++request.current.generation,value:Prepared=props.version===2?{version:2,value:await prepareAvgGeneratedReferenceImageV2({scope,choiceId:Number(choiceId)})}:{version:1,value:await prepareAvgGeneratedReferenceImageV1({scope,choiceId:Number(choiceId)})}
      if(token===request.current.generation){setPrepared(value);setObserved('')}
    })}><SfProjectMessage id="/source_aa077214993c9c27bc3f526f" /></button>
    {prepared&&<><div>{visible&&<MediaAssetPreview key={`${scope.projectId}:${scope.workId}:${prepared.value.asset.contentHash}:${prepared.value.source.choice.authorReceiptHash}`} scope={scope} asset={prepared.value.asset} generatedSource={prepared.value.source} onObserved={()=>setObserved(prepared.value.asset.contentHash)}/>}</div>
      <button className="lf-action" disabled={disabled||observed!==prepared.value.asset.contentHash} onClick={()=>{if(props.version===2&&prepared.version===2)props.onSelect(prepared.value);else if(props.version!==2&&prepared.version===1)props.onSelect(prepared.value)}}><SfProjectMessage id="/source_041fe102c45c1bf65bc9c979" /></button></>}
  </section>
}
