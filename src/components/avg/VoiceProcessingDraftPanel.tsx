import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useState } from 'react'
import type { AvgAudioProductionProcessingPlan } from '../../lib/avg/audio-production-contract'
import type { AvgAudioProcessingRecipeV2 } from '../../lib/avg/audio-processing-contract-v2'
import type { AvgVoiceRequirementV1 } from '../../lib/avg/voice-production-contract'
import { assertAvgVoiceProcessingDraft } from '../../lib/avg/voice-processing-draft-contract'
import { AVG_AUDIO_GAIN_MIN_MILLI_DB_V1, AVG_AUDIO_GAIN_MAX_MILLI_DB_V1 } from '../../lib/avg/audio-gain-kernel'

type Props = {
  requirements: readonly AvgVoiceRequirementV1[]; saved?: AvgAudioProductionProcessingPlan
  disabled: boolean; ready: boolean; onPending: (value: boolean) => void
  onSave: (plan: AvgAudioProductionProcessingPlan | null) => Promise<boolean>
}

export default function VoiceProcessingDraftPanel({ requirements, saved, disabled, ready, onPending, onSave }: Props) {
  const sfProjectCopy = useSfProjectCopy()

  const [rows, setRows] = useState(() => requirements.map(r => {
    const entry = saved?.entries.find(e => e.domain === 'voice' && e.requirementKey === r.requirementKey)
    const advanced = entry?.recipe.version === 2 ? entry.recipe : undefined
    return { requirementKey: r.requirementKey, enabled: !!entry, gainDb: String((entry?.recipe.gainMilliDb ?? 0) / 1000),
      maximumDurationMs: entry?.recipe.maximumDurationMs ?? r.maximumDurationMs,
      version2: !!advanced, limitPeaks: !!advanced?.dynamics, sampleRatePolicy: advanced?.sampleRatePolicy ?? 'preserve',
      targetSampleRateHz: String(advanced?.targetSampleRateHz ?? 48000),
      dynamics: { ...(advanced?.dynamics ?? { processor: 'linked-lookahead-peak-limit.v1' as const, ceilingMilliDbfs: -1500, lookaheadMs: 3, releaseMs: 80 }) },
      declaration: entry?.recipe.declaration ?? '' }
  }))
  const [baseline, setBaseline] = useState(rows), [saving, setSaving] = useState(false), [error, setError] = useSfProjectMessageState('')
  const pending = JSON.stringify(rows) !== JSON.stringify(baseline)
  useEffect(() => { onPending(pending || saving); return () => onPending(false) }, [pending, saving, onPending])
  const change = (index: number, update: Partial<typeof rows[number]>) => {
    setError(''); setRows(old => old.map((r, i) => i === index ? { ...r, ...update } : r))
  }
  const save = async () => {
    setSaving(true); setError('')
    try {
      const entries = rows.filter(r => r.enabled).map(row => {
        const gain = Number(row.gainDb)
        if (!row.gainDb.trim() || !Number.isFinite(gain)
          || gain < AVG_AUDIO_GAIN_MIN_MILLI_DB_V1 / 1000 || gain > AVG_AUDIO_GAIN_MAX_MILLI_DB_V1 / 1000) {
          throw new SfProjectCopyError("/source_c0ed98ae39d40ab69a664e44", '请填写有效的音量调整值。')
        }
        const original = { schema: 'storyforge.avg.audio-processing-recipe' as const, version: 1 as const,
          gainMilliDb: Math.round(gain * 1000), maximumDurationMs: row.maximumDurationMs,
          sampleRatePolicy: 'preserve' as const, channelPolicy: 'preserve' as const, timelinePolicy: 'preserve' as const,
          overflowPolicy: 'reject' as const, declaration: row.declaration }
        if (!row.version2) return { domain: 'voice' as const, requirementKey: row.requirementKey, recipe: original }
        const rate = row.sampleRatePolicy === 'explicit' ? Number(row.targetSampleRateHz) : null
        if (rate !== null && (!row.targetSampleRateHz.trim() || !Number.isSafeInteger(rate) || rate < 8000 || rate > 48000)) {
          throw new SfProjectCopyError("/source_bc354065f22503550e81fa6a", '请填写8000至48000之间的整数采样率。')
        }
        const recipe: AvgAudioProcessingRecipeV2 = { ...original, version: 2, sampleRatePolicy: row.sampleRatePolicy,
          targetSampleRateHz: rate, resampler: 'blackman-sinc64.v1', processingOrder: 'resample-gain-linked-limit.v1',
          dynamics: row.limitPeaks ? { ...row.dynamics } : null }
        return { domain: 'voice' as const, requirementKey: row.requirementKey, recipe }
      })
      const plan = entries.length ? assertAvgVoiceProcessingDraft({ schema: 'storyforge.avg.audio-production-processing-plan', version: entries.some(e => e.recipe.version === 2) ? 2 : 1, entries }, requirements) : null
      if (await onSave(plan)) setBaseline(rows)
    } catch (cause) { setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) }
    finally { setSaving(false) }
  }
  return <section aria-label={sfProjectCopy.text("/source_a52de785526b98371d46f326")}><h4><SfProjectMessage id="/source_66d5cabf2611b57f1d5a9400" params={{p0: (<small><SfProjectMessage id="/source_5e42855db36df8e95a65b4c8" /></small>)}} /></h4>
    <p><SfProjectMessage id="/source_0ad081e0ed4ebc577a5bf453" /></p>
    {!ready && <p><SfProjectMessage id="/source_3bbc8579a67043762a054d3e" /></p>}
    <fieldset className="avg-form" disabled={disabled || saving}>
      <legend><SfProjectMessage id="/source_a7bdcf771e0b99be349fdf2b" /></legend>
      {rows.map((row, index) => <fieldset key={row.requirementKey}><legend><SfProjectMessage id="/source_7e99617bdf89e1292e064497" params={{p0: (index + 1)}} /></legend>
        <p>{requirements[index].text}</p>
        <label><SfProjectMessage id="/source_9ed1381e2c0b1f8c33911dc4" params={{p0: (<input type="checkbox" checked={row.enabled} onChange={e => change(index, { enabled: e.target.checked })} />)}} /></label>
        {row.enabled && <><label><SfProjectMessage id="/source_eda0675b4ab57a02ebc847f8" params={{p0: (<input type="number" min={AVG_AUDIO_GAIN_MIN_MILLI_DB_V1 / 1000}
          max={AVG_AUDIO_GAIN_MAX_MILLI_DB_V1 / 1000} step={0.1} value={row.gainDb} onChange={e => change(index, { gainDb: e.target.value })} />)}} /></label>
          <p><SfProjectMessage id="/source_1e47e4fce973172d83ca1866" /></p>
          <label><SfProjectMessage id="/source_380be7fdcd5040ade15c2b5e" params={{p0: (<input type="checkbox" checked={row.limitPeaks} onChange={e => change(index, {
            limitPeaks: e.target.checked, version2: e.target.checked || row.sampleRatePolicy === 'explicit',
          })}/>)}} /></label>
          <label><SfProjectMessage id="/source_15184f348eabf0043e0b1cf8" params={{p0: (<select value={row.sampleRatePolicy} onChange={e => {
            const value = e.target.value as 'preserve' | 'explicit'
            change(index, { sampleRatePolicy: value, version2: value === 'explicit' || row.limitPeaks })
          }}><option value="preserve"><SfProjectMessage id="/source_97228d0af33a94c2b0297c8b" /></option><option value="explicit"><SfProjectMessage id="/source_8a7122c0df37036edf8e3cfa" /></option></select>)}} /></label>
          {row.sampleRatePolicy === 'explicit' && <label><SfProjectMessage id="/source_5ac34b90c98ef080647ef340" params={{p0: (<input type="number" min="8000" max="48000" step="1"
            list={`voice-processing-rates-${index}`} value={row.targetSampleRateHz} onChange={e => change(index, { targetSampleRateHz: e.target.value })}/>)}} /><datalist id={`voice-processing-rates-${index}`}>{[16000, 22050, 24000, 44100, 48000].map(rate => <option key={rate} value={rate}/>)}</datalist></label>}
          <label><SfProjectMessage id="/source_5c379cf1fedf14cf41ae23ca" params={{p0: (<textarea maxLength={2000} value={row.declaration} onChange={e => change(index, { declaration: e.target.value })} />)}} /></label></>}
      </fieldset>)}
      <button type="button" className="lf-action" disabled={!pending} onClick={() => void save()}><SfProjectMessage id="/source_1f359870ade5011966df5131" /></button>
      <button type="button" className="lf-action" disabled={!pending} onClick={() => { setRows(baseline); setError('') }}><SfProjectMessage id="/source_f512aee494779a60662f909a" /></button>
    </fieldset>
    {error && <p role="alert">{error}</p>}
  </section>
}
