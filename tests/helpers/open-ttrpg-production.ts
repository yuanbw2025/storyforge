/** Internal authoring contract fixture, not evidence of normal UI or real-model production. */
import { db } from '../../src/lib/db/schema'
import { defaultTtrpgSettingsV2 } from '../../src/lib/ttrpg/authoring-contract-v2'
import { createTtrpgDraft, selectTtrpgWorld, prepareTtrpgBrief, readTtrpgDraft } from '../../src/lib/ttrpg/authoring-service'
import { createTtrpgProductionBriefContentV3 } from '../../src/lib/ttrpg/production-brief-v3'
import { createTtrpgOpenProductionBriefV3 } from '../../src/lib/ttrpg/open-production-brief'
import { parseProductProductionBriefV3 } from '../../src/lib/product-production/contracts'
import { openCampaignFixture, openRuleFixture } from './ttrpg-open-content'
import type { ProductSourcePlanV1, WorkspaceScope } from '../../src/lib/types'
export async function openProductionFixtureV1() {
  const { createMistHarborWorld } = await import('../../src/lib/world-engine/mist-harbor-preset')
  const settings = defaultTtrpgSettingsV2('scripted')
  settings.wizard.confirmAll = true; settings.openingSituation = '调查港口'
  const made = await createTtrpgDraft('open production contracts', settings), world = await createMistHarborWorld()
  const selected = await selectTtrpgWorld(made.scope, 0, world.worldReleaseId)
  const productionId = await prepareTtrpgBrief(made.scope, selected.revision)
  return openProductionFromBriefV1({ productionId, scope: made.scope, settingsRevision: (await readTtrpgDraft(made.scope)).revision })
}

// A new project and its own frozen source. No installed release or preset is involved.
export async function createAuthoredTabletopBriefFixtureV1() {
  const [{ seedCurrentProductWorld }, consultation, production, { isBuiltinWorkspace }] = await Promise.all([
    import('./current-product-world'), import('../../src/lib/product-production/consultation'),
    import('../../src/lib/product-production/service'), import('../../src/lib/workspace/builtin-identity'),
  ])
  const { scope, release, project } = await seedCurrentProductWorld('作者的跑团制作')
  if (isBuiltinWorkspace(project.workspaceUid)) throw Error('Expected an author project')
  const worldReleaseId = release.id!
  const { suggestions } = await consultation.suggestProductStartingPoints({ scope, worldReleaseId })
  const brief = await consultation.draftProductProductionBriefV3({ scope, worldReleaseId,
    suggestionKey: suggestions[0].suggestionKey, productType: 'ttrpg', scale: 'campaign', visualLevel: 'none', audioLevel: 'none',
    confirmTtrpgDefaultMappings: true })
  const productionId = await production.createProductProductionWithBriefV1({ scope, worldReleaseId, brief, title: '桥上的灯' })
  return { scope, productionId, worldReleaseId, sourceHash: release.contentHash, settingsRevision: 1 }
}

export async function authoredOpenProductionFixtureV1() {
  return openProductionFromBriefV1(await createAuthoredTabletopBriefFixtureV1())
}

// Start from the caller's authorized production, preserving its actual Work and source.
export async function openProductionFromBriefV1({ productionId, scope, settingsRevision }: {
  productionId: number; scope: WorkspaceScope; settingsRevision: number
}) {
  const row = (await db.productProductionBriefs.where('productionId').equals(productionId).first())!
  const scripted = parseProductProductionBriefV3(row.briefJson), sourcePlan = JSON.parse(row.sourcePlanJson) as ProductSourcePlanV1
  const open = defaultTtrpgSettingsV2('open')
  if (open.runFormat !== 'open') throw new Error('fixture format')
  const campaign = openCampaignFixture()
  open.openingSituation = scripted.intent.openingSituation; open.playerRole = scripted.intent.playerRole
  open.wizard.confirmAll = true; open.wizard.targetEndingCount = 0; open.wizard.targetSceneCount = 0
  open.openAuthoring = { factPolicy: [], situationTemplates: campaign.situationTemplates,
    openingSituationKeys: campaign.openingSituationKeys, effectPlanTemplates: campaign.effectPlanTemplates,
    pressure: { clocks: campaign.clocks, fronts: campaign.fronts }, companionPolicy: campaign.companionPolicy,
    stageClosurePolicy: campaign.stageClosurePolicy, dynamicEntityTemplates: campaign.dynamicEntityTemplates,
    runtimePolicy: campaign.runtimePolicy }
  const content = await createTtrpgProductionBriefContentV3({ settingsRevision,
    settings: open, rulePack: openRuleFixture(), sourcePlan, worldReference: sourcePlan.worldReference })
  const { ttrpg: _scriptedContent, ...common } = scripted
  common.scale.targetEndingCount = 0
  common.media = { visualLevel: 'none', audioLevel: 'none', imageCount: 0, musicTrackCount: 0, sfxCount: 0,
    voiceLineCount: 0, requiredMediaKinds: [] }
  common.capabilityRequirements = common.capabilityRequirements.filter(requirement => requirement.mediaClass === 'text')
  const brief = await createTtrpgOpenProductionBriefV3({ common, content })
  return { brief, scripted, content, common, productionId, scope }
}
