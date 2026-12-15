import { afterAll, beforeAll, expect, it } from 'vitest'
import { changeLanguage } from '../../src/i18n'
import { getProjectCopy } from '../../src/i18n/project-copy-browser'
import { preserveProjectUiMessage, renderProjectUiMessage } from '../../src/i18n/project-message-state'
import { AgentRunSchemaError, readEnum, readInteger, readRecord, readString } from '../../src/lib/agent/run/schema-utils'

const oldUrl = location.href
beforeAll(() => history.replaceState(null, '', '/?i18nPreview=1'))
afterAll(async () => { await changeLanguage('zh-CN'); history.replaceState(null, '', oldUrl) })
it('renders one schema rejection in all six locales while retaining its legacy code/path/message and unknown diagnostic values', async () => {
  await changeLanguage('en')
  let failure: unknown
  try { readRecord(null, 'author.字段') } catch (error) { failure = error }
  expect(failure).toBeInstanceOf(AgentRunSchemaError)
  if (!(failure instanceof AgentRunSchemaError)) throw Error('EXPECTED_SCHEMA_ERROR')
  expect(failure).toBeInstanceOf(Error)
  expect(failure.code).toBe('invalid_type'); expect(failure.path).toBe('author.字段')
  expect(failure.name).toBe('AgentRunSchemaError'); expect(failure.message).toBe('author.字段: 必须是对象')
  const original = JSON.stringify(failure), render = renderProjectUiMessage(preserveProjectUiMessage(failure, failure.message))
  const unknown = new AgentRunSchemaError('external', 'input', 'Auteur 中文 libre')
  for (const locale of ['en', 'fr', 'de', 'it', 'es', 'zh-CN'] as const) {
    await changeLanguage(locale)
    expect(render()).toBe('author.字段: ' + getProjectCopy().text('/source_abde4d5b390c23f8b644249e'))
    expect(JSON.stringify(failure)).toBe(original)
    expect(String(failure)).toBe('AgentRunSchemaError: author.字段: 必须是对象')
    expect(unknown.formatNative(locale)).toBe('input: Auteur 中文 libre')
  }
})
it('keeps template parameters and machine paths while one rejection displays in each locale', async () => {
  await changeLanguage('en')
  const cases = [
    { reject: () => readString('too long', 'author.字段', { max: 2 }), key: '/source_307dd4ad3230cac62b86523d', params: { p0: '2' } },
    { reject: () => readInteger(-1, 'author.字段', { min: 4 }), key: '/source_46b1950e9468b08fa9653013', params: { p0: '4' } },
    { reject: () => readEnum('unknown', ['Author 原文', 'two'], 'author.字段'), key: '/source_f7f58c0b1b93aad419974657', params: { p0: 'Author 原文、two' } },
  ] as const
  const failures = cases.map(({ reject, key, params }) => {
    let failure: unknown
    try { reject() } catch (error) { failure = error }
    if (!(failure instanceof AgentRunSchemaError)) throw Error('EXPECTED_SCHEMA_ERROR')
    return { failure, key, params, snapshot: JSON.stringify(failure), render: renderProjectUiMessage(preserveProjectUiMessage(failure, failure.message)) }
  })
  for (const locale of ['en', 'fr', 'de', 'it', 'es', 'zh-CN'] as const) {
    await changeLanguage(locale)
    for (const { failure, key, params, snapshot, render } of failures) {
      expect(render()).toBe('author.字段: ' + getProjectCopy().text(key, params))
      expect(failure.path).toBe('author.字段')
      expect(failure.code).toBe('invalid_value')
      expect(JSON.stringify(failure)).toBe(snapshot)
    }
  }
})
