import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { getLang, setLang, changeLanguage } from '../../src/i18n'
import { comicDiagnosticTextV1 } from '../../src/i18n/comic-diagnostics'
import { db } from '../../src/lib/db/schema'
import { createWorkspace } from '../../src/lib/workspace/create-workspace'
import { createAdaptation, listActiveSourceUnits } from '../../src/lib/adaptation/source-manifest'
import { reopenAdaptationProductionV1 } from '../../src/lib/adaptation/completion'
import { defaultComicTargetSpec } from '../../src/lib/comic/authoring'
import { generateComicProfessionalCandidateV1, adoptComicProfessionalCandidateV1, readPendingComicProfessionalCandidateV1, type ComicProfessionalStageV1 } from '../../src/lib/comic/durable-production'
import { startComicProductionV1 } from '../../src/lib/comic/production'
import { commitUploadedComicAssetV1, selectComicMediaAssetV1 } from '../../src/lib/comic/media-service'
import { publishComicReleaseV1, readComicReleaseManifestV1 } from '../../src/lib/comic/release'
import { readComicReleaseBookV1 } from '../../src/lib/comic/release-book'
import { inspectComicQualityV1 } from '../../src/lib/comic/qa'
import { renderComicPageSvgV1, renderComicStoryboardTextV1 } from '../../src/lib/comic/renderers'
import { exportProjectJSON, importProjectJSON } from '../../src/lib/export/json-export'
import type { ComicProfessionalPayloadV1 } from '../../src/lib/comic/durable-production'
import type { MediaRightsV1 } from '../../src/lib/types'
import { encodeFixtureRasterV1, installRasterDecoderForVitestV1 } from '../helpers/raster-decoder-vitest'

installRasterDecoderForVitestV1()
const oldUrl=location.href
beforeEach(async()=>{vi.stubEnv('DEV',true);history.replaceState(null,'','/?i18nPreview=1');await db.delete();await db.open();vi.stubGlobal('fetch',vi.fn(async()=>{throw Error('UNEXPECTED_COMIC_NETWORK')}))})
afterEach(()=>{db.close();expect(fetch).not.toHaveBeenCalled();setLang('zh-CN');history.replaceState(null,'',oldUrl);vi.unstubAllGlobals();vi.unstubAllEnvs()})

it.each(SUPPORTED_LOCALES)('%s: all twelve actual durable stages, cold adoption, repair, native exports and immutable backup round trip',async locale=>{
  await changeLanguage(locale)
  const source=await createWorkspace({name:'The Last Ticket',description:'A courier stays at the station.',genres:[],status:'drafting',targetWordCount:5000},{kind:'novel',novelProfile:'short',locale})
  const chapter=(await db.chapters.where('projectId').equals(source.scope.projectId).sortBy('order'))[0]
  const original='<p>A courier arrives at the old station. At dawn she leaves her ticket and stays.</p>'
  await db.chapters.update(chapter.id!,{content:original})
  const spec={...defaultComicTargetSpec(locale),chapterCount:1,targetPagesPerChapter:1,imageCapabilityRequirement:{...defaultComicTargetSpec(locale).imageCapabilityRequirement,referenceImage:false}}
  const item=await createAdaptation({sourceScope:source.scope,sourceWorkId:source.scope.workId,title:'The Last Ticket Comic',sourceSelection:{mode:'entire-work'},medium:'comic',targetSpec:spec})
  const unit=(await listActiveSourceUnits(item.adaptation.id!)).find(row=>row.sourceKind==='chapter')!,refs=[unit.sourceUnitKey]
  const calls:ComicProfessionalStageV1[]=[],stages=new Set<ComicProfessionalStageV1>()
  async function step(stage:ComicProfessionalStageV1,payload:unknown,options:{targetPageKeys?:string[];targetPanelKeys?:string[];targetIssueKeys?:string[];repair?:boolean;crash?:boolean;authorVisualInspectionConfirmed?:boolean}={}){
    let n=0
    const generated=await generateComicProfessionalCandidateV1({scope:item.scope,adaptationProjectId:item.adaptation.id!,stage,locale,sourceUnitKeys:refs,...options,runAI:async messages=>{
      n++;calls.push(stage);const text=messages.map(m=>m.content).join('\n');if(locale!=='zh-CN')expect(text,text.match(/.{0,30}\p{Script=Han}.{0,30}/gu)?.join('\n')).not.toMatch(/\p{Script=Han}/u)
      return options.repair&&n===1?'invalid protocol':JSON.stringify(payload)
    }})
    stages.add(stage);expect(n).toBe(options.repair?2:1);expect(generated.candidate.locale).toBe(locale)
    const frozen=structuredClone(generated.candidate)
    await changeLanguage(locale==='fr'?'de':'fr');db.close();await db.open()
    expect((await readPendingComicProfessionalCandidateV1(item.scope))?.candidate).toEqual(frozen)
    if(options.crash){await expect(adoptComicProfessionalCandidateV1({scope:item.scope,runId:generated.snapshot.run.id,onDurableBoundary:boundary=>{if(boundary==='adoption.started')throw Error('test-cold-adoption')}})).rejects.toThrow('test-cold-adoption');db.close();await db.open()}
    const result=await adoptComicProfessionalCandidateV1({scope:item.scope,runId:generated.snapshot.run.id,authorVisualInspectionConfirmed:options.authorVisualInspectionConfirmed})
    expect(result.snapshot.projection.state).toBe('completed');expect(await readPendingComicProfessionalCandidateV1(item.scope)).toBeNull();await changeLanguage(locale)
    return generated.candidate.payload as ComicProfessionalPayloadV1
  }
  await step('source-analysis',[{stableKey:'fact.arrival',kind:'event',statement:'The courier arrives.',subjectKeys:['courier'],sourceUnitKeys:refs,confidence:1},{stableKey:'fact.choice',kind:'character-state',statement:'The courier decides to stay.',subjectKeys:['courier'],sourceUnitKeys:refs,confidence:1}],{repair:true})
  await step('causal-graph',[{stableKey:'edge.choice',fromFactKey:'fact.arrival',toFactKey:'fact.choice',relation:'enables',rationale:'Arrival makes the decision possible.',sourceUnitKeys:refs}])
  await step('adaptation-brief',{version:1,coreTheme:'Choice and cost',dominantEmotion:'Restraint',mustKeep:['The final choice'],mayCut:[],mayMerge:[],mayReorder:[],allowedAdditions:[],audience:'General readers',rating:'PG-13',targetScale:'One page',narrativePerspective:'The courier',timeBudget:'',costLimit:'',deviationNotes:'',unresolvedQuestions:[],assumptions:[]})
  await step('decision-pass',[{stableKey:'decision.keep',action:'keep',sourceFactKeys:['fact.arrival','fact.choice'],targetKeys:['beat.choice'],rationale:'Keep the causal decision.'}])
  await step('script-adaptation',[{stableKey:'beat.choice',sectionKey:'chapter.one',chapterNumber:1,order:0,narrativeFunction:'turn',visualAction:'The courier lays the ticket beside the clock.',dialogueIntent:'Silence',emotion:'Resolve',causalFactKeys:['fact.arrival','fact.choice'],decisionKeys:['decision.keep'],sourceUnitKeys:refs,estimatedPanels:1}])
  await step('page-rhythm',[{stableKey:'plan.one',chapterNumber:1,pageNumber:1,order:0,goal:'Show the decision.',beatKeys:['beat.choice'],endReveal:'The ticket stays behind.',pageTurn:'none',expectedPanelCount:1,textBudget:80}],{crash:true})
  let root=(await db.adaptationProjects.get(item.adaptation.id!))!
  expect(root.plan?.sections[0].title).toBe(comicDiagnosticTextV1(locale,'msg_548f02eaf5',{p0:1}))
  const lettering=[{id:'caption.original',kind:'caption',text:"Ça brûle. Straße. L’ultima notte. ¡Sigo aquí!",frame:{x:.1,y:.1,width:.8,height:.15},direction:'horizontal',fontFamily:'storyforge-sans',fontSize:20,textColor:'#111111',fillColor:'#ffffff',strokeColor:'#111111',strokeWidth:1,tail:null,zIndex:1}]
  await step('panel-plan',[{pagePlanKey:'plan.one',stableKey:'panel.one',order:0,nextPanelKey:null,frame:{x:0,y:0,width:1,height:1},narrativeFunction:'turn',moment:'The courier puts down the ticket.',shot:{size:'wide',angle:'eye-level',movement:'static',composition:'Clock and hand in one frame'},subjectStates:[{subjectKey:'courier',costume:'A dark coat',condition:'Wet',props:['ticket'],position:'Beside the clock'}],protectedAreas:[],continuityRefs:[{subjectKey:'courier',note:'Keep the dark coat.'}],lettering,sourceUnitKeys:refs}])
  await step('visual-bible',{global:{version:1,artDirection:'Restrained ink',linework:'Confident strokes',palette:['#223344'],lighting:'Dawn',periodAndMaterials:'A contemporary station',cameraLanguage:['Still frames'],prohibitedDepictions:['Lettering in generated art']},subjects:[{stableKey:'courier',kind:'character',label:'The courier',design:{description:'A young courier',silhouette:'A narrow coat',facialFeatures:'Straight brows',hairAndCostume:'Short hair and dark coat',palette:['#223344'],materials:['Wool'],distinguishingMarks:['A brass ticket clip'],prohibitedChanges:['Hair length']},sourceUnitKeys:refs}]})
  const page=(await db.comicPages.where('adaptationProjectId').equals(root.id!).first())!
  let panel=(await db.comicPanels.where('pageId').equals(page.id!).first())!
  const imageRequest=()=>({panelKey:panel.stableKey,expectedPanelRevision:panel.revision,visualPrompt:'A courier beside a clock; no text, no speech balloons, no watermark',negativePrompt:'no text, no speech balloons, no watermark',referenceSubjectKeys:['courier'],protectedAreas:[]})
  await step('image-request',imageRequest(),{targetPanelKeys:[panel.stableKey]})
  root=(await db.adaptationProjects.get(root.id!))!;await startComicProductionV1({scope:item.scope,expectedAdaptationRevision:root.revision})
  const rights:MediaRightsV1={version:1,source:'author-upload',commercialUse:'allowed',redistribution:'allowed',attribution:'',declaration:'Synthetic test pixels owned by the fixture.',declaredAt:Date.now()}
  async function upload(color:string){panel=(await db.comicPanels.get(panel.id!))!;const asset=await commitUploadedComicAssetV1({scope:item.scope,panelId:panel.id!,data:encodeFixtureRasterV1(1024,1536,'image/png',color),rights});panel=await selectComicMediaAssetV1({scope:item.scope,assetKey:asset.stableKey,panelId:panel.id!,expectedRevision:panel.revision}) as typeof panel;return asset}
  let asset=await upload('#223344')
  await step('visual-continuity-review',[{stableKey:'issue.light',category:'continuity',severity:'minor',pageKey:page.stableKey,panelKey:panel.stableKey,subjectKey:'courier',assetKey:asset.stableKey,evidence:'Synthetic selected image metadata.',problem:'Light direction needs an author review.',suggestion:'Use a consistent dawn direction.',sourceUnitKeys:refs}],{targetPageKeys:[page.stableKey],authorVisualInspectionConfirmed:true})
  panel=(await db.comicPanels.get(panel.id!))!
  await step('targeted-repair',{...imageRequest(),issueKeys:['issue.light'],preserveSubjectKeys:['courier'],repairMode:'full-regenerate'},{targetPanelKeys:[panel.stableKey],targetIssueKeys:['issue.light']})
  asset=await upload('#334455')
  await step('visual-continuity-review',[],{targetPageKeys:[page.stableKey],authorVisualInspectionConfirmed:true})
  await step('page-review',[],{targetPageKeys:[page.stableKey]})
  expect(stages.size).toBe(12);expect(calls.length).toBe(14)
  const quality=await inspectComicQualityV1(item.scope);expect(quality.canVisualRelease,JSON.stringify(quality.issues)).toBe(true)
  root=(await db.adaptationProjects.get(root.id!))!
  const storyboard=await publishComicReleaseV1({scope:item.scope,expectedAdaptationRevision:root.revision,tier:'storyboard',locale})
  await reopenAdaptationProductionV1({scope:item.scope,expectedRevision:(await db.adaptationProjects.get(root.id!))!.revision})
  const visual=await publishComicReleaseV1({scope:item.scope,expectedAdaptationRevision:(await db.adaptationProjects.get(root.id!))!.revision,tier:'visual',locale})
  const immutable=await readComicReleaseManifestV1(item.scope,visual.id)
  expect(storyboard.label).toContain(comicDiagnosticTextV1(locale,'msg_d0c1f84a72'));expect(visual.label).toContain(comicDiagnosticTextV1(locale,'msg_07d87292af'))
  const frozen=await readComicReleaseBookV1(item.scope,visual.id)
  const raw=JSON.stringify(frozen.manifest)
  for(const selected of SUPPORTED_LOCALES){await changeLanguage(selected);const book={...frozen.book,locale:selected},text=renderComicStoryboardTextV1(book),svg=renderComicPageSvgV1({...book.pages[0],targetSpec:book.targetSpec,mode:frozen.mode,locale:selected});expect(text).toContain(lettering[0].text);expect(svg).toContain('Ça brûle.');if(selected!=='zh-CN'){expect(text.split(comicDiagnosticTextV1(locale,'msg_ad7a8a95d2')).join('')).not.toMatch(/\p{Script=Han}/u);expect(svg).not.toMatch(/\p{Script=Han}/u)}expect(JSON.stringify((await readComicReleaseBookV1(item.scope,visual.id)).manifest)).toBe(raw)}
  expect(getLang()).toBe('es')
  const backup=await exportProjectJSON(item.scope.projectId),imported=await importProjectJSON(structuredClone(backup))
  const releases=await db.creationReleases.where('projectId').equals(imported).toArray();expect(releases.map(row=>row.contentHash)).toContain(visual.contentHash)
  expect((await db.chapters.get(chapter.id!))?.content).toBe(original)
  expect(await readComicReleaseManifestV1(item.scope,visual.id)).toEqual(immutable)
},60000)
