import assert from 'node:assert/strict'
import test from 'node:test'
import ts from 'typescript'
import { createHash } from 'node:crypto'
import { bindProjectJsx } from './bind-project-jsx.mjs'
import { collectRepositorySource } from './collect-source-text.mjs'
import { collectProjectCopyBindings } from './project-copy-bindings.mjs'
import { findHan } from './inventory.mjs'

/** @param {string} value */
const sha = value => createHash('sha256').update(value).digest('hex')
/** @param {string} source */
function convert(source) {
  const file = 'src/pages/Test.tsx'
  const result = collectRepositorySource({ table: { rows: [] }, includeEnglish: true,
    files: [{ path: file, area: 'application', status: 'text-scanned', han: findHan(source) }], readFile: () => source })
  return { ...bindProjectJsx(file, source, result.indexed[0].occurrences), rows: result.rows }
}

test('rewrites complete JSX with raw author nodes and nested attributes while preserving expression order', () => {
  const source = `export function Panel(){return <section><p>欢迎，<strong title="作者名称">{author}</strong>！{counter++}</p><span> 保存 </span></section>}`
  const result = convert(source)
  assert.equal(result.bindings.length, 3)
  assert.match(result.source, /const sfProjectCopy = useSfProjectCopy\(\)/)
  assert.match(result.source, /p0: \(<strong title=\{sfProjectCopy\.text\(/)
  assert.match(result.source, /p1: \(counter\+\+\)/)
  assert.equal(result.source.match(/counter\+\+/g)?.length, 1)
  assert.match(result.source, /\{" "\}<SfProjectMessage id=.* \/>\{" "\}/)
  assert.equal(collectProjectCopyBindings(ts.createSourceFile('src/pages/Test.tsx', result.source, ts.ScriptTarget.Latest, true)).length, 3)
  assert.equal(result.rows.find(row => row[1] === '/source_' + sha('欢迎，{p0}！{p1}').slice(0, 24))?.[2], '欢迎，{p0}！{p1}')
})

test('leaves form values, module labels and dependency-captured attributes for explicit consumer integration', () => {
  const result = convert(`const title='静态标题'; export function Panel(){const memo=useMemo(()=> <p title="保留依赖">固定文字</p>,[]);return <input defaultValue="用户初值" value="已有值"/>}`)
  assert.match(result.source, /const title='静态标题'/)
  assert.match(result.source, /title="保留依赖"/)
  assert.match(result.source, /defaultValue="用户初值" value="已有值"/)
  assert.equal(result.skipped.length, 3)
  assert.doesNotMatch(result.source, /useProjectCopy as/)
  assert.match(result.source, /<SfProjectMessage/)
})

test('avoids existing names, retains directives and does not translate already registered-domain text', () => {
  const result = convert(`'use client';\nconst SfProjectMessage = 1; export const Panel=()=> <p>你好</p>`)
  assert.ok(result.source.startsWith("'use client';"))
  assert.match(result.source, /ProjectCopyMessage as SfProjectMessage2/)
  const registered = bindProjectJsx('src/pages/Test.tsx', 'const x=<p>保存</p>', [{
    kind: 'jsx-text', start: 11, end: 13, params: [], binding: 'requires-review',
    reusedExistingTranslation: true, references: [['core', '/save']],
  }])
  assert.equal(registered.source, 'const x=<p>保存</p>')
})

test('keeps implicit native option values stable, including entities, instead of inferring them from React components', () => {
  const result = convert(`export function Panel(){return <select><option> 风险 &amp; 成本 </option><option value="id">显示名称</option></select>}`)
  assert.match(result.source, /<option value=\{"风险 & 成本"\}>/)
  assert.match(result.source, /<option value="id"><SfProjectMessage/)
  assert.doesNotMatch(result.source, /风险 &amp; 成本/)
  assert.equal(result.bindings.length, 2)
})

test('translates rendered fallbacks and template attributes without changing author values, conditions or original coercion', () => {
  const result = convert('export function Panel(){return <p title={`${author}的资料`}>{work.title || "尚未命名"}{ready ? `第 ${count} 页` : "正在准备"}{value.includes("原始匹配")}</p>}')
  assert.match(result.source, /work\.title \|\| <SfProjectMessage/)
  assert.match(result.source, /ready \? <SfProjectMessage/)
  assert.match(result.source, /p0: \(`\$\{\(count\)\}`\)/)
  assert.match(result.source, /title=\{sfProjectCopy\.text\(/)
  assert.match(result.source, /p0: \(`\$\{\(author\)\}`\)/)
  assert.match(result.source, /value\.includes\("原始匹配"\)/)
  assert.equal(result.source.match(/work\.title/g)?.length, 1)
  assert.equal(result.bindings.length, 4)
})

test('binds conditional accessible labels while retaining raw conditions, values and callbacks', () => {
  const result = convert(`export function Panel(){return <button aria-label={kind==='关闭'?'开启声音':'关闭声音'} title={busy?'等待完成':'播放音频'} onClick={()=>setKind('关闭')} value={busy?'原值一':'原值二'}/>}`)
  assert.equal(result.bindings.length, 4)
  assert.match(result.source, /kind==='关闭'\?sfProjectCopy\.text\(/)
  assert.match(result.source, /onClick=\{\(\)=>setKind\('关闭'\)\}/)
  assert.match(result.source, /value=\{busy\?'原值一':'原值二'\}/)
  assert.equal(collectProjectCopyBindings(ts.createSourceFile('src/pages/Test.tsx', result.source, ts.ScriptTarget.Latest, true)).length, 4)
})

test('keeps conditional attributes captured in existing hook dependencies for explicit integration', () => {
  const source = `export function Panel(){return useMemo(()=> <button aria-label={busy?'处理':'开始'}/>,[busy])}`
  const result = convert(source)
  assert.equal(result.bindings.length, 0)
  assert.equal(result.source, source)
  assert.equal(result.skipped.length, 2)
})
