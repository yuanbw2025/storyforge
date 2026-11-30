import type { ChatMessage } from '../../types'
import type { MapGenConfig, SpatialEntityKind } from '../engine/types'
import { parseAtlasReference, type AtlasKind } from './geometry'
import { parseAtlasScene } from './scene'

/** In this experimental view the model proposes spatial composition. Coordinates
 * remain inferred, including when a feature's name occurs in the source. */
export function atlasDraftPrompt(source: string, target: string): ChatMessage[] {
  return [
    {
      role: 'system',
      content: `你是二维小说世界大地图制图师。只输出 JSON 对象 {"mapName":"目标名称","primaryPlane":"主体空间名","planes":[{"name":"主体空间名","features":[["land","大陆名",0,"120,40 180,60 210,120 150,180 105,100"],["city","城名",0,"152,109"]]}]}。例子只解释格式，名称必须来自资料；mapName 必须逐字等于用户给出的目标名称。不得输出 markdown、注释或其它键。
产品要求是一张可缩放、可拖动的连续世界大地图。每个位面在同一画布中独立切换，每次只显示一张完整地图。禁止四宫格、九宫格、小地图拼版、章节插图或画布分框。不要把地区、大陆、国家当作独立位面；同一物理世界的所有大陆、海洋和地区必须共同布局在同一个 features 数组里，形成完整的统一地理画面。不能把诸天假画成同一海洋里的岛屿。
先判断空间结构：资料没有独立位面时，planes 只放一个主体空间；资料确有独立位面、诸天或秘境时，用不同 planes 保存各自完整地理，不把它们画成并排矩形。primaryPlane 选择作品主要活动的主体世界，打开地图先完整显示它；目标名称已指向某个位面或地区时，只生成那个目标。合并同一空间的别名、尊称和简称，不因名称不同重复创建位面。只有确为独立空间的名称才可用作 plane.name。planes 最多16项，全部图层合计最多300个要素；优先保证主体地图的地形和地点覆盖。
每个 plane 有独立的1200×700完整画布，左上0,0，右下1200,700，内部北向上。所有要素必须在该画布内。主地图要充分使用整幅画布，不为其它位面预留分格或空白。主体大陆至少30个轮廓折点，包含自然的海湾、半岛、岛屿与海峡；海岸不要画成几何圆饼。大洲和每座海岛用 land 闭环，允许大陆沿画布边缘延伸。湖泊、内海和海峡用 water 多边形表现真实水面。资料中重要的山脉、森林、沼泽和荒漠必须用地形要素绘制，不只是写地名。每个图层至少有一个 land；没有可确认陆地轮廓的幽冥或特殊空间可用一个覆盖完整画布的 realm 示意面，禁止一个图层出现多个 realm 分区框。
所有坐标都是交给作者确认的推测布局。尊重资料中的沿岸、岛屿、河口、山口、道路和疆域关系；不得编造地名、聚落、道路或原文未支持的空间联系。未命名的自然地形用空名称。只有原文给出某处空间入口时，才在对应地点用 landmark 标出通往其它位面的入口；没有入口坐标依据时不要随意造传送点。城镇、山门、国家和岛屿不要混为同一种要素。已知地名在各自图层只出现一次。
features 每行固定四项：类型、中文地名、标注级别0/1/2（0最重要）、坐标字符串。每个点为 x,y，点之间用空格。city=城镇点；fortress=关隘或要塞点；landmark=山门寺院遗迹等地标点；sea=水域文字点。这四类必须且只能有一个坐标。region=地区文字锚点或至少三点的范围面，范围只定位文字，不生成陆地或国界，不能用两点折线。land、realm、water 是至少三点的面，不接受两个对角点简写矩形。ridge=山脊线；river=从源到口的河流线；road=道路；seaRoute=海上航线；wall=人工城墙；border=国界；province=省界；passage=空间通路；rift=天然天壑。线至少两点。wood=林带；marsh=湿地；desert=荒漠，优先至少五点面，狭窄带可用两点线。只有资料明确政治疆界时才画 border/province。
海港须紧贴通海水面，河港与河道共用位置，山口沿山链的缺口，陆地上的聚落和地标不能落在海中。道路仅在资料支持的地点间绘制。资料没有确定的轮廓或相对坐标时，可以推测合理地形形状，但全部保留为候选，不能冒充官方地图或测绘。`,
    },
    {
      role: 'user',
      content: '目标名称：' + target + '\n已登记的作品资料：\n' + source,
    },
  ]
}
const semanticKind: Partial<Record<AtlasKind, SpatialEntityKind>> = {
  land: 'region',
  realm: 'region',
  water: 'region',
  sea: 'region',
  region: 'region',
  city: 'settlement',
  fortress: 'fortress',
  ridge: 'mountain',
  river: 'river',
  wall: 'landmark',
  landmark: 'landmark',
  rift: 'landmark',
}
export function parseAtlasDraft(raw: string, source: string, options: { existingNamesOnly?: boolean } = {}): MapGenConfig {
  const doc = JSON.parse(raw)
  if (doc && Object.keys(doc).sort().join(',') === 'mapName,planes,primaryPlane') {
    if (typeof doc.mapName !== 'string' || !doc.mapName.trim() || doc.mapName.length > 120
      || !Array.isArray(doc.planes) || !doc.planes.length || doc.planes.length > 16
      || typeof doc.primaryPlane !== 'string') throw Error('世界地图图层协议无效。')
    let count = 0
    const configs: Array<{ name: string; config: MapGenConfig }> = doc.planes.map((plane: { name: string; features: unknown[] }) => {
      if (!plane || Object.keys(plane).sort().join(',') !== 'features,name' || typeof plane.name !== 'string'
        || !Array.isArray(plane.features) || (count += plane.features.length) > 300) throw Error('世界地图图层要素无效或超出300项预算。')
      if (options.existingNamesOnly && plane.name !== doc.mapName && !source.includes(plane.name)) throw Error('位面名称未在登记资料中出现。')
      return { name: plane.name, config: parseAtlasDraft(JSON.stringify({ mapName: plane.name, features: plane.features }), source, options) }
    })
    const scene = parseAtlasScene({ version: 1, primaryPlane: doc.primaryPlane,
      planes: configs.map(({ name, config }: { name: string; config: MapGenConfig }) => ({ name, geometry: config.atlasDraft })),
    })
    const entities = new Map<string, NonNullable<MapGenConfig['spatialEntities']>[number]>()
    for (const { config } of configs) for (const entity of config.spatialEntities ?? []) entities.set(entity.name, entity)
    return { mapName: doc.mapName, seed: 'atlas-' + doc.mapName, width: 1200, height: 700, atlasScene: scene,
      burgNames: [...new Set(configs.flatMap(({ config }: { config: MapGenConfig }) => config.burgNames ?? []))],
      riverNames: [...new Set(configs.flatMap(({ config }: { config: MapGenConfig }) => config.riverNames ?? []))],
      spatialEntities: [...entities.values()], spatialRelations: [],
    }
  }
  if (
    !doc ||
    Object.keys(doc).sort().join(',') !== 'features,mapName' ||
    typeof doc.mapName !== 'string' ||
    doc.mapName.length > 120 ||
    !Array.isArray(doc.features) ||
    doc.features.length > 300
  )
    throw Error('地图草图只接受名称和至多 300 个地理要素。')
  const features = doc.features.map((row: unknown) => {
    if (
      !Array.isArray(row) ||
      row.length !== 4 ||
      typeof row[3] !== 'string' ||
      row[3].length > 4000
    )
      throw Error('地图草图中的地理要素格式无效。')
    const points = row[3]
      .trim()
      .split(/\s+/)
      .map((p: string) => {
        if (!/^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/.test(p)) throw Error('地图坐标必须为 x,y。')
        const [x, y] = p.split(',').map(Number)
        if (x < 0 || x > 1200 || y < 0 || y > 700) throw Error('地图坐标超出 1200×700 图幅，未裁切或移动模型要素。')
        return [x, y]
      })
    return { kind: row[0], name: row[1], rank: row[2], points }
  })
  const validated = parseAtlasReference({ version: 1, width: 1200, height: 700, features })
  if (validated.features.filter(f => f.kind === 'realm').length > 1) throw Error('世界大地图不能生成多宫格位面拼版，请使用独立位面图层。')
  const admittedFeatures = options.existingNamesOnly ? validated.features.flatMap(feature => {
    if (!feature.name || source.includes(feature.name)) return [feature]
    if (feature.kind === 'city' || feature.kind === 'fortress') return []
    if (feature.kind === 'ridge' || feature.kind === 'river') return [{ ...feature, name: '' }]
    return [feature]
  }) : validated.features
  const atlasDraft = parseAtlasReference({
    version: 1,
    width: 1200,
    height: 700,
    features: admittedFeatures,
  })
  const entities = new Map<string, SpatialEntityKind>()
  for (const f of atlasDraft.features) {
    const kind = semanticKind[f.kind]
    if (kind && f.name) entities.set(f.name, kind)
  }
  const names = (kind: AtlasKind) => [
    ...new Set(
      atlasDraft.features
        .filter((f) => f.kind === kind)
        .map((f) => f.name)
        .filter(Boolean),
    ),
  ]
  return {
    mapName: doc.mapName,
    seed: 'atlas-' + doc.mapName,
    width: 1200,
    height: 700,
    atlasDraft,
    burgNames: [...names('city'), ...names('fortress')],
    riverNames: names('river'),
    spatialEntities: Array.from(entities, ([name, kind]) => ({
      name,
      kind,
      source: source.includes(name) && name.length > 1 ? 'explicit' : 'inferred',
      ...(source.includes(name) && name.length > 1 ? { evidenceQuote: name } : {}),
    })),
    spatialRelations: [],
  }
}
