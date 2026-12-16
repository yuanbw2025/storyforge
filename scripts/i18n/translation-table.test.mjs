import {test} from 'node:test'
import assert from 'node:assert/strict'
import {LOCALES,SOURCE_COLLECTION_CATALOG,tableFromCatalogs,catalogsFromTable,projectNativeClientResources,nativeClientSourceMessages,nativeClientSourceKeys,DESKTOP_ENTRY_SOURCE_KEYS,desktopEntryFromMessages} from './translation-table.mjs'
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {tmpdir} from 'node:os'

/** @typedef {import('./translation-table.mjs').TranslationRow} TranslationRow */
/** @typedef {import('./translation-table.mjs').TranslationTable} TranslationTable */
/** @typedef {{'a/b~c'?: {message: string}; count: {$plural: {one?: string; other: string}};
 * empty: string; numeric: number; newMessage?: string}} FixtureCatalog */
/** @returns {{id: string; values: Record<string, FixtureCatalog>}} */
const group=()=>({id:'core',values:Object.fromEntries(LOCALES.map(locale=>[locale,{
  'a/b~c':{message:locale==='zh-CN'?'完整正文\n{value} “台词”':'Full text\n{value} “dialogue”'},
  count:{$plural:locale==='zh-CN'?{other:'{count} 项'}:{one:'{count} item',other:'{count} items'}},
  empty:'', numeric:12,
}]))})

test('Linux launcher names and descriptions project all six master columns without changing invocation identities',()=>{
  const source='[Desktop Entry]\nType=Application\nName=StoryForge\nName[zh_CN]=叙事熔炉\nComment=AI writing workspace\nExec=storyforge %U\nIcon=storyforge\nTerminal=false\nCategories=Office;\nStartupWMClass=StoryForge\n'
  /** @type {TranslationRow[]} */
  const rows=[
    [SOURCE_COLLECTION_CATALOG,DESKTOP_ENTRY_SOURCE_KEYS.Name,'叙事熔炉','StoryForge','Nom français','Deutscher Name','Nome italiano','Nombre español'],
    [SOURCE_COLLECTION_CATALOG,DESKTOP_ENTRY_SOURCE_KEYS.Comment,'AI 写作工作区','AI writing workspace','Description française','Deutsche Beschreibung','Descrizione italiana','Descripción española'],
  ]
  const table={version:1,columns:['catalog','key',...LOCALES],rows}
  const messages=nativeClientSourceMessages(table,Object.values(DESKTOP_ENTRY_SOURCE_KEYS))
  const output=desktopEntryFromMessages(source,messages)
  for(const[i,locale]of LOCALES.entries())for(const[field,key]of Object.entries(DESKTOP_ENTRY_SOURCE_KEYS)){
    assert.ok(output.includes(`${field}[${locale==='zh-CN'?'zh_CN':locale}]=${messages[locale][key]}\n`))
    assert.equal(messages[locale][key],rows[field==='Name'?0:1][i+2])
  }
  /** @param {string} value */
  const machine=value=>value.split('\n').filter(/** @param {string} line */ line=>!/^(?:Name|Comment)(?:\[[^\]]+\])?=/.test(line))
  assert.deepEqual(machine(output),machine(source))
  assert.equal(desktopEntryFromMessages(output,messages),output)
  const invalid=structuredClone(messages);delete invalid.fr[DESKTOP_ENTRY_SOURCE_KEYS.Comment]
  assert.throws(()=>desktopEntryFromMessages(source,invalid),/TRANSLATION_MISSING/)
  assert.throws(()=>desktopEntryFromMessages(source.replace('Comment=AI writing workspace\n',''),messages),/FIELDS_MISSING/)
  const root=mkdtempSync(join(tmpdir(),'storyforge-desktop-entry-'))
  try{
    mkdirSync(join(root,'scripts/distribution/arch'),{recursive:true});mkdirSync(join(root,'i18n'))
    writeFileSync(join(root,'scripts/distribution/arch/storyforge.desktop'),source)
    writeFileSync(join(root,'i18n/translations.json'),JSON.stringify(table))
    assert.deepEqual(nativeClientSourceKeys(root),Object.values(DESKTOP_ENTRY_SOURCE_KEYS).sort())
    assert.ok(projectNativeClientResources(root,Object.fromEntries(LOCALES.map(locale=>[locale,{title:'Core'}])),{},true).includes('scripts/distribution/arch/storyforge.desktop'))
    assert.equal(readFileSync(join(root,'scripts/distribution/arch/storyforge.desktop'),'utf8'),output)
    assert.deepEqual(projectNativeClientResources(root,Object.fromEntries(LOCALES.map(locale=>[locale,{title:'Core'}])),{}),[])
  }finally{rmSync(root,{recursive:true,force:true})}
})

test('native source projection preserves six master cells and rejects missing, changed or malformed translations',()=>{
  const source='Invalid transfer {id}',key='/source_'+createHash('sha256').update(source).digest('hex').slice(0,24)
  /** @type {TranslationRow} */
  const row=[SOURCE_COLLECTION_CATALOG,key,'传输无效 {id}',source,'Transfert invalide {id}','Ungültige Übertragung {id}','Trasferimento non valido {id}','Transferencia no válida {id}']
  const table={version:1,columns:['catalog','key',...LOCALES],rows:[row]}
  const values=nativeClientSourceMessages(table,[key])
  for(const[i,locale]of LOCALES.entries())assert.equal(values[locale][key],row[i+2])
  /** @type {((t: TranslationTable) => void)[]} */
  const mutations=[t=>{t.rows[0][5]=null},t=>{t.rows[0][6]='Missing parameter'},t=>{t.rows[0][3]='Changed original'}]
  for(const mutation of mutations) {
    const invalid=structuredClone(table);mutation(invalid);assert.throws(()=>nativeClientSourceMessages(invalid,[key]))
  }
  assert.throws(()=>nativeClientSourceMessages(table,[key,key]))
  assert.throws(()=>nativeClientSourceMessages({...table,rows:[]},[key]))
})

test('native availability reads shipped source addresses and keeps core messages intact in both assets',()=>{
  const root=mkdtempSync(join(tmpdir(),'storyforge-native-sources-'))
  try{
    const source='Invalid transfer',key='/source_'+createHash('sha256').update(source).digest('hex').slice(0,24)
    mkdirSync(join(root,'scripts/desktop'),{recursive:true});mkdirSync(join(root,'i18n'))
    writeFileSync(join(root,'scripts/desktop/http-transport.mjs'),`text('${key}');text('${key}')`)
    writeFileSync(join(root,'i18n/translations.json'),JSON.stringify({version:1,columns:['catalog','key',...LOCALES],rows:[[SOURCE_COLLECTION_CATALOG,key,...LOCALES.map(locale=>locale==='en'?source:'Message '+locale)]]}))
    const messages=Object.fromEntries(LOCALES.map(locale=>[locale,{title:'Core '+locale}]))
    assert.deepEqual(nativeClientSourceKeys(root),[key]);projectNativeClientResources(root,messages,{},true)
    for(const file of ['scripts/desktop/locales.json','android/app/src/main/assets/storyforge-native-locales.json']) {
      const output=JSON.parse(readFileSync(join(root,file),'utf8'))
      for(const locale of LOCALES){assert.equal(output.messages[locale].title,messages[locale].title);assert.ok(output.messages[locale][key])}
    }
    assert.deepEqual(projectNativeClientResources(root,messages,{}),[])
    assert.throws(()=>projectNativeClientResources(root,Object.fromEntries(LOCALES.map(locale=>[locale,{[key]:'collision'}])),{}),/COLLISION/)
  }finally{rmSync(root,{recursive:true,force:true})}
})

test('native build assets are projected from the same columns and stale or missing copies are detected',()=>{
  const root=mkdtempSync(join(tmpdir(),'storyforge-native-i18n-'))
  try{
    const messages=Object.fromEntries(LOCALES.map(locale=>[locale,{message:locale==='zh-CN'?'原文':'Translated message'}])),catalog={en:{ready:false}}
    const missing=projectNativeClientResources(root,messages,catalog)
    assert.equal(missing.length,2)
    projectNativeClientResources(root,messages,catalog,true)
    assert.deepEqual(projectNativeClientResources(root,messages,catalog),[])
    for(const file of missing)assert.deepEqual(JSON.parse(readFileSync(join(root,file),'utf8')),{version:1,catalog,messages})
    writeFileSync(join(root,missing[0]),'{}')
    assert.deepEqual(projectNativeClientResources(root,messages,catalog),[missing[0]])
    projectNativeClientResources(root,{...messages,en:{message:'Edited translation'}},catalog,true)
    assert.equal(JSON.parse(readFileSync(join(root,missing[1]),'utf8')).messages.en.message,'Edited translation')
    assert.throws(()=>projectNativeClientResources(root,group().values,catalog),/plain string/)
  }finally{rmSync(root,{recursive:true,force:true})}
})

test('one table round-trips complete multiline text, pointers, plurals and nontext values in all six columns',()=>{
  const source=group(),table=tableFromCatalogs([source]),result=catalogsFromTable(JSON.parse(JSON.stringify(table)),[source])
  assert.deepEqual(table.columns,['catalog','key',...LOCALES])
  assert.equal(table.rows.length,4)
  assert.equal(result.missing.length,0)
  assert.deepEqual(result.values.get('core'),source.values)
})
test('refresh retains edits to a foreign column and discovers new source rows',()=>{
  const source=group(),before=tableFromCatalogs([source])
  before.rows[0][3]='An edited full translation\n{value}'
  source.values['zh-CN'].newMessage='新增文案'
  for(const locale of LOCALES.slice(1))source.values[locale].newMessage='New message'
  const after=tableFromCatalogs([source],before)
  assert.equal(after.rows[0][3],before.rows[0][3])
  assert.equal(after.rows.length,5)
})
test('refresh preserves collected source columns without projecting them into runtime catalogs',()=>{
  const source=group(),before=tableFromCatalogs([source])
  /** @type {TranslationRow} */
  const pending=[SOURCE_COLLECTION_CATALOG,'/source_0123456789abcdef01234567','完整未接入指令 {value}','Complete instruction {value}',null,null,null,null]
  before.rows.push(pending)
  const after=tableFromCatalogs([source],before)
  assert.deepEqual(after.rows.at(-1),pending)
  const result=catalogsFromTable(after,[source])
  assert.deepEqual(result.unbound,[SOURCE_COLLECTION_CATALOG+pending[1]])
  assert.equal(result.missing.length,4)
  assert.equal(result.values.has(SOURCE_COLLECTION_CATALOG),false)
  assert.deepEqual(result.values.get('core'),source.values)
  const duplicate=structuredClone(before);duplicate.rows.push(pending)
  assert.throws(()=>tableFromCatalogs([source],duplicate),/Duplicate collected/)
  assert.throws(()=>catalogsFromTable(duplicate,[source]),/duplicate/)
  const invalid=structuredClone(before),invalidRow=invalid.rows.at(-1)
  assert.ok(invalidRow)
  invalidRow[3]={text:'wrong cell'}
  assert.throws(()=>tableFromCatalogs([source],invalid),/Invalid collected/)
  const english=tableFromCatalogs([source]);english.rows.push([SOURCE_COLLECTION_CATALOG,'/source_abcdef0123456789abcdef01',null,'Original project instruction',null,null,null,null])
  assert.deepEqual(tableFromCatalogs([source],english).rows.at(-1),english.rows.at(-1))
  assert.equal(catalogsFromTable(english,[source]).missing.filter(key=>key.endsWith(':zh-CN')).length,1)
})
test('missing translation remains explicit and never becomes Chinese fallback',()=>{
  const source=group();delete source.values.es['a/b~c']
  const table=tableFromCatalogs([source]),result=catalogsFromTable(table,[source])
  assert.equal(table.rows[0][7],null)
  assert.deepEqual(result.missing,['core/a~1b~0c/message:es'])
  assert.deepEqual(result.values.get('core')?.es,{count:source.values.es.count,empty:'',numeric:12})
})
test('changed source text invalidates only its translation row instead of silently reapproving old copy',()=>{
  const source=group(),before=tableFromCatalogs([source])
  const original=source.values['zh-CN']['a/b~c']
  assert.ok(original)
  original.message='修改后的完整指令 {value}'
  const after=tableFromCatalogs([source],before)
  assert.deepEqual(after.rows[0].slice(3),[null,null,null,null,null])
  assert.deepEqual(after.rows.slice(1),before.rows.slice(1))
})
test('rejects duplicates, unknown catalogs, dropped sources and malformed pointer escapes before writing',()=>{
  const source=group(),table=tableFromCatalogs([source])
  /** @type {((table: TranslationTable) => unknown)[]} */
  const invalid=[x=>x.rows.push(x.rows[0]),x=>x.rows[0][0]='../../outside',x=>x.rows.pop(),x=>x.rows[0][1]='/bad~2escape']
  for(const mutate of invalid){
    const bad=structuredClone(table);mutate(bad)
    assert.throws(()=>catalogsFromTable(bad,[source]))
  }
})
test('legacy built-in source is read-only while its foreign columns remain editable',()=>{
  const source={id:'prompts',atomic:true,values:Object.fromEntries(LOCALES.map(locale=>[locale,{P:{name:locale,systemPrompt:'Full instruction'}}]))}
  const table=tableFromCatalogs([source]),translated={...source.values.en.P,systemPrompt:'Edited foreign instruction'}
  table.rows[0][3]=translated
  assert.deepEqual(catalogsFromTable(table,[source]).values.get('prompts')?.en.P,translated)
  table.rows[0][2]={...source.values['zh-CN'].P,name:'Changed legacy source'}
  assert.throws(()=>catalogsFromTable(table,[source]))
})
test('owned full-text editions reject changed originals, nontext cells and untranslated target text',()=>{
  const source={id:'raw:sample',rawText:true,values:Object.fromEntries(LOCALES.map(locale=>[locale,{body:locale==='zh-CN'?'完整原文':'Complete edition'}]))}
  const table=tableFromCatalogs([source])
  /** @type {((row: TranslationRow) => unknown)[]} */
  const invalid=[row=>row[2]='changed original',row=>row[3]='残留中文',row=>row[4]={body:'wrong cell type'}]
  for(const mutate of invalid){
    const bad=structuredClone(table);mutate(bad.rows[0]);assert.throws(()=>catalogsFromTable(bad,[source]))
  }
  assert.deepEqual(catalogsFromTable(table,[source]).values.get('raw:sample'),source.values)
})
