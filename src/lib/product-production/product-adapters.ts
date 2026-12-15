import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { TextAdventureQuestScriptArtifact } from '../adventure/quest-settlement'
import {
  compileAdventureModuleV1,
  compileInteractionModulesV1,
  compileAiTownModuleV1,
} from './product-module-compilers'
import {
  compileTextAdventureInteractionV1,
  compileTextAdventureModuleV2,
} from '../adventure/production-compiler'
import type {
  TextAdventureArchitectureArtifactV1,
  TextAdventureQuestBundleArtifactV2,
  TextAdventureSystemsArtifactV1,
} from '../adventure/production-artifacts'
import type {
  TextAdventureCastBibleArtifactV1,
  TextAdventureEndingRoutePlanArtifactV1,
  TextAdventureNarrativeArcPlanArtifactV1,
  TextAdventureQuestPlanArtifactV1,
} from '../adventure/production-artifacts-v2'
import type {
  AdventureContent,
  ProductionProductKindV1,
  ProductProductionBriefV3,
  ProductRuntimePackageV1,
  TtrpgRuntimeContentV1,
} from '../types'
import type { ProductProductionWorldSourceCatalogV2 as ProductWorldSourceCatalog } from './world-source'

export interface UpperProductProductionAdapterV1 {
  id: string
  version: 1
  productType: ProductionProductKindV1
  enabledCapabilities: string[]
  commercialReady: boolean
  buildModules(input: ProductAdapterBuildInputV1): ProductAdapterBuildResultV1
}

export interface ProductAdapterBuildInputV1 {
  brief: ProductProductionBriefV3
  narrative: ProductRuntimePackageV1['narrative']
  chatNarrative?: import('../types/chat-narrative').FrozenChatNarrativeV1
  /** Frozen, verified labels/details for the portable IDs in Brief.selection. */
  sourceCatalog?: Pick<ProductWorldSourceCatalog,
    'storySources' | 'characters' | 'relationships' | 'locations' | 'artifacts' | 'loreEntries' | 'storyArcs' | 'chatSourceProjection'>
  ttrpg?: TtrpgRuntimeContentV1
  textAdventureProduction?: {
    architecture: TextAdventureArchitectureArtifactV1
    systems: TextAdventureSystemsArtifactV1
    cast: TextAdventureCastBibleArtifactV1
    arcPlan: TextAdventureNarrativeArcPlanArtifactV1
    endingRoutePlan: TextAdventureEndingRoutePlanArtifactV1
    mainQuestPlan: TextAdventureQuestPlanArtifactV1
    questScript: TextAdventureQuestScriptArtifact
    sideQuests: TextAdventureQuestBundleArtifactV2
    ambientEvents: TextAdventureQuestBundleArtifactV2
  }
}

export interface ProductAdapterBuildResultV1 {
  adapterId: string
  commercialReady: boolean
  enabledCapabilities: string[]
  interaction?: NonNullable<ProductRuntimePackageV1['interaction']>
  adventure?: NonNullable<ProductRuntimePackageV1['adventure']>
  openWorldEvolution?: NonNullable<ProductRuntimePackageV1['openWorldEvolution']>
  openWorld?: NonNullable<ProductRuntimePackageV1['openWorld']>
  ttrpg?: NonNullable<ProductRuntimePackageV1['ttrpg']>
  town?: NonNullable<ProductRuntimePackageV1['town']>
}

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_de543925849d85dbd036df29", `[product-production-adapter] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function interactionModules(input: ProductAdapterBuildInputV1) {
  return compileInteractionModulesV1(input)
}

function adventureModule(
  input: ProductAdapterBuildInputV1,
  interaction: NonNullable<ProductRuntimePackageV1['interaction']>,
): AdventureContent {
  if (input.textAdventureProduction) return compileTextAdventureModuleV2({
    ...input,
    interaction,
    architecture: input.textAdventureProduction.architecture,
    systems: input.textAdventureProduction.systems,
    cast: input.textAdventureProduction.cast,
    arcPlan: input.textAdventureProduction.arcPlan,
    endingRoutePlan: input.textAdventureProduction.endingRoutePlan,
    mainQuestPlan: input.textAdventureProduction.mainQuestPlan,
    questScript: input.textAdventureProduction.questScript,
    sideQuests: input.textAdventureProduction.sideQuests,
    ambientEvents: input.textAdventureProduction.ambientEvents,
  })
  return compileAdventureModuleV1(input)
}

function adapter(input: Omit<UpperProductProductionAdapterV1, 'version'>): UpperProductProductionAdapterV1 {
  return { ...input, version: 1 }
}

const ADAPTERS = new Map<ProductionProductKindV1, UpperProductProductionAdapterV1>([
  adapter({
    id: 'storyforge.product.character-interaction.v1', productType: 'character-interaction',
    enabledCapabilities: ['narrative', 'interaction'], commercialReady: true,
    buildModules: input => ({
      adapterId: 'storyforge.product.character-interaction.v1',
      commercialReady: input.brief.qualityProfile === 'commercial-candidate',
      enabledCapabilities: ['narrative', 'interaction'], interaction: interactionModules(input),
    }),
  }),
  adapter({
    id: 'storyforge.product.ai-town.v1', productType: 'ai-town',
    enabledCapabilities: ['narrative', 'interaction', 'town'], commercialReady: true,
    buildModules: input => ({
      adapterId: 'storyforge.product.ai-town.v1',
      commercialReady: input.brief.qualityProfile === 'commercial-candidate',
      enabledCapabilities: ['narrative', 'interaction', 'town'],
      interaction: interactionModules(input),
      town: compileAiTownModuleV1(input),
    }),
  }),
  adapter({
    id: 'storyforge.product.text-adventure.v2', productType: 'text-adventure',
    enabledCapabilities: ['narrative', 'interaction', 'adventure'], commercialReady: true,
    buildModules: input => ({
      adapterId: 'storyforge.product.text-adventure.v2',
      commercialReady: input.brief.qualityProfile === 'commercial-candidate',
      enabledCapabilities: ['narrative', 'interaction', 'adventure'],
      ...(() => {
        const interaction = input.textAdventureProduction
          ? compileTextAdventureInteractionV1({
              brief: input.brief,
              narrative: input.narrative,
              cast: input.textAdventureProduction.cast,
              arcPlan: input.textAdventureProduction.arcPlan,
              endingRoutePlan: input.textAdventureProduction.endingRoutePlan,
            })
          : interactionModules(input)
        return { interaction, adventure: adventureModule(input, interaction) }
      })(),
    }),
  }),
  adapter({
    id: 'storyforge.product.avg.v1', productType: 'avg',
    enabledCapabilities: ['narrative', 'presentation'], commercialReady: true,
    buildModules: input => ({
      adapterId: 'storyforge.product.avg.v1',
      commercialReady: input.brief.qualityProfile === 'commercial-candidate',
      enabledCapabilities: ['narrative', 'presentation'],
    }),
  }),
  adapter({
    id: 'storyforge.product.ttrpg.v1', productType: 'ttrpg',
    // TTRPG remains fail-closed until the product-level Golden A/B/C and
    // non-fixture browser evidence are verified. A commercial-candidate Brief
    // is an author intent, not proof that the adapter is commercially ready.
    enabledCapabilities: ['narrative', 'ttrpg', 'presentation'], commercialReady: false,
    buildModules: input => {
      if (!input.ttrpg) fail(new SfProjectCopyText("/source_74efd93a661f314cec060270",'TTRPG adapter 缺少已验证 RulePack/Campaign compiler 输出'))
      return {
        adapterId: 'storyforge.product.ttrpg.v1',
        commercialReady: false,
        enabledCapabilities: ['narrative', 'ttrpg', 'presentation'], ttrpg: structuredClone(input.ttrpg),
      }
    },
  }),
].map(item => [item.productType, item]))

export function listUpperProductProductionAdaptersV1(): UpperProductProductionAdapterV1[] {
  return [...ADAPTERS.values()].map(item => ({ ...item, enabledCapabilities: [...item.enabledCapabilities] }))
}

export function resolveUpperProductProductionAdapterV1(
  productType: ProductionProductKindV1,
): UpperProductProductionAdapterV1 {
  if (productType === 'text-open-world') {
    fail(new SfProjectCopyText("/source_2de5332ba3346d7d842be446",'文字开放世界已下线通用节点 adapter；必须使用专属 Creator P0-P10 / V1-V3 生产链'))
  }
  const resolved = ADAPTERS.get(productType)
  if (!resolved) fail(((sfDetailP0)=>new SfProjectCopyText("/source_633be37638fb473a8719e0cd",`未知产品:${sfDetailP0}`,{p0:sfDetailP0}))(sfCopyParameter(productType)))
  return resolved
}

export function buildUpperProductModulesV1(input: ProductAdapterBuildInputV1): ProductAdapterBuildResultV1 {
  const resolved = resolveUpperProductProductionAdapterV1(input.brief.intent.productType)
  const result = resolved.buildModules(input)
  if (result.adapterId !== resolved.id
    || result.commercialReady !== (resolved.commercialReady && input.brief.qualityProfile === 'commercial-candidate')
    || result.enabledCapabilities.join(',') !== resolved.enabledCapabilities.join(',')) {
    fail(((sfDetailP02)=>new SfProjectCopyText("/source_447ad91a23802e3e55ad16cd",`产品 adapter 返回合同不一致:${sfDetailP02}`,{p0:sfDetailP02}))(sfCopyParameter(resolved.id)))
  }
  return structuredClone(result)
}
