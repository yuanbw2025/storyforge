import { verifyProductRuntimeSessionSourceV1 } from '../product-production/preview-source'
import { hashProductRuntimeStateV1, readProductRuntimeState } from '../product/runtime-core'
import { assertInstanceBinding } from '../product/runtime-instances'
import type { AiTownRuntimeStateV1, CharacterInteractionRuntimeState, WorkspaceScope } from '../types'
import { availableAiTownEventSeedsV1, isAiTownLocationReachableV1 } from './runtime'

export async function readAiTownInstanceV1(scope: WorkspaceScope, sessionId: number) {
  const session = await assertInstanceBinding(sessionId, scope)
  if (session.kind !== 'ai-town') throw new Error('[ai-town] 该存档不是 AI 小镇')
  const source = await verifyProductRuntimeSessionSourceV1({ scope, session })
  if (source.runtimePackage.productType !== 'ai-town' || !source.runtimePackage.town) throw new Error('[ai-town] 存档没有绑定有效的小镇 Build/Release')
  const state = await readProductRuntimeState(sessionId)
  if (!state.town || !state.interaction) throw new Error('[ai-town] 存档状态不符合小镇协议')
  return { session, state, town: state.town, interaction: state.interaction, source }
}

export async function readAiTownPlayerScreenV1(scope: WorkspaceScope, sessionId: number) {
  const native = await readAiTownInstanceV1(scope, sessionId)
  const { session, state, town, interaction } = native
  const residents = town.content.residents.flatMap(definition => {
    const current = town.residents[definition.residentKey]
    if (current?.residencyStatus !== 'resident' || current.locationKey !== town.player.locationKey) return []
    const participant = interaction.profiles.find(profile => profile.characterKey === definition.sourceCharacterResourceKey)
    return [{ residentKey: definition.residentKey, name: definition.name, activity: current.activity, mood: current.mood,
      canTalk: Boolean(participant && interaction.activeScene?.activeParticipantKeys.includes(participant.participantKey)) }]
  })
  const locations = town.content.map.locations.map(location => {
    const here = town.player.locationKey === location.key
    const residentCount = Object.values(town.residents).filter(resident => resident.residencyStatus === 'resident' && resident.locationKey === location.key).length
    const open = location.openSlots.includes(town.slot)
    return { key: location.key, title: location.title, x: location.x, y: location.y, here, open, residentCount,
      canMove: !here && open && residentCount < location.capacity && isAiTownLocationReachableV1(town.content, town.player.locationKey, location.key) }
  })
  const actions = availableAiTownEventSeedsV1(town.content, town).map(({ seed, available, reason }) => ({ key: seed.key, title: seed.title, available, reason }))
  const summary = { sessionId, title: session.title, townTitle: town.content.title, status: session.status, runtimeSourceHash: session.runtimeSourceHash,
    baseSequence: state.lastSequence, baseStateHash: await hashProductRuntimeStateV1(state), day: town.day, slot: town.slot, weatherKey: town.weatherKey,
    actionsRemaining: town.actionsRemaining, player: town.player, locations, routes: town.content.map.routes, residents, events: actions,
    sharedProject: town.sharedProject, offline: town.content.offline, offlineDaysSimulated: town.offlineDaysSimulated,
    pendingMajorChanges: town.pendingMajorChanges.filter(candidate => candidate.status === 'pending')
      .map(({ candidateKey, kind, title, residentKeys }) => ({ candidateKey, kind, title, residentKeys })), publicEventCount: town.latestPublicEvents.length,
    publicDigestCount: town.dailyDigests.length, scene: interaction.activeScene ? { key: interaction.activeScene.sceneKey } : null }
  return { ...native, summary }
}

export function resolveAiTownConversationTargetV1(town: AiTownRuntimeStateV1, interaction: CharacterInteractionRuntimeState, residentKey: string) {
  const definition = town.content.residents.find(resident => resident.residentKey === residentKey)
  const resident = town.residents[residentKey]
  if (!definition || resident?.residencyStatus !== 'resident' || resident.locationKey !== town.player.locationKey) return null
  const participant = interaction.profiles.find(profile => profile.characterKey === definition.sourceCharacterResourceKey)
  if (!participant || !interaction.activeScene?.activeParticipantKeys.includes(participant.participantKey)) return null
  return { definition, resident, participant }
}

export function projectAiTownObservableRelationshipsV1(town: AiTownRuntimeStateV1) {
  return Object.values(town.relationships).filter(edge => edge.toResidentKey === 'player').map(edge => ({
    key: edge.key, fromResidentKey: edge.fromResidentKey, toResidentKey: edge.toResidentKey,
    name: town.content.residents.find(resident => resident.residentKey === edge.fromResidentKey)?.name ?? edge.fromResidentKey,
    trust: edge.trust >= 60 ? '上升' : edge.trust < 35 ? '谨慎' : '尚在建立',
    intimacy: edge.intimacy >= 50 ? '熟悉' : '初识', wariness: edge.wariness >= 50 ? '明显' : '平稳',
    evidenceSequences: edge.evidenceSequences.slice(-3),
  }))
}
