import { act, useState, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import AuthorLengthControl, { AuthorLengthProgress } from '../../src/components/shared/AuthorLengthControl'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { AUTHOR_LENGTH_CATALOGS, authorLengthDiagnostic, displayAuthorLengthFailure, translateAuthorLength } from '../../src/i18n/author-length'
import { AuthorLengthError } from '../../src/i18n/author-length-error'
import { MessageContractError } from '../../src/i18n/core'
import emergency from '../../src/i18n/emergency.json'
import * as lengthIntent from '../../src/lib/ai/author-length-intent'
import type { AuthorLengthControlValueV1 } from '../../src/lib/ai/author-length-intent'

const modes=['automatic','approximate','exact','range','at-least','at-most'] as const
const makeValue=(mode:AuthorLengthControlValueV1['mode']):AuthorLengthControlValueV1=>({mode,targetWords:mode==='exact'||mode==='approximate'?1234:null,minWords:mode==='range'||mode==='at-least'?800:null,maxWords:mode==='range'||mode==='at-most'?1600:null,basis:'additional-text'})
let root:Root,host:HTMLDivElement
const mount=(element:ReactElement)=>act(async()=>{root.render(element)})
const visibleText=()=>{const clone=host.cloneNode(true) as HTMLElement;clone.querySelectorAll('[data-i18n-original-diagnostic="author-length"],[data-i18n-original-value="length-component"]').forEach(element=>element.remove());return clone.textContent+[...clone.querySelectorAll('[title],[aria-label]')].flatMap(element=>['title','aria-label'].map(key=>element.getAttribute(key)??'')).join(' ')}
const setNumber=(input:HTMLInputElement,value:string)=>act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(input,value);input.dispatchEvent(new Event('input',{bubbles:true}))})
const select=(input:HTMLSelectElement,value:string)=>act(async()=>{input.value=value;input.dispatchEvent(new Event('change',{bubbles:true}))})
beforeEach(()=>{
 vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);vi.stubGlobal('fetch',vi.fn(()=>{throw new Error('NO_MODEL_OR_EXTERNAL_CALLS')}));vi.stubEnv('DEV',true)
 window.history.replaceState(null,'','/?i18nPreview=1');setLang('zh-CN');localStorage.clear();host=document.createElement('div');document.body.append(host);root=createRoot(host)
})
afterEach(async()=>{await act(async()=>{root.unmount()});host.remove();expect(fetch).not.toHaveBeenCalled();setLang('zh-CN');window.history.replaceState(null,'','/');vi.restoreAllMocks();vi.unstubAllEnvs();vi.unstubAllGlobals()})

it.each(SUPPORTED_LOCALES.flatMap(locale=>modes.map(mode=>({locale,mode}))))('keeps $locale/$mode values, basis, focus and controls through a language change',async({locale,mode})=>{
 await changeLanguage(locale)
 const initial=makeValue(mode),before=structuredClone(initial),changed=vi.fn();let current=initial
 function Demo(){const[value,setValue]=useState(initial);current=value;return <AuthorLengthControl value={value} onChange={next=>{changed(next);setValue(next)}} basis="final-text" allowBasisChoice chapterCounting/>}
 await mount(<Demo/>);const modeSelect=host.querySelector('select')!,inputs=[...host.querySelectorAll('input')]
 expect(modeSelect.value).toBe(mode);expect([...modeSelect.options].map(option=>option.value)).toEqual(modes)
 expect(inputs).toHaveLength(mode==='automatic'?0:mode==='range'?2:1);expect(host.textContent).toContain(translateAuthorLength(locale,'chapterCounting'))
 if(locale!=='zh-CN')expect(visibleText()).not.toMatch(/\p{Script=Han}/u)
 const focus=inputs[0]??modeSelect;focus.focus();const next:LangCode=locale==='fr'?'de':'fr'
 await act(async()=>{await changeLanguage(next)})
 expect(host.querySelector('select')).toBe(modeSelect);expect(document.activeElement).toBe(focus);expect(current).toEqual(before);expect(initial).toEqual(before);expect(changed).not.toHaveBeenCalled()
 expect(host.textContent).toContain(translateAuthorLength(next,'chapterCounting'));expect(visibleText()).not.toMatch(/\p{Script=Han}/u)
})

it.each(SUPPORTED_LOCALES)('uses original enum/number values in %s and normalizes only explicitly edited hidden counting basis',async locale=>{
 await changeLanguage(locale);const changed=vi.fn();let value=makeValue('exact')
 function Demo(){const[current,set]=useState(value);value=current;return <AuthorLengthControl value={current} onChange={next=>{changed(next);set(next)}} basis="final-text"/>}
 await mount(<Demo/>);expect(host.querySelectorAll('select')).toHaveLength(1)
 expect(value.basis).toBe('additional-text');expect(changed).not.toHaveBeenCalled()
 await setNumber(host.querySelector('input')!,'2345');expect(value).toMatchObject({mode:'exact',targetWords:2345,basis:'final-text'})
 await select(host.querySelector('select')!,'at-most');expect(value).toEqual({...lengthIntent.AUTOMATIC_AUTHOR_LENGTH_V1,mode:'at-most',basis:'final-text'})
 await setNumber(host.querySelector('input')!,'');expect(value.maxWords).toBeNull();expect(host.querySelector('[role="alert"]')!.textContent).toBe(translateAuthorLength(locale,'errorCount'))
})

it.each(SUPPORTED_LOCALES)('retranslates known %s validation failures without a fabricated Chinese diagnostic or value reset',async locale=>{
 await changeLanguage(locale);const value={...makeValue('range'),minWords:2000,maxWords:1000},before=structuredClone(value),changed=vi.fn()
 await mount(<AuthorLengthControl value={value} onChange={changed}/>)
 expect(host.querySelector('[role="alert"]')!.textContent).toBe(translateAuthorLength(locale,'errorBounds'));expect(host.querySelector('details')).toBeNull()
 await act(async()=>{await changeLanguage(locale==='es'?'it':'es')})
 expect(host.querySelector('[role="alert"]')!.textContent).toBe(translateAuthorLength(locale==='es'?'it':'es','errorBounds'));expect(value).toEqual(before);expect(changed).not.toHaveBeenCalled();expect(visibleText()).not.toMatch(/\p{Script=Han}/u)
})

it.each(SUPPORTED_LOCALES)('renders %s parsed plan parts with exact original identifier leaves and unchanged frozen counting data',async locale=>{
 await changeLanguage(locale)
 const plan=lengthIntent.resolveTaskLengthPlanV1({taskKind:'chapter',operation:'create',referenceWords:4000,components:[{componentKey:'原始分项标识',taskKind:'chapter',referenceWords:null},{componentKey:'AUTHOR_COMPONENT_B',taskKind:'chapter',referenceWords:1}]})
 const before=structuredClone(plan),changed=vi.fn();await mount(<AuthorLengthControl value={makeValue('automatic')} onChange={changed} plan={plan}/>)
 const originals=[...host.querySelectorAll('[data-i18n-original-value="length-component"]')].map(element=>element.textContent)
 expect(originals).toEqual(['原始分项标识','AUTHOR_COMPONENT_B']);expect(plan).toEqual(before);expect(changed).not.toHaveBeenCalled()
 expect(host.querySelectorAll('[role="status"]')).toHaveLength(1);if(locale!=='zh-CN')expect(visibleText()).not.toMatch(/\p{Script=Han}/u)
 const bad={...plan,countingVersion:'invalid'};await mount(<AuthorLengthControl value={makeValue('automatic')} onChange={changed} plan={bad as never}/>)
 expect(host.querySelector('[role="alert"]')!.textContent).toBe(translateAuthorLength(locale,'errorPlanIdentity'));expect(host.querySelector('details')).toBeNull();expect(bad.countingVersion).toBe('invalid')
})

it.each(SUPPORTED_LOCALES)('shows %s typed notices and unsafe instruction failures while preserving the legacy notice/error text contract',async locale=>{
 await changeLanguage(locale);const hint='请写三千字',key=lengthIntent.authorLengthInstructionNoticeKeyV1(hint,'final-text')
 expect(key).toBe('instructionNotice');expect(lengthIntent.authorLengthInstructionNoticeV1(hint,'final-text')).toBe(AUTHOR_LENGTH_CATALOGS['zh-CN'].instructionNotice)
 await mount(<AuthorLengthControl value={makeValue('automatic')} onChange={()=>{}} noticeKey={key}/>)
 expect(host.textContent).toContain(translateAuthorLength(locale,'instructionNotice'))
 const invalid='请写9007199254740992字',failure=lengthIntent.authorLengthInstructionNoticeKeyV1(invalid,'final-text')
 expect(failure).toBe('errorCount');expect(()=>lengthIntent.authorLengthInstructionNoticeV1(invalid,'final-text')).toThrow(AUTHOR_LENGTH_CATALOGS['zh-CN'].errorCount)
 await mount(<AuthorLengthControl value={makeValue('automatic')} onChange={()=>{}} noticeKey={failure}/>)
 expect(host.querySelector('[role="alert"]')!.textContent).toBe(translateAuthorLength(locale,'errorCount'));if(locale!=='zh-CN')expect(visibleText()).not.toMatch(/\p{Script=Han}/u)
})

it.each(SUPPORTED_LOCALES)('keeps %s controls disabled and displays current-language progress without writing or relabeling numeric data',async locale=>{
 await changeLanguage(locale);const changed=vi.fn(),value=makeValue('range'),before=structuredClone(value)
 await mount(<><AuthorLengthControl value={value} onChange={changed} disabled allowBasisChoice/><AuthorLengthProgress rounds={1234} count={11000} status="revise-length"/></>)
 for(const input of host.querySelectorAll<HTMLInputElement|HTMLSelectElement>('input,select'))expect(input.disabled).toBe(true)
 expect(host.textContent).toContain(translateAuthorLength(locale,'progressDrafts',{rounds:1234,count:11000}));expect(host.textContent).toContain(translateAuthorLength(locale,'progressAdjust'))
 expect(value).toEqual(before);expect(changed).not.toHaveBeenCalled();if(locale!=='zh-CN')expect(visibleText()).not.toMatch(/\p{Script=Han}/u)
})

it('keeps an unknown native diagnostic exact and folded while its primary failure follows the current language',async()=>{
 await changeLanguage('en');const native=new Error('NATIVE_EXACT 原始诊断')
 vi.spyOn(lengthIntent,'authorLengthFromControlV1').mockImplementation(()=>{throw native})
 await mount(<AuthorLengthControl value={makeValue('automatic')} onChange={()=>{}}/>)
 expect(host.querySelector('details')!.open).toBe(false);expect(host.querySelector('[data-i18n-original-diagnostic="author-length"]')!.textContent).toBe(native.message)
 expect(host.querySelector('[role="alert"] p')!.textContent).toBe(translateAuthorLength('en','validationFailed'));expect(visibleText()).not.toMatch(/\p{Script=Han}/u)
 await act(async()=>{await changeLanguage('fr')});expect(host.querySelector('[role="alert"] p')!.textContent).toBe(translateAuthorLength('fr','validationFailed'))
 expect(authorLengthDiagnostic(new AuthorLengthError('errorCount',native))).toBe(native.message)
})

it.each(SUPPORTED_LOCALES)('uses independent %s production recovery for a missing length message and rejects it during strict development',locale=>{
 const table=AUTHOR_LENGTH_CATALOGS[locale] as Record<string,unknown>,original=table.errorBounds,cause=new AuthorLengthError('errorBounds')
 try{table.errorBounds=undefined;vi.stubEnv('DEV',false);expect(displayAuthorLengthFailure(locale,cause)).toBe(emergency[locale].unavailable)
  vi.stubEnv('DEV',true);expect(()=>displayAuthorLengthFailure(locale,cause)).toThrow(MessageContractError)
 }finally{table.errorBounds=original}
})

it('guards migrated control/failure/error scopes against runtime Han, retaining only explicit source-language grammar tokens',()=>{
 for(const path of ['src/components/shared/AuthorLengthControl.tsx','src/i18n/author-length.ts','src/i18n/author-length-error.ts']){
  const ast=ts.createSourceFile(path,readFileSync(path,'utf8'),ts.ScriptTarget.Latest,true,path.endsWith('tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS),hits:string[]=[]
  const walk=(node:ts.Node)=>{if((ts.isStringLiteralLike(node)||ts.isJsxText(node)||ts.isTemplateHead(node)||ts.isTemplateMiddle(node)||ts.isTemplateTail(node))&&/\p{Script=Han}/u.test(node.text))hits.push(node.text);ts.forEachChild(node,walk)};walk(ast);expect(hits,path).toEqual([])
 }
})
