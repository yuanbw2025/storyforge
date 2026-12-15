import { IS_SHOWCASE } from '../../lib/showcase/policy'
import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { useCompanionStore } from '../../stores/companion'
import { VoiceErrorV1, voiceFailureCauseV1 } from '../../i18n/voice-errors'
import { useTranslation } from '../../i18n'
import { masterUITranslator } from '../../i18n/master-ui'
import { formatNumber } from '../../i18n/format'
import MasterFailure from './MasterFailure'
import type { VoiceService } from '../../lib/longform-voice/contract'

export default function CompanionSettings({ onClose }: { onClose: () => void }) {
  const { preferences, update, storageError, storageErrorCause } = useCompanionStore()
  const { lang } = useTranslation(), t = masterUITranslator(lang)
  const dialog = useRef<HTMLDialogElement>(null)
  const portraitInput = useRef<HTMLInputElement>(null)
  const alive = useRef(true)
  const [error, setError] = useState<{ cause: unknown } | null>(null)
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [checkingDevices, setCheckingDevices] = useState(false)
  useEffect(() => {
    alive.current = true
    dialog.current?.showModal()
    const sync = () => setVoices(window.speechSynthesis?.getVoices() ?? [])
    sync()
    window.speechSynthesis?.addEventListener('voiceschanged', sync)
    return () => { alive.current = false; window.speechSynthesis?.removeEventListener('voiceschanged', sync) }
  }, [])
  async function discoverDevices() {
    setCheckingDevices(true)
    setError(null)
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new VoiceErrorV1('deviceAccessUnsupported')
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      stream.getTracks().forEach((track) => track.stop())
      const available = await navigator.mediaDevices.enumerateDevices()
      if (alive.current) setDevices(available)
    } catch (cause) { if (alive.current) setError({ cause: voiceFailureCauseV1(cause) }) }
    finally { if (alive.current) setCheckingDevices(false) }
  }
  async function chooseOutput() {
    try {
      const media = navigator.mediaDevices as MediaDevices & { selectAudioOutput?: () => Promise<MediaDeviceInfo> }
      if (!media?.selectAudioOutput) throw new VoiceErrorV1('outputSelectionUnsupported')
      const device = await media.selectAudioOutput()
      if (alive.current) {
        setDevices((value) => [...value.filter((item) => item.deviceId !== device.deviceId), device])
        update({ outputDeviceId: device.deviceId })
      }
    } catch (cause) { if (alive.current) setError({ cause: voiceFailureCauseV1(cause) }) }
  }
  async function choosePortrait(file: File | undefined) {
    if (!file) return
    setError(null)
    try {
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024) throw new VoiceErrorV1('portraitTypeSize')
      const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result))
        reader.onerror = () => reject(new VoiceErrorV1('portraitRead'))
        reader.readAsDataURL(file)
      })
      const picture = new Image()
      picture.src = data
      await picture.decode()
      if (picture.width > 4096 || picture.height > 4096) throw new VoiceErrorV1('portraitDimensions')
      if (alive.current) update({ portrait: data })
    } catch (cause) { if (alive.current) setError({ cause: voiceFailureCauseV1(cause) }) }
  }
  const serviceFields = (kind: 'input' | 'output') => {
    if (IS_SHOWCASE) return <p>{t('companionShowcaseHelp')}</p>
    const config = preferences[kind]
    const label = kind === 'input' ? t('companionRecognition') : t('companionSynthesis')
    const change = (key: keyof VoiceService, value: string) => update({ [kind]: { ...config, [key]: value } })
    return (
      <div className="companion-service-fields">
        <label>{t('companionServiceAddress', { kind: label })}
          <input value={config.baseUrl} onChange={(e) => change('baseUrl', e.target.value)} placeholder={t('companionServiceAddressPlaceholder')} autoComplete="off" />
        </label>
        <label>{t('companionServiceModel', { kind: label })}<input value={config.model} onChange={(e) => change('model', e.target.value)} placeholder={t('companionModelPlaceholder')} /></label>
        {kind === 'output' && <label>{t('companionVoiceId')}<input value={config.voice} onChange={(e) => change('voice', e.target.value)} placeholder={t('companionVoicePlaceholder')} /></label>}
        <label>{t('companionServiceKey', { kind: label })}
          <input type="password" value={config.apiKey} onChange={(e) => change('apiKey', e.target.value)} autoComplete="new-password" />
        </label>
      </div>
    )
  }
  return (
    <dialog ref={dialog} className="companion-settings" aria-labelledby="companion-settings-title" onCancel={(e) => { e.preventDefault(); onClose() }}>
      <header>
        <div><h2 id="companion-settings-title">{t('companionSettingsTitle')}</h2><p>{t('companionSettingsHelp')}</p></div>
        <button type="button" onClick={onClose} aria-label={t('companionSettingsClose')} autoFocus><X size={18} /></button>
      </header>
      <div className="companion-settings-body">
        <fieldset>
          <legend>{t('companionMode')}</legend>
          <label className="companion-check"><input type="checkbox" checked={preferences.visible} onChange={(e) => update({ visible: e.target.checked })} />{t('companionShowPortrait')}</label>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => portraitInput.current?.click()}>{t('companionChangePortrait')}</button>
            <input ref={portraitInput} className="sr-only" aria-label={t('companionChoosePortrait')} type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => { void choosePortrait(e.target.files?.[0]); e.target.value = '' }} />
            {preferences.portrait && <button type="button" onClick={() => update({ portrait: '' })}>{t('companionRestorePortrait')}</button>}
          </div>
          <p>{t('companionPortraitHelp')}</p>
        </fieldset>
        <fieldset>
          <legend>{t('companionListenToYou')}</legend>
          <label>{t('companionInputMode')}<select value={preferences.inputMode} onChange={(e) => update({ inputMode: e.target.value as 'browser' | 'service' })}>
            <option value="browser">{t('companionBrowserInput')}</option><option value="service">{t('companionServiceInput')}</option>
          </select></label>
          {preferences.inputMode === 'browser' ? <p>{t('companionBrowserInputHelp')}</p> : <>
            {serviceFields('input')}
            <label>{t('companionMicrophone')}<select value={preferences.inputDeviceId} onChange={(e) => update({ inputDeviceId: e.target.value })}>
              <option value="">{t('companionDefaultMicrophone')}</option>
              {preferences.inputDeviceId && !devices.some((d) => d.deviceId === preferences.inputDeviceId) && <option value={preferences.inputDeviceId}>{t('companionPreviousMicrophone')}</option>}
              {devices.filter((d) => d.kind === 'audioinput' && d.deviceId).map((d, i) => <option key={d.deviceId} value={d.deviceId}>{d.label || t('companionMicrophoneIndex', { index: formatNumber(lang, i + 1) })}</option>)}
            </select></label>
            <button type="button" disabled={checkingDevices} onClick={() => void discoverDevices()}>{checkingDevices ? t('companionWaitingPermission') : t('companionRefreshMicrophones')}</button>
            <p>{t('companionRecordingHelp')}</p>
          </>}
          <p>{t('companionTranscriptHelp')}</p>
        </fieldset>
        <fieldset>
          <legend>{t('companionListenToAssistant')}</legend>
          <label>{t('companionOutputMode')}<select value={preferences.outputMode} onChange={(e) => update({ outputMode: e.target.value as 'browser' | 'service' })}>
            <option value="browser">{t('companionBrowserOutput')}</option><option value="service">{t('companionServiceOutput')}</option>
          </select></label>
          {preferences.outputMode === 'browser' ? <>
            <label>{t('companionBrowserVoice')}<select value={preferences.browserVoice} onChange={(e) => update({ browserVoice: e.target.value })}>
              <option value="">{t('companionDefaultVoice')}</option>
              {preferences.browserVoice && !voices.some((v) => v.voiceURI === preferences.browserVoice) && <option value={preferences.browserVoice}>{t('companionVoiceUnavailable')}</option>}
              {[...voices].sort((a, b) => Number(b.lang.startsWith(lang.split('-')[0])) - Number(a.lang.startsWith(lang.split('-')[0]))).map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name} · {v.lang}{v.localService ? t('companionVoiceLocal') : t('companionVoiceOnline')}</option>)}
            </select></label>
            <p>{t('companionBrowserOutputHelp')}</p>
          </> : <>
            {serviceFields('output')}
            <label>{t('companionOutputDevice')}<select value={preferences.outputDeviceId} onChange={(e) => update({ outputDeviceId: e.target.value })}>
              <option value="">{t('companionDefaultOutput')}</option>
              {preferences.outputDeviceId && !devices.some((d) => d.deviceId === preferences.outputDeviceId) && <option value={preferences.outputDeviceId}>{t('companionPreviousOutput')}</option>}
              {devices.filter((d) => d.kind === 'audiooutput').map((d) => <option key={d.deviceId} value={d.deviceId}>{d.label || t('companionAuthorizedOutput')}</option>)}
            </select></label>
            <button type="button" onClick={() => void chooseOutput()}>{t('companionChooseOutput')}</button>
            <p>{t('companionServiceOutputHelp')}</p>
          </>}
          <label className="companion-check"><input type="checkbox" checked={preferences.autoRead} onChange={(e) => update({ autoRead: e.target.checked })} />{t('companionAutoRead')}</label>
          <p>{t('companionReadingHelp')}</p>
        </fieldset>
        {(preferences.inputMode === 'service' || preferences.outputMode === 'service') && <p>
          {t('companionServicePrefix')}<a href="https://speaches.ai/" target="_blank" rel="noreferrer">{t('companionCompatibleServices')}</a>{t('companionServiceSuffix')}
        </p>}
        {(error || storageError) && <MasterFailure cause={error?.cause ?? storageErrorCause ?? storageError} className="text-error" />}
      </div>
      <footer><span>{t('companionImmediate')}</span><button type="button" onClick={onClose}>{t('companionDone')}</button></footer>
    </dialog>
  )
}
