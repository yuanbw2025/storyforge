import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { resolveBuiltinPrompt } from '../../src/i18n/builtin-prompts'
import { SYSTEM_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds'
import { builtinPromptContentHash } from '../../src/lib/ai/builtin-prompt-content'
import { assertPromptTranslation, parsePromptResource } from '../../src/i18n/prompt-contract.mjs'
import { renderPrompt } from '../../src/lib/ai/prompt-engine'
import { assembleBoundPrompt } from '../../src/lib/ai/prompt-variable-bindings'
import { encodePromptTemplateExchange, decodePromptTemplateExchange } from '../../src/lib/ai/prompt-template-exchange'
import { db } from '../../src/lib/db/schema'
import { usePromptStore } from '../../src/stores/prompt'
import type { PromptTemplate } from '../../src/lib/types/prompt'
import catalog from '../../src/i18n/prompts/catalog.json'
import en from '../../src/i18n/prompts/en.json'
import fr from '../../src/i18n/prompts/fr.json'
import de from '../../src/i18n/prompts/de.json'
import itLocale from '../../src/i18n/prompts/it.json'
import es from '../../src/i18n/prompts/es.json'

// This suite verifies complete template/binding resources. Product adapters add
// their own frozen context/length/scene/author instructions, verified separately.
const assets=['SF-CORE-chapter.content','SF-CORE-chapter.continue']
const sources=SYSTEM_PROMPT_SEEDS.filter(seed=>assets.includes(seed.assetId))
const resources={en,fr,de,it:itLocale,es}
const context={chapterTitle:'AUTHOR_TITLE',chapterSummary:'AUTHOR_OUTLINE',worldContext:'AUTHOR_WORLD',characters:'AUTHOR_CHARACTERS',previousChapterEnding:'AUTHOR_PREVIOUS_ENDING',worldRulesContext:'AUTHOR_WORLD_RULES',existingContent:'AUTHOR_EXISTING_DRAFT',userHint:'AUTHOR_REQUIREMENTS'}
let originals:PromptTemplate[]
beforeEach(async()=>{
 vi.stubEnv('DEV',true);window.history.replaceState(null,'','/?i18nPreview=1');setLang('zh-CN')
 vi.stubGlobal('fetch',vi.fn(()=>{throw new Error('NO_MODEL_OR_EXTERNAL_CALLS')}))
 await db.delete();await db.open()
 originals=sources.map((seed,index)=>({...structuredClone(seed),id:index+1,createdAt:1,updatedAt:1}))
 await db.promptTemplates.bulkAdd(originals);usePromptStore.setState({templates:originals,loaded:true,initializationIssue:null})
})
afterEach(()=>{expect(fetch).not.toHaveBeenCalled();db.close();setLang('zh-CN');window.history.replaceState(null,'','/');vi.unstubAllGlobals();vi.unstubAllEnvs();vi.restoreAllMocks()})

it.each(SUPPORTED_LOCALES)('assembles both complete %s chapter templates with author material and every optional branch',async locale=>{
 await changeLanguage(locale);expect(sources).toHaveLength(2)
 for(const original of originals){
  const template=usePromptStore.getState().getActive(original.moduleKey,locale)
  expect(template).toMatchObject({id:original.id,assetId:original.assetId,scope:'system',isActive:original.isActive,continuityMode:'required',variables:original.variables})
  const bound=await assembleBoundPrompt({template,locale,workflowValues:context,userHint:context.userHint})
  expect(bound.missingScopes).toEqual([]);expect(bound.missingVariables).toEqual([])
  const messages=bound.messages.map(row=>row.content).join('\n')
  for(const variable of original.variables)expect(messages).toContain(context[variable as keyof typeof context])
  expect(messages).not.toContain('{{');if(locale!=='zh-CN')expect(messages).not.toMatch(/\p{Script=Han}/u)
  else expect(template).toEqual(original)
  const bare=renderPrompt(template,{...context,userHint:'',worldRulesContext:''},{locale,parameterValues:{tone:'',pace:'',chapterLength:'',continueLength:''}}).messages.map(row=>row.content).join('\n')
  expect(bare).not.toContain('AUTHOR_REQUIREMENTS');expect(bare).not.toContain('AUTHOR_WORLD_RULES');expect(bare).not.toContain('{{')
  if(locale!=='zh-CN')expect(bare).not.toMatch(/\p{Script=Han}/u)
 }
 expect(await db.promptTemplates.toArray()).toEqual(originals)
})

it.each(SUPPORTED_LOCALES)('renders all four stock %s tone/pace definitions and numeric length without renaming stored values',async locale=>{
 await changeLanguage(locale)
 for(const original of originals){
  const template=resolveBuiltinPrompt(original,locale)
  expect(template.parameters).toHaveLength(3)
  for(const [index,parameter] of template.parameters!.entries()){
   const source=original.parameters![index]
   expect(parameter.options).toEqual(source.options);expect(parameter.default).toBe(source.default);expect(parameter.optional).toBe(source.optional)
   expect(parameter.type).toBe(source.type);expect(parameter.min).toBe(source.min);expect(parameter.max).toBe(source.max);expect(parameter.maxFromModelOutput).toBe(source.maxFromModelOutput)
   for(const option of parameter.type==='select'?parameter.options!:[1234]){
    const values={[parameter.key]:option},before=structuredClone(values)
    const text=renderPrompt(template,context,{locale,parameterValues:values}).messages.map(row=>row.content).join('\n')
    expect(text).toContain(parameter.type==='select'?(parameter.optionLabels?.[option]??String(option)):'1234')
    expect(text).not.toContain('{{');if(locale!=='zh-CN')expect(text).not.toMatch(/\p{Script=Han}/u)
    expect(values).toEqual(before)
   }
  }
 }
 expect(await db.promptTemplates.toArray()).toEqual(originals)
})

it.each(SUPPORTED_LOCALES)('preserves %s chapter clones/exchange snapshots across later display changes',async locale=>{
 await changeLanguage(locale)
 for(const original of originals){
  const translated=resolveBuiltinPrompt(original,locale),id=await usePromptStore.getState().cloneTemplate(original.id!,'AUTHOR_COPY'),copy=(await db.promptTemplates.get(id))!
  expect(copy).toMatchObject({scope:'user',isActive:false,parentId:original.id,systemPrompt:translated.systemPrompt,userPromptTemplate:translated.userPromptTemplate,parameters:translated.parameters})
  const decoded=decodePromptTemplateExchange(encodePromptTemplateExchange([copy]))[0]
  expect(decoded.parameters).toEqual(copy.parameters);expect(decoded.systemPrompt).toBe(copy.systemPrompt);expect(decoded.userPromptTemplate).toBe(copy.userPromptTemplate)
  const expected=renderPrompt(copy,context,{locale}).messages
  await changeLanguage(locale==='fr'?'de':'fr')
  expect(resolveBuiltinPrompt(copy,locale==='fr'?'de':'fr')).toBe(copy)
  expect(renderPrompt(copy,context,{locale}).messages).toEqual(expected);expect(await db.promptTemplates.get(id)).toEqual(copy)
  await changeLanguage(locale)
 }
 for(const original of originals)expect(await db.promptTemplates.get(original.id!)).toEqual(original)
})

it('binds both chapter resources to actual compiled seeds and rejects stale controls or untranslated rule labels',async()=>{
 const entries=catalog.entries as Record<string,{sourceHash:string}>
 for(const source of sources){
  expect(entries[source.assetId].sourceHash).toBe(await builtinPromptContentHash(source))
  for(const [locale,resource] of Object.entries(resources)){
   const parsed=parsePromptResource(resource,catalog,locale),entry=parsed.entries[source.assetId]
   expect(()=>assertPromptTranslation(source,entry,entries[source.assetId].sourceHash)).not.toThrow()
   for(const parameter of entry.template.parameters!.filter(row=>row.type==='select'))expect(Object.keys(parameter.optionLabels!)).toEqual(parameter.options)
  }
 }
 const source=sources[0],resource=structuredClone(parsePromptResource(en,catalog,'en')),entry=resource.entries['SF-CORE-chapter.content']
 entry.template.parameters![0].default='Serious'
 expect(()=>assertPromptTranslation(source,entry,entries[source.assetId].sourceHash)).toThrow('I18N_PROMPT_CONTROL_CHANGED')
 entry.template.parameters![0].default='严肃';entry.template.systemPrompt+=' 原样中文规则'
 expect(()=>parsePromptResource(resource,catalog,'en')).toThrow('I18N_PROMPT_UNTRANSLATED_TEXT')
})
