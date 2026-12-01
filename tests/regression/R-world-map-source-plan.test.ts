import { describe, expect, it } from 'vitest'
import { parseAtlasDraft } from '../../src/lib/world-map/atlas/draft'
import { parseAtlasSourcePlan } from '../../src/lib/world-map/atlas/source-plan'
import { atlasRingContains } from '../../src/lib/world-map/atlas/inspect'

const source = '云洲有北国。海域中有青屿。青屿又称青岛。青屿上有灯城。北国北部有松林。岚谷位于北国。岚谷在灯城北方。幽雾游移海面。'
function proposal() { return {
  mapName: '主界', primaryPlane: '主界',
  sourcePlan: {
    places: [
      ['主界','云洲','continent','','云洲有北国。'], ['主界','北国','country','云洲','云洲有北国。'],
      ['主界','海域','sea','','海域中有青屿。'], ['主界','青屿','island','海域','海域中有青屿。'],
      ['主界','灯城','city','青屿','青屿上有灯城。'], ['主界','松林','forest','北国','北国北部有松林。'],
      ['主界','岚谷','landmark','北国','岚谷位于北国。'], ['主界','幽雾','landmark','','幽雾游移海面。'],
    ],
    relations: [['主界','岚谷','north','灯城','岚谷在灯城北方。'],['主界','幽雾','mobile','','幽雾游移海面。']],
    landscapes: [['主界','北国','wood','dense','北国北部有松林。']],
    aliases: [['青屿','青岛','青屿又称青岛。']],
  },
  planes: [{ name: '主界', features: [
    ['land','云洲',0,'50,50 650,50 650,600 50,600'], ['water','海域',0,'700,100 1100,100 1100,600 700,600'],
    ['city','北国',0,'300,300'], ['region','青岛',1,'900,300'], ['city','灯城',0,'400,400'],
    ['landmark','岚谷',1,'350,450'], ['landmark','幽雾',2,'750,350'],
  ] }],
} }
describe('有据地理关系成为项目自动制图能力', () => {
  it('核对类型、别名与岛上归属，补齐有据岛面和山林，并保留处理记录', () => {
    const raw = proposal(), before = structuredClone(raw)
    const map = parseAtlasDraft(JSON.stringify(raw), source, { existingNamesOnly: true, requireSourcePlan: true })
    const features = map.atlasScene!.planes[0].geometry.features
    const island = features.find(f => f.name === '青屿' && f.kind === 'land')!
    const city = features.find(f => f.name === '灯城')!
    expect(atlasRingContains(city.points[0], island.points)).toBe(true)
    expect(features.find(f => f.name === '北国')?.kind).toBe('region')
    expect(features.some(f => f.name === '幽雾')).toBe(false)
    expect(features.filter(f => f.kind === 'wood' && f.points.length >= 3).length).toBe(3)
    expect(features.find(f => f.name === '松林')?.points.length).toBeGreaterThan(3)
    expect(features.find(f => f.name === '岚谷')!.points[0][1]).toBeLessThan(city.points[0][1])
    expect(map.atlasQuality?.changes.some(c => c.action.includes('岛面'))).toBe(true)
    expect(map.atlasQuality?.changes.every(c => source.includes(c.quote))).toBe(true)
    expect(map.atlasQuality?.issues.filter(i => i.severity === 'error')).toEqual([])
    expect(raw).toEqual(before)
    expect(parseAtlasDraft(JSON.stringify(raw), source, { existingNamesOnly: true, requireSourcePlan: true })).toEqual(map)
  })
  it('不可满足的岛面约束保留为错误，不能通过把岛放在大陆上冒充修好', () => {
    const raw = proposal()
    raw.planes[0].features = [['land','云洲',0,'0,0 1200,0 1200,700 0,700'],['region','青岛',1,'900,300']]
    const map = parseAtlasDraft(JSON.stringify(raw), source, { existingNamesOnly: true, requireSourcePlan: true })
    expect(map.atlasQuality?.issues.some(i => i.name === '青屿' && i.severity === 'error')).toBe(true)
    expect(map.atlasScene!.planes[0].geometry.features.filter(f => f.kind === 'land')).toHaveLength(1)
  })
  it('岛屿锚点远离水域时搜索所属海域，整片岛面留在水中且不移动大陆', () => {
    const raw = proposal()
    raw.planes[0].features[3] = ['region','青岛',1,'100,300']
    const result = parseAtlasDraft(JSON.stringify(raw), source, { requireSourcePlan: true })
    const features = result.atlasScene!.planes[0].geometry.features
    const water = features.find(f => f.name === '海域')!, island = features.find(f => f.name === '青屿' && f.kind === 'land')!
    expect(island.points.every(p => atlasRingContains(p, water.points))).toBe(true)
    expect(features.find(f => f.name === '云洲')!.points).toEqual([[50,50],[650,50],[650,600],[50,600]])
    expect(result.atlasQuality?.issues.some(i => i.name === '青屿' && i.severity === 'error')).toBe(false)
    expect(parseAtlasDraft(JSON.stringify(raw), source, { requireSourcePlan: true })).toEqual(result)
  })
  it('拒绝伪造引文、未登记上级、循环归属和没有依据清单的退化输出', () => {
    const badQuote = proposal(); badQuote.sourcePlan.places[0][4] = '原文没有的世界'
    expect(() => parseAtlasSourcePlan(badQuote.sourcePlan, source, ['主界'])).toThrow(/逐字引文/)
    const missing = proposal(); missing.sourcePlan.places[4][3] = '天上'
    expect(() => parseAtlasSourcePlan(missing.sourcePlan, source, ['主界'])).toThrow(/依据/)
    const cyclic = { places: [['主界','甲','region','乙','甲和乙相邻。'],['主界','乙','region','甲','甲和乙相邻。']], relations: [], landscapes: [], aliases: [] }
    expect(() => parseAtlasSourcePlan(cyclic,'甲和乙相邻。',['主界'])).toThrow(/循环/)
    const { sourcePlan: _plan, ...without } = proposal()
    expect(() => parseAtlasDraft(JSON.stringify(without), source, { requireSourcePlan: true })).toThrow(/依据/)
  })
  it('来源编号还原为完整原文，不让模型改写引文或跨段拼接', () => {
    const raw = proposal().sourcePlan
    raw.places[0][4] = '@g1'
    const parsed = parseAtlasSourcePlan(raw, source, ['主界'])
    expect(parsed.places[0].quote).toBe(source)
    raw.places[0][4] = '模型附带的改写文字 @g1'
    expect(parseAtlasSourcePlan(raw, source, ['主界']).places[0].quote).toBe(source)
    raw.places[0][4] = '@g9999'
    expect(() => parseAtlasSourcePlan(raw, source, ['主界'])).toThrow(/逐字引文/)
  })
  it('接受模型合写的多个有效段落编号，但只保留同时支持名称和上级的原文', () => {
    const text = '云洲绵延千里。\n云洲有北国。\n北国北部有松林。'
    const plan = { places: [['主界','云洲','continent','','@g1@g2'],
      ['主界','北国','country','云洲','@g1、@g2、@g3'],
      ['主界','松林','forest','北国','@g2 @g3']], relations: [],
    landscapes: [['主界','北国','wood','dense','@g3@g2']], aliases: [] }
    const parsed = parseAtlasSourcePlan(plan, text, ['主界'])
    expect(parsed.places[1].quote).toBe('云洲有北国。')
    expect(parsed.places[2].quote).toBe('北国北部有松林。')
    expect(parsed.places.every(p => text.includes(p.quote))).toBe(true)
    plan.places[1][4] = '@g2@g9999'
    expect(() => parseAtlasSourcePlan(plan, text, ['主界'])).toThrow(/编号不存在/)
  })
  it('多个段落分别提及两端不等于共同归属依据，也不能拼出别名依据', () => {
    const text = '云洲绵延千里。\n北国有松林。'
    const plan = { places: [['主界','云洲','continent','','@g1'],
      ['主界','北国','country','云洲','@g1@g2']], relations: [], landscapes: [], aliases: [] }
    expect(() => parseAtlasSourcePlan(plan, text, ['主界'])).toThrow(/缺少引文/)
    const repairs = { changes: [], issues: [] }
    expect(parseAtlasSourcePlan(plan, text, ['主界'], repairs).places[1].parent).toBe('')
    expect(() => parseAtlasSourcePlan({ ...plan, aliases: [['云洲','北国','@g1@g2']] }, text, ['主界'])).toThrow(/别名/)
  })
  it('地区范围移回原文所属大陆，子地点跟随范围重新核对', () => {
    const raw = proposal()
    raw.planes[0].features[2] = ['region','北国',0,'720,100 1100,100 1100,500 720,500']
    const map = parseAtlasDraft(JSON.stringify(raw), source, { existingNamesOnly: true, requireSourcePlan: true })
    const features = map.atlasScene!.planes[0].geometry.features
    const land = features.find(f => f.name === '云洲')!, region = features.find(f => f.name === '北国')!
    expect(region.points.every(p => atlasRingContains(p, land.points))).toBe(true)
    expect(map.atlasQuality?.changes.some(c => c.name === '北国' && c.action.includes('上级地区'))).toBe(true)
  })
  it('海域范围只定位标注，国家多边形按来源归类，不挖掉陆地', () => {
    const raw = proposal()
    raw.planes[0].features[1] = ['sea','海域',0,'700,100 1100,100 1100,600 700,600']
    raw.planes[0].features[2] = ['city','北国',0,'100,100 500,100 500,500 100,500']
    const map = parseAtlasDraft(JSON.stringify(raw), source, { requireSourcePlan: true })
    const features = map.atlasScene!.planes[0].geometry.features
    expect(features.find(f => f.name === '海域')?.kind).toBe('sea')
    expect(features.some(f => f.name === '海域' && f.kind === 'water')).toBe(false)
    expect(features.find(f => f.name === '北国')?.kind).toBe('region')
    expect(map.atlasQuality?.changes.some(c => c.action.includes('不把海域'))).toBe(true)
  })
  it('规范岛屿语义锚点并保留与地区重名的实际陆地', () => {
    const raw = proposal()
    raw.planes[0].features[3] = ['island','青岛',1,'900,300']
    raw.sourcePlan.places[0][2] = 'region'
    const map = parseAtlasDraft(JSON.stringify(raw), source, { requireSourcePlan: true })
    const features = map.atlasScene!.planes[0].geometry.features
    expect(features.some(f => f.name === '云洲' && f.kind === 'land')).toBe(true)
    expect(features.some(f => f.name === '青屿' && f.kind === 'land')).toBe(true)
    expect(map.atlasQuality?.issues.some(i => i.severity === 'error')).toBe(false)
  })
  it('已有带状林地保持端点，不用补面覆盖作者提供的线状范围',()=>{
    const raw=proposal()
    raw.planes[0].features.push(['wood','松林',1,'120,140 320,160'])
    const map=parseAtlasDraft(JSON.stringify(raw),source,{requireSourcePlan:true})
    expect(map.atlasScene!.planes[0].geometry.features.find(f=>f.name==='松林')?.points).toEqual([[120,140],[320,160]])
  })
  it('纠正错误引用段落；未支持的归属和模型新增地名不成为世界事实', () => {
    const raw = proposal()
    const text = source + '\n岚谷有瀑布。'
    raw.sourcePlan.places[6][4] = '岚谷有瀑布。'
    raw.sourcePlan.places.push(['主界','瀑布','landmark','灯城','岚谷有瀑布。'])
    raw.sourcePlan.places.push(['主界','空造城','city','','岚谷有瀑布。'])
    const map = parseAtlasDraft(JSON.stringify(raw), text, { existingNamesOnly: true, requireSourcePlan: true })
    expect(map.atlasSourcePlan?.places.find(p => p.name === '岚谷')?.quote).toBe(source)
    expect(map.atlasSourcePlan?.places.find(p => p.name === '瀑布')?.parent).toBe('')
    expect(map.atlasSourcePlan?.places.some(p => p.name === '空造城')).toBe(false)
    expect(map.atlasQuality?.issues.some(i => i.name === '空造城' && i.severity === 'warning')).toBe(true)
  })
  it('只规范已知等义地貌名称，未知填充被单独记录，不阻断其他有据地点', () => {
    const raw = proposal()
    raw.sourcePlan.landscapes = [['主界','北国','forest','dense','北国北部有松林。'],
      ['主界','北国','unrecognized','dense','北国北部有松林。']]
    const parsed = parseAtlasDraft(JSON.stringify(raw), source, { requireSourcePlan: true })
    expect(parsed.atlasSourcePlan?.landscapes.map(row => row.kind)).toEqual(['wood'])
    expect(parsed.atlasSourcePlan?.places.some(place => place.name === '灯城')).toBe(true)
    expect(parsed.atlasQuality?.issues.some(issue => issue.message.includes('不受支持'))).toBe(true)
    expect(() => parseAtlasSourcePlan(raw.sourcePlan, source, ['主界'])).toThrow(/地貌/)
  })
})
