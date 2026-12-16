import assert from 'node:assert/strict'
import test from 'node:test'
import { bindProjectErrorStates } from './bind-project-error-states.mjs'
import { collectRepositorySource } from './collect-source-text.mjs'
import { findHan } from './inventory.mjs'
import ts from 'typescript'

/** @param {string} source
 * @param {import('./collect-source-text.mjs').SourceTable} [table]
 * @param {{noticeCallbacks?: boolean}} [options]
 */
function convert(source, table = {version:1,columns:['catalog','key','zh-CN','en','fr','de','it','es'],rows:[]}, options) {
  const file = 'src/components/Panel.tsx'
  const { indexed, rows } = collectRepositorySource({ table, includeEnglish: true,
    files: [{ path: file, area: 'application', status: 'text-scanned', han: findHan(source) }], readFile: () => source })
  return {...bindProjectErrorStates(file, source, indexed[0].occurrences, options),table:{...table,rows}}
}

test('feedback retains project identities and stable effect dependencies while author state remains untouched', () => {
  const source = `import {useState as state,useEffect} from 'react';
export function Panel(){const [error,setError]=state<string>(''),[draft,setDraft]=state('');
useEffect(()=>{try{read()}catch(cause){setError(cause instanceof Error?cause.message:String(cause))}},[]);
return <><p role="alert">{error}</p><input value={draft} onChange={event=>setDraft(event.target.value)}/><button onClick={()=>setError('读取失败')}>重试</button></>}`
  const result = convert(source)
  assert.equal(result.states.length, 1)
  assert.match(result.source, /\[error,setError\]=useSfProjectMessageState\(''\)/)
  assert.match(result.source, /\[draft,setDraft\]=state\(''\)/)
  assert.match(result.source, /value=\{draft\} onChange=\{event=>setDraft\(event.target.value\)\}/)
  assert.match(result.source, /preserveSfProjectMessage\(cause, cause instanceof Error \? cause.message : String\(cause\)\)/)
  assert.match(result.source, /\},\[setError\]\)/)
  assert.match(result.source, /setError\(new SfProjectCopyText/)
  assert.match(result.source, /useState as state/)
})

test('author inputs, escaping objects/setters, machine comparisons, memo captures and effects without dependencies stay pending', () => {
  const examples = [
    `const [message,setMessage]=useState('');return <input value={message} onChange={e=>setMessage(e.target.value)}/>`,
    `const [message,setMessage]=useState('');send({message});return <p>{message}</p>`,
    `const [error,setError]=useState('');return <Child onError={setError}>{error}</Child>`,
    `const [error,setError]=useState('');if(error==='权限不足')act();return <p>{error}</p>`,
    `const [error,setError]=useState('');const view=useMemo(()=> <p>{error}</p>,[]);return view`,
    `const [error,setError]=useState('');useEffect(()=>write());return <p>{error}</p>`,
    `const [notice,setNotice]=useState('');setNotice(previous=>previous?'完成':'等待');return <p>{notice}</p>`,
    `const [error,setError]=useState<''|'ready'>('');return <p>{error}</p>`,
  ]
  for (const body of examples) {
    const source = "import {useState,useEffect,useMemo} from 'react';export function Panel(){" + body + '}'
    const result = convert(source)
    assert.equal(result.source, source)
    assert.equal(result.states.length, 0)
    assert.equal(result.skipped.length, 1)
  }
})

test('fills existing project feedback hooks without replacing hooks or their callback identities', () => {
  const source = `import {useProjectMessageState as useFeedback} from '../i18n/project-message-state';
export function Panel(){const [notice,setNotice]=useFeedback('');return <><p>{notice}</p><button onClick={()=>setNotice(ok?'已保存':'尚未完成')}/></>}`
  const result = convert(source)
  assert.equal(result.states.length, 1)
  assert.equal(result.states[0].existingHook, true)
  assert.match(result.source, /\[notice,setNotice\]=useFeedback\(''\)/)
  assert.doesNotMatch(result.source, /useProjectMessageState as useSfProjectMessageState/)
  assert.equal(convert(result.source,result.table).source, result.source)
})

test('admits the existing child onNotice callback only while feedback values remain display-only', () => {
  const source = `import {useState} from 'react';export function Panel(){const [notice,setNotice]=useState('');return <><Child onNotice={setNotice}/><p>{notice}</p><button onClick={()=>setNotice('已完成')}/></>}`
  const result = convert(source)
  assert.equal(result.states.length, 1)
  assert.equal(result.states[0].callbackProps, 1)
  assert.match(result.source, /<Child onNotice=\{setNotice\}\/>/)
  for (const body of [
    '<Child onSave={setNotice}/><p>{notice}</p>',
    '<Child onNotice={setNotice}/><input value={notice}/>',
    '<Child onNotice={setNotice}/><p>{notice}</p>{persist(notice)}',
  ]) {
    const unsafe = `import {useState} from 'react';export function Panel(){const [notice,setNotice]=useState('');return <><button onClick={()=>setNotice('已完成')}/>${body}</>}`
    assert.equal(convert(unsafe).source, unsafe)
  }
})

test('captures template parameters once in original conversion order and keeps arbitrary author values verbatim', () => {
  const source = "import {useState} from 'react';export function Panel(){const [notice,setNotice]=useState('');return <><p>{notice}</p><button onClick={()=>setNotice(`保存 ${first()}，结果 ${second()}`)}/></>}"
  const result = convert(source)
  assert.equal(result.states.length, 1)
  const tree = ts.createSourceFile('Panel.tsx', result.source, ts.ScriptTarget.Latest, true)
  /** @type {string | undefined} */
  let expression
  /** @param {ts.Node} node */
  const visit = node => { if (ts.isCallExpression(node) && node.expression.getText(tree) === 'setNotice') expression = node.arguments[0].getText(tree); ts.forEachChild(node, visit) }
  visit(tree)
  assert.ok(expression)
  /** @type {string[]} */
  const events = []
  const author = 'Auteur 中文 {keep} 😀'
  class Copy {
    /** @param {string} key @param {string} original @param {Record<string, string>} params */
    constructor(key, original, params) { this.key=key;this.original=original;this.params=params }
    toString(){ return this.original }
  }
  /** @param {unknown} value */
  const capture = value => value instanceof Copy ? value : `${value}`
  function first() {
    events.push('first')
    return {
      /** @param {string} hint */
      [Symbol.toPrimitive](hint) {
        events.push(hint)
        return author
      },
    }
  }
  const value = new Function('SfProjectCopyText','captureSfFeedbackParameter','first','second',`return ${expression}`)(Copy,capture,
    first,()=>{events.push('second');return 7})
  assert.deepEqual(events,['first','string','second'])
  assert.equal(String(value),`保存 ${author}，结果 7`)
  assert.deepEqual(value.params,{p0:author,p1:'7'})
  assert.equal(convert(result.source,result.table).source,result.source)
})

test('rejects shadowed feedback hooks and leaves already-wrapped or purely dynamic notices unchanged', () => {
  for (const source of [
    `function useProjectMessageState(){return ['',()=>{}]}export function Panel(){const [notice,setNotice]=useProjectMessageState('');return <><p>{notice}</p><button onClick={()=>setNotice('完成')}/></>}`,
    `import {useProjectMessageState as feedback} from 'other';export function Panel(){const [notice,setNotice]=feedback('');return <><p>{notice}</p><button onClick={()=>setNotice('完成')}/></>}`,
    `import {useProjectMessageState as feedback} from '../i18n/project-message-state';export function Panel(){const [notice,setNotice]=feedback('');return <><p>{notice}</p><button onClick={()=>setNotice(ready ? first : second)}/></>}`,
  ]) assert.equal(convert(source).source, source)
})

test('propagates explicit UI message callbacks only after opt-in while rejecting raw or mixed contracts and shadowed callbacks', () => {
  const source = `import type {ProjectUiMessage as Notice} from '../i18n/project-message-state';
interface Props{onNotice:(value:Notice)=>void}export function Panel({onNotice}:Props){return <button onClick={()=>onNotice('方案已保存')}/>}`
  assert.equal(convert(source).source,source)
  const options={noticeCallbacks:true},result=convert(source,undefined,options)
  assert.equal(result.callbacks.length,1)
  assert.equal(result.states.length,0)
  assert.match(result.source,/onNotice\(new SfProjectCopyText/)
  assert.doesNotMatch(result.source,/useProjectMessageState as/)
  assert.equal(convert(result.source,result.table,options).source,result.source)
  for(const unsafe of [
    source.replace('value:Notice','value:string'),
    source.replace("'../i18n/project-message-state'","'other'"),
    source.replace('export function Panel','interface Other{onNotice:(value:string)=>void}export function Panel'),
    source.replace('onNotice}:Props){return','onNotice}:Props){const local=()=>{};onNotice=local;return'),
  ]) {
    assert.equal(convert(unsafe,undefined,options).source,unsafe)
  }
})
