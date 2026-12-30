import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { LocalizedMessageError } from '../../src/i18n/message-error'
import { MessageContractError } from '../../src/i18n/core'
import { createProseGenerationLocaleService, createProseGenerationTranslator, describeProseLengthPlan, prepareProseGenerationLocale, ProseGenerationError, translateProseGeneration } from '../../src/i18n/prose-generation'
import { PROSE_GENERATION_CATALOGS } from '../../src/i18n/prose-generation-catalogs'
import { buildChapterTaskRequestV2 } from '../../src/lib/ai/adapters/chapter-adapter'
import { appendLanguageOutputConstraint, appendSimplifiedChineseOutputConstraint, SIMPLIFIED_CHINESE_OUTPUT_CONSTRAINT } from '../../src/lib/ai/adapters/prompt-guards'
import { CORE_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds-core'
import { describeTaskLengthPlanV1, parseTaskLengthPlanV1 } from '../../src/lib/ai/author-length-intent'
import { SCENE_EXECUTION_GUIDANCE_V1 } from '../../src/lib/prose/scene-craft'
import { usePromptStore } from '../../src/stores/prompt'
import type { PromptTemplate } from '../../src/lib/types/prompt'
import manifest from '../../src/i18n/catalog-source-hashes.json'
import legacySeeds from '../fixtures/i18n/longform-legacy-seeds-9710b6eba.json'
import baseline from '../fixtures/i18n/chapter-request-legacy-v2.json'

const original=usePromptStore.getState()
const seeds=CORE_PROMPT_SEEDS.filter(seed=>['chapter.content','chapter.continue'].includes(seed.moduleKey))
const digest=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex')
const sourceManifest=()=>({version:1,catalogs:{'domain:prose-generation':structuredClone(manifest.catalogs['domain:prose-generation'])}})
function prepareCase(sample:typeof baseline.cases[number],legacy=false){
 const operation=sample.input.operation
 if(operation!=='generate'&&operation!=='continue')throw new Error('Invalid recorded operation')
 const source=(legacy ? legacySeeds as typeof seeds : seeds).find(seed=>seed.moduleKey===(operation==='continue'?'chapter.continue':'chapter.content'))!
 const template:PromptTemplate=sample.template?{...structuredClone(source),scope:'user',name:sample.template.name,systemPrompt:sample.template.systemPrompt,userPromptTemplate:sample.template.userPromptTemplate,createdAt:1,updatedAt:1}
  :{...structuredClone(source),createdAt:1,updatedAt:1,...(legacy?{modelOverride:{temperature:0,maxTokens:123}}:{})}
 usePromptStore.setState({templates:[template],loaded:true,initializationIssue:null})
 const input:Parameters<typeof buildChapterTaskRequestV2>[0]&{userHint:string;existingContent:string}={...sample.input,operation,lengthPlan:parseTaskLengthPlanV1(sample.input.lengthPlan)}
 return {input,template}
}
beforeEach(()=>{
 vi.stubEnv('DEV',true);window.history.replaceState(null,'','/');setLang('zh-CN')
 vi.stubGlobal('fetch',vi.fn(()=>{throw new Error('NO_MODEL_OR_EXTERNAL_CALLS')}))
})
afterEach(()=>{expect(fetch).not.toHaveBeenCalled();usePromptStore.setState(original,true);setLang('zh-CN');window.history.replaceState(null,'','/');vi.unstubAllGlobals();vi.unstubAllEnvs();vi.restoreAllMocks()})

it('new Chinese starts remove only the historical forced-language guard from all twelve original requests',()=>{
 expect(baseline.cases).toHaveLength(12)
 for(const sample of baseline.cases){
  const {input}=prepareCase(sample,true), request=buildChapterTaskRequestV2({...input,locale:'zh-CN'})
  const neutral=translateProseGeneration('zh-CN','sourceIntegrityConstraint')
  expect(request.messages.some(row=>row.content.includes(SIMPLIFIED_CHINESE_OUTPUT_CONSTRAINT))).toBe(false)
  expect(request.messages.some(row=>row.content.includes(neutral))).toBe(true)
  // The captured historical fixture is immutable. Only the explicitly changed
  // new-start policy is reversed for this comparison; every other byte matches.
  const originalShape={...request,messages:request.messages.map(row=>({...row,content:row.content.replace(neutral,SIMPLIFIED_CHINESE_OUTPUT_CONSTRAINT)}))}
  expect(digest(originalShape),sample.caseId).toBe(sample.sha256)
 }
})

it.each(SUPPORTED_LOCALES)('keeps %s shared descriptions compatible with ten genuine original component/reference/approximate cases',async locale=>{
 await prepareProseGenerationLocale(locale)
 expect(baseline.descriptions).toHaveLength(10)
 for(const original of baseline.descriptions){const plan=parseTaskLengthPlanV1(original.plan),before=structuredClone(plan)
  expect(describeTaskLengthPlanV1(plan),original.caseId).toBe(original.description)
  const description=describeProseLengthPlan(locale,plan)
  if(locale==='zh-CN')expect(description).toBe(original.description);else expect(description).not.toMatch(/\p{Script=Han}/u)
  expect(plan).toEqual(before)
 }
})

it.each(SUPPORTED_LOCALES)('assembles complete fixed %s V2 requests for every recorded operation and frozen length mode',async locale=>{
 await changeLanguage(locale)
 for(const sample of baseline.cases){
  const {input,template}=prepareCase(sample),before=structuredClone(input),source=structuredClone(template)
  const request=buildChapterTaskRequestV2({...input,locale}),text=request.messages.map(row=>row.content).join('\n')
  expect(request.lengthPlan).toEqual(input.lengthPlan);expect(input).toEqual(before);expect(template).toEqual(source)
  expect(text.split(input.gatewayContext)).toHaveLength(2);expect(text.split(input.userHint)).toHaveLength(2)
  if(input.operation==='continue')expect(text.split(input.existingContent)).toHaveLength(2)
  expect(text).toContain(translateProseGeneration(locale,'sourceIntegrityConstraint'))
  expect(text).not.toContain(translateProseGeneration(locale,'languageOutputConstraint'))
  expect(text).toContain(translateProseGeneration(locale,'sceneExecution'))
  expect(text).toContain(describeProseLengthPlan(locale,input.lengthPlan));expect(text).not.toContain('{{')
  if(locale!=='zh-CN')expect(text).not.toMatch(/\p{Script=Han}/u)
  if(!sample.template)expect(request.modelOverride).toBeUndefined()
 }
})

it.each(SUPPORTED_LOCALES)('retains %s author-owned template bytes and sampling without translating their original text',async locale=>{
 await changeLanguage(locale)
 const {input,template}=prepareCase(baseline.cases[0]),authorTemplate:PromptTemplate={...template,scope:'user',name:'AUTHOR_TEMPLATE',systemPrompt:'作者原始系统要求：保留声线。',userPromptTemplate:'AUTHOR_CUSTOM_REQUEST',modelOverride:{temperature:0,maxTokens:123}}
 usePromptStore.setState({templates:[authorTemplate]});const before=structuredClone(authorTemplate)
 const request=buildChapterTaskRequestV2({...input,locale})
 expect(request.messages[0].content).toBe(authorTemplate.systemPrompt);expect(request.modelOverride).toEqual({temperature:0});expect(authorTemplate).toEqual(before)
 expect(request.messages.map(row=>row.content).join('\n')).toContain(translateProseGeneration(locale,'sceneExecution'))
})

it.each(SUPPORTED_LOCALES)('keeps captured %s instructions and original source material after a later display change',async locale=>{
 await changeLanguage(locale)
 const sample=baseline.cases.find(row=>row.caseId==='continue-range')!,{input}=prepareCase(sample)
 const request=buildChapterTaskRequestV2({...input,locale}),saved=structuredClone(request)
 await changeLanguage(locale==='fr'?'de':'fr')
 expect(buildChapterTaskRequestV2({...input,locale})).toEqual(saved);expect(request).toEqual(saved)
 // Source-owned original text is inserted once, never scanned away or retranslated.
 const raw='原始作者资料：{{literal}} {name}',withRaw=buildChapterTaskRequestV2({...input,locale,gatewayContext:raw,userHint:raw,existingContent:raw})
 expect(withRaw.messages.some(row=>row.content.includes(raw))).toBe(true)
 expect(withRaw.lengthPlan).toEqual(input.lengthPlan)
})

it.each(SUPPORTED_LOCALES)('renders %s length descriptions without changing counter versions, control values or source-owned component identifiers',async locale=>{
 await prepareProseGenerationLocale(locale)
 for(const sample of baseline.cases){const plan=parseTaskLengthPlanV1(sample.input.lengthPlan),before=structuredClone(plan),description=describeProseLengthPlan(locale,plan)
  expect(plan).toEqual(before);expect(plan.countingVersion).toBe('non-whitespace-utf16-v1')
  if(locale==='zh-CN')expect(description).toBe(describeTaskLengthPlanV1(plan));else expect(description).not.toMatch(/\p{Script=Han}/u)
 }
 const custom=baseline.cases.find(row=>row.caseId==='generate-custom-no-reference')!,plan=parseTaskLengthPlanV1(custom.input.lengthPlan)
 expect(describeProseLengthPlan(locale,plan)).toContain('AUTHOR_COMPONENT')
})

it('prepares shared foreign instructions atomically, retains Chinese on failure and retries without repeated concurrent loads',async()=>{
 const resources=structuredClone(PROSE_GENERATION_CATALOGS)
 let finish=(pending:Record<LangCode,unknown>):void=>{throw new Error(`UNREADY_RESOLVER: ${Object.keys(pending).length}`)}
 const gate=new Promise<Record<LangCode,unknown>>(resolve=>{finish=resolve}),load=vi.fn().mockReturnValueOnce(gate).mockResolvedValueOnce(resources)
 const service=createProseGenerationLocaleService(resources['zh-CN'],sourceManifest(),load)
 expect(service.translate('zh-CN','planPriority')).toBe(resources['zh-CN'].planPriority)
 expect(()=>service.translate('en','planPriority')).toThrow(LocalizedMessageError)
 const en=service.prepare('en'),fr=service.prepare('fr');expect(load).toHaveBeenCalledOnce()
 const broken=structuredClone(resources) as Record<LangCode,unknown>;(broken.en as Record<string,unknown>).planPriority=undefined
 const rejected=Promise.allSettled([en,fr]);finish(broken);expect((await rejected).every(result=>result.status==='rejected')).toBe(true)
 expect(service.translate('zh-CN','planPriority')).toBe(resources['zh-CN'].planPriority);expect(()=>service.translate('fr','planPriority')).toThrow(LocalizedMessageError)
 await service.prepare('en');expect(load).toHaveBeenCalledTimes(2);expect(service.translate('fr','planPriority')).toBe(resources.fr.planPriority)
 await service.prepare('de');expect(load).toHaveBeenCalledTimes(2)
 await expect(service.prepare('invalid' as never)).rejects.toBeInstanceOf(MessageContractError)
})

it('rejects untranslated or version-stale lazy instructions before making any foreign dictionary usable',async()=>{
 for(const mode of ['untranslated','version','source']){
  const resources=structuredClone(PROSE_GENERATION_CATALOGS),proof=sourceManifest()
  if(mode==='untranslated')resources.es.sceneExecution+=' 残留中文'
  if(mode==='version')proof.catalogs['domain:prose-generation'].translationSourceHashes.it='0'.repeat(64)
  if(mode==='source')resources['zh-CN'].sceneExecution+=' SOURCE_CHANGED'
  const service=createProseGenerationLocaleService(PROSE_GENERATION_CATALOGS['zh-CN'],proof,async()=>resources)
  await expect(service.prepare('es')).rejects.toBeInstanceOf(LocalizedMessageError)
  expect(()=>service.translate('es','sceneExecution')).toThrow(LocalizedMessageError)
  expect(service.translate('zh-CN','sceneExecution')).toBe(SCENE_EXECUTION_GUIDANCE_V1)
 }
})

it('keeps the original scene execution and Chinese output guard as exact source values and legacy append behavior',()=>{
 expect(SCENE_EXECUTION_GUIDANCE_V1).toBe(PROSE_GENERATION_CATALOGS['zh-CN'].sceneExecution)
 expect(SIMPLIFIED_CHINESE_OUTPUT_CONSTRAINT).toBe(PROSE_GENERATION_CATALOGS['zh-CN'].languageOutputConstraint)
 const messages=[{role:'system' as const,content:'AUTHOR_SYSTEM'},{role:'user' as const,content:'AUTHOR_INPUT'}],before=structuredClone(messages)
 expect(appendSimplifiedChineseOutputConstraint(messages)[messages.length - 1].content).toContain(SIMPLIFIED_CHINESE_OUTPUT_CONSTRAINT)
 expect(appendLanguageOutputConstraint(messages,'zh-CN')[messages.length - 1].content).not.toContain(SIMPLIFIED_CHINESE_OUTPUT_CONSTRAINT);expect(messages).toEqual(before)
 expect(appendLanguageOutputConstraint([messages[0]],'en')).toEqual([messages[0]])
})

it('blocks stale foreign instruction versions without coupling original Chinese rendering to foreign readiness',()=>{
 const catalogs=structuredClone(PROSE_GENERATION_CATALOGS),proof=sourceManifest();proof.catalogs['domain:prose-generation'].translationSourceHashes.fr='0'.repeat(64)
 const render=createProseGenerationTranslator(catalogs,proof)
 expect(render('zh-CN','planPriority')).toBe(catalogs['zh-CN'].planPriority)
 expect(()=>render('fr','planPriority')).toThrow(LocalizedMessageError)
 const changed=structuredClone(PROSE_GENERATION_CATALOGS);changed['zh-CN'].planPriority+=' SOURCE_CHANGED'
 expect(()=>createProseGenerationTranslator(changed,sourceManifest())('en','planPriority')).toThrow(LocalizedMessageError)
 const missing=structuredClone(PROSE_GENERATION_CATALOGS) as Record<LangCode,unknown>;(missing.en as Record<string,unknown>).planPriority=undefined
 expect(()=>createProseGenerationTranslator(missing,sourceManifest())('en','planPriority')).toThrow(MessageContractError)
})

it.each(SUPPORTED_LOCALES)('blocks invalid %s length contracts with a stable failure identity and no request mutation',async locale=>{
 await prepareProseGenerationLocale(locale)
 const {input}=prepareCase(baseline.cases[0]),before=structuredClone(input)
 expect(()=>buildChapterTaskRequestV2({...input,operation:'continue',locale})).toThrow(ProseGenerationError)
 try{buildChapterTaskRequestV2({...input,operation:'continue',locale})}catch(cause){expect(cause).toMatchObject({key:'planMismatch',message:translateProseGeneration(locale,'planMismatch')})}
 expect(()=>buildChapterTaskRequestV2({...input,locale,lengthPlan:{...input.lengthPlan,version:2} as never})).toThrow(translateProseGeneration(locale,'planInvalid'))
 expect(input).toEqual(before)
})

it('guards the migrated V2/helper scopes against runtime Han and captures each editor locale before saving can await',()=>{
 const hits=(node:ts.Node,result:string[]=[])=>{if((ts.isStringLiteralLike(node)||ts.isJsxText(node)||ts.isTemplateHead(node)||ts.isTemplateMiddle(node)||ts.isTemplateTail(node))&&/\p{Script=Han}/u.test(node.text))result.push(node.text);ts.forEachChild(node,child=>hits(child,result));return result}
 const adapter=ts.createSourceFile('chapter-adapter.ts',readFileSync('src/lib/ai/adapters/chapter-adapter.ts','utf8'),ts.ScriptTarget.Latest,true)
 const names=['buildChapterTaskRequestV2','deliverAuthorHint','deliverRequiredGatewayContext'];const found:string[]=[]
 ts.forEachChild(adapter,node=>{if(ts.isFunctionDeclaration(node)&&node.name&&names.includes(node.name.text)){found.push(node.name.text);expect(hits(node)).toEqual([])}});expect(found.sort()).toEqual(names.sort())
 for(const path of ['src/i18n/prose-generation.ts','src/lib/ai/adapters/prompt-guards.ts'])expect(hits(ts.createSourceFile(path,readFileSync(path,'utf8'),ts.ScriptTarget.Latest,true))).toEqual([])
 const editor=ts.createSourceFile('ChapterEditor.tsx',readFileSync('src/components/editor/ChapterEditor.tsx','utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),seen:string[]=[]
 const visit=(node:ts.Node)=>{if(ts.isVariableDeclaration(node)&&ts.isIdentifier(node.name)&&['handleGenerate','handleContinue'].includes(node.name.text)){
  const source=node.getText(editor);seen.push(node.name.text);expect(source.indexOf('const locale = getLang()')).toBeGreaterThan(0);expect(source.indexOf('const locale = getLang()')).toBeLessThan(source.indexOf('await '));expect(source).toMatch(/operation: '(?:generate|continue)', locale, lengthPlan/)
 }ts.forEachChild(node,visit)};visit(editor);expect(seen.sort()).toEqual(['handleContinue','handleGenerate'])
})
