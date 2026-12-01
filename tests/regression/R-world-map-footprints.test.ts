import { describe, expect, it } from 'vitest'
import { atlasAreaFootprint, atlasBiomeArea } from '../../src/lib/world-map/atlas/footprint'
import { assertAtlasPaintPackageV2 } from '../../src/lib/world-map/atlas/paint-package'
import { atlasMissingMaterials } from '../../src/lib/world-map/atlas/coverage'

describe('地貌范围和增强画面保真',()=>{
  it('三角形、四边形和小型面都保留内部；采样折线不会误判为面',()=>{
    expect(atlasAreaFootprint([[0,0],[40,0],[0,40]])).toBe(true)
    expect(atlasAreaFootprint([[0,0],[40,0],[40,40],[0,40]])).toBe(true)
    expect(atlasAreaFootprint([[0,0],[4,0],[4,4],[0,4]])).toBe(true)
    expect(atlasAreaFootprint([[0,0],[20,20],[40,40]])).toBe(false)
    expect(atlasBiomeArea({kind:'wood',name:'',rank:1,points:[[0,0],[40,0],[0,40]]})).toBe(true)
    expect(atlasBiomeArea({kind:'ridge',name:'',rank:1,points:[[0,0],[40,0],[0,40]]})).toBe(false)
  })
  it('完整绘画与原分层包均可保留合成方式往返，未知方式拒绝',()=>{
    const art={kind:'storyforge.atlas-paint',version:2,geometryHash:'a'.repeat(64),style:'painted',symbols:'watercolor',image:'data:image/png;base64,YQ==',source:{provider:'fixture',model:'fixture',createdAt:1,promptRevision:'test'}}
    for(const rendering of ['masked-v2','complete-v3']) expect(()=>assertAtlasPaintPackageV2(JSON.parse(JSON.stringify({...art,rendering})))).not.toThrow()
    expect(()=>assertAtlasPaintPackageV2({...art,rendering:'uncontrolled'})).toThrow()
  })
  it('森林名字不能代替森林图层，缺失检查指出具体要素',()=>{
    const gaps=atlasMissingMaterials({version:1,primaryPlane:'界',planes:[{name:'界',geometry:{version:1,width:1200,height:700,features:[
      {kind:'land',name:'',rank:0,points:[[0,0],[1200,0],[1200,700],[0,700]]},
      {kind:'region',name:'大森林',rank:1,points:[[300,300]]},
    ]}}]}, {version:1,places:[{plane:'界',name:'大森林',kind:'forest',parent:'',quote:'有大森林'}],relations:[],landscapes:[],aliases:[]})
    expect(gaps).toMatchObject([{name:'大森林',kind:'forest'}])
  })
})
