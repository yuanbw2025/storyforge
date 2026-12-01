import { describe, expect, it } from 'vitest'
import { buildProceduralAtlas } from '../../src/lib/world-map/atlas/procedural'
import { atlasRingContains } from '../../src/lib/world-map/atlas/inspect'

const source='云洲有北国，北国有灯城、松林和高山。\n海域中有青屿，青屿上有岛城。\n灵界有第二大陆。'
const plan={mapName:'双界',primaryPlane:'主界',planeNames:['主界','灵界'],sourcePlan:{
  places:[['主界','云洲','continent','','@g1'],['主界','北国','country','云洲','@g1'],
    ['主界','灯城','city','北国','@g1'],['主界','松林','forest','北国','@g1'],['主界','高山','mountain','北国','@g1'],
    ['主界','海域','sea','','@g2'],['主界','青屿','island','海域','@g2'],['主界','岛城','city','青屿','@g2'],
    ['灵界','第二大陆','continent','','@g3']],relations:[],landscapes:[],aliases:[],
}}
describe('有据地理计划交给既有程序引擎布局',()=>{
  it('自然海岸、地形与命名地点属于同一可修改地图，岛上归属可核对且固定种子可复现',()=>{
    const before=structuredClone(plan),map=buildProceduralAtlas(plan,source)
    const g=map.atlasScene!.planes[0].geometry,features=g.features
    expect(map.atlasLayout).toBe('procedural-v1')
    expect(map.atlasScene!.planes.map(p=>p.name)).toEqual(['主界','灵界'])
    expect(features.some(f=>f.kind==='land'&&f.points.length>=32)).toBe(true)
    expect(features.some(f=>f.kind==='ridge'&&f.points.length>=3)).toBe(true)
    expect(features.some(f=>f.kind==='wood')).toBe(true)
    const island=features.find(f=>f.kind==='land'&&f.name==='青屿')!,city=features.find(f=>f.name==='岛城')!
    expect(atlasRingContains(city.points[0],island.points)).toBe(true)
    expect(map.atlasQuality!.issues.filter(i=>i.severity==='error')).toEqual([])
    expect(features.filter(f=>f.name).every(f=>source.includes(f.name))).toBe(true)
    expect(buildProceduralAtlas(plan,source)).toEqual(map)
    expect(plan).toEqual(before)
  },20000)
})
