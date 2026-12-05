import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import type {useChatVoice} from './useChatVoice'

export default function ChatVoiceControls({voice, profiles}: {
  voice: ReturnType<typeof useChatVoice>; profiles: readonly {participantKey: string; name: string}[]
}) {
  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const phase = voice.state.phase
  return <details className="chat-media-details" data-testid="chat-voice-controls"><summary aria-live="polite"><SfProjectMessage id="/source_6b78b7bc73c37af2db767ba5" params={{p0: (voice.error ? getSfHelperCopy().text("/source_813bc3ffa17326038fb00d9f") : phase !== 'idle' ? getSfHelperCopy().text("/source_d07f3d94321f86589077ab80") : voice.transcript ? getSfHelperCopy().text("/source_18c5488b9aad91e5bb23e91c") : '')}} /></summary>
    <div className="chat-media-gallery space-y-3" aria-label={sfProjectCopy.text("/source_14b44301be15d65cc18951ee")}>
      <p><SfProjectMessage id="/source_138b9489dfb170c898af3288" /></p>
      {voice.error && <p role="alert">{voice.error}</p>}
      {voice.preferencesError && <p role="status">{voice.preferencesError}</p>}
      {phase === 'idle' && !voice.transcript && <button type="button" className="lf-action" disabled={!voice.available} onClick={voice.listen}><SfProjectMessage id="/source_f06fed97ffcca4269ba53df1" /></button>}
      {phase === 'requesting' && <p role="status"><SfProjectMessage id="/source_d3181d911a1d80f2fb386728" /></p>}
      {phase === 'listening' && <><p role="status"><SfProjectMessage id="/source_5411790dd826c2f72c598b48" params={{p0: (voice.state.preview)}} /></p><button type="button" className="lf-action" onClick={voice.finish}><SfProjectMessage id="/source_09f8bcbc61a44eec34bcc1d2" /></button></>}
      {phase === 'transcribing' && <p role="status"><SfProjectMessage id="/source_5271458fab70ba6ef4f88777" /></p>}
      {phase === 'preparing' && <p role="status"><SfProjectMessage id="/source_c8cf8d412e8bb54bb297d5da" /></p>}
      {phase === 'speaking' && <button type="button" className="lf-action" onClick={voice.state.paused ? voice.resume : voice.pause}>{voice.state.paused ? <SfProjectMessage2 id="/source_0ca4b4e462da73671af4a8cd" /> : <SfProjectMessage2 id="/source_ecb5b5e94544ab60790c5117" />}</button>}
      {phase !== 'idle' && <button type="button" className="lf-action" onClick={voice.stop}>{phase === 'speaking' || phase === 'preparing' ? <SfProjectMessage3 id="/source_7bc083b57d3012281a47ecc5" /> : <SfProjectMessage2 id="/source_c6cbc442e328ba8559860a75" />}</button>}
      {voice.transcript && <div><label className="block"><SfProjectMessage id="/source_496c3bcb4d2d4d674824ca17" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_7cc3856393a0686bc8a22230")} readOnly value={voice.transcript} rows={3} className="w-full rounded border border-border p-2"/>)}} /></label>
        <div className="flex flex-wrap gap-2"><button type="button" className="lf-action" disabled={!voice.available} onClick={voice.confirmTranscript}><SfProjectMessage id="/source_1f8838263f8a7f189b6dfe02" /></button><button type="button" className="lf-action" onClick={voice.stop}><SfProjectMessage id="/source_264032771089d73eb259d4d6" /></button></div></div>}
      <label className="block"><SfProjectMessage id="/source_06fff238278c1e911ca49f4b" params={{p0: (<input aria-label={sfProjectCopy.text("/source_bdbcee4aca40ec912d211f1c")} type="range" min={0} max={1} step={.05} value={voice.volume} onChange={event => voice.setVolume(Number(event.target.value))}/>)}} /></label>
      <details><summary><SfProjectMessage id="/source_6f7cbaa06030677248d78643" /></summary><p><SfProjectMessage id="/source_186e50481240a344b127c9af" /></p>{profiles.map(profile => <label key={profile.participantKey} className="block">{profile.name}<select className="w-full min-w-0" disabled={!voice.available} aria-label={sfProjectCopy2.text("/source_bdc697b7dd2e2d9ac81d8f4a", {p0: (`${(profile.name)}`)})} value={voice.voiceFor(profile.participantKey)} onChange={event => voice.setVoice(profile.participantKey, event.target.value)}>
        <option value=""><SfProjectMessage id="/source_a270cc1e7c17356afb7e0738" /></option>{voice.voices.map(item => <option key={item.voiceURI} value={item.voiceURI}>{item.name} · {item.lang}{item.localService ? '' : <SfProjectMessage2 id="/source_a258c53991fab3c1077f30d1" />}</option>)}
        {voice.voiceFor(profile.participantKey) && !voice.voices.some(item => item.voiceURI === voice.voiceFor(profile.participantKey)) && <option value={voice.voiceFor(profile.participantKey)}><SfProjectMessage id="/source_31c4062805fc2ce831fb0f9e" /></option>}
      </select></label>)}</details>
    </div>
  </details>
}
