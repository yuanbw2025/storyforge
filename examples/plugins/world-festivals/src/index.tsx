import { useEffect,useState, useSyncExternalStore } from 'react'
import type {ExtensionContext,ExtensionRecord} from '@storyforge/plugin-sdk'
export default {activate(ctx:ExtensionContext){
 function Card({row,onSaved}:{row:ExtensionRecord;onSaved:(row:ExtensionRecord)=>void}){
    useSyncExternalStore(ctx.i18n.subscribe, ctx.i18n.getLocale, ctx.i18n.getLocale)
  const [item,setItem]=useState(row.payload as {name:string;summary:string;customs:string;season:string;layout:string}),[busy,setBusy]=useState(false),[error,setError]=useState('')
  async function save(){setBusy(true);try{onSaved(await ctx.data.put({key:row.key,schemaId:row.schemaId,payload:item,expectedRevision:row.revision}));setError('')}catch(e){setError(String(e))}finally{setBusy(false)}}
  return <article><h4>{(row.payload as {name:string}).name}</h4><p>{(row.payload as {summary:string}).summary}</p><details><summary>{ctx.i18n.text("/source_47d3ea5701de4a6ead7e8708")}</summary>{([['name',ctx.i18n.text("/source_549ae058bb32e82d11d71106")],['summary',ctx.i18n.text("/source_66b9be9744e788fa332e2006")],['customs',ctx.i18n.text("/source_33b1bd5657f3e08ca588b2ba")],['season',ctx.i18n.text("/source_fddc6844183853d8c1b11bcb")]] as const).map(([key,label])=><label key={key}>{label}<textarea aria-label={label} value={item[key]} disabled={busy} onChange={e=>setItem({...item,[key]:e.target.value})}/></label>)}<button disabled={busy} onClick={()=>void save()}>{ctx.i18n.text("/source_d3c06281a7afab9d27639373")}</button></details>{error&&<p role="alert">{error}</p>}<button disabled={busy||JSON.stringify(item)!==JSON.stringify(row.payload)} onClick={()=>ctx.world.publish('culture',[row.key])}>{ctx.i18n.text("/source_2920c255e2d6717948589975")}</button></article>
 }
 function Festivals(){
    useSyncExternalStore(ctx.i18n.subscribe, ctx.i18n.getLocale, ctx.i18n.getLocale)
const [rows,setRows]=useState<ExtensionRecord[]>([]),[error,setError]=useState('');useEffect(()=>{ctx.data.list('festival').then(setRows).catch(e=>setError(String(e)))},[]);return <section><h3>{ctx.i18n.text("/source_e7dc411e64876e32b48d448b")}</h3><p>{ctx.i18n.text("/source_dbf00805f00fc4d82a98a06a")}</p>{error&&<p role="alert">{error}</p>}{rows.map(row=><Card key={row.key} row={row} onSaved={saved=>setRows(values=>values.map(value=>value.key===saved.key?saved:value))}/>)}</section>}
 ctx.ui.registerView('festivals',Festivals)
}}
