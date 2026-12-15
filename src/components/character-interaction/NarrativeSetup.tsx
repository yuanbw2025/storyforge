import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import type {ChatNarrativeSetupV1} from '../../lib/character-interaction/narrative-setup'
import type {ChatNarrativePermissionsV1} from '../../lib/types/chat-narrative'
import {parseChatSourceUnitSetV1} from '../../lib/character-interaction/source-unit-authorization'

export default function NarrativeSetup({value, onChange, characters, aiCharacterKeys, hasSourceDiscoveries = false, sourceUnitsJson}: {
  value: ChatNarrativeSetupV1; onChange: (value: ChatNarrativeSetupV1) => void
  characters: readonly {resourceKey: string; name: string}[]; aiCharacterKeys: readonly string[]
  hasSourceDiscoveries?: boolean
  sourceUnitsJson?: string
}) {
 const sfDisplayCopy=useSfDisplayCopy()


  const sfProjectCopy = useSfProjectCopy()

  if (sourceUnitsJson !== undefined) {
    try {hasSourceDiscoveries ||= parseChatSourceUnitSetV1(JSON.parse(sourceUnitsJson)).bundles.some(bundle => bundle.permissions.some(row => row.discovery))}
    catch {hasSourceDiscoveries = true}
  }
  const permissions = value.permissions
  const change = (patch: Partial<ChatNarrativeSetupV1>) => onChange({...value, ...patch})
  const permit = (patch: Partial<ChatNarrativePermissionsV1>) => change({permissions: {...permissions, ...patch}})
  const triggers: Array<[ChatNarrativePermissionsV1['triggers'][number], string]> = [
    ['scene-start', sfDisplayCopy.text("/source_2558383f4239e5dfbd0f40d8")], ['player-response', sfDisplayCopy.text("/source_b86ac030ad6edbed31f2e083")], ['continue', sfDisplayCopy.text("/source_a9c56917179b1f6c58e6c0fa")], ['return', sfDisplayCopy.text("/source_19c4d51048df003690e77578")], ['player-seed', sfDisplayCopy.text("/source_099273ae6e13244e2429ba19")],
  ]
  const kinds: Array<[ChatNarrativePermissionsV1['allowedNewFactKinds'][number], string]> = [
    ['observation', sfDisplayCopy.text("/source_c58389f63a0bf06cb9c27161")], ['object', sfDisplayCopy.text("/source_3c9f0804cacfd1b16663e11f")], ['place', sfDisplayCopy.text("/source_89fa1a396d5bf0b997c13371")], ['temporary-character', sfDisplayCopy.text("/source_d795eadb2415ff6a3d791d49")],
  ]
  return <section className="col-span-full" data-testid="chat-narrative-setup">
    <h4><SfProjectMessage id="/source_cdc09c5817bb3ce709c70454" /></h4>
    <p><SfProjectMessage id="/source_fa5711f0c1bdc9c24132d407" /></p>
    <div className="avg-form">
      <label><SfProjectMessage id="/source_073237302b1b6aba25c80819" params={{p0: (<select value={value.playerCharacterKey ?? ''} onChange={e => {
        const next = {...value}
        if (e.target.value) next.playerCharacterKey = e.target.value
        else delete next.playerCharacterKey
        onChange(next)
      }}><option value=""><SfProjectMessage id="/source_c2a436db1262de4fac352df3" /></option>
        {value.playerCharacterKey && !characters.some(c => c.resourceKey === value.playerCharacterKey) && <option value={value.playerCharacterKey}><SfProjectMessage id="/source_d23ffc96a7437a80cecf0675" /></option>}
        {characters.map(c => <option key={c.resourceKey} value={c.resourceKey} disabled={aiCharacterKeys.includes(c.resourceKey)}>{c.name}{aiCharacterKeys.includes(c.resourceKey) ? <SfProjectMessage2 id="/source_7bc162110c4f4b150ae9f4a3" /> : ''}</option>)}
      </select>)}} /></label>
      <p className="col-span-full"><SfProjectMessage id="/source_19690544baed390738918971" /></p>
      <label><SfProjectMessage id="/source_b824eaa30d83c34c9b054819" params={{p0: (<input value={value.personaName} maxLength={200} onChange={e => change({personaName: e.target.value})}/>)}} /></label>
      <p className="col-span-full"><SfProjectMessage id="/source_890a58806a81d4940daf00a8" /></p>
      <label><SfProjectMessage id="/source_5df1656c2d053a45c1cbe99e" params={{p0: (<input value={value.location} maxLength={1000} onChange={e => change({location: e.target.value})}/>)}} /></label>
      <label><SfProjectMessage id="/source_1ccaa78c1682eb08060f1728" params={{p0: (<input value={value.timeLabel} maxLength={1000} onChange={e => change({timeLabel: e.target.value})}/>)}} /></label>
      <label><SfProjectMessage id="/source_53364aa52dd776170918da40" params={{p0: (<select value={value.openingCount} onChange={e => change({openingCount: Number(e.target.value)})}>{[3, 4, 5].map(n => <option key={n} value={n}><SfProjectMessage id="/source_8eaa29c22a00058b9bc80fa4" params={{p0: (n)}} /></option>)}</select>)}} /></label>
      <label><SfProjectMessage id="/source_9963ea7d807a40fbe5ba4437" params={{p0: (<select value={permissions.mode} onChange={e => permit({mode: e.target.value as ChatNarrativePermissionsV1['mode']})}><option value="story"><SfProjectMessage id="/source_d09ea8ca633df9471829f91a" /></option><option value="companionship"><SfProjectMessage id="/source_a3036d6d19de570c671a4bd4" /></option></select>)}} /></label>
      <label><SfProjectMessage id="/source_a36d86c1b101f2c0ca096f95" params={{p0: (<select value={permissions.intensity} onChange={e => permit({intensity: e.target.value as ChatNarrativePermissionsV1['intensity']})}><option value="everyday"><SfProjectMessage id="/source_f648d6712cf804d1769fac12" /></option><option value="tension"><SfProjectMessage id="/source_667ac497c6143059a669c6ca" /></option><option value="danger"><SfProjectMessage id="/source_cdb3630fa2780b8e00f53b16" /></option></select>)}} /></label>
      <fieldset><legend><SfProjectMessage id="/source_a3ed67416814f95406665cc1" /></legend>{triggers.map(([key, label]) => <label key={key}><input type="checkbox" checked={permissions.triggers.includes(key)} onChange={e => permit({triggers: e.target.checked ? [...permissions.triggers, key] : permissions.triggers.filter(t => t !== key)})}/>{label}</label>)}</fieldset>
      <fieldset><legend><SfProjectMessage id="/source_13f7d92523e146173c7bb897" /></legend>{kinds.map(([key, label]) => <label key={key}><input type="checkbox" checked={permissions.allowedNewFactKinds.includes(key)} onChange={e => permit({allowedNewFactKinds: e.target.checked ? [...permissions.allowedNewFactKinds, key] : permissions.allowedNewFactKinds.filter(t => t !== key), ...(!e.target.checked && key === 'observation' && permissions.allowInquiryResults ? {allowInquiryResults: false} : {})})}/>{label}</label>)}</fieldset>
      <label><SfProjectMessage id="/source_41777e8f8569efa6a2590b96" params={{p0: (<input type="checkbox" disabled={hasSourceDiscoveries} checked={permissions.allowActorSituationExpansion === true} onChange={e => permit({allowActorSituationExpansion: e.target.checked, ...(!e.target.checked && permissions.allowInquiryResults ? {allowInquiryResults: false} : {}), ...(!e.target.checked && permissions.allowActorThreadFollowups ? {allowActorThreadFollowups: false} : {}), ...(!e.target.checked && permissions.allowPlayerFollowupSituations ? {allowPlayerFollowupSituations: false} : {}), ...(!e.target.checked && permissions.maxDiscoveriesPerSituation ? {maxDiscoveriesPerSituation: 0} : {})})}/>)}} /></label>
      <label><SfProjectMessage id="/source_186fc6499717658f5d47266c" params={{p0: (<input type="checkbox" disabled={permissions.allowActorSituationExpansion !== true} checked={permissions.allowPlayerFollowupSituations === true} onChange={e => permit({allowPlayerFollowupSituations: e.target.checked})}/>)}} /></label>
      <label><SfProjectMessage id="/source_e09f48d5dd33dfc9699fc2c7" params={{p0: (<input type="checkbox" disabled={permissions.allowActorSituationExpansion !== true} checked={permissions.allowActorThreadFollowups === true} onChange={e => permit({allowActorThreadFollowups: e.target.checked})}/>)}} /></label>
      <label><SfProjectMessage id="/source_2506fd870697fecfe28edc08" params={{p0: (<input type="checkbox" disabled={permissions.allowActorSituationExpansion !== true || !permissions.allowedNewFactKinds.includes('observation') || permissions.maxNewFactsPerAction < 1} checked={permissions.allowInquiryResults === true} onChange={e => permit({allowInquiryResults: e.target.checked})}/>)}} /></label>
      <p className="col-span-full"><SfProjectMessage id="/source_fa550cf0f9973dde43eb87fb" /></p>
      <label><SfProjectMessage id="/source_164c62361ce154e8338309aa" params={{p0: (<select aria-label={sfProjectCopy.text("/source_cbc560a635530c00cd67ec4c")} disabled={permissions.allowActorSituationExpansion !== true} value={permissions.maxDiscoveriesPerSituation ?? 0} onChange={e => permit({maxDiscoveriesPerSituation: Number(e.target.value)})}><option value={0} disabled={hasSourceDiscoveries}><SfProjectMessage id="/source_b5eabdf81595259c0e815842" /></option>{[1, 2, 3].map(n => <option key={n} value={n}><SfProjectMessage id="/source_3c6cc577054c40ce2a473d23" params={{p0: (n)}} /></option>)}</select>)}} /></label>
      <p className="col-span-full"><SfProjectMessage id="/source_dddf19d072099aa194f99c4b" /></p>
      {hasSourceDiscoveries && <p className="col-span-full"><SfProjectMessage id="/source_7bd5d9580430cd16fae921df" /></p>}
      <label><SfProjectMessage id="/source_745e13442f5987998b079555" params={{p0: (<input type="number" min={1} max={8} value={permissions.maxActiveThreads} onChange={e => permit({maxActiveThreads: Number(e.target.value)})}/>)}} /></label>
      <label><SfProjectMessage id="/source_0c7421b3fa988e42cff1a4b8" params={{p0: (<input type="number" min={1} max={3} value={permissions.maxActionsPerTrigger} onChange={e => permit({maxActionsPerTrigger: Number(e.target.value)})}/>)}} /></label>
      <label><SfProjectMessage id="/source_eed73f752cef82f7d52c6921" params={{p0: (<input type="number" min={0} max={5} value={permissions.maxNewFactsPerAction} onChange={e => permit({maxNewFactsPerAction: Number(e.target.value), ...(Number(e.target.value) < 1 && permissions.allowInquiryResults ? {allowInquiryResults: false} : {})})}/>)}} /></label>
      <label><SfProjectMessage id="/source_9d2ce5f3eb1bf34e5370c49c" params={{p0: (<input type="number" min={100} max={8000} value={permissions.maxActionCharacters} onChange={e => permit({maxActionCharacters: Number(e.target.value)})}/>)}} /></label>
    </div>
  </section>
}
