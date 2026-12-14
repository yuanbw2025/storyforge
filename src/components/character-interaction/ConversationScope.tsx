import { getLang } from '../../i18n'
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import type {CharacterInteractionRuntimeState} from '../../lib/types'

export function chatAudienceLabel(keys: string[] | null | undefined, interaction: CharacterInteractionRuntimeState): string {
  return keys == null ? getSfHelperCopy().text('/source_9f1b210fba9fb9d7af0a8773') : keys.filter(key => key !== interaction.playerKey)
    .map(key => interaction.profiles.find(p => p.participantKey === key)?.name ?? key).join(getLang() === 'zh-CN' ? '、' : ', ')
}

export default function ConversationScope(props: {
  interaction: CharacterInteractionRuntimeState
  audienceKeys?: string[] | null
  disabled: boolean
  presenceDisabled: boolean
  onAudienceChange: (keys: string[] | null) => void
  onPresenceChange: (key: string, present: boolean) => void
}) {
  const sfProjectCopy = useSfProjectCopy()

  const {interaction, audienceKeys} = props
  const active = interaction.activeScene?.activeParticipantKeys ?? []
  const unavailable = audienceKeys?.some(key => !active.includes(key))
  return <div className="mb-2 space-y-2 text-xs" data-testid="chat-conversation-scope">
    <div className="flex flex-wrap items-center justify-between gap-2"><label className="chat-audience-choice"><SfProjectMessage id="/source_877d7b15d5dee8d0fb67e6e9" params={{p0: (<select aria-label={sfProjectCopy.text("/source_acb47ebb33df7742b1338f71")} value={audienceKeys == null ? '' : JSON.stringify(audienceKeys)} disabled={props.disabled}
        onChange={event => props.onAudienceChange(event.target.value ? JSON.parse(event.target.value) : null)}
        className="ml-2 max-w-full rounded border border-border bg-bg-base p-2">
        <option value=""><SfProjectMessage id="/source_9f1b210fba9fb9d7af0a8773" /></option>
        {interaction.profiles.map(profile => <option key={profile.participantKey} value={JSON.stringify([profile.participantKey])}><SfProjectMessage id="/source_bbefc103d5d91ba4a411169c" params={{p0: (profile.name), p1: (active.includes(profile.participantKey) ? '' : getSfHelperCopy().text("/source_c444f528801fa93ba6d9d2a1"))}} /></option>)}
        {audienceKeys && audienceKeys.length !== 1 && <option value={JSON.stringify(audienceKeys)}><SfProjectMessage id="/source_d622d246da4f47dd6b531a68" params={{p0: (chatAudienceLabel(audienceKeys, interaction))}} /></option>}
      </select>)}} /></label>
      <details><summary className="cursor-pointer py-2 text-text-muted"><SfProjectMessage id="/source_48cf91d1da63c4d24c81391f" /></summary><div className="mt-2 space-y-2">
        <p className="text-text-muted"><SfProjectMessage id="/source_6ff6958bd327ae9d1df558c3" /></p>
        {interaction.profiles.map(profile => <div key={profile.participantKey} className="flex items-center justify-between gap-3">
          <span>{profile.name} · {active.includes(profile.participantKey) ? <SfProjectMessage2 id="/source_c14539a6c8bda9436dfc9ec3" /> : <SfProjectMessage2 id="/source_d8c6289137c5e8b139db35e4" />}</span>
          <button type="button" disabled={props.presenceDisabled} onClick={() => props.onPresenceChange(profile.participantKey, !active.includes(profile.participantKey))}
            className="rounded border border-border px-3 py-2 disabled:opacity-40">{active.includes(profile.participantKey) ? <SfProjectMessage2 id="/source_cb00dd6e11a82a9ab037eb2b" params={{p0: (`${(profile.name)}`)}} /> : <SfProjectMessage2 id="/source_b7103da46214b7843db5326d" params={{p0: (`${(profile.name)}`)}} />}</button>
        </div>)}
      </div></details>
    </div>
    {audienceKeys != null && <p className="text-text-muted"><SfProjectMessage id="/source_d1b4cd67b646817070bfdd27" params={{p0: (chatAudienceLabel(audienceKeys, interaction))}} /></p>}
    {unavailable && <p role="status" className="text-warning"><SfProjectMessage id="/source_b9e8625f8d9b25f9388dfebc" /></p>}
    {!active.length && <p role="status" className="text-text-muted"><SfProjectMessage id="/source_4d1fed0097fba1f7d06980f4" /></p>}
  </div>
}
