import { generateMap } from '../engine/generate'
import type { MapGenConfig, MapSpatialEntity } from '../engine/types'
import { seedRandom } from '../engine/random'
import { geometryFromMap, type AtlasFeature, type AtlasGeometry, type Point } from './geometry'
import { atlasRegionLabelPoint, atlasRingContains } from './inspect'
import { parseAtlasScene } from './scene'
import { parseAtlasSourcePlan, type AtlasPlace, type AtlasQuality } from './source-plan'
import { refineAtlasScene } from './refine'
import type { AtlasPlanV1 } from './planning'

export const ATLAS_PROCEDURAL_REVISION = 'terrain-layout-v2'
const area = (points: Point[]) => Math.abs(points.reduce((sum,[x,y],i)=>{
  const [u,v]=points[(i+1)%points.length];return sum+x*v-u*y
},0))/2
const distance = (a: Point,b: Point) => (a[0]-b[0])**2+(a[1]-b[1])**2

/** Reuse the native physical terrain engine. A model supplies admitted names and
 * relations, never thousands of fragile coordinates. All coordinates remain an
 * author-confirmed cartographic inference; no invented named facts are added. */
export function buildProceduralAtlas(plan: AtlasPlanV1, source: string): MapGenConfig {
  const evidence: Pick<AtlasQuality,'changes'|'issues'>={changes:[],issues:[]}
  const sources=parseAtlasSourcePlan(plan.sourcePlan,source,plan.planeNames,evidence)
  const seed='atlas-'+ATLAS_PROCEDURAL_REVISION+'-'+plan.mapName
  const planes=plan.planeNames.map(name=>{
    const local=sources.places.filter(p=>p.plane===name)
    if(!local.some(p=>p.kind!=='realm'))return {name,geometry:{version:1 as const,width:1200,height:700,
      features:[{kind:'realm' as const,name,rank:0,points:[[20,20],[1180,20],[1180,680],[20,680]] as Point[]}]}}
    const continents=local.filter(p=>p.kind==='continent'||p.kind==='land')
    const physical=generateMap({width:1200,height:700,seed:seed+name,pointCount:2400,
      landRatio:0.54,continentCount:Math.max(1,Math.min(6,continents.length||2)),
      heightmapTemplate:continents.length>2?'archipelago':'continents',stateCount:0,burgDensity:0,
      generateRoads:false,generateProvinces:false})
    const g=geometryFromMap(physical)
    // Generated names/population/roads are not world facts. Retain only unnamed
    // physical materials and watercourses from the existing engine.
    g.features=g.features.filter(f=>['land','river'].includes(f.kind)).map(f=>({...f,name:'',rank:2}))
    const {cells}=physical
    for(const kind of ['wood','desert'] as const){
      const selected=Uint8Array.from(cells.h,(h,i)=>h>=20&&(kind==='wood'?cells.biome[i]>=5&&cells.biome[i]<=9:cells.biome[i]===1)?20:0)
      const patches=geometryFromMap({...physical,cells:{...cells,h:selected}}).features.filter(f=>f.kind==='land'&&area(f.points)>160)
        .sort((a,b)=>area(b.points)-area(a.points)).slice(0,24)
      g.features.push(...patches.map(f=>({...f,kind,name:'',rank:2})))
    }
    const point=(i:number):Point=>[cells.p[i*2],cells.p[i*2+1]]
    const landCells=Array.from({length:cells.length},(_,i)=>i).filter(i=>cells.h[i]>=20 && cells.b[i]===0)
    const waterCells=Array.from({length:cells.length},(_,i)=>i).filter(i=>cells.h[i]<20 && cells.b[i]===0)
    if(!landCells.length||!waterCells.length)throw Error('程序地形未形成可用的海陆分布，未保存地图。')
    const visited=new Set<number>()
    let ranges=0
    for(const start of landCells.filter(i=>cells.h[i]>70).sort((a,b)=>cells.h[b]-cells.h[a])) {
      if(visited.has(start))continue
      const chain:Point[]=[];let current=start
      for(let n=0;n<20;n++){
        if(visited.has(current))break
        visited.add(current);chain.push(point(current))
        const next=cells.c[current].filter(i=>!visited.has(i)&&cells.h[i]>60).sort((a,b)=>cells.h[b]-cells.h[a])[0]
        if(next===undefined)break
        current=next
      }
      if(chain.length>=3){g.features.push({kind:'ridge',name:'',rank:2,points:chain});if(++ranges>=12)break}
    }
    const features=g.features, used:Point[]=[]
    const rings=features.filter(f=>f.kind==='land').sort((a,b)=>area(b.points)-area(a.points))
    continents.forEach((place,i)=>{
      const ring=rings[i]
      if(ring){ring.name=place.name;ring.rank=0}
    })
    const find=(name:string)=>features.find(f=>f.name===name)
    const descendantCounts=new Map<string,number>()
    const descendants=(name:string)=>{
      const cached=descendantCounts.get(name);if(cached!==undefined)return cached
      const count=local.filter(place=>{
      let p=place
      for(let n=0;n<local.length&&p.parent;n++){if(p.parent===name)return true;const next=local.find(l=>l.name===p.parent);if(!next)break;p=next}
      return false
      }).length
      descendantCounts.set(name,count);return count
    }
    const onLand=(p:Point)=>{
      const nearest=landCells.reduce((a,b)=>distance(point(b),p)<distance(point(a),p)?b:a,landCells[0])
      if(distance(point(nearest),p)>28**2)return false
      return !features.some(f=>f.kind==='water'&&atlasRingContains(p,f.points))
    }
    const pick=(place:AtlasPlace, water=false):Point=>{
      const parent=find(place.parent), rng=seedRandom(seed+name+place.name)
      const target:Point=parent?atlasRegionLabelPoint(parent.points):[100+rng()*1000,70+rng()*560]
      const coastal=sources.relations.some(r=>r.plane===name&&r.subject===place.name&&r.predicate==='coastal')
      let pool=(water?waterCells:landCells).filter(i=>{
        const p=point(i)
        return (water||!features.some(f=>f.kind==='water'&&atlasRingContains(p,f.points)))&&(!coastal||cells.t[i]<=2)
          &&(!parent||parent.kind==='sea'||parent.kind==='water'||parent.points.length<3||atlasRingContains(p,parent.points))
      })
      if(!pool.length)pool=water?waterCells:landCells
      let best=pool[0],cost=Infinity
      for(const i of pool){
        const p=point(i), separation=used.length?Math.min(...used.map(q=>distance(p,q))):1e6
        const relief=water?0:place.kind==='mountain'?(100-cells.h[i])*20:Math.max(0,cells.h[i]-55)*60
        const capacity=descendants(place.name)>4?Math.max(0,8-cells.t[i])*800:0
        const score=distance(p,target)*(parent?1:0.1)+100000000/(separation+40)+relief+capacity
        if(score<cost){cost=score;best=i}
      }
      const chosen=point(best);used.push(chosen);return chosen
    }
    const depth=(place:AtlasPlace)=>{let d=0,p=place;while(p.parent&&d<local.length){const next=local.find(l=>l.name===p.parent);if(!next)break;p=next;d++}return d}
    for(const place of [...local].sort((a,b)=>depth(a)-depth(b))) {
      if(find(place.name)||place.kind==='realm')continue
      const water=place.kind==='sea'||place.kind==='island', p=pick(place,water)
      const rng=seedRandom(seed+name+place.name+':shape')
      let kind:AtlasFeature['kind']='region',points:Point[]=[p],rank=1
      if(place.kind==='island'||place.kind==='lake') {
        kind=place.kind==='island'?'land':'water'
        const radius=place.kind==='island'?10:18
        points=Array.from({length:20},(_,i)=>{const t=i*Math.PI/10,r=radius*(0.8+rng()*0.3);return[p[0]+Math.cos(t)*r,p[1]+Math.sin(t)*r*0.7]})
      } else if(place.kind==='sea'){kind='sea';rank=0}
      else if(place.kind==='city')kind='city'
      else if(place.kind==='fortress')kind='fortress'
      else if(place.kind==='landmark')kind='landmark'
      else if(place.kind==='mountain'||place.kind==='river'){
        kind=place.kind==='mountain'?'ridge':'river'
        const parent=find(place.parent), angle=rng()*Math.PI
        for(const radius of [42,28,16,8]){
          const line:Point[]=[-1,0,1].map(t=>[p[0]+Math.cos(angle)*radius*t,p[1]+Math.sin(angle)*radius*t])
          if(line.every(q=>onLand(q)&&(!parent||parent.points.length<3||atlasRingContains(q,parent.points)))){points=line;break}
        }
        if(points.length===1)points=[p,[p[0]+1,p[1]+1]]
      } else if(['forest','desert','marsh'].includes(place.kind)){
        kind=place.kind==='forest'?'wood':place.kind==='desert'?'desert':'marsh'
        for(const radius of [48,30,18,8]){
          const ring:Point[]=Array.from({length:14},(_,i)=>{const t=i*Math.PI/7,r=radius*(0.75+rng()*0.25);return[p[0]+Math.cos(t)*r,p[1]+Math.sin(t)*r*0.7]})
          if(ring.every(onLand)){points=ring;break}
        }
      } else if(place.kind==='country'||place.kind==='region'){
        rank=place.kind==='country'?0:1
        const parent=find(place.parent)
        const capacity=Math.min(310,80+Math.sqrt(descendants(place.name))*45)
        for(const radius of [capacity,capacity*0.75,capacity*0.5,40,20]){
          const ring:Point[]=Array.from({length:16},(_,i)=>{const t=i*Math.PI/8;return[p[0]+Math.cos(t)*radius,p[1]+Math.sin(t)*radius*0.7]})
          if(ring.every(q=>onLand(q)&&(!parent||parent.points.length<3||atlasRingContains(q,parent.points)))){points=ring;break}
        }
      }
      features.push({kind,name:place.name,rank,points})
    }
    return {name,geometry:g as AtlasGeometry}
  })
  const refined=refineAtlasScene(parseAtlasScene({version:1,primaryPlane:plan.primaryPlane,planes}),sources,seed)
  refined.quality.changes.unshift(...evidence.changes,{plane:plan.primaryPlane,name:'程序地理布局',quote:'',
    action:'由项目既有地形引擎生成海岸、水系和山林，再按有据地点、归属与方位细化；无名地形、轮廓和坐标均为程序推测'})
  refined.quality.issues.unshift(...evidence.issues)
  const spatialEntities:MapSpatialEntity[]=sources.places.filter(p=>p.plane===plan.primaryPlane).map(place=>({name:place.name,
    kind:place.kind==='country'?'state':place.kind==='city'?'settlement':place.kind==='fortress'?'fortress':place.kind==='mountain'?'mountain'
      :place.kind==='river'?'river':place.kind==='landmark'?'landmark':'region',
    source:place.quote.includes(place.name)?'explicit':'inferred',...(place.quote.includes(place.name)?{evidenceQuote:place.quote}:{})}))
  return {mapName:plan.mapName,seed,width:1200,height:700,atlasLayout:'procedural-v1',atlasScene:refined.scene,
    atlasSourcePlan:sources,atlasQuality:refined.quality,spatialEntities,spatialRelations:[]}
}
