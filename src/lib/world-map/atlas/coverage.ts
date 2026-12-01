import { ATLAS_PLACE_FEATURE_KIND, type AtlasSourcePlan } from './source-plan'
import type { AtlasScene } from './scene'

/** A name label alone does not fulfil the matching geographic material layer. */
export function atlasMissingMaterials(scene: AtlasScene, plan: AtlasSourcePlan) {
  const mobile = new Set(plan.relations.filter(r=>r.predicate==='mobile').map(r=>r.plane+':'+r.subject))
  return plan.places.flatMap(place=>{
    if (place.kind==='realm' || mobile.has(place.plane+':'+place.name)) return []
    const g=scene.planes.find(p=>p.name===place.plane)?.geometry
    const expected=ATLAS_PLACE_FEATURE_KIND[place.kind]
    const feature=g?.features.find(f=>f.name===place.name && f.kind===expected)
    if(place.name===place.plane && g?.features.some(f=>f.kind==='land'||f.kind==='realm'))return []
    if (!feature || ['wood','marsh','desert'].includes(expected) && feature.points.length === 1) {
      return [{plane:place.plane,name:place.name,kind:place.kind,message:!feature?'设定中的地点尚未形成对应地图要素。':'地貌只有单个标记，尚未形成连片范围或带状表现。'}]
    }
    return []
  })
}
