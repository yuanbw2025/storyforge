import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {reconcileReferenceSourceBindings} from './project-reference-source-bindings.mjs'
import {reconcileKitSourceBindings} from './project-kit-source-bindings.mjs'

const locales=['zh-CN','en','fr','de','it','es']
const hash=value=>createHash('sha256').update(value).digest('hex')
const isHash=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value)
const fail=()=>{throw Error('I18N_CANONICAL_SOURCE_BINDING_INVALID')}
const reviewedConsumers={
  skillCopy:[
  {
    "path": "src/lib/agent/skill-registry.ts",
    "sha256": "998a1e699d2b22683f531ca27a4782e31e902df7933cc1455580d13dfd24480b"
  },
  {
    "path": "src/lib/agent/master-candidate-semantic-review.ts",
    "sha256": "ed3ab814f085d68e5490ca634173cb5505d8a2451875ff783ee05e7db35b4462"
  }
],
  playerIssues: [
  {
    "path": "src/components/text-game/TextOpenWorldPlayerStateNotice.tsx",
    "sha256": "9b8d501bac3352544ae7821bd61d21b6ae782ecf8849e36cedffde2f656288b9"
  },
  {
    "path": "src/components/text-game/TextOpenWorldRuntimeAIFailureNotice.tsx",
    "sha256": "8eac02b5d93ec56124425ee74d5101ad81396df1be19fdd1c6e909bf33efa895"
  },
  {
    "path": "src/components/text-game/TextOpenWorldMapPanel.tsx",
    "sha256": "c32adfe951ef4e7b26f4e877031cb3d64e864d37781329c96cadef5f91bbefd3"
  },
  {
    "path": "src/components/text-game/TextOpenWorldScenePanel.tsx",
    "sha256": "dc3171d9f0f1369ac62d57d398667b04b20cd7e24ab731f6db0d83c89b1e4989"
  },
  {
    "path": "src/components/text-game/TextOpenWorldCraftingEconomyPanel.tsx",
    "sha256": "3596b0ab2b334b218bc897b878953f6fb52d6ae4361c91f2fe858ec8bc519d47"
  }
],
  runtimeAIFailures: [
  {
    "path": "src/components/text-game/TextOpenWorldPlayerStateNotice.tsx",
    "sha256": "9b8d501bac3352544ae7821bd61d21b6ae782ecf8849e36cedffde2f656288b9"
  },
  {
    "path": "src/components/text-game/TextOpenWorldRuntimeAIFailureNotice.tsx",
    "sha256": "8eac02b5d93ec56124425ee74d5101ad81396df1be19fdd1c6e909bf33efa895"
  },
  {
    "path": "src/components/text-game/TextOpenWorldMapPanel.tsx",
    "sha256": "c32adfe951ef4e7b26f4e877031cb3d64e864d37781329c96cadef5f91bbefd3"
  },
  {
    "path": "src/components/text-game/TextOpenWorldScenePanel.tsx",
    "sha256": "dc3171d9f0f1369ac62d57d398667b04b20cd7e24ab731f6db0d83c89b1e4989"
  },
  {
    "path": "src/components/text-game/TextOpenWorldCraftingEconomyPanel.tsx",
    "sha256": "3596b0ab2b334b218bc897b878953f6fb52d6ae4361c91f2fe858ec8bc519d47"
  }
],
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
  ],
  "worldRules": [
    {
      "path": "src/i18n/world-rules-ui.ts",
      "sha256": "879ad04b9d4c06ff70b32fe8fc150b52c942484eeb70971601d00719f058a098"
    },
    {
      "path": "src/lib/ai/world-rules-context-text.ts",
      "sha256": "aa225c3e266ee8a03f60fca8b2b5b3f7ee03416c03ab0fee24f4358121fd13e2"
    },
    {
      "path": "src/components/worldview/WorldRulesPanel.tsx",
      "sha256": "6dec65378fde9f57f5cc38703754beaeb87e18e6415cce2e17e200aa644a6cb5"
    },
    {
      "path": "src/lib/ai/world-rules-manifest.ts",
      "sha256": "56f7dfaabf39b75ab74b065e4f070a2b8ee4eb98af4d56afa55cf87f74ef3567"
    },
    {
      "path": "src/lib/registry/context-sources.ts",
      "sha256": "53571e8ad6fdf417d7cb128e3e972e6e2507119fe0116cefc2e0c57201b81935"
    }
  ]
}
const profiles={
 skillCopy:{manifest:'docs/roadmap/internationalization-skill-copy-manifest.json',script:'scripts/i18n/project-skill-copy.mjs',schema:'storyforge.i18n.skill-copy.v1',source:'src/lib/agent/skill-registry.ts',runtime:'src/i18n/registered-skill-copy.generated.ts'},
 playerIssues:{manifest:'docs/roadmap/internationalization-player-error-manifest.json',script:'scripts/i18n/project-player-error-copy.mjs',schema:'storyforge.i18n.player-error-native-source.v1',source:'src/lib/open-world/player-resilience.ts',runtime:'src/i18n/open-world-player-errors.generated.ts'},
 runtimeAIFailures:{manifest:'docs/roadmap/internationalization-player-error-manifest.json',script:'scripts/i18n/project-player-error-copy.mjs',schema:'storyforge.i18n.player-error-native-source.v1',source:'src/lib/open-world/runtime-ai-resilience.ts',runtime:'src/i18n/open-world-player-errors.generated.ts'},
 worldRules:{manifest:'docs/roadmap/internationalization-world-rule-source-manifest.json',script:'scripts/i18n/project-world-rule-sources.mjs',schema:'storyforge.i18n.world-rule-native-source.v1',source:'src/lib/types/world-rules.ts',runtime:'src/i18n/world-rules-ui.ts'},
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
 const source=profileName==='preview'?manifest.source:manifest.sources?.find(s=>s.path===profile.source)??manifest.source
 if(source?.path!==profile.source||!isHash(source.sha256))fail()
 const declaredOrigins=profileName==='preview'?manifest.sources:manifest.entries
 if(!Array.isArray(declaredOrigins)||!declaredOrigins.length)fail()
 if(profileName!=='preview'&&declaredOrigins.some(entry=>entry.path!==undefined&&!manifest.sources?.some(source=>source.path===entry.path)))fail()
 const origins=declaredOrigins.filter(entry=>profileName==='preview'||entry.path===undefined||entry.path===profile.source)
 if(!origins.length)fail()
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
   const existing=occurrence.binding==='bound-native-metadata-projection'
    &&occurrence.canonicalProjection?.profile===profileName
   if(!origin||!/^requires-/.test(occurrence.binding)&&!existing)continue
   if(existing&&(occurrence.canonicalProjection.manifest!==profile.manifest
    ||occurrence.canonicalProjection.runtime!==profile.runtime
    ||occurrence.canonicalProjection.role!=='canonical-native-presentation'))fail()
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
 const result={},checkedScripts=new Set()
 for(const[name,profile]of Object.entries(profiles)){
  assertReviewedCanonicalConsumers(root,name)
  // Check the actual proof generator, translations and reviewed native reader before
  // allowing any original span to change from unresolved to projected.
  if(!checkedScripts.has(profile.script)){
   execFileSync(process.execPath,[path.join(root,profile.script),'--check'],{cwd:root,stdio:['ignore','pipe','pipe'],maxBuffer:2*1024*1024})
   checkedScripts.add(profile.script)
  }
  const bytes=fs.readFileSync(path.join(root,profile.manifest)),manifest=JSON.parse(bytes)
  if(manifest.runtime.sha256!==hash(fs.readFileSync(path.join(root,profile.runtime))))fail()
  if(name!=='preview'&&manifest.generatorHash!==hash(fs.readFileSync(path.join(root,profile.script))))fail()
  result[name]={...bindCheckedCanonicalSources(indexed,name,manifest,hash(bytes)),reviewedConsumers:reviewedConsumers[name]}
 }
 result.referencePlugins=reconcileReferenceSourceBindings(root,indexed)
 result.developerKit=reconcileKitSourceBindings(root,indexed)
 return result
}

export function assertReviewedCanonicalConsumers(root,name,read=file=>fs.readFileSync(file)) {
 if(!reviewedConsumers[name])fail()
 for(const consumer of reviewedConsumers[name])if(hash(read(path.join(root,consumer.path)))!==consumer.sha256)throw Error('I18N_CANONICAL_CONSUMER_REVIEW_REQUIRED:'+consumer.path)
}

/** Refresh only already inventoried exact definitions. No source is removed,
 * no unresolved row is exempted, and no whole-project gate is accepted. */
export function canonicalIndexSummary(previous,files) {
 const occurrences=files.flatMap(file=>file.occurrences??[])
 if(occurrences.length!==previous.occurrences)throw Error('I18N_CANONICAL_INDEX_SCOPE_CHANGED')
 return {...previous,
  bindingReviewOccurrences:occurrences.filter(o=>/^requires-/.test(o.binding)).length,
  boundCanonicalPresentationOccurrences:occurrences.filter(o=>o.binding==='bound-native-metadata-projection').length}
}

export function serializeCanonicalSourceArea(value) {
 if(value.schema!=='storyforge-i18n-source-area.v1'||typeof value.area!=='string'||!Array.isArray(value.files)
  ||Object.keys(value).sort().join(',')!=='area,files,schema')fail()
 const header=JSON.stringify({schema:value.schema,area:value.area})
 return header.slice(0,-1)+',"files":[\n'+value.files.map(file=>JSON.stringify(file)).join(',\n')+'\n]}\n'
}

function reconcileExistingIndex(root) {
 const directory=path.join(root,'docs/roadmap/internationalization-source-index')
 const indexFile=path.join(directory,'index.json'),index=JSON.parse(fs.readFileSync(indexFile,'utf8'))
 if(index.schema!=='storyforge-i18n-source-index.v1'||!Array.isArray(index.areas))fail()
 const areas=index.areas.map(name=>{
  if(typeof name!=='string'||!/^[a-z-]+$/.test(name))fail()
  const file=path.join(directory,name+'.json'),bytes=fs.readFileSync(file,'utf8'),value=JSON.parse(bytes)
  if(!Array.isArray(value.files))fail()
  return {file,bytes,value}
 })
 const files=areas.flatMap(area=>area.value.files)
 const before=canonicalIndexSummary(index.summary,files)
 if(before.bindingReviewOccurrences!==index.summary.bindingReviewOccurrences
  ||before.boundCanonicalPresentationOccurrences!==index.summary.boundCanonicalPresentationOccurrences)fail()
 const proof=reconcileCanonicalSourceBindings(root,files)
 if(Object.values(proof).some(p=>p.canonicalBindings!==p.verifiedOrigins
  ||(p.retainedBindings??0)!==(p.retainedOrigins??0)))fail()
 index.summary=canonicalIndexSummary(index.summary,files)
 index.projectionProofs={...index.projectionProofs,canonicalPresentations:proof}
 const outputs=[...areas.map(area=>({file:area.file,before:area.bytes,after:serializeCanonicalSourceArea(area.value)})),
  {file:indexFile,before:fs.readFileSync(indexFile,'utf8'),after:JSON.stringify(index,null,2)+'\n'}]
 for(const output of outputs)if(output.before!==output.after)fs.writeFileSync(output.file,output.after)
 console.log(JSON.stringify({snapshotHead:index.head,occurrences:index.summary.occurrences,
  newlyReconciled:before.bindingReviewOccurrences-index.summary.bindingReviewOccurrences,
  pendingRoles:index.summary.bindingReviewOccurrences,canonicalBindings:index.summary.boundCanonicalPresentationOccurrences,
  wholeProjectAccepted:false}))
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.argv.length!==3||!['--check','--reconcile-index'].includes(process.argv[2]))throw Error('I18N_CANONICAL_SOURCE_CHECK_MODE')
 if(process.argv[2]==='--reconcile-index'){
  reconcileExistingIndex(path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'))
 }else{
 const results=reconcileCanonicalSourceBindings(path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),[])
 console.log(JSON.stringify({profiles:Object.keys(results),verifiedOrigins:Object.values(results).reduce((n,p)=>n+p.verifiedOrigins,0),reviewedConsumers:Object.values(results).reduce((n,p)=>n+p.reviewedConsumers.length,0),wholeProjectAccepted:false}))
 }
}
