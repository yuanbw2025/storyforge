import { describe, expect, it } from 'vitest'
import { atlasCompositionIssues } from '../../src/lib/world-map/atlas/composition'
import { atlasRidgeProfiles, atlasRidgeSpine } from '../../src/lib/world-map/atlas/landforms'
import type { AtlasScene } from '../../src/lib/world-map/atlas/scene'
import type { AtlasSourcePlan } from '../../src/lib/world-map/atlas/source-plan'

const plan: AtlasSourcePlan = { version: 1, places: Array.from({length:8},(_,i)=>({plane:'界',name:'城'+i,kind:'city',parent:'',quote:'城'+i})),
  relations:[],landscapes:[],aliases:[] }
const scene: AtlasScene = {version:1,primaryPlane:'界',planes:[{name:'界',geometry:{version:1,width:1200,height:700,features:[
  {kind:'land',name:'',rank:0,points:[[50,50],[1100,50],[1100,650],[50,650]]},
  {kind:'water',name:'海',rank:0,points:[[400,200],[800,200],[800,400],[400,400]]},
]}}]}
describe('程序地图构图质量与山系表现',()=>{
  it('丰富设定不能通过语法校验后直接接受方块大陆与矩形海域',()=>{
    const before=structuredClone(scene), issues=atlasCompositionIssues(scene,plan)
    expect(issues).toHaveLength(2)
    expect(issues.every(issue=>issue.severity==='error')).toBe(true)
    expect(scene).toEqual(before)
    const padded=structuredClone(scene)
    padded.planes[0].geometry.features[0].points=Array.from({length:40},(_,i)=>{
      const side=Math.floor(i/10),t=(i%10)/10
      return side===0?[50+1050*t,50]:side===1?[1100,50+600*t]:side===2?[1100-1050*t,650]:[50,650-600*t]
    })
    expect(atlasCompositionIssues(padded,plan).some(issue=>issue.name==='大陆轮廓')).toBe(true)
    const realm=structuredClone(scene);realm.planes[0].geometry.features=[{kind:'realm',name:'界',rank:0,points:[[0,0],[1200,0],[1200,700],[0,700]]}]
    expect(atlasCompositionIssues(realm,plan)).toEqual([])
  })
  it('自然海岸通过，少量未知地理的示意图不假装有完整地理依据',()=>{
    const natural=structuredClone(scene)
    natural.planes[0].geometry.features= [{kind:'land',name:'',rank:0,points:Array.from({length:40},(_,i)=>{
      const t=i*Math.PI*2/40,r=1+Math.sin(t*5)*0.15;return [600+450*Math.cos(t)*r,350+260*Math.sin(t)*r]
    })}]
    expect(atlasCompositionIssues(natural,plan)).toEqual([])
    expect(atlasCompositionIssues(scene,{...plan,places:plan.places.slice(0,2)})).toEqual([])
  })
  it('山地范围以内部山脊着色，不沿矩形周长画成圆角色块；真实折线不改',()=>{
    const area:[number,number][]=[[100,200],[400,200],[400,300],[100,300]],before=structuredClone(area)
    const spine=atlasRidgeSpine(area)
    expect(spine).toHaveLength(3)
    expect(spine.every(p=>p[0]>100 && p[0]<400 && p[1]===250)).toBe(true)
    const stroke:[number,number][]=[[100,100],[180,150],[300,120],[370,210]]
    expect(atlasRidgeSpine(stroke)).toBe(stroke)
    const feature={kind:'ridge' as const,name:'山脉',rank:1,points:area}
    expect(atlasRidgeProfiles(feature,'fixed')).toEqual(atlasRidgeProfiles(feature,'fixed'))
    expect(atlasRidgeProfiles(feature,'fixed')[0].points).toEqual(spine)
    expect(area).toEqual(before)
  })
})
