import { getLang, useTranslation } from '../../i18n'

import { comicUiTextV1, comicFailureTextV1 } from '../../i18n/comic-ui'
import {useState} from 'react'
import type {ComicTargetSpecV1} from '../../lib/types'
import type {ComicPageGroup} from './studio-model'
import {renderComicPageSvgV1} from '../../lib/comic/renderers'
export default function ComicReader({groups,spec,assetUrls}:{groups:ComicPageGroup[];spec:ComicTargetSpecV1;assetUrls:Record<string,string>}) {
  useTranslation()

 const [index,setIndex]=useState(0);const i=Math.min(index,Math.max(0,groups.length-1)),g=groups[i]
 if(!g)return <section className="cp-planning"><h3>{comicUiTextV1(getLang(), 'msg_9f81bf71cf')}</h3><p>{comicUiTextV1(getLang(), 'msg_d2d74b5452')}</p></section>
 let svg='',error='';try{svg=renderComicPageSvgV1({locale:getLang(),page:g.page,panels:g.panels,targetSpec:spec,assetDataUrls:assetUrls,mode:'storyboard'})}catch(c){error=comicFailureTextV1(getLang(),c)}
 return <section className="cp-reader"><header><span>{comicUiTextV1(getLang(), 'msg_7cee4f78ff', { p0: String(spec.readingDirection==='rtl'?comicUiTextV1(getLang(), 'msg_0923e84f3a'):comicUiTextV1(getLang(), 'msg_3b0749d109')), p1: String(i+1), p2: String(groups.length) })}</span><div><button disabled={i===0} onClick={()=>setIndex(i-1)}>{comicUiTextV1(getLang(), 'msg_c9b9ae7a61')}</button><button disabled={i===groups.length-1} onClick={()=>setIndex(i+1)}>{comicUiTextV1(getLang(), 'msg_8a8542f696')}</button></div></header>{error?<p role="alert">{error}</p>:<div className="cp-reading-page" dangerouslySetInnerHTML={{__html:svg}}/>}</section>
}
