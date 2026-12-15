import originals from '../examples/originals.json'
import { useExampleReader } from '../examples/useExampleReader'
import { useCallback, useState } from 'react'
import { useTranslation } from '../../i18n'
import type { LangCode } from '../../i18n/catalog'
import { motionUiTextV1 } from '../../i18n/motion-ui'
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
  anchor.download = motionUiTextV1(locale,'msg_ab7d746452',{p0: MOTION_DRAMA_SHOWCASE.title})
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000)
}

export default function MotionDramaShowcase() {
  const { lang } = useTranslation()
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  useExampleReader(open, close)
  const text=(key:Parameters<typeof motionUiTextV1>[1])=>motionUiTextV1(lang,key)
  const { title, genre, scale, promise, pack } = MOTION_DRAMA_SHOWCASE

  return <section className="motion-showcase" data-testid="motion-drama-showcase" aria-labelledby="motion-showcase-title">
    <header className="motion-showcase-heading">
      <div><span>{text('msg_4465565cb7')}</span><h2 id="motion-showcase-title">{text('msg_3547f1b675')}</h2></div>
      <p>{motionUiTextV1(lang, 'msg_9497a7144f', { p0: title })}</p>
    </header>

    <article className="motion-showcase-feature">
      <div className="motion-showcase-board" aria-label={motionUiTextV1(lang, 'msg_2c2aa44d87', { p0: title })}>
        <div className="ticket"><span>{text('msg_8c5f923e41')}</span><i /><b>{originals.shots[0]}</b></div>
        <div className="punch"><span>{text('msg_e75a6b80cb')}</span><i /><b>{originals.shots[1]}</b></div>
        <div className="train"><span>{text('msg_ab360f248a')}</span><i /><b>{originals.shots[2]}</b></div>
      </div>
      <div className="motion-showcase-copy">
        <span>{genre}</span>
        <h3>{motionUiTextV1(lang,'showcaseQuotedTitle',{title})}</h3>
        <p>{promise}</p>
        <small>{scale}<b />{text('msg_0194285cd2')}</small>
        <div className="motion-showcase-pipeline" aria-label={text('msg_56334e0fc8')}>
          <div><Clapperboard /><span><strong>{text('msg_2a6106bdc6')}</strong><em>{text('msg_8c51dec1e3')}</em></span></div>
          <div><PackageCheck /><span><strong>{text('msg_200add53b1')}</strong><em>{text('msg_51b44eba4e')}</em></span></div>
          <div><Volume2 /><span><strong>{text('msg_d04b5cbf49')}</strong><em>{text('msg_fd7f7094b9')}</em></span></div>
        </div>
        <button type="button" onClick={() => setOpen(true)} aria-label={motionUiTextV1(lang, 'msg_3c5f290852', { p0: title })}>{text('msg_42b3b999b3')}<ArrowUpRight /></button>
      </div>
    </article>

    <p className="motion-showcase-boundary">{text('msg_ca2c98db8b')}</p>

    {open && <div className="motion-showcase-modal" role="dialog" aria-modal="true" aria-labelledby="motion-showcase-reader-title" onMouseDown={event => { if (event.currentTarget === event.target) setOpen(false) }}>
      <article>
        <header><div><span>{genre}</span><h2 id="motion-showcase-reader-title">{motionUiTextV1(lang,'showcasePackHeading',{title})}</h2><small>{motionUiTextV1(lang,'showcaseScaleSample',{scale})}</small></div><div><button type="button" onClick={() => downloadPack(pack, lang)}><Download />{text('msg_6aa9c09687')}</button><button type="button" className="icon" aria-label={text('msg_c862d28326')} onClick={() => setOpen(false)}><X /></button></div></header>
        <pre>{pack}</pre>
      </article>
    </div>}
  </section>
}
