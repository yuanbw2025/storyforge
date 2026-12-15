import { ProjectCopyMessage as SfProjectMessage, useProjectCopy } from "../../i18n/project-copy-react"
import { getLang, useTranslation } from '../../i18n'

import { comicUiTextV1, comicFailureTextV1, comicUiNoticeV1 } from '../../i18n/comic-ui'
import {useEffect,useState} from 'react'
import type {CreationReleaseV1,WorkspaceScope} from '../../lib/types'
import {listComicReleasesV1} from '../../lib/comic/release'
import {readComicReleaseBookV1} from '../../lib/comic/release-book'
import {renderComicArchiveV1,renderComicPageSvgV1,renderComicPdfV1,renderComicPrintHtmlV1,renderComicStoryboardTextV1} from '../../lib/comic/renderers'
export default function ComicReleaseHistory({scope,revision}:{scope:WorkspaceScope;revision:number}) {
  const { lang } = useTranslation()
  const copy = useProjectCopy()

 const [releases,setReleases]=useState<CreationReleaseV1[]>([]),[selected,setSelected]=useState<Awaited<ReturnType<typeof readComicReleaseBookV1>>|null>(null),[selectedId,setSelectedId]=useState<number|null>(null),[failure,setError]=useState<unknown>(''),[busy,setBusy]=useState(false)
  const error = comicFailureTextV1(getLang(), failure)
 useEffect(()=>{void listComicReleasesV1(scope).then(setReleases).catch(c=>setError(c))},[scope,revision])
 const download=(name:string,data:Blob)=>{const url=URL.createObjectURL(data);const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000)}
 const open=async(id:number)=>{setBusy(true);setError('');try{setSelected(await readComicReleaseBookV1(scope,id));setSelectedId(id)}catch(c){setError(c)}finally{setBusy(false)}}
 const archive=async(format:'png-zip'|'webp-zip'|'cbz')=>{
const ownedRequestLocale=getLang()
if(!selected)return;setBusy(true);setError('');try{download(comicUiTextV1(ownedRequestLocale, 'msg_addcf3a61a', { p0: String(selected.manifest.work.title), p1: String(releases.find(r=>r.id===selectedId)?.version), p2: String(format==='cbz'?'cbz':'zip') }),await renderComicArchiveV1({...selected.book,locale:ownedRequestLocale,format,mode:selected.mode}))}catch(c){setError(c)}finally{setBusy(false)}}
 const pdf = async () => {
   if (!selected) return
   setBusy(true)
   setError('')
   try { download(copy.text('/source_0b547cef24126c7472dc7cc6'), await renderComicPdfV1({ ...selected.book, mode: selected.mode, locale: lang })) }
   catch (error) { setError(error) }
   finally { setBusy(false) }
 }
 const print=async()=>{const locale=getLang();if(!selected)return;const win=window.open('','_blank');if(!win)return setError(comicUiNoticeV1('msg_0ae2c8f1a0'));setBusy(true);try{win.document.write(await renderComicPrintHtmlV1({...selected.book,locale,mode:selected.mode}));win.document.close();win.focus();win.print()}catch(c){win.close();setError(c)}finally{setBusy(false)}}
 return <section className="cp-planning cp-release-history"><h3>{comicUiTextV1(getLang(), 'msg_cbfe181351')}</h3><p>{comicUiTextV1(getLang(), 'msg_bfb6513759')}</p>{error&&<p role="alert">{error}</p>}{!releases.length&&<p>{comicUiTextV1(getLang(), 'msg_4c05e2f1a1')}</p>}<div className="comic-release-list">{releases.map(r=><article key={r.id}><strong><SfProjectMessage id="/source_cc6d4ea1e502c5fdddb707ad" params={{p0: (r.version), p1: (r.label)}} /></strong><small>{new Date(r.createdAt).toLocaleString(getLang())}</small><button disabled={busy} onClick={()=>void open(r.id!)}>{comicUiTextV1(getLang(), 'msg_96f7352d30', { p0: String(r.version) })}</button></article>)}</div>{selected&&<><h4>{comicUiTextV1(getLang(), 'msg_fdd0bf4b53', { p0: String(releases.find(r=>r.id===selectedId)?.version), p1: String(selected.manifest.tier==='visual'?comicUiTextV1(getLang(), 'msg_0c343679fe'):comicUiTextV1(getLang(), 'msg_c04d7ced31')) })}</h4><div className="comic-export-grid"><button disabled={busy} onClick={()=>download(comicUiTextV1(getLang(), 'msg_2dcc18e829'),new Blob([JSON.stringify(selected.manifest,null,2)],{type:'application/json'}))}>{comicUiTextV1(getLang(), 'msg_613fe1d1fd')}</button><button disabled={busy} onClick={()=>download(comicUiTextV1(getLang(), 'msg_7f4057c869'),new Blob([renderComicStoryboardTextV1({...selected.book,locale:getLang()})],{type:'text/markdown'}))}>{comicUiTextV1(getLang(), 'msg_3d2c15bfda')}</button>{(['png-zip','webp-zip','cbz'] as const).map(f=><button disabled={busy} key={f} onClick={()=>void archive(f)}>{comicUiTextV1(getLang(), 'msg_fa8d425413', { p0: String(f.toUpperCase()) })}</button>)}<button disabled={busy} onClick={() => void pdf()}><SfProjectMessage id="/source_78742f46a59500c21cbd4d0e" /></button><button disabled={busy} onClick={()=>void print()}>{comicUiTextV1(getLang(), 'msg_f0b7ec40a5')}</button></div><div className="cp-reader">{selected.book.pages.map(p=><div key={p.page.stableKey} dangerouslySetInnerHTML={{__html:renderComicPageSvgV1({...p,locale:getLang(),targetSpec:selected.book.targetSpec,mode:selected.mode})}}/>)}</div></>}</section>
}
