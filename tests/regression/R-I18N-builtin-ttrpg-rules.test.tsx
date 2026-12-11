import {createHash} from 'node:crypto'
import {act, createElement} from 'react'
import {createRoot} from 'react-dom/client'
import {afterEach, beforeEach, expect, it, vi} from 'vitest'
import {changeLanguage, setLang} from '../../src/i18n'
import {prepareProjectCopyLocale} from '../../src/i18n/project-copy'
import {createStoryForgeRulePackV1} from '../../src/lib/ttrpg/storyforge-rule-pack'
import {createRankLiteRulePackV1, createRankLiteQuickCardsV2} from '../../src/lib/ttrpg/rank-lite-rule-pack'
import {createD20FantasyRulePackV1} from '../../src/lib/ttrpg/d20-fantasy-rule-pack'
import {createD100InvestigationRulePackV1} from '../../src/lib/ttrpg/d100-investigation-rule-pack'
import {createStoryForgeOpenRulePackV2} from '../../src/lib/ttrpg/storyforge-open-rule-pack'
import {installBuiltInTtrpgRulePacksV1, readTtrpgRulePackVersionedV1} from '../../src/lib/ttrpg/rule-pack-library'
import {runRulePackFixturesV1} from '../../src/lib/ttrpg/rule-pack'
import {projectTtrpgRulePackMechanicalCoreV1} from '../../src/lib/ttrpg/rule-pack-v2'
import TtrpgOpenRuleImport from '../../src/components/ttrpg/TtrpgOpenRuleImport'
import {createWorkspace} from '../../src/lib/workspace/create-workspace'
import {db} from '../../src/lib/db/schema'
import receipt from '../fixtures/i18n/builtin-rule-integration-20261211.json'

const factories={createStoryForgeRulePackV1,createRankLiteRulePackV1,createD20FantasyRulePackV1,createD100InvestigationRulePackV1,createStoryForgeOpenRulePackV2,createRankLiteQuickCardsV2}
const author='Auteur 中文 English {keep} 😀'
/** Independently retain every numeric formula, identity, scope and control;
 * only declared natural-language rule and quick-card fields may differ. */
function mechanics(value: unknown, field=''): unknown {
  if(typeof value==='string')return ['name','title','label','description','attribution','currencyName','body','mustRespect','skills'].includes(field)?'<copy>':value
  if(Array.isArray(value))return value.map(item=>mechanics(item,field))
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,mechanics(item,key)]))
  return value
}
beforeEach(async()=>{vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);vi.stubEnv('DEV',true);window.history.replaceState(null,'','/?i18nPreview=1');vi.stubGlobal('fetch',vi.fn(()=>{throw Error('NO_NETWORK_OR_MODEL')}));await db.delete();await db.open()})
afterEach(()=>{expect(fetch).not.toHaveBeenCalled();setLang('zh-CN');vi.unstubAllGlobals();vi.unstubAllEnvs();window.history.replaceState(null,'','/');db.close()})

it('keeps all canonical factories byte-identical and all six native resources mechanically identical',async()=>{
  for(const[name,create]of Object.entries(factories))expect(createHash('sha256').update(JSON.stringify(create())).digest('hex')).toBe(receipt.canonicalFactoryJsonHashes[name as keyof typeof receipt.canonicalFactoryJsonHashes])
  for(const locale of ['zh-CN','en','fr','de','it','es'] as const){
    await prepareProjectCopyLocale(locale)
    for(const create of Object.values(factories)){
      const native=create(locale),canonical=create()
      expect(mechanics(native)).toEqual(mechanics(canonical))
      if(locale!=='zh-CN')expect(JSON.stringify(native)).not.toMatch(/\p{Script=Han}/u)
      if(!Array.isArray(native))runRulePackFixturesV1(native.version===1?native:projectTtrpgRulePackMechanicalCoreV1(native))
    }
  }
},20000)

it('initializes rules once in the selected language and preserves the original saved rows on another language selection',async()=>{
  await changeLanguage('en')
  const {scope}=await createWorkspace({name:author,description:author,genres:[],status:'drafting',targetWordCount:10000},{kind:'ttrpg'})
  const works=JSON.stringify(await db.works.toArray()),rows=await installBuiltInTtrpgRulePacksV1(scope)
  expect(rows).toHaveLength(4)
  for(const row of rows){expect(row.rulePackJson).not.toMatch(/\p{Script=Han}/u);await readTtrpgRulePackVersionedV1({scope,rulePackId:row.id!})}
  const original=JSON.stringify(await db.ttrpgRulePacks.toArray())
  await changeLanguage('de');expect(await installBuiltInTtrpgRulePacksV1(scope)).toEqual(rows)
  expect(JSON.stringify(await db.ttrpgRulePacks.toArray())).toBe(original);expect(JSON.stringify(await db.works.toArray())).toBe(works)
})

it('switches a project-rule preview and preserves an author-uploaded file through language changes and one explicit import',async()=>{
  await changeLanguage('en')
  const {scope}=await createWorkspace({name:author,description:author,genres:[],status:'drafting',targetWordCount:10000},{kind:'ttrpg'})
  const works=JSON.stringify(await db.works.toArray()),host=document.createElement('div'),root=createRoot(host),saved=vi.fn()
  document.body.append(host)
  try{
    await act(async()=>root.render(createElement(TtrpgOpenRuleImport,{scope,onSaved:saved})))
    await act(async()=>host.querySelector('button')!.click())
    expect(host.querySelector('[data-testid="ttrpg-open-rule-candidate"]')?.textContent).toContain(createStoryForgeOpenRulePackV2('en').title)
    expect(await db.ttrpgRulePacks.count()).toBe(0)
    await act(async()=>{await changeLanguage('de')})
    expect(host.querySelector('[data-testid="ttrpg-open-rule-candidate"]')?.textContent).toContain(createStoryForgeOpenRulePackV2('de').title)
    const uploaded={...createStoryForgeOpenRulePackV2(),title:author,description:author}
    const input=host.querySelector('input[type="file"]')!
    Object.defineProperty(input,'files',{configurable:true,value:[{size:100,text:async()=>JSON.stringify(uploaded)}]})
    await act(async()=>{input.dispatchEvent(new Event('change',{bubbles:true}));await Promise.resolve()})
    await act(async()=>{await changeLanguage('fr')})
    expect(host.querySelector('[data-testid="ttrpg-open-rule-candidate"]')?.textContent).toContain(author)
    await act(async()=>host.querySelector<HTMLButtonElement>('[data-testid="ttrpg-open-rule-candidate"] button')!.click())
    await vi.waitFor(()=>expect(saved).toHaveBeenCalledTimes(1))
    const [row]=await db.ttrpgRulePacks.toArray();expect(JSON.parse(row.rulePackJson)).toEqual(uploaded)
    expect(JSON.stringify(await db.works.toArray())).toBe(works)
  }finally{await act(async()=>root.unmount());host.remove()}
})
