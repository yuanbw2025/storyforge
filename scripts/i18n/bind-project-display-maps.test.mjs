import { test } from 'node:test'
import assert from 'node:assert/strict'
import ts from 'typescript'
import { createHash } from 'node:crypto'
import { bindProjectDisplayMaps } from './bind-project-display-maps.mjs'
import { collectProjectCopyBindings } from './project-copy-bindings.mjs'

function transform(source) {
  const tree = ts.createSourceFile('src/pages/Card.tsx', source, ts.ScriptTarget.Latest, true), occurrences = []
  function visit(node) {
    if (ts.isStringLiteralLike(node) && /\p{Script=Han}/u.test(node.text)) occurrences.push({ start: node.getStart(tree), end: node.end,
      line: tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1, params: [], references: [
        ['domain:project-source', '/source_' + createHash('sha256').update(node.text).digest('hex').slice(0, 24)],
      ] })
    ts.forEachChild(node, visit)
  }
  visit(tree)
  return bindProjectDisplayMaps('src/pages/Card.tsx', source, occurrences)
}

test('localizes only live display lookups and keeps option values and local declarations', () => {
  const result = transform(`'use client';
const LABELS:Record<string,string>={ready:'就绪',done:'完成'};
export function Card({value}:{value:string}){
 const statuses={draft:'草稿'};
 return <><span>{LABELS[value]}</span><option value={value}>{statuses[value]}</option></>
}`)
  assert.equal(result.bindings.length, 3)
  assert.match(result.source, /^'use client';\s*import/)
  const tree = ts.createSourceFile('src/pages/Card.tsx', result.source, ts.ScriptTarget.Latest, true)
  assert.equal(tree.statements.filter(ts.isVariableStatement).length, 0)
  assert.equal(collectProjectCopyBindings(tree).length, 3)
  assert.match(result.source, /<option value=\{value\}>\{statuses\[value\]\}/)
  assert.equal(transform(result.source).bindings.length, 0)
})

test('rejects machine, author, callback, comparison, mutation, escaping and implicit option consumers', () => {
  for (const read of [
    '<input value={LABELS[value]}/>',
    '<option>{LABELS[value]}</option>',
    '<textarea>{LABELS[value]}</textarea>',
    '<span>{LABELS[value]===value}</span>',
    '<span>{Object.values(LABELS).join(value)}</span>',
    '<span>{consume({LABELS})}</span>',
    '<span>{useMemo(()=>LABELS[value],[value])}</span>',
    '<span>{(LABELS[value]=value)}</span>',
    '<span>{other[LABELS[value]]}</span>',
  ]) {
    const source = `const LABELS={ready:'就绪'};export function Card({value}){return ${read}}`
    assert.equal(transform(source).source, source, read)
  }
  const exported = `export const LABELS={ready:'就绪'};export function Card({value}){return <span>{LABELS[value]}</span>}`
  assert.equal(transform(exported).source, exported)
  const escaped = `const LABELS={ready:'就绪'};const alias=LABELS;export function Card({value}){return <span>{LABELS[value]}</span>}`
  assert.equal(transform(escaped).source, escaped)
})

test('binds tuple labels and inline lookups while retaining IDs, icons and handlers', () => {
  const result = transform(`import { Icon } from 'icons';const NAV=[['today','今天',Icon],['settings','设置',Icon]] as const;
export function Card({value}){return <nav>{NAV.map(([id,label,Icon])=><button key={id} onClick={()=>select(id)}><Icon/>{label}</button>)}
<span>{({ready:'就绪'} as Record<string,string>)[value]}</span>
{[['all','全部']].map(([id,title])=><option value={id}>{title}</option>)}</nav>}`)
  assert.equal(result.bindings.length, 4)
  assert.match(result.source, /\['today',sfDisplayCopy.text\(/)
  assert.match(result.source, /<button key=\{id\} onClick=\{\(\)=>select\(id\)\}><Icon\/>\{label\}/)
  assert.match(result.source, /<option value=\{id\}>\{title\}/)
  for (const consumer of ['<option value={title}>{title}</option>', '<option>{title}</option>', '<button onClick={()=>select(title)}>{title}</button>']) {
    const source = `export function Card(){return <>{[['all','全部']].map(([id,title])=>${consumer})}</>}`
    assert.equal(transform(source).source, source)
  }
  const mutableIcon = `let Icon=First;const NAV=[['today','今天',Icon]];export function Card(){return <>{NAV.map(([id,label,Icon])=><button key={id}><Icon/>{label}</button>)}</>}`
  assert.equal(transform(mutableIcon).source, mutableIcon)
})
