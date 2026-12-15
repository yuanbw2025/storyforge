import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { resolveBuiltinPrompt } from '../../src/i18n/builtin-prompts'
import { SYSTEM_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds'
import { builtinPromptContentHash } from '../../src/lib/ai/builtin-prompt-content'
import { assertPromptTranslation, parsePromptResource } from '../../src/i18n/prompt-contract.mjs'
import { renderPrompt } from '../../src/lib/ai/prompt-engine'
import { assembleBoundPrompt } from '../../src/lib/ai/prompt-variable-bindings'
import { encodePromptTemplateExchange, decodePromptTemplateExchange } from '../../src/lib/ai/prompt-template-exchange'
import { createPromptExecutionRequestV1 } from '../../src/lib/agent/prompt-execution'
import { db } from '../../src/lib/db/schema'
import { usePromptStore } from '../../src/stores/prompt'
import type { PromptTemplate } from '../../src/lib/types/prompt'
import catalog from '../../src/i18n/prompts/catalog.json'
import en from '../../src/i18n/prompts/en.json'
import fr from '../../src/i18n/prompts/fr.json'
import de from '../../src/i18n/prompts/de.json'
import itLocale from '../../src/i18n/prompts/it.json'
import es from '../../src/i18n/prompts/es.json'

const modules = ['chapter.polish','chapter.expand','chapter.condense','chapter.rewrite','chapter.check'] as const
const sources = SYSTEM_PROMPT_SEEDS.filter(seed => modules.some(module => module === seed.moduleKey))
const resources = { en,fr,de,it:itLocale,es }
const context = { instruction:'AUTHOR_INSTRUCTION KEEP 42',text:'AUTHOR_PASSAGE KEEP 42',userHint:'AUTHOR_HINT KEEP 42' }
let originals: PromptTemplate[]
beforeEach(async () => {
  vi.stubEnv('DEV',true);window.history.replaceState(null,'','/?i18nPreview=1');setLang('zh-CN')
  vi.stubGlobal('fetch',vi.fn(()=>{throw new Error('NO_MODEL_OR_EXTERNAL_CALLS')}))
  await db.delete();await db.open()
  originals=sources.map((seed,index)=>({...structuredClone(seed),id:index+1,createdAt:1,updatedAt:1}))
  await db.promptTemplates.bulkAdd(originals)
  usePromptStore.setState({templates:originals,loaded:true,initializationIssue:null})
})
afterEach(()=>{expect(fetch).not.toHaveBeenCalled();db.close();setLang('zh-CN');window.history.replaceState(null,'','/');vi.unstubAllGlobals();vi.unstubAllEnvs();vi.restoreAllMocks()})

it.each(SUPPORTED_LOCALES)('assembles all five actual %s editing templates without changing author text, source rows or business controls',async locale=>{
  await changeLanguage(locale)
  expect(sources).toHaveLength(5)
  for(const original of originals){
    const template=usePromptStore.getState().getActive(original.moduleKey,locale)
    expect(template.id).toBe(original.id);expect(template.scope).toBe('system')
    expect(template.variables).toEqual(original.variables);expect(template.isActive).toBe(original.isActive)
    const result=await assembleBoundPrompt({template,locale,workflowValues:context,userHint:context.userHint})
    const text=result.messages.map(message=>message.content).join('\n')
    expect(result.missingScopes).toEqual([]);expect(result.missingVariables).toEqual([])
    expect(text).toContain(context.text);expect(text).not.toContain('{{')
    if(original.moduleKey==='chapter.polish')expect(text).toContain(context.instruction)
    if(original.moduleKey==='chapter.expand')expect(text).toContain(context.userHint)
    if(locale!=='zh-CN')expect(text).not.toMatch(/\p{Script=Han}/u)
    else expect(template).toEqual(original)
  }
  expect(await db.promptTemplates.toArray()).toEqual(originals)
})

it.each(SUPPORTED_LOCALES)('uses every stock %s style/addition/ratio option in actual messages while retaining its canonical value',async locale=>{
  await changeLanguage(locale)
  for(const original of originals.filter(row=>row.parameters?.length)){
    const template=resolveBuiltinPrompt(original,locale)
    for(let index=0;index<template.parameters!.length;index++){
      const parameter=template.parameters![index],source=original.parameters![index]
      expect(parameter.options).toEqual(source.options);expect(parameter.default).toBe(source.default);expect(parameter.optional).toBe(source.optional)
      for(const option of parameter.options!){
        const values={[parameter.key]:option},before=structuredClone(values)
        const messages=renderPrompt(template,context,{locale,parameterValues:values}).messages
        const text=messages.map(message=>message.content).join('\n')
        expect(text).toContain(parameter.optionLabels?.[option]??option)
        if(locale!=='zh-CN')expect(text).not.toMatch(/\p{Script=Han}/u)
        expect(values).toEqual(before)
      }
    }
  }
  expect(await db.promptTemplates.toArray()).toEqual(originals)
})

it.each(SUPPORTED_LOCALES)('round-trips saved actual %s editing text and complete option metadata without following later language changes',async locale=>{
  await changeLanguage(locale)
  for(const original of originals.filter(row=>row.parameters?.length)){
    const expected=resolveBuiltinPrompt(original,locale)
    const id=await usePromptStore.getState().cloneTemplate(original.id!,'AUTHOR_COPY')
    const copy=(await db.promptTemplates.get(id))!
    expect(copy).toMatchObject({scope:'user',isActive:false,parentId:original.id,systemPrompt:expected.systemPrompt,userPromptTemplate:expected.userPromptTemplate,parameters:expected.parameters})
    const json=encodePromptTemplateExchange([copy]);const decoded=decodePromptTemplateExchange(json)[0]
    expect(decoded.parameters).toEqual(expected.parameters)
    const restored=JSON.parse(JSON.stringify(copy)) as PromptTemplate
    const other:LangCode=locale==='es'?'fr':'es'
    await changeLanguage(other)
    expect(restored.parameters).toEqual(copy.parameters)
    expect(renderPrompt(restored,context,{locale}).messages).toEqual(renderPrompt(copy,context,{locale}).messages)
    // Translation does not grant these modules admission to another formal Run contract.
    expect(()=>createPromptExecutionRequestV1({moduleKey:copy.moduleKey as never})).toThrow()
    expect(resolveBuiltinPrompt(copy,other)).toBe(copy)
    await changeLanguage(locale)
  }
  for(const original of originals)expect(await db.promptTemplates.get(original.id!)).toEqual(original)
})

it('binds every new resource to the actual source hash and rejects translated control values',async()=>{
  const entries=catalog.entries as Record<string,{sourceHash:string}>
  for(const seed of sources)expect(entries[seed.assetId].sourceHash).toBe(await builtinPromptContentHash(seed))
  const seed=sources.find(row=>row.moduleKey==='chapter.polish')!
  const entry=structuredClone(parsePromptResource(en,catalog,'en').entries['SF-CORE-chapter.polish'])
  entry.template.parameters![0].default='Ornate'
  expect(()=>assertPromptTranslation(seed,entry,entries[seed.assetId].sourceHash)).toThrow()
  entry.template.parameters![0].default=seed.parameters![0].default as string
  entry.template.systemPrompt+=' Untranslated 中文'
  const resource=structuredClone(parsePromptResource(en,catalog,'en'));resource.entries['SF-CORE-chapter.polish']=entry
  expect(()=>parsePromptResource(resource,catalog,'en')).toThrow()
})

it('has all five complete entries in every target resource, including strict macros and all three option maps',()=>{
  for(const [locale,resource] of Object.entries(resources)){
    const parsed=parsePromptResource(resource,catalog,locale)
    expect(parsed.locale).toBe(locale)
    for(const seed of sources){
      const entry=parsed.entries[seed.assetId]
      expect(entry).toBeDefined();expect(()=>assertPromptTranslation(seed,entry,(catalog.entries as Record<string,{sourceHash:string}>)[seed.assetId].sourceHash)).not.toThrow()
      for(const parameter of entry.template.parameters??[])expect(Object.keys(parameter.optionLabels??{})).toEqual(parameter.options)
    }
  }
})
