import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import type { ProjectUiMessage as SfNoticeMessage } from '../../i18n/project-message-state'
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { canonicalProductProductionJsonV2 } from '../../lib/product-production/hash'
import { useEffect, useState } from 'react'
import type { WorkspaceScope } from '../../lib/types'
import type { AvgAuthorWorkspaceV1 } from '../../lib/avg/author-workspace-contract'
import type { AvgAudioProcessingRecipeV2 } from '../../lib/avg/audio-processing-contract-v2'
import type { readAvgAssemblyWorkspaceV1 } from '../../lib/avg/assembly-service'
import { readAvgAdoptedGeneratedSoundV1 } from '../../lib/avg/stage-sound-sources'
import { saveAvgSoundLocalRepairDraftV1, clearAvgSoundLocalRepairDraftV1 } from '../../lib/avg/sound-local-repair-service'
import { AVG_AUDIO_GAIN_MIN_MILLI_DB_V1, AVG_AUDIO_GAIN_MAX_MILLI_DB_V1 } from '../../lib/avg/audio-gain-kernel'

type Props = {
  scope: WorkspaceScope; workspace: AvgAuthorWorkspaceV1; view: Awaited<ReturnType<typeof readAvgAssemblyWorkspaceV1>>
  enabled?: boolean; disabled: boolean; canEdit: boolean; onPending: (value: boolean) => void
  onAction: (action: () => Promise<void>) => Promise<void>; onReload: () => Promise<void>; onNotice: (value: SfNoticeMessage) => void
}
type Target = Awaited<ReturnType<typeof readAvgAdoptedGeneratedSoundV1>>


/** The caller enables new proposals only after the whole repair chain is
 * available. Existing proposals remain readable and explicitly removable. */
export default function SoundLocalRepairPanel({ scope, workspace, view, enabled = false, disabled, canEdit,
  onPending, onAction, onReload, onNotice }: Props) {
 const sfDisplayCopy=useSfDisplayCopy()
const NAMES = { bgm: sfDisplayCopy.text("/source_3c3638bb300c2032fec39135"), ambience: sfDisplayCopy.text("/source_ddb3bf0b2a687927e8d86858"), sfx: sfDisplayCopy.text("/source_5e9d80d0e3c3953a8a5bc76a") }

  const sfProjectCopy = useSfProjectCopy()

  const [assetKey, setAssetKey] = useState(''), [gain, setGain] = useState('-3'), [declaration, setDeclaration] = useState('')
  const [limitPeaks, setLimitPeaks] = useState(false), [sampleRatePolicy, setSampleRatePolicy] = useState<'preserve' | 'explicit'>('preserve')
  const [targetSampleRateHz, setTargetSampleRateHz] = useState('48000'), [saving, setSaving] = useState(false), [error, setError] = useSfProjectMessageState('')
  const [loaded, setLoaded] = useState<{ identity: string; value: Target } | null>(null)
  const repair = workspace.soundLocalRepair, parent = view.details?.build
  const source = workspace.presentation.inheritedSounds?.find(entry => entry.assetKey === assetKey)?.source
  const identity = source ? JSON.stringify([assetKey, source]) : ''
  const target = loaded?.identity === identity ? loaded.value : null
  useEffect(() => { onPending(saving || enabled && !!assetKey && !repair); return () => onPending(false) }, [saving, enabled, assetKey, repair, onPending])
  useEffect(() => {
    let alive = true
    setLoaded(null); setError('')
    if (enabled && identity && !repair) void readAvgAdoptedGeneratedSoundV1({ scope, source: JSON.parse(identity)[1] }).then(value => {
      if (alive) setLoaded({ identity, value })
    }).catch(cause => { if (alive) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) })
    return () => { alive = false }
  }, [scope, identity, enabled, repair, setError])
  const action = (task: () => Promise<void>) => onAction(async () => {
    setSaving(true); setError('')
    try { await task() }
    catch (cause) { setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))); throw cause }
    finally { setSaving(false) }
  })
  if (repair) {
    const template = repair.sourceScope.templates.find(row => row.requirementKey === repair.source.requirementKey)
    const execution = view.details?.executionBrief?.avgSoundPlanning
    const started = execution?.version === 2 && canonicalProductProductionJsonV2(execution.repair) === canonicalProductProductionJsonV2(repair)
    const configured = !workspace.presentation.inheritedSounds?.some(e => e.assetKey === repair.sourceAsset.assetKey && canonicalProductProductionJsonV2(e.source) === canonicalProductProductionJsonV2(repair.source))
    return <section className="lf-paper" aria-label={sfProjectCopy.text("/source_01bcfd5b6a3cc6c2d17699d7")}><h4><SfProjectMessage id="/source_7e1a7bcfa3c13ecc174f9b75" /></h4>
      <p>{repair.sourceAsset.name}{template && <><SfProjectMessage id="/source_5c98f2d446cf7570ec0e9b48" params={{p0: (NAMES[template.channel]), p1: (template.purpose)}} /></>}</p>
      <p><SfProjectMessage id="/source_dcd4e9688baaed11a698e5b9" params={{p0: (repair.parent.buildNumber)}} /></p>
      <p><SfProjectMessage id="/source_e2cdbd896a09a4b0ae333d5e" params={{p0: (repair.recipe.gainMilliDb / 1000), p1: (repair.recipe.sampleRatePolicy === 'preserve' ? getSfHelperCopy().text("/source_97228d0af33a94c2b0297c8b") : getSfHelperCopy().text("/source_45e6528b4c36c780fa4e3e70",{p0:(`${(repair.recipe.targetSampleRateHz)}`)})), p2: (repair.recipe.version === 2 && repair.recipe.dynamics ? getSfHelperCopy().text("/source_101a77d0671c135a0a876327") : '')}} /></p>
      <p>{repair.declaration}</p>
      <p>{started ? parent?.previewHash ? <SfProjectMessage2 id="/source_4b8bbefff8177e7b0bcfe7c1" /> : <SfProjectMessage2 id="/source_82591fbfd21eb6e2e3ff1cf3" /> : <SfProjectMessage2 id="/source_05f688f5b5bff5667ca51fd1" />}</p>
      <button type="button" className="lf-action" disabled={disabled || !canEdit || saving || configured || started} onClick={() => void action(async () => {
        await clearAvgSoundLocalRepairDraftV1({ scope, expectedDraftRevision: view.draft.revision }); await onReload()
        onNotice(new SfProjectCopyText("/source_3162594583a363e5ac19d2f1", '单项声音返修要求已撤销，原音频和旧结果保留。请重新核对制作方案。'))
      })}><SfProjectMessage id="/source_2485501c8881114b55005ef7" /></button>
      {error && <p role="alert">{error}</p>}
    </section>
  }
  if (!enabled || !parent?.previewHash || workspace.voiceProduction || workspace.voiceLocalRepair || workspace.mediaBatch
    || workspace.imageProcessing || workspace.soundProduction || workspace.soundProcessing) return null
  const choices = workspace.presentation.inheritedSounds?.flatMap(entry => {
    const asset = workspace.presentation.stage.assets.find(row => row.assetKey === entry.assetKey)
    return asset && ['bgm', 'ambience', 'sfx'].includes(asset.kind) && asset.mimeType === 'audio/wav' ? [{ entry, asset }] : []
  }) ?? []
  if (!choices.length) return null
  const validGain = gain.trim() !== '' && Number.isFinite(Number(gain)) && Number(gain) >= AVG_AUDIO_GAIN_MIN_MILLI_DB_V1 / 1000
    && Number(gain) <= AVG_AUDIO_GAIN_MAX_MILLI_DB_V1 / 1000
  const validRate = sampleRatePolicy === 'preserve' || targetSampleRateHz.trim() !== '' && Number.isSafeInteger(Number(targetSampleRateHz))
    && Number(targetSampleRateHz) >= 8000 && Number(targetSampleRateHz) <= 48000
  const originalDurationMs = target?.originalAsset.durationMs
  const validTarget = !!target && target.asset.assetKey === assetKey && target.asset.mimeType === 'audio/wav'
    && target.originalAsset.mimeType === 'audio/wav' && originalDurationMs !== null && originalDurationMs !== undefined
    && Number.isFinite(originalDurationMs) && originalDurationMs > 0 && originalDurationMs <= 120_000
  const template = target?.rawPayload.requirement.template
  return <section className="lf-paper" aria-label={sfProjectCopy.text("/source_2b32e198e9942fb4a99072e1")}><h4><SfProjectMessage id="/source_b8b8b3cc84806051b671b0c9" params={{p0: (<small><SfProjectMessage id="/source_5e42855db36df8e95a65b4c8" /></small>)}} /></h4>
    <p><SfProjectMessage id="/source_9e79dec0943e51986404f3fa" params={{p0: (parent.buildNumber)}} /></p>
    <fieldset className="avg-form" disabled={disabled || !canEdit || saving}><legend><SfProjectMessage id="/source_eec22085482151942aa162d7" /></legend>
      <label><SfProjectMessage id="/source_6757b0a4169de54ca1bc7902" params={{p0: (<select value={assetKey} onChange={event => setAssetKey(event.target.value)}><option value=""><SfProjectMessage id="/source_e78dea8b95c20ffdd74ca311" /></option>
        {choices.map(({ asset }, index) => <option key={asset.assetKey} value={asset.assetKey}>{asset.name || <SfProjectMessage2 id="/source_e1eba000b74b929b0ece0d8b" params={{p0: (`${(index + 1)}`)}} />}</option>)}
      </select>)}} /></label>
      {!!assetKey && !target && !error && <p role="status"><SfProjectMessage id="/source_61f2f6b3776f9e2edef816c5" /></p>}
      {template && <><p><SfProjectMessage id="/source_e1d8b44c603f142d4b09acfa" params={{p0: (template.purpose), p1: (NAMES[template.channel]), p2: (template.cue.loop ? getSfHelperCopy().text("/source_dfca64c65c59de371c4ca1d7") : getSfHelperCopy().text("/source_3b20b132f017cddefd4573e7"))}} /></p>
        <label><SfProjectMessage id="/source_b89ae4e8508273845309a65c" params={{p0: (<input type="number" step={0.1} value={gain}
          min={AVG_AUDIO_GAIN_MIN_MILLI_DB_V1 / 1000} max={AVG_AUDIO_GAIN_MAX_MILLI_DB_V1 / 1000} onChange={event => setGain(event.target.value)}/>)}} /></label>
        <label><SfProjectMessage id="/source_380be7fdcd5040ade15c2b5e" params={{p0: (<input type="checkbox" checked={limitPeaks} onChange={event => setLimitPeaks(event.target.checked)}/>)}} /></label>
        <label><SfProjectMessage id="/source_15184f348eabf0043e0b1cf8" params={{p0: (<select value={sampleRatePolicy} onChange={event => setSampleRatePolicy(event.target.value as 'preserve' | 'explicit')}>
          <option value="preserve"><SfProjectMessage id="/source_97228d0af33a94c2b0297c8b" /></option><option value="explicit"><SfProjectMessage id="/source_8a7122c0df37036edf8e3cfa" /></option></select>)}} /></label>
        {sampleRatePolicy === 'explicit' && <label><SfProjectMessage id="/source_5ac34b90c98ef080647ef340" params={{p0: (<input type="number" min="8000" max="48000" step="1" list="sound-repair-sample-rates"
          value={targetSampleRateHz} onChange={event => setTargetSampleRateHz(event.target.value)}/>)}} /><datalist id="sound-repair-sample-rates">{[16000, 22050, 24000, 44100, 48000].map(rate => <option key={rate} value={rate}/>)}</datalist></label>}
        <label><SfProjectMessage id="/source_5f2273ed1d0a3fd2e41db571" params={{p0: (<textarea maxLength={2000} value={declaration} onChange={event => setDeclaration(event.target.value)}/>)}} /></label>
      </>}
      {target && !validTarget && <p role="alert"><SfProjectMessage id="/source_f02bbf6d6e3c3e58b5191273" /></p>}
      <button type="button" className="lf-action" disabled={!validTarget || !validGain || !validRate || !declaration.trim()} onClick={() => void action(async () => {
        const original = { schema: 'storyforge.avg.audio-processing-recipe' as const, version: 1 as const, gainMilliDb: Math.round(Number(gain) * 1000),
          maximumDurationMs: Math.max(1000, Math.ceil(originalDurationMs!)), sampleRatePolicy: 'preserve' as const, channelPolicy: 'preserve' as const,
          timelinePolicy: 'preserve' as const, overflowPolicy: 'reject' as const, declaration }
        const advanced: AvgAudioProcessingRecipeV2 | undefined = limitPeaks || sampleRatePolicy === 'explicit'
          ? { ...original, version: 2, sampleRatePolicy, targetSampleRateHz: sampleRatePolicy === 'explicit' ? Number(targetSampleRateHz) : null,
            resampler: 'blackman-sinc64.v1', processingOrder: 'resample-gain-linked-limit.v1',
            dynamics: limitPeaks ? { processor: 'linked-lookahead-peak-limit.v1', ceilingMilliDbfs: -1500, lookaheadMs: 3, releaseMs: 80 } : null } : undefined
        await saveAvgSoundLocalRepairDraftV1({ scope, expectedDraftRevision: view.draft.revision, expectedBuildId: parent.id!,
          expectedBuildRevision: parent.stateRevision, expectedPreviewHash: parent.previewHash, assetKey, recipe: advanced ?? original })
        setAssetKey(''); await onReload(); onNotice(new SfProjectCopyText("/source_5794286f6d55bdf9298c0c93", '单项声音返修要求已保存，没有生成或修改音频。请到制作页核对方案后明确开始。'))
      })}><SfProjectMessage id="/source_e93a1edee420d6bdcf29f8e4" /></button>
      {!!assetKey && <button type="button" className="lf-action" onClick={() => {
        setAssetKey(''); setGain('-3'); setDeclaration(''); setLimitPeaks(false); setSampleRatePolicy('preserve'); setTargetSampleRateHz('48000'); setError('')
      }}><SfProjectMessage id="/source_d56c21b0c90143b92be914e9" /></button>}
    </fieldset>
    {error && <p role="alert">{error}</p>}
  </section>
}
