import { FACT_PREDICATE_CONSUMERS, FACT_PREDICATE_SOURCE, FACT_PREDICATE_RUNTIME, FACT_PREDICATE_MANIFEST } from './project-fact-predicate-copy.mjs'
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {reconcileReferenceSourceBindings} from './project-reference-source-bindings.mjs'
import {reconcileKitSourceBindings} from './project-kit-source-bindings.mjs'
import { PROVIDER_MODEL_COPY_CONSUMERS } from './project-provider-model-copy.mjs'
import { REGISTRY_FIELD_CAPTION_CONSUMERS } from './project-registry-field-captions.mjs'
import { NATIVE_NAVIGATION_CONSUMERS, NATIVE_NAVIGATION_SOURCES, NATIVE_NAVIGATION_RUNTIME, NATIVE_NAVIGATION_MANIFEST, nativeNavigationReader } from './project-native-navigation.mjs'

const locales=['zh-CN','en','fr','de','it','es']
const hash=value=>createHash('sha256').update(value).digest('hex')
const isHash=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value)
const fail=()=>{throw Error('I18N_CANONICAL_SOURCE_BINDING_INVALID')}
const sharedCaptionConsumers=JSON.parse(fs.readFileSync(new URL('./shared-caption-consumers.json',import.meta.url),'utf8')).consumers
const reviewedConsumers={
 factPredicates: FACT_PREDICATE_CONSUMERS,
 nativeNavigation: NATIVE_NAVIGATION_CONSUMERS,
 registryCaptions: REGISTRY_FIELD_CAPTION_CONSUMERS,
 providerModels: PROVIDER_MODEL_COPY_CONSUMERS,
 chatInstructions:[
  {path:'src/i18n/chat-instruction-copy.ts',sha256:'39e8479591cb137eb0baa214227f306ff1eade7fa8da78f5ac79fd0783cb86ba'},
  {path:'src/i18n/chat-action-instructions.ts',sha256:'017c75b11e4a7aec4beb52252d5cff201ed309a5d8e3cdcdf41bd9defd8b8510'},
  {path:'src/i18n/runtime-instructions.ts',sha256:'d9a7034cc97aa7dac79f1f747fdf9e636fa293e7cf14b95f2ff6ac450b4f20ea'},
  {path:'src/i18n/chat-review-instructions.ts',sha256:'7208db2bd9af6762cfe7058e0814d5d7e0ef89fc42b47df9626ade0de2c1b4a5'},
  {path:'src/lib/character-interaction/harness.ts',sha256:'e7d5cba15ed3d1a59987b9bc80581502372466ebaece845b55aa9897fc2397d1'},
  {path:'src/lib/character-interaction/action-choice-contract.ts',sha256:'2bddf14a3048ea76f7d53be4678c24e416ad63eafe2a1703239160c1689040a6'},
  {path:'src/lib/character-interaction/situation-harness.ts',sha256:'46c731c462a43e03222fd1b17ca97166a34c4d2b53a001ab07f1bf6ee76a37f4'},
  {path:'src/lib/character-interaction/action-choice-harness.ts',sha256:'912c200a152a098d8990d260593c144839858f04676aa605403832f8a069e3ca'},
  {path:'src/lib/character-interaction/action-choice-message-evidence.ts',sha256:'8b9bb9b8c4cf100388a498b897d20afce2d086a38db73c10d6f14beefa4002f9'},
 ],
 codexMetadata:sharedCaptionConsumers,
 workLabels:sharedCaptionConsumers,
genrePresets:[
  {
    "path": "src/lib/ai/genre-metadata.ts",
    "sha256": "b4b984aecf1a62c831d1fe1511dc5546384322c5e99f537d401229e43e529da0"
  },
  {
    "path": "src/i18n/work-intent.ts",
    "sha256": "7b3498e0a6e599145782e683e20fb898b76fc7f9fbb029347f4f81b92636b0b9"
  }
],
stylePresets:[
  {
    "path": "src/lib/ai/writing-styles.ts",
    "sha256": "ef6ad976cbe78f1f02f6a07d9a96ae3814876e2f69b477045d10d7d78709d83e"
  },
  {
    "path": "src/i18n/work-intent.ts",
    "sha256": "7b3498e0a6e599145782e683e20fb898b76fc7f9fbb029347f4f81b92636b0b9"
  }
],
nodeCatalog:[{"path": "src/i18n/node-execution.ts", "sha256": "b43ddcdf04fcb1495a45e17a8a48834d123ac778baf5fbbc2a6bed2cafa66684"},
  {
    "path": "src/i18n/node-catalog.ts",
    "sha256": "517fa936224d139e90c558ec267ec9c898f95a23df1fc42731ba8632e23d7a24"
  },
  {
    "path": "src/components/node-authoring/NodeAuthoringWorkspace.tsx",
    "sha256": "feb6e89b565547dacd11ab21523746038f3ebe42a41670da79c205b23386af4e"
  },
  {
    "path": "src/lib/node-authoring/executor.ts",
    "sha256": "42de282156c1b413b8f993460a4dd71471e24eed1cda125899289dca7995fde3"
  },
  {
    "path": "src/lib/node-authoring/domain-execution.ts",
    "sha256": "a0198d78195471700d887bee7476d8fe54e26453de9cfed9a6af882b082a7fa7"
  },
  {
    "path": "src/lib/node-authoring/field-producer.ts",
    "sha256": "5f61eda0e1b43979310563249ac53e904de2e7e97648a9f7a48ff07b6ece26ba"
  }
],

  skillCopy:[
  {
    "path": "src/lib/agent/skill-registry.ts",
    "sha256": "998a1e699d2b22683f531ca27a4782e31e902df7933cc1455580d13dfd24480b"
  },
  {
    "path": "src/lib/agent/master-candidate-semantic-review.ts",
    "sha256": "a4cb72e59482696141ce3331938a8f6948f2297c728ec8d25e64fd67ae0676be"
  }
],
  playerIssues: [
  {
    "path": "src/components/text-game/TextOpenWorldPlayerStateNotice.tsx",
    "sha256": "aa59619f9510720790ccb17948fb6fa63cb97b733172650ab1f36d64e9e4b26e"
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
    "sha256": "aa59619f9510720790ccb17948fb6fa63cb97b733172650ab1f36d64e9e4b26e"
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
      "sha256": "2f34e1bda5e6be9e7197a83cd9bc64e1087915ff874be7c3d222fbb636e88bab"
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
      "sha256": "cfe0a56fa5c9600d2fb50ce356002b94393cf7fd27d8739468c12f8fe6b584cb"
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
      "sha256": "2dfd6dc9d0d7650b02832576f07bec7150b6e43c01dab34802caa2d419cce211"
    }
  ]
}
const profiles={
 factPredicates:{manifest:FACT_PREDICATE_MANIFEST,script:'scripts/i18n/project-fact-predicate-copy.mjs',schema:'storyforge.i18n.fact-predicate-native-copy.v1',source:FACT_PREDICATE_SOURCE,runtime:FACT_PREDICATE_RUNTIME},
 nativeNavigation:{manifest:NATIVE_NAVIGATION_MANIFEST,script:'scripts/i18n/project-native-navigation.mjs',schema:'storyforge.i18n.native-navigation.v1',multiSource:true,runtime:NATIVE_NAVIGATION_RUNTIME},
 registryCaptions:{manifest:'docs/roadmap/internationalization-registry-field-captions-manifest.json',script:'scripts/i18n/project-registry-field-captions.mjs',schema:'storyforge.i18n.registry-field-captions.v1',source:'src/lib/registry/field-registry.ts',runtime:'src/i18n/registered-field-captions.ts'},
 providerModels:{manifest:'docs/roadmap/internationalization-provider-model-copy-manifest.json',script:'scripts/i18n/project-provider-model-copy.mjs',schema:'storyforge.i18n.provider-model-copy.v1',source:'src/lib/types/ai.ts',runtime:'src/i18n/provider-model-copy.ts'},
 chatInstructions:{manifest:'docs/roadmap/internationalization-chat-action-instructions.json',script:'scripts/i18n/project-chat-action-instructions.mjs',schema:'storyforge.i18n.chat-action-instructions.v1',multiSource:true,runtime:'src/i18n/chat-action-instructions.generated.ts'},
codexMetadata:{"manifest":"docs/roadmap/internationalization-shared-captions-codex-manifest.json","script":"scripts/i18n/project-shared-captions.mjs","schema":"storyforge.i18n.shared-captions.v1","source":"src/lib/types/codex.ts","runtime":"src/i18n/codex-fields.ts"},
workLabels:{"manifest":"docs/roadmap/internationalization-shared-captions-work-manifest.json","script":"scripts/i18n/project-shared-captions.mjs","schema":"storyforge.i18n.shared-captions.v1","source":"src/lib/types/project.ts","runtime":"src/i18n/work-info.ts"},

genrePresets:{"manifest":"docs/roadmap/internationalization-preset-copy-manifest.json","script":"scripts/i18n/project-preset-copy.mjs","schema":"storyforge.i18n.preset-copy.v1","source":"src/lib/ai/genre-metadata.ts","runtime":"src/i18n/preset-copy.generated.ts"},
stylePresets:{"manifest":"docs/roadmap/internationalization-preset-copy-manifest.json","script":"scripts/i18n/project-preset-copy.mjs","schema":"storyforge.i18n.preset-copy.v1","source":"src/lib/ai/writing-styles.ts","runtime":"src/i18n/preset-copy.generated.ts"},
nodeCatalog:{"manifest":"docs/roadmap/internationalization-node-catalog-copy-manifest.json","script":"scripts/i18n/project-node-catalog-copy.mjs","schema":"storyforge.i18n.node-catalog-copy.v1","source":"src/lib/node-authoring/catalog.ts","runtime":"src/i18n/node-catalog.ts"},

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
 const sources=profile.multiSource?manifest.sources:[source]
 if(!Array.isArray(sources)||!sources.length||sources.some(source=>!source||!isHash(source.sha256)
   ||(profile.multiSource? !(profileName==='nativeNavigation'?NATIVE_NAVIGATION_SOURCES.includes(source.path):/^src\/lib\/character-interaction\/[a-z0-9-]+\.ts$/.test(source.path))
     ||!manifest.dependencies?.some(dependency=>dependency.path===source.path&&dependency.sha256===source.sha256)
     :source.path!==profile.source)))fail()
 const sourcesByPath=new Map(sources.map(source=>[source.path,source]))
 if(sourcesByPath.size!==sources.length)fail()
 const declaredOrigins=profileName==='preview'?manifest.sources:manifest.entries
 if(!Array.isArray(declaredOrigins)||!declaredOrigins.length)fail()
 if(profileName!=='preview'&&declaredOrigins.some(entry=>entry.path!==undefined&&!manifest.sources?.some(source=>source.path===entry.path)))fail()
 const origins=declaredOrigins.filter(entry=>profile.multiSource||profileName==='preview'||entry.path===undefined||entry.path===profile.source)
 if(!origins.length)fail()
 const positions=new Map()
 for(const entry of origins){
  const origin=profileName==='preview'?entry:entry.origin
  const reference=entry.reference
  if(profile.multiSource&&(!sourcesByPath.has(entry.path)||(profileName==='nativeNavigation'
    ?entry.reader!==nativeNavigationReader(entry.path)||!isHash(entry.readerHash)
      ||!NATIVE_NAVIGATION_CONSUMERS.some(item=>item.path===entry.reader&&item.sha256===entry.readerHash)
      ||!manifest.dependencies?.some(item=>item.path===entry.reader&&item.sha256===entry.readerHash)
    :!isHash(entry.policyHash))))fail()
  if(!Number.isSafeInteger(origin?.start)||!Number.isSafeInteger(origin?.end)||origin.start<0||origin.end<=origin.start
    ||!isHash(origin.textHash)||!Array.isArray(reference)||reference.length!==2||reference.some(s=>typeof s!=='string'||!s)
    ||!/^\/source_[a-f0-9]{24}$/.test(entry.key??entry.resourceKey))fail()
  const id=(profile.multiSource?entry.path+'\0':'')+origin.start+':'+origin.end
  if(positions.has(id))fail()
  positions.set(id,{...origin,reference})
 }
 let bindings=0,files=0
 for(const file of indexed){
  const fileSource=sourcesByPath.get(file.path)
  if(!fileSource)continue
  if(file.sha256!==fileSource.sha256)fail()
  let matched=0
  for(const occurrence of file.occurrences??[]){
   const origin=positions.get((profile.multiSource?file.path+'\0':'')+occurrence.start+':'+occurrence.end)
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
