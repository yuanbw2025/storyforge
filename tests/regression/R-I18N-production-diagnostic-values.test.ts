import {beforeAll,expect,it} from 'vitest'
import {prepareLocale} from '../../src/i18n'
import {ProjectCopyError} from '../../src/i18n/project-copy-value'
import {productProductionText} from '../../src/i18n/product-production'
import {parseTextAdventureMediaAuditArtifactV1,parseTextAdventureVisualQualityReviewArtifactV1} from '../../src/lib/product-production/production-executor'

beforeAll(async()=>{await prepareLocale('en');await prepareLocale('de')})

it('presents a real production parser failure natively while preserving its original diagnostic',()=>{
  let failure:unknown
  try{parseTextAdventureVisualQualityReviewArtifactV1(null)}catch(cause){failure=cause}
  expect(failure).toBeInstanceOf(ProjectCopyError)
  const error=failure as ProjectCopyError
  const original='[product-production-executor] visualQualityReview 必须是对象'
  expect(error.message).toBe(original)
  expect(error.formatNative('en')).toContain('visualQualityReview')
  expect(error.formatNative('en')).not.toMatch(/\p{Script=Han}/u)
  expect(error.formatNative('de')).not.toBe(error.formatNative('en'))
  expect(error.message).toBe(original)
  expect(JSON.stringify(error)).toBe('{}')
})

it('keeps unknown authored field names and rejects invalid input without modifying it',()=>{
  const author='Author / 作者 e\u0301 {p0}',payload={[author]:true},original=JSON.stringify(payload)
  let failure:unknown
  try{parseTextAdventureMediaAuditArtifactV1(payload)}catch(cause){failure=cause}
  expect(failure).toBeInstanceOf(ProjectCopyError)
  const error=failure as ProjectCopyError
  expect(error.formatNative('en')).toContain(author)
  expect(error.formatNative('en')).not.toContain('字段不精确')
  expect(error.message).toContain(author)
  expect(JSON.stringify(payload)).toBe(original)
  const valid={schema:'storyforge.text-adventure-media-audit-artifact',version:1,buildNumber:1,
    requirementsHash:'a'.repeat(64),visualBibleHash:'b'.repeat(64),assets:[],passed:true}
  expect(parseTextAdventureMediaAuditArtifactV1(valid)).toEqual(valid)
})

it('retains scene counts and machine-field constraints without prescribing a prose language',()=>{
  for(const locale of ['zh-CN','en','fr','de','it','es'] as const){
    const count=productProductionText(locale,'executor313',{p0:'2'})
    expect(count).toContain('scenes.length');expect(count).toContain('sceneKey');expect(count).toContain('2')
    const strings=productProductionText(locale,'executor335')
    expect(strings).toContain('speakerKey');expect(strings).toContain('null');expect(strings).toContain('value')
    const consequence=productProductionText(locale,'executor527')
    expect(consequence).toContain('successConsequence');expect(consequence).toContain('persistentEffectKeys')
    expect(count+strings+consequence).not.toMatch(/简体中文|拉丁字母|未本地化|Simplified Chinese|Latin letters|unlocalized language fragments/u)
  }
})
