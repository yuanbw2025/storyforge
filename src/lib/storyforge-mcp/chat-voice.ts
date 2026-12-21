import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValue } from '../agent/run/hash'
import { CHAT_VOICE_PREFERENCES_CHANGED, chatRoleVoiceV1, readChatVoicePreferencesV1, saveChatVoicePreferenceV1 } from '../character-interaction/voice-preferences'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertMcpAuthorization, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { readChat, type ChatPlayerReview } from './chat-player'

type Owner = WorkspaceOwnershipResolution
type Change = McpToolArguments['storyforge_chat_player_voice_change']
const moved = () => new McpActionError('conflict', new ProjectCopyText('/source_0f9b0c90ec63b928dcc26ceb', 'The device’s chat voice preferences changed.'))

async function voiceState(owner: Owner, sessionId: number) {
  const { view, interaction } = await readChat(owner, sessionId)
  const preference = readChatVoicePreferencesV1()
  const voices = (window.speechSynthesis?.getVoices() ?? []).map(voice => ({ voiceURI: voice.voiceURI, name: voice.name,
    language: voice.lang, isLocal: voice.localService, isDefault: voice.default }))
  const roles = interaction.profiles.map(role => ({ participantKey: role.participantKey, name: role.name,
    voiceURI: chatRoleVoiceV1(preference.preferences, view.runtimeSourceHash, role.participantKey) }))
  const summary = { sessionId, runtimeSourceHash: view.runtimeSourceHash, roles, voices, volume: preference.preferences.volume,
    storageAvailable: !preference.error }
  return { view, preference, summary: { ...summary, revision: await hashCanonicalValue(summary) } }
}

export async function getMcpChatVoice(owner: Owner, sessionId: number) {
  return (await voiceState(owner, sessionId)).summary
}

export async function prepareMcpChatVoiceChange(owner: Owner, input: Change) {
  const native = await voiceState(owner, input.sessionId)
  if (native.summary.revision !== input.expectedRevision) throw moved()
  if (native.preference.error) throw new McpActionError('not_available', new ProjectCopyText('/source_9c4df46ddbab7838ab3b1ccd', 'The native device voice settings could not be read.'))
  const { change } = input
  const { view } = native
  const review: ChatPlayerReview = { action: 'voice-change', scene: view.scene?.title, baseSequence: view.baseSequence }
  if (change.kind === 'voice') {
    const role = native.summary.roles.find(item => item.participantKey === change.participantKey)
    if (!role) throw mcpUnavailable()
    const voice = native.summary.voices.find(item => item.voiceURI === change.voiceURI)
    if (change.voiceURI && !voice) throw moved()
    review.voice = { kind: 'voice', label: voice?.name ?? '', role: role.name, local: voice?.isLocal }
  } else review.voice = { kind: 'volume', label: `${Math.round(change.volume * 100)}%` }
  return { ...native, review }
}

export async function changeMcpChatVoice(auth: McpAuthorization, input: Change) {
  const owner = await readAuthorizedWorkspace(auth)
  const { summary, preference } = await prepareMcpChatVoiceChange(owner, input)
  const current = readChatVoicePreferencesV1()
  if (current.error || JSON.stringify(current.preferences) !== JSON.stringify(preference.preferences)) throw moved()
  const { change } = input
  const previous = change.kind === 'volume' ? summary.volume : summary.roles.find(role => role.participantKey === change.participantKey)!.voiceURI
  const next = change.kind === 'volume' ? change.volume : change.voiceURI
  if (previous !== next) {
    assertMcpAuthorization(auth)
    const saved = saveChatVoicePreferenceV1(current, change.kind === 'volume' ? { volume: change.volume }
      : { sourceHash: summary.runtimeSourceHash, participantKey: change.participantKey, voiceURI: change.voiceURI })
    if (saved.error) throw new McpActionError('not_available', new ProjectCopyText('/source_82081bed6d05957264accb6a', 'The native device voice settings could not be saved.'))
    window.dispatchEvent(new Event(CHAT_VOICE_PREFERENCES_CHANGED))
  }
  const actual = await getMcpChatVoice(await readAuthorizedWorkspace(auth), input.sessionId)
  const verified = change.kind === 'volume' ? actual.volume : actual.roles.find(role => role.participantKey === change.participantKey)?.voiceURI
  if (verified !== next) throw moved()
  return { ...actual, changed: previous !== next }
}
