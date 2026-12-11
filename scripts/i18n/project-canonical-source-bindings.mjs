import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

const locales=['zh-CN','en','fr','de','it','es']
const hash=value=>createHash('sha256').update(value).digest('hex')
const isHash=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value)
const fail=()=>{throw Error('I18N_CANONICAL_SOURCE_BINDING_INVALID')}
const reviewedConsumers={
  "preview": [
    {
      "path": "ui-preview/src/catalog-localized.ts",
      "sha256": "b6ff3f56807b35929fdfee619c045b9303b832602ba048917cb2e4dfbee9176d"
    },
    {
      "path": "ui-preview/src/PreviewApp.tsx",
      "sha256": "e35730f22da8bca28fdf5996418fee252f5c6bc853f5b7c06fbb934a5130f591"
    },
    {
      "path": "ui-preview/src/main.tsx",
      "sha256": "68c5f9200f7df6a61b768295a0d9e573f41e005adab04d7895a5ba8ea4920c22"
    },
    {
      "path": "ui-preview/src/modal.tsx",
      "sha256": "c2d77a9a495159ee2bf8162b5dc2246db31e698ba5a51c90835f84e46d97ee70"
    },
    {
      "path": "ui-preview/src/views.tsx",
      "sha256": "49f381473717d8010c5a404686c522a23785e7add0feb2daac9435c6a3345fd8"
    },
    {
      "path": "ui-preview/src/players.tsx",
      "sha256": "55c239a202a58a0cf852d901e0890443f4d2e519ebc028644d89a85895fff858"
    },
    {
      "path": "ui-preview/src/workspaces.tsx",
      "sha256": "911e362c7c295e486bd5122bacb44dd918fde733e884ea727994106f82b50ed5"
    }
  ],
  "sourceLabels": [
    {
      "path": "src/i18n/registered-context.ts",
      "sha256": "bec9a01d8681ab2c304638b2d60f2a29bb7e952712263345dcdb025d22258d2b"
    },
    {
      "path": "src/lib/registry/assemble-context.ts",
      "sha256": "4b7a0d184453750c3a1506595e78bfe42cb45f730edff6f923570ea0bdc532a3"
    },
    {
      "path": "src/lib/agent/context-gateway-input.ts",
      "sha256": "9403860309de5a15b13e5f75e3e33dc52577c212d3d91a4974c5747aeabb9647"
    },
    {
      "path": "src/lib/agent/run/history-agent-durable.ts",
      "sha256": "956cd39988bae1fdd8c1b14e138c9609f6bcd7b0bac23fe24438d3eedd551577"
    }
  ],
  "artifactCaptions": [
    {
      "path": "src/components/text-game/TextOpenWorldCreatorArtifactBrowser.tsx",
      "sha256": "4adca27e67d9da53f0ed5ffe7133d06c32efa3dd4762f8767900dcb23320d42e"
    },
    {
      "path": "src/lib/open-world/creator-artifact-governance.ts",
      "sha256": "4104da307083fcc80f9b7be1a5123df4037cb5b7b03f5995f579d421b33d8ae2"
    }
  ]
}
const profiles={
 preview:{manifest:'docs/roadmap/internationalization-preview-catalog-manifest.json',script:'scripts/i18n/project-preview-catalog.mjs',schema:'storyforge.i18n.preview-catalog.v1',source:'ui-preview/src/catalog.ts',runtime:'ui-preview/src/catalog.generated.ts'},
 sourceLabels:{manifest:'docs/roadmap/internationalization-source-label-manifest.json',script:'scripts/i18n/registered-source-labels.mjs',schema:'storyforge.i18n.registered-source-labels.v1',source:'src/lib/registry/context-sources.ts',runtime:'src/i18n/registered-source-labels.generated.ts'},
 artifactCaptions:{manifest:'docs/roadmap/internationalization-artifact-captions-manifest.json',script:'scripts/i18n/project-artifact-captions.mjs',schema:'storyforge.i18n.artifact-captions.v1',source:'src/lib/open-world/creator-artifact-governance.ts',runtime:'src/i18n/creator-artifact-captions.generated.ts'},
}

/** Checked native presenters retain exact canonical definition positions.
 * This resolves their source role, not all other uses or the whole project. */
export function bindCheckedCanonicalSources(indexed,profileName,manifest,manifestHash) {
 const profile=profiles[profileName]
 if(!profile||manifest.schema!==profile.schema||JSON.stringify(manifest.locales)!==JSON.stringify(locales)
   ||!isHash(manifestHash)||manifest.runtime?.path!==profile.runtime||!isHash(manifest.runtime?.sha256))fail()
 const source=profileName==='sourceLabels'?manifest.sources?.find(s=>s.path===profile.source):manifest.source
 if(source?.path!==profile.source||!isHash(source.sha256))fail()
 const origins=profileName==='preview'?manifest.sources:manifest.entries
 if(!Array.isArray(origins)||!origins.length)fail()
 const positions=new Map()
 for(const entry of origins){
  const origin=profileName==='preview'?entry:entry.origin
  const reference=entry.reference
  if(!Number.isSafeInteger(origin?.start)||!Number.isSafeInteger(origin?.end)||origin.start<0||origin.end<=origin.start
    ||!isHash(origin.textHash)||!Array.isArray(reference)||reference.length!==2||reference.some(s=>typeof s!=='string'||!s)
    ||!/^\/source_[a-f0-9]{24}$/.test(entry.key??entry.resourceKey))fail()
  const id=origin.start+':'+origin.end
  if(positions.has(id))fail()
  positions.set(id,{...origin,reference})
 }
 let bindings=0,files=0
 for(const file of indexed){
  if(file.path!==profile.source)continue
  if(file.sha256!==source.sha256)fail()
  let matched=0
  for(const occurrence of file.occurrences??[]){
   const origin=positions.get(occurrence.start+':'+occurrence.end)
   if(!origin||!/^requires-/.test(occurrence.binding))continue
   if(occurrence.textHash!==origin.textHash)fail()
   occurrence.binding='bound-native-metadata-projection'
   occurrence.references=[origin.reference]
   occurrence.canonicalProjection={manifest:profile.manifest,manifestHash,runtime:profile.runtime,profile:profileName,role:'canonical-native-presentation'}
   bindings++;matched++
  }
  if(matched)files++
 }
 return {manifest:profile.manifest,manifestHash,runtime:manifest.runtime,locales,verifiedOrigins:origins.length,canonicalFiles:files,canonicalBindings:bindings,
   validation:{script:profile.script,args:['--check']},scope:{exactOrigins:true,unrelatedSourcesAccepted:false,canonicalIdentitiesRetained:true,wholeProjectAccepted:false}}
}

export function reconcileCanonicalSourceBindings(root,indexed) {
 const result={}
 for(const[name,profile]of Object.entries(profiles)){
  assertReviewedCanonicalConsumers(root,name)
  // Check the actual generator, translations and generated consumer before
  // allowing any original span to change from unresolved to projected.
  execFileSync(process.execPath,[path.join(root,profile.script),'--check'],{cwd:root,stdio:['ignore','pipe','pipe'],maxBuffer:2*1024*1024})
  const bytes=fs.readFileSync(path.join(root,profile.manifest)),manifest=JSON.parse(bytes)
  if(manifest.runtime.sha256!==hash(fs.readFileSync(path.join(root,profile.runtime))))fail()
  if(name!=='preview'&&manifest.generatorHash!==hash(fs.readFileSync(path.join(root,profile.script))))fail()
  result[name]={...bindCheckedCanonicalSources(indexed,name,manifest,hash(bytes)),reviewedConsumers:reviewedConsumers[name]}
 }
 return result
}

export function assertReviewedCanonicalConsumers(root,name,read=file=>fs.readFileSync(file)) {
 if(!reviewedConsumers[name])fail()
 for(const consumer of reviewedConsumers[name])if(hash(read(path.join(root,consumer.path)))!==consumer.sha256)throw Error('I18N_CANONICAL_CONSUMER_REVIEW_REQUIRED:'+consumer.path)
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.argv.length!==3||process.argv[2]!=='--check')throw Error('I18N_CANONICAL_SOURCE_CHECK_MODE')
 const results=reconcileCanonicalSourceBindings(path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),[])
 console.log(JSON.stringify({profiles:Object.keys(results),verifiedOrigins:Object.values(results).reduce((n,p)=>n+p.verifiedOrigins,0),reviewedConsumers:Object.values(results).reduce((n,p)=>n+p.reviewedConsumers.length,0),wholeProjectAccepted:false}))
}
