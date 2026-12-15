import { expect, it } from 'vitest'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareProjectCopyLocale, projectCopyTranslator } from '../../src/i18n/project-copy'
import { ProjectCopyText, ProjectCopyError } from '../../src/i18n/project-copy-value'
import {
  attachCreatorTitleCopy, creatorEntityTitle, creatorDiagnosticRecord, creatorDiagnosticMessage,
  attachCreatorEvidenceError, creatorEvidenceError, creatorAuthorityRecord, creatorAuthorityDiagnostic,
} from '../../src/i18n/creator-artifact-messages'
import resources from '../fixtures/i18n/creator-diagnostic-resource-keys.json'

it('reads all 105 fixed messages from six resource columns with exact author parameters', async () => {
  for (const locale of SUPPORTED_LOCALES) {
    await prepareProjectCopyLocale(locale)
    for (const row of resources.entries) {
      const params = Object.fromEntries(row.params.map(name => [name, 'Auteur 中文 {p0} 😀']))
      const parts = projectCopyTranslator(locale).parts(row.key as `/source_${string}`, params)
      expect(parts.filter(p => p.kind === 'parameter').map(p => p.text)).toEqual(row.params.map(() => 'Auteur 中文 {p0} 😀'))
      if (locale !== 'zh-CN') expect(parts.filter(p => p.kind === 'literal').map(p => p.text).join('')).not.toMatch(/\p{Script=Han}/u)
    }
  }
},20000)

it('keeps canonical DTO bytes and author titles while displaying only explicitly tagged defaults and diagnostics', async () => {
  const titleKey = '/source_3c3633d7ce85fb6b147e217e' as const
  await prepareProjectCopyLocale('zh-CN')
  const original = projectCopyTranslator('zh-CN').text(titleKey)
  const entity = attachCreatorTitleCopy({title:original,identity:'character:fixed'},new ProjectCopyText(titleKey,original))
  const author = {title:original,identity:'character:author'}
  const diagnostic = creatorDiagnosticRecord('artifact.fixture',new ProjectCopyText('/source_8d4b2e3250b0d05fe889f792','生产 Run 不存在'))
  const raw = JSON.stringify([entity,author,diagnostic])
  for(const locale of SUPPORTED_LOCALES){
    await prepareProjectCopyLocale(locale)
    expect(creatorEntityTitle(locale,entity)).toBe(projectCopyTranslator(locale).text(titleKey))
    expect(creatorEntityTitle(locale,author)).toBe(original)
    expect(creatorDiagnosticMessage(locale,diagnostic)).toBe(projectCopyTranslator(locale).text('/source_8d4b2e3250b0d05fe889f792'))
    expect(creatorDiagnosticMessage(locale,{message:'Auteur 作者诊断 {x}'})).toBe('Auteur 作者诊断 {x}')
  }
  expect(JSON.stringify([entity,author,diagnostic])).toBe(raw)
  expect(Reflect.ownKeys(entity)).toEqual(['title','identity'])
  expect(Reflect.ownKeys(diagnostic)).toEqual(['code','message'])
})

it('carries known software errors and authority captions without adding fields or translating unknown evidence', async () => {
  await prepareProjectCopyLocale('en')
  const key='/source_8d4b2e3250b0d05fe889f792' as const,original='生产 Run 不存在'
  const evidence=attachCreatorEvidenceError({error:original,hash:'exact'},new ProjectCopyError(key,original))
  const copy=creatorEvidenceError(evidence)
  expect(String(copy)).toBe(original)
  expect(copy instanceof ProjectCopyText && copy.formatNative('en')).toBe(projectCopyTranslator('en').text(key))
  expect(JSON.stringify(evidence)).toBe(JSON.stringify({error:original,hash:'exact'}))
  expect(creatorEvidenceError(attachCreatorEvidenceError({error:'作者 error'},new Error('作者 error')))).toBe('作者 error')
  const authority=creatorAuthorityRecord({valid:false,diagnostic:new ProjectCopyText(key,original),origin:'invalid' as const})
  expect(authority.diagnostic).toBe(original)
  expect(String(creatorAuthorityDiagnostic(authority))).toBe(original)
  expect(JSON.stringify(authority)).toBe(JSON.stringify({valid:false,diagnostic:original,origin:'invalid'}))
})
