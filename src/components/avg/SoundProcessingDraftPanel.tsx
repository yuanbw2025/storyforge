import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import type { ProjectUiMessage as SfNoticeMessage } from '../../i18n/project-message-state'
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useState } from 'react'
import type { WorkspaceScope } from '../../lib/types'
import type { AvgAuthorWorkspaceV1 } from '../../lib/avg/author-workspace-contract'
import type { AvgAudioProcessingRecipeV2 } from '../../lib/avg/audio-processing-contract-v2'
import type { AvgSoundPlanningScopeV1 } from '../../lib/avg/sound-scope-contract'
import type { AvgAudioProductionProcessingPlan } from '../../lib/avg/audio-production-contract'
import { avgAudioProcessingExecutionReadyV1 } from '../../lib/avg/audio-production-brief'
import { saveAvgSoundProcessingDraftV1 } from '../../lib/avg/sound-draft-service'
import { assertAvgSoundProcessingDraft, avgSoundProcessingDraftTargetsV1 } from '../../lib/avg/sound-processing-draft-contract'
import { AVG_AUDIO_GAIN_MIN_MILLI_DB_V1, AVG_AUDIO_GAIN_MAX_MILLI_DB_V1 } from '../../lib/avg/audio-gain-kernel'

type Props = {
  scope: WorkspaceScope; workspace: AvgAuthorWorkspaceV1; expectedDraftRevision: number
  disabled: boolean; canEdit: boolean; onPending: (value: boolean) => void
  onAction: (action: () => Promise<void>) => Promise<void>; onReload: () => Promise<void>; onNotice?: (text: SfNoticeMessage) => void
}


/** Save requirements before preparation/start. A closed processor still
 * permits a reviewable draft; this panel never plays or changes any audio. */
export default function SoundProcessingDraftPanel({ workspace, ...props }: Props) {
  const sound = workspace.soundProduction?.scope
  if (!sound) return null
  return <SavedSoundProcessingDraft key={JSON.stringify([props.scope.workId, sound, workspace.soundProcessing ?? null])}
    {...props} sound={sound} saved={workspace.soundProcessing}/>
}
function SavedSoundProcessingDraft({ scope, sound, saved, expectedDraftRevision, disabled, canEdit,
  onPending, onAction, onReload, onNotice }: Omit<Props, 'workspace'> & { sound: AvgSoundPlanningScopeV1; saved?: AvgAudioProductionProcessingPlan }) {
 const sfDisplayCopy=useSfDisplayCopy()
const NAMES = { bgm: sfDisplayCopy.text("/source_3c3638bb300c2032fec39135"), ambience: sfDisplayCopy.text("/source_ddb3bf0b2a687927e8d86858"), sfx: sfDisplayCopy.text("/source_fe93fc3faf0be2d630da3593") }

  const sfProjectCopy = useSfProjectCopy()

  const targets = avgSoundProcessingDraftTargetsV1(sound)
  const [rows, setRows] = useState(() => sound.templates.map(t => {
    const entry = saved?.entries.find(e => e.domain === 'sound' && e.requirementKey === t.requirementKey)
    const advanced = entry?.recipe.version === 2 ? entry.recipe : undefined
    return { requirementKey: t.requirementKey, enabled: !!entry, gainDb: String((entry?.recipe.gainMilliDb ?? 0) / 1000),
      version2: !!advanced, limitPeaks: !!advanced?.dynamics, sampleRatePolicy: advanced?.sampleRatePolicy ?? 'preserve',
      targetSampleRateHz: String(advanced?.targetSampleRateHz ?? 48000),
      dynamics: { ...(advanced?.dynamics ?? { processor: 'linked-lookahead-peak-limit.v1' as const, ceilingMilliDbfs: -1500, lookaheadMs: 3, releaseMs: 80 }) },
      maximumSeconds: String((entry?.recipe.maximumDurationMs ?? (t.source.kind === 'generate-music' ? t.source.durationSeconds * 1000 : 120_000)) / 1000),
      declaration: entry?.recipe.declaration ?? '' }
  }))
  const [baseline, setBaseline] = useState(rows), [saving, setSaving] = useState(false), [error, setError] = useSfProjectMessageState('')
  const pending = JSON.stringify(rows) !== JSON.stringify(baseline)
  useEffect(() => { onPending(pending || saving); return () => onPending(false) }, [pending, saving, onPending])
  const change = (index: number, update: Partial<typeof rows[number]>) => {
    setError(''); setRows(old => old.map((row, i) => i === index ? { ...row, ...update } : row))
  }
  const save = () => onAction(async () => {
    setSaving(true); setError('')
    try {
      const entries = rows.filter(row => row.enabled).map(row => {
        const gain = Number(row.gainDb), seconds = Number(row.maximumSeconds)
        if (!row.gainDb.trim() || !Number.isFinite(gain)
          || gain < AVG_AUDIO_GAIN_MIN_MILLI_DB_V1 / 1000 || gain > AVG_AUDIO_GAIN_MAX_MILLI_DB_V1 / 1000) {
          throw new SfProjectCopyError("/source_c0ed98ae39d40ab69a664e44", '请填写有效的音量调整值。')
        }
        if (!row.maximumSeconds.trim() || !Number.isFinite(seconds) || seconds < 1 || seconds > 120) {
          throw new SfProjectCopyError("/source_c3260e40ab90ecac06e93bd3", '请填写1至120秒之间的加工时长上限。')
        }
        const original = { schema: 'storyforge.avg.audio-processing-recipe' as const, version: 1 as const,
          gainMilliDb: Math.round(gain * 1000), maximumDurationMs: Math.round(seconds * 1000),
          sampleRatePolicy: 'preserve' as const, channelPolicy: 'preserve' as const, timelinePolicy: 'preserve' as const,
          overflowPolicy: 'reject' as const, declaration: row.declaration }
        if (!row.version2) return { domain: 'sound' as const, requirementKey: row.requirementKey, recipe: original }
        const rate = row.sampleRatePolicy === 'explicit' ? Number(row.targetSampleRateHz) : null
        if (rate !== null && (!row.targetSampleRateHz.trim() || !Number.isSafeInteger(rate) || rate < 8000 || rate > 48000)) {
          throw new SfProjectCopyError("/source_bc354065f22503550e81fa6a", '请填写8000至48000之间的整数采样率。')
        }
        const recipe: AvgAudioProcessingRecipeV2 = { ...original, version: 2, sampleRatePolicy: row.sampleRatePolicy,
          targetSampleRateHz: rate, resampler: 'blackman-sinc64.v1', processingOrder: 'resample-gain-linked-limit.v1',
          dynamics: row.limitPeaks ? { ...row.dynamics } : null }
        return { domain: 'sound' as const, requirementKey: row.requirementKey, recipe }
      })
      const plan = entries.length
        ? assertAvgSoundProcessingDraft({ schema: 'storyforge.avg.audio-production-processing-plan', version: entries.some(e => e.recipe.version === 2) ? 2 : 1, entries }, sound) : null
      await saveAvgSoundProcessingDraftV1({ scope, expectedDraftRevision, plan })
      setBaseline(rows); await onReload(); onNotice?.(new SfProjectCopyText("/source_57c6f387edfac10fec5b305e", '声音音量调整要求已保存；准备制作方案时会一并核对。'))
    } catch (cause) {
      setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))); throw cause
    } finally { setSaving(false) }
  })
  return <section className="lf-paper avg-sound-processing-draft" aria-label={sfProjectCopy.text("/source_c747586a3f92d4534a435faf")}>
    <h4><SfProjectMessage id="/source_21b08efa50ede4415ba78f2b" params={{p0: (<small><SfProjectMessage id="/source_5e42855db36df8e95a65b4c8" /></small>)}} /></h4>
    <p><SfProjectMessage id="/source_45ff6de4b4e68e0087ae07be" /></p>
    {!avgAudioProcessingExecutionReadyV1() && <p><SfProjectMessage id="/source_3bbc8579a67043762a054d3e" /></p>}
    <fieldset className="avg-form" disabled={disabled || !canEdit || saving}><legend><SfProjectMessage id="/source_9aeaf06074489a36833f79d3" /></legend>
      {rows.map((row, index) => {
        const template = sound.templates[index], eligible = targets[index].mimeType === 'audio/wav'
        return <fieldset key={row.requirementKey}><legend>{NAMES[template.channel]} {index + 1}</legend>
          <p>{template.purpose}</p>
          <label><SfProjectMessage id="/source_260fcf856ead6f3899742caa" params={{p0: (<input type="checkbox" checked={row.enabled} disabled={!eligible}
            onChange={event => change(index, { enabled: event.target.checked })}/>)}} /></label>
          {!eligible && <p><SfProjectMessage id="/source_65c8d03d60f35f924acce0f2" /></p>}
          {row.enabled && <><label><SfProjectMessage id="/source_eda0675b4ab57a02ebc847f8" params={{p0: (<input type="number" min={AVG_AUDIO_GAIN_MIN_MILLI_DB_V1 / 1000}
            max={AVG_AUDIO_GAIN_MAX_MILLI_DB_V1 / 1000} step={0.1} value={row.gainDb}
            onChange={event => change(index, { gainDb: event.target.value })}/>)}} /></label>
            <label><SfProjectMessage id="/source_3881c41da0724bb293700f0c" params={{p0: (<input type="number" min={template.source.kind === 'generate-music' ? template.source.durationSeconds : 1}
              max="120" step="1" value={row.maximumSeconds} onChange={event => change(index, { maximumSeconds: event.target.value })}/>)}} /></label>
            <p><SfProjectMessage id="/source_1b39fa4ff4927f61dce3d98e" /></p>
            <label><SfProjectMessage id="/source_380be7fdcd5040ade15c2b5e" params={{p0: (<input type="checkbox" checked={row.limitPeaks} onChange={event => change(index, {
              limitPeaks: event.target.checked, version2: event.target.checked || row.sampleRatePolicy === 'explicit',
            })}/>)}} /></label>
            <label><SfProjectMessage id="/source_15184f348eabf0043e0b1cf8" params={{p0: (<select value={row.sampleRatePolicy} onChange={event => {
              const value = event.target.value as 'preserve' | 'explicit'
              change(index, { sampleRatePolicy: value, version2: value === 'explicit' || row.limitPeaks })
            }}><option value="preserve"><SfProjectMessage id="/source_97228d0af33a94c2b0297c8b" /></option><option value="explicit"><SfProjectMessage id="/source_8a7122c0df37036edf8e3cfa" /></option></select>)}} /></label>
            {row.sampleRatePolicy === 'explicit' && <label><SfProjectMessage id="/source_5ac34b90c98ef080647ef340" params={{p0: (<input type="number" min="8000" max="48000" step="1"
              list={`sound-processing-rates-${index}`} value={row.targetSampleRateHz} onChange={event => change(index, { targetSampleRateHz: event.target.value })}/>)}} /><datalist id={`sound-processing-rates-${index}`}>{[16000, 22050, 24000, 44100, 48000].map(rate => <option key={rate} value={rate}/>)}</datalist></label>}
            <label><SfProjectMessage id="/source_5c379cf1fedf14cf41ae23ca" params={{p0: (<textarea maxLength={2000} value={row.declaration}
              onChange={event => change(index, { declaration: event.target.value })}/>)}} /></label></>}
        </fieldset>
      })}
      <button type="button" className="lf-action" disabled={!pending} onClick={() => void save()}><SfProjectMessage id="/source_098e2440c9e55cbe8adf36d1" /></button>
      <button type="button" className="lf-action" disabled={!pending} onClick={() => { setRows(baseline); setError('') }}><SfProjectMessage id="/source_5acdd32574316171daaf7742" /></button>
    </fieldset>
    {error && <p role="alert">{error}</p>}
  </section>
}
