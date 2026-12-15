import { useTranslation } from '../../i18n'
import { preserveProjectUiMessage, projectUiMessageText } from '../../i18n/project-message-state'
import {getProjectCopy as getSfHelperCopy2} from "../../i18n/project-copy-browser"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import {useState} from 'react'
import type { AIProvider, CharacterInteractionRuntimeState } from '../../lib/types'
import type { ChatNarrativeTurnResumeV1, ChatPlayerTriggerV1 } from '../../lib/character-interaction/narrative-turn'
import {createChatScheduledDirectionV1, type ChatSchedulingModeV1} from '../../lib/character-interaction/narrative-scheduling'
import {resolveChatTurnAudienceV1} from '../../lib/character-interaction/narrative-audience'
import {chatNewTurnAllowanceV1, chatPreparedTurnAllowanceV1, chatSituationAndActionAllowanceV1} from '../../lib/character-interaction/narrative-budget'
import {chatSituationConstructionRequestV1} from '../../lib/character-interaction/narrative-progression'

export default function NarrativeControls(props: {
  interaction: CharacterInteractionRuntimeState
  runtimeSequence: number
  actionProvider?: AIProvider
  participantKey: string
  audienceKeys?: string[] | null
  onParticipantChange: (key: string) => void
  actionLimit: number
  onActionLimitChange: (limit: number) => void
  schedulingMode: ChatSchedulingModeV1
  onSchedulingModeChange: (mode: ChatSchedulingModeV1) => void
  disabled: boolean
  actionDisabled?: boolean
  onAdvance: (kind: ChatPlayerTriggerV1) => void
  turnResume: ChatNarrativeTurnResumeV1 | null
  onResume: () => void
  onCompare: (kind: ChatPlayerTriggerV1) => void
  comparisonDisabled?: boolean
  situationDisabled?: boolean
  onCreateSituation: (seed: string) => void
}) {
  const { lang } = useTranslation()
  const sfProjectCopy = useSfProjectCopy()

  const [seed, setSeed] = useState('')
  const {interaction, participantKey} = props
  const story = interaction.chatNarrative, scene = interaction.activeScene
  if (!story || !scene) return null
  const active = interaction.profiles.filter(p => scene.activeParticipantKeys.includes(p.participantKey) && (!props.audienceKeys || props.audienceKeys.includes(p.participantKey)))
  const trigger = story.triggers.slice(-1)[0]
  const canOpen = !interaction.messages.some(m => m.eventSequence > scene.startedAtSequence)
    && !story.triggers.some(t => t.kind === 'scene-start' && t.sourceEventSequence === scene.startedAtSequence)
  const automatic = props.schedulingMode !== 'manual'
  const disabled = props.disabled || !automatic && !participantKey
  const compareKind = canOpen && story.permissions.triggers.includes('scene-start') ? 'scene-start' : 'continue'
  const resumeActor = props.turnResume?.actorKey || participantKey
  const needsSituation = !!chatSituationConstructionRequestV1(interaction, resumeActor)
  function preview(kind: ChatPlayerTriggerV1, compare = false): {allowance: number; blockedReason?: string} {
    try {
      const source = kind === 'scene-start' ? scene!.startedAtSequence : props.runtimeSequence
      const conversation = resolveChatTurnAudienceV1(interaction, kind, source, props.audienceKeys)
      const direction = automatic ? createChatScheduledDirectionV1(interaction, {mode: props.schedulingMode as Exclude<ChatSchedulingModeV1, 'manual'>,
        kind, sourceSequence: source, actionLimit: props.actionLimit, audienceParticipantKeys: conversation.audienceParticipantKeys})
        : {actorKey: participantKey, actionLimit: props.actionLimit}
      return {allowance: chatNewTurnAllowanceV1(interaction, {sequence: props.runtimeSequence + 1, kind, sourceEventSequence: source,
        seed: null, direction: {...direction, ...conversation}}, direction.actorKey, compare)}
    } catch (error) {
      return {allowance: Infinity, blockedReason: projectUiMessageText(preserveProjectUiMessage(error, error instanceof Error ? error.message : sfProjectCopy.text('/source_bcd7fd1bbccfe8694869096d')), lang)}
    }
  }
  const next = preview(compareKind), comparison = preview(compareKind, true)
  const expands = comparison.allowance === 4
  const continuation = compareKind === 'continue' ? next : preview('continue')
  const returning = !canOpen && story.permissions.triggers.includes('return') ? preview('return') : null
  const resumeAllowance = props.turnResume ? chatPreparedTurnAllowanceV1(interaction, resumeActor) : 0
  const situationAllowance = chatSituationAndActionAllowanceV1()
  const insufficient = (allowance: number) => interaction.remainingDirectorBudget < allowance
  const allowanceHint = (allowance: number) => getSfHelperCopy().text("/source_7d9bf01429636b101b23dd7c",{p0:(`${(interaction.remainingDirectorBudget)}`),p1:(`${(allowance)}`)})
  return <section data-testid="chat-narrative-controls" className="space-y-2 rounded border border-border bg-bg-surface p-3">
    <div><h2 className="text-sm font-semibold">{story.situation.title}</h2><p className="mt-1 text-xs text-text-muted"><SfProjectMessage id="/source_478db497327c0074051e4fbb" params={{p0: (story.persona.name), p1: (story.situation.location), p2: (story.situation.timeLabel)}} /></p></div>
    {props.actionProvider === 'codex' && <details className="text-xs text-text-muted"><summary className="cursor-pointer"><SfProjectMessage id="/source_0e12f876c07c794b86fa0745" /></summary><p><SfProjectMessage id="/source_b0e84617999b6ce1da4a5a4a" /></p></details>}
    <details className="text-xs"><summary className="cursor-pointer text-text-muted"><SfProjectMessage id="/source_4c22ae8ecf812572f141336b" /></summary><ul className="mt-2 list-disc space-y-1 pl-4">{story.situation.facts.filter(f => f.audienceKeys.includes(interaction.playerKey)).map(f => <li key={f.factKey}>{f.text}</li>)}</ul></details>
    {active.length > 1 && !automatic && <label className="block text-xs"><SfProjectMessage id="/source_6a7946bd8ff41f82e79b68f4" params={{p0: (<select aria-label={sfProjectCopy.text("/source_248d1533a7c334ed1e79cd9a")} value={participantKey} disabled={props.disabled} onChange={event => props.onParticipantChange(event.target.value)} className="ml-2 max-w-full rounded border border-border bg-bg-base p-2"><option value=""><SfProjectMessage3 id="/source_fee1e44469747a3414d3adcc" /></option>{active.map(p => <option key={p.participantKey} value={p.participantKey}>{p.name}</option>)}</select>)}} /></label>}
    <p role="status" className="text-xs text-text-muted">{trigger?.controlHandoff?.version === 3 ? <SfProjectMessage2 id="/source_cc035b8e650ec55460aed2a6" /> : trigger?.status === 'waiting-player' ? <SfProjectMessage2 id="/source_a4d38843cd2282b9ab98ff8c" /> : <SfProjectMessage2 id="/source_d85123ce1a9cc6a6fe4345d3" />}</p>
    {props.turnResume && <div data-testid="chat-turn-resume" className="space-y-2 rounded border border-border p-3"><p className="text-xs text-text-muted"><SfProjectMessage id="/source_7545c9a5c788be9d4834aa02" params={{p0: (props.turnResume.pendingSituation ? getSfHelperCopy2().text("/source_6d7f5734a670b009b967aaab") : <><SfProjectMessage id="/source_1305b2997a92715d9d6b086a" params={{p0: (props.turnResume.remainingActions)}} /></>), p1: (props.turnResume.schedulingMode ? getSfHelperCopy2().text("/source_1322a18d2ee8cfed2a7b416e",{p0:(`${(props.turnResume.schedulingMode === 'natural' ? getSfHelperCopy2().text("/source_b93dbd25e46509559a6ac5f0") : getSfHelperCopy2().text("/source_8b17edad8d7445f554064e8c"))}`),p1:(`${(interaction.profiles.find(profile => profile.participantKey === props.turnResume!.actorKey)?.name ?? getSfHelperCopy2().text("/source_828e71cb4220bae1e80592ff"))}`)}) : <><SfProjectMessage id="/source_2758496d33c7be265d69cb9e" params={{p0: (props.turnResume.actorKey ? getSfHelperCopy2().text("/source_e32bf7eb7f36d97844f1f405",{p0:(`${(interaction.profiles.find(profile => profile.participantKey === props.turnResume!.actorKey)?.name ?? props.turnResume.actorKey)}`)}) : getSfHelperCopy2().text("/source_072b87ac7720e38994f554de"))}} /></>)}} /></p><button disabled={props.disabled || props.actionDisabled || !resumeActor || !!props.turnResume.blockedReason || insufficient(resumeAllowance) || needsSituation && props.situationDisabled} onClick={props.onResume} className="rounded border border-border px-3 py-2 text-xs disabled:opacity-40">{props.turnResume.pendingSituation ? <SfProjectMessage2 id="/source_bb36f5886b0841fd8179c997" /> : <SfProjectMessage2 id="/source_dd1f4fceb0a9ebc9cdd806f5" />}</button>{props.turnResume.blockedReason ? <p className="text-xs text-text-muted">{props.turnResume.blockedError?.formatNative(lang) ?? props.turnResume.blockedReason}</p> : insufficient(resumeAllowance) && <p className="text-xs text-text-muted">{allowanceHint(resumeAllowance)}</p>}</div>}
    <div className="flex flex-wrap gap-2">{canOpen && story.permissions.triggers.includes('scene-start') && <button disabled={disabled || props.actionDisabled || insufficient(next.allowance)} onClick={() => props.onAdvance('scene-start')} className="rounded bg-accent px-3 py-2 text-xs text-white disabled:opacity-40"><SfProjectMessage id="/source_6c60236fd4407b5202259727" /></button>}{story.permissions.triggers.includes('continue') && <button disabled={disabled || props.actionDisabled || insufficient(continuation.allowance)} onClick={() => props.onAdvance('continue')} className="rounded border border-border px-3 py-2 text-xs disabled:opacity-40"><SfProjectMessage id="/source_e48f4622148e4b90e60504dd" /></button>}{!canOpen && story.permissions.triggers.includes('return') && <button disabled={disabled || props.actionDisabled || !returning || insufficient(returning.allowance)} onClick={() => props.onAdvance('return')} className="rounded border border-border px-3 py-2 text-xs disabled:opacity-40"><SfProjectMessage id="/source_234395a9cdf8028d01db019d" /></button>}</div>
    {!disabled && (next.blockedReason ? <p className="text-xs text-text-muted">{next.blockedReason}</p> : insufficient(next.allowance) && <p className="text-xs text-text-muted">{allowanceHint(next.allowance)}</p>)}
    <details className="chat-narrative-tools text-xs" data-testid="chat-narrative-tools"><summary className="cursor-pointer py-2 text-text-muted"><SfProjectMessage id="/source_7cd5f4d99318365c288f34ac" /></summary><div className="mt-2 space-y-3">
    <label className="block text-xs"><SfProjectMessage id="/source_3f62e0015234c656ea318f82" params={{p0: (<select aria-label={sfProjectCopy.text("/source_d5ad51e243bc2c1b5dfb09fc")} value={props.schedulingMode} disabled={props.disabled} onChange={event => props.onSchedulingModeChange(event.target.value as ChatSchedulingModeV1)} className="ml-2 rounded border border-border bg-bg-base p-2"><option value="manual"><SfProjectMessage id="/source_237ee2bfd4076bf61d7a0c4d" /></option><option value="natural"><SfProjectMessage id="/source_b93dbd25e46509559a6ac5f0" /></option><option value="round-robin"><SfProjectMessage id="/source_8b17edad8d7445f554064e8c" /></option></select>), p1: (<span className="mt-1 block text-text-muted"><SfProjectMessage id="/source_d51bb8cb1c252e0565d56ee1" params={{p0: (automatic ? props.schedulingMode === 'natural' ? getSfHelperCopy2().text("/source_f25c9dcf0dce6d796eed4553") : getSfHelperCopy2().text("/source_db3b9e2b68026d8730e142c3") : getSfHelperCopy2().text("/source_1df4b14f224685e556370644"))}} /></span>)}} /></label>
    <label className="block text-xs"><SfProjectMessage id="/source_98dac35ef8a2698ce8ee0a52" params={{p0: (<select aria-label={sfProjectCopy.text("/source_684f5905933c76887d07ca13")} value={props.actionLimit} disabled={props.disabled} onChange={event => props.onActionLimitChange(Number(event.target.value))} className="ml-2 rounded border border-border bg-bg-base p-2">{Array.from({length: story.permissions.maxActionsPerTrigger}, (_, index) => index + 1).map(limit => <option key={limit} value={limit}>{limit === 1 ? <SfProjectMessage2 id="/source_ec5b93e9c5ceb0a8551343ba" /> : <SfProjectMessage2 id="/source_edd45900ec5e33cf63c45c99" params={{p0: (`${(limit)}`)}} />}</option>)}</select>), p1: (<span className="mt-1 block text-text-muted"><SfProjectMessage id="/source_e1be407d6dd06dc1fb5d9715" params={{p0: (story.permissions.allowActorSituationExpansion && getSfHelperCopy2().text("/source_0eb6a2cedec5e2b530dc09b3"))}} /></span>)}} /></label>
    {story.permissions.triggers.includes(compareKind) && <div className="space-y-2"><button disabled={disabled || props.comparisonDisabled || insufficient(comparison.allowance)} onClick={() => props.onCompare(compareKind)} className="rounded border border-border px-3 py-2 text-xs disabled:opacity-40">{expands ? <SfProjectMessage2 id="/source_d999882fca163ad1cc8eb32a" /> : <SfProjectMessage2 id="/source_642d36b7808f0df1d484a746" />}</button><p className="text-xs text-text-muted">{expands ? <SfProjectMessage2 id="/source_4bda6b4a51fb7b319d3683a2" /> : <SfProjectMessage2 id="/source_11fdf5737a14a6535c780f6f" />}</p></div>}
    {story.permissions.triggers.includes('player-seed') && <details className="text-xs"><summary className="cursor-pointer text-text-muted"><SfProjectMessage id="/source_827218a0627c30aa159723d4" /></summary><div className="mt-2 space-y-2"><p className="text-text-muted"><SfProjectMessage id="/source_6872e404d8b8664985152749" /></p><textarea aria-label={sfProjectCopy.text("/source_5242b24385331483fb465c00")} value={seed} maxLength={4000} disabled={props.disabled} onChange={event => setSeed(event.target.value)} placeholder={sfProjectCopy.text("/source_c89f72c923be8f4fca715637")} rows={3} className="w-full rounded border border-border bg-bg-base p-2" /><button disabled={disabled || props.situationDisabled || insufficient(situationAllowance) || !seed.trim()} onClick={() => props.onCreateSituation(seed.trim())} className="rounded border border-border px-3 py-2 disabled:opacity-40"><SfProjectMessage id="/source_9be7566ad15fbed88a99e6be" /></button>{insufficient(situationAllowance) && <p className="text-text-muted">{allowanceHint(situationAllowance)}</p>}</div></details>}
    </div></details>
  </section>
}
