import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { TtrpgRuntimeContentV2 } from './content-version'
import { assertTtrpgOpenReleaseCompatibilityV1 } from './open-release-compatibility'
import { assertTtrpgCompatibleOpeningAuthoringV1, appendedTtrpgCompatibleOpeningEffectPlanKeysV2, ttrpgCompatibleOpeningAuthoringBaseV1 } from './open-compatible-opening-contract'
/** Deterministic assembly of adopted open artifacts; no inferred attributes, characters, scenes, choices or endings. */
import type { ProductProductionBriefV3, ProductSourcePlanV1 } from '../types'
import { parseProductProductionBriefV3 } from '../product-production/contracts'
import { hashProductProductionValueV2 } from '../product-production/hash'
import { stableProductRuntimeJsonV1 as stable } from '../product/runtime-values'
import { validateTtrpgProductionBriefContentV3 } from './production-brief-v3'
import { verifyTtrpgOpenAuthoringSourceProvenanceV1, verifyTtrpgOpenSourceClaimsV1 } from './open-source-provenance'
import { compileTtrpgFrozenWorldPredicateIndexV1 } from './frozen-facts'
import { parseTtrpgCampaignContentV2 } from './campaign-v2'
import { parseTtrpgOpenSourceFactsArtifactV1, parseTtrpgOpenRuleSystemArtifactV1, parseTtrpgOpenSituationLayerArtifactV1 } from './open-production-artifacts'
import type { TtrpgPredicateV1 } from './open-contract'
import { validateProductSourcePlanV1 } from '../product/source-contracts'

export async function compileProductionTtrpgOpenCampaignV2(input: {
  brief: ProductProductionBriefV3; briefHash: string; campaignKey: string
  /** Actual registry-remapped persisted locator; never changes frozen Brief bytes. */
  verifiedSourcePlan?: ProductSourcePlanV1
  compatibleBase?: TtrpgRuntimeContentV2
  sourceFacts: { payload: unknown; contentHash: string }
  ruleSystem: { payload: unknown; contentHash: string }
  situationLayer: { payload: unknown; contentHash: string }
}) {
  const brief = parseProductProductionBriefV3(input.brief)
  if (!brief.ttrpgOpen || brief.ttrpg || await hashProductProductionValueV2(brief) !== input.briefHash) {
    throw new SfProjectCopyError("/source_1af4c6f3632c59570874bf9b", '[ttrpg-open-compiler] 制作合同或冻结 Brief hash 不一致')
  }
  const open = await validateTtrpgProductionBriefContentV3(brief.ttrpgOpen)
  const sourcePlan = await validateProductSourcePlanV1(input.verifiedSourcePlan ?? open.sourcePlan)
  if (sourcePlan.planHash !== open.sourcePlan.planHash
    || sourcePlan.worldReference.referenceHash !== open.worldReference.referenceHash) {
    throw new SfProjectCopyError("/source_9f8db076d1ffd1b183723004", '[ttrpg-open-compiler] 实际来源合同与冻结 Brief 不一致')
  }
  for (const artifact of [input.sourceFacts, input.ruleSystem, input.situationLayer]) {
    if (await hashProductProductionValueV2(artifact.payload) !== artifact.contentHash) throw new SfProjectCopyError("/source_89d3b9eba66de6aad7f62364", '[ttrpg-open-compiler] 采纳产物原文/hash 不一致')
  }
  if (open.compatibleOpeningRevision) {
    const marker = open.compatibleOpeningRevision, base = input.compatibleBase, evolution = brief.evolution?.base, provenance = base?.campaign.designProvenance
    if (!base || !provenance || !('schema' in provenance) || provenance.schema !== 'storyforge.ttrpg-open-design-provenance' || evolution?.kind !== 'release' || evolution.contentHash !== marker.baseReleaseHash
      || await hashProductProductionValueV2(base) !== marker.baseContentHash
      || input.sourceFacts.contentHash !== provenance.sourceFactsArtifactHash
      || input.ruleSystem.contentHash !== provenance.ruleSystemArtifactHash) {
      throw new SfProjectCopyError("/source_06ff2c5ad176a7155a69c675", '[ttrpg-open-compiler] 兼容开局必须保留真实原发布的来源事实、规则和角色')
    }
    const originalAuthoring = ttrpgCompatibleOpeningAuthoringBaseV1(base.campaign, open.settings.openAuthoring.factPolicy)
    const added = assertTtrpgCompatibleOpeningAuthoringV1(originalAuthoring, open.settings.openAuthoring)
    if (stable(added) !== stable(marker.appendedTemplateKeys)) throw new SfProjectCopyError("/source_47b6c92b450f5b1e936db3c1", '[ttrpg-open-compiler] 兼容开局与作者冻结意图不一致')
    const addedPlans = appendedTtrpgCompatibleOpeningEffectPlanKeysV2(originalAuthoring, open.settings.openAuthoring)
    if (stable(addedPlans) !== stable(marker.version === 2 ? marker.appendedEffectPlanKeys : [])) {
      throw new SfProjectCopyError("/source_a95a4c9267fa91cbe288f696", '[ttrpg-open-compiler] 兼容开局的局部后果与作者冻结意图不一致')
    }
  }
  const facts = parseTtrpgOpenSourceFactsArtifactV1(input.sourceFacts.payload)
  if (facts.factPolicy.some(item => !item.authorConfirmed)) throw new SfProjectCopyError("/source_30175cfbf3832e4038641103", '[ttrpg-open-compiler] 来源事实仍未经过作者确认')
  for (const locked of open.settings.openAuthoring.factPolicy) {
    if (!facts.factPolicy.some(item => stable(item) === stable(locked))) throw new SfProjectCopyError("/source_fc531fd9d31b04cbfb8e5267", '[ttrpg-open-compiler] 制作不能丢弃或改写 Brief 已确认事实')
  }
  const factFields = await verifyTtrpgOpenAuthoringSourceProvenanceV1({ sourcePlan, facts: facts.factPolicy.map(item => item.fact) })
  const system = parseTtrpgOpenRuleSystemArtifactV1(input.ruleSystem.payload, open.rulePack, open.settings)
  const layer = parseTtrpgOpenSituationLayerArtifactV1(input.situationLayer.payload, facts)
  // Entity bindings carry independent source claims, including entities without a fact.
  // Validate those fields through the same frozen-source verifier, without declaring a new semantic fact.
  const bindingFields = await verifyTtrpgOpenSourceClaimsV1({ sourcePlan, claims: system.entityBindings
    .filter(binding => binding.sourceResourceRef !== null).map(binding => ({
      label: binding.bindingKey, sourceResourceRefs: [binding.sourceResourceRef!], sourceFieldRefs: binding.sourceFieldRefs,
    })) })
  for (const policy of ['companionPolicy', 'stageClosurePolicy', 'runtimePolicy', 'contextPolicy'] as const) {
    if (stable(layer.authoring[policy]) !== stable(open.settings.openAuthoring[policy])) {
      throw new SfProjectCopyError("/source_81eef095bb12749884c7833f", '[ttrpg-open-compiler] 模型不能改变已确认的队友/阶段/运行预算/上下文策略')
    }
  }
  const players = system.characterTemplates.filter(template => template.role === 'player')
  const seats = open.settings.wizard.seats.filter(seat => seat.role === 'player')
  if (players.length !== seats.length || seats.some(seat => !players.some(player => player.seatKey === seat.seatKey
    && player.controller === seat.controller)) || system.gmMode !== open.settings.wizard.gmMode) {
    throw new SfProjectCopyError("/source_e53fc4bfdb89387f57bf15dd", '[ttrpg-open-compiler] 角色/控制权与作者确认席位不一致')
  }
  if (system.characterTemplates.some(template => Object.values(template.attributeMappings).some(mapping => !mapping.authorConfirmed))) {
    throw new SfProjectCopyError("/source_cf92869edb867b157249343f", '[ttrpg-open-compiler] 角色数值映射仍需作者确认')
  }
  for (const key of ['characterPrivateChannels', 'gmSecrets', 'hiddenNpcState', 'hiddenDice', 'interPlayerWhispers', 'revealAuditTrail'] as const) {
    if (system.informationPolicy[key] !== open.settings.wizard[key]) throw new SfProjectCopyError("/source_bb193053654c60b9e0b9c820", '[ttrpg-open-compiler] 模型不能改变已确认的信息可见策略')
  }
  const index = await compileTtrpgFrozenWorldPredicateIndexV1(open.worldReference.releaseHash, facts.factPolicy.map(item => item.fact))
  const canonInvariantPredicates: TtrpgPredicateV1[] = index.entries.filter(fact => fact.authority === 'invariant').map(fact => ({
    op: 'world-fact', subjectRef: fact.subjectRef, predicateKey: fact.predicateKey, objectRef: fact.objectRef, value: fact.canonicalValue }))
  const { pressure, ...authoring } = layer.authoring
  const fieldRefs = [...new Map([...factFields, ...bindingFields].map(field => [stable(field), field])).values()]
    .sort((left, right) => stable(left) < stable(right) ? -1 : stable(left) > stable(right) ? 1 : 0)
  const { localReleaseRecordId: _localLocator, ...portableReference } = open.worldReference
  // Protocol 2 uses an actual, portable source-evidence bundle, not an invented full-world bundle hash.
  const sourceBundleHash = await hashProductProductionValueV2({ schema: 'storyforge.ttrpg-open-source-evidence', version: 1,
    worldReference: portableReference, sourcePlanHash: sourcePlan.planHash, fieldRefs })
  const campaign = parseTtrpgCampaignContentV2({ schema: 'storyforge.ttrpg-campaign', version: 2, runFormat: 'open',
    campaignKey: input.campaignKey, ...layer.metadata, playerCount: { minimum: 1, maximum: players.length },
    sessionZero: system.sessionZero, characterTemplates: system.characterTemplates, entityBindings: system.entityBindings,
    gmMode: system.gmMode, informationPolicy: system.informationPolicy,
    sourceWorld: { contentHash: open.worldReference.releaseHash, bundleHash: sourceBundleHash },
    designProvenance: { schema: 'storyforge.ttrpg-open-design-provenance', version: 1, briefHash: input.briefHash,
      sourcePlanHash: open.sourcePlan.planHash, sourceFactsArtifactHash: input.sourceFacts.contentHash,
      ruleSystemArtifactHash: input.ruleSystem.contentHash, situationLayerArtifactHash: input.situationLayer.contentHash },
    openingSceneKey: null, scenes: [], clues: [], quests: [], endings: [], frozenWorldPredicateIndex: index, canonInvariantPredicates,
    ...authoring, clocks: pressure.clocks, fronts: pressure.fronts,
  }, open.rulePack)
  if (open.compatibleOpeningRevision) {
    assertTtrpgOpenReleaseCompatibilityV1(input.compatibleBase!, { ...input.compatibleBase!, campaign })
    if (stable(layer.authoring) !== stable((({ factPolicy: _facts, ...authoring }) => authoring)(open.settings.openAuthoring))) throw new SfProjectCopyError("/source_488582e2dec2914052d8bba1", '[ttrpg-open-compiler] 兼容开局必须准确使用作者确认的新增设计')
  }
  return campaign
}
