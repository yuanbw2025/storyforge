import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import type { ProjectUiMessage as SfNoticeMessage } from '../../i18n/project-message-state'
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useState } from 'react'
import type { WorkspaceScope } from '../../lib/types'
import type { AvgAudioProcessingRecipeV2 } from '../../lib/avg/audio-processing-contract-v2'
import type { AvgAuthorWorkspaceV1 } from '../../lib/avg/author-workspace-contract'
import type { readAvgAssemblyWorkspaceV1 } from '../../lib/avg/assembly-service'
import { readAvgAdoptedGeneratedVoice } from '../../lib/avg/generated-voice-source'
import { readAvgVoiceDraftV1 } from '../../lib/avg/voice-draft-contract'
import { saveAvgVoiceLocalRepairDraftV2, clearAvgVoiceLocalRepairDraftV2 } from '../../lib/avg/voice-local-repair-service'
import { AVG_AUDIO_GAIN_MIN_MILLI_DB_V1, AVG_AUDIO_GAIN_MAX_MILLI_DB_V1 } from '../../lib/avg/audio-gain-kernel'

type Props = {
  scope: WorkspaceScope; workspace: AvgAuthorWorkspaceV1; view: Awaited<ReturnType<typeof readAvgAssemblyWorkspaceV1>>
  disabled: boolean; onPending: (value: boolean) => void; onAction: (task: () => Promise<void>) => Promise<void>
  onReload: () => Promise<void>; onNotice: (value: SfNoticeMessage) => void
}

export default function VoiceLocalRepairPanel({ scope, workspace, view, disabled, onPending, onAction, onReload, onNotice }: Props) {
  const sfProjectCopy = useSfProjectCopy()

  const [assetKey, setAssetKey] = useState(''), [gain, setGain] = useState('-3'), [declaration, setDeclaration] = useState('')
  const [limitPeaks, setLimitPeaks] = useState(false), [sampleRatePolicy, setSampleRatePolicy] = useState<'preserve' | 'explicit'>('preserve')
  const [targetSampleRateHz, setTargetSampleRateHz] = useState('48000')
  const [target, setTarget] = useState<Awaited<ReturnType<typeof readAvgAdoptedGeneratedVoice>> | null>(null), [error, setError] = useSfProjectMessageState('')
  const repair = workspace.voiceLocalRepair, parent = view.details?.build
  const source = workspace.presentation.inheritedVoices?.find(e => e.assetKey === assetKey)?.source
  const sourceJson = source ? JSON.stringify(source) : ''
  useEffect(() => { onPending(!!assetKey && !repair); return () => onPending(false) }, [assetKey, repair, onPending])
  useEffect(() => {
    let alive = true
    setTarget(null); setError('')
    if (sourceJson && !repair) void readAvgAdoptedGeneratedVoice({ scope, source: JSON.parse(sourceJson) }).then(result => {
      if (alive) setTarget(result)
    }).catch(cause => { if (alive) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) })
    return () => { alive = false }
  }, [scope, sourceJson, repair, setError])
  if (repair) return <section aria-label={sfProjectCopy.text("/source_46e65334f19ae7966464ecef")}><h4><SfProjectMessage id="/source_a4818b4313931f6f77069362" /></h4>
    <p>{workspace.voiceProduction && readAvgVoiceDraftV1(workspace.voiceProduction).voice.batch.requirements[0].text}</p>
    <p><SfProjectMessage id="/source_fd741876c3095b40b6599342" params={{p0: (repair.parentBuildNumber)}} /></p>
    <p><SfProjectMessage id="/source_73f7dd4174017ac031e8f901" /></p>
    <button type="button" className="lf-action" disabled={disabled} onClick={() => void onAction(async () => {
      await clearAvgVoiceLocalRepairDraftV2({ scope, expectedDraftRevision: view.draft.revision }); await onReload()
      onNotice(new SfProjectCopyText("/source_d8cfdd78bc6ca0bc6dcf572a", '本地返修草稿已撤销，原音频和旧结果保留。请重新核对制作方案。'))
    })}><SfProjectMessage id="/source_b20a4380c4ade72f41d71b8c" /></button>
  </section>
  if (!parent?.previewHash || workspace.voiceProduction || workspace.mediaBatch || workspace.soundProduction
    || !workspace.presentation.inheritedVoices?.length) return null
  const validRate = sampleRatePolicy === 'preserve' || targetSampleRateHz.trim() !== '' && Number.isSafeInteger(Number(targetSampleRateHz))
    && Number(targetSampleRateHz) >= 8000 && Number(targetSampleRateHz) <= 48000
  const validGain = gain.trim() !== '' && Number.isFinite(Number(gain)) && Number(gain) >= AVG_AUDIO_GAIN_MIN_MILLI_DB_V1 / 1000
    && Number(gain) <= AVG_AUDIO_GAIN_MAX_MILLI_DB_V1 / 1000
  return <section aria-label={sfProjectCopy.text("/source_ea0c26b1a187c96d5aea7a7d")}><h4><SfProjectMessage id="/source_0bde02c75534d19b5de427ec" params={{p0: (<small><SfProjectMessage id="/source_5e42855db36df8e95a65b4c8" /></small>)}} /></h4>
    <p><SfProjectMessage id="/source_37b026dcd9f579650ea0ec1f" params={{p0: (parent.buildNumber)}} /></p>
    <fieldset className="avg-form" disabled={disabled}>
      <legend><SfProjectMessage id="/source_d36bc98d86962addacb1fe41" /></legend>
      <label><SfProjectMessage id="/source_0ae7b989cc30ef6cf0697b93" params={{p0: (<select value={assetKey} onChange={e => setAssetKey(e.target.value)}><option value=""><SfProjectMessage id="/source_86a5d6421897480e72bbbf76" /></option>
        {workspace.presentation.inheritedVoices.map(entry => <option key={entry.assetKey} value={entry.assetKey}>
          {workspace.presentation.stage.assets.find(a => a.assetKey === entry.assetKey)?.name ?? entry.assetKey}</option>)}
      </select>)}} /></label>
      {target && <><p>{target.requirement.text}</p>
        <label><SfProjectMessage id="/source_b89ae4e8508273845309a65c" params={{p0: (<input type="number" step={0.1} value={gain}
          min={AVG_AUDIO_GAIN_MIN_MILLI_DB_V1 / 1000} max={AVG_AUDIO_GAIN_MAX_MILLI_DB_V1 / 1000} onChange={e => setGain(e.target.value)} />)}} /></label>
        <label><SfProjectMessage id="/source_380be7fdcd5040ade15c2b5e" params={{p0: (<input type="checkbox" checked={limitPeaks} onChange={e => setLimitPeaks(e.target.checked)}/>)}} /></label>
        <label><SfProjectMessage id="/source_15184f348eabf0043e0b1cf8" params={{p0: (<select value={sampleRatePolicy} onChange={e => setSampleRatePolicy(e.target.value as 'preserve' | 'explicit')}>
          <option value="preserve"><SfProjectMessage id="/source_97228d0af33a94c2b0297c8b" /></option><option value="explicit"><SfProjectMessage id="/source_8a7122c0df37036edf8e3cfa" /></option></select>)}} /></label>
        {sampleRatePolicy === 'explicit' && <label><SfProjectMessage id="/source_5ac34b90c98ef080647ef340" params={{p0: (<input type="number" min="8000" max="48000" step="1" list="voice-repair-sample-rates"
          value={targetSampleRateHz} onChange={e => setTargetSampleRateHz(e.target.value)}/>)}} /><datalist id="voice-repair-sample-rates">{[16000, 22050, 24000, 44100, 48000].map(rate => <option key={rate} value={rate}/>)}</datalist></label>}
        <label><SfProjectMessage id="/source_5f2273ed1d0a3fd2e41db571" params={{p0: (<textarea maxLength={2000} value={declaration} onChange={e => setDeclaration(e.target.value)} />)}} /></label>
      </>}
      <button type="button" className="lf-action" disabled={!target || !validGain || !validRate || !declaration.trim()} onClick={() => void onAction(async () => {
        const original = { schema: 'storyforge.avg.audio-processing-recipe' as const, version: 1 as const, gainMilliDb: Math.round(Number(gain) * 1000),
          maximumDurationMs: target!.requirement.maximumDurationMs, sampleRatePolicy: 'preserve' as const, channelPolicy: 'preserve' as const,
          timelinePolicy: 'preserve' as const, overflowPolicy: 'reject' as const, declaration }
        const advanced: AvgAudioProcessingRecipeV2 | undefined = limitPeaks || sampleRatePolicy === 'explicit'
          ? { ...original, version: 2, sampleRatePolicy, targetSampleRateHz: sampleRatePolicy === 'explicit' ? Number(targetSampleRateHz) : null,
            resampler: 'blackman-sinc64.v1', processingOrder: 'resample-gain-linked-limit.v1',
            dynamics: limitPeaks ? { processor: 'linked-lookahead-peak-limit.v1', ceilingMilliDbfs: -1500, lookaheadMs: 3, releaseMs: 80 } : null } : undefined
        await saveAvgVoiceLocalRepairDraftV2({ scope, expectedDraftRevision: view.draft.revision, expectedBuildId: parent.id!,
          expectedBuildRevision: parent.stateRevision, expectedPreviewHash: parent.previewHash, assetKey,
          recipe: advanced ?? original })
        await onReload(); onNotice(new SfProjectCopyText("/source_004596aae6e7c3936fc78f6f", '单句音量返修要求已保存，没有调用配音模型。请到制作页核对方案后明确开始。'))
      })}><SfProjectMessage id="/source_5c94ae36f90a9af508a3620c" /></button>
      {!!assetKey && <button type="button" className="lf-action" onClick={() => { setAssetKey(''); setDeclaration(''); setLimitPeaks(false); setSampleRatePolicy('preserve'); setTargetSampleRateHz('48000') }}><SfProjectMessage id="/source_ff19e8b5e1d3eafb3728d401" /></button>}
    </fieldset>
    {error && <p role="alert">{error}</p>}
  </section>
}
