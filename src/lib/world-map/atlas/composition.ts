import type { AtlasScene } from './scene'
import type { AtlasQuality, AtlasSourcePlan } from './source-plan'

/** A syntactically valid layout can still be an unusable block diagram. These
 * checks apply to new inferred layouts with substantial source material only,
 * never to a saved/author reference or an explicitly schematic realm. */
export function atlasCompositionIssues(scene: AtlasScene, plan: AtlasSourcePlan): AtlasQuality['issues'] {
  const issues: AtlasQuality['issues'] = []
  for (const plane of scene.planes) {
    if (plan.places.filter(p => p.plane === plane.name).length < 6) continue
    const g = plane.geometry
    for (const feature of g.features) {
      if (!['land','water'].includes(feature.kind) || feature.points.length < 3) continue
      const points = feature.points
      const width = Math.max(...points.map(p=>p[0]))-Math.min(...points.map(p=>p[0]))
      const height = Math.max(...points.map(p=>p[1]))-Math.min(...points.map(p=>p[1]))
      const area = Math.abs(points.reduce((sum,[x,y],i)=>{
        const [u,v]=points[(i+1)%points.length];return sum+x*v-u*y
      },0))/2
      const tooCoarse = feature.kind === 'land' && area > g.width*g.height*0.05
        && (points.length < 16 || area/(width*height) > 0.94)
      const rectangularWater = feature.kind === 'water' && area > g.width*g.height*0.01
        && area/(width*height) > 0.94 && points.length < 10
      if (tooCoarse || rectangularWater) issues.push({ plane: plane.name, name: feature.name || (feature.kind === 'land' ? '大陆轮廓' : '水域'),
        severity: 'error', message: tooCoarse ? '大范围陆地只有少量几何折点，尚未形成可用的海岸、海湾和半岛。'
          : '大水域退化为矩形孔洞，需重画水陆边界，不能用方框代替海域。' })
    }
  }
  return issues
}

export const ATLAS_COMPOSITION_REPAIR_V1 = `这是本次唯一一次定向制图修正。程序已指出初稿中的退化形状；保留地理计划中的原名、空间、归属与有据方位，重画不合格轮廓与相关地点落点。不能删地点或改地理计划来消除错误。
大范围大陆至少32个有构图意义的折点，不能在四条直边上插值凑数；要有尺度不同的海湾、半岛、岬角与近海岛屿。海洋是大陆之间的连续水面，不用一个 water 矩形在大陆中央挖孔；water 仅表示有据的湖泊或内海，轮廓也必须自然。未确定的大陆与海面形状均为制图推测。
山脉画成连续有方向的开放山脊折线，不画矩形、多边形周长或单个粗圆点。山岭与平原、丘陵、林地相互衔接；国家与城镇沿合理地形展开，避免所有地名集中在同一小角落。保持重要地区相互可区分，岛上地点须在岛面内。
仅返回与前一绘制阶段完全相同的 mapName、primaryPlane、planes 三字段 JSON。不得输出 sourcePlan、说明或 Markdown。`
