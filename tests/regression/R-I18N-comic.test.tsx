import imageLegacy from '../fixtures/i18n/comic-legacy-image-prompts-v1.json'
import { COMIC_IMAGE_MESSAGES, comicImageTextV1 } from '../../src/i18n/comic-image'
import { compileComicPanelImagePromptV2, compileComicSubjectReferencePromptV2 } from '../../src/lib/comic/media-service'
import { act } from 'react'
import { createRoot,type Root } from 'react-dom/client'
import { afterEach,beforeEach,expect,it,vi } from 'vitest'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareComicGenerationLocaleV1 } from '../../src/i18n/comic-generation'
import { comicProfessionalInstructionV1,generateComicProfessionalCandidateV1,adoptComicProfessionalCandidateV1,readPendingComicProfessionalCandidateV1,type ComicProfessionalStageV1 } from '../../src/lib/comic/durable-production'
import { defaultComicTargetSpec } from '../../src/lib/comic/authoring'
import ComicFields from '../../src/components/comic/ComicFields'
import ComicGalleryItem from '../../src/components/comic/ComicGalleryItem'
import { projectCopyTranslator } from '../../src/i18n/project-copy'
import { COMIC_UI_MESSAGES } from '../../src/i18n/comic-ui'
import { COMIC_DIAGNOSTICS } from '../../src/i18n/comic-diagnostics'
import { validateMessageCatalogs } from '../../src/i18n/core'
import { createWorkspace } from '../../src/lib/workspace/create-workspace'
import { createAdaptation,listActiveSourceUnits } from '../../src/lib/adaptation/source-manifest'
import { db } from '../../src/lib/db/schema'
import legacy from '../fixtures/i18n/comic-legacy-instructions-v1.json'

Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true})
let host:HTMLDivElement,root:Root
const oldUrl=location.href
beforeEach(async()=>{vi.stubEnv('DEV',true);history.replaceState(null,'','/');setLang('zh-CN');await db.delete();await db.open();host=document.createElement('div');document.body.append(host);root=createRoot(host);vi.stubGlobal('fetch',vi.fn(async()=>{throw Error('UNEXPECTED_COMIC_NETWORK')}))})
afterEach(async()=>{await act(async()=>root.unmount());host.remove();db.close();expect(fetch).not.toHaveBeenCalled();setLang('zh-CN');history.replaceState(null,'',oldUrl);vi.unstubAllEnvs();vi.unstubAllGlobals();vi.restoreAllMocks()})
it('switches selected and unselected gallery captions in place without changing their assets', async () => {
  const quality = { width: 800, height: 600 }
  const first = { stableKey: 'asset-1', origin: 'generated', quality } as const
  const second = { stableKey: 'asset-2', origin: 'uploaded', quality } as const
  const alt = '原图 {name} / photo'
  await act(async () => root.render(<div className="comic-gallery">
    <ComicGalleryItem asset={first} selectedKey={first.stableKey} preview={<img alt={alt} />}>{null}</ComicGalleryItem>
    <ComicGalleryItem asset={second} selectedKey={first.stableKey} preview={null}>{null}</ComicGalleryItem>
  </div>))
  const preview = host.querySelector('img')
  for (const locale of SUPPORTED_LOCALES) {
    await act(async () => { await changeLanguage(locale) })
    expect(host.querySelectorAll('.comic-selected')).toHaveLength(1)
    expect(host.querySelector('article.selected .comic-selected')?.textContent).toBe(
      projectCopyTranslator(locale).text('/source_207bcdeeecf9afa63e37a280'))
    expect(Array.from(host.querySelectorAll('small'), item => item.textContent)).toEqual([
      COMIC_UI_MESSAGES[locale].assetGenerated + ' · 800×600',
      COMIC_UI_MESSAGES[locale].assetUploaded + ' · 800×600',
    ])
    if (locale !== 'zh-CN') expect(host.textContent).not.toMatch(/\p{Script=Han}|\/source_/u)
    expect(host.querySelector('img')).toBe(preview)
    expect(preview?.alt).toBe(alt)
  }
}, 25_000)

it('retains every byte of all twelve independently captured legacy instructions',()=>{
  for(const[stage,text]of Object.entries(legacy.instructions))expect(comicProfessionalInstructionV1(stage as ComicProfessionalStageV1)).toBe(text)
})
it('all UI and finite diagnostic catalogs preserve the exact closed message and slot contracts',()=>{
  expect(validateMessageCatalogs(COMIC_UI_MESSAGES,SUPPORTED_LOCALES)).toEqual([])
  expect(validateMessageCatalogs(COMIC_DIAGNOSTICS,SUPPORTED_LOCALES)).toEqual([])
})
it.each(SUPPORTED_LOCALES)('%s: every complete native stage retains protocol constraints',async locale=>{
  await prepareComicGenerationLocaleV1(locale)
  for(const stage of Object.keys(legacy.instructions)){
    const text=comicProfessionalInstructionV1(stage as ComicProfessionalStageV1,locale)
    if(locale!=='zh-CN')expect(text).not.toMatch(/\p{Script=Han}/u)
    if(legacy.instructions[stage as keyof typeof legacy.instructions].includes('JSON'))expect(text).toContain('JSON')
    else expect(text).toContain('stableKey')
    if(['image-request','targeted-repair'].includes(stage))for(const token of ['no text','no speech balloons','no watermark'])expect(text.toLowerCase()).toContain(token)
  }
})
it.each(SUPPORTED_LOCALES)('%s: editable fields translate while preserving exact author leaves and stored enums',async locale=>{
  const value={narrativeFunction:'develop',visualAction:'作者原文 {literal}',sourceUnitKeys:['source.original'],label:'Author label'},changed=vi.fn()
  await act(async()=>{await changeLanguage(locale);root.render(<ComicFields value={value} onChange={changed} options={{sourceUnitKeys:[{value:'source.original',label:'Original source'}]}}/>)})
  if(locale!=='zh-CN')expect(host.textContent!.split(value.visualAction).join('')).not.toMatch(/\p{Script=Han}/u)
  expect(host.querySelector<HTMLTextAreaElement>('textarea')?.value).toBe(value.visualAction)
  expect(host.querySelector<HTMLSelectElement>('select')?.value).toBe('develop');expect(changed).not.toHaveBeenCalled()
})
it.each(SUPPORTED_LOCALES)('%s: actual source analysis, bounded repair and cold author adoption keep native wrappers and original data',async locale=>{
  const source=await createWorkspace({name:'The Courier',description:'A courier waits for a late train.',genres:[],status:'drafting',targetWordCount:5000},{kind:'novel',novelProfile:'short',locale})
  const chapter=(await db.chapters.where('projectId').equals(source.scope.projectId).sortBy('order'))[0]
  const original='<p>A courier waits for a late train.</p>'
  await db.chapters.update(chapter.id!,{content:original})
  const created=await createAdaptation({sourceScope:source.scope,sourceWorkId:source.scope.workId,title:'The Courier Comic',sourceSelection:{mode:'entire-work'},medium:'comic',targetSpec:defaultComicTargetSpec(locale)})
  const unit=(await listActiveSourceUnits(created.adaptation.id!)).find(u=>u.sourceKind==='chapter')!,requests:string[]=[]
  const payload=[{stableKey:'fact.wait',kind:'event',statement:'A courier waits.',subjectKeys:[],sourceUnitKeys:[unit.sourceUnitKey],confidence:1}]
  const generated=await generateComicProfessionalCandidateV1({scope:created.scope,adaptationProjectId:created.adaptation.id!,stage:'source-analysis',locale,sourceUnitKeys:[unit.sourceUnitKey],runAI:async messages=>{
    const text=messages.map(m=>m.content).join('\n');if(locale!=='zh-CN')expect(text,text.match(/.{0,40}\p{Script=Han}.{0,40}/gu)?.join('\n')).not.toMatch(/\p{Script=Han}/u)
    requests.push(text);return requests.length===1?'not JSON':JSON.stringify(payload)
  }})
  expect(requests).toHaveLength(2)
  const frozen=JSON.stringify(generated.candidate)
  await changeLanguage(locale==='fr'?'de':'fr');db.close();await db.open()
  expect((await readPendingComicProfessionalCandidateV1(created.scope))?.candidate).toEqual(JSON.parse(frozen))
  await adoptComicProfessionalCandidateV1({scope:created.scope,runId:generated.snapshot.run.id})
  expect((await db.adaptationSourceFacts.where('adaptationProjectId').equals(created.adaptation.id!).toArray())[0].statement).toBe('A courier waits.')
  expect((await db.chapters.get(chapter.id!))?.content).toBe(original)
},30000)

it('preserves all five independently captured original full image prompts',()=>{
  for(const item of imageLegacy.cases){const input=item.input as any;expect(item.kind==='panel'?compileComicPanelImagePromptV2(input):compileComicSubjectReferencePromptV2(input.root,input.subject)).toBe(item.output)}
})
it.each(SUPPORTED_LOCALES)('%s: full image directions are native and retain exact author leaves and image constraints',locale=>{
  expect(validateMessageCatalogs(COMIC_IMAGE_MESSAGES,SUPPORTED_LOCALES)).toEqual([])
  for(const [key,value] of Object.entries(COMIC_IMAGE_MESSAGES.en))if(locale!=='en'&&value.length>40)expect(COMIC_IMAGE_MESSAGES[locale][key as keyof typeof COMIC_IMAGE_MESSAGES.en]).not.toBe(value)
  for(const item of imageLegacy.cases){const input=item.input as any,output=item.kind==='panel'?compileComicPanelImagePromptV2({...input,locale}):compileComicSubjectReferencePromptV2(input.root,input.subject,locale);expect(output).toContain(comicImageTextV1(locale,item.kind==='panel'?'msg_054dc42203':'msg_caafd15b35'));expect(output).toContain('Original style 作者文风');for(const token of ['no text','no speech balloons','no watermark'])expect(output.toLowerCase()).toContain(token);if(item.kind==='panel'){expect(output).toContain(input.panel.moment);expect(output).toContain(input.panel.visualPrompt)}else expect(output).toContain(input.subject.design.description)}
})
