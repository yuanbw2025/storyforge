import { getLang, useTranslation } from '../../i18n'
import type { LangCode } from '../../i18n/catalog'
import { loadScreenplayEditionV1 } from '../../lib/examples/screenplay-editions'
import { screenplayUiTextV1, screenplayOwnedLabelV1, screenplayFailureTextV1 } from '../../i18n/screenplay-ui'
import { useExampleReader } from '../examples/useExampleReader'
import { useCallback, useEffect } from 'react'
import { useState, type CSSProperties } from 'react'
import { ArrowRight, Download, X } from 'lucide-react'
import nightFountain from '../../../showcase/screenplay/night-last-stop/night-last-stop-final.fountain?raw'
import refundFountain from '../../../showcase/screenplay/seven-minute-refund/seven-minute-refund-final.fountain?raw'
import murderFountain from '../../../showcase/screenplay/one-tael-murder/one-tael-murder-final.fountain?raw'
import tableFountain from '../../../showcase/screenplay/table-zero/table-zero-final.fountain?raw'
import './screenplay-showcase.css'

interface ShowcaseScreenplay {
  slug: string
  title: string
  genre: string
  format: string
  scale: string
  promise: string
  fountain: string
  accent: string
}

export const SCREENPLAY_SHOWCASES: ShowcaseScreenplay[] = [
  {
    slug: 'night-last-stop',
    title: '夜班末站',
    genre: '现实主义都市悬疑',
    format: '25 分钟单集 / 短片',
    scale: '8 场 · 373 行 Fountain',
    promise: '末班车调度员接到死者来电，必须在全线断电前证明电话来自十年前，而不是今晚。',
    fountain: nightFountain,
    accent: '#536d7a',
  },
  {
    slug: 'seven-minute-refund',
    title: '七分钟退款',
    genre: '都市科技悬疑',
    format: '8 集竖屏短剧',
    scale: '前钩子 + 集尾反转',
    promise: '退款审核员收到失踪弟弟发来的工单，附件显示同事将在七分钟后死亡。',
    fountain: refundFountain,
    accent: '#9b523c',
  },
  {
    slug: 'one-tael-murder',
    title: '一两银子的谋杀',
    genre: '古装悬疑轻喜',
    format: '6 集连续短剧',
    scale: '低成本实拍 · 完整闭环',
    promise: '掌柜从迎亲账里多出的一两银子，追到一桩假婚和十二名失踪女子的共同账本。',
    fountain: murderFountain,
    accent: '#987137',
  },
  {
    slug: 'table-zero',
    title: '婚礼第零桌',
    genre: '现代群像喜剧',
    format: '15 分钟短片',
    scale: '12 场 · 群像对白',
    promise: '五名临时亲友的角色卡误上婚礼大屏，所有人必须当众决定还要不要继续扮演。',
    fountain: tableFountain,
    accent: '#a6615b',
  },
]

function downloadFountain(screenplay: ShowcaseScreenplay): void {
  const url = URL.createObjectURL(new Blob([screenplay.fountain], { type: 'text/plain;charset=utf-8' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `${screenplay.title}.fountain`
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000)
}

export default function ScreenplayShowcase() {
  const { lang } = useTranslation()
  const [edition, setEdition] = useState<{ locale: LangCode; sources: Record<string, string>; error?: unknown }>({ locale: 'zh-CN', sources: {} })
  useEffect(() => {
    if (lang === 'zh-CN') return
    let current = true
    void Promise.all(SCREENPLAY_SHOWCASES.map(async item => [item.slug, await loadScreenplayEditionV1(item.slug, lang, 'screenplay.fountain')] as const))
      .then(rows => { if (current) setEdition({ locale: lang, sources: Object.fromEntries(rows) }) })
      .catch(error => { if (current) setEdition({ locale: lang, sources: {}, error }) })
    return () => { current = false }
  }, [lang])
  const loaded = lang === 'zh-CN' || edition.locale === lang && !edition.error
  const screenplays = SCREENPLAY_SHOWCASES.map(item => ({ ...item,
    title: screenplayOwnedLabelV1(lang, item.title), genre: screenplayOwnedLabelV1(lang, item.genre), format: screenplayOwnedLabelV1(lang, item.format),
    scale: screenplayOwnedLabelV1(lang, item.scale), promise: screenplayOwnedLabelV1(lang, item.promise),
    fountain: lang === 'zh-CN' ? item.fountain : loaded ? edition.sources[item.slug] : '',
  }))
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null)
  const selected = screenplays.find(item => item.slug === selectedSlug)
  const setSelected = (item: ShowcaseScreenplay | null) => setSelectedSlug(item?.slug ?? null)
  const close = useCallback(() => setSelectedSlug(null), [])
  useExampleReader(Boolean(selectedSlug), close)

  return <section className="screenplay-showcase" data-testid="screenplay-showcase" aria-labelledby="screenplay-showcase-title">
    <header className="screenplay-showcase-heading">
      <div><span>{screenplayUiTextV1(getLang(), 'producedInStoryForge')}</span><h2 id="screenplay-showcase-title">{screenplayUiTextV1(getLang(), 'msg_fd4e7b75ff')}</h2></div>
      <p>{screenplayUiTextV1(getLang(), 'msg_a9893f0352')}</p>
    </header>
    <div className="screenplay-showcase-grid">
      {screenplays.map((screenplay, index) => <article
        className="screenplay-showcase-card"
        key={screenplay.slug}
        style={{ '--screenplay-accent': screenplay.accent } as CSSProperties}
      >
        <div className="screenplay-showcase-visual">
          <strong>{screenplay.title}</strong>
          <span>{String(index + 1).padStart(2, '0')} / 04</span>
        </div>
        <div className="screenplay-showcase-copy">
          <span>{screenplay.genre}</span>
          <h3>{screenplay.title}</h3>
          <p>{screenplay.promise}</p>
          <small>{screenplay.format}<b />{screenplay.scale}</small>
        </div>
        <button type="button" onClick={() => setSelected(screenplay)} aria-label={screenplayUiTextV1(getLang(), 'msg_fc501a3206', { p0: String(screenplay.title) })}>{screenplayUiTextV1(getLang(), 'msg_bf4cdad8c8')}<ArrowRight /></button>
      </article>)}
    </div>
    {selected && <div className="screenplay-showcase-modal" role="dialog" aria-modal="true" aria-labelledby="screenplay-reader-title" onMouseDown={event => { if (event.currentTarget === event.target) setSelected(null) }}>
      <article>
        <header>
          <div><span>{selected.genre} · {selected.format}</span><h2 id="screenplay-reader-title">{selected.title}</h2><small>{selected.scale}</small></div>
          <div><button type="button" disabled={!loaded} onClick={() => downloadFountain(selected)}><Download />{screenplayUiTextV1(getLang(), 'msg_be2587a89f')}</button><button type="button" className="icon" aria-label={screenplayUiTextV1(getLang(), 'msg_660747ede0')} onClick={() => setSelected(null)}><X /></button></div>
        </header>
        <div className="screenplay-showcase-reader">

          {loaded ? <pre>{selected.fountain}</pre> : <p role="status">{edition.locale === lang && edition.error ? screenplayFailureTextV1(lang, edition.error) : screenplayUiTextV1(lang, 'msg_c4c8fce516')}</p>}
        </div>
      </article>
    </div>}
  </section>
}
