import assert from 'node:assert/strict'
import test from 'node:test'
import path from 'node:path'
import { build } from 'esbuild'
import { bindProjectErrors } from './bind-project-errors.mjs'
import { collectRepositorySource } from './collect-source-text.mjs'
import { findHan } from './inventory.mjs'

/** @param {string} source */
function convert(source) {
  const file = 'src/lib/Pilot.ts'
  const result = collectRepositorySource({ table: { rows: [] }, includeEnglish: true,
    files: [{ path: file, area: 'application', status: 'text-scanned', han: findHan(source) }], readFile: () => source })
  return bindProjectErrors(file, source, result.indexed[0].occurrences)
}
/** @param {string} source */
async function executable(source) {
  const result = await build({ stdin: { contents: source, sourcefile: 'Pilot.ts', resolveDir: path.resolve('src/lib'), loader: 'ts' },
    bundle: true, write: false, format: 'esm', platform: 'node', target: 'es2020', logLevel: 'silent' })
  return import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].text).toString('base64'))
}

test('real shared errors preserve diagnostic bytes, original template coercion order, author values and Symbol failures', async () => {
  const source = 'export function run(value, next){try{throw new Error(`无法读取 ${value}：${next()}`)}catch(error){return error}}'
  const result = convert(source), before = await executable(source), after = await executable(result.source)
  assert.equal(result.bindings.length, 1)
  /** @param {(value: unknown, next: () => unknown) => Error} fn */
  const exercise = fn => {
    /** @type {string[]} */
    const events = []
    const value = {
      /** @param {string} hint */
      [Symbol.toPrimitive](hint) { events.push('first:' + hint); return '作者原文 / texte {p1}' },
    }
    const next = () => {
      events.push('next')
      return {
        /** @param {string} hint */
        [Symbol.toPrimitive](hint) { events.push('second:' + hint); return 10000 },
      }
    }
    const error = fn(value, next)
    return { message: error.message, name: error.name, json: JSON.stringify(error), events }
  }
  assert.deepEqual(exercise(after.run), exercise(before.run))
  assert.deepEqual(exercise(after.run).events, ['first:string', 'next', 'second:string'])
  let calls = 0
  assert.equal(after.run(Symbol('source'), () => calls++).message, before.run(Symbol('source'), () => calls++).message)
  assert.equal(calls, 0)
})

test('nested constructors keep their original diagnostic evaluation and comments while options and local constructors stay pending', async () => {
  const source = `export function run(){try{throw new Error(/* 原始注释 */\`外层：\${new Error('内层错误')}\`)}catch(error){return error.message}}
export function custom(Error){return new Error('本地构造器')}
export function options(cause){return new Error('附带来源', {cause})}`
  const result = convert(source)
  assert.equal(result.bindings.length, 2)
  assert.equal(result.skipped.length, 2)
  assert.match(result.source, /原始注释/)
  assert.match(result.source, /new Error\('本地构造器'\)/)
  assert.match(result.source, /new Error\('附带来源', \{cause\}\)/)
  const before = await executable(source), after = await executable(result.source)
  assert.equal(after.run(), before.run())
})
