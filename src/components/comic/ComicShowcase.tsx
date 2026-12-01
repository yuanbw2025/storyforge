import { getLang, useTranslation } from '../../i18n'

import type { LangCode } from '../../i18n/catalog'
import { exportNativeComicShowcaseV1, renderNativeComicShowcaseSvgV1 } from '../../lib/comic/showcase-native'
import { comicUiTextV1, comicOwnedLabelV1, comicFailureTextV1 } from '../../i18n/comic-ui'
import { useExampleReader } from '../examples/useExampleReader'
import { useCallback } from 'react'
import { useState, type CSSProperties } from 'react'
import { ArrowUpRight, Images, Play, X } from 'lucide-react'
import rainPreview from '../../../showcase/comic/before-rain-stops/art/final/cover.png'
import flamePreview from '../../../showcase/comic/borrowed-flame/art/final/cover.png'
import gunPreview from '../../../showcase/comic/before-the-gun/art/final/cover.png'
import moonPreview from '../../../showcase/comic/moon-buys-bread/art/final/cover.png'
import './comic-showcase.css'
const files = import.meta.glob('../../../showcase/comic/*/art/final/{pages/*.png,*.pdf,*.cbz}', { query: '?url', import: 'default', eager: true }) as Record<string, string>

interface ShowcaseComic {
  slug: string
  title: string
  genre: string
  scale: string
  artDirection: string
  promise: string
  preview: string
  accent: string
}

export const COMIC_SHOWCASES: ShowcaseComic[] = [
  {
    slug: 'before-rain-stops',
    title: '雨停之前',
    genre: '近未来都市科幻',
    scale: '1 话 · 6 页 · 23 格',
    artDirection: '冷蓝雨城 / 暖金天光',
    promise: '下了十七年雨的城市里，一名夜班信使和男孩要决定是否把被隐藏的晴天还给所有人。',
    preview: rainPreview,
    accent: '#c68b3d',
  },
  {
    slug: 'borrowed-flame',
    title: '借火',
    genre: '城市民俗 · 手艺传承',
    scale: '1 话 · 5 页 · 20 格',
    artDirection: '砖红旧巷 / 炉火暖橙',
    promise: '老街最后一夜，年轻学徒必须从即将拆除的灶里借走一簇火，也把告别交还给街坊。',
    preview: flamePreview,
    accent: '#ba633e',
  },
  {
    slug: 'before-the-gun',
    title: '枪响以前',
    genre: '运动现实主义',
    scale: '1 话 · 5 页 · 21 格',
    artDirection: '黑白干刷 / 朱红信号',
    promise: '聋人短跑选手的起跑灯失灵，隔道对手叫停发令，六个人重新排出一条公平的起跑线。',
    preview: gunPreview,
    accent: '#b53c32',
  },
  {
    slug: 'moon-buys-bread',
    title: '凌晨四点，月亮来买面包',
    genre: '都市奇幻 · 夜班童话',
    scale: '1 话 · 5 页 · 21 格',
    artDirection: '深靛夜色 / 黄油金光',
    promise: '打烊前，面包师接到坠落的月亮；她们骑车穿过夜城，向每一个还醒着的人借光。',
    preview: moonPreview,
    accent: '#d39b44',
  },
]

function ShowcaseArtwork({id,url,title,locale}:{id:string;url:string;title:string;locale:LangCode}) {
  return locale==='zh-CN'?<img src={url} alt={title} loading="lazy" decoding="async"/>:<div className="native-comic-art" dangerouslySetInnerHTML={{__html:renderNativeComicShowcaseSvgV1({id,imageUrl:url,title,locale})}}/>
}

export default function ComicShowcase() {
  useTranslation()
  const motionShowcaseUrl = `${import.meta.env.BASE_URL}demo-assets/last-letter/index.html?lang=${encodeURIComponent(getLang())}`

  const [busy,setBusy]=useState(false),[failure,setFailure]=useState<unknown>('')
  const comics=COMIC_SHOWCASES.map(item=>({...item,title:comicOwnedLabelV1(getLang(),item.title),genre:comicOwnedLabelV1(getLang(),item.genre),scale:comicOwnedLabelV1(getLang(),item.scale),artDirection:comicOwnedLabelV1(getLang(),item.artDirection),promise:comicOwnedLabelV1(getLang(),item.promise)}))
  const [selectedSlug,setSelectedSlug]=useState<string|null>(null)
  const selected=comics.find(item=>item.slug===selectedSlug)
  const setSelected=(item:ShowcaseComic|null)=>{setFailure('');setSelectedSlug(item?.slug??null)}
  const close = useCallback(() => setSelectedSlug(null), [])
  useExampleReader(Boolean(selected), close)

  const downloadNative=async(format:'pdf'|'cbz')=>{
    if(!selected||busy)return
    const locale=getLang(),title=selected.title,slug=selected.slug
    const pages=[{id:slug+'/cover',imageUrl:selected.preview},...Object.entries(files).filter(([path])=>path.includes('/'+slug+'/art/final/pages/')).sort(([a],[b])=>a.localeCompare(b)).map(([path,imageUrl])=>({id:slug+'/'+path.split('/').pop()!.replace(/\.png$/,''),imageUrl}))]
    setBusy(true);setFailure('')
    try {const blob=await exportNativeComicShowcaseV1({title,locale,pages,format}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=slug+'-'+locale+'.'+format;link.click();setTimeout(()=>URL.revokeObjectURL(url),10000)}catch(error){setFailure(error)}finally{setBusy(false)}
  }

  return <section className="comic-showcase" data-testid="comic-showcase" aria-labelledby="comic-showcase-title">
    <header className="comic-showcase-heading">
      <div><span>{comicUiTextV1(getLang(), 'msg_ecb20106c1')}</span><h2 id="comic-showcase-title">{comicUiTextV1(getLang(), 'msg_fad83ad1d1')}</h2></div>
      <p>{comicUiTextV1(getLang(), 'msg_fdc7706fee')}</p>
    </header>
    <article className="comic-motion-showcase" aria-labelledby="comic-motion-title">
      <a className="comic-motion-poster" href={motionShowcaseUrl} target="_blank" rel="noopener noreferrer" aria-label={comicUiTextV1(getLang(), 'msg_877a8f4f38')}>
        <img src={`${import.meta.env.BASE_URL}demo-assets/last-letter/assets/portrait.webp`} alt={comicUiTextV1(getLang(), 'msg_617af730aa')} loading="lazy" decoding="async" />
        <span><Play size={20} aria-hidden="true" />{comicUiTextV1(getLang(), 'msg_0aeec6b5de')}</span>
      </a>
      <div className="comic-motion-copy">
        <small>{comicUiTextV1(getLang(), 'msg_0febef8601')}</small>
        <h3 id="comic-motion-title">{comicUiTextV1(getLang(), 'msg_d7612cd504')}</h3>
        <p>{comicUiTextV1(getLang(), 'msg_92a753c6ad')}</p>
        <a className="lf-action" href={motionShowcaseUrl} target="_blank" rel="noopener noreferrer">{comicUiTextV1(getLang(), 'msg_9732084b2d')}<ArrowUpRight size={16} aria-hidden="true" /></a>
        <small>{comicUiTextV1(getLang(), 'msg_78d413e83d')}</small>
        <p className="comic-motion-boundary">{comicUiTextV1(getLang(), 'msg_41a8365719')}</p>
      </div>
    </article>
    <div className="comic-showcase-grid">
      {comics.map((comic, index) => <article
        className="comic-showcase-card"
        key={comic.slug}
        style={{ '--comic-accent': comic.accent } as CSSProperties}
      >
        <button className="comic-showcase-poster" type="button" onClick={() => setSelected(comic)} aria-label={comicUiTextV1(getLang(), 'msg_9ed0fe1f26', { p0: String(comic.title) })}>
          <ShowcaseArtwork id={comic.slug+'/cover'} url={comic.preview} title={comicUiTextV1(getLang(), 'msg_30f65007f6', { p0: String(comic.title) })} locale={getLang()}/>
          <span>{String(index + 1).padStart(2, '0')}</span>
          <i><Images />{comicUiTextV1(getLang(), 'msg_3979157f7a')}</i>
        </button>
        <div className="comic-showcase-copy">
          <span>{comic.genre}</span><h3>{comic.title}</h3><p>{comic.promise}</p>
          <small>{comic.scale}<b />{comic.artDirection}</small>
          <button type="button" onClick={() => setSelected(comic)} aria-label={comicUiTextV1(getLang(), 'msg_2828701381', { p0: String(comic.title) })}>{comicUiTextV1(getLang(), 'msg_c705bd922a')}<ArrowUpRight /></button>
        </div>
      </article>)}
    </div>
    {selected && <div className="comic-showcase-modal" role="dialog" aria-modal="true" aria-labelledby="comic-reader-title" onMouseDown={event => { if (event.currentTarget === event.target) setSelected(null) }}>
      <article>
        <header><div><span>{selected.genre} · {selected.artDirection}</span><h2 id="comic-reader-title">{comicUiTextV1(getLang(), 'msg_24149440f6', { p0: String(selected.title) })}</h2><small>{comicUiTextV1(getLang(), 'msg_ad87432cf6', { p0: String(selected.scale) })}</small></div><button type="button" aria-label={comicUiTextV1(getLang(), 'msg_dbd6aa890e')} onClick={() => setSelected(null)}><X /></button></header>
        <div className="comic-showcase-reader"><nav aria-label={comicUiTextV1(getLang(), 'msg_9743951af2')}>{(['pdf','cbz'] as const).map(extension => getLang()==='zh-CN'?<a className="lf-action" key={extension} download href={files[`../../../showcase/comic/${selected.slug}/art/final/${selected.slug}.${extension}`]}>{comicUiTextV1(getLang(), 'msg_6eef973edd', { p0: String(extension.toUpperCase()) })}</a>:<button className="lf-action" key={extension} disabled={busy} onClick={()=>void downloadNative(extension)}>{comicUiTextV1(getLang(), 'msg_6eef973edd', { p0: String(extension.toUpperCase()) })}</button>)}</nav>{busy&&<p role="status">{comicUiTextV1(getLang(),'showcaseExporting')}</p>}{failure!==''&&<p role="alert">{comicFailureTextV1(getLang(),failure)}</p>}{Object.entries(files).filter(([path]) => path.includes(`/${selected.slug}/art/final/pages/`)).sort(([a],[b]) => a.localeCompare(b)).map(([path,url],index) => <figure key={path}><ShowcaseArtwork id={selected.slug+'/'+path.split('/').pop()!.replace(/\.png$/,'')} url={url} title={comicUiTextV1(getLang(), 'msg_c125d787f4', { p0: String(selected.title), p1: String(index+1) })} locale={getLang()}/><figcaption>{comicUiTextV1(getLang(), 'msg_548f02eaf5', { p0: String(index+1) })}</figcaption></figure>)}</div>
      </article>
    </div>}
  </section>
}
