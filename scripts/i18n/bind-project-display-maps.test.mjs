import { test } from 'node:test'
import assert from 'node:assert/strict'
import ts from 'typescript'
import { createHash } from 'node:crypto'
import { bindProjectDisplayMaps } from './bind-project-display-maps.mjs'
import { collectProjectCopyBindings } from './project-copy-bindings.mjs'
import { collectCodeText } from './collect-source-text.mjs'

/** @param {string} source */
function transform(source) {
  const tree = ts.createSourceFile('src/pages/Card.tsx', source, ts.ScriptTarget.Latest, true)
  /** @type {import('./bind-project-display-maps.mjs').DisplayOccurrence[]} */
  const occurrences = []
  /** @param {ts.Node} node */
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

test('binds inline readonly checkbox and record captions while preserving selected machine keys', () => {
  const source = `export function Card({value,change}){return <>
{([['checked','本人已检查'],['reviewed','问题已登记']] as const).map(([key,label])=><label><input type="checkbox" checked={value[key]} onChange={e=>change(key,e.target.checked)}/>{label}</label>)}
{([{id:'main',label:'主线'}] as const).map(row=><button onClick={()=>change(row.id)}>{row.label}</button>)}
</>}`
  const result = transform(source)
  assert.equal(result.bindings.length, 3)
  assert.match(result.source, /checked=\{value\[key\]\} onChange=\{e=>change\(key,e.target.checked\)\}/)
  assert.match(result.source, /onClick=\{\(\)=>change\(row.id\)\}/)
  assert.equal(transform(result.source).bindings.length, 0)
  const unsafe = `export function Card({change}){return <>{([['key','标题']] as const).map(([key,label])=><button onClick={()=>change(label)}>{label}</button>)}</>}`
  assert.equal(transform(unsafe).source, unsafe)
})

test('binds joined display-only caption lookups and rejects stored, side-effect and mixed consumers', () => {
  const source = `const LABELS={ready:'就绪',done:'完成'};export function Card({keys}){return <p>{keys.map(key=>LABELS[key]).join('、')}</p>}`
  const result = transform(source)
  assert.equal(result.bindings.length, 2)
  assert.match(result.source, /keys.map\(key=>LABELS\[key\]\).join\('、'\)/)
  assert.equal(collectProjectCopyBindings(ts.createSourceFile('src/pages/Card.tsx', result.source, ts.ScriptTarget.Latest, true)).length, 2)
  for (const read of [
    '<input value={keys.map(key=>LABELS[key]).join(",")}/>',
    '<p>{keys.map(key=>save(LABELS[key])).join(",")}</p>',
    '<p>{keys.map(async key=>LABELS[key]).join(",")}</p>',
    '<p>{keys.map(key=>LABELS[key]).join(separator)}</p>',
    '<><p>{keys.map(key=>LABELS[key]).join(",")}</p><input value={LABELS.ready}/></>',
  ]) {
    const unsafe = `const LABELS={ready:'就绪'};export function Card({keys,separator}){return ${read}}`
    assert.equal(transform(unsafe).source, unsafe, read)
  }
})

test('binds only directly displayed parameters of closed local render helpers', () => {
  const result = transform(`export function Card({value,change}){
 const field=(id:string,label:string,min:number)=><label key={id}>{label}<input value={value[id]} min={min} onChange={e=>change(id,e.target.value)}/></label>;
 return <>{field('title','标题',1)}{field('name','姓名',2)}</>
}`)
  assert.equal(result.bindings.length, 2)
  assert.match(result.source, /field\('title',sfDisplayCopy.text\(/)
  assert.match(result.source, /field\('name',sfDisplayCopy.text\(/)
  assert.match(result.source, /key=\{id\}>\{label\}<input value=\{value\[id\]\} min=\{min\} onChange=\{e=>change\(id,e.target.value\)\}/)
  assert.equal(collectProjectCopyBindings(ts.createSourceFile('src/pages/Card.tsx', result.source, ts.ScriptTarget.Latest, true)).length, 2)
  assert.equal(transform(result.source).bindings.length, 0)
})

test('rejects helper captions used as data, identities, conditions, callbacks or escaped values', () => {
  for (const body of ['<input value={label}/>', '<label key={label}>{label}</label>', '<label>{label === "标题" ? "x" : "y"}</label>', '<label>{label && "x"}</label>', '<button onClick={()=>save(label)}>{label}</button>', '<option>{label}</option>', '<label>{other(label)}</label>', '<label>{label}{eval("label")}</label>']) {
    const source = `export function Card(){const field=(id,label)=>${body};return <>{field('id','标题')}</>}`
    assert.equal(transform(source).source, source, body)
  }
  for (const usage of ['const escaped=field;', 'field("id","标题");', 'const memo=useMemo(()=>field("id","标题"),[]);']) {
    const source = `export function Card(){const field=(id,label)=><label>{label}</label>;${usage}return <>{field('id','标题')}</>}`
    assert.equal(transform(source).source, source, usage)
  }
  const moduleHelper = `export const field=(id,label)=><label>{label}</label>;export function Card(){return <>{field('id','标题')}</>}`
  assert.equal(transform(moduleHelper).source, moduleHelper)
})

test('shared private render helpers keep their bodies and give each component a live reader', () => {
  const helper = `function caption(id,label){return <label key={id}>{label}</label>}`
  const source = `${helper}\nconst hint=(label)=><p>{label}</p>;export function First(){return <>{caption('id','标题')}{hint('提示')}</>}export function Second(){return <>{caption('other','姓名')}</>}`
  const result = transform(source)
  assert.equal(result.bindings.length, 3)
  assert.ok(result.source.includes(helper))
  assert.match(result.source, /const hint=\(label\)=><p>\{label\}<\/p>/)
  assert.equal((result.source.match(/=useSfDisplayCopy\(\)/g) ?? []).length, 2)
  assert.equal(transform(result.source).bindings.length, 0)
  for (const extra of ['export {caption};', 'const escaped=caption;', 'caption("id","标题");']) {
    const unsafe = `${helper}${extra}export function Card(){return <>{caption('id','标题')}</>}`
    assert.equal(transform(unsafe).source, unsafe)
  }
})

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

test('handles Object.entries and imported message parameters without changing selected values', () => {
  const result = transform(`import { ProjectCopyMessage as Message } from '../i18n/project-copy-react';
const LABELS={ready:'就绪',done:'完成'};
export function Card({value}){return <><select value={value}>{Object.entries(LABELS).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select>
<Message id="/source_0123456789abcdef01234567" params={{p0:LABELS[value]}}/></>}`)
  assert.equal(result.bindings.length, 2)
  assert.match(result.source, /<option key=\{id\} value=\{id\}>\{label\}/)
  for (const read of ['<option value={label}>{label}</option>', '<option>{label}</option>']) {
    const source = `const LABELS={ready:'就绪'};export function Card(){return <>{Object.entries(LABELS).map(([id,label])=>${read})}</>}`
    assert.equal(transform(source).source, source)
  }
  const shadow = `const Object={entries:consume};const LABELS={ready:'就绪'};export function Card(){return <>{Object.entries(LABELS).map(([id,label])=><p>{label}</p>)}</>}`
  assert.equal(transform(shadow).source, shadow)
  const customMessage = `const LABELS={ready:'就绪'};export function Card({value}){return <Message params={{p0:LABELS[value]}}/>}`
  assert.equal(transform(customMessage).source, customMessage)
})

test('binds proven record fields and rejects escaping, mutating or author-facing label values', () => {
  const result = transform(`import { Icon } from 'icons';
const ITEMS=[{id:'ready',label:'就绪',hint:'提示',icon:Icon}];
export function Card(){return <>{ITEMS.map(row=><button key={row.id} onClick={()=>select(row.id)} title={row.hint}><row.icon/>{row.label}</button>)}
{[{id:'draft',label:'草稿'}].map(({id,label})=><option value={id}>{label}</option>)}</>}`)
  assert.equal(result.bindings.length, 3)
  assert.match(result.source, /id:'ready',label:sfDisplayCopy.text\(/)
  assert.match(result.source, /onClick=\{\(\)=>select\(row.id\)\}/)
  assert.match(result.source, /<option value=\{id\}>\{label\}/)
  for (const consumer of [
    '<option value={row.label}>{row.label}</option>',
    '<option>{row.label}</option>',
    '<button onClick={()=>select(row.label)}>{row.label}</button>',
    '<button onClick={()=>consume(row)}>{row.label}</button>',
    '<button onClick={()=>{row.id="other"}}>{row.label}</button>',
    '<button onClick={()=>{delete row.id}}>{row.label}</button>',
  ]) {
    const source = `const ITEMS=[{id:'draft',label:'草稿'}];export function Card(){return <>{ITEMS.map(row=>${consumer})}</>}`
    assert.equal(transform(source).source, source, consumer)
  }
})

test('keeps fixed scalar option values and handler inputs while translating only their display', () => {
  const result = transform(`export function Card(){return <>{['长篇','短篇'].map(kind=><option key={kind}>{kind}</option>)}
{['草稿','完成'].map(label=><button key={label} onClick={()=>select(label)}>{label}</button>)}</>}`)
  assert.equal(result.bindings.length, 4)
  assert.match(result.source, /\['长篇',sfDisplayCopy.text\(/)
  assert.match(result.source, /map\(\(\[kind,sfDisplayLabel\]\)=>/)
  assert.match(result.source, /<option key=\{kind\} value=\{kind\}>\{sfDisplayLabel\}/)
  assert.match(result.source, /onClick=\{\(\)=>select\(label\)\}/)
  for (const callback of [
    'label=><option>{label} / extra</option>',
    'label=>{label=other;return <span>{label}</span>}',
    '(label,index,array)=><span>{label}</span>',
    'function(label){return <span>{arguments[0]}</span>}',
  ]) {
    const source = `export function Card(){return <>{['草稿'].map(${callback})}</>}`
    assert.equal(transform(source).source, source)
  }
})

test('rejects alternate callback argument access to the original label-bearing data', () => {
  for (const source of [
    `export function Card(){return <>{[['id','草稿']].map(([id,label],i,array)=><button onClick={()=>consume(array)}>{label}</button>)}</>}`,
    `export function Card(){return <>{[['id','草稿']].map(function([id,label]){return <button onClick={()=>consume(arguments[0])}>{label}</button>})}</>}`,
    `export function Card(){return <>{[{id:'id',label:'草稿'}].map((row,i,array)=><button onClick={()=>consume(array)}>{row.label}</button>)}</>}`,
    `export function Card(){return <>{[{id:'id',label:'草稿'}].map(function(row){return <button onClick={()=>consume(arguments[0])}>{row.label}</button>})}</>}`,
  ]) assert.equal(transform(source).source, source)
})

test('binds nested scalar captions only through live display and the actual imported message parameters', () => {
  /** @param {string} source */
  const realTransform = source => bindProjectDisplayMaps('src/pages/Card.tsx', source,
    collectCodeText('src/pages/Card.tsx', source).records.map(row => ({ ...row, references: [
      ['domain:project-source', '/source_' + createHash('sha256').update(row.encodedText ?? row.text).digest('hex').slice(0, 24)],
    ] })))
  const result = realTransform(`import { ProjectCopyMessage as Message } from '../i18n/project-copy-react';
export function Card({ready,name,author}) { return <Message id="/source_0123456789abcdef01234567"
params={{p0:ready ? \`已就绪：\${name || '未知人物'}\` : '等待确认',p1:author}}/> }`)
  assert.equal(result.bindings.length, 3)
  assert.match(result.source, /p1:author/)
  assert.match(result.source, /p0: \(`\$\{\(name \|\| sfDisplayCopy.text\(/)
  const actualReader = realTransform(`import { useProjectCopy } from '../i18n/project-copy-react';
export function Card({ready}) { const copy=useProjectCopy();return <p>{copy.text('/source_0123456789abcdef01234567',{p0:ready?'就绪':'等待'})}</p> }`)
  assert.equal(actualReader.bindings.length, 2)
  for (const source of [
    `export function Card({ready}){return <Message params={{p0:ready?'就绪':'等待'}}/>}`,
    `import { ProjectCopyMessage as Message } from './custom';export function Card(){return <Message params={{p0:'就绪'}}/>}`,
    `export function Card(){const value=useMemo(()=> '就绪',[]);return <p>{value}</p>}`,
    `export function Card(){return <option value="就绪">{author}</option>}`,
    `export function Card(){const copy=custom();return <p>{copy.text('/source_0123456789abcdef01234567',{p0:'就绪'})}</p>}`,
  ]) assert.equal(realTransform(source).source, source)
})
