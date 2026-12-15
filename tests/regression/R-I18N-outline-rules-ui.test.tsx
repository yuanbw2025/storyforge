import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import gold from '../fixtures/i18n/outline-rules-ui-source-v1.json'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { setLang } from '../../src/i18n'
import { OUTLINE_RULES_UI_CATALOGS, outlineRulesUiTranslator, outlineRulesPlanStatus, outlineRulesSeverity, systemFictionFieldsPresentation } from '../../src/i18n/outline-rules-ui'
import { SYSTEM_FICTION_ELEMENT_FIELDS } from '../../src/lib/prose/system-fiction-contract'
import CharacterRevisionResult from '../../src/components/outline/CharacterRevisionResult'
import type { CharacterRevisionPlan } from '../../src/lib/story-planning/character-revision'
import { db } from '../../src/lib/db/schema'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { useCharacterDrivenPlanStore } from '../../src/stores/character-driven-plan'

prepareLanguageSwitches()

Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true})
let root:ReturnType<typeof createRoot>|undefined,host:HTMLDivElement|undefined
beforeEach(()=>{vi.stubEnv('DEV',true);window.history.replaceState(null,'','/?i18nPreview=1');vi.stubGlobal('fetch',vi.fn(()=>{throw Error('NO_NETWORK_ALLOWED')}))})
afterEach(async()=>{if(root)await act(async()=>root!.unmount());root=undefined;host?.remove();host=undefined;db.close();setLang('zh-CN');window.history.replaceState(null,'','/');vi.unstubAllEnvs();vi.unstubAllGlobals();useCharacterDrivenPlanStore.setState({plans:[],currentPlanId:null,activePlanId:null,loadedScope:null})})
const readMessage=(key:string)=>{const value=Reflect.get(OUTLINE_RULES_UI_CATALOGS['zh-CN'],key) as unknown;return typeof value==='string'?value:undefined}
it('keeps every original static UI message mapped to its exact source text and rejects future hardcoded Han in the full migrated UI closure',()=>{
  for(const row of gold.messages)expect(readMessage(row.key),row.file+':'+row.line).toBe(row.text)
  for(const file of [...gold.sources.map(x=>x.file),'src/components/outline/useCharacterDrivenInputDraft.ts','src/stores/character-driven-plan.ts']){
    const source=readFileSync(file,'utf8'),ast=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true),han:string[]=[]
    const walk=(node:ts.Node)=>{if((ts.isStringLiteralLike(node)||ts.isTemplateExpression(node)||ts.isJsxText(node))&&/\p{Script=Han}/u.test(node.getText(ast)))han.push(node.getText(ast));ts.forEachChild(node,walk)};walk(ast)
    expect(han,file).toEqual([])
  }
})
it('rejects stale system-fiction field labels or placeholders instead of presenting an old translation',()=>{
  const field=SYSTEM_FICTION_ELEMENT_FIELDS[0],oldLabel=field.label,oldPlaceholder=field.placeholder
  try{
    Object.assign(field,{label:'Changed label'})
    expect(()=>systemFictionFieldsPresentation('en')).toThrow('I18N_SYSTEM_FICTION_FIELD_SOURCE_CHANGED')
    Object.assign(field,{label:oldLabel,placeholder:'Changed placeholder'})
    expect(()=>systemFictionFieldsPresentation('fr')).toThrow('I18N_SYSTEM_FICTION_FIELD_SOURCE_CHANGED')
  }finally{Object.assign(field,{label:oldLabel,placeholder:oldPlaceholder})}
})
it.each(SUPPORTED_LOCALES)('%s renders every revision result branch without translating original plan content or changing patch identity',async locale=>{
  setLang(locale)
  const plan:CharacterRevisionPlan={changeSummary:'AUTHOR summary',scopeSummary:'AUTHOR scope',warnings:['AUTHOR warning'],
    affectedWrittenChapters:[{ordinal:1,title:'AUTHOR chapter',severity:'high',reason:'AUTHOR reason',evidenceQuotes:['AUTHOR quote'],recommendation:'manual-review'}],
    immutableFacts:[{statement:'AUTHOR statement',sourceChapterOrdinal:1,evidenceQuote:'AUTHOR evidence'},{statement:'AUTHOR unknown',sourceChapterOrdinal:null,evidenceQuote:''}],
    conflicts:[{severity:'critical',source:'AUTHOR source',title:'AUTHOR conflict',reason:'AUTHOR conflict reason',evidenceQuote:'AUTHOR evidence'}],
    foreshadowSuggestions:[{chapterOrdinal:2,title:'AUTHOR seed',suggestion:'AUTHOR suggestion',writtenRegion:true}],
    mainPlotSuggestion:'AUTHOR main plot',
    options:[{id:'original-option',intensity:'balanced',label:'AUTHOR option',summary:'AUTHOR option summary',risks:['AUTHOR risk'],patches:[{outlineNodeId:7301,ordinal:2,title:'AUTHOR title',currentTitle:'AUTHOR before',proposedTitle:'AUTHOR after',currentSummary:'',proposedSummary:'AUTHOR new summary',reason:'AUTHOR patch reason',anchorProtected:true}]}]}
  const original=JSON.stringify(plan),select=vi.fn(),toggle=vi.fn(),copy=vi.fn(),apply=vi.fn()
  host=document.createElement('div');document.body.append(host);root=createRoot(host)
  await act(async()=>root!.render(createElement(CharacterRevisionResult,{analysis:plan,selectedOptionId:'original-option',selectedPatchIds:new Set([7301]),applying:false,onSelectOption:select,onTogglePatch:toggle,onCopy:copy,onApply:apply})))
  const u=outlineRulesUiTranslator(locale)
  expect(outlineRulesPlanStatus(locale,'__proto__')).toBe(u('status_unknown'))
  expect(outlineRulesSeverity(locale,'UNKNOWN 原文')).toBe(u('severity_unknown'))
  expect(host.textContent).toContain(u('severity_critical'));expect(host.textContent).toContain(u('severity_high'))
  if(locale!=='zh-CN')expect(host.textContent).not.toMatch(/\p{Script=Han}/u)
  const check=host.querySelector<HTMLInputElement>('input[type=checkbox]')!
  expect(check.checked).toBe(true);await act(async()=>check.click());expect(toggle).toHaveBeenCalledWith(7301)
  expect(JSON.stringify(plan)).toBe(original)
  expect(copy).not.toHaveBeenCalled();expect(apply).not.toHaveBeenCalled()
})
it.each(SUPPORTED_LOCALES)('%s captures native default plan names before awaiting scope and preserves authored names and existing records on switch',async locale=>{
  await db.delete();await db.open()
  const f=await seedCurrentWorkspace('Original work'),store=useCharacterDrivenPlanStore
  store.setState({plans:[],currentPlanId:null,activePlanId:null,loadedScope:null})
  setLang(locale);const pending=store.getState().createPlan(f.scope.projectId)
  const next=SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale)+1)%SUPPORTED_LOCALES.length];setLang(next)
  const id=await pending,row=(await db.characterDrivenPlans.get(id))!
  expect(row.name).toBe(outlineRulesUiTranslator(locale)('defaultPlan',{number:'1'}))
  expect(Reflect.get(row,'workId')).toBe(f.scope.workId);expect(row.version).toBe(1);expect(row.parentPlanId).toBe(null);expect(row.arcs).toBe('[]')
  const snapshot=JSON.stringify(row);setLang(locale);expect(JSON.stringify(await db.characterDrivenPlans.get(id))).toBe(snapshot)
  const name='AUTHOR 原文 {name} $& é 😀'
  const custom=await store.getState().createPlan(f.scope.projectId,name)
  expect((await db.characterDrivenPlans.get(custom))?.name).toBe(name)
  expect((await db.characterDrivenPlans.get(id))?.name).toBe(row.name)
  expect(fetch).not.toHaveBeenCalled()
})
