import { verifyProductBuildPreviewManifestV1 } from '../product-production/preview-manifest'
import { readProductProductionDetailsV1 } from '../product-production/read-details'
import type { AiTownRuntimeContentV1, ProductEvolutionAffectedLaneV1, WorkspaceScope } from '../types'

export async function readAiTownAuthorBuildV1(scope: WorkspaceScope, productionId: number) {
  const details = await readProductProductionDetailsV1(scope, productionId, ['ai-town'])
  const build = details.build
  if (!build?.previewManifestJson) return { details, preview: null }
  const preview = await verifyProductBuildPreviewManifestV1(build.previewManifestJson)
  if (preview.previewHash !== build.previewHash || preview.buildManifestHash !== build.manifestHash ||
    preview.buildNumber !== build.buildNumber || preview.productionKey !== details.production.productionKey ||
    preview.runtimePackage.productType !== 'ai-town' || !preview.runtimePackage.town) {
    throw Error('该制作版本没有可验证的小镇内容')
  }
  return { details, preview }
}

export function aiTownAuthorBuildCollectionsV1(town: AiTownRuntimeContentV1, page: string): Array<[string, unknown[]]> {
  if (page === 'characters') {
    const residentName = (key: string) => town.residents.find(resident => resident.residentKey === key)?.name ?? key
    return [['居民', town.residents], ['初始关系', town.relationships.map(edge => ({
      ...edge, title: `${residentName(edge.fromResidentKey)} → ${edge.toResidentKey === 'player' ? '玩家' : residentName(edge.toResidentKey)}`,
    }))]]
  }
  if (page === 'schedule') return [['居民日程', town.residents.map(resident => ({ name: resident.name, schedule: resident.schedule }))],
    ['生活事件', town.eventSeeds], ['生活线', town.lifeThreads]]
  if (page === 'media') return [['地点', town.map.locations], ['道路', town.map.routes], ['共同项目', [town.economy.sharedProject]]]
  return []
}

export function aiTownAuthorBuildShowsMediaV1(page: string) {
  return page === 'media' || page === 'media-all'
}

export function aiTownAuthorEvolutionLanesV1(page: string): ProductEvolutionAffectedLaneV1[] {
  return page === 'media-all' ? ['visual', 'audio'] : ['content', 'product', 'visual']
}
