import assert from 'node:assert/strict'
import test from 'node:test'
import ts from 'typescript'
import { createHash } from 'node:crypto'
import { collectProjectCopyBindings, collectNativeProjectCopyBindings } from './project-copy-bindings.mjs'
import { DESKTOP_ENTRY_SOURCE_KEYS, desktopEntryFromMessages } from './translation-table.mjs'
import { collectRepositorySource } from './collect-source-text.mjs'
import { findHan } from './inventory.mjs'

/** @param {string | Buffer} value */
const sha = value => createHash('sha256').update(value).digest('hex')
const original = '你好，{p0}', key = '/source_' + sha(original).slice(0, 24)
/** @type {[string, string, ...string[]]} */
const row = ['domain:project-source', key, original, 'Hello, {p0}', 'Bonjour, {p0}', 'Hallo, {p0}', 'Ciao, {p0}', 'Hola, {p0}']
const table = { version: 1, columns: ['catalog', 'key', 'zh-CN', 'en', 'fr', 'de', 'it', 'es'], rows: [row] }
/** @param {string} source */
const scan = source => collectProjectCopyBindings(ts.createSourceFile('src/pages/Test.tsx', source, ts.ScriptTarget.Latest, true))
/** @param {string} source */
const collect = source => collectRepositorySource({ table, includeEnglish: true,
  files: [{ path: 'src/pages/Test.tsx', area: 'application', status: 'text-scanned', sha256: sha(source), han: findHan(source) }], readFile: () => source })

test('native host bindings require the actual default/factory imports and preserve lexical shadowing', () => {
  /** @param {string} source */
  const scanNative = (source,file='scripts/desktop/updater.mjs') => collectNativeProjectCopyBindings(ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true))
  const prefix="import {nativeClientText} from './language.mjs';const sourceText=(key,params)=>nativeClientText('zh-CN',key,params);"
  const source=prefix+`export function installUpdater({text=sourceText}){return text('${key}')}`
  assert.equal(scanNative(source).length,1)
  for(const invalid of [source.replace('./language.mjs','./other.mjs'),source.replace("'zh-CN',key,params","'zh-CN','fixed',params"),source.replace('const sourceText','let sourceText'),
    prefix+`export function installUpdater({text=sourceText}){function inner(text){return text('${key}')}return inner(other)}`])assert.deepEqual(scanNative(invalid),[])
  assert.deepEqual(scanNative(source,'scripts/other.mjs'),[])
  assert.throws(()=>scanNative(source.replace(`text('${key}')`,`text('${key}',{})`)),/ARGUMENTS_INVALID/)
  const main=`import {createDesktopLanguage} from './language.mjs';let language;language=createDesktopLanguage({app});const text=language.text;text('${key}')`
  assert.equal(scanNative(main,'scripts/desktop/main.mjs').length,1)
  assert.deepEqual(scanNative(main.replace('const text=','language=other;const text='),'scripts/desktop/main.mjs'),[])
  assert.deepEqual(scanNative(main.replace('./language.mjs','./other.mjs'),'scripts/desktop/main.mjs'),[])
})

test('native desktop projection proves each actual displayed cell and rejects stale translations', () => {
  /** @type {Array<[string, string, ...string[]]>} */
  const rows=[['domain:project-source',DESKTOP_ENTRY_SOURCE_KEYS.Name,'叙事熔炉','StoryForge','Nom','Name','Nome','Nombre'],
    ['domain:project-source',DESKTOP_ENTRY_SOURCE_KEYS.Comment,'AI 写作工作区','AI writing workspace','Description','Beschreibung','Descrizione','Descripción']]
  const locales=table.columns.slice(2),nativeTable={...table,rows}
  const messages=Object.fromEntries(locales.map((locale,i)=>[locale,Object.fromEntries(rows.map(row=>[row[1],row[i+2]]))]))
  const source=desktopEntryFromMessages('Name=StoryForge\nComment=AI writing workspace\nExec=storyforge %U\n',messages)
  /** @param {string} text */
  const scanEntry=text=>collectRepositorySource({table:nativeTable,includeEnglish:true,
    files:[{path:'scripts/distribution/arch/storyforge.desktop',area:'native-clients',status:'text-scanned',sha256:sha(text),han:findHan(text)}],readFile:()=>text})
  const result=scanEntry(source)
  assert.equal(result.indexed[0].occurrences.length,14)
  assert.ok(result.indexed[0].occurrences.every(item=>item.binding==='bound-table-lookup'))
  assert.equal(result.indexed[0].uncollectedHanSpans.length,0)
  assert.throws(()=>scanEntry(source.replace('Comment[fr]=Description','Comment[fr]=Changed')),/PROJECTION_CHANGED/)
})

test('explicit-locale translators prove real scalar bindings with the same symbol and parameter boundaries', () => {
  const prefix = `import {projectCopyTranslator as forLocale} from '../i18n/project-copy'; `
  const result = collect(prefix + `const copy=forLocale(locale);copy.text('${key}',{p0:author});forLocale('en').parts('${key}',{p0:node})`)
  assert.equal(result.indexed[0].occurrences.length, 2)
  assert.ok(result.indexed[0].occurrences.every(o => o.binding === 'bound-table-lookup'))
  for (const code of [
    prefix + `function shadow(forLocale){return forLocale(locale).text('${key}',{p0:author})}`,
    prefix + `let copy=forLocale(locale);copy.text('${key}',{p0:author})`,
    `import type {projectCopyTranslator as forLocale} from '../i18n/project-copy';forLocale(locale).text('${key}',{p0:author})`,
    `import {projectCopyTranslator as forLocale} from '../other/project-copy';forLocale(locale).text('${key}',{p0:author})`,
  ]) assert.deepEqual(scan(code), [])
  assert.throws(() => scan(prefix + `forLocale().text('${key}')`), /ARGUMENTS_INVALID/)
  assert.throws(() => scan(prefix + `forLocale(...locales).text('${key}')`), /ARGUMENTS_INVALID/)
  assert.throws(() => scan(prefix + `forLocale(locale).text(dynamic)`), /KEY_INVALID/)
  assert.throws(() => collect(prefix + `forLocale(locale).text('${key}',{wrong:author})`), /PARAMETERS_CHANGED/)
})

test('master rows survive replacement of the final literal with real imported readers and React messages', () => {
  const source = `import { getProjectCopy as copy } from '../i18n/project-copy-browser';
import { useProjectCopy as useCopy, ProjectCopyMessage as Message } from '@/i18n/project-copy-react';
const captured = copy('en');
export function Panel() { const text = useCopy(); return <p title={text.text('${key}', {p0: author})}>
<Message id="${key}" params={{p0: authorNode}}/>{captured.text('${key}', {p0: author})}</p> }`
  const result = collect(source)
  assert.deepEqual(result.rows, [row])
  assert.equal(result.indexed[0].occurrences.length, 3)
  assert.ok(result.indexed[0].occurrences.every(item => item.binding === 'bound-table-lookup' && item.sourceHash === sha(original)))
  assert.equal(findHan(source).length, 0)
  assert.deepEqual(collect(`const label = 'unrelated';`).rows, [])
})

test('matching spellings, other modules and shadowed imports cannot claim a real binding', () => {
  assert.deepEqual(scan(`import { getProjectCopy as copy } from '../i18n/project-copy-browser';
function local(copy) { return copy().text('${key}', {p0: author}) }`), [])
  assert.deepEqual(scan(`import { ProjectCopyMessage as Copy } from '../not-project-copy-react'; const x=<Copy id="${key}" params={{p0: value}}/>`), [])
  assert.deepEqual(scan(`import type { getProjectCopy as copy } from '../i18n/project-copy-browser'; copy().text('${key}', {p0: author})`), [])
  assert.deepEqual(scan(`import {getProjectCopy as copy} from '../i18n/project-copy-browser'; let text=copy();text.text('${key}',{p0:author})`), [])
  assert.deepEqual(scan(`import {ProjectCopyMessage as Copy} from '../i18n/project-copy-react'; function f(Copy){return <Copy id="${key}" params={{p0:value}}/>}`), [])
})

test('unknown keys, wrong parameters and dynamic spreads fail before any table refresh', () => {
  const prefix = `import { getProjectCopy as copy } from '../i18n/project-copy-browser'; `
  assert.throws(() => collect(prefix + `copy().text('${key}', {wrong: author})`), /PARAMETERS_CHANGED/)
  assert.throws(() => collect(prefix + `copy().text('/source_000000000000000000000000')`), /SOURCE_MISSING/)
  assert.throws(() => scan(prefix + `copy().text('${key}', {...args})`), /PARAMETERS_DYNAMIC/)
  assert.throws(() => scan(prefix + `copy().text(dynamicKey, {p0: author})`), /KEY_INVALID/)
  assert.throws(() => scan(prefix + `copy().text('${key}', {p0: first, p0: second})`), /PARAMETERS_DUPLICATE/)
})

test('localized errors bind the original diagnostic witness without collecting it again or weakening source checks', () => {
  const prefix = `import {ProjectCopyError as CopyError} from '../i18n/project-copy-value'; `
  const source = prefix + 'throw new CopyError("' + key + '", `你好，${name}`, {p0: name})'
  const result = collect(source), file = result.indexed[0]
  assert.deepEqual(result.rows, [row])
  assert.equal(file.occurrences.length, 1)
  assert.equal(file.occurrences[0].kind, 'project-copy-error')
  assert.equal(file.occurrences[0].diagnosticSourceHash, sha(original))
  assert.ok(file.retainedTokens?.some(token => token.kind === 'legacy-diagnostic-original'))
  assert.deepEqual(file.uncollectedHanSpans, [])
  assert.throws(() => collect(prefix + `throw new CopyError('${key}', '另一条原始错误', {p0: name})`), /DIAGNOSTIC_CHANGED/)
  assert.throws(() => scan(prefix + `new CopyError('${key}', diagnostic, {p0: name})`), /DIAGNOSTIC_DYNAMIC/)
})

test('NodeNext diagnostic imports resolve to the same TypeScript reader and require exact witnesses', () => {
  const path = '../i18n/project-copy-value.js'
  const resolved = ts.resolveModuleName(path, 'src/pages/Test.tsx', { moduleResolution: ts.ModuleResolutionKind.NodeNext }, ts.sys)
  assert.equal(resolved.resolvedModule?.resolvedFileName, 'src/i18n/project-copy-value.ts')
  assert.equal(ts.sys.fileExists('src/i18n/project-copy-value.js'), false)
  const prefix = `import {ProjectCopyText as Fragment, ProjectCopyError as Failure} from '${path}'; `
  for (const name of ['Fragment', 'Failure']) {
    const source = prefix + 'new ' + name + '("' + key + '", `你好，${name}`, {p0: name})'
    const file = collect(source).indexed[0]
    assert.deepEqual(file.occurrences.map(item => item.binding), ['bound-table-lookup'])
    assert.equal(file.occurrences[0].diagnosticSourceHash, sha(original))
    assert.throws(() => collect(source.replace('你好', '改动')), /DIAGNOSTIC_CHANGED/)
    assert.throws(() => collect(source.replace('p0:', 'p1:')), /PARAMETER/)
    assert.deepEqual(scan(source.replace('../i18n/', '../other/')), [])
    assert.deepEqual(scan(source.replace('.js', '.mjs')), [])
    assert.deepEqual(scan(source.replace('import {', 'import type {')), [])
    assert.deepEqual(scan(prefix + `function shadow(${name}) { ` + source.slice(prefix.length) + ' }'), [])
  }
})

test('explicit instruction locale formatting retains exact legacy frames and rejects false bindings', () => {
  const prefix = `import {formatProjectCopyText as fmt,readPreparedProjectCopy as read} from '../i18n/project-copy-value'; `
  const source = prefix + 'export function message(locale,name){return fmt(locale,"' + key + '",`你好，${name}`,{p0:name})}'
  const result = collect(source)
  assert.deepEqual(result.rows, [row])
  assert.equal(result.indexed[0].occurrences[0].kind, 'project-copy-format')
  assert.equal(result.indexed[0].occurrences[0].diagnosticSourceHash, sha(original))
  assert.deepEqual(result.indexed[0].uncollectedHanSpans, [])
  assert.equal(scan(prefix + `read('en').text('${key}',{p0:name})`).length, 1)
  assert.throws(() => collect(prefix + `fmt('en','${key}','已改变的原文',{p0:name})`), /DIAGNOSTIC_CHANGED/)
  assert.throws(() => scan(prefix + `fmt('en','${key}',legacy,{p0:name})`), /DIAGNOSTIC_DYNAMIC/)
  assert.deepEqual(scan(prefix + `function shadow(fmt){return fmt('en','${key}','你好',{p0:name})}`), [])
  assert.deepEqual(scan(`import {formatProjectCopyText as fmt} from '../other';fmt('en','${key}','你好',{p0:name})`), [])
})

test('complete literal concatenation frames retain source and parameters while dynamic or changed frames remain rejected', () => {
  const prefix = `import {formatProjectCopyText as fmt,ProjectCopyError as CopyError} from '../i18n/project-copy-value'; `
  for (const frame of ['"你好" + `，${name}`', '("你好" + `，${name}`)']) {
    const source = prefix + `fmt('en','${key}',${frame},{p0:name});new CopyError('${key}',${frame},{p0:name})`
    const result = collect(source)
    assert.deepEqual(result.rows, [row])
    assert.equal(result.indexed[0].occurrences.length, 2)
    assert.ok(result.indexed[0].occurrences.every(o => o.diagnosticSourceHash === sha(original)))
    assert.deepEqual(result.indexed[0].uncollectedHanSpans, [])
  }
  for (const frame of ['"你好"+name', '1+`你好，${name}`', 'getPrefix()+`，${name}`', 'ok?"你好":"再见"']) {
    assert.throws(() => scan(prefix + `fmt('en','${key}',${frame},{p0:name})`), /DIAGNOSTIC_DYNAMIC/)
  }
  const wrong = prefix + "fmt('en','" + key + "',\"已改变\" + `，${name}`,{p0:name})"
  assert.throws(() => collect(wrong), /DIAGNOSTIC_CHANGED/)
})
