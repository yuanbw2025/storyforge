import { describe, expect, it } from 'vitest'
import { atlasGeometryPromptV1, atlasSourcePlanPromptV1, composeAtlasDraftV1, parseAtlasPlanV1 } from '../../src/lib/world-map/atlas/planning'
import { parseAtlasDraft } from '../../src/lib/world-map/atlas/draft'
import { fitAtlasRowsToFrame } from '../../src/lib/world-map/atlas/normalize'

const source = '人界有云洲，云洲有灯城。\n灵界有青屿。'
const target = '双界地图'
const wire = { mapName: target, primaryPlane: '人界', planeNames: ['人界','灵界'], sourcePlan: {
  places: [['人界','云洲','continent','','@g1'],['人界','灯城','city','云洲','@g1'],['灵界','青屿','island','','@g2']],
  relations: [], landscapes: [], aliases: [],
} }
const geometry = { mapName: target, primaryPlane: '人界', planes: [
  { name: '人界', features: [['land','云洲',0,'30,30 1100,30 1100,650 30,650'],['city','灯城',0,'300,300']] },
  { name: '灵界', features: [['land','青屿',0,'300,200 800,200 800,600 300,600']] },
] }

describe('先核对地图资料再绘制，保持同一地图 owner', () => {
  it('两阶段的输出独立，系统组合为同一份可确认、多位面地图', () => {
    const raw = JSON.stringify(wire), before = structuredClone(wire)
    const plan = parseAtlasPlanV1('```json\n' + raw + '\n```', source, target)
    const result = parseAtlasDraft(composeAtlasDraftV1(plan, JSON.stringify(geometry)), source,
      { requireSourcePlan: true, existingNamesOnly: true })
    expect(result.atlasScene?.primaryPlane).toBe('人界')
    expect(result.atlasScene?.planes.map(plane => plane.name)).toEqual(['人界','灵界'])
    expect(result.atlasSourcePlan?.places.find(place => place.name === '灯城')?.quote).toBe('人界有云洲，云洲有灯城。')
    expect(wire).toEqual(before)
    expect(atlasSourcePlanPromptV1(source, target)[0].content).toContain('不输出 features')
    expect(atlasGeometryPromptV1(source, target, JSON.stringify(plan))[0].content).toContain('不重写 sourcePlan')
  })
  it('伪造段落、未登记空间及更换目标在绘制前就被阻止', () => {
    const missing = structuredClone(wire); missing.sourcePlan.places[0][4] = '@g999'
    expect(() => parseAtlasPlanV1(JSON.stringify(missing), source, target)).toThrow(/编号不存在/)
    expect(() => parseAtlasPlanV1(JSON.stringify({ ...wire, planeNames: ['人界','未登记界'] }), source, target)).toThrow(/空间划分/)
    expect(() => parseAtlasPlanV1(JSON.stringify({ ...wire, mapName: '别人的图' }), source, target)).toThrow(/目标名称/)
  })
  it('几何阶段不能改主位面、漏掉空间，或重新覆盖地理资料', () => {
    const plan = parseAtlasPlanV1(JSON.stringify(wire), source, target)
    expect(() => composeAtlasDraftV1(plan, JSON.stringify({ ...geometry, primaryPlane: '灵界' }))).toThrow(/已核对的空间/)
    expect(() => composeAtlasDraftV1(plan, JSON.stringify({ ...geometry, planes: geometry.planes.slice(0,1) }))).toThrow()
    expect(() => composeAtlasDraftV1(plan, JSON.stringify({ ...geometry, sourcePlan: wire.sourcePlan }))).toThrow()
    expect(() => composeAtlasDraftV1(plan, '说明\n' + JSON.stringify(geometry))).toThrow()
  })
  it('推测画幅越界时整图等比例适配，保留所有要素，不单独裁切或移动地点', () => {
    const rows = [['land','云洲',0,'0,0 1200,0 1200,1100 0,1100'],['city','灯城',0,'300,800'],['ridge','',1,'300,300 600,600']]
    const before = structuredClone(rows), fitted = fitAtlasRowsToFrame(rows, '人界')
    expect(rows).toEqual(before)
    expect(fitted.features).toHaveLength(rows.length)
    expect(fitted.changes).toHaveLength(1)
    const points = fitted.features.map(row => String((row as unknown[])[3]).split(' ').map(point => point.split(',').map(Number)))
    expect(points.flat().every(([x,y]) => x >= 0 && x <= 1200 && y >= 0 && y <= 700)).toBe(true)
    const xScale = (points[0][1][0]-points[0][0][0])/1200
    const yScale = (points[0][2][1]-points[0][0][1])/1100
    expect(xScale).toBeCloseTo(yScale,5)
    expect((points[1][0][0]-points[0][0][0])/300).toBeCloseTo(xScale,5)
    expect((points[1][0][1]-points[0][0][1])/800).toBeCloseTo(yScale,5)
  })
  it('原图幅内保持原样；非推测布局、异常数字和不完整坐标继续拒绝', () => {
    const rows = geometry.planes[0].features
    expect(fitAtlasRowsToFrame(rows, '人界').features).toBe(rows)
    expect(() => parseAtlasDraft(JSON.stringify({ mapName: target, features: [['land','',0,'0,0 1200,0 1200,1100 0,1100']] }),source)).toThrow(/超出/)
    const malformed = [['land','',0,'0,0 9000,0 9000,1000 0,1000']]
    expect(fitAtlasRowsToFrame(malformed,'人界').features).toBe(malformed)
    const broken = [['land','',0,'0,0 100,100 200 300']]
    expect(fitAtlasRowsToFrame(broken,'人界').features).toBe(broken)
  })
})
