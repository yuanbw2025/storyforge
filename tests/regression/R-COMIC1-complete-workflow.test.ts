import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { claimComicImageRequestV1, readComicImageSubmissionV1 } from '../../src/lib/comic/image-request-guard'
import { comicImageTextV1 } from '../../src/i18n/comic-image'
import { generateComicSubjectCandidatesV1 } from '../../src/lib/comic/media-service'
import { sha256BinaryV1 } from '../../src/lib/media/blob-store'
import { encodeFixtureRasterV1, installRasterDecoderForVitestV1 } from '../helpers/raster-decoder-vitest'
import { CURRENT_BACKUP_VERSION } from '../../src/lib/export/backup-trust'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { createWorkspace } from '../../src/lib/workspace/create-workspace'
import { readOwnedRows, stampNewRecord } from '../../src/lib/workspace/scope'
import {
  confirmAdaptationBrief,
  confirmAdaptationPlan,
  confirmComicVisualBible,
  createAdaptation,
  listActiveSourceUnits,
  saveAdaptationBriefDraft,
  saveAdaptationPlanDraft,
  startAdaptationProduction,
} from '../../src/lib/adaptation/source-manifest'
import type { AdaptationBriefV1, AdaptationPlanV1, ComicTargetSpecV1, MediaRightsV1, Chapter } from '../../src/lib/types'
import {
  createComicPage,
  listComicPages,
  mergeComicPanelsV1,
  moveComicPanelV1,
  saveComicVisualSubject,
  splitComicPanelV1,
  updateComicPage,
  updateComicPanel,
} from '../../src/lib/comic/service'
import {
  commitUploadedComicAssetV1,
  compileComicPanelImagePromptV2,
  compileComicSubjectReferencePromptV2,
  generateComicPanelCandidatesV1,
  previewComicImageGenerationV1,
  readComicAssetDataUrlV1,
  removeComicMediaAssetV1,
  selectComicMediaAssetV1,
} from '../../src/lib/comic/media-service'
import { assertComicPanelPlanCandidateV1 } from '../../src/lib/comic/production-contracts'
import { renderComicPageSvgV1 } from '../../src/lib/comic/renderers'
import { inspectComicQualityV1 } from '../../src/lib/comic/qa'
import { completeAdaptationProductionV1 } from '../../src/lib/adaptation/completion'
import { exportProjectJSON, importProjectJSON } from '../../src/lib/export/json-export'

const targetSpec: ComicTargetSpecV1 = {
  format: 'page-comic', audience: '大众', readingDirection: 'rtl', chapterCount: 3, targetPagesPerChapter: 20,
  pageSize: { width: 1200, height: 1700, unit: 'px', bleed: 30 }, colorMode: 'color', artStyleBrief: '克制的黑色电影漫画', renderCandidatesPerPanel: 2,
  imageCapabilityRequirement: { referenceImage: false, deterministicSeed: false, inpainting: false, commercialUseRequired: false, minimumWidth: 1024, minimumHeight: 1024 },
}
const brief: AdaptationBriefV1 = {
  version: 1, coreTheme: '选择与代价', dominantEmotion: '克制', mustKeep: ['车站结局'], mayCut: [], mayMerge: [], mayReorder: [], allowedAdditions: [],
  audience: '大众', rating: 'PG-13', targetScale: '三章页漫', narrativePerspective: '林岚', timeBudget: '', costLimit: '', deviationNotes: '', unresolvedQuestions: [], assumptions: [],
}
const EMPTY_DESIGN = { description: '', silhouette: '', facialFeatures: '', hairAndCostume: '', palette: [] as string[], materials: [] as string[], distinguishingMarks: [] as string[], prohibitedChanges: [] as string[] }

installRasterDecoderForVitestV1()

function pngBytes(width = 1024, height = 1536): ArrayBuffer { return encodeFixtureRasterV1(width, height) }

function base64(data: ArrayBuffer): string {
  return btoa(String.fromCharCode(...new Uint8Array(data)))
}

function rights(source: MediaRightsV1['source']): MediaRightsV1 {
  return { version: 1, source, commercialUse: 'allowed', redistribution: 'allowed', attribution: '', declaration: '测试作者确认拥有测试图片权利。', declaredAt: Date.now() }
}

async function fixture() {
  const source = await createWorkspace({ name: '漫画来源', genres: ['other'], status: 'drafting', description: '暴雨旧站', targetWordCount: 10_000, enableMultiWorld: false }, { kind: 'novel', novelProfile: 'short' })
  const chapter = (await readOwnedRows<Chapter>(source.scope,'chapters',{owner:'work'}))[0]
  await db.chapters.update(chapter!.id!, { content: '<p>暴雨中，林岚走进旧车站，末班车迟迟未到。</p>', summary: '进入旧站', updatedAt: Date.now() })
  const created = await createAdaptation({ sourceScope: source.scope, sourceWorkId: source.scope.workId, title: '旧站漫画', sourceSelection: { mode: 'entire-work' }, medium: 'comic', targetSpec })
  const unit = (await listActiveSourceUnits(created.adaptation.id!)).find(row => row.sourceKind === 'chapter')!
  const plan: AdaptationPlanV1 = { version: 1, premise: '林岚必须在黎明前作出选择。', sections: [{ stableKey: 'chapter-1', title: '旧站', summary: '进入困局', order: 0, episodeNumber: 1, sourceUnitKeys: [unit.sourceUnitKey] }], globalAssumptions: [] }
  let root = await saveAdaptationBriefDraft({ adaptationProjectId: created.adaptation.id!, brief, expectedRevision: 1 })
  root = await confirmAdaptationBrief({ adaptationProjectId: root.id!, expectedRevision: root.revision })
  root = await saveAdaptationPlanDraft({ adaptationProjectId: root.id!, plan, expectedRevision: root.revision })
  root = await confirmAdaptationPlan({ adaptationProjectId: root.id!, expectedRevision: root.revision })
  root = await confirmComicVisualBible({ adaptationProjectId: root.id!, expectedRevision: root.revision, visualBible: { version: 1, artDirection: '黑色电影', linework: '有重量的墨线', palette: ['炭黑', '冷蓝'], lighting: '高反差', periodAndMaterials: '当代旧车站', cameraLanguage: ['建立镜头后切近景'], prohibitedDepictions: ['无文字成图'] } })
  root = await startAdaptationProduction({ adaptationProjectId: root.id!, expectedRevision: root.revision })
  return { ...created, source, root, unit }
}

function pageDraft(unitId: number, key = 'page-1') {
  return {
    stableKey: key, chapterNumber: 1, summary: '林岚进入旧站。', panels: [
      { stableKey: `${key}-panel-1`, frame: { x: 0, y: 0, width: 1, height: .49 }, shot: { size: 'wide' as const, angle: 'eye-level' as const, movement: 'static' as const, composition: '车站全景' }, action: '林岚走进候车室。', visualPrompt: 'old station, no text', negativePrompt: 'text, watermark', continuityRefs: [], lettering: [], sourceUnitIds: [unitId] },
      { stableKey: `${key}-panel-2`, frame: { x: 0, y: .51, width: 1, height: .49 }, shot: { size: 'close-up' as const, angle: 'eye-level' as const, movement: 'static' as const, composition: '眼神近景' }, action: '她看向停摆的时钟。', visualPrompt: 'clock close-up, no text', negativePrompt: 'text, watermark', continuityRefs: [], lettering: [], sourceUnitIds: [unitId] },
    ],
  }
}

describe('COMIC-1/2 · complete comic production workflow', () => {
  beforeEach(async () => { await db.delete(); await db.open() })
  afterEach(() => { vi.unstubAllGlobals(); db.close() })

  it('legacy and native image claims reject malformed, archived, duplicate and foreign-owner evidence',async()=>{
    const item=await fixture(),logical='a'.repeat(64),actual='b'.repeat(64)
    await claimComicImageRequestV1(item.scope,logical)
    expect(await readComicImageSubmissionV1(item.scope,logical)).toBe(logical)
    const conversation=(await db.agentConversations.toArray()).find(c=>c.purpose==='comic-image-submission:'+logical)!
    const event=(await db.agentEvents.where('conversationId').equals(conversation.id!).toArray())[0],record=JSON.parse(event.content)
    await db.agentEvents.update(event.id!,{content:JSON.stringify({...record,actualRequestHash:actual})})
    expect(await readComicImageSubmissionV1(item.scope,logical)).toBe(actual)
    for(const invalid of ['broken JSON',JSON.stringify({...record,extra:true}),JSON.stringify({...record,actualRequestHash:null}),JSON.stringify({...record,version:2}),JSON.stringify({...record,status:'complete'}),JSON.stringify({...record,submittedAt:.5}),JSON.stringify({...record,requestHash:'c'.repeat(64)})]){
      await db.agentEvents.update(event.id!,{content:invalid});await expect(readComicImageSubmissionV1(item.scope,logical)).rejects.toThrow()
    }
    await db.agentEvents.put(event)
    await db.agentConversations.update(conversation.id!,{status:'archived'});await expect(readComicImageSubmissionV1(item.scope,logical)).rejects.toThrow();await db.agentConversations.put(conversation)
    await db.agentEvents.update(event.id!,{workId:item.scope.workId+100});await expect(readComicImageSubmissionV1(item.scope,logical)).rejects.toThrow();await db.agentEvents.put(event)
    await db.agentConversations.add({...conversation,id:undefined});await expect(readComicImageSubmissionV1(item.scope,logical)).rejects.toThrow()
  })

  it('only the actual new image request is size-limited; cross-language reuse never resends an oversized translation',async()=>{
    const item=await fixture(),page=await createComicPage(item.scope,pageDraft(item.unit.id!))
    let panel={...page.panels[0],action:'X'.repeat(4000),visualPrompt:'X'}
    const base=compileComicPanelImagePromptV2({root:item.root,pagePanels:page.panels,panel,subjects:[]})
    panel=await updateComicPanel({scope:item.scope,panelId:panel.id!,expectedRevision:panel.revision,patch:{action:panel.action,visualPrompt:'X'.repeat(16001-base.length+1)}})
    expect(()=>compileComicPanelImagePromptV2({root:item.root,pagePanels:page.panels,panel,subjects:[]})).toThrow('超过')
    expect(compileComicPanelImagePromptV2({root:item.root,pagePanels:page.panels,panel,subjects:[],locale:'zh-CN'}).length).toBeLessThanOrEqual(16000)
    const response=()=>new Response(JSON.stringify({id:'boundary',data:[{b64_json:base64(pngBytes())},{b64_json:base64(pngBytes())}]}),{status:200,headers:{'content-type':'application/json'}})
    const transport=vi.fn().mockImplementation(async()=>response());vi.stubGlobal('fetch',transport)
    const input={scope:item.scope,panelId:panel.id!,expectedPanelRevision:panel.revision,aiConfig:{provider:'openai' as const,baseUrl:'https://api.example.test/v1',apiKey:'fixture',model:'image-test',temperature:.7,maxTokens:1000},count:2 as const,rights:rights('provider-generated')}
    const first=await generateComicPanelCandidatesV1({...input,locale:'zh-CN'})
    expect(await generateComicPanelCandidatesV1({...input,locale:'en'})).toMatchObject({reused:true,requestHash:first.requestHash,assets:first.assets})
    await expect(generateComicPanelCandidatesV1({...input,locale:'en',regenerateNonce:'explicit-new-request'})).rejects.toThrow('超过')
    expect(transport).toHaveBeenCalledTimes(1)
  })

  it('页格创建原子校验重叠，并支持拆格、合格与跨页移动', async () => {
    const item = await fixture()
    const first = await createComicPage(item.scope, pageDraft(item.unit.id!))
    const before = await db.comicPages.count()
    const invalid = pageDraft(item.unit.id!, 'overlap')
    invalid.panels[1].frame = { x: 0, y: .2, width: 1, height: .5 }
    await expect(createComicPage(item.scope, invalid)).rejects.toThrow('重叠')
    expect(await db.comicPages.count()).toBe(before)
    expect(await db.comicPanels.where('workId').equals(item.scope.workId).count()).toBe(2)

    const split = await splitComicPanelV1({ scope: item.scope, panelId: first.panels[0].id!, expectedRevision: 1, direction: 'vertical' })
    expect(split).toHaveLength(3)
    const merged = await mergeComicPanelsV1({ scope: item.scope, firstPanelId: split[0].id!, secondPanelId: split[1].id!, expectedFirstRevision: split[0].revision, expectedSecondRevision: split[1].revision })
    expect(merged.frame.width).toBeCloseTo(1)
    const second = await createComicPage(item.scope, pageDraft(item.unit.id!, 'page-2'))
    const currentFirst = (await listComicPages(item.scope))[0]
    const moved = await moveComicPanelV1({ scope: item.scope, panelId: currentFirst.panels[0].id!, targetPageId: second.page.id!, targetOrder: 2, targetFrame: { x: 0, y: .82, width: 1, height: .18 }, expectedRevision: currentFirst.panels[0].revision })
    expect(moved.pageId).toBe(second.page.id)
    expect((await listComicPages(item.scope)).map(group => group.panels.length)).toEqual([1, 3])
  })

  it('视觉条目验证角色绑定、Geography 地点 key 与来源 manifest', async () => {
    const item = await fixture(); const now = Date.now()
    const characterId = await db.characters.add({
      projectId: item.scope.projectId,
      worldId: item.scope.worldId,
      name: '林岚',
      roleWeight: 'main',
      moralAxis: 'neutral',
      orderAxis: 'neutral',
      shortDescription: '',
      appearance: '',
      personality: '',
      background: '',
      motivation: '',
      abilities: '',
      relationships: '',
      arc: '',
      createdAt: now,
      updatedAt: now,
    } as any) as number
    await expect(saveComicVisualSubject({ scope: item.scope, draft: { stableKey: 'hero', kind: 'character', characterId, locationRefKey: null, label: '林岚', design: EMPTY_DESIGN, sourceUnitIds: [item.unit.id!], status: 'reviewed' } })).rejects.toThrow('尚未绑定')
    await db.workCharacterBindings.add({ projectId: item.scope.projectId, workId: item.scope.workId, characterId, role: 'protagonist', createdAt: now, updatedAt: now })
    const hero = await saveComicVisualSubject({ scope: item.scope, draft: { stableKey: 'hero', kind: 'character', characterId, locationRefKey: null, label: '林岚', design: { ...EMPTY_DESIGN, description: '短发、深色风衣' }, sourceUnitIds: [item.unit.id!], status: 'reviewed' } })
    expect(hero.characterId).toBe(characterId)
    await db.geographies.add(stampNewRecord(item.scope, 'geographies', { projectId: item.scope.projectId, overview: '', locations: JSON.stringify([{ id: 'old-station', name: '旧车站', type: 'building', description: '', significance: '', parentId: null, order: 0 }]), createdAt: now, updatedAt: now }, { owner: 'world' }))
    const location = await saveComicVisualSubject({ scope: item.scope, draft: { stableKey: 'station', kind: 'location', characterId: null, locationRefKey: 'old-station', label: '旧车站', design: { ...EMPTY_DESIGN, description: '废弃候车室' }, sourceUnitIds: [item.unit.id!], status: 'reviewed' } })
    expect(location.locationRefKey).toBe('old-station')
    await expect(saveComicVisualSubject({ scope: item.scope, draft: { stableKey: 'missing-place', kind: 'location', characterId: null, locationRefKey: 'missing', label: '不存在', design: EMPTY_DESIGN, sourceUnitIds: [item.unit.id!] } })).rejects.toThrow('不可解析')
  })

  it('专业 PanelPlan 候选协议拒绝系统字段', () => {
    expect(() => assertComicPanelPlanCandidateV1({ projectId: 7 } as any)).toThrow('字段不在闭集')
  })

  it('视觉设定 Prompt 按角色、地点和道具使用不同的专业设定图语言', () => {
    const root = { targetSpec, visualBible: { version: 1, artDirection: '黑色电影', linework: '有重量的墨线', palette: ['炭黑', '冷蓝'], lighting: '高反差', periodAndMaterials: '当代旧车站', cameraLanguage: ['建立镜头后切近景'], prohibitedDepictions: ['无文字成图'] } } as any
    const base = { id: 1, stableKey: 'subject', characterId: null, locationRefKey: null, label: '测试', design: { ...EMPTY_DESIGN, description: '固定设计', materials: ['湿混凝土'] }, sourceUnitIds: [], selectedMediaAssetKey: null, status: 'reviewed', revision: 1 } as any
    const character = compileComicSubjectReferencePromptV2(root, { ...base, kind: 'character' })
    const location = compileComicSubjectReferencePromptV2(root, { ...base, kind: 'location' })
    const prop = compileComicSubjectReferencePromptV2(root, { ...base, kind: 'prop' })
    expect(character).toContain('full-body turnaround views')
    expect(location).toContain('coherent floor plan')
    expect(location).not.toContain('expression or identifying-detail')
    expect(prop).toContain('in-use scale view')
    expect(prop).toContain('克制的黑色电影漫画')
    expect(prop).toContain('No text, no labels, no letters')
  })

  it('official image preview, panel and subject requests bind the same model and only persist candidates', async () => {
    const item = await fixture()
    const { panels: [panel] } = await createComicPage(item.scope, pageDraft(item.unit.id!))
    const subject = await saveComicVisualSubject({ scope: item.scope, draft: {
      stableKey: 'lamp', kind: 'prop', characterId: null, locationRefKey: null, label: 'Lamp',
      design: { ...EMPTY_DESIGN, description: 'Desk lamp' }, sourceUnitIds: [item.unit.id!], status: 'reviewed',
    } })
    const aiConfig = { provider: 'openai' as const, baseUrl: 'https://api.openai.com/v1', apiKey: 'fixture', model: 'text-only', temperature: .7, maxTokens: 1000 }
    const common = { scope: item.scope, aiConfig, count: 2 as const, rights: rights('provider-generated') }
    const input = { ...common, panelId: panel.id!, expectedPanelRevision: panel.revision }
    const picture = { b64_json: base64(pngBytes()) }
    const send = vi.fn(async (_url: string, _options: RequestInit) => new Response(JSON.stringify({ data: [picture, picture] }), {
      headers: { 'x-request-id': 'image-request' },
    }))
    vi.stubGlobal('fetch', send)
    const preview = await previewComicImageGenerationV1(input)
    expect(send).not.toHaveBeenCalled()
    const first = await generateComicPanelCandidatesV1(input)
    const reference = await generateComicSubjectCandidatesV1({ ...common, subjectId: subject.id!, expectedSubjectRevision: subject.revision })
    expect(first.requestHash).toBe(preview.requestHash)
    expect(await generateComicPanelCandidatesV1({ ...input, imageModel: 'gpt-image-2.6-flare' })).toMatchObject({ reused: true, requestHash: first.requestHash })
    expect(send).toHaveBeenCalledTimes(2)
    for (const [url, options] of send.mock.calls) {
      expect(url).toBe('https://api.openai.com/v1/images/generations')
      const body = JSON.parse(String(options.body))
      expect(body).toMatchObject({ model: 'gpt-image-2.6-flare', n: 2, output_format: 'png' })
      expect(body).not.toHaveProperty('response_format')
    }
    for (const asset of [...first.assets, ...reference.assets]) {
      expect((await db.comicMediaAssets.get(asset.id!))?.providerReceipt).toMatchObject({ model: 'gpt-image-2.6-flare', requestId: 'image-request' })
    }
    expect((await db.comicPanels.get(panel.id!))?.selectedMediaAssetKey).toBeFalsy()
    expect((await db.comicVisualSubjects.get(subject.id!))?.selectedMediaAssetKey).toBeFalsy()
  })

  it('provider 失败/低尺寸响应零落库；成功请求幂等、选片与回收闭合', async () => {
    const item = await fixture(); const created = await createComicPage(item.scope, pageDraft(item.unit.id!)); let panel = created.panels[0]
    const now = Date.now()
    const characterId = await db.characters.add({ projectId: item.scope.projectId, worldId: item.scope.worldId, name: '林岚', roleWeight: 'main', moralAxis: 'neutral', orderAxis: 'neutral', shortDescription: '', appearance: '', personality: '', background: '', motivation: '', abilities: '', relationships: '', arc: '', createdAt: now, updatedAt: now } as any) as number
    await db.workCharacterBindings.add({ projectId: item.scope.projectId, workId: item.scope.workId, characterId, role: 'protagonist', createdAt: now, updatedAt: now })
    await saveComicVisualSubject({ scope: item.scope, draft: { stableKey: 'hero', kind: 'character', characterId, locationRefKey: null, label: '林岚', design: { ...EMPTY_DESIGN, description: '二十多岁短发女性', silhouette: '窄肩长风衣', facialFeatures: '细长眼与直眉', hairAndCostume: '黑色短发、深色风衣', distinguishingMarks: ['银色旧车票夹'], prohibitedChanges: ['发型', '风衣长度'] }, sourceUnitIds: [item.unit.id!], status: 'reviewed' } })
    panel = await updateComicPanel({ scope: item.scope, panelId: panel.id!, expectedRevision: panel.revision, patch: { subjectStates: [{ subjectKey: 'hero', costume: '深色风衣', condition: '雨湿但完整', props: ['车票'], position: '画面右下' }], continuityRefs: [{ subjectKey: 'hero', note: '保持短发、深色风衣与车票。' }], protectedAreas: [{ x: .58, y: .05, width: .35, height: .14 }] } })
    const aiConfig = { provider: 'openai' as const, baseUrl: 'https://api.example.test/v1', apiKey: 'secret-test-key', model: 'gpt-5-test', temperature: .7, maxTokens: 1000 }
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')))
    await expect(generateComicPanelCandidatesV1({ scope: item.scope, panelId: panel.id!, expectedPanelRevision: panel.revision, aiConfig, count: 2, rights: rights('provider-generated') })).rejects.toThrow('network down')
    expect(await db.comicMediaAssets.count()).toBe(0); expect(await db.mediaBlobObjects.count()).toBe(0)

    const low = base64(pngBytes(100, 100))
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: 'low', data: [{ b64_json: low }, { b64_json: low }] }), { status: 200, headers: { 'content-type': 'application/json' } })))
    await expect(generateComicPanelCandidatesV1({ scope: item.scope, panelId: panel.id!, expectedPanelRevision: panel.revision, aiConfig, count: 2, rights: rights('provider-generated'), regenerateNonce:'after-network-confirmed' })).rejects.toThrow('最小尺寸')
    expect(await db.comicMediaAssets.count()).toBe(0); expect(await db.mediaBlobObjects.count()).toBe(0)

    const valid = base64(pngBytes())
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: 'request-1', data: [{ b64_json: valid }, { b64_json: valid }] }), { status: 200, headers: { 'content-type': 'application/json' } }))
    vi.stubGlobal('fetch', fetchMock)
    const first = await generateComicPanelCandidatesV1({ scope: item.scope, panelId: panel.id!, expectedPanelRevision: panel.revision, aiConfig, count: 2, rights: rights('provider-generated'), regenerateNonce:'after-low-size-confirmed' })
    const replay = await generateComicPanelCandidatesV1({ scope: item.scope, panelId: panel.id!, expectedPanelRevision: panel.revision, aiConfig, count: 2, rights: rights('provider-generated'), regenerateNonce:'after-low-size-confirmed' })
    const requestBody = JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body))
    expect(requestBody.prompt).toContain('FINISHED SEQUENTIAL ART COMIC PANEL')
    expect(requestBody.prompt).toContain('PANEL SEQUENCE CONTEXT')
    expect(requestBody.prompt).toContain('LETTERING SAFE AREAS')
    expect(requestBody.prompt).toContain('二十多岁短发女性')
    expect(requestBody.prompt).toContain('costume=深色风衣')
    expect(requestBody.prompt).toContain('克制的黑色电影漫画')
    expect(requestBody.prompt).toContain('Target finish: color')
    expect(requestBody.prompt).toContain('No text, no letters, no speech balloons')
    expect(requestBody.prompt).toContain('no contact sheet, no split screen, no collage')
    expect(replay.reused).toBe(true); expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(first.assets).toHaveLength(2); expect(await db.mediaBlobObjects.count()).toBe(1)
    const selected = await selectComicMediaAssetV1({ scope: item.scope, assetKey: first.assets[0].stableKey, panelId: panel.id!, expectedRevision: panel.revision })
    expect((selected as any).selectedMediaAssetKey).toBe(first.assets[0].stableKey)
    await removeComicMediaAssetV1({ scope: item.scope, assetKey: first.assets[1].stableKey, clearReferences: true })
    expect(await db.mediaBlobObjects.count()).toBe(1)
    await removeComicMediaAssetV1({ scope: item.scope, assetKey: first.assets[0].stableKey, clearReferences: true })
    expect(await db.mediaBlobObjects.count()).toBe(0)
  })


  it.each(SUPPORTED_LOCALES)('%s: native panel and reference transport, cold cross-language reuse, unknown outcome and explicit restart',async locale=>{
    const item=await fixture(),created=await createComicPage(item.scope,pageDraft(item.unit.id!)),panel=created.panels[0]
    const subject=await saveComicVisualSubject({scope:item.scope,draft:{stableKey:'native-prop',kind:'prop',characterId:null,locationRefKey:null,label:'Author prop 作者道具',design:{...EMPTY_DESIGN,description:'Author design 作者设定'},sourceUnitIds:[item.unit.id!],status:'reviewed'}})
    const aiConfig={provider:'openai' as const,baseUrl:'https://api.example.test/v1',apiKey:'test-only',model:'image-test',temperature:.7,maxTokens:1000}
    const body=()=>new Response(JSON.stringify({id:'native-request',data:[{b64_json:base64(pngBytes())},{b64_json:base64(pngBytes())}]}),{status:200,headers:{'content-type':'application/json'}})
    const transport=vi.fn().mockImplementation(async()=>body());vi.stubGlobal('fetch',transport)
    const common={scope:item.scope,aiConfig,count:2 as const,rights:rights('provider-generated')}
    const requestPanel=(language:typeof locale,regenerateNonce?:string)=>generateComicPanelCandidatesV1({...common,locale:language,panelId:panel.id!,expectedPanelRevision:panel.revision,regenerateNonce})
    const requestSubject=(language:typeof locale)=>generateComicSubjectCandidatesV1({...common,locale:language,subjectId:subject.id!,expectedSubjectRevision:subject.revision})
    const first=await requestPanel(locale),reference=await requestSubject(locale)
    expect(first.reused).toBe(false);expect(reference.reused).toBe(false)
    const requests=transport.mock.calls.map(call=>JSON.parse(String(call[1].body)))
    expect(requests[0].prompt).toContain(comicImageTextV1(locale,'msg_054dc42203'));expect(requests[0].prompt).toContain(panel.action)
    expect(requests[1].prompt).toContain(comicImageTextV1(locale,'msg_caafd15b35'));expect(requests[1].prompt).toContain(subject.design.description)
    db.close();await db.open()
    for(const other of SUPPORTED_LOCALES){expect(await requestPanel(other)).toMatchObject({reused:true,requestHash:first.requestHash,assets:first.assets});expect(await requestSubject(other)).toMatchObject({reused:true,requestHash:reference.requestHash,assets:reference.assets})}
    expect(transport).toHaveBeenCalledTimes(2)
    transport.mockRejectedValueOnce(new Error('unknown-image-outcome'))
    await expect(requestPanel(locale,'unknown')).rejects.toThrow('unknown-image-outcome')
    db.close();await db.open()
    await expect(requestPanel(locale==='fr'?'de':'fr','unknown')).rejects.toThrow('不会自动重发')
    expect(transport).toHaveBeenCalledTimes(3)
    await requestPanel(locale,'author-confirmed-new-request');expect(transport).toHaveBeenCalledTimes(4)
    await db.comicMediaAssets.update(first.assets[0].id!,{disposition:'rejected'})
    await expect(requestPanel(locale==='fr'?'es':'fr')).rejects.toThrow('不完整')
    expect(transport).toHaveBeenCalledTimes(4)
  },30000)

  it('上传、SVG 排字渲染与 v9 完整备份往返保留选片、rights 和 Blob hash', async () => {
    const item = await fixture(); const created = await createComicPage(item.scope, pageDraft(item.unit.id!)); let panel = created.panels[0]
    panel = await updateComicPanel({ scope: item.scope, panelId: panel.id!, expectedRevision: panel.revision, patch: { lettering: [{ id: 'speech-1', kind: 'speech', text: '你终于来了。', frame: { x: .55, y: .08, width: .35, height: .25 }, direction: 'vertical', fontFamily: 'storyforge-serif', fontSize: 28, textColor: '#111111', fillColor: '#ffffff', strokeColor: '#111111', strokeWidth: 2, tail: { x: .6, y: .6 }, zIndex: 2 }] } })
    const asset = await commitUploadedComicAssetV1({ scope: item.scope, data: pngBytes(), panelId: panel.id!, rights: rights('author-upload') })
    panel = await selectComicMediaAssetV1({ scope: item.scope, assetKey: asset.stableKey, panelId: panel.id!, expectedRevision: panel.revision }) as typeof panel
    const dataUrl = (await readComicAssetDataUrlV1({ scope: item.scope, assetKey: asset.stableKey })).dataUrl
    const svg = renderComicPageSvgV1({ page: created.page, panels: [panel, created.panels[1]], targetSpec, assetDataUrls: { [asset.stableKey]: dataUrl }, mode: 'storyboard' })
    expect(svg).toContain('data-storyforge-comic-page="1"'); expect(svg).toContain('你'); expect(svg).toContain('readingDirection')
    expect(svg).toContain('data-storyboard-placeholder="page-1-panel-2"')
    expect(svg).toContain('她看向停摆的时钟')
    expect(svg).toContain('<ellipse')
    expect(svg).not.toContain('分镜占位 · page-1-panel-2')

    const backup = await exportProjectJSON(item.scope.projectId)
    expect(backup.version).toBe(CURRENT_BACKUP_VERSION); expect(backup.comicMediaAssets?.[0].rights.declaration).toContain('测试作者')
    const cyclic = structuredClone(backup)
    const firstAsset = cyclic.comicMediaAssets![0]
    firstAsset.referenceAssetKeys = ['cycle-copy']
    cyclic.comicMediaAssets!.push({ ...structuredClone(firstAsset), _exportId: 999, stableKey: 'cycle-copy', referenceAssetKeys: [firstAsset.stableKey] })
    await expect(importProjectJSON(cyclic)).rejects.toThrow('形成环')
    const tampered = structuredClone(backup)
    tampered.mediaBlobObjects![0].contentHash = '0'.repeat(64)
    await expect(importProjectJSON(tampered)).rejects.toThrow('哈希')
    const importedId = await importProjectJSON(structuredClone(backup))
    const importedPanel = await db.comicPanels.where('projectId').equals(importedId).filter(row => !!row.selectedMediaAssetKey).first()
    const importedAsset = await db.comicMediaAssets.where('projectId').equals(importedId).first()
    const importedBlob = await db.mediaBlobObjects.where('projectId').equals(importedId).first()
    expect(importedPanel?.selectedMediaAssetKey).toBe(importedAsset?.stableKey)
    expect(importedAsset?.blobObjectId).toBe(importedBlob?.id)
    expect(importedBlob?.contentHash).toMatch(/^[a-f0-9]{64}$/)
    expect(importedBlob?.data).toEqual(pngBytes())

    const legacy = structuredClone(backup)
    const bytes = new Uint8Array(32)
    bytes.set([137, 80, 78, 71, 13, 10, 26, 10])
    new DataView(bytes.buffer).setUint32(16, 1024)
    new DataView(bytes.buffer).setUint32(20, 1536)
    legacy.mediaBlobObjects![0].data = 'data:image/png;base64,' + base64(bytes.buffer)
    legacy.mediaBlobObjects![0].byteSize = bytes.length
    legacy.mediaBlobObjects![0].contentHash = await sha256BinaryV1(bytes.buffer)
    const legacyId = await importProjectJSON(legacy)
    const oldBlob = (await db.mediaBlobObjects.where('projectId').equals(legacyId).first())!
    const oldScope = {projectId: oldBlob.projectId, worldId: oldBlob.worldId, workId: oldBlob.workId}
    const oldAsset = (await db.comicMediaAssets.where('projectId').equals(legacyId).first())!
    await expect(readComicAssetDataUrlV1({scope: oldScope, assetKey: oldAsset.stableKey})).rejects.toThrow(/图片/u)
    expect((await db.mediaBlobObjects.get(oldBlob.id!))?.data).toEqual(bytes.buffer)
  })

  it('旧手工页格即使选片也不能绕过专业生产与 Release 闸门', async () => {
    const item = await fixture(); const created = await createComicPage(item.scope, pageDraft(item.unit.id!))
    expect((await inspectComicQualityV1(item.scope)).canFormalExport).toBe(false)
    for (const initial of created.panels) {
      const asset = await commitUploadedComicAssetV1({ scope: item.scope, data: pngBytes(), panelId: initial.id!, rights: rights('author-upload') })
      let panel = await selectComicMediaAssetV1({ scope: item.scope, assetKey: asset.stableKey, panelId: initial.id!, expectedRevision: initial.revision }) as typeof initial
      panel = await updateComicPanel({ scope: item.scope, panelId: panel.id!, expectedRevision: panel.revision, patch: { status: 'reviewed' } })
      expect(panel.status).toBe('reviewed')
    }
    const page = await updateComicPage({ scope: item.scope, pageId: created.page.id!, expectedRevision: created.page.revision, patch: { status: 'reviewed' } })
    expect((await inspectComicQualityV1(item.scope)).canFormalExport).toBe(false)
    await expect(completeAdaptationProductionV1({ scope: item.scope, expectedRevision: item.root.revision })).rejects.toThrow('旧漫画完稿入口已停用')
    expect(page.status).toBe('reviewed')
    const revised = await updateComicPage({ scope: item.scope, pageId: page.id!, expectedRevision: page.revision, patch: { summary: '作者重新审校' } })
    expect(revised.summary).toBe('作者重新审校')
  })
})
