import type { LangCode } from '../../i18n/catalog'
import { formatProjectCopyText } from '../../i18n/project-copy-value'
import { ProjectCopyError as SfProjectCopyError } from '../../i18n/project-copy-value'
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
    throw new SfProjectCopyError('/source_d607d0c84ed1c5c073f9fd8c', '该制作版本没有可验证的小镇内容')
  }
  return { details, preview }
}

export function aiTownAuthorBuildCollectionsV1(town: AiTownRuntimeContentV1, page: string, locale?: LangCode): Array<[string, unknown[]]> {
  if (page === 'characters') {
    const residentName = (key: string) => town.residents.find(resident => resident.residentKey === key)?.name ?? key
    return [[formatProjectCopyText(locale, '/source_22aed2fc142d29f07ccc9bf4', '居民'), town.residents], [formatProjectCopyText(locale, '/source_d2633435f1d72d3fb3975724', '初始关系'), town.relationships.map(edge => ({
      ...edge, title: `${residentName(edge.fromResidentKey)} → ${edge.toResidentKey === 'player' ? formatProjectCopyText(locale, '/source_991e63fe292063b64ae00e6a', '玩家') : residentName(edge.toResidentKey)}`,
    }))]]
  }
  if (page === 'schedule') return [[formatProjectCopyText(locale, '/source_b165461dc293f478f56529e9', '居民日程'), town.residents.map(resident => ({ name: resident.name, schedule: resident.schedule }))],
    [formatProjectCopyText(locale, '/source_161b6b665def0efaf4cd21ad', '生活事件'), town.eventSeeds], [formatProjectCopyText(locale, '/source_37d6147c13bd28619eddeace', '生活线'), town.lifeThreads]]
  if (page === 'media') return [[formatProjectCopyText(locale, '/source_55b8aaed71d132f626a13a11', '地点'), town.map.locations], [formatProjectCopyText(locale, '/source_a44c7ba211320a43e426a379', '道路'), town.map.routes], [formatProjectCopyText(locale, '/source_401b2c6e82811a11363fdeaf', '共同项目'), [town.economy.sharedProject]]]
  return []
}

export function aiTownAuthorBuildShowsMediaV1(page: string) {
  return page === 'media' || page === 'media-all'
}

export function aiTownAuthorEvolutionLanesV1(page: string): ProductEvolutionAffectedLaneV1[] {
  return page === 'media-all' ? ['visual', 'audio'] : ['content', 'product', 'visual']
}
