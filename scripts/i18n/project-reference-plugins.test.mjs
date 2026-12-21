import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {projectReferencePlugins, referencePluginCopyKeys} from './project-reference-plugins.mjs'

test('the current reference projection exactly matches shipped manifests, catalog digests and six source columns', async () => {
  const report=await projectReferencePlugins(path.resolve(import.meta.dirname,'../..'))
  assert.deepEqual(report.changedFiles,[])
  assert.equal(report.manifests,25); assert.equal(report.catalogEntries,24)
  assert.equal(report.keys,99); assert.equal(report.origins,147 + 2 * report.catalogEntries)
  const root = path.resolve(import.meta.dirname,'../..')
  const file = 'public/workshop/catalog.json'
  const catalog = JSON.parse(fs.readFileSync(path.join(root,file),'utf8'))
  /** @type {{origins:{path:string;pointer:string;key:string;textHash:string}[]}} */
  const projection = JSON.parse(fs.readFileSync(path.join(root,'docs/roadmap/internationalization-reference-plugin-manifest.json'),'utf8'))
  const entries = projection.origins.filter(origin=>origin.path===file)
  assert.equal(entries.length,48)
  for (const [index,entry] of catalog.entries.entries()) {
    for (const field of ['name','description']) {
      const ref=projection.origins.find(item=>item.path==='public/workshop/'+entry.url+'!/manifest.json' && item.pointer==='/'+field)
      assert.ok(ref)
      assert.deepEqual(entries.find(item=>item.pointer==='/entries/'+index+'/'+field),
        {...ref,path:file,pointer:'/entries/'+index+'/'+field})
    }
  }
})

test('a reference rule asset cannot advertise a package version different from its rule identity',async()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'storyforge-rule-version-'))
  /** @param {string} file @param {unknown} value */
  const write=(file,value)=>{fs.mkdirSync(path.dirname(path.join(root,file)),{recursive:true});fs.writeFileSync(path.join(root,file),JSON.stringify(value))}
  try{
    const repository=path.resolve(import.meta.dirname,'../..')
    const manifest=JSON.parse(fs.readFileSync(path.join(repository,'examples/plugins/harbor-rules/manifest.json'),'utf8'))
    const rules=JSON.parse(fs.readFileSync(path.join(repository,'examples/plugins/harbor-rules/assets/rules.json'),'utf8'))
    fs.mkdirSync(path.join(root,'i18n'),{recursive:true});fs.copyFileSync(path.join(repository,'i18n/translations.json'),path.join(root,'i18n/translations.json'))
    write('public/workshop/catalog.json',{entries:[]});write('examples/plugins/harbor-rules/manifest.json',manifest)
    write('examples/plugins/harbor-rules/assets/rules.json',{...rules,ruleSystemVersion:'0.0.0'})
    await assert.rejects(projectReferencePlugins(root),/I18N_REFERENCE_RULE_VERSION_MISMATCH/)
  }finally{fs.rmSync(root,{recursive:true,force:true})}
})

test('missing translations, schema-invalid native seeds and unsafe package origins cannot produce a successful reference projection', async () => {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'storyforge-reference-copy-'))
  /** @param {string} file @param {unknown} value */
  const write=(file,value)=>{fs.mkdirSync(path.dirname(path.join(root,file)),{recursive:true});fs.writeFileSync(path.join(root,file),JSON.stringify(value))}
  try {
    const table=JSON.parse(fs.readFileSync(new URL('../../i18n/translations.json',import.meta.url),'utf8'))
    const allRows=table.rows
    table.rows=table.rows.filter(/** @param {string[]} row */ row=>['/source_db3c7d76457e9c3eee80a50d','/source_df638a506a9ad8191fec9a4a'].includes(row[1]))
    const manifest={id:'test.reference',version:'1.0.0',name:table.rows.find(/** @param {string[]} row */ row=>row[1]==='/source_db3c7d76457e9c3eee80a50d')[2],description:table.rows.find(/** @param {string[]} row */ row=>row[1]==='/source_df638a506a9ad8191fec9a4a')[2]}
    write('i18n/translations.json',table); write('examples/plugins/reference/manifest.json',manifest); write('public/workshop/catalog.json',{entries:[]})
    fs.mkdirSync(path.join(root,'src/i18n'),{recursive:true}); fs.mkdirSync(path.join(root,'docs/roadmap'),{recursive:true})
    assert.deepEqual(referencePluginCopyKeys(root),[])
    await projectReferencePlugins(root,true)
    assert.equal(referencePluginCopyKeys(root).length,2)
    const missing=structuredClone(table); missing.rows[0][3]=null; write('i18n/translations.json',missing)
    await assert.rejects(projectReferencePlugins(root))
    const seed=allRows.find(/** @param {string[]} row */ row=>row[1]==='/source_c499ec83c91d203a288b63f3')
    write('i18n/translations.json',{...table,rows:[...table.rows,seed]})
    write('examples/plugins/reference/manifest.json',{...manifest,
      schemas:{card:{version:1,schema:{type:'object',properties:{text:{type:'string',maxLength:3}},required:['text'],additionalProperties:false}}},
      content:[{schemaId:'card',key:'sample',payload:{text:seed[2]}}],
    })
    // The original short source fits; its longer English translation does not.
    await assert.rejects(projectReferencePlugins(root))
    write('i18n/translations.json',table); write('public/workshop/catalog.json',{entries:[{id:manifest.id,url:'../outside.sfplugin'}]})
    await assert.rejects(projectReferencePlugins(root),/I18N_REFERENCE_PLUGIN_PACKAGE_UNSAFE/)
  } finally {fs.rmSync(root,{recursive:true,force:true})}
})
