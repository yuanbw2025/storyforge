import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareWorldFieldUiLocale, worldFieldSavedExplanationV1 } from '../../src/i18n/world-field-ui'
import { prepareWorldFieldGenerationLocale, worldFieldGenerationTranslator } from '../../src/i18n/world-field-generation'
import { resolveTaskLengthPlanV1 } from '../../src/lib/ai/author-length-intent'
import { observeAuthorLengthV1, planAuthorLengthRevisionV1 } from '../../src/lib/ai/author-length-revision'
import witnesses from '../../src/i18n/world-field-reason-witnesses.json'

const payload = (reason: string) => Object.freeze({skillId:'world-origin.worldview-field.v2',worldviewFieldV2:Object.freeze({reason})})
it.each(SUPPORTED_LOCALES)('%s translates actual planner outcomes and old producer-language explanations without mutating a saved record', async locale => {
  await Promise.all([prepareWorldFieldUiLocale(locale),...SUPPORTED_LOCALES.map(prepareWorldFieldGenerationLocale)])
  const plan=resolveTaskLengthPlanV1({taskKind:'setting-field',operation:'rewrite',intent:null})
  const observation=observeAuthorLengthV1({plan,text:'A complete world setting.',representation:'plain-text',candidateKind:'complete-replacement'})
  const current={resultHash:'a'.repeat(64),observation}
  const ready=planAuthorLengthRevisionV1({plan,current,priorValidRounds:[],completion:'complete',structuralValid:true,semanticComplete:true,semanticProgress:'unknown'})
  expect(ready.action).toBe('ready')
  expect(worldFieldSavedExplanationV1(locale,payload(ready.reason))).toBe(worldFieldGenerationTranslator(locale)('reason_autoReady'))
  const repeated=planAuthorLengthRevisionV1({plan,current,priorValidRounds:[current],completion:'complete',structuralValid:true,semanticComplete:true,semanticProgress:'unknown'})
  expect(repeated.action).toBe('needs-attention')
  const repeatedText=worldFieldSavedExplanationV1(locale,payload(repeated.reason))
  expect(repeatedText).not.toBeNull()
  if(locale!=='zh-CN')expect(repeatedText).not.toMatch(/\p{Script=Han}/u)
  for(const originalLocale of SUPPORTED_LOCALES){
    const old=worldFieldGenerationTranslator(originalLocale)
    for(const key of ['reason_autoReady','reason_explicitReady','reason_authorEdited'] as const){
      const original=payload(old(key)),before=JSON.stringify(original)
      expect(worldFieldSavedExplanationV1(locale,original)).toBe(worldFieldGenerationTranslator(locale)(key))
      const expanded=payload(old('reason_preserved',{reason:old(key)}))
      expect(worldFieldSavedExplanationV1(locale,expanded)).toBe(worldFieldGenerationTranslator(locale)('reason_preserved',{reason:worldFieldGenerationTranslator(locale)(key)}))
      expect(JSON.stringify(original)).toBe(before)
    }
  }
  const version=worldFieldSavedExplanationV1(locale,payload('I18N_WORLD_FIELD_INSTRUCTION_VERSION_CHANGED'))
  expect(version).not.toContain('I18N_')
})

it('requires every literal length-planner outcome to retain an exact source witness for translation', () => {
  const path='src/lib/ai/author-length-revision.ts'
  const source=ts.createSourceFile(path,readFileSync(path,'utf8'),ts.ScriptTarget.Latest,true)
  const messages:string[]=[]
  function visit(node:ts.Node){
    if(ts.isCallExpression(node)&&node.expression.getText(source)==='decision'&&node.arguments[1]&&ts.isStringLiteral(node.arguments[1]))messages.push(node.arguments[1].text)
    ts.forEachChild(node,visit)
  }
  visit(source)
  expect(messages).toHaveLength(14)
  for(const message of messages)expect(witnesses.rows.some(row=>row.values.includes(message)),message).toBe(true)
})

it('does not guess translations or grant producer identity from authored or unknown text', () => {
  const known='结果重复，停止自动循环并保留稿件。'
  expect(worldFieldSavedExplanationV1('zh-CN',{...payload(known),skillId:'character.create'})).toBeNull()
  for(const reason of ['作者自定义说明','作者引用：'+known,known+'作者补充','原文已逐字保留，增补内容待作者确认。作者补充','原文已逐字保留，增补内容待作者确认。原文已逐字保留，增补内容待作者确认。'+known])
    expect(worldFieldSavedExplanationV1('zh-CN',payload(reason))).toBeNull()
})

it('keeps source witnesses unambiguous and rejects any display-key drift', () => {
  const keys=new Set<string>(),values=new Map<string,string>()
  const resources=SUPPORTED_LOCALES.map(locale=>JSON.parse(readFileSync('src/i18n/domains/world-field-ui/'+locale+'.json','utf8')) as Record<string,unknown>)
  for(const row of witnesses.rows){
    expect(keys.has(row.key)).toBe(false);keys.add(row.key)
    for(const dictionary of resources)expect(typeof dictionary[row.key]).toBe('string')
    for(const value of row.values){
      expect(value.length).toBeGreaterThan(0)
      expect(values.get(value)??row.key).toBe(row.key);values.set(value,row.key)
    }
  }
  for(const wrapper of witnesses.preserved)expect(wrapper.split('{reason}')).toHaveLength(2)
})
