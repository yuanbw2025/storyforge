import { useExampleReader } from '../examples/useExampleReader'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from '../../i18n'
import type { LangCode } from '../../i18n/catalog'
import { motionUiTextV1 } from '../../i18n/motion-ui'
import { loadMotionShowcaseEdition } from '../../lib/motion-drama/showcase-editions'
import { ArrowUpRight, Clapperboard, Download, PackageCheck, Volume2, X } from 'lucide-react'
import executionPack from '../../../showcase/motion-drama/last-train-echo/seedance-execution-pack.md?raw'
import './motion-drama-showcase.css'

export const MOTION_DRAMA_SHOWCASE = {
  slug: 'last-train-echo',
  title: '末班车回声',
  genre: '都市悬疑 · 竖屏二维漫剧',
  scale: 'EP01 先导段 · 20 秒 · 2 镜',
  promise: '检票员从废弃车票里听见亡妹未说完的告别，而封闭三年的站台正在迎来一列不存在的末班车。',
  pack: executionPack,
} as const

function downloadPack(pack: string, locale: LangCode): void {
  const url = URL.createObjectURL(new Blob([pack], { type: 'text/markdown;charset=utf-8' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = motionUiTextV1(locale,'msg_ab7d746452',{p0:motionUiTextV1(locale,'msg_37d04cf739')})
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000)
}

export default function MotionDramaShowcase() {
  const {lang,t:common}=useTranslation()
  const [open, setOpen] = useState(false)
  const [edition,setEdition]=useState<{locale:LangCode; text?:string; error?:unknown}|null>(null)
  const [loadAttempt,setLoadAttempt]=useState(0)
  const close = useCallback(() => setOpen(false), [])
  useExampleReader(open, close)
  useEffect(()=>{
    if(!open || lang==='zh-CN')return
    let active=true
    setEdition(null)
    void loadMotionShowcaseEdition(lang).then(text=>{if(active)setEdition({locale:lang,text})}).catch(error=>{if(active)setEdition({locale:lang,error})})
    return()=>{active=false}
  },[open,lang,loadAttempt])
  const text=(key:Parameters<typeof motionUiTextV1>[1])=>motionUiTextV1(lang,key)
  const title=text('msg_37d04cf739'),genre=text('msg_4a44447cbf'),scale=text('msg_579f7ba84f')
  const currentEdition=edition?.locale===lang?edition:null
  const pack=lang==='zh-CN'?executionPack:currentEdition?.text

  return <section className="motion-showcase" data-testid="motion-drama-showcase" aria-labelledby="motion-showcase-title">
    <header className="motion-showcase-heading">
      <div><span>{text('msg_4465565cb7')}</span><h2 id="motion-showcase-title">{text('msg_3547f1b675')}</h2></div>
      <p>{text('msg_9497a7144f')}</p>
    </header>

    <article className="motion-showcase-feature">
      <div className="motion-showcase-board" aria-label={text('msg_2c2aa44d87')}>
        <div className="ticket"><span>{text('msg_8c5f923e41')}</span><i /><b>{text('msg_e543eacdfa')}</b></div>
        <div className="punch"><span>{text('msg_e75a6b80cb')}</span><i /><b>{text('msg_1b4b9e268f')}</b></div>
        <div className="train"><span>{text('msg_ab360f248a')}</span><i /><b>{text('msg_1016e37afd')}</b></div>
      </div>
      <div className="motion-showcase-copy">
        <span>{genre}</span>
        <h3>{motionUiTextV1(lang,'showcaseQuotedTitle',{title})}</h3>
        <p>{text('msg_1e59a65ff8')}</p>
        <small>{scale}<b />{text('msg_0194285cd2')}</small>
        <div className="motion-showcase-pipeline" aria-label={text('msg_56334e0fc8')}>
          <div><Clapperboard /><span><strong>{text('msg_2a6106bdc6')}</strong><em>{text('msg_8c51dec1e3')}</em></span></div>
          <div><PackageCheck /><span><strong>{text('msg_200add53b1')}</strong><em>{text('msg_51b44eba4e')}</em></span></div>
          <div><Volume2 /><span><strong>{text('msg_d04b5cbf49')}</strong><em>{text('msg_fd7f7094b9')}</em></span></div>
        </div>
        <button type="button" onClick={() => setOpen(true)} aria-label={text('msg_3c5f290852')}>{text('msg_42b3b999b3')}<ArrowUpRight /></button>
      </div>
    </article>

    <p className="motion-showcase-boundary">{text('msg_ca2c98db8b')}</p>

    {open && <div className="motion-showcase-modal" role="dialog" aria-modal="true" aria-labelledby="motion-showcase-reader-title" onMouseDown={event => { if (event.currentTarget === event.target) setOpen(false) }}>
      <article>
        <header><div><span>{genre}</span><h2 id="motion-showcase-reader-title">{motionUiTextV1(lang,'showcasePackHeading',{title})}</h2><small>{motionUiTextV1(lang,'showcaseScaleSample',{scale})}</small></div><div><button type="button" disabled={!pack} onClick={()=>{if(pack)downloadPack(pack,lang)}}><Download />{text('msg_6aa9c09687')}</button><button type="button" className="icon" aria-label={text('msg_c862d28326')} onClick={() => setOpen(false)}><X /></button></div></header>
        {pack?<pre>{pack}</pre>:currentEdition&&'error' in currentEdition?<div role="alert"><p>{text('showcaseLoadFailure')}</p><button type="button" onClick={()=>setLoadAttempt(value=>value+1)}>{common('common.retry')}</button></div>:<p role="status">{common('common.loading')}</p>}
      </article>
    </div>}
  </section>
}
