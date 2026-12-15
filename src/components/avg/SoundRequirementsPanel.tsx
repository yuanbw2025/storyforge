import { getLang } from '../../i18n'
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import type { ProjectUiMessage as SfNoticeMessage } from '../../i18n/project-message-state'
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useState } from 'react'
import type { WorkspaceScope } from '../../lib/types'
import type { AvgAuthorWorkspaceV1 } from '../../lib/avg/author-workspace-contract'
import type { AvgSoundTemplateV1 } from '../../lib/avg/sound-scope-contract'
import { listAvgSoundLibraryMetadataV2 } from '../../lib/avg/sound-provider-contract'
import { avgSoundPreparationEnabledV1, avgSoundProductionExecutionReadyV1 } from '../../lib/avg/sound-production-brief'
import { saveAvgSoundProductionDraftV1, clearAvgSoundProductionDraftV1, validateAvgSoundDraftSourcesV1 } from '../../lib/avg/sound-draft-service'
import { prepareAvgAssemblyBriefV1 } from '../../lib/avg/assembly-service'

type Props = {
  scope: WorkspaceScope; workspace: AvgAuthorWorkspaceV1; expectedDraftRevision: number
  disabled: boolean; canEdit: boolean; onPending: (value: boolean) => void
  onAction: (action: () => Promise<void>) => Promise<void>; onReload: () => Promise<void>; onNotice: (text: SfNoticeMessage) => void
}

  const curated = listAvgSoundLibraryMetadataV2()

/** Author requirements only; original bytes and hearing are reviewed later.
 * The separate draft-editor switch cannot grant any formal execution rights. */
export default function SoundRequirementsPanel({ scope, workspace, expectedDraftRevision, disabled, canEdit,
  onPending, onAction, onReload, onNotice }: Props) {
 const sfDisplayCopy=useSfDisplayCopy()
const NAMES = { bgm: sfDisplayCopy.text("/source_3c3638bb300c2032fec39135"), ambience: sfDisplayCopy.text("/source_ddb3bf0b2a687927e8d86858"), sfx: sfDisplayCopy.text("/source_fe93fc3faf0be2d630da3593") }

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const saved = workspace.soundProduction?.scope
  const [templates, setTemplates] = useState<AvgSoundTemplateV1[]>(() => structuredClone(saved?.templates ?? []))
  const [dirty, setDirty] = useState(false)
  const [sourceStale, setSourceStale] = useState(false)
  const enabled = avgSoundPreparationEnabledV1()
  const library = [...curated, ...(saved?.librarySources.filter(s => !curated.some(c => c.sourceKey === s.sourceKey)) ?? [])]
  const lines = workspace.scripts.flatMap(script => script.lines.map(line => ({ ...line, sceneKey: script.sceneKey })))
  const locked = disabled || !canEdit || !enabled
  useEffect(() => { onPending(dirty); return () => onPending(false) }, [dirty, onPending])
  useEffect(() => {
    let active = true
    if (!workspace.soundProduction) { setSourceStale(false); return }
    void validateAvgSoundDraftSourcesV1(workspace.soundProduction, workspace).then(() => { if (active) setSourceStale(false) })
      .catch(() => { if (active) setSourceStale(true) })
    return () => { active = false }
  }, [workspace])
  const update = (index: number, change: (row: AvgSoundTemplateV1) => void) => {
    setTemplates(old => { const next = structuredClone(old); change(next[index]); return next }); setDirty(true)
  }
  const add = (channel: AvgSoundTemplateV1['channel']) => {
    const line = lines.find(l => !templates.some(t => t.channel === channel && t.cue.beatKey === l.lineKey && t.cue.phase === 'before')) ?? lines[0]
    if (!line) return
    const id = crypto.randomUUID(), key = `sound.${id}`
    setTemplates(old => [...old, { requirementKey: key, assetKey: key, channel, purpose: '', constraints: [sfProjectCopy.text('/source_ff4c01d2a36fe1d4c04f57e3')],
      consumer: { consumerKey: `consumer.${id}`, domain: 'stage', slot: channel, subjectKey: line.sceneKey, sceneKey: line.sceneKey,
        lineKey: null, required: true, fallback: 'none' },
      cue: { cueKey: `cue.${id}`, beatKey: line.lineKey, phase: 'before', order: 10 + old.length, volume: channel === 'bgm' ? .2 : .6, loop: channel === 'bgm' },
      source: channel === 'bgm' ? { kind: 'generate-music', durationSeconds: 12, seed: 103, bpm: 68, keyscale: 'A Minor' }
        : { kind: 'licensed-library', allowedSourceKeys: curated[0] ? [curated[0].sourceKey] : [] } }])
    setDirty(true)
  }
  return <section className="lf-paper avg-sound-requirements" aria-label={sfProjectCopy.text("/source_d903c29f85db87bcd9f7e5ca")}>
    <h4><SfProjectMessage id="/source_909598d1f0197b50e288c6f1" /></h4>
    <p><SfProjectMessage id="/source_a597f89a9598fcea01b51a58" /></p>
    {!enabled && <p><SfProjectMessage id="/source_e0ad5b4a11105761f331b5bd" /></p>}
    {!avgSoundProductionExecutionReadyV1() && <p role="status"><SfProjectMessage id="/source_59988b041e03fb606dbb4707" /></p>}
    {sourceStale && <p role="status"><SfProjectMessage id="/source_9090562bdb8bd1684c5d2bf8" /></p>}
    {!lines.length && <p><SfProjectMessage id="/source_efb391b5daf6911a25d6bbe8" /></p>}
    <fieldset disabled={locked}>
      {templates.map((t, index) => <fieldset className="avg-assembly-row" key={t.requirementKey} aria-label={sfProjectCopy2.text("/source_c7fac154c6e6989cc16f8947", {p0: (`${(index + 1)}`)})}>
        <legend>{NAMES[t.channel]} {index + 1}</legend>
        <label><SfProjectMessage id="/source_7ba6e2ad9ffce67ac2b90718" params={{p0: (<textarea value={t.purpose} maxLength={2000} rows={2} placeholder={sfProjectCopy.text("/source_96e9e300bec625e45835ea08")} onChange={e => update(index, r => { r.purpose = e.target.value })} />)}} /></label>
        <label><SfProjectMessage id="/source_e43ab760692c4f93c8588610" params={{p0: (<select value={t.channel} onChange={e => update(index, r => {
          const channel = e.target.value as AvgSoundTemplateV1['channel']; r.channel = channel; r.consumer.slot = channel
          if (channel === 'bgm' && r.source.kind !== 'generate-music') r.source = { kind: 'generate-music', durationSeconds: 12, seed: 103, bpm: 68, keyscale: 'A Minor' }
          if (channel !== 'bgm' && r.source.kind !== 'licensed-library') r.source = { kind: 'licensed-library', allowedSourceKeys: [curated[0].sourceKey] }
          if (channel === 'sfx') r.cue.loop = false
        })}><option value="bgm"><SfProjectMessage id="/source_3c3638bb300c2032fec39135" /></option><option value="ambience"><SfProjectMessage2 id="/source_ddb3bf0b2a687927e8d86858" /></option><option value="sfx"><SfProjectMessage id="/source_fe93fc3faf0be2d630da3593" /></option></select>)}} /></label>
        <label><SfProjectMessage id="/source_5e8900d6a2f5347f041e8221" params={{p0: (<select value={t.cue.beatKey} onChange={e => update(index, r => {
          const line = lines.find(l => l.lineKey === e.target.value)
          if (line) { r.cue.beatKey = line.lineKey; r.consumer.sceneKey = line.sceneKey; r.consumer.subjectKey = line.sceneKey }
        })}>{!lines.some(line => line.lineKey === t.cue.beatKey) && <option value={t.cue.beatKey} disabled><SfProjectMessage id="/source_7bdfd5a52cade10420f21e51" /></option>}{lines.map(line => <option key={line.lineKey} value={line.lineKey}>{workspace.systemPlan.scenes.find(s => s.key === line.sceneKey)?.title} · {line.text.slice(0, 60)}</option>)}</select>)}} /></label>
        <label><SfProjectMessage id="/source_29e1983a952f213570f2247f" params={{p0: (<select value={t.cue.phase} onChange={e => update(index, r => { r.cue.phase = e.target.value as AvgSoundTemplateV1['cue']['phase'] })}><option value="before"><SfProjectMessage id="/source_ddd0ab3a5e1a74cd3ddfc487" /></option><option value="during"><SfProjectMessage id="/source_3702cdb9f102426642718476" /></option><option value="after"><SfProjectMessage id="/source_a83826355427b1e6f1b572e0" /></option></select>)}} /></label>
        <label><SfProjectMessage id="/source_130754529bcf70fbdfcbd169" params={{p0: (<input type="number" min="0" max="1" step="0.05" value={t.cue.volume} onChange={e => update(index, r => { r.cue.volume = Number(e.target.value) })} />)}} /></label>
        <label><SfProjectMessage id="/source_9c8ac8de1400fdf257189f7e" params={{p0: (<input type="checkbox" disabled={locked || t.channel === 'sfx'} checked={t.cue.loop} onChange={e => update(index, r => { r.cue.loop = e.target.checked })} />)}} /></label>
        <label><SfProjectMessage id="/source_6d7ef77ecffc992754b6a56c" params={{p0: (<textarea rows={2} value={t.constraints.join('\n')} onChange={e => update(index, r => { r.constraints = e.target.value.split('\n') })} />)}} /></label>
        {t.source.kind === 'generate-music' ? <>
          <label><SfProjectMessage id="/source_4de91fc8a634f25eb4f7bf89" params={{p0: (<input type="number" min="10" max="30" value={t.source.durationSeconds} onChange={e => update(index, r => { if (r.source.kind === 'generate-music') r.source.durationSeconds = Number(e.target.value) })} />)}} /></label>
          <label><SfProjectMessage id="/source_edfd36aa48a43f98a10bcdc9" params={{p0: (<input type="number" min="30" max="300" value={t.source.bpm} onChange={e => update(index, r => { if (r.source.kind === 'generate-music') r.source.bpm = Number(e.target.value) })} />)}} /></label>
          <label><SfProjectMessage id="/source_2884b727516687631ed5ee7b" params={{p0: (<input value={t.source.keyscale} placeholder={sfProjectCopy.text("/source_f008afabad9287176e5c1142")} onChange={e => update(index, r => { if (r.source.kind === 'generate-music') r.source.keyscale = e.target.value })} />)}} /></label>
          <label><SfProjectMessage id="/source_cdbeb587e798a2a430c7d9f3" params={{p0: (<input type="number" min="0" max="2147483647" value={t.source.seed} onChange={e => update(index, r => { if (r.source.kind === 'generate-music') r.source.seed = Number(e.target.value) })} />)}} /></label>
          <p><SfProjectMessage id="/source_af6a7f3730899067fb2b5049" /></p>
        </> : <><label><SfProjectMessage id="/source_29ca9ef6c3fd477b290da70f" params={{p0: (<select multiple size={4} value={t.source.allowedSourceKeys} onChange={e => {
          const values = [...e.target.selectedOptions].map(o => o.value)
          update(index, r => { if (r.source.kind === 'licensed-library') r.source.allowedSourceKeys = values })
        }}>{library.map(source => <option key={source.sourceKey} value={source.sourceKey}>{source.publisherPage.split('/').pop()} · {source.memberPath}</option>)}</select>)}} /></label><p><SfProjectMessage id="/source_28d1a446fe9143680bbdde3d" /></p></>}
        <button className="lf-action" onClick={() => { setTemplates(old => old.filter((_, i) => i !== index)); setDirty(true) }}><SfProjectMessage id="/source_eac65d8960f8b5201852f077" /></button>
      </fieldset>)}
      <div className="avg-actions">{(['bgm', 'ambience', 'sfx'] as const).map(channel => <button key={channel} className="lf-action" disabled={!lines.length || templates.length >= 8} onClick={() => add(channel)}><SfProjectMessage3 id="/source_056df156eba12d57a4a50772" params={{p0: (NAMES[channel])}} /></button>)}</div>
      <div className="avg-actions"><button className="lf-action lf-action-primary" disabled={(!dirty && !sourceStale) || !templates.length} onClick={() => void onAction(async () => {
        const keys = new Set(templates.flatMap(t => t.source.kind === 'licensed-library' ? t.source.allowedSourceKeys : []))
        const sources = [...keys].map(key => { const found = library.find(s => s.sourceKey === key); if (!found) throw new SfProjectCopyError("/source_9b4d47da2523ea963c9652fe", '声音来源已变化，请重新选择'); return found })
        await saveAvgSoundProductionDraftV1({ scope, expectedDraftRevision, planning: { schema: 'storyforge.avg.sound-planning-scope', version: 1,
          templates: templates.map(t => ({ ...t, constraints: t.constraints.map(s => s.trim()).filter(Boolean) })), librarySources: sources } })
        setDirty(false); await onReload(); onNotice(new SfProjectCopyText("/source_8d09002967840be14d1747df", '声音用途与准确位置已保存，可在刷新后继续核对。'))
      })}><SfProjectMessage id="/source_07157c349fa0f59f972b8577" /></button>
      <button className="lf-action" disabled={!dirty} onClick={() => { setTemplates(structuredClone(saved?.templates ?? [])); setDirty(false) }}><SfProjectMessage id="/source_56520c9c3c96bc3619d6db97" /></button>
      </div>
    </fieldset>
    <div className="avg-actions">
      <button className="lf-action" disabled={disabled || !canEdit || dirty || !saved} onClick={() => void onAction(async () => {
        await clearAvgSoundProductionDraftV1({ scope, expectedDraftRevision }); await onReload(); onNotice(new SfProjectCopyText("/source_89fcd7964795c867ee8c209f", '未进入演出的声音需求已清除，原始产物与记录保留。'))
      })}><SfProjectMessage id="/source_9273042253563a0198fd77a6" /></button>
    <button className="lf-action" disabled={locked || dirty || !saved || !avgSoundProductionExecutionReadyV1()} onClick={() => void onAction(async () => {
      await prepareAvgAssemblyBriefV1({ scope, expectedDraftRevision, locale: getLang() }); await onReload(); onNotice(new SfProjectCopyText("/source_0e4abee596c7d3b1284db54e", '声音制作方案已保存，请到制作页核对后明确开始。'))
    })}><SfProjectMessage id="/source_8f8461462c984f813ddbf065" /></button></div>
  </section>
}
