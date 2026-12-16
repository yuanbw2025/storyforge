import assert from 'node:assert/strict'
import test from 'node:test'
import path from 'node:path'
import { Buffer } from 'node:buffer'
import { build } from 'esbuild'
import { inspectTypedDiagnosticClasses, bindTypedDiagnosticClasses, typedDiagnosticSinkResolver } from './typed-diagnostic-sinks.mjs'
import { bindProjectErrorDetails } from './bind-project-error-details.mjs'
import { bindProjectForwardedErrors } from './bind-project-forwarded-errors.mjs'
import { collectRepositorySource } from './collect-source-text.mjs'
import { findHan } from './inventory.mjs'
import { formatMessage } from '../../src/i18n/message-contract.mjs'

/** @typedef {(locale: string) => {text(key: string, params?: Parameters<typeof formatMessage>[3]): string}} TestCopyReader */

const file = 'src/lib/Pilot.ts'
const family = 'export class Failure extends Error {constructor(public readonly code:string,message:string){super(`[machine:${code}] ${message}`);this.name="Failure"}};'
/** @param {string} source @param {import('./collect-source-text.mjs').SourceTable} [table] */
function collect(source, table = { rows: [] }) {
  return collectRepositorySource({ table, includeEnglish: true,
    files: [{ path: file, area: 'application', status: 'text-scanned', han: findHan(source) }], readFile: () => source })
}
/** @param {string} source */
function convert(source) {
  const original = collect(source), table = { version: 1, columns: ['catalog', 'key', 'zh-CN', 'en', 'fr', 'de', 'it', 'es'], rows: original.rows }
  const specs = inspectTypedDiagnosticClasses(file, source), options = { resolveSink: typedDiagnosticSinkResolver(specs) }
  let current = bindTypedDiagnosticClasses(file, source, specs)
  const details = bindProjectErrorDetails(file, current, collect(current, table).indexed[0].occurrences, options)
  current = details.source
  const direct = bindProjectForwardedErrors(file, current, collect(current, table).indexed[0].occurrences, options)
  /** @param {readonly import('./translation-table.mjs').TranslationRow[]} rows */
  const sorted = rows => [...rows].sort((a, b) => a[1].localeCompare(b[1]))
  assert.deepEqual(sorted(collect(direct.source, table).rows), sorted(original.rows))
  return { source: direct.source, specs, bindings: [...details.bindings, ...direct.bindings], table }
}
/** @param {string} source */
async function executable(source) {
  const result = await build({ stdin: { contents: source, sourcefile: 'Pilot.ts', resolveDir: path.resolve('src/lib'), loader: 'ts' },
    bundle: true, write: false, format: 'esm', platform: 'node', target: 'es2020', logLevel: 'silent' })
  return import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].text).toString('base64'))
}

test('typed errors preserve machine codes, subclass identity, JSON and author coercion while displaying native text', async () => {
  const source = family + 'export function run(code,author,next){try{throw new Failure(code,`固定错误 ${author} 无效 ${next()}`)}catch(error){return error}}'
    + 'export {installProjectCopyReader} from "../i18n/project-copy-value"'
  const result = convert(source), before = await executable(source), after = await executable(result.source)
  assert.equal(result.specs.length, 1); assert.equal(result.bindings.length, 1)
  /** @param {(code: object, author: object, next: () => string) => Error & {formatNative(locale: string): string}} run */
  const exercise = run => {
    /** @type {string[]} */
    const events = []
    const code = {
      /** @param {string} hint */
      [Symbol.toPrimitive](hint) { events.push('code:' + hint); return '原错误码' },
    }
    const author = {
      /** @param {string} hint */
      [Symbol.toPrimitive](hint) { events.push('author:' + hint); return 'Author 原文 {p1}' },
    }
    const error = run(code, author, () => { events.push('next'); return '😀' })
    return { error, events }
  }
  const a = exercise(before.run), b = exercise(after.run)
  assert.deepEqual(b.events, a.events)
  assert.deepEqual(b.events, ['author:string', 'next', 'code:string'])
  assert.equal(b.error.message, a.error.message); assert.equal(JSON.stringify(b.error), JSON.stringify(a.error))
  assert.equal(b.error instanceof after.Failure, true); assert.equal(b.error.name, 'Failure')
  const sourceMessage = result.table.rows.find(row => row[1] === result.bindings[0].key)?.[2]
  assert.ok(typeof sourceMessage === 'string', 'Expected the original diagnostic message')
  const native = sourceMessage.replace('固定错误', 'Failure').replace('无效', 'invalid')
  after.installProjectCopyReader(/** @type {TestCopyReader} */ (locale => ({
    text: (key, params) => formatMessage(locale, key, native, params),
  })))
  assert.equal(b.error.formatNative('en'), '[machine:原错误码] Failure Author 原文 {p1} invalid 😀')
  assert.equal(b.error.message, a.error.message)
})

test('multi-parameter diagnostic closure translates labels and paths without changing validation or external input', async () => {
  const source = family + 'function fail(code:string,message:string):never{throw new Failure(code,message)}'
    + 'function check(value:unknown,label:string){if(value===null)fail("原码",`${label} 无效`)}'
    + 'function nested(value:unknown,label:string,index:string){check(value,`${label}[${index}].key`)}'
    + 'export function run(author){try{nested(null,"固定字段",author)}catch(error){return error}}'
    + 'export function external(author){try{check(null,author)}catch(error){return error}}'
    + 'export {installProjectCopyReader} from "../i18n/project-copy-value"'
  const result = convert(source), before = await executable(source), after = await executable(result.source)
  assert.equal(result.bindings.length, 2)
  const native = Object.fromEntries(result.table.rows.map(row => {
    const sourceMessage = row[2] ?? row[3]
    if (typeof sourceMessage !== 'string') throw Error('Expected the original diagnostic message')
    return [row[1], sourceMessage.replace('固定字段', 'Field').replace('无效', 'invalid')]
  }))
  after.installProjectCopyReader(/** @type {TestCopyReader} */ (locale => ({
    text: (key, params) => formatMessage(locale, key, native[key], params),
  })))
  assert.equal(after.run('作者').message, before.run('作者').message)
  assert.equal(after.run('作者').formatNative('en'), '[machine:原码] Field[作者].key invalid')
  assert.equal(after.external('作者自写中文').formatNative('en'), '[machine:原码] 作者自写中文 invalid')
})

test('ordinary dynamic errors keep Error coercion and unknown strings without requiring a loaded dictionary', async () => {
  const source = 'export class Failure extends Error{constructor(message:string){super(message)}}export function run(value){return new Failure(value)}'
  const result = convert(source), before = await executable(source), after = await executable(result.source)
  assert.equal(result.bindings.length, 0)
  for (const value of [undefined, null, '', '作者原文', 42]) {
    assert.equal(after.run(value).message, before.run(value).message)
    assert.equal(after.run(value).formatNative('en'), before.run(value).message)
    assert.equal(JSON.stringify(after.run(value)), JSON.stringify(before.run(value)))
  }
})

test('a literal-only typed forward does not add unused capture imports', () => {
  const result = convert(family + 'function fail(code:string,message:string):never{throw new Failure(code,message)}fail("code","固定失败")')
  assert.equal(result.bindings.length, 1)
  assert.doesNotMatch(result.source, /captureProjectCopyParameter/)
})

test('classes with reused messages, natural-language prefixes, custom formatting, shadowed Error or reassignment are excluded', () => {
  for (const source of [
    'class Failure extends Error{constructor(message:string){super(message);consume(message)}}',
    'class Failure extends Error{constructor(message:string){super(`错误：${message}`)}}',
    'class Failure extends Error{constructor(message:string){super(message)}formatNative(){return "x"}}',
    'class Failure extends Error{constructor(public message:string){super(message)}}',
    'class Failure extends Error{identity?:unknown;constructor(message:string){super(message)}}',
    'class Error{};class Failure extends Error{constructor(message:string){super(message)}}',
    'class Failure extends Error{constructor(message:string){super(message)}}Failure=Other',
  ]) assert.equal(inspectTypedDiagnosticClasses(file, source).length, 0)
})

test('unproven label consumers and reassigned forwards remain untagged; direct diagnostic branches still bind', () => {
  const source = family + 'function fail(code:string,message:string):never{throw new Failure(code,message)}'
    + 'function check(value,label:string){consume(label);fail("code",`${label} 无效`)}check(null,"业务值");'
    + 'fail("原始码",ok?"缺失字段":"重复字段");fail("code","拼接"+value);'
  const result = convert(source)
  assert.equal(result.bindings.length, 3)
  assert.match(result.source, /check\(null,"业务值"\)/)
  assert.match(result.source, /fail\("code","拼接"\+value\)/)
  assert.equal(convert(family + 'function fail(code:string,message:string):never{throw new Failure(code,message)}fail=other;fail("code","业务值")').bindings.length, 0)
})

test('direct aliased class imports resolve exact modules; shadows, barrels, spreads and private classes are excluded', () => {
  const specs = inspectTypedDiagnosticClasses('src/lib/actual.ts', family)
  const options = { resolveSink: typedDiagnosticSinkResolver(specs) }
  const source = 'import {Failure as Actual} from "./actual";new Actual("原始码","固定失败");'
    + 'function other(Actual){return new Actual("code","业务值")}new Actual(...args);'
  const result = bindProjectForwardedErrors(file, source, collect(source).indexed[0].occurrences, options)
  assert.equal(result.bindings.length, 1)
  for (const imported of ['./other', './barrel']) {
    const fake = source.replace('./actual', imported)
    assert.equal(bindProjectForwardedErrors(file, fake, collect(fake).indexed[0].occurrences, options).bindings.length, 0)
  }
  const privateSpecs = inspectTypedDiagnosticClasses('src/lib/actual.ts', family.replace('export class', 'class'))
  assert.equal(bindProjectForwardedErrors(file, source, collect(source).indexed[0].occurrences,
    { resolveSink: typedDiagnosticSinkResolver(privateSpecs) }).bindings.length, 0)
})
