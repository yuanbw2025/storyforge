import assert from 'node:assert/strict'
import test from 'node:test'
import { bindProjectErrorStates } from './bind-project-error-states.mjs'
import { collectRepositorySource } from './collect-source-text.mjs'
import { findHan } from './inventory.mjs'

function convert(source) {
  const file = 'src/components/Panel.tsx'
  const { indexed } = collectRepositorySource({ table: { rows: [] }, includeEnglish: true,
    files: [{ path: file, area: 'application', status: 'text-scanned', han: findHan(source) }], readFile: () => source })
  return bindProjectErrorStates(file, source, indexed[0].occurrences)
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
