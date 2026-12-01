import type { ChatMessage } from '../../types'
import { wholeJSONContainerTextV1 } from '../../ai/whole-json-container'
import { ATLAS_PLACE_KINDS, atlasSourceAnchors, parseAtlasSourcePlan } from './source-plan'

export interface AtlasPlanV1 {
  mapName: string
  primaryPlane: string
  planeNames: string[]
  sourcePlan: unknown
}

function registeredText(source: string): string {
  return atlasSourceAnchors(source).map(anchor => anchor.id + ' ' + anchor.quote).join('\n')
}

/** Separate evidence extraction from geometry so neither response has to repeat
 * the other. The geometry stage cannot change the admitted source proposal. */
export function atlasSourcePlanPromptV1(source: string, target: string): ChatMessage[] {
  return [{ role: 'system', content: `你负责从小说登记资料中整理二维世界地图的地理依据。这一步不绘图、不输出坐标。仅返回紧凑 JSON，固定四个顶层字段：
{"mapName":"目标名称","primaryPlane":"主位面","planeNames":["主位面"],"sourcePlan":{"places":[],"relations":[],"landscapes":[],"aliases":[]}}。
mapName 必须逐字等于目标名称。位面名使用资料原名；没有明确独立空间时只用一个主体空间。国家、联盟、地区、大陆与海域不是独立位面。同一物理世界的所有地区必须使用同一个位面名；独立空间、诸天、秘境才另列。primaryPlane 选作品主要活动的主体世界。planeNames 至多16个，不因别名重复创建空间。
资料每段有 @g编号。所有依据只填写一个确实存在的编号，如 "@g12"；不得抄写、拼接、改写引文或编造编号。
places 每行恰好五项：[位面名,地点原名,类型,上级地点原名或空串,@g编号]。类型只能是 ${ATLAS_PLACE_KINDS.filter(kind => kind !== 'realm').join('/')}。例如 ["人界","越国","country","天南","@g12"]；第一项绝不能填 @g编号。编号所指原文必须含地点原名与填写的上级名称；没有共同依据就将上级留空。国家、联盟、州郡用 country/region，城镇用 city，宗门山门用 landmark，海岛用 island。每个上级也需登记，或就是位面名。每个地点每个位面只出现一次，重要地点、山林、湖海与城池不能遗漏。最多400项。
relations 每行恰好五项：[位面名,主体地点,north/south/east/west/within/coastal/mobile,对象地点或空串,@g编号]。两端必须在 places 中（位面名也可作对象）；mobile 的对象可空。原文需明确支持关系，不因同段共现就推断归属。特别注意“甲南面到达乙”意味着乙在甲南方。否定、待核对、不能确定的方位不填。最多400项。
landscapes 每行恰好五项：[位面名,所属地点,wood/ridge/marsh/desert,sparse/mixed/dense,@g编号]。依据段落必须包含所属地点，并明确描述该种地貌，用于程序补充无名地形；不把草原自动说成沙漠。最多120项。
aliases 每行恰好三项：[规范名,别名,@g编号]。仅在同段明确说明二者指同一对象时填写；不要合并不同地点，最多100项。
不输出 features、轮廓、说明文字或其他字段。不得新增设定或借熟悉的原著常识补充登记资料没有的地名。` },
  { role: 'user', content: `目标名称：${target}\n已登记的完整作品资料：\n${registeredText(source)}` }]
}

export function parseAtlasPlanV1(raw: string, source: string, target: string): AtlasPlanV1 {
  const doc = JSON.parse(wholeJSONContainerTextV1(raw, '地图地理资料'))
  if (!doc || Object.keys(doc).sort().join(',') !== 'mapName,planeNames,primaryPlane,sourcePlan'
    || doc.mapName !== target || !Array.isArray(doc.planeNames) || !doc.planeNames.length || doc.planeNames.length > 16
    || doc.planeNames.some((name: unknown) => typeof name !== 'string' || !name.trim() || name.length > 120
      || name !== target && !source.includes(name))
    || new Set(doc.planeNames).size !== doc.planeNames.length || !doc.planeNames.includes(doc.primaryPlane)) {
    throw Error('地图地理资料的目标名称或空间划分无效，未进入绘制阶段。')
  }
  parseAtlasSourcePlan(doc.sourcePlan, source, doc.planeNames, { changes: [], issues: [] })
  return { mapName: doc.mapName, primaryPlane: doc.primaryPlane, planeNames: [...doc.planeNames], sourcePlan: structuredClone(doc.sourcePlan) }
}

export function atlasGeometryPromptV1(source: string, target: string, plan: string): ChatMessage[] {
  return [{ role: 'system', content: `你是二维小说世界地图制图师。地理依据已由前一步整理并通过程序核对；现在只绘制几何布局，不重写 sourcePlan。只输出紧凑 JSON：
顶层结构为 {mapName,primaryPlane,planes:[{name,features:[]}]}；下面只说明要素行格式，不给可照抄的大陆轮廓。例如 ["city","地点原名",0,"200,200"]。
顶层只允许 mapName、primaryPlane、planes 三个字段。mapName 和 primaryPlane 必须与地理计划完全相同；每个 planeNames 恰好对应一个 planes 条目，不增加或遗漏位面。每个位面是独立1200×700完整画布，北向上，坐标0≤x≤1200、0≤y≤700。每次显示一个完整世界，不做四宫格、分框或并排小图。不同大陆、国家、联盟在所属位面的同一连续画面布局。
features 是数组，每行恰好四项：[类型,地名或空串,标注级别0/1/2,坐标字符串]；不能写成以类型为键的对象。点写 x,y，多点用空格隔开，不能漏逗号。全部位面合计至多300个要素。
land=大陆或海岛闭环；water=湖泊水面，均至少三点。大范围大陆至少32个真正改变轮廓的折点，不能沿四条直边插点凑数；海湾、半岛、岬角与海峡自然连续。不同大陆与大片海域要从一开始就在海陆构图中分开，海洋不能是从整块大陆中央挖去的矩形孔洞。已登记的每座海岛必须有真正岛面，岛上城池须落在该岛内。未知的大区域轮廓可以推测，无名的承载陆地名称留空，不凭空编造大陆名。
region=国家、州郡、联盟或地区，使用至少三点的范围面（或一个文字锚点），仅用于分配标注与地理范围，不当作陆地，不代表官方疆界。重要地区需有可读范围，让其下属地点落在其中。
city/fortress/landmark/sea 只接受一个坐标，分别代表城镇、关隘要塞、宗门遗迹等地标和海域文字。宗门不是城池，海域不是湖泊，不把国家名称画成城市。河港应贴合河流，海港应贴合可通海的水面，陆上地点不能落水。
ridge=至少三点的开放山脊线，不是矩形山地范围或封闭周长；river=至少两点的河流；wood/marsh/desert=森林/湿地/沙漠，至少三点的连片范围，狭长带可用两点。要表现山系走向、丘陵、森林、雪地、湿地、荒漠及居民分布，不能只铺平地和地名。参考 landscapes 填充无名地形并留出平原与谷地。不要给草原填沙漠。
road/seaRoute/wall/border/province/passage/rift 均为至少两点折线；只有资料明确支持时才绘制命名河流、道路、疆界、人工墙和通路，不能用虚构道路增加复杂度。没有命名水系时不新增河名。
严格保持计划的地理归属与有据方位，先布置大陆和区域，再布置山林湖海和城镇。每个有据重要地点必须有对应要素，同一地点在所属位面只标一次；匿名地形名称用空串。地理关系不明时承认布局是待作者确认的制图推测，不新增世界事实。特殊空间没有地表资料时，可用一个覆盖画布的 realm 示意面，绝不能把不同位面塞进同一海洋。
不要输出 sourcePlan、文字解释、Markdown 或其他字段。` },
  { role: 'user', content: `目标名称：${target}\n已核对的地理计划（保留其中的空间和地点身份）：\n${plan}\n登记资料（编号对应原文）：\n${registeredText(source)}` }]
}

export function composeAtlasDraftV1(plan: AtlasPlanV1, geometryRaw: string): string {
  const doc = JSON.parse(wholeJSONContainerTextV1(geometryRaw, '地图绘制结果'))
  if (!doc || Object.keys(doc).sort().join(',') !== 'mapName,planes,primaryPlane'
    || doc.mapName !== plan.mapName || doc.primaryPlane !== plan.primaryPlane
    || !Array.isArray(doc.planes) || doc.planes.length !== plan.planeNames.length
    || new Set(doc.planes.map((plane: { name?: unknown } | null) => plane?.name)).size !== plan.planeNames.length
    || doc.planes.some((plane: { name?: unknown } | null) => !plan.planeNames.includes(plane?.name as string))) {
    throw Error('地图绘制结果改变或遗漏了已核对的空间，未保存地图。')
  }
  return JSON.stringify({ ...doc, sourcePlan: plan.sourcePlan })
}
