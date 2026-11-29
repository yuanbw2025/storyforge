import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import gold from '../fixtures/i18n/history-errors-legacy-v1.json'
import { historyParserErrorCasesV1 } from '../helpers/history-error-cases'
import { HistoryGuardErrorV1, historyRecordGuardErrorV1, type HistoryGuardKindV1, type HistoryRecordLabelKeyV1 } from '../../src/lib/history/guard-errors'
import { HISTORY_ERROR_CATALOGS, historyGuardFailureText } from '../../src/i18n/history-errors'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { authorSaveFailureText, authorSaveOriginalDiagnostic, isKnownAuthorSaveFailure } from '../../src/i18n/author-save'
import { historyUIFailureText, historyUIOriginalDiagnostic } from '../../src/i18n/history-ui-failure'
import { PendingEditFlushErrorV1 } from '../../src/lib/authoring/save-errors'
import { copyHistoryAuthorOriginV1, copyHistoryAuthorSelectionV1, copyHistoryTextPatchV1 } from '../../src/lib/types/history'
import { parseHistoricalYearInputV1 } from '../../src/lib/history/year'

describe('history guard source compatibility and native presentation', () => {
  it('retains every migrated store/type/year source diagnostic and owned label from the independent pre-edit source inventory', () => {
    const source = HISTORY_ERROR_CATALOGS['zh-CN']
    const values = Object.entries(source).filter(([key]) => !key.startsWith('label_')).map(([, value]) => value)
    expect(gold.guardSources).toHaveLength(31)
    for (const item of gold.guardSources) expect(values).toContain(item.message)
    expect(Object.entries(source).filter(([key]) => key.startsWith('label_')).map(([, value]) => value).sort()).toEqual([...gold.recordLabels].sort())
  })
  it.each(historyParserErrorCasesV1())('%s preserves independently captured source diagnostics and enumerable Error shape', (id, run) => {
    const before = gold.errors.find(row => row.id === id)!
    expect(before).toBeTruthy()
    let caught: unknown
    try { run() } catch (cause) { caught = cause }
    expect(caught).toBeInstanceOf(Error)
    const error = caught as Error
    expect({ message: error.message, name: error.name, keys: Object.keys(error), json: JSON.stringify(error) })
      .toEqual({ message: before.message, name: before.name, keys: before.keys, json: before.json })
    expect(Object.getOwnPropertyDescriptor(error, 'message')?.enumerable).toBe(false)
  })
  it.each(SUPPORTED_LOCALES)('%s renders every guard and every owned record label through real failure consumers', locale => {
    const source = HISTORY_ERROR_CATALOGS['zh-CN']
    const guards = Object.keys(source).filter(key => !key.startsWith('label_') && key !== 'recordInvalid') as Array<Exclude<HistoryGuardKindV1, 'recordInvalid'>>
    const labels = Object.keys(source).filter(key => key.startsWith('label_')).map(key => key.slice(6)) as HistoryRecordLabelKeyV1[]
    const errors = [...guards.map(kind => new HistoryGuardErrorV1(kind)), ...labels.map(key => historyRecordGuardErrorV1({ key }) as HistoryGuardErrorV1)]
    expect(errors).toHaveLength(248)
    for (const error of errors) {
      const native = historyGuardFailureText(locale, error)
      expect(native.trim()).not.toBe('')
      if (locale !== 'zh-CN') expect(native).not.toMatch(/\p{Script=Han}/u)
      expect(isKnownAuthorSaveFailure(error)).toBe(true)
      expect(authorSaveFailureText(locale, error)).toBe(native)
      expect(historyUIFailureText(locale, { cause: error, fallback: 'operationFailed' })).toBe(native)
      expect(authorSaveOriginalDiagnostic(error)).toBeUndefined()
      expect(historyUIOriginalDiagnostic({ cause: error, fallback: 'operationFailed' })).toBeUndefined()
      expect(Object.keys(error)).toEqual([])
      expect(JSON.stringify(error)).toBe('{}')
      expect(error.name).toBe('Error')
      expect(Object.getOwnPropertyDescriptor(error, 'kind')).toMatchObject({ enumerable: false, writable: false })
      expect(Reflect.set(error, 'kind', 'originInvalid')).toBe(false)
    }
  })
  it.each(SUPPORTED_LOCALES)('%s retains external diagnostics literally and never guesses identity from Chinese text', locale => {
    const owned = new HistoryGuardErrorV1('keywordMissing'), impostor = new Error(owned.message)
    const external = historyRecordGuardErrorV1('External 作者 label {x} $& 👩🏽‍🚀')
    for (const cause of [impostor, external]) {
      expect(cause).not.toBeInstanceOf(HistoryGuardErrorV1)
      expect(isKnownAuthorSaveFailure(cause)).toBe(false)
      expect(authorSaveOriginalDiagnostic(cause)).toBe(cause.message)
      expect(historyUIOriginalDiagnostic({ cause, fallback: 'operationFailed' })).toBe(cause.message)
      if (locale !== 'zh-CN') expect(historyUIFailureText(locale, { cause, fallback: 'operationFailed' })).not.toMatch(/\p{Script=Han}/u)
    }
    const barrier = new PendingEditFlushErrorV1([owned, external])
    expect(authorSaveFailureText(locale, barrier)).toContain(historyGuardFailureText(locale, owned))
    expect(authorSaveOriginalDiagnostic(barrier)).toBe(external.message)
    expect(historyUIOriginalDiagnostic({ cause: barrier, fallback: 'operationFailed' })).toBe(external.message)
  })
  it('keeps valid scope, explicit clearing and relative/integer chronology semantics', () => {
    expect(copyHistoryAuthorOriginV1({ version: 1, kind: 'world', scope: { projectId: 1, worldId: 2 } })).toEqual({ version: 1, kind: 'world', scope: { projectId: 1, worldId: 2 } })
    expect(copyHistoryAuthorOriginV1({ version: 1, kind: 'work', scope: { projectId: 1, worldId: 2, workId: 3 } })).toEqual({ version: 1, kind: 'work', scope: { projectId: 1, worldId: 2, workId: 3 } })
    expect(copyHistoryAuthorSelectionV1({ kind: 'all' })).toEqual({ kind: 'all' })
    expect(copyHistoryTextPatchV1({ overview: '', eraSystem: 'Original 作者 calendar' })).toEqual({ overview: '', eraSystem: 'Original 作者 calendar' })
    expect(['', ' ', '+1', '-1', '0'].map(parseHistoricalYearInputV1)).toEqual([null, null, 1, -1, 0])
  })
  it('keeps all owned validator labels explicit and source guards free from new inline natural-language errors', () => {
    const files: string[] = []
    const walk = (dir: string) => { for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name)
      if (entry.isDirectory()) walk(file)
      else if (/\.tsx?$/.test(file)) files.push(file)
    } }
    walk(path.resolve('src'))
    let calls = 0
    for (const file of files) {
      const text = fs.readFileSync(file, 'utf8')
      if (!text.includes('historyAuthorRecordV1')) continue
      const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true)
      const visit = (node: ts.Node) => {
        if (ts.isCallExpression(node) && node.expression.getText(source) === 'historyAuthorRecordV1') {
          calls++
          expect(ts.isObjectLiteralExpression(node.arguments[2]), `${file}:${source.getLineAndCharacterOfPosition(node.pos).line + 1}`).toBe(true)
        }
        ts.forEachChild(node, visit)
      }
      visit(source)
    }
    expect(calls).toBe(47)
    for (const file of ['src/lib/types/history.ts', 'src/stores/historical.ts']) {
      const text = fs.readFileSync(file, 'utf8'), source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true)
      const found: string[] = []
      const visit = (node: ts.Node) => {
        if (ts.isNewExpression(node) && node.expression.getText(source) === 'Error') found.push(node.getText(source))
        ts.forEachChild(node, visit)
      }
      visit(source)
      expect(found).toEqual([])
    }
    const file = 'src/stores/_factories.ts', text = fs.readFileSync(file, 'utf8')
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true)
    const protectedNames = new Set(['historyRootCompletionV1', 'assertHistoryTransactionV1', 'readAuthorPartition', 'authorActions'])
    const checked = new Set<string>(), found: string[] = []
    const inspect = (node: ts.Node) => {
      if (ts.isNewExpression(node) && node.expression.getText(source) === 'Error') found.push(node.getText(source))
      ts.forEachChild(node, inspect)
    }
    const visit = (node: ts.Node) => {
      const name = (ts.isFunctionDeclaration(node) || ts.isVariableDeclaration(node)) && node.name?.getText(source)
      if (name && protectedNames.has(name)) { checked.add(name); inspect(node) }
      else ts.forEachChild(node, visit)
    }
    visit(source)
    expect([...checked].sort()).toEqual([...protectedNames].sort()); expect(found).toEqual([])
  })
})
