import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { describeChatBuildMediaV1, describeChatMediaUsesV1, readChatAuthorBuildV1, readChatBuildOpeningChoicesV1 } from '../character-interaction/author-build'
import { parseChatMediaProductionDecisionV1, suggestChatMediaBindingsV1 } from '../character-interaction/media-selection'
import type { ChatSituationCandidatesV1 } from '../character-interaction/narrative-production'
import { CHAT_OPENING_REVIEW_KEY } from '../character-interaction/situation-production-review'
import { db } from '../db/schema'
import { readCurrentChatMediaReviewV1 } from '../product-production/chat-media-authority'
import { hashProductProductionValueV2 } from '../product-production/hash'
import { resolveProductRuntimeSource } from '../product-production/preview-source'
import { confirmChatMediaDecisionV1, confirmChatSituationDecisionV1, isChatMediaDecisionBlockerV1, isChatSituationDecisionBlockerV1,
  listProductProductionReviewArtifactsV1, readProductProductionDetailsV1, type ProductProductionDetailsV1 } from '../product-production/service'
import type { FrozenRuntimeMediaAssetV2 } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { productMediaFilename } from './attachments'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type Panel = McpToolArguments['storyforge_chat_author_build_read']
type Asset = McpToolArguments['storyforge_chat_author_build_asset_read']
type Gate = McpToolArguments['storyforge_chat_author_situation_read']
type Opening = McpToolArguments['storyforge_chat_author_situation_confirm']
type Media = McpToolArguments['storyforge_chat_author_media_confirm']
type ReviewAsset = McpToolArguments['storyforge_chat_author_media_review_asset']
type GateAction = 'confirm-chat-situation' | 'confirm-chat-media'

export interface ChatBuildConsent {
  title: string
  buildNumber: number
  page?: Panel['page']
  previewHash?: string
  sourceHash?: string
  asset?: FrozenRuntimeMediaAssetV2
  opening?: ChatSituationCandidatesV1['options'][number]
  pictures?: Array<{ asset: FrozenRuntimeMediaAssetV2; original: Blob; uses: ReturnType<typeof describeChatMediaUsesV1> }>
}

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_df318a9932f402b818da0a41', 'Read the current character chat Build and its exact author decision before proceeding.'))

function assertChatWork(owner: Owner) {
  if (owner.work.kind !== 'character-interaction') throw mcpUnavailable()
}

async function readDetails(owner: Owner, productionId: number) {
  assertChatWork(owner)
  return readProductProductionDetailsV1(owner.scope, productionId, ['character-interaction']).catch(() => { throw mcpUnavailable() })
}

export async function getMcpChatAuthorBuild(owner: Owner, productionId: number) {
  const details = await readDetails(owner, productionId)
  const { production, build } = details
  const gate = isChatSituationDecisionBlockerV1(details) ? 'opening' : isChatMediaDecisionBlockerV1(details) ? 'media' : null
  return { productionId, title: production.title, productionState: production.status, expectedStateRevision: production.stateRevision,
    brief: details.brief ? { briefRevision: details.brief.revision, briefHash: details.brief.briefHash,
      sourcePlanHash: details.brief.sourcePlanHash || null } : null,
    build: build ? { buildId: build.id, buildNumber: build.buildNumber, status: build.status, controlEpoch: build.controlEpoch,
      previewHash: build.previewHash || null, qualityReportHash: build.qualityReportHash || null, gate } : null }
}

async function readCurrentPreview(owner: Owner, input: Pick<Panel, 'productionId' | 'buildId' | 'previewHash'>) {
  assertChatWork(owner)
  const { details, preview } = await readChatAuthorBuildV1(owner.scope, input.productionId).catch(() => { throw mcpUnavailable() })
  if (preview?.buildId !== input.buildId || preview.previewHash !== input.previewHash || !details.build) throw changed()
  const consent: ChatBuildConsent = { title: details.production.title, buildNumber: details.build.buildNumber, previewHash: preview.previewHash }
  return { preview, consent }
}

export async function readMcpChatAuthorBuild(owner: Owner, input: Panel) {
  const { preview, consent } = await readCurrentPreview(owner, input)
  const { package: pkg, buildId, previewHash } = preview
  const panel = input.page === 'characters' ? { profiles: pkg.interaction?.profiles ?? [] }
    : input.page === 'scenes' ? { scenes: pkg.interaction?.sceneTemplates ?? [] }
      : describeChatBuildMediaV1(pkg)
  return { data: { page: input.page, buildId, previewHash, ...panel }, consent: { ...consent, page: input.page } }
}

export async function previewMcpChatAuthorBuildAsset(owner: Owner, input: Asset) {
  const { preview, consent } = await readCurrentPreview(owner, input)
  const media = describeChatBuildMediaV1(preview.package)
  const description = media.assets.find(row => row.asset.assetKey === input.assetKey)
  if (!description || !media.bindings) throw mcpUnavailable()
  if (description.asset.blobContentHash !== input.assetHash) throw changed()
  return { consent: { ...consent, asset: description.asset }, asset: description.asset }
}

export async function readMcpChatAuthorBuildAsset(owner: Owner, input: Asset) {
  const { asset } = await previewMcpChatAuthorBuildAsset(owner, input)
  const { mediaResolver } = await resolveProductRuntimeSource({ scope: owner.scope,
    source: { kind: 'build', productBuildId: input.buildId, expectedPreviewHash: input.previewHash } })
  try {
    const original = await mediaResolver.read(asset.assetKey)
    if (original.size !== asset.byteSize || original.type !== asset.mimeType) throw changed()
    await readCurrentPreview(owner, input)
    return { original, asset, filename: productMediaFilename(asset.assetKey, asset.mimeType) }
  } finally { mediaResolver.dispose() }
}

async function currentGate(owner: Owner, input: Gate, predicate: (details: ProductProductionDetailsV1) => boolean) {
  const details = await readDetails(owner, input.productionId)
  const build = details.build
  if (!build || build.id !== input.buildId || details.production.stateRevision !== input.expectedStateRevision || !predicate(details)) throw changed()
  const consent: ChatBuildConsent = { buildNumber: build.buildNumber, title: details.production.title }
  return { details, build, consent }
}

export async function readMcpChatOpeningGate(owner: Owner, input: Gate) {
  const gate = await currentGate(owner, input, isChatSituationDecisionBlockerV1)
  const artifacts = await listProductProductionReviewArtifactsV1({ scope: owner.scope, buildId: input.buildId })
  for (const artifact of artifacts.filter(row => ['design.game', 'content.chat-candidates', CHAT_OPENING_REVIEW_KEY].includes(row.artifactKey))) {
    if (await hashProductProductionValueV2(artifact.payload) !== artifact.contentHash) throw changed()
  }
  const result = readChatBuildOpeningChoicesV1(artifacts, gate.build.planJson)
  const options = result.options.map(option => ({ ...option,
    selectable: !result.review?.options.find(row => row.optionKey === option.optionKey)?.checks.some(check => !check.passed) }))
  const cast = [{ participantKey: 'player', name: result.content.settings.narrative.personaName },
    ...result.content.participants.map(participant => ({ participantKey: participant.participantKey, name: participant.name }))]
  const data = { buildId: input.buildId, sourceHash: result.sourceHash, candidatesHash: result.candidatesHash, options, review: result.review, cast }
  return { ...gate, data, consent: { ...gate.consent, sourceHash: result.sourceHash } }
}

export async function previewMcpChatOpeningConfirmation(owner: Owner, input: Opening) {
  const gate = await readMcpChatOpeningGate(owner, input)
  if (gate.data.sourceHash !== input.sourceHash || gate.data.candidatesHash !== input.candidatesHash) throw changed()
  const option = gate.data.options.find(candidate => candidate.optionKey === input.selectedOptionKey)
  if (!option?.selectable) throw new McpActionError('invalid_input', new ProjectCopyText('/source_c7cc7968b7bd798f8f81761b', 'Choose an original opening that the current Build permits.'))
  return { ...gate, consent: { ...gate.consent, opening: option } }
}

export async function readMcpChatMediaGate(owner: Owner, input: Gate) {
  const gate = await currentGate(owner, input, isChatMediaDecisionBlockerV1)
  const { source, sourceHash, images } = await readCurrentChatMediaReviewV1({ scope: owner.scope, build: gate.build }).catch(() => { throw changed() })
  const bindings = suggestChatMediaBindingsV1(source)
  const participants = source.interaction.profiles.map(profile => ({ participantKey: profile.participantKey, name: profile.name }))
  const data = { buildId: input.buildId, buildNumber: gate.build.buildNumber, controlEpoch: gate.build.controlEpoch, sourceHash, bindings,
    assets: source.assets, participants, visualDesign: source.interaction.chatVisualDesign ?? null }
  return { ...gate, images, data, interaction: source.interaction, consent: { ...gate.consent, sourceHash } }
}

export async function readMcpChatMediaGateAsset(owner: Owner, input: ReviewAsset) {
  const gate = await readMcpChatMediaGate(owner, input)
  const image = gate.images.find(row => row.asset.assetKey === input.assetKey)
  if (!image) throw mcpUnavailable()
  if (gate.data.sourceHash !== input.sourceHash || image.asset.blobContentHash !== input.assetHash) throw changed()
  const { asset } = image
  return { asset, original: new Blob([image.bytes], { type: asset.mimeType }), filename: productMediaFilename(asset.assetKey, asset.mimeType),
    consent: { ...gate.consent, asset } }
}

export async function previewMcpChatMediaConfirmation(owner: Owner, input: Media) {
  const gate = await readMcpChatMediaGate(owner, input)
  const { buildNumber, controlEpoch, sourceHash, bindings } = gate.data
  if (sourceHash !== input.sourceHash) throw changed()
  const pictures = gate.images.map(({ asset, bytes }) => ({ asset, original: new Blob([bytes], { type: asset.mimeType }),
    uses: describeChatMediaUsesV1(gate.interaction, bindings, asset.assetKey) }))
  return { ...gate, decision: { buildNumber, controlEpoch, sourceHash, bindings }, consent: { ...gate.consent, pictures } }
}

export async function recoverMcpChatBuildDecision(owner: Owner, productionId: number, operationId: string, action: GateAction) {
  await readDetails(owner, productionId)
  const command = await db.productProductionCommands.where('[productionId+commandId]').equals([productionId, operationId]).first()
  if (!command || command.type !== 'resolve-blocker' || command.status !== 'succeeded' ||
    !await assertRecordInScope(owner.scope, 'productProductionCommands', command, { owner: 'work' })) return undefined
  const result = JSON.parse(command.resultJson)
  if (result.action !== action || !Number.isSafeInteger(result.buildNumber) || !Number.isSafeInteger(result.controlEpoch)) return undefined
  const build = await db.productBuilds.where('[productionId+buildNumber]').equals([productionId, result.buildNumber]).first()
  if (!build?.id || !await assertRecordInScope(owner.scope, 'productBuilds', build, { owner: 'work' })) return undefined
  const selection = action === 'confirm-chat-media' ? parseChatMediaProductionDecisionV1(result.chatMedia) : result.chatSituation as Pick<Opening, 'sourceHash' | 'candidatesHash' | 'selectedOptionKey'>
  if (!selection || typeof selection.sourceHash !== 'string') return undefined
  return { productionId, buildId: build.id, buildNumber: build.buildNumber, controlEpoch: result.controlEpoch as number, action,
    selection, nativeCommandId: command.commandId, commandHash: command.payloadHash }
}

export async function confirmMcpChatBuildDecision(owner: Owner, auth: McpAuthorization, input: Opening | Media, operationId: string) {
  const authority = { commandId: operationId, assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth, Dexie.currentTransaction ?? undefined) }
  const action = 'selectedOptionKey' in input ? 'confirm-chat-situation' : 'confirm-chat-media'
  if ('selectedOptionKey' in input) {
    const { details } = await previewMcpChatOpeningConfirmation(owner, input)
    await confirmChatSituationDecisionV1({ scope: owner.scope, details, sourceHash: input.sourceHash, candidatesHash: input.candidatesHash,
      selectedOptionKey: input.selectedOptionKey, authority })
  } else {
    const { details, decision } = await previewMcpChatMediaConfirmation(owner, input)
    await confirmChatMediaDecisionV1({ scope: owner.scope, details, decision, authority })
  }
  const actual = await recoverMcpChatBuildDecision(await readAuthorizedWorkspace(auth), input.productionId, operationId, action)
  if (actual?.buildId !== input.buildId) throw new ProjectCopyError('/source_077703afd61d00583375bb05', 'The confirmed native character chat Build decision could not be verified.')
  return actual
}
