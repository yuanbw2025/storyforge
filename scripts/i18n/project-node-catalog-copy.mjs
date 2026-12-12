import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {createServer} from 'vite'
import {collectCodeText} from './collect-source-text.mjs'
import {projectResourceRows} from './registered-project-copy.mjs'
import {messageCatalogSourceHash} from '../../src/i18n/catalog-source-contract.mjs'

const sourceFile='src/lib/node-authoring/catalog.ts',runtimeFile='src/i18n/node-catalog.ts',bindingFile='src/i18n/node-catalog-bindings.json'
const manifestFile='docs/roadmap/internationalization-node-catalog-copy-manifest.json',locales=['zh-CN','en','fr','de','it','es']
const sha=x=>createHash('sha256').update(x).digest('hex')
const fail=()=>{throw Error('I18N_NODE_CATALOG_PROJECTION_INVALID')}

/** Verify the actual existing per-template native bindings, including original
 * select values. No executable catalogue or stored graph is rewritten. */
export function nodeCatalogCopyPlan(source,templates,bindings,catalogs,table,dimensions=[]){
 if(bindings.version!==1||messageCatalogSourceHash(JSON.parse(JSON.stringify(templates)))!==bindings.sourceHash)fail()
 const resources=new Map(projectResourceRows(table).filter(r=>r.reference?.[0]==='domain:node-catalog').map(r=>[r.reference[1].slice(1),r]))
 const uses=[]
 const add=(template,field,key,original)=>{
  const row=resources.get(key)
  if(!row||row.source!==original||locales.some((locale,i)=>catalogs[locale]?.[key]!==row.row[i+2]))fail()
  uses.push({template,field,key:row.key,reference:row.reference,original})
 }
 if(Object.keys(bindings.templates).sort().join('|')!==templates.map(t=>t.id).sort().join('|'))fail()
 for(const template of templates){
  const map=bindings.templates[template.id]
  for(const field of ['label','description','category'])add(template.id,field,map[field],template[field])
  for(const direction of ['inputs','outputs'])for(const port of template[direction])add(template.id,direction+'.'+port.id,map[direction][port.id],port.label)
  for(const parameter of template.parameters??[]){
   const p=map.parameters[parameter.key]
   if(!p||p.options.length!==(parameter.options??[]).length)fail()
   add(template.id,'parameters.'+parameter.key+'.label',p.label,parameter.label)
   for(const [i,value]of(parameter.options??[]).entries())add(template.id,'parameters.'+parameter.key+'.options.'+i,p.options[i],value)
  }
 }
 const collected=collectCodeText(sourceFile,source,{includeEnglish:true})
 if(collected.parseErrors.length)fail()
 const entries=collected.records.map(record=>{
  let native
  if(record.params.length){
   const field=record.context==='CHARACTER_FIELD_TEMPLATES.description'?'description':record.context==='CHARACTER_FIELD_TEMPLATES.category'?'category':undefined
   if(!field||JSON.stringify(record.params)!=='["dimension.group"]'||!['角色维度：{p0}。','角色/{p0}'].includes(record.text)||!dimensions.length)fail()
   native=dimensions.map(d=>{
    const use=uses.find(u=>u.template==='character.field.'+d.key&&u.field===field)
    if(!use||use.original!==record.text.replace('{p0}',d.group))fail()
    return use
   })
  }else native=uses.filter(u=>u.original===record.text)
  if(!native.length)throw Error('I18N_NODE_CATALOG_COPY_UNMAPPED:'+record.line+':'+record.text)
  return{key:native[0].key,reference:native[0].reference,role:/defaultValue|ArrayLiteral/.test(record.context)?'stable-option-with-native-caption':'canonical-native-presentation',
   origin:{start:record.start,end:record.end,line:record.line,textHash:sha(record.text)},nativeUses:native.map(({template,field,reference})=>({template,field,reference}))}
 })
 return{entries,uses:uses.length}
}

export async function projectNodeCatalogCopy(root,write=false){
 let server;const fetch=globalThis.fetch,storages=new Map(['localStorage','sessionStorage'].map(name=>[name,Object.getOwnPropertyDescriptor(globalThis,name)]))
 try{
  // Imported canonical metadata has browser store dependencies. Supply only
  // empty process-local storage; never read the author's actual settings.
  for(const name of storages.keys()){
   const memory=new Map()
   Object.defineProperty(globalThis,name,{configurable:true,value:{getItem:key=>memory.get(key)??null,setItem:(key,value)=>memory.set(key,String(value)),removeItem:key=>memory.delete(key),clear:()=>memory.clear(),key:index=>[...memory.keys()][index]??null,get length(){return memory.size}}})
  }
  globalThis.fetch=()=>{throw Error('I18N_NODE_CATALOG_UNEXPECTED_NETWORK')}
  server=await createServer({configFile:false,root,appType:'custom',logLevel:'error',optimizeDeps:{noDiscovery:true,entries:[]},ssr:{optimizeDeps:{noDiscovery:true,include:[]}},server:{middlewareMode:true,watch:null,hmr:false}})
  const source=fs.readFileSync(path.join(root,sourceFile),'utf8'),{AUTHORING_NODE_CATALOG:templates}=await server.ssrLoadModule('/'+sourceFile)
  const {CHARACTER_DIMENSIONS:dimensions}=await server.ssrLoadModule('/src/lib/character/character-dimensions.ts')
  const bindings=JSON.parse(fs.readFileSync(path.join(root,bindingFile))),catalogs=Object.fromEntries(locales.map(locale=>[locale,JSON.parse(fs.readFileSync(path.join(root,'src/i18n/domains/node-catalog/'+locale+'.json')))]))
  const table=JSON.parse(fs.readFileSync(path.join(root,'i18n/translations.json'))),plan=nodeCatalogCopyPlan(source,templates,bindings,catalogs,table,dimensions)
  if(fs.readFileSync(path.join(root,sourceFile),'utf8')!==source)fail()
  const manifest={schema:'storyforge.i18n.node-catalog-copy.v1',source:{path:sourceFile,sha256:sha(source)},generatorHash:sha(fs.readFileSync(fileURLToPath(import.meta.url))),runtime:{path:runtimeFile,sha256:sha(fs.readFileSync(path.join(root,runtimeFile)))},
   bindings:{path:bindingFile,sha256:sha(fs.readFileSync(path.join(root,bindingFile)))},locales,templates:templates.length,nativeUses:plan.uses,wholeProjectAccepted:false}
  const content=JSON.stringify(manifest,null,2).replace(/\n}$/,',\n  "entries":[\n'+plan.entries.map(e=>JSON.stringify(e)).join(',\n')+'\n]\n}')+'\n'
  const file=path.join(root,manifestFile),changed=!fs.existsSync(file)||fs.readFileSync(file,'utf8')!==content
  if(write&&changed)fs.writeFileSync(file,content)
  return{origins:plan.entries.length,templates:templates.length,nativeUses:plan.uses,changed}
 }finally{try{if(server)await server.close()}finally{globalThis.fetch=fetch;for(const[name,descriptor]of storages)if(descriptor)Object.defineProperty(globalThis,name,descriptor);else delete globalThis[name]}}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.argv.length!==3||!['--write','--check'].includes(process.argv[2]))throw Error('I18N_NODE_CATALOG_COPY_MODE')
 const result=await projectNodeCatalogCopy(path.resolve(import.meta.dirname,'../..'),process.argv[2]==='--write');console.log(JSON.stringify(result));if(process.argv[2]==='--check'&&result.changed)process.exitCode=1
}
