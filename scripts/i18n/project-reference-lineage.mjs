import fs from 'node:fs'
import {collectRepositorySource} from './collect-source-text.mjs'
import {findHan} from './inventory.mjs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'

const manifest='tests/fixtures/i18n/reference-package-lineage-20261221.json'
const manifestHash='a4b0e78a4dfc3e11bf41b0c831330bee3944aaa69183cc81b34608d45000db60'
const catalog='public/workshop/catalog.json'
/** @param {string|Buffer} bytes */
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
/** @returns {never} */
function reject(){ throw Error('I18N_REFERENCE_PACKAGE_LINEAGE_CHANGED') }
/** @typedef {{id:string;version:string;url:string;digest:string}} Entry */
/** @typedef {{path:string;sha256:string;plugin?:string;version?:string;digest?:string;current?:string;
 * currentDigest?:string;currentCode?:string;origins:[number,number,string,[string,string][],string|null][]}} PackageProof */
/** @typedef {import('./project-canonical-source-bindings.mjs').CanonicalSourceFile & {
 * historicalOriginal?:{manifest:string;manifestHash:string}}} PackageSource */

/** Older packages are still installable by version. Their published content must
 * remain byte-identical. Only retain an old UI origin when the current release
 * of that same plugin has a verified SDK lookup for its exact replacement.
 * @param {string} root @param {readonly PackageSource[]} indexed */
export function reconcileReferenceLineage(root,indexed){
  /** @param {string} file */
  const bytes=file=>fs.readFileSync(path.join(root,file))
  const proof=bytes(manifest), source=bytes(catalog)
  if(digest(proof)!==manifestHash)reject()
  /** @type {{catalog:string;items:PackageProof[]}} */
  const plan=JSON.parse(proof.toString())
  if(digest(source)!==plan.catalog)reject()
  /** @type {Entry[]} */
  const entries=JSON.parse(source.toString()).entries
  const files=new Map(indexed.map(f=>[f.path,f]))
  /** @param {Entry} entry */
  function bundle(entry){
    const file='public/workshop/'+entry.url
    if(entry.url!=='packages/'+entry.id+'-'+entry.version+'.sfplugin'||digest(bytes(file))!==entry.digest)reject()
    return execFileSync('unzip',['-p',path.join(root,file),'main.js'],{encoding:'utf8'})
  }
  // The standalone canonical check has no repository index. Recollect the
  // original TSX and package members so it validates the same exact spans.
  if(indexed.length===0){
    const table=JSON.parse(bytes('i18n/translations.json').toString())
    const sources=new Map()
    const inventory=plan.items.map(item=>{
      const entry=entries.find(e=>e.id===item.plugin&&e.version===item.version)
      const text=entry?bundle(entry):bytes(item.path).toString()
      sources.set(item.path,text)
      return {path:item.path,sha256:digest(text),area:'assets-examples-packages',
        status:'text-scanned',han:findHan(text)}
    })
    const live=collectRepositorySource({table,files:inventory,includeEnglish:true,readFile:file=>sources.get(file)})
    for(const member of live.indexed)files.set(member.path,member)
  }
  const link={manifest,manifestHash}
  let originals=0,urls=0
  for(const item of plan.items){
    const file=files.get(item.path)
    if(!file||file.sha256!==item.sha256)reject()
    let code,release=''
    if(item.plugin){
      const versions=entries.filter(row=>row.id===item.plugin)
      const current=versions[0],prior=versions.find(row=>row.version===item.version)
      if(!prior||!current||prior.digest!==item.digest||current.version!==item.current||
        current.digest!==item.currentDigest||item.path!=='public/workshop/'+prior.url+'!/main.js')reject()
      code=bundle(prior)
      release=bundle(current)
      if(digest(release)!==item.currentCode)reject()
    }else code=bytes(item.path).toString()
    if(digest(code)!==item.sha256)reject()
    for(const [start,end,hash,refs,key] of item.origins){
      const matches=file.occurrences?.filter(o=>o.start===start&&o.end===end)
      const origin=matches?.[0]
      if(!origin||matches?.length!==1||origin.binding!=='requires-review'||origin.textHash!==hash||
        JSON.stringify(origin.references)!==JSON.stringify(refs))reject()
      if(key===null){
        // Exact API request argument in the TSX source and both published bundles.
        const request=code.slice(start,end)
        if(request!=='`https://en.wikipedia.org/w/api.php?action=opensearch&format=json&origin=*&limit=6&search=${encodeURIComponent(query)}`'||
          !code.slice(0,start).endsWith('ctx.network.fetch(')||code[end]!==')')reject()
        origin.binding='retained-protocol-template'
        origin.canonicalProjection=link
        urls++
      }else{
        if(!item.plugin||item.version!=='1.0.0'||!['1.0.1','1.0.2'].includes(item.current??'')||
          !release.includes('.i18n.text("'+key+'"'))reject()
        origin.binding='retained-historical-original'
        file.historicalOriginal=link
        originals++
      }
    }
  }
  if(originals!==67||urls!==3)reject()
  return {...link,verifiedOrigins:0,canonicalBindings:0,retainedOrigins:70,retainedBindings:originals+urls,
    reviewedConsumers:[{path:catalog,sha256:plan.catalog}]}
}
