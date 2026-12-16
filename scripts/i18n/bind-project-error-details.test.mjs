import assert from 'node:assert/strict'
import test from 'node:test'
import path from 'node:path'
import { Buffer } from 'node:buffer'
import { build } from 'esbuild'
import { bindProjectErrors } from './bind-project-errors.mjs'
import { bindProjectErrorDetails } from './bind-project-error-details.mjs'
import { bindProjectForwardedErrors } from './bind-project-forwarded-errors.mjs'
import { collectRepositorySource } from './collect-source-text.mjs'
import { findHan } from './inventory.mjs'
import { formatMessage } from '../../src/i18n/message-contract.mjs'

const file = 'src/lib/Pilot.ts'
/** @typedef {import('./collect-source-text.mjs').SourceTable} SourceTable */
/** @typedef {{message: string; formatNative?: (locale: string) => string}} RuntimeError */
/** @param {string} source @param {SourceTable} [table] */
function collect(source, table = { rows: [] }) {
  return collectRepositorySource({ table, includeEnglish: true,
    files: [{ path: file, area: 'application', status: 'text-scanned', han: findHan(source) }], readFile: () => source })
}
/** @param {string} source */
function convert(source) {
  const original = collect(source), table = { version: 1, columns: ['catalog', 'key', 'zh-CN', 'en', 'fr', 'de', 'it', 'es'], rows: original.rows }
  const errors = bindProjectErrors(file, source, original.indexed[0].occurrences).source
  const current = collect(errors, table)
  const result = bindProjectErrorDetails(file, errors, current.indexed[0].occurrences)
  const verified = collect(result.source, table)
  assert.deepEqual(verified.rows, original.rows)
  return { ...result, table }
}
/** @param {string} source */
async function executable(source) {
  const result = await build({ stdin: { contents: source, sourcefile: 'Pilot.ts', resolveDir: path.resolve('src/lib'), loader: 'ts' },
    bundle: true, write: false, format: 'esm', platform: 'node', target: 'es2020', logLevel: 'silent' })
  return import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].text).toString('base64'))
}
/** @param {Pick<typeof import('../../src/i18n/project-copy-value.js'), 'installProjectCopyReader'>} target
 * @param {SourceTable} table @param {(source: string) => string} translate */
function installFixtureCopy(target, table, translate) {
  const native = Object.fromEntries(table.rows.map(row => {
    const source = row[2] ?? row[3]
    assert.ok(typeof source === 'string')
    return [row[1], translate(source)]
  }))
  target.installProjectCopyReader(locale => ({ text: (key, params) => formatMessage(locale, key, native[key], params) }))
}
const helpers = 'function fail(message:string):never{throw new Error(`[parser] ${message}`)}\n'

test('native parser forwards retain fixed inner messages through existing captured wrappers and expression arrows', () => {
  const source = 'import * as parser from "./ttrpg/open-contract-parse";'
    + 'const fail=(message:string):never=>parser.fail(`[machine] ${message}`);'
    + 'function check(value:unknown,label:string){if(value===null)fail(`${label} 无效`)}'
    + 'check(null,"固定字段");fail("固定失败");check(author,authorLabel);'
  const original = collect(source), table = { version: 1, columns: ['catalog', 'key', 'zh-CN', 'en', 'fr', 'de', 'it', 'es'], rows: original.rows }
  const forwarded = bindProjectForwardedErrors(file, source, original.indexed[0].occurrences).source
  const result = bindProjectErrorDetails(file, forwarded, collect(forwarded, table).indexed[0].occurrences)
  assert.equal(result.bindings.length, 3)
  assert.deepEqual(result.helpers.map(h => h.function).sort(), ['check', 'fail'])
  assert.match(result.source, /message:string \| SfProjectCopyFragment/)
  assert.equal(result.source.match(/\bsfForwardedParameter\b/g)?.length, 2)
  assert.match(result.source, /check\(author,authorLabel\)/)
  assert.deepEqual(collect(result.source, table).rows, original.rows)
  assert.equal(bindProjectErrorDetails(file, result.source, collect(result.source, table).indexed[0].occurrences).bindings.length, 0)
  for (const changed of [
    forwarded.replace('sfForwardedP0}', 'sfForwardedP0.trim()}'),
    forwarded.replace('const fail=', 'let fail='),
    forwarded.replace('if(value===null)', 'consume(label);if(value===null)'),
  ]) {
    assert.notEqual(changed, forwarded)
    const rejected = bindProjectErrorDetails(file, changed, collect(changed, table).indexed[0].occurrences)
    assert.match(rejected.source, /check\(null,"固定字段"\)/)
  }
})

test('inline multi-parameter validation errors retain localized labels and original coercion order without changing valid author input', async () => {
  const source = 'function text(value:unknown,label:string,limit:number){if(typeof value!=="string")throw new Error(`${label} 必须是字符串，最多 ${limit} 字符`);return value}'
    + 'function nested(value:unknown,label:string,index:string){return text(value,`${label}[${index}].key`,100)}'
    + 'export function run(author,next){try{return nested(author,`固定字段 ${next()}`,"0")}catch(error){return error}}'
    + 'export function external(author,label){try{return text(author,label,100)}catch(error){return error}}'
    + 'export {installProjectCopyReader} from "../i18n/project-copy-value"'
  const result = convert(source), before = await executable(source), after = await executable(result.source)
  assert.equal(result.bindings.length, 1)
  assert.equal(result.paths, 1)
  /** @param {(input: unknown, next: () => unknown) => RuntimeError} run */
  const exercise = run => {
    /** @type {string[]} */
    const events = []
    const value = {
      /** @param {string} hint */
      [Symbol.toPrimitive](hint) { events.push('value:' + hint); return '作者 {keep} 😀' },
    }
    const error = run(null, () => { events.push('next'); return value })
    return { error, events }
  }
  const a = exercise(before.run), b = exercise(after.run)
  assert.equal(b.error.message, a.error.message); assert.equal(JSON.stringify(b.error), JSON.stringify(a.error))
  assert.deepEqual(b.events, a.events); assert.deepEqual(b.events, ['next', 'value:string'])
  installFixtureCopy(after, result.table, source => source.replace('固定字段', 'Field').replace('必须是字符串，最多', 'must be a string with at most').replace('字符', 'characters'))
  assert.ok(b.error.formatNative)
  assert.equal(b.error.formatNative('en'), 'Field 作者 {keep} 😀[0].key must be a string with at most 100 characters')
  assert.equal(after.external('Author 原文 😀', '作者标签'), before.external('Author 原文 😀', '作者标签'))
  assert.equal(after.external(null, '作者标签').formatNative('en'), '作者标签 must be a string with at most 100 characters')
})

test('inline wrappers do not make a label safe when it also reaches comparisons, mutation, return values or unknown consumers', () => {
  for (const use of ['consume(label)', 'if(label==="业务值")return value', 'label=label.trim()', 'return {label}']) {
    const source = 'function check(value:unknown,label:string){' + use + ';if(value===null)throw new Error(`${label} 无效`);return value}check(null,"业务值")'
    const result = convert(source)
    assert.equal(result.bindings.length, 0)
    assert.match(result.source, /label:string/)
    assert.match(result.source, /check\(null,"业务值"\)/)
  }
})

test('const block-arrow validators share the same diagnostic closure while mutable arrows and lexical arguments remain excluded', async () => {
  const source = 'const check=(value:unknown,label:string)=>{if(value===null)throw new Error(`${label} 无效`);return value};'
    + 'const nested=(value:unknown,label:string)=>{return check(value,`${label}.key`)};'
    + 'export function run(){try{return nested(null,"固定字段")}catch(error){return error}}'
    + 'export {installProjectCopyReader} from "../i18n/project-copy-value"'
  const result = convert(source), before = await executable(source), after = await executable(result.source)
  assert.equal(result.bindings.length, 1); assert.equal(result.paths, 1)
  assert.equal(after.run().message, before.run().message)
  installFixtureCopy(after, result.table, source => source.replace('固定字段', 'Field').replace('无效', 'invalid'))
  assert.equal(after.run().formatNative('en'), 'Field.key invalid')
  assert.equal(convert(source.replace('const check=', 'let check=')).bindings.length, 0)
  assert.equal(convert(source.replace('if(value===null)', 'consume(arguments[0]);if(value===null)')).bindings.length, 0)
})

test('a modified generated wrapper with a method call or extra field is not admitted as an inline diagnostic sink', () => {
  const source = 'function check(value:unknown,label:string){if(value===null)throw new Error(`${label} 无效`)}check(null,"固定字段")'
  const original = collect(source), table = { version: 1, columns: ['catalog', 'key', 'zh-CN', 'en', 'fr', 'de', 'it', 'es'], rows: original.rows }
  const errors = bindProjectErrors(file, source, original.indexed[0].occurrences).source
  const method = errors.replace('`${sfErrorP0} 无效`', '`${sfErrorP0.trim()} 无效`')
  assert.notEqual(method, errors)
  assert.equal(bindProjectErrorDetails(file, method, collect(method, table).indexed[0].occurrences).bindings.length, 0)
  const extra = errors.replace('{p0: sfErrorP0}', '{p0: sfErrorP0, extra: "data"}')
  assert.notEqual(extra, errors)
  assert.throws(() => collect(extra, table), /I18N_PROJECT_BINDING_PARAMETERS_CHANGED/)
})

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
  installFixtureCopy(after, result.table, source => source.replace('固定字段', 'Field').replace('无效', 'invalid'))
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
  /** @param {(input: unknown, next: () => unknown) => RuntimeError} run */
  const exercise = run => {
    /** @type {string[]} */
    const events = []
    const first = {
      /** @param {string} hint */
      [Symbol.toPrimitive](hint) { events.push('first:' + hint); return '作者原文 {p1}' },
    }
    const index = {
      /** @param {string} hint */
      [Symbol.toPrimitive](hint) { events.push('index:' + hint); return 10000 },
    }
    const error = run(first, () => { events.push('next'); return index })
    return { error, events }
  }
  const a = exercise(before.run), b = exercise(after.run)
  assert.deepEqual(b.events, ['first:string', 'next', 'index:string'])
  assert.deepEqual(b.events, a.events)
  assert.equal(b.error.message, a.error.message)
  assert.equal(JSON.stringify(b.error), JSON.stringify(a.error))
  installFixtureCopy(after, result.table, source => source.replace('固定字段', 'Fixed field').replace('无效', 'is invalid'))
  assert.ok(b.error.formatNative)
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
  installFixtureCopy(after, result.table, source => source.replace('固定字段', 'Fixed field').replace('无效', 'is invalid'))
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
  /** @type {string[]} */
  const events = []
  const value = {
    /** @param {string} hint */
    [Symbol.toPrimitive](hint) { events.push(hint); return '作者' },
  }
  /** @param {(value: unknown, tick: () => number) => string} fn */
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
