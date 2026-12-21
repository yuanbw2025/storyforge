import assert from 'node:assert/strict'
import test from 'node:test'
import path from 'node:path'
import fs from 'node:fs'
import ts from 'typescript'
import { Buffer } from 'node:buffer'
import { build } from 'esbuild'
import { bindProjectForwardedErrors, NATIVE_PARSER_DIAGNOSTIC_ARGUMENTS, AVG_DIAGNOSTIC_ARGUMENTS } from './bind-project-forwarded-errors.mjs'
import { collectRepositorySource } from './collect-source-text.mjs'
import { findHan } from './inventory.mjs'
import { formatMessage } from '../../src/i18n/message-contract.mjs'

const file = 'src/lib/Pilot.ts'
/** @typedef {import('./collect-source-text.mjs').SourceTable} SourceTable */
/** @param {string} source @param {SourceTable} [table] */
function collect(source, table = { rows: [] }) {
  return collectRepositorySource({ table, includeEnglish: true,
    files: [{ path: file, area: 'application', status: 'text-scanned', han: findHan(source) }], readFile: () => source })
}
/** @param {string} source */
function convert(source) {
  const original = collect(source), table = { version: 1, columns: ['catalog', 'key', 'zh-CN', 'en', 'fr', 'de', 'it', 'es'], rows: original.rows }
  const result = bindProjectForwardedErrors(file, source, original.indexed[0].occurrences)
  /** @param {SourceTable['rows']} rows */
  const sorted = rows => [...rows].sort((a, b) => a[1].localeCompare(b[1]))
  assert.deepEqual(sorted(collect(result.source, table).rows), sorted(original.rows))
  return { ...result, table }
}
/** @param {string} source */
async function executable(source) {
  const result = await build({ stdin: { contents: source, sourcefile: 'Pilot.ts', resolveDir: path.resolve('src/lib'), loader: 'ts' },
    bundle: true, write: false, format: 'esm', platform: 'node', target: 'es2020', logLevel: 'silent' })
  return import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].text).toString('base64'))
}

test('reviewed native argument positions match actual fragment-aware parser signatures', () => {
  const cases = /** @type {const} */ ([
    ['../../src/lib/ttrpg/open-contract-parse.ts', NATIVE_PARSER_DIAGNOSTIC_ARGUMENTS],
    ['../../src/lib/avg/protocol-validation.ts', AVG_DIAGNOSTIC_ARGUMENTS],
  ])
  for (const [file, signatures] of cases) {
    const source = fs.readFileSync(new URL(file, import.meta.url), 'utf8')
    const tree = ts.createSourceFile('parser.ts', source, ts.ScriptTarget.Latest, true)
    const aliases = tree.statements.filter(ts.isImportDeclaration).flatMap(s => s.importClause?.namedBindings && ts.isNamedImports(s.importClause.namedBindings)
      ? s.importClause.namedBindings.elements.filter(e => e.propertyName?.text === 'ProjectCopyFragment').map(e => e.name.text) : [])
    const functions = new Map(tree.statements.filter(ts.isFunctionDeclaration).flatMap(f => f.name ? [[f.name.text, f]] : []))
    for (const [name, [index, min, max]] of Object.entries(signatures)) {
      const fn = functions.get(name), type = fn?.parameters[index]?.type
      assert.ok(fn && type && ts.isUnionTypeNode(type), name)
      assert.ok(type.types.some(t => t.kind === ts.SyntaxKind.StringKeyword), name)
      assert.ok(type.types.some(t => ts.isTypeReferenceNode(t) && aliases.includes(t.typeName.getText(tree))), name)
      assert.equal(fn.parameters.length, max, name)
      assert.equal(fn.parameters.filter(p => !p.initializer && !p.questionToken).length, min, name)
    }
  }
})

test('native labels are translated while author values, expected literals and enum identities remain exact', () => {
  const source = 'import * as parser from "./ttrpg/open-contract-parse";'
    + 'parser.text("作者原文","固定字段");parser.literal(author,"原始机器值","固定字段");'
    + 'parser.oneOf(author,["原始枚举"],"固定字段");'
  const result = convert(source)
  assert.equal(result.bindings.length, 3)
  assert.match(result.source, /parser\.text\("作者原文",new /)
  assert.match(result.source, /parser\.literal\(author,"原始机器值",new /)
  assert.match(result.source, /parser\.oneOf\(author,\["原始枚举"\],new /)
})

test('AVG labels resolve actual named imports and namespaces without tagging author values or schema identities', () => {
  const source = 'import {avgRecord as record} from "./avg/protocol-validation";'
    + 'import * as avg from "./avg/protocol-validation";'
    + 'record(author,["原始字段"],"固定字段");avg.avgEnum(author,["原始枚举"],"固定字段");'
    + 'avg.avgText("作者原文","固定字段");avg.avgNumber(author,"固定字段",0,100);'
    + 'function shadow(record){record(author,["原始字段"],"业务名称")}';
  const result = convert(source)
  assert.equal(result.bindings.length, 4)
  assert.match(result.source, /record\(author,\["原始字段"\],new /)
  assert.match(result.source, /avg\.avgEnum\(author,\["原始枚举"\],new /)
  assert.match(result.source, /avg\.avgText\("作者原文",new /)
  assert.match(result.source, /record\(author,\["原始字段"\],"业务名称"\)/)
  const unknown = source.replaceAll('./avg/protocol-validation', './avg/unknown')
  assert.equal(convert(unknown).bindings.length, 0)
})

test('native parser namespace and named aliases bind only fixed diagnostic arguments', () => {
  const source = 'import * as parser from "./ttrpg/open-contract-parse";'
    + 'import {fail as reject} from "./ttrpg/open-contract-parse";'
    + 'parser.fail(`固定错误 ${author}`);reject("固定失败");parser.fail(author);'
    + 'function other(parser){parser.fail("用户对象")};'
    + 'const local={fail(value){return value}};local.fail("业务内容");'
    + 'parser.text("作者内容","field");'
  const result = convert(source)
  assert.equal(result.bindings.length, 2)
  assert.match(result.source, /parser\.fail\(author\)/)
  assert.match(result.source, /parser\.fail\("用户对象"\)/)
  assert.match(result.source, /local\.fail\("业务内容"\)/)
  assert.match(result.source, /parser\.text\("作者内容","field"\)/)
  assert.equal(bindProjectForwardedErrors(file, result.source,
    collect(result.source, result.table).indexed[0].occurrences).bindings.length, 0)
  for (const prefix of ['import * as parser from "./unknown";', 'import type * as parser from "./ttrpg/open-contract-parse";']) {
    assert.equal(convert(prefix + 'parser.fail("固定失败")').bindings.length, 0)
  }
})

test('reviewed aliased diagnostic sink retains codes, legacy JSON, author bytes and coercion order', async () => {
  const source = 'import {narrativeFail as reject} from "./world-engine/narrative-json";'
    + 'export function run(first,next){try{reject("固定错误码",`固定字段 ${first} 无效 ${next()}`)}catch(error){return error}}'
    + 'export {installProjectCopyReader} from "../i18n/project-copy-value"'
  const result = convert(source), before = await executable(source), after = await executable(result.source)
  assert.equal(result.bindings.length, 1)
  /** @param {(author: unknown, next: () => unknown) => {message: string; code: string; formatNative?: (locale: string) => string}} run */
  function exercise(run) {
    /** @type {string[]} */
    const events = []
    const author = {
      /** @param {string} hint */
      [Symbol.toPrimitive](hint) { events.push('author:' + hint); return 'Author 原文 {p1}' },
    }
    const value = {
      /** @param {string} hint */
      [Symbol.toPrimitive](hint) { events.push('value:' + hint); return '後 😀' },
    }
    return { error: run(author, () => { events.push('next'); return value }), events }
  }
  const a = exercise(before.run), b = exercise(after.run)
  assert.deepEqual(b.events, a.events)
  assert.deepEqual(b.events, ['author:string', 'next', 'value:string'])
  assert.equal(b.error.message, a.error.message)
  assert.equal(JSON.stringify(b.error), JSON.stringify(a.error))
  assert.equal(b.error.code, '固定错误码')
  const copy = result.table.rows.find(r => r[1] === result.bindings[0].key)?.[2]
  assert.ok(typeof copy === 'string')
  /** @type {typeof import('../../src/i18n/project-copy-value.js').installProjectCopyReader} */
  const install = after.installProjectCopyReader
  install(locale => ({ text: (key, params) => formatMessage(locale, key, copy.replace('固定字段', 'Field').replace('无效', 'invalid'), params) }))
  assert.ok(b.error.formatNative)
  assert.equal(b.error.formatNative('en'), '[narrative-ir:固定错误码] Field Author 原文 {p1} invalid 後 😀')
  assert.equal(b.error.message, a.error.message)
  let calls = 0
  assert.equal(after.run(Symbol('author'), () => calls++).message, before.run(Symbol('author'), () => calls++).message)
  assert.equal(calls, 0)
})

test('only diagnostic branches are tagged; machine codes and unsupported expressions remain unchanged', () => {
  const source = 'import {narrativeFail as reject} from "./narrative-domain/json";'
    + 'reject("原始错误码",ok ? "缺失字段" : "字段重复");reject("code","字段"+value);'
    + 'function other(reject){reject("code","未知调用")}reject(...args)'
  const result = convert(source)
  assert.equal(result.bindings.length, 2)
  assert.match(result.source, /reject\("原始错误码",ok \?/)
  assert.match(result.source, /reject\("code","字段"\+value\)/)
  assert.match(result.source, /reject\("code","未知调用"\)/)
  assert.match(result.source, /reject\(\.\.\.args\)/)
  assert.equal(convert('import {narrativeFail} from "./other";narrativeFail("code","未知来源")').bindings.length, 0)
  assert.equal(convert('import * as api from "./narrative-domain/json";api.narrativeFail("code","动态入口")').bindings.length, 0)
})

test('a const forwarding alias widens only its diagnostic parameter and rejects unrelated arrow bodies', () => {
  const source = 'import {narrativeFail} from "./world-engine/narrative-json";'
    + 'const fail=(message:string):never=>narrativeFail("package",message);fail("固定失败");'
    + 'const other=(message:string)=>consume(message);other("业务值");'
  const result = convert(source)
  assert.equal(result.bindings.length, 1)
  assert.match(result.source, /message:string \| SfForwardedFragment/)
  assert.match(result.source, /other\("业务值"\)/)
})

test('comma interpolation remains one ordered capture argument', async () => {
  const source = 'import {narrativeFail} from "./world-engine/narrative-json";'
    + 'export function run(first,next){try{narrativeFail("code",`固定错误 ${first(), next()}`)}catch(error){return error}}'
  const result = convert(source), before = await executable(source), after = await executable(result.source)
  /** @param {(first: () => number, next: () => string) => {message: string}} run */
  function exercise(run) {
    /** @type {string[]} */
    const events = []
    const error = run(() => events.push('first'), () => { events.push('next'); return '作者' })
    return { message: error.message, events }
  }
  assert.deepEqual(exercise(after.run), exercise(before.run))
})

test('shared runtime integer labels bind only their imported diagnostic argument', () => {
  const source = 'import {assertProductRuntimeIntegerV1 as integer} from "./product/runtime-values";'
    + 'import * as runtime from "./product/runtime-values";'
    + 'integer(value,"动作序号",1,99);runtime.assertProductRuntimeIntegerV1(value,"检定难度",0,20);'
    + 'integer("作者原文",authorLabel,1,99);integer(value,"参数不完整",1);'
  const result = convert(source)
  assert.equal(result.bindings.length, 2)
  assert.match(result.source, /integer\(value,new \w+\("\/source_[a-f0-9]+",\s*"动作序号"\),1,99\)/)
  assert.match(result.source, /integer\("作者原文",authorLabel,1,99\)/)
  assert.match(result.source, /integer\(value,"参数不完整",1\)/)
  assert.equal(bindProjectForwardedErrors(file, result.source, collect(result.source, result.table).indexed[0].occurrences).bindings.length, 0)
})

test('same-named local or unrelated runtime validators do not receive tagged values', () => {
  for (const source of [
    'import {assertProductRuntimeIntegerV1 as integer} from "./unrelated/runtime-values";integer(value,"固定字段",1,99);',
    'function assertProductRuntimeIntegerV1(value,label,min,max){return label}assertProductRuntimeIntegerV1(value,"固定字段",1,99);',
    'import {assertProductRuntimeIntegerV1 as integer} from "./product/runtime-values";integer(...values,"固定字段",1,99);',
  ]) assert.equal(convert(source).source, source)
})

test('collection readers bind only the label and retain nested values and parser callbacks', () => {
  const source = 'import * as p from "./ttrpg/open-contract-parse";import {avgList as read} from "./avg/protocol-validation";'
    + 'p.nullable("原文",p.text,"固定字段");p.list(["原文"],"固定字段",p.text);'
    + 'read(["原文"],"固定字段",fn);p.keys(author,"固定字段");p.texts(author,"固定字段");'
    + 'p.list(author,"业务值");function shadow(read){read(author,"业务值",fn)}'
  const result = convert(source)
  assert.equal(result.bindings.length, 5)
  assert.match(result.source, /p\.nullable\("原文",p\.text,new /)
  assert.match(result.source, /p\.list\(\["原文"\],new /)
  assert.match(result.source, /read\(\["原文"\],new /)
  assert.match(result.source, /p\.list\(author,"业务值"\)/)
  assert.match(result.source, /read\(author,"业务值",fn\)/)
})
