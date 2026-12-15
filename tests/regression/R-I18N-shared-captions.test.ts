import {beforeAll,expect,it} from 'vitest'
import {prepareProjectCopyLocale,projectCopyTranslator} from '../../src/i18n/project-copy'
import {BUILTIN_CATEGORIES,codexCategoryFormatIssueV1,codexEntryFormatIssueV1, type CodexEntry} from '../../src/lib/types/codex'
import {GENRE_OPTIONS,WORK_STATUS_LABELS} from '../../src/lib/types/project'
import {getWorkGenreOptions,workStatusLabel} from '../../src/i18n/work-info'
import {codexCategoryDisplayName,codexDomainDisplayName} from '../../src/i18n/codex-ui'
import {codexFieldPresentation} from '../../src/i18n/codex-fields'

beforeAll(async()=>{await prepareProjectCopyLocale('en')})

it('reads complete shared built-in captions in English while preserving canonical IDs, groups, options and original definitions',()=>{
 const before=JSON.stringify({BUILTIN_CATEGORIES,GENRE_OPTIONS,WORK_STATUS_LABELS})
 const options=getWorkGenreOptions('en')
 expect(options.map(o=>[o.value,o.group])).toEqual(GENRE_OPTIONS.map(o=>[o.value,o.group]))
 expect(options.map(o=>o.label+' '+o.groupLabel).join(' ')).not.toMatch(/\p{Script=Han}/u)
 for(const status of ['drafting','ongoing','paused','completed'] as const)expect(workStatusLabel('en',status)).not.toMatch(/\p{Script=Han}/u)
 for(const category of BUILTIN_CATEGORIES){
  expect(codexCategoryDisplayName('en',category)).not.toMatch(/\p{Script=Han}/u)
  expect(codexDomainDisplayName('en',category.domain)).not.toMatch(/\p{Script=Han}/u)
  for(const field of category.fields){
   const view=codexFieldPresentation('en',category,field)
   expect([view.label,view.placeholder??'',...(field.options??[]).map(view.optionLabel)].join(' ')).not.toMatch(/\p{Script=Han}/u)
  }
 }
 expect(JSON.stringify({BUILTIN_CATEGORIES,GENRE_OPTIONS,WORK_STATUS_LABELS})).toBe(before)
})

it('localizes all five format issue branches without changing original validation results or author input',()=>{
 const valid={name:'Auteur 原文 {p0}',icon:'',summary:'',description:'',fields:'{}',refs:'{}',tags:'[]'}
 const cases:Array<[Partial<typeof valid>,string]>=[
  [{name:undefined},'/source_1cc9480b88c485f7c2240150'],
  [{fields:'[]'},'/source_d8faf26f277407941df5386c'],
  [{refs:'{"friend":[-1]}'},'/source_2a3a5c1198a9fa27833a736f'],
  [{tags:'{}'},'/source_ca04c91d6042e260bd1e9681'],
 ]
 const category={fieldSchema:'{bad schema 原文'}
 expect(codexCategoryFormatIssueV1(category,'en')).toBe(projectCopyTranslator('en').text('/source_2f6f432dd89a6561c81914eb'))
 expect(codexCategoryFormatIssueV1(category)).toBe('分类的专属字段格式异常')
 for(const[change,key]of cases){
  const original={...valid,...change} as Pick<CodexEntry,'name'|'icon'|'summary'|'description'|'fields'|'refs'|'tags'>,before=JSON.stringify(original)
  expect(codexEntryFormatIssueV1(original,'en')).toBe(projectCopyTranslator('en').text(key as Parameters<ReturnType<typeof projectCopyTranslator>['text']>[0]))
  expect(Boolean(codexEntryFormatIssueV1(original,'en'))).toBe(Boolean(codexEntryFormatIssueV1(original)))
  expect(JSON.stringify(original)).toBe(before)
 }
 expect(codexCategoryFormatIssueV1({fieldSchema:'[]'},'en')).toBeNull()
 expect(codexEntryFormatIssueV1(valid,'en')).toBeNull()
 expect(valid.name).toBe('Auteur 原文 {p0}')
})
