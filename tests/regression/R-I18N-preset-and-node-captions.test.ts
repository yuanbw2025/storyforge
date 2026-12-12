import {beforeAll,expect,it} from 'vitest'
import {prepareProjectCopyLocale} from '../../src/i18n/project-copy'
import {ProjectCopyError} from '../../src/i18n/project-copy-value'
import {GENRE_METADATA,getGenreMetadata,buildGenreConstraintContext} from '../../src/lib/ai/genre-metadata'
import {WRITING_STYLES,getWritingStyle,buildStylePromptInjection} from '../../src/lib/ai/writing-styles'
import {authoringTemplateLabelCopyV1,authoringTemplatePresentation} from '../../src/i18n/node-catalog'
import {nodeExecutionErrorTextV1} from '../../src/i18n/node-execution'

beforeAll(async()=>{await Promise.all([prepareProjectCopyLocale('en'),prepareProjectCopyLocale('fr')])})
it('presents complete registered presets in English while preserving original identities, alias resolution and canonical definitions',()=>{
 const genres=JSON.stringify(GENRE_METADATA),styles=JSON.stringify(WRITING_STYLES)
 for(const original of GENRE_METADATA){
  const native=getGenreMetadata(original.id,'en')!
  expect(native.id).toBe(original.id);expect(native.emoji).toBe(original.emoji)
  expect(JSON.stringify(native)).not.toMatch(/\p{Script=Han}/u)
  expect(native.typicalStructure).toHaveLength(original.typicalStructure.length)
  expect(buildGenreConstraintContext([original.id],'en')).not.toMatch(/\p{Script=Han}/u)
  native.antiPatterns.push('caller edit')
 }
 for(const original of WRITING_STYLES){
  const native=getWritingStyle(original.id,'en')!
  expect(native.id).toBe(original.id);expect(native.vocabulary).toHaveLength(original.vocabulary.length)
  expect(JSON.stringify(native)).not.toMatch(/\p{Script=Han}/u)
  expect(buildStylePromptInjection(original.id,'en')).toBe(native.promptInjection)
 }
 expect(getGenreMetadata('kehuan','en')?.id).toBe('scifi')
 expect(getGenreMetadata('author chosen genre','en')).toBeUndefined()
 expect(getWritingStyle('author chosen style','en')).toBeUndefined()
 expect(JSON.stringify(GENRE_METADATA)).toBe(genres);expect(JSON.stringify(WRITING_STYLES)).toBe(styles)
 expect(getGenreMetadata(GENRE_METADATA[0].id)).toBe(GENRE_METADATA[0])
 expect(getWritingStyle(WRITING_STYLES[0].id)).toBe(WRITING_STYLES[0])
})
it('keeps a nested fixed node caption localizable when an existing diagnostic is displayed in another language',()=>{
 const label=authoringTemplateLabelCopyV1('world.origin')
 const error=new ProjectCopyError('/source_172d4b00c3e580d6ef8ba596',`节点 ${label} 已登记正式领域动作，但执行器没有返回领域候选；已阻止回退到通用生成。`,{p0:label})
 expect(error.formatNative('en')).toContain(authoringTemplatePresentation('en','world.origin').label)
 expect(error.formatNative('fr')).toContain(authoringTemplatePresentation('fr','world.origin').label)
 expect(error.formatNative('en')).not.toMatch(/\p{Script=Han}/u)
 expect(error.formatNative('fr')).not.toMatch(/\p{Script=Han}/u)
  expect(nodeExecutionErrorTextV1('en',error)).toBe(error.formatNative('en'))
  expect(nodeExecutionErrorTextV1('fr',error)).toBe(error.formatNative('fr'))
  const unknown = new Error('Auteur 原字 {p0} provider diagnostic')
  expect(nodeExecutionErrorTextV1('en',unknown)).toBe(unknown.message)
})
