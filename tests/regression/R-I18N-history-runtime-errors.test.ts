import { beforeAll, expect, it } from 'vitest'
import fs from 'node:fs'
import ts from 'typescript'
import gold from '../fixtures/i18n/history-protocol-errors-legacy-v1.json'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { HISTORY_ANALYSIS_CATALOGS } from '../../src/i18n/history-analysis-catalogs'
import { prepareHistoryAnalysisLocale } from '../../src/i18n/history-analysis'
import { formatMessage } from '../../src/i18n/message-contract.mjs'
import { parseHistoryAgentResultStrictV1, type HistoryAIMode } from '../../src/lib/history/ai-plan'
import { HistoryAnalysisProtocolErrorV1, HISTORY_ANALYSIS_HEADING_KEYS_V1 } from '../../src/lib/history/analysis-errors'
import { historyUIFailureText, historyUIOriginalDiagnostic } from '../../src/i18n/history-ui-failure'
import { authorSaveFailureText, authorSaveOriginalDiagnostic, isKnownAuthorSaveFailure } from '../../src/i18n/author-save'
import type { LangCode } from '../../src/i18n/catalog'

beforeAll(async () => { await Promise.all(SUPPORTED_LOCALES.map(prepareHistoryAnalysisLocale)) })
it.each(gold.errors)('$id retains actual frozen-language diagnostics while every current UI language renders the required heading natively', row => {
  let caught: unknown
  try { parseHistoryAgentResultStrictV1(row.mode as HistoryAIMode, row.raw, row.locale as LangCode) } catch (cause) { caught = cause }
  expect(caught).toBeInstanceOf(HistoryAnalysisProtocolErrorV1)
  const error = caught as HistoryAnalysisProtocolErrorV1
  expect(error.key).toBe(row.key)
  const headingKey = row.headingIndex === null ? undefined : HISTORY_ANALYSIS_HEADING_KEYS_V1[row.mode as HistoryAIMode][row.headingIndex]
  expect(error.headingKey).toBe(headingKey)
  expect({ message: error.message, name: error.name, keys: Object.keys(error), json: JSON.stringify(error) })
    .toEqual({ message: row.message, name: row.name, keys: row.keys, json: row.json })
  expect(isKnownAuthorSaveFailure(error)).toBe(true)
  for (const locale of SUPPORTED_LOCALES) {
    const catalog = HISTORY_ANALYSIS_CATALOGS[locale], key = error.key
    const expected = formatMessage(locale, key, catalog[key], headingKey === undefined ? undefined : { heading: catalog[headingKey] })
    expect(authorSaveFailureText(locale, error)).toBe(expected)
    expect(historyUIFailureText(locale, { cause: error, fallback: 'agentGenerationFailed' })).toBe(expected)
    expect(historyUIOriginalDiagnostic({ cause: error, fallback: 'agentGenerationFailed' })).toBeUndefined()
    expect(authorSaveOriginalDiagnostic(error)).toBeUndefined()
    if (locale !== 'zh-CN') expect(expected).not.toMatch(/\p{Script=Han}/u)
  }
  expect(error.message).toBe(row.message)
})
it('never classifies external text that happens to match a protocol diagnostic', () => {
  const cause = new Error(gold.errors[0].message)
  expect(isKnownAuthorSaveFailure(cause)).toBe(false)
  expect(authorSaveOriginalDiagnostic(cause)).toBe(gold.errors[0].message)
})

it('keeps maintained runtime failures explicitly typed and closed-field labels finite', () => {
  const file = 'src/lib/agent/run/history-agent-durable.ts', source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true)
  const keys = new Set(['runtimeRequestFields', 'runtimeBaselineFields', 'runtimeCandidateFields', 'runtimeIntentFields'])
  const found: string[] = []
  const visit = (node: ts.Node) => {
    if (ts.isNewExpression(node) && ts.isIdentifier(node.expression)) expect(node.expression.text, node.getText(source)).not.toBe('Error')
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'exactKeys') {
      const identity = node.arguments[2]
      expect(ts.isStringLiteral(identity)).toBe(true)
      if (ts.isStringLiteral(identity)) { expect(keys.has(identity.text)).toBe(true); found.push(identity.text) }
    }
    ts.forEachChild(node, visit)
  }
  visit(source); expect(found.sort()).toEqual([...keys].sort())
})
