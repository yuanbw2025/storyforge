import { productProductionText } from '../../i18n/product-production'
import { ProjectCopyText as SfProjectCopyText2 } from "../../i18n/project-copy-value"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectMessageState as useSfProjectMessageState } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useLayoutEffect, useRef } from 'react'
import { useTranslation } from '../../i18n'
import maleSample from '../../assets/ttrpg/narration-qwen-uncle_fu-v1.wav'
import femaleSample from '../../assets/ttrpg/narration-qwen-serena-v1.wav'
import legacySample from '../../assets/ttrpg/narration-preview.wav'
import { applyTtrpgNarrationRateV1, saveTtrpgNarrationRateV1, saveTtrpgNarratorVoiceV1, TTRPG_NARRATION_RATES_V1,
  TTRPG_NARRATOR_VOICES_V1, useTtrpgNarrationRateV1, useTtrpgNarratorVoiceV1, type TtrpgNarratorVoiceV1 } from '../../lib/ttrpg/narration-listening-preferences'

const samples = { 'qwen.uncle_fu': maleSample, 'qwen.serena': femaleSample, 'melo.zh': legacySample }

/** A public fixed sample; playing it reveals no session text or private role. */
export default function TtrpgNarrationListeningSettings({ paused = false }: { paused?: boolean }) {
  const sfProjectCopy = useSfProjectCopy()
  const { lang } = useTranslation()

  const rate = useTtrpgNarrationRateV1(), audio = useRef<HTMLAudioElement | null>(null)
  const voice = useTtrpgNarratorVoiceV1()
  const [error, setError] = useSfProjectMessageState('')
  useLayoutEffect(() => { if (audio.current) applyTtrpgNarrationRateV1(audio.current, rate) }, [rate, voice, paused])
  useLayoutEffect(() => {
    const element = audio.current
    if (paused) element?.pause()
    return () => element?.pause()
  }, [voice, paused])
  useEffect(() => {
    const stop = () => audio.current?.pause()
    const hidden = () => { if (document.hidden) stop() }
    document.addEventListener('visibilitychange', hidden); window.addEventListener('pagehide', stop)
    return () => { stop(); document.removeEventListener('visibilitychange', hidden); window.removeEventListener('pagehide', stop) }
  }, [])
  return <section className="sf-open-table-card" data-testid="ttrpg-narration-listening-settings">
    <h3><SfProjectMessage id="/source_c87515ca6eaf866334fb8452" /></h3>
    <p>{productProductionText(lang, 'narrationSampleLanguage')} <SfProjectMessage id="/source_575fab55f10f9f5f7939ea39" /></p>
    <label><SfProjectMessage id="/source_ec689dfcba05f7af1d77f0b5" params={{p0: (<select aria-label={sfProjectCopy.text("/source_4b210c484e7145339d80fa00")} value={rate} onChange={event => {
      setError(saveTtrpgNarrationRateV1(Number(event.target.value)) ? '' : new SfProjectCopyText2("/source_e2a785e9c8d0a971812108d6", '浏览器暂不能保存设置，请检查存储权限。'))
    }}>{TTRPG_NARRATION_RATES_V1.map(value => <option key={value} value={value}><SfProjectMessage id="/source_d96971883872e0cfc78e9c94" params={{p0: (value.toFixed(2)), p1: (value === 0.9 ? getSfHelperCopy().text("/source_8ffd6a25b8ac23fd7d72b1f8") : value === 1 ? getSfHelperCopy().text("/source_aa8a7fc9d54771b917997210") : '')}} /></option>)}</select>)}} /></label>
    <label><SfProjectMessage id="/source_f74e0abc694c146412f2b007" params={{p0: (<select aria-label={sfProjectCopy.text("/source_d6d2b4a6c42f6aa26212827c")} value={voice} onChange={event => {
      audio.current?.pause()
      setError(saveTtrpgNarratorVoiceV1(event.target.value as TtrpgNarratorVoiceV1) ? '' : new SfProjectCopyText2("/source_e2a785e9c8d0a971812108d6", '浏览器暂不能保存设置，请检查存储权限。'))
    }}>{TTRPG_NARRATOR_VOICES_V1.map(value => <option key={value.id} value={value.id}>{value.label.formatNative(lang)} · {value.name}</option>)}</select>)}} /></label>
    <p><SfProjectMessage id="/source_cf6bb8e155b914939464b630" /></p>
    <audio key={voice} ref={audio} src={paused ? undefined : samples[voice]} controls preload="none" aria-label={sfProjectCopy.text("/source_103a4cce457bc1bc08bb485f")} onPlay={event => {
      if (paused) event.currentTarget.pause()
      else applyTtrpgNarrationRateV1(event.currentTarget, rate)
    }} onError={() => setError(new SfProjectCopyText("/source_a22c02ec4af16903fe62d67f", '试听暂不可用，仍可继续文字游玩。'))}/>
    {error && <p role="status">{error}</p>}
  </section>
}
