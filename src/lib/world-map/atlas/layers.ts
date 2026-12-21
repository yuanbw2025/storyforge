import { ProjectCopyText } from '../../../i18n/project-copy-value'
import type { LayerVisibility } from '../engine/types'

export interface AtlasLayers extends Required<LayerVisibility> {
  mountains: boolean
  forests: boolean
  fortresses: boolean
  walls: boolean
  passages: boolean
  rifts: boolean
  waterBodies: boolean
}

export const DEFAULT_ATLAS_LAYERS: AtlasLayers = {
  terrain: true,
  coastlines: true,
  rivers: true,
  roads: true,
  borders: true,
  provinces: false,
  stateLabels: true,
  burgIcons: true,
  burgLabels: true,
  scaleBar: true,
  vignette: false,
  mountains: true,
  forests: true,
  fortresses: true,
  walls: true,
  passages: true,
  rifts: true,
  waterBodies: true,
}

export const ATLAS_LAYER_COPY: Record<keyof AtlasLayers, ProjectCopyText> = {
  terrain: new ProjectCopyText('/source_385f69336f1d3365bc0c0a27', '地形底色'),
  coastlines: new ProjectCopyText('/source_037369f94b5643be466b8d3a', '海岸线'),
  mountains: new ProjectCopyText('/source_d19bb456981e03722f5c7c23', '山脉'),
  forests: new ProjectCopyText('/source_ebeb69e5919758d02205f8eb', '森林'),
  rivers: new ProjectCopyText('/source_e28da30a4b861361688fae9c', '河流'),
  roads: new ProjectCopyText('/source_a44c7ba211320a43e426a379', '道路'),
  borders: new ProjectCopyText('/source_0ed7a68bdf78f3137ebbb840', '国界'),
  provinces: new ProjectCopyText('/source_d3f458378bfae5dae87e0fb1', '省界'),
  burgIcons: new ProjectCopyText('/source_edb43ddca9ff3decf4454d81', '城镇图标'),
  fortresses: new ProjectCopyText('/source_ba990a798fb5d514ea9df742', '关隘与要塞'),
  walls: new ProjectCopyText('/source_4f925571c92e5595a587fa3d', '城墙与屏障'),
  passages: new ProjectCopyText('/source_1f6bfe122f421cc192b291c8', '跨空间通路'),
  rifts: new ProjectCopyText('/source_5866a31c54ff2d803ad6ef4c', '天壑与空间屏障'),
  waterBodies: new ProjectCopyText('/source_c2603db9ad14d0463d2956d2', '湖泊与水域'),
  stateLabels: new ProjectCopyText('/source_559301786f083a15a59a67ad', '区域名称'),
  burgLabels: new ProjectCopyText('/source_c06084f228f8d86eebfb5f04', '地点与地貌名称'),
  scaleBar: new ProjectCopyText('/source_3b308313144c1bbaf261e2ff', '比例尺'),
  vignette: new ProjectCopyText('/source_da89443e202bc4778ed34de4', '暗角'),
}

// The renderer and public engine export retain the original labels.
export const ATLAS_LAYER_LABELS = Object.fromEntries(
  Object.entries(ATLAS_LAYER_COPY).map(([id, label]) => [id, String(label)]),
) as Record<keyof AtlasLayers, string>
