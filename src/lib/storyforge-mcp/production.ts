import { getLang } from '../../i18n'
import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { readAvgDraftV1 } from '../avg/draft-service'
import { readAvgOptionalImageDefinitionV3 } from '../avg/media-production-definition'
import { avgImageReferenceCapabilityV2 } from '../avg/media-reference-contract'
import { AVG_LOCAL_SOUND_BASE_URL_V1 } from '../avg/sound-provider-contract'
import { AVG_LOCAL_MUSIC_MODEL_V1 } from '../avg/sound-requirements'
import { parseAvgStoredAssemblyBriefV3 } from '../avg/voice-assembly-storage'
import { AVG_LOCAL_VOICE_BASE_URL_V1, AVG_LOCAL_VOICE_PROVIDER_V1 } from '../avg/voice-local-profile'
import { db } from '../db/schema'
import { readProductProductionDetailsV1 } from '../product-production/read-details'
import { hashProductProductionValueV2 } from '../product-production/hash'
import type { ProductProductionBriefDraftInputV3 } from '../product-production/consultation'
import { evaluateCurrentProductEntryV1, productCatalogForLocaleV1, productCatalogIdForProductionV1 } from '../product/product-catalog'
import type { ProductBuildRecordV1, ProductionProductKindV1, ProductProductionBriefV3, ProductProductionCommandV1, ProductProductionRecordV1, ProductRelease } from '../types'
import { PRODUCTION_PRODUCT_KINDS_V1 } from '../types/product-identity'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, readOwnedRows } from '../workspace/scope'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpModelUnchanged, captureMcpModel } from './model'
import type { McpResult } from './receipts'

const PAGE_SIZE = 25

function productEnterable(productType: ProductionProductKindV1) {
  return evaluateCurrentProductEntryV1(productCatalogIdForProductionV1(productType)).enterable
}

export function listMcpProductCatalog() {
  return {
    products: productCatalogForLocaleV1(getLang()).map(({ id, label, family, status, sourcePolicy }) => ({
      id, label, family, status, sourcePolicy, enterable: evaluateCurrentProductEntryV1(id).enterable,
    })),
  }
}

type ProductSources = McpToolArguments['storyforge_product_production_source_list']
type ProductSource = Omit<McpToolArguments['storyforge_product_production_consult'], 'requestKey'>
type ProductBrief = McpToolArguments['storyforge_product_production_brief_preview']
type ProductBriefSave = McpToolArguments['storyforge_product_production_brief_save']
type ProductStart = McpToolArguments['storyforge_product_production_authorize']
type ProductRun = McpToolArguments['storyforge_product_production_run']
type ProductPublish = McpToolArguments['storyforge_product_production_publish']

async function readProductSourceChoices(owner: WorkspaceOwnershipResolution, auth: McpAuthorization, productType: ProductSources['productType']) {
  if (!productEnterable(productType)) throw mcpUnavailable()
  const { listMcpAuthorWorlds } = await import('./author-worlds')
  const narrativeProductType = auth.narrativePreview && (productType === 'avg' || productType === 'character-interaction') ? productType : undefined
  return listMcpAuthorWorlds({ purpose: productType, narrativeProductType, scope: owner.scope })
}

export async function listMcpProductSources(owner: WorkspaceOwnershipResolution, auth: McpAuthorization, args: ProductSources) {
  const available = await readProductSourceChoices(owner, auth, args.productType)
  const offset = args.offset ?? 0
  const choices = available.slice(offset, offset + PAGE_SIZE).map(({ id, hash, ...info }) => ({ ...info, releaseId: id, releaseHash: hash }))
  return { choices, nextOffset: offset + choices.length < available.length ? offset + choices.length : null }
}

export async function checkMcpProductSource(owner: WorkspaceOwnershipResolution, auth: McpAuthorization, args: ProductSource) {
  const choices = await readProductSourceChoices(owner, auth, args.productType)
  const selected = choices.find(item => item.id === args.releaseId && item.hash === args.releaseHash
    && item.sourceDeclarationHash === args.sourceDeclarationHash && item.purposeAllowed)
  if (!selected) throw mcpUnavailable()
  const { freezeWorldSourcePurposeV1 } = await import('../world-engine/source-purpose')
  const proof = await freezeWorldSourcePurposeV1({
    worldReleaseId: args.releaseId, expectedProjectId: owner.scope.projectId, expectedWorldId: owner.scope.worldId,
    purpose: args.productType, sourceDeclarationHash: args.sourceDeclarationHash,
  })
  if (proof.selectedRelease.releaseHash !== args.releaseHash) throw new McpActionError('conflict', new ProjectCopyText('/source_1bca7ee7d50d7bfe074ad739', 'The native frozen source changed.'))
  return { selected, proof }
}

export async function consultMcpProduction(owner: WorkspaceOwnershipResolution, auth: McpAuthorization, args: ProductSource) {
  const { proof } = await checkMcpProductSource(owner, auth, args)
  const { consultProductProductionStartV1 } = await import('../product-production/service')
  const result = await consultProductProductionStartV1({
    scope: owner.scope, worldReleaseId: args.releaseId, productType: args.productType,
  })
  if (result.worldContentHash !== args.releaseHash) throw new McpActionError('conflict', new ProjectCopyText('/source_d45484a6ca41196c1ac68fce', 'The native suggestions belong to a different source.'))
  await readAuthorizedWorkspace(auth)
  return { ...result, sourcePurposeHash: proof.evidenceHash }
}

async function readProductSetup(owner: WorkspaceOwnershipResolution, args: ProductBrief): Promise<Partial<ProductProductionBriefDraftInputV3>> {
  const { setup } = args
  if (setup.product !== args.productType) throw new McpActionError('invalid_input', new ProjectCopyText('/source_bf034b028ca22211cb2cec52', 'Select the setting form for this product.'))
  if (setup.product === 'ttrpg') return { confirmTtrpgDefaultMappings: setup.confirmDefaultMappings }
  if (setup.product === 'text-adventure') return { textAdventure: { ...setup.design, confirmAll: setup.confirmDesign } }
  const badDraft = () => new McpActionError('conflict', new ProjectCopyText('/source_771edc6dfcb386cd3d847d09', 'Save this product’s setup for the authorized work in StoryForge first.'))
  if (setup.product === 'character-interaction') {
    const { readChatDraftV1 } = await import('../character-interaction/draft-service')
    const { parseChatAuthoringSettings } = await import('../character-interaction/authoring-contract')
    const row = await readChatDraftV1(owner.scope).catch(() => { throw badDraft() })
    if (row.worldReleaseId !== args.releaseId) throw badDraft()
    const settings = parseChatAuthoringSettings(JSON.parse(row.settingsJson))
    return { characterChat: settings, qualityProfile: settings.qualityProfile, playerRole: settings.playerRole, openingSituation: settings.openingSituation }
  }
  if (setup.product === 'avg') {
    const { readAvgDraftV1 } = await import('../avg/draft-service')
    const { parseAvgAuthoringSettingsV1 } = await import('../avg/authoring-contract')
    const row = await readAvgDraftV1(owner.scope).catch(() => { throw badDraft() })
    if (row.worldReleaseId !== args.releaseId) throw badDraft()
    const settings = parseAvgAuthoringSettingsV1(JSON.parse(row.settingsJson))
    return { avg: settings, qualityProfile: settings.qualityProfile, playerRole: settings.playerRole, openingSituation: settings.openingSituation,
      visualLevel: settings.visualLevel, audioLevel: settings.audioLevel }
  }
  const { readAiTownDraft } = await import('../ai-town/authoring-service')
  const { settingsFromAiTownDraft } = await import('../ai-town/authoring-contract')
  const row = await readAiTownDraft(owner.scope).catch(() => { throw badDraft() })
  if (row.worldReleaseId !== args.releaseId) throw badDraft()
  const { town, openingSituation, qualityProfile } = settingsFromAiTownDraft(row)
  return { aiTown: { ...town, townTitle: args.title }, playerRole: town.playerRole, openingSituation, qualityProfile }
}

export async function previewMcpProductionBrief(owner: WorkspaceOwnershipResolution, auth: McpAuthorization, args: ProductBrief) {
  const { selected, proof } = await checkMcpProductSource(owner, auth, args)
  const settings = await readProductSetup(owner, args)
  const { compileProductProductionBriefV3 } = await import('../product-production/service')
  const brief = await compileProductProductionBriefV3({
    ...settings, scope: owner.scope, sourcePurpose: proof, worldReleaseId: args.releaseId, suggestionKey: args.suggestionKey,
    productType: args.productType, sourceSelection: args.sourceSelection, scale: args.scale,
    qualityProfile: args.qualityProfile ?? settings.qualityProfile,
    visualLevel: args.visualLevel ?? settings.visualLevel, audioLevel: args.audioLevel ?? settings.audioLevel,
    playerRole: args.playerRole ?? settings.playerRole, openingSituation: args.openingSituation ?? settings.openingSituation,
    requiredFacts: args.requiredFacts, forbiddenChanges: args.forbiddenChanges, contentBoundaries: args.contentBoundaries,
  }).catch(() => { throw new McpActionError('invalid_input', new ProjectCopyText('/source_d438130f46db3a16417d1763', 'The selected source and settings do not satisfy this product’s native Brief.')) })
  const { createProductProductionSourcePlanV1 } = await import('../product-production/source-contracts')
  await createProductProductionSourcePlanV1({ scope: owner.scope, productionKey: 'productprod.mcp-preview', brief }).catch(() => {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_8b9820b8602a3577cdeeca3b', 'The native SourcePlan cannot be built from these exact selections.'))
  })
  const briefHash = await hashProductProductionValueV2(brief)
  const previewHash = await hashProductProductionValueV2({ title: args.title, briefHash })
  return { selected, brief, briefHash, previewHash }
}

export async function checkMcpProductionBriefSave(owner: WorkspaceOwnershipResolution, auth: McpAuthorization, args: ProductBriefSave) {
  const draft = await previewMcpProductionBrief(owner, auth, args)
  if (draft.previewHash !== args.previewHash) throw new McpActionError('conflict', new ProjectCopyText('/source_51d7aee5db36302db464fdd2', 'Review the current native Brief and title again.'))
  if (!args.existing) return { draft }
  const { productionId, expectedStateRevision } = args.existing
  const production = await requireMcpProduction(owner, productionId)
  if (production.stateRevision !== expectedStateRevision || production.productType !== args.productType || production.title !== args.title) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_6b4f1041eb6d2b1b46fea638', 'The current production, product, title or revision changed.'))
  }
  return { draft, production }
}

function briefProductionKey(operationId: string) {
  return 'productprod.mcp.' + operationId.slice(3)
}

export async function recoverMcpProductionBrief(owner: WorkspaceOwnershipResolution, operationId: string, explicitProductionId?: number) {
  const productionId = explicitProductionId ?? (await db.productProductions.where('[workId+productionKey]')
    .equals([owner.scope.workId, briefProductionKey(operationId)]).first())?.id
  if (productionId == null) return undefined
  const production = await requireMcpProduction(owner, productionId)
  const command = await db.productProductionCommands.where('[productionId+commandId]').equals([productionId, operationId]).first()
  if (!command || !await assertRecordInScope(owner.scope, 'productProductionCommands', command, { owner: 'work' })) return undefined
  if (command.status === 'failed') return { state: 'conflict' as const, result: { ...productionSummary(production), errorCode: command.errorCode } }
  if (command.status !== 'succeeded' || command.type !== 'save-brief-revision') return undefined
  const { briefRevision, briefHash } = JSON.parse(command.resultJson)
  const brief = await db.productProductionBriefs.where('[productionId+revision]').equals([productionId, briefRevision]).first()
  if (!brief || brief.briefHash !== briefHash || !brief.sourcePlanHash
    || !await assertRecordInScope(owner.scope, 'productProductionBriefs', brief, { owner: 'work' })) return undefined
  return { state: 'committed' as const, result: {
    ...productionSummary(production), briefRevision, briefHash, sourcePlanHash: brief.sourcePlanHash,
    sourceWorldHash: brief.sourceWorldContentHash, nativeCommandId: command.commandId,
  } }
}

export async function saveMcpProductionBrief(owner: WorkspaceOwnershipResolution, auth: McpAuthorization, args: ProductBriefSave, operationId: string) {
  const checked = await checkMcpProductionBriefSave(owner, auth, args)
  const { executeProductProductionCommand } = await import('../product-production/commands')
  const authority = { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) }
  const { scope } = owner
  let production = checked.production
  if (!production) {
    const intent = await executeProductProductionCommand({ scope, ...authority, command: {
      type: 'create-intent', productType: args.productType, worldReleaseId: args.releaseId, userText: args.title,
      productionKey: briefProductionKey(operationId), commandId: operationId + '.intent',
    } })
    if (!intent.ok) throw new McpActionError('conflict', new ProjectCopyText('/source_745d0876d26d4a00baaec94f', 'The native production intent could not be created.'))
    production = await requireMcpProduction(owner, intent.productionId)
  }
  const { draft } = await checkMcpProductionBriefSave(await readAuthorizedWorkspace(auth), auth, args)
  await executeProductProductionCommand({
    scope, ...authority, productionId: production.id, command: {
      type: 'save-brief-revision', commandId: operationId, expectedStateRevision: production.stateRevision,
      parentRevision: production.currentBriefRevision, brief: draft.brief,
    },
  })
  const result = await recoverMcpProductionBrief(owner, operationId, production.id)
  if (!result) throw new ProjectCopyError('/source_26855843ac1dec6d0aa3093e', 'The saved native Brief and SourcePlan could not be verified.')
  return result
}

export async function inspectMcpProductionStart(owner: WorkspaceOwnershipResolution, id: number) {
  const row = await requireMcpProduction(owner, id)
  if (row.productType === 'text-open-world') throw mcpUnavailable()
  const details = await readProductProductionDetailsV1(owner.scope, id, [row.productType])
  if (!details.brief) return { details, start: { ready: false, blockers: ['missing-brief'] } as const }
  const { parseProductProductionBriefV3 } = await import('../product-production/contracts')
  const brief = parseProductProductionBriefV3(details.brief.briefJson)
  const { evaluateProductProductionAuthorizationReadinessV1, inspectProductProductionCapabilityReadinessV1 } = await import('../product-production/service')
  const readiness = evaluateProductProductionAuthorizationReadinessV1({
    brief, readiness: inspectProductProductionCapabilityReadinessV1({ projectId: owner.scope.projectId }),
  })
  const blockers = [
    ...(!owner.project.productPlatformOptIns?.productProductionV3 ? ['workspace-automation-disabled'] : []),
    ...(details.production.status !== 'brief-ready' || details.brief.status !== 'draft' ? ['state-not-ready'] : []),
    ...(!details.brief.sourcePlanHash ? ['missing-source-plan'] : []), ...brief.unresolvedDecisionKeys,
    ...(readiness.blockerCode ? [readiness.blockerCode] : []),
  ]
  return { details, start: {
    ready: blockers.length === 0, blockers, capabilityMessages: readiness.blockerMessages,
    briefHash: details.brief.briefHash, sourcePlanHash: details.brief.sourcePlanHash,
    sourceWorldHash: details.brief.sourceWorldContentHash, briefRevision: details.brief.revision,
    requiredMedia: readiness.requiredMediaRequirementKeys, productionBudget: brief.productionBudget,
  } }
}

export async function readMcpProductionStart(owner: WorkspaceOwnershipResolution, id: number) {
  const { details, start } = await inspectMcpProductionStart(owner, id)
  return { ...productionSummary({ ...details.production, id }), ...start }
}

export async function checkMcpProductionStart(owner: WorkspaceOwnershipResolution, input: ProductStart) {
  const { details, start } = await inspectMcpProductionStart(owner, input.productionId)
  if (!details.brief || !start.ready || details.production.stateRevision !== input.expectedStateRevision
    || details.brief.briefHash !== input.briefHash || details.brief.sourcePlanHash !== input.sourcePlanHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_6385edffe750da54477c848e', 'Read the current native production eligibility, revision, Brief and SourcePlan before starting.'))
  }
  return { details, start }
}

export async function recoverMcpProductionStart(owner: WorkspaceOwnershipResolution, productionId: number, operationId: string) {
  const row = await requireMcpProduction(owner, productionId)
  const command = await db.productProductionCommands.where('[productionId+commandId]').equals([productionId, operationId]).first()
  if (!command || command.type !== 'authorize-start'
    || !await assertRecordInScope(owner.scope, 'productProductionCommands', command, { owner: 'work' })) return undefined
  if (command.status === 'failed') return { state: 'conflict' as const, result: { ...productionSummary(row), errorCode: command.errorCode } }
  if (command.status !== 'succeeded') return undefined
  const { buildId, briefRevision, briefHash } = JSON.parse(command.resultJson)
  const [build, brief] = await Promise.all([
    db.productBuilds.get(buildId), db.productProductionBriefs.where('[productionId+revision]').equals([productionId, briefRevision]).first(),
  ])
  if (build?.productionId !== productionId || build.briefHash !== briefHash || brief?.briefHash !== briefHash || !brief?.confirmedBriefHash
    || !await assertRecordInScope(owner.scope, 'productBuilds', build, { owner: 'work' })
    || !await assertRecordInScope(owner.scope, 'productProductionBriefs', brief, { owner: 'work' })) return undefined
  return { state: 'committed' as const, result: {
    ...productionSummary(row), build: buildSummary(build), verifiedBriefHash: brief.briefHash, sourcePlanHash: brief.sourcePlanHash,
    confirmedBriefHash: brief.confirmedBriefHash, nativeCommandId: command.commandId,
  } }
}

export async function authorizeMcpProductionStart(
  owner: WorkspaceOwnershipResolution, auth: McpAuthorization, input: ProductStart, operationId: string,
  model: Awaited<ReturnType<typeof captureMcpModel>> | undefined,
) {
  const { details } = await checkMcpProductionStart(owner, input)
  if (!details.executionBrief?.avgRevision) await assertMcpModelUnchanged(model)
  const { authorizeProductProductionStartV1 } = await import('../product-production/service')
  await authorizeProductProductionStartV1({ scope: owner.scope, details, authority: {
    commandId: operationId,
    assertMayCommit: async () => {
      await assertWorkspaceCommitAuthority(auth)
      if (!(await db.projects.get(owner.scope.projectId))?.productPlatformOptIns?.productProductionV3) {
        throw new McpActionError('conflict', new ProjectCopyText('/source_bdc94e93dd52fa5e980c632d', 'The authoring workspace disabled native production automation.'))
      }
    },
  } })
  const result = await recoverMcpProductionStart(owner, input.productionId, operationId)
  if (!result) throw new ProjectCopyError('/source_ce6c0ecfb79d087370781f60', 'The authorized native Build could not be verified.')
  return result
}

export async function readMcpProductionProgress(
  owner: WorkspaceOwnershipResolution, args: McpToolArguments['storyforge_product_production_progress'],
) {
  await requireMcpProduction(owner, args.productionId)
  const { readProductProductionProgressV1 } = await import('../product-production/service')
  const { tasks, ...progress } = await readProductProductionProgressV1({ scope: owner.scope, productionId: args.productionId })
    .catch(() => { throw mcpUnavailable() })
  if (progress.buildId !== args.buildId) throw mcpUnavailable()
  const offset = args.offset ?? 0
  const items = tasks.slice(offset, offset + PAGE_SIZE)
    .map(({ steps: _steps, ...task }) => task)
  return { ...progress, tasks: items, taskCount: tasks.length,
    nextOffset: offset + items.length < tasks.length ? offset + items.length : null }
}

async function readMcpProductionRoutes(projectId: number, avgBrief?: ProductProductionBriefV3) {
  if (avgBrief?.avgRevision) {
    const publicProviders = { image: null, relay: null }
    return { publicProviders, hash: await hashProductProductionValueV2({ revision: avgBrief.avgRevision }) }
  }
  if (!avgBrief) {
    const { inspectProductProductionCapabilityReadinessV1 } = await import('../product-production/service')
    const { image, mediaRelayOrigin, mediaRelayReady, authoredImagePackReady, authoredImagePackManifestPath } =
      inspectProductProductionCapabilityReadinessV1({ projectId })
    return { publicProviders: { image: image.ready ? { model: image.model, destination: image.endpointOrigin } : null,
      relay: mediaRelayReady ? mediaRelayOrigin : null },
    hash: await hashProductProductionValueV2({ image, mediaRelayOrigin, mediaRelayReady, authoredImagePackReady, authoredImagePackManifestPath }) }
  }

  const model = await captureMcpModel('product-production', projectId)
  const imageBinding = avgBrief.avgVisualPlanning?.imageBinding ?? readAvgOptionalImageDefinitionV3(avgBrief)?.imageBinding
  const voice = avgBrief.avgAssembly?.version === 3 ? parseAvgStoredAssemblyBriefV3(avgBrief.avgAssembly).assembly.voice.protocol : null
  const music = avgBrief.avgSoundPlanning?.version === 1 && avgBrief.avgSoundPlanning.musicBinding
  const publicProviders = {
    relay: null,
    image: imageBinding ? { model: avgImageReferenceCapabilityV2(imageBinding.adapterId).model,
      destination: model.destination } : null,
    voice: voice ? { model: voice.model, destination: voice.provider === AVG_LOCAL_VOICE_PROVIDER_V1 ? new URL(AVG_LOCAL_VOICE_BASE_URL_V1).origin : model.destination } : null,
    music: music ? { model: AVG_LOCAL_MUSIC_MODEL_V1, destination: new URL(AVG_LOCAL_SOUND_BASE_URL_V1).origin } : null,
  }
  return { publicProviders, hash: await hashProductProductionValueV2({ publicProviders, modelHash: model.hash }) }
}

export async function checkMcpProductionRun(owner: WorkspaceOwnershipResolution, args: ProductRun) {
  const row = await requireMcpProduction(owner, args.productionId)
  if (row.productType === 'text-open-world') throw mcpUnavailable()
  const { production, brief, build, executionBrief } = await readProductProductionDetailsV1(owner.scope, args.productionId, [row.productType])
  const revision = executionBrief?.avgRevision
  const avgBrief = executionBrief && !revision && (executionBrief.avgAssembly || executionBrief.avgVisualPlanning || executionBrief.avgSoundPlanning) ? executionBrief : undefined
  if ((!avgBrief && !owner.project.productPlatformOptIns?.productProductionV3) || production.status !== 'producing'
    || production.stateRevision !== args.expectedStateRevision || brief?.status !== 'authorized'
    || !brief?.confirmedBriefHash || brief.briefHash !== args.briefHash || build?.id !== args.buildId || !executionBrief) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_69698a3eeeac0d2e17a91ef0', 'Choose the current author-authorized Build and its exact revision in StoryForge.'))
  }
  if (avgBrief && (!build.planHash || !['authorized', 'building', 'integrating'].includes(build.status) || build.briefRevision !== brief.revision ||
      build.briefHash !== brief.briefHash || (await readAvgDraftV1(owner.scope)).productionId !== args.productionId)) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_f7c9c525c9d76d7736af4028', 'Open the authorized AVG workbench Build with its current frozen production plan.'))
  }
  if (revision && (row.productType !== 'avg' || !['authorized', 'building', 'integrating'].includes(build.status) ||
    build.briefRevision !== brief.revision || build.briefHash !== brief.briefHash ||
    executionBrief.productionBudget.maximumModelCalls !== 0 || executionBrief.productionBudget.maximumMediaCalls !== 0 ||
    executionBrief.capabilityRequirements.length || executionBrief.avgAssembly || executionBrief.avgVisualPlanning || executionBrief.avgSoundPlanning)) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_11f55b219c3a844b76127627', 'The selected Build is not a deterministic AVG author revision.'))
  }
  const revisionBuild = revision && { buildId: args.buildId, buildNumber: build.buildNumber, controlEpoch: build.controlEpoch,
    stateRevision: build.stateRevision, basePackageHash: revision.basePackageHash }
  const routes = await readMcpProductionRoutes(owner.scope.projectId, revision ? executionBrief : avgBrief)
  const avgBuild = avgBrief ? { buildId: args.buildId, expectedBuildRevision: build.stateRevision, planHash: build.planHash } : undefined
  return {
    title: production.title, briefHash: brief.briefHash, sourcePlanHash: brief.sourcePlanHash,
    budget: executionBrief.productionBudget, publicProviders: routes.publicProviders, avgBrief, avgBuild, routeHash: routes.hash,
    revisionBuild,
    providerHash: revisionBuild ? await hashProductProductionValueV2({ routes: routes.hash, revisionBuild })
      : avgBuild ? await hashProductProductionValueV2({ routes: routes.hash, avgBuild }) : routes.hash,
  }
}

export async function runMcpProduction(
  owner: WorkspaceOwnershipResolution, auth: McpAuthorization, args: ProductRun,
  model: Awaited<ReturnType<typeof captureMcpModel>> | undefined, confirmedProviderHash?: string,
) {
  const prior = await checkMcpProductionRun(owner, args)
  if (prior.providerHash !== confirmedProviderHash) throw new McpActionError('conflict', new ProjectCopyText('/source_d1fd0206640a8cb602de853b', 'The production media configuration changed after approval.'))
  const assertMayRunTask = async () => {
    const authorized = await readAuthorizedWorkspace(auth)
    if (!prior.avgBuild && !authorized.project.productPlatformOptIns?.productProductionV3) throw mcpUnavailable()
    if (prior.revisionBuild) {
      const production = await requireMcpProduction(authorized, args.productionId)
      const build = await db.productBuilds.get(prior.revisionBuild.buildId)
      if (production.currentBuildNumber !== prior.revisionBuild.buildNumber || build?.productionId !== args.productionId ||
        build.buildNumber !== production.currentBuildNumber || build.controlEpoch !== prior.revisionBuild.controlEpoch ||
        build.briefHash !== args.briefHash || !await assertRecordInScope(authorized.scope, 'productBuilds', build, { owner: 'work' })) throw mcpUnavailable()
      return
    }
    if (prior.avgBuild && (await readAvgDraftV1(authorized.scope)).productionId !== args.productionId) throw mcpUnavailable()
    await assertMcpModelUnchanged(model)
    if ((await readMcpProductionRoutes(authorized.scope.projectId, prior.avgBrief)).hash !== prior.routeHash) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_d1fd0206640a8cb602de853b', 'The production media configuration changed after approval.'))
    }
  }
  await assertMayRunTask()
  const execution = { scope: owner.scope, productionId: args.productionId, signal: auth.signal }
  if (prior.revisionBuild) {
    const details = await readProductProductionDetailsV1(owner.scope, args.productionId, ['avg'])
    if (!details.executionBrief?.avgRevision || details.brief?.briefHash !== args.briefHash || details.build?.id !== args.buildId ||
      details.build.stateRevision !== prior.revisionBuild.stateRevision || details.production.stateRevision !== args.expectedStateRevision) throw mcpUnavailable()
    const { runAvgRevisionV1 } = await import('../avg/revision-production')
    await runAvgRevisionV1({ ...execution, assertMayRunTask, details, brief: details.executionBrief })
  } else if (prior.avgBuild) {
    const { runAvgAssemblyV1 } = await import('../avg/assembly-service')
    await runAvgAssemblyV1(execution, { ...prior.avgBuild, assertMayExecute: assertMayRunTask })
  } else {
    const { runAuthorizedProductProductionV1 } = await import('../product-production/service')
    await runAuthorizedProductProductionV1({ ...execution, assertMayRunTask })
  }
  await readAuthorizedWorkspace(auth)
  return readMcpProductionProgress(owner, args)
}

export async function previewMcpProductPublication(
  owner: WorkspaceOwnershipResolution, args: McpToolArguments['storyforge_product_production_release_preview'],
) {
  const row = await requireMcpProduction(owner, args.productionId)
  if (row.productType === 'text-open-world') throw mcpUnavailable()
  const { prepareProductProductionAdoption } = await import('../product-production/adoption')
  const prepared = await prepareProductProductionAdoption({ scope: owner.scope, productionId: args.productionId })
    .catch(() => { throw new McpActionError('conflict', new ProjectCopyText('/source_904e2fd2384c2c87d288a53a', 'This native Build has not passed publication review in StoryForge.')) })
  if (prepared.intent.buildId !== args.buildId || prepared.creatorRelease) throw mcpUnavailable()
  const { title, productType, releaseVersion, adoptionIntentHash, intent, mediaAssetKeys } = prepared
  return {
    productionId: args.productionId, buildId: intent.buildId, buildNumber: intent.buildNumber, title, productType, releaseVersion,
    adoptionIntentHash, packageHash: intent.packageHash, manifestHash: intent.manifestHash,
    terminalReceiptHash: intent.rootTerminalReceiptHash, expectedStateRevision: intent.expectedStateRevision,
    worldReleaseId: intent.worldReleaseId, mediaAssetCount: mediaAssetKeys.length,
  }
}

export async function checkMcpProductPublication(owner: WorkspaceOwnershipResolution, args: ProductPublish) {
  const preview = await previewMcpProductPublication(owner, args)
  if (preview.adoptionIntentHash !== args.adoptionIntentHash || preview.packageHash !== args.expectedPackageHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_05dc14750aa8ada7b19cfaea', 'Review the current Build and frozen package before publishing.'))
  }
  return preview
}

export async function recoverMcpProductPublication(owner: WorkspaceOwnershipResolution, productionId: number, operationId: string, creatorBuildId?: number) {
  const production = await requireMcpProduction(owner, productionId)
  if ((creatorBuildId !== undefined) !== (production.productType === 'text-open-world')) return undefined
  const command = await db.productProductionCommands.where('[productionId+commandId]').equals([productionId, operationId]).first()
  if (!command || command.type !== 'publish' || command.status !== 'succeeded'
    || !await assertRecordInScope(owner.scope, 'productProductionCommands', command, { owner: 'work' })) return undefined
  const receipt = JSON.parse(command.resultJson) as import('../product-production/adoption').ProductProductionPublishReceiptV1
  const [release, build] = await Promise.all([db.productReleases.get(receipt.productReleaseId), db.productBuilds.get(receipt.buildId)])
  if (!release?.id || release.contentHash !== receipt.releaseContentHash || release.version !== receipt.releaseVersion
    || build?.productionId !== productionId || build.releasedProductReleaseId !== release.id
    || build.adoptionIntentHash !== receipt.adoptionIntentHash || build.packageHash !== receipt.packageHash
    || !await assertRecordInScope(owner.scope, 'productReleases', release, { owner: 'work' })
    || !await assertRecordInScope(owner.scope, 'productBuilds', build, { owner: 'work' })) return undefined
  const manifest = JSON.parse(release.manifestJson) as import('../types').ProductReleaseManifestV1 | import('../types').ProductReleaseManifestV2
  if (await hashProductProductionValueV2(manifest) !== release.contentHash) return undefined
  let creator: { qualityReceiptHash: string; releaseAuthorizationHash: string } | undefined
  if (creatorBuildId !== undefined) {
    // An interrupted request can only attest the exact native publication and local approval.
    if (owner.project.workspacePurpose !== 'world-engine' || release.productType !== 'text-open-world'
      || receipt.productionId !== productionId || receipt.buildId !== creatorBuildId || receipt.buildNumber !== build.buildNumber
      || build.status !== 'released' || production.productionKey !== release.productionKey
      || command.expectedStateRevision == null || receipt.stateRevision !== command.expectedStateRevision + 1) return undefined
    const [{ verifyProductReleaseManifestV1 }, { creatorReleaseAuthorizationNonceHash }] = await Promise.all([
      import('../product-production/runtime-package'), import('../open-world/creator-release-contract'),
    ])
    const verified = await verifyProductReleaseManifestV1(manifest).catch(() => null)
    const source = verified?.sourceContracts
    if (!source || !('schema' in source) || source.schema !== 'storyforge.text-open-world-creator-release-source-contracts'
      || source.sourcePlan.sourceKind !== 'world-release') return undefined
    const { releaseAuthorization, releaseQuality } = source
    if (releaseAuthorization.productInstanceKey !== production.productionKey || releaseAuthorization.buildNumber !== build.buildNumber
      || releaseAuthorization.buildManifestHash !== build.manifestHash || releaseAuthorization.releaseLabel !== release.label
      || releaseAuthorization.adoptionIntentHash !== receipt.adoptionIntentHash || releaseAuthorization.runtimePackageHash !== receipt.packageHash
      || releaseAuthorization.releaseQualityReceiptHash !== releaseQuality.receiptHash
      || releaseAuthorization.authorizationNonceHash !== await creatorReleaseAuthorizationNonceHash(operationId, releaseAuthorization)) return undefined
    const payload = {
      type: 'publish', commandId: operationId, expectedStateRevision: command.expectedStateRevision, buildNumber: build.buildNumber,
      expectedManifestHash: build.manifestHash, adoptionIntentHash: receipt.adoptionIntentHash,
      creatorReleaseAuthorizationHash: releaseAuthorization.authorizationHash,
    } satisfies ProductProductionCommandV1
    if (command.payloadHash !== await hashProductProductionValueV2(payload)) return undefined
    creator = { qualityReceiptHash: releaseQuality.receiptHash, releaseAuthorizationHash: releaseAuthorization.authorizationHash }
  }
  return { state: 'committed' as const, result: {
    ...releaseSummary({ ...release, id: release.id }), productionId, buildId: receipt.buildId, packageHash: receipt.packageHash,
    adoptionIntentHash: receipt.adoptionIntentHash, nativeCommandId: command.commandId, ...creator,
  } }
}

export async function publishMcpProduct(owner: WorkspaceOwnershipResolution, auth: McpAuthorization, args: ProductPublish, operationId: string) {
  const preview = await checkMcpProductPublication(owner, args)
  const { publishProductProductionBuild } = await import('../product-production/adoption')
  await publishProductProductionBuild({
    scope: owner.scope, productionId: preview.productionId, label: args.label,
    assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth),
    command: {
      type: 'publish', commandId: operationId, expectedStateRevision: preview.expectedStateRevision,
      buildNumber: preview.buildNumber, expectedManifestHash: preview.manifestHash, adoptionIntentHash: preview.adoptionIntentHash,
    },
  })
  const result = await recoverMcpProductPublication(owner, args.productionId, operationId)
  if (!result) throw new ProjectCopyError('/source_83e5f415f84f900119029b32', 'The immutable native ProductRelease could not be verified.')
  return result
}

function productionSummary(row: ProductProductionRecordV1 & { id: number }) {
  return {
    productionId: row.id, productType: row.productType, title: row.title, state: row.status, stateRevision: row.stateRevision,
    briefRevision: row.currentBriefRevision, buildNumber: row.currentBuildNumber,
    currentReleaseId: row.currentProductReleaseId, updatedAt: row.updatedAt,
  }
}

function buildSummary(row: ProductBuildRecordV1) {
  return {
    buildId: row.id, buildNumber: row.buildNumber, briefRevision: row.briefRevision, state: row.status,
    stateRevision: row.stateRevision, planHash: row.planHash || null, previewHash: row.previewHash || null,
    qualityReportHash: row.qualityReportHash || null, terminalReceiptHash: row.rootTerminalReceiptHash,
  }
}

export async function listMcpProductions(owner: WorkspaceOwnershipResolution, args: McpToolArguments['storyforge_product_production_list']) {
  const { listProductProductionRecordsV1 } = await import('../product-production/service')
  const rows = await listProductProductionRecordsV1(owner.scope, args.productType ? [args.productType] : PRODUCTION_PRODUCT_KINDS_V1)
  const selected = rows.filter((row): row is ProductProductionRecordV1 & { id: number } =>
    row.id != null && row.worldId === owner.scope.worldId
    && (args.beforeProductionId === undefined || row.id < args.beforeProductionId) && productEnterable(row.productType))
    .sort((left, right) => right.id - left.id)
  const page = selected.slice(0, PAGE_SIZE)
  return {
    productions: page.map(productionSummary),
    nextBeforeProductionId: selected.length > page.length ? page[page.length - 1]?.id ?? null : null,
  }
}

export async function requireMcpProduction(owner: WorkspaceOwnershipResolution, productionId: number) {
  const row = await db.productProductions.get(productionId)
  if (!row?.id || row.worldId !== owner.scope.worldId || !await assertRecordInScope(owner.scope, 'productProductions', row, { owner: 'work' })
    || !productEnterable(row.productType)) throw mcpUnavailable()
  return { ...row, id: row.id }
}

export async function readMcpProduction(owner: WorkspaceOwnershipResolution, productionId: number) {
  const row = await requireMcpProduction(owner, productionId)
  const { production, brief, build, artifactCount, recentCommands, buildHistory } =
    await readProductProductionDetailsV1(owner.scope, productionId, [row.productType])
  return {
    ...productionSummary({ ...production, id: productionId }),
    brief: brief ? { revision: brief.revision, state: brief.status, briefHash: brief.briefHash,
      sourcePlanHash: brief.sourcePlanHash || null, sourceWorldHash: brief.sourceWorldContentHash } : null,
    build: build ? buildSummary(build) : null,
    artifactCount,
    builds: buildHistory.slice(0, 10).map(buildSummary),
    recentCommands: recentCommands.map(command => ({
      commandId: command.commandId, type: command.type, state: command.status, errorCode: command.errorCode,
    })),
  }
}

export async function checkMcpProductionRevision(
  owner: WorkspaceOwnershipResolution, args: McpToolArguments['storyforge_product_production_control'],
) {
  const row = await requireMcpProduction(owner, args.productionId)
  if (row.stateRevision !== args.expectedStateRevision) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_a8e50b5fb0caf2343474d0e8', 'Read the current production state before requesting this change.'))
  }
  if (args.action === 'delete-adventure-draft' && (row.productType !== 'text-adventure'
    || !['consulting', 'brief-ready'].includes(row.status) || row.currentBuildNumber || row.currentProductReleaseId
    || await db.productBuilds.where('productionId').equals(row.id).count())) throw mcpUnavailable()
  if (args.action === 'revalidate-import') await reviewImportedBuild(owner, row)
  return row
}

async function reviewImportedBuild(owner: WorkspaceOwnershipResolution, row: ProductProductionRecordV1 & { id: number }) {
  const { readProductProductionProgressV1 } = await import('../product-production/service')
  const progress = await readProductProductionProgressV1({ scope: owner.scope, productionId: row.id })
  if (!progress.importedProofRecoveryRequired &&
    (progress.terminal || !['release-ready', 'preview-ready', 'released'].includes(progress.buildStatus))) throw mcpUnavailable()
  return progress
}

async function deleteAdventureDraft(owner: WorkspaceOwnershipResolution, auth: McpAuthorization, operationId: string,
  row: ProductProductionRecordV1 & { id: number }) {
  const [{ useBackupStore }, { flushPendingEditsV1 }, { deleteTextAdventureDraftV1 }, { transactionTablesFor },
    { writeMcpSnapshotEditReceipt }, { guardMcpTransaction }, { hashCanonicalValueInTransactionV1 }] = await Promise.all([
    import('../../stores/backup'), import('../authoring/pending-edit-coordinator'), import('../product-production/delete-draft'),
    import('../registry/lifecycle'), import('./author-text'), import('./authorization'), import('../agent/run/hash'),
  ])
  await flushPendingEditsV1()
  await assertWorkspaceCommitAuthority(auth)
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_584631cf6e6ee42046328bbd'), 'manual',
    owner.project.workspaceUid, { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const deletedAdventureDraft = { productionId: row.id, title: row.title, stateRevision: row.stateRevision }
  await db.transaction('rw', transactionTablesFor('deleteProject'), async tx => {
    guardMcpTransaction(auth, tx)
    await assertWorkspaceCommitAuthority(auth, tx)
    await deleteTextAdventureDraftV1(owner.scope, row)
    if (await db.productProductions.get(row.id) || !await db.works.get(owner.scope.workId)) throw mcpUnavailable()
    await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, deletedAdventureDraft, changedRecords: 1, changeCount: 1,
      postStateHash: hashCanonicalValueInTransactionV1(deletedAdventureDraft) }, tx)
  })
  const result = await readMcpProductionControl(await readAuthorizedWorkspace(auth), row.id, operationId)
  if (!result) throw mcpUnavailable()
  return result
}

export async function readMcpProductCommand(owner: WorkspaceOwnershipResolution, productionId: number, operationId: string) {
  const row = await requireMcpProduction(owner, productionId)
  const command = await db.productProductionCommands.where('[productionId+commandId]').equals([productionId, operationId]).first()
  if (!command || command.worldId !== owner.scope.worldId
    || !await assertRecordInScope(owner.scope, 'productProductionCommands', command, { owner: 'work' })) return undefined
  if (command.status !== 'succeeded' && command.status !== 'failed') return undefined
  return { row, command }
}

export async function readMcpProductionControl(
  owner: WorkspaceOwnershipResolution, productionId: number, operationId: string,
): Promise<McpResult | undefined> {
  if (!await db.productProductions.get(productionId)) {
    const [{ readMcpSnapshotAuthorProof }, { hashCanonicalValueInTransactionV1 }] = await Promise.all([import('./author-text'), import('../agent/run/hash')])
    const proof = await readMcpSnapshotAuthorProof(owner, operationId)
    const deleted = proof?.receipt.deletedAdventureDraft
    if (deleted?.productionId === productionId && proof?.receipt.postStateHash === hashCanonicalValueInTransactionV1(deleted)) {
      return { state: 'committed', operationId,
        result: { ...deleted, action: 'delete-adventure-draft', deleted: true, snapshotId: proof.snapshotId, retainedWorkId: owner.scope.workId } }
    }
    return undefined
  }
  const native = await readMcpProductCommand(owner, productionId, operationId)
  if (!native) return undefined
  const { row, command } = native
  return {
    state: command.status === 'succeeded' ? 'committed' : 'conflict', operationId,
    result: { ...productionSummary(row), nativeCommandId: command.commandId, action: command.type, errorCode: command.errorCode },
  }
}

export async function controlMcpProduction(
  auth: McpAuthorization, owner: WorkspaceOwnershipResolution, operationId: string,
  args: McpToolArguments['storyforge_product_production_control'],
): Promise<McpResult> {
  const row = await checkMcpProductionRevision(owner, args)
  if (args.action === 'delete-adventure-draft') return deleteAdventureDraft(owner, auth, operationId, row)
  if (args.action === 'revalidate-import') {
    const { recoverImportedProductProductionProofsV1 } = await import('../product-production/service')
    const assertCommitAuthority = async () => {
      await assertWorkspaceCommitAuthority(auth)
      const current = await db.productProductions.get(row.id)
      if (!current || current.stateRevision !== row.stateRevision || current.currentBuildNumber !== row.currentBuildNumber
        || current.controlEpoch !== row.controlEpoch) throw mcpUnavailable()
    }
    await assertCommitAuthority()
    const progress = await recoverImportedProductProductionProofsV1({ scope: owner.scope, productionId: row.id, assertCommitAuthority })
    const actual = await readMcpProduction(await readAuthorizedWorkspace(auth), row.id)
    if (actual.build?.buildId !== progress.buildId || progress.importedProofRecoveryRequired) throw mcpUnavailable()
    return { state: 'committed', operationId, result: { ...actual, action: args.action, terminal: progress.terminal,
      rootRunId: progress.rootRunId, importedProofRecoveryRequired: false, budget: progress.budget } }
  }
  const base = { commandId: operationId, expectedStateRevision: args.expectedStateRevision }
  let command: ProductProductionCommandV1
  switch (args.action) {
    case 'pause': command = { ...base, type: 'pause', reason: getProjectCopy().text('/source_d1555c6a4265540fdb3ad207') }; break
    case 'stop': command = { ...base, type: 'stop', retention: 'keep-build' }; break
    case 'archive': command = { ...base, type: 'archive', reason: getProjectCopy().text('/source_37457401364a66e505f7cf91') }; break
    case 'restore': command = { ...base, type: 'restore' }; break
  }
  const { executeProductProductionCommand } = await import('../product-production/commands')
  await executeProductProductionCommand({
    scope: owner.scope, productionId: args.productionId, command, assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth),
  })
  const result = await readMcpProductionControl(owner, args.productionId, operationId)
  if (!result) throw new ProjectCopyError('/source_fe388307b27ae3a27a9f55bb', 'The native product command receipt could not be verified.')
  return result
}

function releaseSummary(release: ProductRelease & { id: number }) {
  return {
    releaseId: release.id, releaseHash: release.contentHash, productType: release.productType, label: release.label,
    version: release.version, releasedAt: release.createdAt, canExport: releaseCanUseGameBundle(release),
  }
}

function releaseCanUseGameBundle(release: ProductRelease) {
  if (release.distributionProvenance) return false
  // The current native distribution bundle's Release contract is V1. Native
  // AVG workbench prototypes have their own full-workspace backup entry.
  try { return JSON.parse(release.manifestJson)?.version === 1 }
  catch { return false }
}

export async function listMcpProductReleases(owner: WorkspaceOwnershipResolution, args: McpToolArguments['storyforge_product_release_list']) {
  const rows = await readOwnedRows<ProductRelease>(owner.scope, 'productReleases', { owner: 'work' })
  const selected = rows.filter((release): release is ProductRelease & { id: number } =>
    release.id != null && release.worldId === owner.scope.worldId && (args.beforeReleaseId === undefined || release.id < args.beforeReleaseId)
    && (!args.productType || args.productType === release.productType) && productEnterable(release.productType))
    .sort((left, right) => right.id - left.id)
  const page = selected.slice(0, PAGE_SIZE)
  return {
    releases: page.map(releaseSummary),
    nextBeforeReleaseId: selected.length > page.length ? page[page.length - 1]?.id ?? null : null,
  }
}

export async function checkMcpProductRelease(owner: WorkspaceOwnershipResolution, args: McpToolArguments['storyforge_product_release_export']) {
  const row = await db.productReleases.get(args.releaseId)
  if (!row?.id || row.worldId !== owner.scope.worldId || !await assertRecordInScope(owner.scope, 'productReleases', row, { owner: 'work' })
    || row.distributionProvenance || !productEnterable(row.productType)) throw mcpUnavailable()
  if (row.contentHash !== args.releaseHash) throw new McpActionError('conflict', new ProjectCopyText('/source_995ee9d789ca7b5129cdfd53', 'The product release hash does not match the selected version.'))
  if (!releaseCanUseGameBundle(row)) throw new McpActionError('not_available', new ProjectCopyText('/source_cc22f678230610bce1e32f1b', 'Use the native full-workspace backup to disclose this release and its media.'))
  return { ...row, id: row.id }
}

export async function exportMcpProductRelease(owner: WorkspaceOwnershipResolution, args: McpToolArguments['storyforge_product_release_export']) {
  const release = await checkMcpProductRelease(owner, args)
  const { exportProductDistributionBundleV2 } = await import('../product-platform/distribution-bundle')
  const bundle = await exportProductDistributionBundleV2({ scope: owner.scope, productReleaseId: release.id })
  if (bundle.productRelease.contentHash !== release.contentHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_7bb05a3c4d3fa3e08c6f3e2b', 'The native distribution bundle no longer matches the approved product version.'))
  }
  return {
    release: releaseSummary(release), bundleHash: bundle.bundleHash, filename: release.productionKey + '.game.json',
    blob: new Blob([JSON.stringify(bundle)], { type: 'application/json' }),
  }
}
