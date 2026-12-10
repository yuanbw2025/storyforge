import assert from 'node:assert/strict'
import test from 'node:test'
import path from 'node:path'
import { Buffer } from 'node:buffer'
import { build } from 'esbuild'
import { bindProjectErrors } from './bind-project-errors.mjs'
import { bindProjectErrorDetails } from './bind-project-error-details.mjs'
import { collectRepositorySource } from './collect-source-text.mjs'
import { findHan } from './inventory.mjs'
import { formatMessage } from '../../src/i18n/message-contract.mjs'

const file = 'src/lib/Pilot.ts'
function collect(source, table = { rows: [] }) {
  return collectRepositorySource({ table, includeEnglish: true,
    files: [{ path: file, area: 'application', status: 'text-scanned', han: findHan(source) }], readFile: () => source })
}
function convert(source) {
  const original = collect(source), table = { version: 1, columns: ['catalog', 'key', 'zh-CN', 'en', 'fr', 'de', 'it', 'es'], rows: original.rows }
  const errors = bindProjectErrors(file, source, original.indexed[0].occurrences).source
  const current = collect(errors, table)
  const result = bindProjectErrorDetails(file, errors, current.indexed[0].occurrences)
  const verified = collect(result.source, table)
  assert.deepEqual(verified.rows, original.rows)
  return { ...result, table }
}
async function executable(source) {
  const result = await build({ stdin: { contents: source, sourcefile: 'Pilot.ts', resolveDir: path.resolve('src/lib'), loader: 'ts' },
    bundle: true, write: false, format: 'esm', platform: 'node', target: 'es2020', logLevel: 'silent' })
  return import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].text).toString('base64'))
}
const helpers = 'function fail(message:string):never{throw new Error(`[parser] ${message}`)}\n'

test('a direct diagnostic-forwarding sink localizes proven helper inputs without adding a wrapper message', async () => {
  const source = 'import {ProjectCopyDiagnosticError as DiagnosticError} from "../i18n/project-copy-value";'
    + 'function fail(message:string):never{throw new DiagnosticError(message)}'
    + 'function check(value:unknown,label:string){if(value===null)fail(`${label} 无效`)}'
    + 'export function run(){try{check(null,"固定字段")}catch(error){return error}}'
    + 'export {installProjectCopyReader} from "../i18n/project-copy-value"'
  const result = convert(source), before = await executable(source), after = await executable(result.source)
  assert.equal(result.bindings.length, 2)
  const a = before.run(), b = after.run()
  assert.equal(b.message, a.message); assert.equal(JSON.stringify(b), JSON.stringify(a))
  const native = Object.fromEntries(result.table.rows.map(r => [r[1], (r[2] ?? r[3]).replace('固定字段', 'Field').replace('无效', 'invalid')]))
  after.installProjectCopyReader(locale => ({ text: (key, params) => formatMessage(locale, key, native[key], params) }))
  assert.equal(b.formatNative('en'), 'Field invalid')
  const fake = source.replace('../i18n/project-copy-value', '../other')
  assert.equal(convert(fake).bindings.length, 0)
})

test('diagnostic-only helper closure localizes nested field labels and paths, preserving author bytes and coercion order', async () => {
  const source = helpers + 'function check(value:unknown,label:string){if(value===null)fail(`${label} 无效`)}\n'
    + 'function nested(value:unknown,label:string,index:string){check(value,`${label}[${index}].key`)}\n'
    + 'export function run(first,next){try{nested(null,`固定字段 ${first}`,next())}catch(error){return error}}\n'
    + 'export {installProjectCopyReader} from "../i18n/project-copy-value"'
  const result = convert(source), before = await executable(source), after = await executable(result.source)
  assert.equal(result.bindings.length, 2)
  assert.equal(result.paths, 1)
  const exercise = run => {
    const events = []
    const first = { [Symbol.toPrimitive](hint) { events.push('first:' + hint); return '作者原文 {p1}' } }
    const error = run(first, () => { events.push('next'); return { [Symbol.toPrimitive](hint) { events.push('index:' + hint); return 10000 } } })
    return { error, events }
  }
  const a = exercise(before.run), b = exercise(after.run)
  assert.deepEqual(b.events, ['first:string', 'next', 'index:string'])
  assert.deepEqual(b.events, a.events)
  assert.equal(b.error.message, a.error.message)
  assert.equal(JSON.stringify(b.error), JSON.stringify(a.error))
  const native = Object.fromEntries(result.table.rows.map(r => [r[1], (r[2] ?? r[3]).replace('固定字段', 'Fixed field').replace('无效', 'is invalid')]))
  after.installProjectCopyReader(locale => ({ text: (key, params) => formatMessage(locale, key, native[key], params) }))
  assert.equal(b.error.formatNative('en'), '[parser] Fixed field 作者原文 {p1}[10000].key is invalid')
  assert.equal(b.error.message, a.error.message)
  assert.equal(JSON.stringify(b.error), '{}')
  let calls = 0
  assert.equal(after.run(Symbol('author'), () => calls++).message, before.run(Symbol('author'), () => calls++).message)
  assert.equal(calls, 0)
})

test('comparison, return, mutation, string methods and unknown consumers prevent tagged labels escaping into business logic', () => {
  for (const use of ["if(label==='固定字段')return", 'return label', 'label=label.trim()', 'consume(label)', 'return {label}', 'return [label]', 'consume(arguments[1])', 'eval("label")']) {
    const source = helpers + 'function check(value:unknown,label:string){' + use + ';fail(`${label} 无效`)}\n'
      + "export function run(){return check(null,'固定字段')}"
    const result = convert(source)
    assert.match(result.source, /check\(value:unknown,label:string\)/)
    assert.match(result.source, /check\(null,'固定字段'\)/)
  }
})

test('spread argument positions and reassigned helper functions are not assumed to be diagnostic calls', () => {
  const source = helpers + 'function check(value:unknown,label:string){if(value===null)fail(`${label} 无效`)}\n'
    + 'export function spread(args){check(...args,"固定字段")} '
  assert.match(convert(source).source, /check\(\.\.\.args,"固定字段"\)/)
  const reassigned = source + 'check=other; export function run(){check(null,"固定字段")}'
  const result = convert(reassigned)
  assert.match(result.source, /check\(value:unknown,label:string\)/)
  assert.match(result.source, /check\(null,"固定字段"\)/)
})

test('type witnesses and function-value injection preserve the diagnostic body while direct inputs are localized', async () => {
  const source = helpers + 'function check(value:unknown,label:string){if(value===null)fail(`${label} 无效`)}\n'
    + 'export type Helpers={fail:typeof fail;check:typeof check};const injected={fail,check};\n'
    + 'export function local(){try{check(null,"固定字段")}catch(error){return error}}\n'
    + 'export function external(value:string){try{injected.check(null,value)}catch(error){return error}}\n'
    + 'export {installProjectCopyReader} from "../i18n/project-copy-value"'
  const result = convert(source), before = await executable(source), after = await executable(result.source)
  assert.equal(result.bindings.length, 2)
  assert.equal(after.local().message, before.local().message)
  const author = 'Author / 作者 {keep}'
  assert.equal(after.external(author).message, before.external(author).message)
  const native = Object.fromEntries(result.table.rows.map(r => [r[1], (r[2] ?? r[3]).replace('固定字段', 'Fixed field').replace('无效', 'is invalid')]))
  after.installProjectCopyReader(locale => ({ text: (key, params) => formatMessage(locale, key, native[key], params) }))
  assert.equal(after.local().formatNative('en'), '[parser] Fixed field is invalid')
  assert.equal(after.external(author).formatNative('en'), `[parser] ${author} is invalid`)
})

test('destructuring, compound assignments and updates also invalidate a diagnostic helper binding', () => {
  for (const mutation of ['[check]=other', '({check}=other)', '({value:check}=other)', 'check ||= other', 'check++']) {
    const result = convert(helpers + 'function check(value:unknown,label:string){if(value===null)fail(`${label} 无效`)}\n'
      + mutation + ';export function run(){check(null,"固定字段")}')
    assert.match(result.source, /check\(value:unknown,label:string\)/)
    assert.match(result.source, /check\(null,"固定字段"\)/)
  }
})

test('comma expressions inside interpolation remain one ordered capture argument', async () => {
  const source = helpers + 'function check(label:string){fail(`${label} 无效`)}\n'
    + 'export function run(first,tick){try{check(`固定字段 ${tick(),first}`)}catch(error){return error.message}}'
  const result = convert(source), before = await executable(source), after = await executable(result.source)
  const events = []
  const value = { [Symbol.toPrimitive](hint) { events.push(hint); return '作者' } }
  const run = fn => { let ticks = 0; const message = fn(value, () => ticks++); return { message, ticks } }
  assert.deepEqual(run(after.run), run(before.run))
  assert.deepEqual(events, ['string', 'string'])
})

test('false imports and unsupported path prose remain unmodified', () => {
  const fake = 'import {ProjectCopyError as CopyError} from "../other";function fail(message:string):never{throw new CopyError("/source_000000000000000000000000",`prefix ${message}`,{p0:message})}fail("固定错误")'
  const original = collect(fake)
  assert.equal(bindProjectErrorDetails(file, fake, original.indexed[0].occurrences).source, fake)
  const result = convert(helpers + 'function check(label:string){fail(`${label.toLowerCase()} 无效`)}\nexport function run(){check("固定字段")}')
  assert.match(result.source, /check\(label:string\)/)
  assert.match(result.source, /check\("固定字段"\)/)
})
