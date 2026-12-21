import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { canonicalStringify } from '../agent/run/hash'
import { db } from '../db/schema'
import { evaluateCurrentProductEntryV1 } from '../product/product-catalog'
import { createProductRuntimeCheckpoint, readProductRuntimeState, readProductRuntimeStateVersion, readVerifiedProductRuntimeHeadV1 } from '../product/runtime-core'
import { hashProductProductionValueV2 } from '../product-production/hash'
import { availableTtrpgCharacterCurrencyV2 } from '../ttrpg/advancement'
import { ttrpgCampaignNavigationV1 } from '../ttrpg/campaign-navigation'
import { createCompleteTtrpgCharacterSheetV2 } from '../ttrpg/character-sheet'
import { parseTtrpgEffectPlanV2 } from '../ttrpg/effect-plan'
import { applyTtrpgEffectPlanToRuntimeV2, proposeTtrpgEffectChoiceToRuntimeV2 } from '../ttrpg/effect-runtime'
import { parseTtrpgItemCommandV2, type TtrpgItemCommandV2 } from '../ttrpg/item-ledger'
import { configureTtrpgSessionParticipantV2, readTtrpgSessionParticipantsV2 } from '../ttrpg/participants'
import {
  activateTtrpgCampaignSupplementV2, advanceTtrpgCharacterV1, changeTtrpgCampaignRosterV2, changeTtrpgSafetyStatus, commitTtrpgDeterministicFallbackV1,
  classifyTtrpgSubmittedIntentV2, commitTtrpgEffectPlanV2, commitTtrpgHumanGmNarrationV1, commitTtrpgIntentDispositionV2, commitTtrpgItemCommandV2,
  completeTtrpgCampaignEnding, completeTtrpgCampaignSessionV2, completeTtrpgRestV2, completeTtrpgSessionZero, customizeTtrpgPlayerCharacterV1,
  discoverTtrpgClue, openTtrpgCampaignScene, proposeTtrpgEffectChoiceV2,
  recordTtrpgHumanResponseV2, recordTtrpgVersionTransitionV2, recordTtrpgWorldEvolutionV2, resolveTtrpgEffectChoiceV2,
  startTtrpgCampaignSessionV2, submitTtrpgActionIntentV2, updateTtrpgTabletopV1, type FormalTtrpgCommandEnvelope,
} from '../ttrpg/runtime-api'
import { loadTtrpgRuntimeContentV1 } from '../ttrpg/runtime-content'
import { applyTtrpgTabletopOperationV1, parseTtrpgTabletopOperationV1, type TtrpgTabletopOperationV1 } from '../ttrpg/runtime-state'
import { createTtrpgViewerProjectionV1, planTtrpgSessionRecapCommitV2 } from '../ttrpg/viewer-projection'
import type { ProductRuntimeSession, ProductRuntimeState, TtrpgEffectAudienceV2, TtrpgEffectPlanV2, TtrpgSessionParticipantRecordV2 } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { recoverMcpRuntimeCheckpoint } from './runtime-checkpoints'

type Owner = WorkspaceOwnershipResolution
type Read = McpToolArguments['storyforge_ttrpg_scripted_table_read']
type Change = McpToolArguments['storyforge_ttrpg_scripted_table_change']
type ConfigureSeat = Extract<Change['change'], { kind: 'configure-seat' }>
type CharacterBuild = Extract<Change['change'], { kind: 'character-build' }>
type CharacterGrowth = Extract<Change['change'], { kind: 'character-grow' }>
type CharacterOptions = McpToolArguments['storyforge_ttrpg_scripted_character_options']
type CampaignChange = Extract<Change['change'], { kind: `gm-campaign-${string}` }>
type EffectChange = Extract<Change['change'], { kind: `gm-effect-${string}` }>
type HostChange = Extract<Change['change'], { kind: 'gm-narration' | 'gm-clue' | 'gm-rest' }> | CampaignChange | EffectChange
type Inventory = Extract<Change['change'], { kind: 'inventory' }>['operation']
type ItemPlan = { [Kind in TtrpgItemCommandV2['kind']]: Omit<Extract<TtrpgItemCommandV2, { kind: Kind }>, 'commandId'> }[TtrpgItemCommandV2['kind']]
type PlayChange = Exclude<Change['change'], { kind: 'session-zero' | 'configure-seat' | 'inventory' | 'tabletop' } | HostChange | CharacterBuild | CharacterGrowth>
type Seat = TtrpgSessionParticipantRecordV2
type ConfigurableConsent = keyof NonNullable<ConfigureSeat['settings']['consent']>
type Agreement = Awaited<ReturnType<typeof loadTtrpgRuntimeContentV1>>['campaign']['sessionZero']

export type ScriptedTableReview = {
  title: string; sequence: number; role: Read['viewer']['role'] | 'owner'; name: string
  action: Change['change']['kind'] | 'read' | 'kp-generate' | 'kp-candidate' | 'kp-original' | 'kp-adopt' | 'kp-reject'
    | 'decision-generate' | 'decision-candidate' | 'decision-original' | 'decision-adopt' | 'decision-reject'
    | 'continuation-preview' | 'continuation-create' | 'character-options' | 'media-list' | 'media-read'
    | 'media-generate' | 'media-resume' | 'media-retry' | 'media-cancel'
  detail?: string; text?: string; evidenceHash?: string; audience?: 'party' | 'gm-only' | 'clue-recipient'
  disposition?: Extract<PlayChange, { kind: 'intent-disposition' }>['disposition']
  narrationSource?: 'human' | 'rules'
  decisionKind?: McpToolArguments['storyforge_ttrpg_scripted_decision_generate']['task']['kind']
  inventoryAction?: Inventory['kind']
  tabletopOperation?: TtrpgTabletopOperationV1
  campaignMemory?: { summary: string; audience: 'party' | 'gm-only' | 'actor'; name?: string }
  agreement?: Agreement; characters?: string[]
}

export type ScriptedTableWitness = Pick<Change, 'baseSequence' | 'baseStateHash' | 'runtimeSourceHash' | 'seat'> & {
  kind: Change['change']['kind']; checkpointCommandId?: string
  seatSettings?: { seatKey: string; consentKeys: ConfigurableConsent[]; substitutionPolicyReviewed: boolean }
}

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_ba8403115273da3349c30964', 'Read the current scripted tabletop revision and its permitted options again.'))
const invalid = (message: string | ProjectCopyFragment) => new McpActionError('invalid_input', message)
const isHuman = (row: Seat) => row.controller === 'human' || row.controller === 'hybrid'
const seatSummary = (row: Seat) => ({ seatKey: row.seatKey, viewerKey: row.viewerKey, role: row.role === 'gm' ? 'host' : row.role,
  actorKey: row.actorKey, controller: row.controller, assignmentState: row.assignmentState, activation: row.activation, revision: row.revision })

async function readTable(owner: Owner, sessionId: number) {
  if (!evaluateCurrentProductEntryV1('upper.ttrpg').enterable) throw mcpUnavailable()
  const content = await loadTtrpgRuntimeContentV1({ scope: owner.scope, productRuntimeSessionId: sessionId }).catch(() => { throw mcpUnavailable() })
  const { session, campaign } = content
  const [head, rows] = await Promise.all([readVerifiedProductRuntimeHeadV1(session), readTtrpgSessionParticipantsV2(sessionId)])
  const product = head.state.ttrpg?.product
  if (!product || product.campaignKey !== campaign.campaignKey || !session.runtimeSourceHash) throw mcpUnavailable()
  const rosterHash = await hashProductProductionValueV2(rows)
  if ((await readProductRuntimeStateVersion(sessionId)).stateHash !== head.stateHash) throw changed()
  const characterNames = new Map(campaign.characterTemplates.map(item => [item.characterKey, item.name]))
  const summary = { sessionId, title: session.title, status: session.status, runtimeSourceHash: session.runtimeSourceHash,
    releaseId: session.productReleaseId, buildId: session.productBuildId, baseSequence: head.sequence,
    baseStateHash: head.stateHash, rosterHash, sessionZeroComplete: product.sessionZero.completed,
    openingSceneKey: product.openingSceneKey, safetyStatus: product.safety.status,
    agreement: campaign.sessionZero, requiredItemKeys: product.sessionZero.requiredItemKeys,
    seats: rows.map(row => ({ ...seatSummary(row), name: row.actorKey ? characterNames.get(row.actorKey) ?? row.actorKey : row.seatKey })) }
  return { ...content, state: head.state, product, rows, characterNames, summary }
}

type Table = Awaited<ReturnType<typeof readTable>>

function assertHead(table: Table, input: Pick<Read, 'baseSequence' | 'baseStateHash' | 'runtimeSourceHash' | 'rosterHash'>) {
  const head = table.summary
  if (head.baseSequence !== input.baseSequence || head.baseStateHash !== input.baseStateHash
    || head.runtimeSourceHash !== input.runtimeSourceHash || head.rosterHash !== input.rosterHash) throw changed()
}

function humanSeat(table: Table, viewer: Extract<Read['viewer'], { viewerKey: string }>, beforeSessionZero = false) {
  const role = viewer.role === 'host' ? 'gm' : 'player'
  const seat = table.rows.find(row => row.viewerKey === viewer.viewerKey && row.role === role)
  if (!seat || !isHuman(seat) || (seat.assignmentState !== 'claimed' && !(beforeSessionZero && seat.assignmentState === 'assigned'))
    || (!beforeSessionZero && seat.sessionZeroAcceptedAtSequence == null)) throw mcpUnavailable()
  return seat
}

function ownerGmSeat(table: Table) {
  const seat = table.rows.find(row => row.role === 'gm')
  if (!seat || seat.controller === 'vacant' || seat.assignmentState === 'vacant' || seat.assignmentState === 'left'
    || seat.sessionZeroAcceptedAtSequence == null) throw mcpUnavailable()
  return seat
}

function projectTable(table: Table, state: ProductRuntimeState, seat?: Seat) {
  return createTtrpgViewerProjectionV1({ state, campaign: table.campaign, rulePack: table.rulePack,
    role: seat?.role === 'gm' ? 'gm' : seat ? 'player' : 'spectator', actorKey: seat?.actorKey ?? null,
    participantControllers: Object.fromEntries(table.rows.flatMap(row => row.actorKey ? [[row.actorKey, row.controller]] : [])) })
}
export { projectTable as projectMcpScriptedTable }

function describe(table: Table, role: ScriptedTableReview['role'], action: ScriptedTableReview['action'], seat?: Seat): ScriptedTableReview {
  return { title: table.summary.title, sequence: table.summary.baseSequence, role, name: seat?.actorKey
    ? table.characterNames.get(seat.actorKey) ?? seat.actorKey : seat?.seatKey ?? '', action }
}

export async function readMcpScriptedTableCatalog(owner: Owner, sessionId: number) {
  return (await readTable(owner, sessionId)).summary
}

export async function readMcpScriptedHostTable(owner: Owner,
  input: Pick<Read, 'sessionId'> & { seat: { role: 'owner' } | { role: 'host'; viewerKey: string } },
  expectedHead?: Pick<Read, 'baseSequence' | 'baseStateHash' | 'runtimeSourceHash' | 'rosterHash'>) {
  return readMcpScriptedTableSeat(owner, input, expectedHead)
}

export async function readMcpScriptedTableSeat(owner: Owner, input: Pick<Read, 'sessionId'> & { seat: Change['seat'] },
  expectedHead?: Pick<Read, 'baseSequence' | 'baseStateHash' | 'runtimeSourceHash' | 'rosterHash'>) {
  const table = await readTable(owner, input.sessionId)
  if (expectedHead) assertHead(table, expectedHead)
  const seat = input.seat.role === 'owner' ? ownerGmSeat(table) : humanSeat(table, input.seat)
  if (seat.role === 'player' && (!seat.actorKey || !table.product.sessionZero.selectedCharacterKeys.includes(seat.actorKey))) throw mcpUnavailable()
  return { table, seat, review: (action: ScriptedTableReview['action']) => describe(table, input.seat.role, action, seat) }
}

export async function readMcpScriptedKpSeat(owner: Owner, input: { sessionId: number; seat: Extract<Read['viewer'], { viewerKey: string }> },
  expectedHead?: Pick<Read, 'baseSequence' | 'baseStateHash' | 'runtimeSourceHash' | 'rosterHash'>) {
  const access = await readMcpScriptedTableSeat(owner, input, expectedHead)
  const { table, seat } = access
  const keeper = table.rows.find(row => row.role === 'gm')
  if (seat.actorKey && (keeper?.controller !== 'ai' || !keeper.consent.aiIdentityDisclosed)) throw mcpUnavailable()
  return access
}

export async function prepareMcpScriptedTableRead(owner: Owner, input: Read) {
  const table = await readTable(owner, input.sessionId)
  assertHead(table, input)
  const { viewer } = input
  const seat = 'viewerKey' in viewer ? humanSeat(table, viewer) : viewer.role === 'owner' ? ownerGmSeat(table) : undefined
  if (seat?.actorKey && !table.product.sessionZero.selectedCharacterKeys.includes(seat.actorKey)) throw mcpUnavailable()
  const view = projectTable(table, table.state, seat)
  const routes = seat ? ttrpgCampaignNavigationV1(table.state, table.campaign) : undefined
  const hostOptions = seat?.role === 'gm' ? scriptedHostOptions(table) : undefined
  const inventoryOptions = seat ? { recipients: inventoryRecipients(table, view),
    definitions: seat.role === 'gm' ? table.rulePack.items.map(item => ({ definitionRef: item.key, title: item.name })) : undefined } : undefined
  const privateGuidance = seat?.role === 'player' ? table.product.privateGuidance?.filter(row => row.actorKey === seat.actorKey) : undefined
  return { review: describe(table, input.viewer.role, 'read', seat), view: { ...table.summary, view, routes, hostOptions, inventoryOptions, privateGuidance } }
}

function editableCharacter(table: Table, actorKey: string, seat?: Seat) {
  if (table.product.sessionZero.completed || table.state.ttrpg?.scene) throw changed()
  if (seat?.role === 'player' && seat.actorKey !== actorKey) throw mcpUnavailable()
  const template = table.campaign.characterTemplates.find(row => row.characterKey === actorKey && row.role === 'player')
  const entity = table.state.entities[actorKey]
  if (!template || !entity) throw mcpUnavailable()
  const attributes = table.rulePack.attributes.map(rule => ({ key: rule.key, title: rule.name, minimum: rule.minimum, maximum: rule.maximum,
    value: typeof entity.attributes[rule.key] === 'number' ? Number(entity.attributes[rule.key]) : template.attributes[rule.key] }))
  const budget = table.rulePack.attributes.reduce((sum, rule) => sum + template.attributes[rule.key], 0)
  const saved = table.product.characterCustomizations.find(row => row.characterKey === actorKey)
  const card = saved?.characterSheet ?? template.characterSheet ?? createCompleteTtrpgCharacterSheetV2({ template, rulePack: table.rulePack })
  return { name: entity.name, description: saved?.description ?? template.description, attributes, budget, card }
}

export async function prepareMcpScriptedCharacterOptions(owner: Owner, input: CharacterOptions) {
  const table = await readTable(owner, input.sessionId)
  assertHead(table, input)
  const seat = input.seat.role === 'owner' ? undefined : humanSeat(table, input.seat, true)
  const build = editableCharacter(table, input.actorKey, seat)
  return { review: { ...describe(table, input.seat.role, 'character-options', seat), detail: build.name },
    build: { actorKey: input.actorKey, name: build.name, description: build.description,
      attributes: build.attributes, budget: build.budget, card: build.card } }
}

function reviewSeatSettings(table: Table, seat: Seat | undefined, change: ConfigureSeat) {
  const target = table.rows.find(row => row.seatKey === change.seatKey)
  if (!target) throw mcpUnavailable()
  if (target.revision !== change.expectedRevision) throw changed()
  const ownSeat = seat?.seatKey === target.seatKey
  if (seat?.role === 'player' && !ownSeat) throw mcpUnavailable()
  const { settings } = change
  if (!ownSeat && (settings.assignmentState === 'claimed' || settings.substitutionPolicy && settings.substitutionPolicy !== 'never'
    || Object.keys(settings.consent ?? {}).some(key => key !== 'aiIdentityDisclosed'))) {
    throw invalid(new ProjectCopyText('/source_fe369bc34df7957249d72324', 'A human must confirm their own consent or seat claim.'))
  }
  const requester = seat ?? table.rows.find(row => row.role === 'gm')
  if (!requester) throw mcpUnavailable()
  return { target, requester }
}

function reviewSessionZero(table: Table, change: Extract<Change['change'], { kind: 'session-zero' }>) {
  const sameAgreement = canonicalStringify([...change.acceptedItemKeys].sort()) === canonicalStringify([...table.summary.requiredItemKeys].sort())
  const selected = new Set(change.characterKeys)
  const { minimum, maximum } = table.campaign.playerCount
  if (!sameAgreement || selected.size !== change.characterKeys.length || selected.size < minimum || selected.size > maximum) throw changed()
  if (change.characterKeys.some(key => !table.rows.some(row => row.role === 'player' && row.actorKey === key))) throw mcpUnavailable()
  return change.characterKeys.map(key => table.characterNames.get(key) ?? key)
}

function scriptedHostOptions(table: Table) {
  const active = table.session.status === 'active' && table.product.safety.status === 'active' && !table.product.ending
  const scene = active ? table.campaign.scenes.find(row => row.sceneKey === table.state.ttrpg?.scene?.sceneKey) : undefined
  const actions = table.product.actionHistory
  const latest = scene ? actions[actions.length - 1] : undefined
  const narration = latest?.receipt && latest.receipt.context.sceneKey === scene?.sceneKey
    && !table.product.gmNarrations.some(row => row.actionSequence === latest.eventSequence)
    ? { actionSequence: latest.eventSequence, actorKey: latest.actorKey, actorName: table.characterNames.get(latest.actorKey), actionKey: latest.actionKey }
    : null
  const effectLedger = table.product.effectLedger
  const consequence = scene && latest?.receipt?.context.sceneKey === scene.sceneKey && effectLedger
    && !effectLedger.entries.some(row => row.sourceEventId === `event.${latest.eventSequence}`)
    && !effectLedger.pendingChoices.some(row => row.actionSequence === latest.eventSequence)
    ? { actionSequence: latest.eventSequence, actionKey: latest.actionKey, actorKey: latest.actorKey, sceneKey: scene.sceneKey,
      clocks: table.product.clockCatalog ?? [],
      permittedClueKeys: scene.clueKeys.filter(key => table.campaign.clues.some(clue => clue.clueKey === key && clue.visibility !== 'gm-only')) }
    : null
  const clues = table.campaign.clues.flatMap(clue => {
    if (!scene?.clueKeys.includes(clue.clueKey) || clue.visibility === 'gm-only') return []
    const discovered = table.product.discoveredClues.find(row => row.clueKey === clue.clueKey)
    if (discovered?.visibility === 'party') return []
    const visibility = discovered || clue.visibility === 'public' ? ['party'] as const : ['private', 'party'] as const
    return [{ clueKey: clue.clueKey, title: clue.title, description: clue.description, visibility }]
  })
  const recipients = table.summary.seats.filter(row => row.actorKey && table.product.sessionZero.selectedCharacterKeys.includes(row.actorKey))
    .map(row => ({ actorKey: row.actorKey!, name: row.name }))
  const rests = active && table.product.abilityStates && table.state.ttrpg?.encounter?.status !== 'active' && recipients.length
    ? ['short-rest', 'long-rest'] as const : [] as const
  return { narration, consequence, clues, recipients, rests }
}

function scriptedEffectCommand(table: Table, seat: Seat, change: EffectChange, consequence: ReturnType<typeof scriptedHostOptions>['consequence']) {
  if (consequence?.actionSequence !== change.actionSequence) throw changed()
  const { sceneKey, actorKey, permittedClueKeys } = consequence
  const action = table.product.actionHistory.find(row => row.eventSequence === change.actionSequence)
  if (!action) throw changed()
  const proposal = change.kind === 'gm-effect-propose'
  const ownerActorKey = proposal ? change.ownerActorKey : actorKey
  const present = new Set(table.state.ttrpg?.turnOrder)
  if (proposal && (!present.has(ownerActorKey) || !table.product.sessionZero.selectedCharacterKeys.includes(ownerActorKey))) throw mcpUnavailable()
  if (change.effects.some(effect => {
    if (effect.family === 'story' && effect.operation === 'clue.discover') {
      return !present.has(effect.targetRef) || !permittedClueKeys.includes(effect.storyKey)
    }
    if (effect.family === 'story') {
      return !present.has(effect.targetRef) && effect.targetRef !== sceneKey && effect.targetRef !== table.product.campaignKey
    }
    return !present.has(effect.targetRef) || (effect.family === 'item' && effect.destinationRef != null && !present.has(effect.destinationRef))
  })) throw mcpUnavailable()
  const audience: TtrpgEffectAudienceV2 = proposal || change.audience === 'actor' ? `actor:${ownerActorKey}` : change.audience
  const input: Omit<TtrpgEffectPlanV2, 'idempotencyKey'> = {
    schema: 'storyforge.ttrpg-effect-plan', version: 2, planKey: `action-consequence.${action.eventSequence}`,
    sourceEventId: `event.${action.eventSequence}`, ruleRef: action.actionKey, degree: action.outcome === 'automatic' ? 'success' : action.outcome,
    status: proposal ? 'pending-choice' : 'immediate', reason: change.reason, audience, effects: change.effects,
  }
  const eventSequence = table.summary.baseSequence + 1
  const nativePreview = { state: table.state, rulePack: table.rulePack, eventSequence }
  const previewKey = 'mcp-review.scripted-effect'
  let plan: TtrpgEffectPlanV2
  try {
    plan = parseTtrpgEffectPlanV2({ ...input, idempotencyKey: previewKey })
    if (proposal) {
      proposeTtrpgEffectChoiceToRuntimeV2({ ...nativePreview, plan, ownerActorKey, actionSequence: change.actionSequence })
      for (const effect of plan.effects) applyTtrpgEffectPlanToRuntimeV2({ ...nativePreview, plan: { ...plan, status: 'immediate', effects: [effect] } })
    } else {
      applyTtrpgEffectPlanToRuntimeV2({ ...nativePreview, plan })
    }
  } catch {
    throw invalid(new ProjectCopyText('/source_7df20b172f8de75c7c8634e2', 'The selected effects do not form a legal native plan at this tabletop revision.'))
  }
  return { detail: `#${action.eventSequence} · ${table.characterNames.get(ownerActorKey) ?? ownerActorKey} · ${action.actionKey}`,
    text: JSON.stringify({ reason: plan.reason, audience: plan.audience, effects: plan.effects }, null, 2),
    run: (envelope: FormalTtrpgCommandEnvelope) => {
      const command = { ...envelope, plan: { ...plan, idempotencyKey: envelope.commandId }, actionSequence: action.eventSequence }
      return proposal ? proposeTtrpgEffectChoiceV2({ ...command, ownerActorKey, gmKey: seat.viewerKey }) : commitTtrpgEffectPlanV2(command)
    } }
}

function hostCommand(table: Table, seat: Seat, change: HostChange) {
  if (seat.role !== 'gm') throw mcpUnavailable()
  if (isCampaignChange(change)) return campaignCommand(table, seat.viewerKey, change)
  const options = scriptedHostOptions(table)
  switch (change.kind) {
    case 'gm-effect-apply':
    case 'gm-effect-propose':
      return scriptedEffectCommand(table, seat, change, options.consequence)
    case 'gm-narration': {
      if (options.narration?.actionSequence !== change.actionSequence) throw changed()
      const { narration } = change
      return { detail: `#${change.actionSequence} · ${options.narration.actorName ?? options.narration.actorKey}`,
        narrationSource: narration.source, text: narration.source === 'human' ? narration.text : undefined,
        run: (envelope: FormalTtrpgCommandEnvelope) => narration.source === 'human'
          ? commitTtrpgHumanGmNarrationV1({ ...envelope, actionSequence: change.actionSequence, text: narration.text, gmKey: seat.viewerKey })
          : commitTtrpgDeterministicFallbackV1({ ...envelope, actionSequence: change.actionSequence }) }
    }
    case 'gm-clue': {
      const recipient = options.recipients.find(row => row.actorKey === change.actorKey)
      const clue = options.clues.find(row => row.clueKey === change.clueKey)
      if (!recipient || !clue || !clue.visibility.some(item => item === change.visibility)) throw mcpUnavailable()
      return { detail: `${clue.title} · ${recipient.name}`, text: clue.description,
        audience: change.visibility === 'private' ? 'clue-recipient' as const : 'party' as const,
        run: (envelope: FormalTtrpgCommandEnvelope) => discoverTtrpgClue({ ...envelope, actorKey: recipient.actorKey,
          clueKey: clue.clueKey, visibility: change.visibility }) }
    }
    case 'gm-rest': {
      if (!options.rests.some(kind => kind === change.rest)) throw changed()
      const reason = change.rest === 'short-rest' ? getProjectCopy().text('/source_7e6c423daa9aec25bd0d5e09') : getProjectCopy().text('/source_0f7bbc2446b3d4edf715c4cc')
      return { detail: options.recipients.map(row => row.name).join('、'), text: reason,
        run: (envelope: FormalTtrpgCommandEnvelope) => completeTtrpgRestV2({ ...envelope,
          restKey: `rest.${envelope.baseSequence + 1}.${change.rest}`, kind: change.rest, actorKeys: options.recipients.map(row => row.actorKey),
          gmKey: seat.viewerKey, reason }) }
    }
  }
}

function isCampaignChange(change: Change['change']): change is CampaignChange {
  return change.kind.startsWith('gm-campaign-')
}

function campaignCommand(table: Table, gmKey: string, change: CampaignChange) {
  const continuity = table.state.ttrpg?.campaign
  if (!continuity || table.product.safety.status !== 'active') throw changed()
  if (change.kind === 'gm-campaign-complete') {
    const session = continuity.playSessions.find(row => row.sessionKey === change.sessionKey && row.status === 'active')
    if (!session || continuity.activeSessionKey !== session.sessionKey) throw changed()
    const memory = change.memory
    if (memory?.audience === 'actor' && !session.participantKeys.includes(memory.actorKey)) throw mcpUnavailable()
    const authorMemory = memory && { summary: memory.summary,
      audience: memory.audience === 'actor' ? `actor:${memory.actorKey}` as const : memory.audience }
    const recap = planTtrpgSessionRecapCommitV2({ state: table.state, campaign: table.campaign, rulePack: table.rulePack,
      sessionKey: session.sessionKey, participantKeys: session.participantKeys, completionSequence: table.summary.baseSequence + 1,
      publicSupplement: change.publicSupplement, memory: authorMemory })
    return { detail: session.title, text: recap.summary, campaignMemory: memory && { summary: memory.summary, audience: memory.audience,
      name: memory.audience === 'actor' ? table.characterNames.get(memory.actorKey) ?? memory.actorKey : undefined },
      run: (envelope: FormalTtrpgCommandEnvelope) => completeTtrpgCampaignSessionV2({ ...envelope, ...recap, sessionKey: session.sessionKey, gmKey }) }
  }
  if (continuity.activeSessionKey) throw changed()
  if (change.kind === 'gm-campaign-supplement') {
    const contentHash = change.contentHash ?? table.product.rulePackContentHash
    return { detail: `${change.title} · ${change.sourceRef}`, text: contentHash,
      run: (envelope: FormalTtrpgCommandEnvelope) => activateTtrpgCampaignSupplementV2({ ...envelope,
        supplementKey: `supplement.${envelope.baseSequence + 1}`, title: change.title, contentHash, sourceRef: change.sourceRef,
        gmKey, compatibility: 'same-release' }) }
  }
  if (change.kind === 'gm-campaign-world-candidate') {
    const last = [...continuity.playSessions].reverse().find(row => row.status === 'completed')
    if (!last) throw changed()
    const categories = { character: getProjectCopy().text('/source_acae74bd42b4e88a0af84292'), location: getProjectCopy().text('/source_55b8aaed71d132f626a13a11'), faction: getProjectCopy().text('/source_3816683fc0d09f354ff93372'), artifact: getProjectCopy().text('/source_ab42f07de8c8c114c5faf0ea'), event: getProjectCopy().text('/source_f5ced5fcd365b81c6d728cf7'), lore: getProjectCopy().text('/source_d9b0425b985b71f443eaef59') }
    return { detail: `${last.title} · ${categories[change.category]}`, text: change.summary,
      run: (envelope: FormalTtrpgCommandEnvelope) => recordTtrpgWorldEvolutionV2({ ...envelope, status: 'proposed',
        candidateKey: `world-evolution.${envelope.baseSequence + 1}`, sourceSessionKey: last.sessionKey,
        category: change.category, summary: change.summary, gmKey }) }
  }
  if (change.kind === 'gm-campaign-world-decision') {
    const candidate = continuity.worldEvolution.find(row => row.candidateKey === change.candidateKey)
    if (!candidate || candidate.status !== 'proposed') throw changed()
    const status = change.status === 'approved-for-world-review' ? getProjectCopy().text('/source_bc2cd5d246af05fbe8f93178') : getProjectCopy().text('/source_94019b7718aff05139b06dcb')
    return { detail: `${status} · ${candidate.sourceSessionKey} · ${candidate.candidateKey}`, text: candidate.summary,
      run: (envelope: FormalTtrpgCommandEnvelope) => recordTtrpgWorldEvolutionV2({ ...envelope, candidateKey: candidate.candidateKey,
        category: candidate.category, summary: candidate.summary, sourceSessionKey: candidate.sourceSessionKey,
        status: change.status, targetWorldRef: candidate.targetWorldRef, gmKey }) }
  }
  if (change.kind === 'gm-campaign-version-plan') {
    return { detail: `${change.campaignKey} · ${change.rulePackContentHash}`, text: change.notes,
      run: (envelope: FormalTtrpgCommandEnvelope) => recordTtrpgVersionTransitionV2({ ...envelope,
        transitionKey: `transition.${envelope.baseSequence + 1}`, toRulePackContentHash: change.rulePackContentHash, toCampaignKey: change.campaignKey,
        compatibility: 'manual-migration', status: 'planned', notes: change.notes, gmKey }) }
  }
  if (table.product.ending) throw changed()
  const active = continuity.roster.filter(row => row.status === 'active')
  if (change.kind === 'gm-campaign-start') {
    if (!active.length) throw changed()
    const ordinal = continuity.playSessions.length + 1
    const sessionKey = `session.${ordinal}`
    const title = change.title || getProjectCopy().text('/source_12516c33c9eca7ed66798073', { p0: ordinal })
    const participantKeys = active.map(row => row.characterKey)
    return { detail: title, characters: participantKeys.map(key => table.characterNames.get(key) ?? key),
      run: (envelope: FormalTtrpgCommandEnvelope) => startTtrpgCampaignSessionV2({ ...envelope, sessionKey, title, participantKeys, gmKey }) }
  }
  const entry = continuity.roster.find(row => row.characterKey === change.actorKey)
  if (!entry) throw mcpUnavailable()
  if (entry.status === 'retired' || entry.status === change.status || (entry.status === 'active' && active.length <= 1)
    || (entry.status === 'reserve' && change.status !== 'active')
    || (change.status === 'retired' && !continuity.playSessions.some(row => row.status === 'completed'))) throw changed()
  const status = { active: getProjectCopy().text('/source_bef6ddb5079d5ea0bdb7e215'), reserve: getProjectCopy().text('/source_e67f3f3d683a5e8658239c5e'), retired: getProjectCopy().text('/source_ed3ecf8f6af30c6728eb5918') }
  return { detail: `${table.characterNames.get(entry.characterKey) ?? entry.characterKey} · ${status[entry.status]} → ${status[change.status]}`,
    text: change.reason, run: (envelope: FormalTtrpgCommandEnvelope) => changeTtrpgCampaignRosterV2({ ...envelope,
      characterKey: entry.characterKey, status: change.status, reason: change.reason, gmKey }) }
}

function inventoryRecipients(table: Table, view: ReturnType<typeof projectTable>) {
  return view.actors.filter(row => table.state.ttrpg?.turnOrder.includes(row.actorKey)).map(row => ({ actorKey: row.actorKey, name: row.name }))
}

function planExistingItem(item: ReturnType<typeof projectTable>['inventory'][number] & { ownerRef: string },
  change: Exclude<Inventory, { kind: 'grant' }>, gm: boolean, recipient?: string): ItemPlan {
  const base = { instanceId: item.itemInstanceId, expectedOwnerRef: item.ownerRef }
  switch (change.kind) {
    case 'transfer':
      if (!recipient || recipient === item.ownerRef) throw mcpUnavailable()
      return { ...base, kind: 'transfer', destinationOwnerRef: recipient }
    case 'use':
      if (!item.canUse) throw changed()
      return { ...base, kind: 'use', amount: 1 }
    case 'equip':
      if (!item.allowedEquipSlots.length || item.equippedSlots.length || item.stateTags.includes('broken')) throw changed()
      return { ...base, kind: 'equip', slots: item.allowedEquipSlots }
    case 'unequip':
      if (!item.equippedSlots.length) throw changed()
      return { ...base, kind: 'unequip' }
    case 'attune':
      if (!item.requiresAttunement || item.attunedToActorRef === item.ownerRef) throw changed()
      return { ...base, kind: 'attune' }
    case 'repair':
      if (item.durability == null || item.maximumDurability == null || item.durability >= item.maximumDurability) throw changed()
      return { instanceId: base.instanceId, kind: 'repair', amount: 1 }
    case 'damage':
      if (!gm) throw mcpUnavailable()
      if (!item.durability) throw changed()
      return { instanceId: base.instanceId, kind: 'damage', amount: 1 }
    case 'remove':
      if (!gm) throw mcpUnavailable()
      return { ...base, kind: 'remove', quantity: item.quantity }
  }
}

function inventoryCommand(table: Table, seat: Seat, change: Inventory) {
  if (table.product.safety.status !== 'active' || table.product.ending || !table.product.inventory) throw changed()
  const view = projectTable(table, table.state, seat)
  const gm = seat.role === 'gm'
  const recipient = 'recipient' in change ? inventoryRecipients(table, view).find(row => row.actorKey === change.recipient) : undefined
  const requestedBy = gm ? { role: 'gm' as const, actorKey: seat.viewerKey } : { role: 'player' as const, actorKey: seat.actorKey! }
  const execute = (plan: ItemPlan, envelope: FormalTtrpgCommandEnvelope) => commitTtrpgItemCommandV2({
    ...envelope, command: { ...plan, commandId: envelope.commandId }, requestedBy,
  })
  if (change.kind === 'grant') {
    const item = table.rulePack.items.find(row => row.key === change.definitionRef)
    if (!gm || !item || !recipient) throw mcpUnavailable()
    return { detail: `${item.name} ×1 · ${recipient.name}`, inventoryAction: change.kind,
      run: (envelope: FormalTtrpgCommandEnvelope) => execute({ kind: 'grant', instanceId: `item.manual.${envelope.baseSequence + 1}.${item.key}`,
        definitionRef: item.key, quantity: 1, ownerRef: recipient.actorKey, locationRef: null, eventId: `event.${envelope.baseSequence + 1}` }, envelope) }
  }
  const item = view.inventory.find(row => row.itemInstanceId === change.instanceId)
  if (!item?.ownerRef || (!gm && item.ownerRef !== seat.actorKey)) throw mcpUnavailable()
  const plan = planExistingItem({ ...item, ownerRef: item.ownerRef }, change, gm, recipient?.actorKey)
  const quantity = change.kind === 'remove' ? ` ×${item.quantity}` : ''
  return { detail: `${item.title}${quantity}${recipient ? ` · ${recipient.name}` : ''}`, inventoryAction: change.kind,
    run: (envelope: FormalTtrpgCommandEnvelope) => execute(plan, envelope) }
}

function tabletopCommand(table: Table, seat: Seat, operation: TtrpgTabletopOperationV1) {
  if (table.product.safety.status !== 'active' || table.product.ending
    || table.state.ttrpg?.scene?.status !== 'active' || !table.product.tabletop) throw changed()
  const view = projectTable(table, table.state, seat).tabletop
  if (!view) throw mcpUnavailable()
  const role = seat.role === 'gm' ? 'gm' as const : 'player' as const
  const actorKey = role === 'gm' ? seat.viewerKey : seat.actorKey!
  try {
    applyTtrpgTabletopOperationV1({ tabletop: structuredClone(table.product.tabletop), role, actorKey, operation,
      sequence: table.summary.baseSequence + 1 })
  } catch { throw mcpUnavailable() }
  const token = 'tokenKey' in operation ? view.tokens.find(item => item.tokenKey === operation.tokenKey) : undefined
  const fog = operation.kind === 'set-fog' ? view.fog.find(item => item.fogKey === operation.fogKey) : undefined
  const layer = operation.kind === 'set-layer' ? view.layers.find(item => item.layerKey === operation.layerKey) : undefined
  const name = token ? table.characterNames.get(token.entityKey) ?? token.tokenKey : fog?.title ?? fog?.fogKey ?? layer?.title ?? layer?.layerKey
  if (!name) throw mcpUnavailable()
  return { detail: name, tabletopOperation: operation,
    run: (envelope: FormalTtrpgCommandEnvelope) => updateTtrpgTabletopV1({ ...envelope, role, actorKey, operation }) }
}

function characterBuildCommand(table: Table, change: CharacterBuild, seat?: Seat) {
  const current = editableCharacter(table, change.actorKey, seat)
  if (Object.keys(change.attributes).length !== current.attributes.length || current.attributes.some(rule => {
    const value = change.attributes[rule.key]
    return !Number.isInteger(value) || value < rule.minimum || value > rule.maximum
  }) || Object.values(change.attributes).reduce((sum, value) => sum + value, 0) !== current.budget) {
    throw invalid(new ProjectCopyText('/source_2847f68c5805534c94ec0206', 'Use the frozen character attribute limits and exact starting budget.'))
  }
  return { detail: getProjectCopy().text('/source_90284f5634273d13d889c47b', { p0: current.name, p1: current.budget }), text: JSON.stringify({ name: change.name, description: change.description,
    attributes: change.attributes, identity: change.identity }, null, 2),
    run: (envelope: FormalTtrpgCommandEnvelope) => customizeTtrpgPlayerCharacterV1({ ...envelope, characterKey: change.actorKey,
      name: change.name, description: change.description, attributes: change.attributes, identity: change.identity }) }
}

function characterGrowthCommand(table: Table, change: CharacterGrowth, seat: Seat) {
  if (table.product.ending || table.product.safety.status !== 'active') throw changed()
  if (seat.role === 'player' && seat.actorKey !== change.actorKey) throw mcpUnavailable()
  const actor = projectTable(table, table.state, seat).actors.find(row => row.actorKey === change.actorKey && row.role === 'player')
  if (!actor || !table.product.sessionZero.selectedCharacterKeys.includes(change.actorKey)) throw mcpUnavailable()
  const { kind } = change.growth
  const targetKey = 'targetKey' in change.growth ? change.growth.targetKey : kind
  const advancement = table.rulePack.advancement
  const cost = { attribute: advancement.attributeIncreaseCost, skill: advancement.skillIncreaseCost,
    level: advancement.levelIncreaseCost, rank: advancement.rankIncreaseCost }[kind] ?? advancement.attributeIncreaseCost
  if (availableTtrpgCharacterCurrencyV2(table.product, change.actorKey) < cost) throw changed()
  const target = kind === 'attribute' ? table.rulePack.attributes.find(row => row.key === targetKey)?.name
    : kind === 'skill' ? table.rulePack.actions.find(row => row.key === targetKey)?.name : kind === 'rank' ? getProjectCopy().text('/source_0c5d342f9054d4c9dcf8ddc5') : getProjectCopy().text('/source_337717173807004592120874')
  return { detail: `${actor.name} · ${target ?? targetKey} · ${cost} ${advancement.currencyName}`,
    run: (envelope: FormalTtrpgCommandEnvelope) => advanceTtrpgCharacterV1({ ...envelope, characterKey: change.actorKey, kind, targetKey }) }
}

function playerCommand(table: Table, seat: Seat, change: PlayChange) {
  const view = projectTable(table, table.state, seat)
  if (table.product.ending || (table.product.safety.status === 'paused' && change.kind !== 'safety')) throw changed()
  // Follow the named, visible actions in the native tabletop's own projection.
  switch (change.kind) {
    case 'scene-open': {
      const routes = ttrpgCampaignNavigationV1(table.state, table.campaign)
      const previous = view.scenes.find(scene => scene.status === 'current')
      const scene = previous ? routes.nextScenes.find(item => item.sceneKey === change.sceneKey)
        : table.campaign.scenes.find(item => item.sceneKey === table.product.openingSceneKey && item.sceneKey === change.sceneKey)
      if (!scene || view.pendingEffectChoices.length || view.pendingHumanResponses.length) throw changed()
      return { detail: scene.title, checkpointName: previous ? getProjectCopy().text('/source_12208880564179c31e9b2819', { p0: previous.title ?? getProjectCopy().text('/source_f7031b9aa0db417bd1e4073d') }) : undefined,
        run: (envelope: FormalTtrpgCommandEnvelope) => openTtrpgCampaignScene({ ...envelope, sceneKey: change.sceneKey }) }
    }
    case 'action': {
      const actor = view.actors.find(item => item.actorKey === change.actorKey)
      const target = view.actors.find(item => item.actorKey === change.targetKey)
      if (!actor || (seat.role === 'player' ? actor.actorKey !== seat.actorKey : actor.role !== 'npc')
        || actor.actorKey !== view.turn.activeActorKey || view.pendingEffectChoices.length || view.pendingHumanResponses.length) throw mcpUnavailable()
      const rule = change.actionKey == null ? undefined : view.availableActions.find(item => item.actionKey === change.actionKey)
      if ((change.actionKey != null && !rule) || (change.targetKey != null && !target)) throw mcpUnavailable()
      return { detail: [actor.name, rule?.name, target?.name].filter(Boolean).join(' · '), text: change.text,
        run: (envelope: FormalTtrpgCommandEnvelope) => submitTtrpgActionIntentV2({ ...envelope, intentKey: envelope.commandId,
          actorKey: actor.actorKey, rawInput: change.text, goal: change.text, actionKey: change.actionKey,
          targetKey: change.targetKey, difficulty: rule?.defaultDifficulty ?? undefined,
          submittedBy: { role: seat.role === 'gm' ? 'gm' : 'player', viewerKey: seat.viewerKey } }) }
    }
    case 'intent-disposition': {
      const actor = view.actors.find(item => item.actorKey === change.actorKey)
      if (!actor || (seat.role === 'player' && (actor.actorKey !== seat.actorKey || change.disposition === 'interrupted'))
        || !table.state.ttrpg?.turnOrder.includes(actor.actorKey)) throw mcpUnavailable()
      const target = view.actors.find(item => item.actorKey === change.targetKey)
      const allowed = classifyTtrpgSubmittedIntentV2({ state: table.state, campaign: table.campaign, rulePack: table.rulePack,
        actorKey: actor.actorKey, actionKey: change.actionKey, targetKey: change.targetKey })
      if ((change.actionKey !== null && !allowed.suggestedActionKeys.includes(change.actionKey))
        || (change.disposition !== 'cancelled' && !change.actionKey) || (change.targetKey !== null && !target)) throw mcpUnavailable()
      const rule = table.rulePack.actions.find(item => item.key === change.actionKey)
      return { detail: [actor.name, rule?.name, target?.name].filter(Boolean).join(' · '), text: `${change.text}\n\n${change.reason}`,
        disposition: change.disposition,
        run: (envelope: FormalTtrpgCommandEnvelope) => commitTtrpgIntentDispositionV2({ ...envelope, intentKey: envelope.commandId,
          actorKey: actor.actorKey, rawInput: change.text, actionKey: change.actionKey, targetKey: change.targetKey,
          terminalStatus: change.disposition, reason: change.reason, submittedBy: { role: seat.role === 'gm' ? 'gm' : 'player', viewerKey: seat.viewerKey } }) }
    }
    case 'respond': {
      const pending = view.pendingHumanResponses.find(item => item.actorKey === seat.actorKey && item.actionReceiptKey === change.actionReceiptKey
        && item.actionSequence === change.actionSequence)
      if (seat.role !== 'player' || !pending) throw mcpUnavailable()
      if (change.response !== 'decline' && !change.text) throw invalid(new ProjectCopyText('/source_5468bfe1d810421c71926222', 'Provide the reviewed response text.'))
      return { detail: `#${change.actionSequence}`, audience: change.audience, text: change.response === 'decline' ? undefined : change.text,
        run: (envelope: FormalTtrpgCommandEnvelope) => recordTtrpgHumanResponseV2({ ...envelope, ...pending, kind: change.response,
          text: change.text, audience: change.audience, viewerKey: seat.viewerKey }) }
    }
    case 'choose-consequence': {
      const pending = view.pendingEffectChoices.find(item => item.choiceKey === change.choiceKey)
      const option = pending?.options.find(item => item.effectKey === change.effectKey)
      if (!pending || !option || (seat.role === 'gm'
        ? !table.rows.some(row => row.actorKey === pending.ownerActorKey && row.controller === 'ai')
        : pending.ownerActorKey !== seat.actorKey)) throw mcpUnavailable()
      return { detail: option.detail, text: pending.reason,
        run: (envelope: FormalTtrpgCommandEnvelope) => resolveTtrpgEffectChoiceV2({ ...envelope, choiceKey: pending.choiceKey,
          selectedEffectKey: option.effectKey, requestedBy: { role: seat.role === 'gm' ? 'gm' : 'player', actorKey: pending.ownerActorKey },
          gmKey: seat.role === 'gm' ? seat.viewerKey : undefined }) }
    }
    case 'safety': {
      if (change.status === table.product.safety.status) throw changed()
      if (change.status === 'paused' && !change.reason) throw invalid(new ProjectCopyText('/source_f6d3b92baeaf2b40bf7588be', 'Give the reason for pausing this tabletop.'))
      return { detail: change.status, text: change.reason,
        run: (envelope: FormalTtrpgCommandEnvelope) => changeTtrpgSafetyStatus({ ...envelope, status: change.status, reason: change.reason,
          changedBy: seat.actorKey ?? seat.viewerKey, viewerKey: seat.viewerKey }) }
    }
    case 'ending': {
      const ending = ttrpgCampaignNavigationV1(table.state, table.campaign).endings.find(item => item.endingKey === change.endingKey)
      if (!ending || view.pendingEffectChoices.length || view.pendingHumanResponses.length) throw changed()
      return { detail: ending.title, checkpointName: getProjectCopy().text('/source_5777b722dc1009e9fd15a675'),
        run: (envelope: FormalTtrpgCommandEnvelope) => completeTtrpgCampaignEnding({ ...envelope, endingKey: ending.endingKey,
          completedBy: seat.actorKey ?? seat.viewerKey }) }
    }
  }
}

export async function prepareMcpScriptedTableChange(owner: Owner, input: Change) {
  const table = await readTable(owner, input.sessionId)
  assertHead(table, input)
  if (table.session.status !== 'active') throw mcpUnavailable()
  const { change } = input
  const setup = change.kind === 'configure-seat' || change.kind === 'session-zero' || change.kind === 'character-build'
  if (setup === table.product.sessionZero.completed) throw changed()
  const nativeHost = change.kind === 'gm-narration' || change.kind === 'gm-clue' || change.kind === 'gm-rest'
    || change.kind === 'gm-effect-apply' || change.kind === 'gm-effect-propose' || isCampaignChange(change)
  const authorPanel = nativeHost || change.kind === 'inventory' || change.kind === 'tabletop'
    || change.kind === 'character-grow' || change.kind === 'intent-disposition'
  const seat = input.seat.role === 'owner' ? (authorPanel ? ownerGmSeat(table) : undefined) : humanSeat(table, input.seat, setup)
  const review = describe(table, input.seat.role, change.kind, seat)
  const witness: ScriptedTableWitness = { seat: input.seat, kind: change.kind, runtimeSourceHash: input.runtimeSourceHash,
    baseSequence: input.baseSequence, baseStateHash: input.baseStateHash }
  if (change.kind === 'configure-seat') {
    const { target, requester } = reviewSeatSettings(table, seat, change)
    witness.seatSettings = { seatKey: target.seatKey, consentKeys: Object.keys(change.settings.consent ?? {}) as ConfigurableConsent[],
      substitutionPolicyReviewed: change.settings.substitutionPolicy !== undefined }
    return { table, review: { ...review, detail: table.characterNames.get(target.actorKey ?? '') ?? target.seatKey,
      text: JSON.stringify(change.settings, null, 2) }, witness, checkpointName: undefined,
    run: (envelope: FormalTtrpgCommandEnvelope) => configureTtrpgSessionParticipantV2({ sessionId: input.sessionId,
      seatKey: target.seatKey, expectedRevision: target.revision, commandId: envelope.commandId,
      requestedByViewerKey: requester.viewerKey, ...change.settings },
    { expectedSequence: input.baseSequence, assertCurrent: envelope.assertCurrentCommit! }) }
  }
  if (change.kind === 'session-zero') {
    if (seat?.role === 'player') throw mcpUnavailable()
    const characters = reviewSessionZero(table, change)
    return { table, review: { ...review, characters, agreement: table.campaign.sessionZero }, witness, checkpointName: undefined,
      run: (envelope: FormalTtrpgCommandEnvelope) => completeTtrpgSessionZero({ ...envelope, acceptedItemKeys: change.acceptedItemKeys,
        selectedCharacterKeys: change.characterKeys, completedBy: seat?.viewerKey ?? 'local-owner' }) }
  }
  if (change.kind === 'character-build') {
    const { run, ...reviewed } = characterBuildCommand(table, change, seat)
    return { table, review: { ...review, ...reviewed }, witness, run, checkpointName: undefined }
  }
  if (!seat || (seat.actorKey && !table.product.sessionZero.selectedCharacterKeys.includes(seat.actorKey))) throw mcpUnavailable()
  if (nativeHost) {
    const { run, ...reviewed } = hostCommand(table, seat, change)
    return { table, review: { ...review, ...reviewed }, witness, run, checkpointName: undefined }
  }
  if (change.kind === 'inventory') {
    const { run, ...reviewed } = inventoryCommand(table, seat, change.operation)
    return { table, review: { ...review, ...reviewed }, witness, run, checkpointName: undefined }
  }
  if (change.kind === 'tabletop') {
    const { run, ...reviewed } = tabletopCommand(table, seat, change.operation)
    return { table, review: { ...review, ...reviewed }, witness, run, checkpointName: undefined }
  }
  if (change.kind === 'character-grow') {
    const { run, ...reviewed } = characterGrowthCommand(table, change, seat)
    return { table, review: { ...review, ...reviewed }, witness, run, checkpointName: undefined }
  }
  const { run, checkpointName, ...reviewed } = playerCommand(table, seat, change)
  if (checkpointName) witness.checkpointCommandId = `mcp-scripted-checkpoint.${await hashProductProductionValueV2({
    sessionId: input.sessionId, baseStateHash: input.baseStateHash, change,
  })}`
  return { table, review: { ...review, ...reviewed }, witness, run, checkpointName }
}

const nativeCommandId = (operationId: string) => `mcp-scripted-table.${operationId}`
const eventTypes = { 'session-zero': ['ttrpg.session-zero.completed'], 'scene-open': ['ttrpg.scene.opened'],
  'character-build': ['ttrpg.character.customized'], 'character-grow': ['ttrpg.character.advanced'],
  action: ['ttrpg.rule.action.resolved', 'ttrpg.intent.receipted'], 'intent-disposition': ['ttrpg.intent.receipted'], respond: ['ttrpg.human-response.recorded'],
  'gm-effect-apply': ['ttrpg.effects.applied'], 'gm-effect-propose': ['ttrpg.effects.choice.proposed'],
  'choose-consequence': ['ttrpg.effects.applied'], 'gm-narration': ['ttrpg.gm.response.recorded'], 'gm-clue': ['ttrpg.clue.discovered'],
  'gm-rest': ['ttrpg.rest.completed'], 'gm-campaign-start': ['ttrpg.campaign.session.started'],
  'gm-campaign-complete': ['ttrpg.campaign.session.completed'], 'gm-campaign-roster': ['ttrpg.campaign.roster.changed'],
  'gm-campaign-supplement': ['ttrpg.campaign.supplement.activated'], 'gm-campaign-world-candidate': ['ttrpg.campaign.world-evolution.recorded'],
  'gm-campaign-world-decision': ['ttrpg.campaign.world-evolution.recorded'],
  'gm-campaign-version-plan': ['ttrpg.campaign.version-transition.recorded'],
  inventory: ['ttrpg.item.changed'], tabletop: ['ttrpg.tabletop.updated'], safety: ['ttrpg.safety.changed'], ending: ['ttrpg.campaign.ended'] }

export async function recoverMcpScriptedTableChange(owner: Owner, sessionId: number, operationId: string, witness: ScriptedTableWitness) {
  const table = await readTable(owner, sessionId)
  if (table.session.runtimeSourceHash !== witness.runtimeSourceHash) throw changed()
  const commandId = nativeCommandId(operationId)
  if (witness.kind === 'configure-seat') {
    const settings = witness.seatSettings
    const row = table.rows.find(item => item.seatKey === settings?.seatKey && item.lastCommandId === commandId)
    if (!row || !settings) return undefined
    const consent = Object.fromEntries(settings.consentKeys.map(key => [key, row.consent[key]]))
    return { commandId, seat: { ...seatSummary(row), ...(settings.consentKeys.length > 0 && { consent }),
      ...(settings.substitutionPolicyReviewed && { substitutionPolicy: row.substitutionPolicy }) }, head: table.summary }
  }
  const event = await db.productRuntimeEvents.where('[sessionId+commandId]').equals([sessionId, commandId]).first()
  if (!event || !eventTypes[witness.kind].includes(event.type) || event.baseSequence !== witness.baseSequence
    || event.baseStateHash !== witness.baseStateHash) return undefined
  const state = await readProductRuntimeState(sessionId, event.sequence)
  if (state.lastSequence !== event.sequence) throw changed()
  const authorPanel = witness.kind.startsWith('gm-') || witness.kind === 'inventory' || witness.kind === 'tabletop'
    || witness.kind === 'character-grow' || witness.kind === 'intent-disposition'
  const seat = witness.seat.role === 'owner' ? (authorPanel ? ownerGmSeat(table) : undefined) : humanSeat(table, witness.seat, witness.kind === 'character-build')
  if (witness.kind === 'character-build') {
    if (seat?.role === 'player' && seat.actorKey !== event.targetKey) throw mcpUnavailable()
    const character = state.ttrpg?.product?.characterCustomizations.find(row => row.characterKey === event.targetKey)
    if (!character?.characterSheet || character.customizedAtSequence !== event.sequence) throw changed()
    return { commandId, eventSequence: event.sequence, eventType: event.type, head: table.summary, character: {
      actorKey: character.characterKey, name: character.name, description: character.description, card: character.characterSheet,
    } }
  }
  const view = projectTable(table, state, seat)
  if (witness.kind === 'character-grow') {
    const actor = view.actors.find(row => row.actorKey === event.targetKey)
    if (!actor) throw changed()
    const { kind, targetKey, cost, before, after } = JSON.parse(event.payloadJson)
    return { commandId, eventSequence: event.sequence, eventType: event.type, head: table.summary,
      growth: { actorKey: actor.actorKey, kind, targetKey, cost, before, after, card: actor.characterSheet } }
  }
  const checkpoint = witness.checkpointCommandId ? await recoverMcpRuntimeCheckpoint(table.session, witness.checkpointCommandId) : undefined
  const ownOutcome = [...view.recentActions, ...view.recentIntentReceipts, ...view.humanResponses, ...view.effectReceipts,
    ...view.recentNarrations, ...view.recentRests].filter(item => item.eventSequence === event.sequence)
  if (witness.kind === 'gm-effect-propose') {
    const choice = view.pendingEffectChoices.find(item => item.proposedEventSequence === event.sequence)
    if (!choice) throw changed()
    return { commandId, eventSequence: event.sequence, eventType: event.type, head: table.summary, choice }
  }
  if ((witness.kind === 'gm-effect-apply' || witness.kind === 'intent-disposition') && ownOutcome.length !== 1) throw changed()
  const clue = witness.kind === 'gm-clue' ? view.visibleClues.find(item => item.clueKey === event.targetKey) : undefined
  if (witness.kind === 'gm-clue' && !clue) throw changed()
  if (witness.kind === 'inventory') {
    const command = parseTtrpgItemCommandV2(JSON.parse(event.payloadJson).command)
    const item = state.ttrpg?.product?.inventory?.items[command.instanceId]
    return { commandId, eventSequence: event.sequence, eventType: event.type, head: table.summary, inventory: {
      action: command.kind, instanceId: command.instanceId, removed: !item, ownerRef: item?.ownerRef ?? null,
      item: view.inventory.find(row => row.itemInstanceId === command.instanceId) ?? null,
    } }
  }
  if (witness.kind === 'tabletop') {
    const operation = parseTtrpgTabletopOperationV1(JSON.parse(event.payloadJson).operation)
    if (!view.tabletop) throw changed()
    return { commandId, eventSequence: event.sequence, eventType: event.type, head: table.summary, operation, tabletop: view.tabletop }
  }
  if (witness.kind === 'gm-campaign-start' || witness.kind === 'gm-campaign-complete') {
    const campaign = state.ttrpg?.campaign
    const session = campaign?.playSessions.find(item => witness.kind === 'gm-campaign-start'
      ? item.startedSequence === event.sequence : item.completedSequence === event.sequence)
    const visible = view.continuity.playSessions.find(item => item.sessionKey === session?.sessionKey)
    if (!visible) throw changed()
    return { commandId, eventSequence: event.sequence, eventType: event.type, head: table.summary, campaign: {
      activeSessionKey: view.continuity.activeSessionKey, session: visible,
      memories: view.continuity.memories.filter(item => item.sourceSessionKey === visible.sessionKey),
    } }
  }
  if (witness.kind === 'gm-campaign-roster') {
    const entry = view.continuity.roster.find(item => item.characterKey === event.targetKey)
    if (!entry) throw changed()
    return { commandId, eventSequence: event.sequence, eventType: event.type, head: table.summary, roster: entry }
  }
  if (witness.kind === 'gm-campaign-supplement' || witness.kind === 'gm-campaign-world-candidate'
    || witness.kind === 'gm-campaign-world-decision' || witness.kind === 'gm-campaign-version-plan') {
    const campaign = state.ttrpg?.campaign
    const campaignRecord = witness.kind === 'gm-campaign-supplement' ? campaign?.supplements.find(row => row.supplementKey === event.targetKey)
      : witness.kind === 'gm-campaign-version-plan' ? campaign?.versionTransitions.find(row => row.transitionKey === event.targetKey)
        : campaign?.worldEvolution.find(row => row.candidateKey === event.targetKey)
    if (!campaignRecord || campaignRecord.updatedSequence !== event.sequence) throw changed()
    return { commandId, eventSequence: event.sequence, eventType: event.type, head: table.summary, campaignRecord }
  }
  return { commandId, eventSequence: event.sequence, eventType: event.type, head: table.summary,
    outcome: clue ? [clue] : ownOutcome, scene: view.scenes.find(item => item.status === 'current') ?? null,
    safety: view.safety, ending: view.recap.ending, ...(checkpoint && { checkpoint }) }
}

export async function executeMcpScriptedTableChange(owner: Owner, auth: McpAuthorization, input: Change,
  operationId: string, approved: ScriptedTableReview, witness: ScriptedTableWitness) {
  const plan = await prepareMcpScriptedTableChange(owner, input)
  if (canonicalStringify(plan.review) !== canonicalStringify(approved) || canonicalStringify(plan.witness) !== canonicalStringify(witness)) throw changed()
  const { session, rows } = plan.table
  const commandId = nativeCommandId(operationId)
  const assertOriginal = scriptedTableCommitAuthority(auth, session)
  const approvedRoster = canonicalStringify(rows)
  if (plan.checkpointName && witness.checkpointCommandId) {
    await createProductRuntimeCheckpoint({ sessionId: input.sessionId, name: plan.checkpointName, throughSequence: input.baseSequence },
      { commandId: witness.checkpointCommandId, expectedStateHash: input.baseStateHash, assertCurrent: assertOriginal })
  }
  await plan.run({ sessionId: input.sessionId, commandId, baseSequence: input.baseSequence, baseStateHash: input.baseStateHash,
    assertCurrentCommit: async current => {
      await assertOriginal(current)
      // A committed Session Zero updates the roster in the same native transaction.
      const ownEvent = await db.productRuntimeEvents.where('[sessionId+commandId]').equals([input.sessionId, commandId]).first()
      if (!ownEvent && canonicalStringify(await readTtrpgSessionParticipantsV2(input.sessionId)) !== approvedRoster) throw changed()
    } })
  const saved = await recoverMcpScriptedTableChange(await readAuthorizedWorkspace(auth), input.sessionId, operationId, witness)
  if (!saved) throw new ProjectCopyError('/source_9560a87102ca92182182b9ba', 'The native scripted tabletop receipt could not be verified.')
  return saved
}

export function scriptedTableCommitAuthority(auth: McpAuthorization, session: ProductRuntimeSession) {
  return async (current: ProductRuntimeSession) => {
    await assertWorkspaceCommitAuthority(auth)
    if (!evaluateCurrentProductEntryV1('upper.ttrpg').enterable || current.id !== session.id || current.kind !== 'ttrpg'
      || current.projectId !== session.projectId || current.worldId !== session.worldId || current.workId !== session.workId
      || current.worldGroupId !== session.worldGroupId || current.runtimeSourceHash !== session.runtimeSourceHash
      || current.productBuildId !== session.productBuildId || current.productReleaseId !== session.productReleaseId) throw changed()
  }
}
