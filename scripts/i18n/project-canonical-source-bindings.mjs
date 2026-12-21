import { reconcileNativeViews } from './project-native-views.mjs'
import { reconcileWorkflowOrigins } from './project-workflow-origins.mjs'
import { reconcileIssueForms } from './project-issue-forms.mjs'
import { reconcileRegisteredReaders } from './project-reader-bindings.mjs'
import { reconcileApprovalTitleBindings } from './project-approval-title-bindings.mjs'
import { FACT_PREDICATE_CONSUMERS, FACT_PREDICATE_SOURCE, FACT_PREDICATE_RUNTIME, FACT_PREDICATE_MANIFEST } from './project-fact-predicate-copy.mjs'
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {reconcileReferenceLineage} from './project-reference-lineage.mjs'
import {reconcileReferenceSourceBindings} from './project-reference-source-bindings.mjs'
import {reconcileKitSourceBindings} from './project-kit-source-bindings.mjs'
import { PROVIDER_MODEL_COPY_CONSUMERS } from './project-provider-model-copy.mjs'
import { REGISTRY_FIELD_CAPTION_CONSUMERS } from './project-registry-field-captions.mjs'
import { NATIVE_NAVIGATION_CONSUMERS, NATIVE_NAVIGATION_SOURCES, NATIVE_NAVIGATION_RUNTIME, NATIVE_NAVIGATION_MANIFEST, nativeNavigationReader } from './project-native-navigation.mjs'

const locales=['zh-CN','en','fr','de','it','es']
/** @typedef {{path: string; sha256: string}} HashedPath */
/** @typedef {{manifest: string; script: string; schema: string; runtime: string; source?: string; multiSource?: boolean}} ProjectionProfile */
/** @typedef {{start?: number; end?: number; textHash?: string}} LiteralLocation */
/** @typedef {LiteralLocation & {
 * path?: string; sha256?: string; key?: string; resourceKey?: string; reference?: string[];
 * reader?: string; readerHash?: string; policyHash?: string; origin?: LiteralLocation;
 * line?: number; masterSourceHash?: string; existingReader?: boolean}} ManifestOrigin */
/** @typedef {{schema: string; locales: string[]; runtime?: HashedPath; generatorHash?: string; source?: HashedPath;
 * sources?: ManifestOrigin[]; entries?: ManifestOrigin[]; dependencies?: HashedPath[]}} CanonicalManifest */
/** @typedef {import('./source-coverage.mjs').CoverageOccurrence & {
 * textHash?: string; canonicalProjection?: import('./source-coverage.mjs').ManifestProof &
 * {profile?: string; runtime?: string; role?: string}}} CanonicalOccurrence */
/** @typedef {{path: string; sha256?: string; occurrences?: CanonicalOccurrence[]}} CanonicalSourceFile */
/** @typedef {{occurrences: number; bindingReviewOccurrences: number; boundCanonicalPresentationOccurrences: number}} IndexCounts */
/** @typedef {{schema: string; area: string; files: CanonicalSourceFile[]}} CanonicalSourceArea */
/** @typedef {{schema: string; head: string; areas: string[]; summary: IndexCounts; projectionProofs?: Record<string, unknown>}} CanonicalSourceIndex */
/** @typedef {{verifiedOrigins: number; canonicalBindings: number; retainedOrigins?: number; retainedBindings?: number;
 * reviewedConsumers: readonly HashedPath[]}} ReconciledProfile */
/** @param {string | Buffer} value */
const hash=value=>createHash('sha256').update(value).digest('hex')
/** @param {unknown} value @returns {value is string} */
const isHash=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value)
/** @returns {never} */
const fail=()=>{throw Error('I18N_CANONICAL_SOURCE_BINDING_INVALID')}
/** @type {readonly HashedPath[]} */
const sharedCaptionConsumers=JSON.parse(fs.readFileSync(new URL('./shared-caption-consumers.json',import.meta.url),'utf8')).consumers
/** @type {Readonly<Record<string, readonly HashedPath[]>>} */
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
  {path:'src/lib/character-interaction/harness.ts',sha256:'71714ab04e53af3aaff3cae2eb98d49f01a47c7b22aab1932207b873a3f25e03'},
  {path:'src/lib/character-interaction/action-choice-contract.ts',sha256:'2bddf14a3048ea76f7d53be4678c24e416ad63eafe2a1703239160c1689040a6'},
  {path:'src/lib/character-interaction/situation-harness.ts',sha256:'d7774e0aa494126d812bef92cab66a433e63e5f59f5006add30d7336cbe79416'},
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
    "sha256": "fbfdd1da78112e833d2a58717944adfc405e4719f8f6a66b9369ba1772b0e0f3"
  },
  {
    "path": "src/lib/node-authoring/executor.ts",
    "sha256": "0c808fa77f1688e00b5cb9128a21e40b4d6ea6a227bca136208462789894f8a8"
  },
  {
    "path": "src/lib/node-authoring/domain-execution.ts",
    "sha256": "6fbca7d092d747ac5a4230766410828c2dd3bc91f99aab8139203a054e12a70b"
  },
  {
    "path": "src/lib/node-authoring/field-producer.ts",
    "sha256": "1e496471125e31852d1679302d1ddd6cd5ac984ba01da48e262a5cdcce9235d0"
  }
],

  skillCopy:[
  {
    "path": "src/lib/agent/skill-registry.ts",
    "sha256": "918e6d73e2aef7310814b62fa2df5d53812076c8507e27d6fb1b6e31811c8d50"
  },
  {
    "path": "src/lib/agent/master-candidate-semantic-review.ts",
    "sha256": "b5a6f743d0f39e7e026f06c6b59fe495322b65aa66c5b49af506f1e4d29a51cc"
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
    "sha256": "1cd7bd3731d8c5b4389c48157d3ab59a13b7dfbdf3f94a77e88d60c3dab78041"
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
    "sha256": "1cd7bd3731d8c5b4389c48157d3ab59a13b7dfbdf3f94a77e88d60c3dab78041"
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
      "sha256": "0401732d890e22beed12544b44c194cb54f403bf750d89d7e27a667b9bdbf162"
    },
    {
      "path": "ui-preview/src/players.tsx",
      "sha256": "55c239a202a58a0cf852d901e0890443f4d2e519ebc028644d89a85895fff858"
    },
    {
      "path": "ui-preview/src/workspaces.tsx",
      "sha256": "abf916f851ab4ac1e18807ca0e36a43be7ca1a26b71f4deba878c430900e7b6b"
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
      "sha256": "acfbd688379560c6efcc7ce33c859a29db134808e74167a6438e67d7f8a28aaf"
    }
  ],
  "artifactCaptions": [
    {
      "path": "src/components/text-game/TextOpenWorldCreatorArtifactBrowser.tsx",
      "sha256": "cfe0a56fa5c9600d2fb50ce356002b94393cf7fd27d8739468c12f8fe6b584cb"
    },
    {
      "path": "src/lib/open-world/creator-artifact-governance.ts",
      "sha256": "df28fc247e70af2a4b69a2c95dc2d78ac6790bf59fd627a49189e49c09f22670"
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
      "sha256": "d0a1c1ea20e13e94c257d6807aecfda4045cddda0509edd51a9522492377870a"
    },
    {
      "path": "src/lib/ai/world-rules-manifest.ts",
      "sha256": "56f7dfaabf39b75ab74b065e4f070a2b8ee4eb98af4d56afa55cf87f74ef3567"
    },
    {
      "path": "src/lib/registry/context-sources.ts",
      "sha256": "5d92ad4a2c245e27a977040b1421f3fd7b68df28e81e5792f11e2a3ca2f61c7a"
    }
  ]
}
/** @type {Readonly<Record<string, ProjectionProfile>>} */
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
 * @param {readonly CanonicalSourceFile[]} indexed @param {string} profileName
 * @param {CanonicalManifest} manifest @param {string} manifestHash
 */
export function bindCheckedCanonicalSources(indexed,profileName,manifest,manifestHash) {
 const profile=profiles[profileName]
 if(!profile||manifest.schema!==profile.schema||JSON.stringify(manifest.locales)!==JSON.stringify(locales)
   ||!isHash(manifestHash)||manifest.runtime?.path!==profile.runtime||!isHash(manifest.runtime?.sha256))fail()
 const source=profileName==='preview'?manifest.source:manifest.sources?.find(s=>s.path===profile.source)??manifest.source
 const sources=profile.multiSource?manifest.sources:[source]
 if(!Array.isArray(sources)||!sources.length)fail()
 /** @type {Map<string, HashedPath>} */
 const sourcesByPath=new Map()
 for(const source of sources){
  if(!source||typeof source.path!=='string'||!isHash(source.sha256)||sourcesByPath.has(source.path))fail()
  const {path,sha256}=source
  if(profile.multiSource? !(profileName==='nativeNavigation'?NATIVE_NAVIGATION_SOURCES.includes(path):/^src\/lib\/character-interaction\/[a-z0-9-]+\.ts$/.test(path))
    ||!manifest.dependencies?.some(dependency=>dependency.path===path&&dependency.sha256===sha256)
    :path!==profile.source)fail()
  sourcesByPath.set(path,{path,sha256})
 }
 const declaredOrigins=profileName==='preview'?manifest.sources:manifest.entries
 if(!Array.isArray(declaredOrigins)||!declaredOrigins.length)fail()
 if(profileName!=='preview'&&declaredOrigins.some(entry=>entry.path!==undefined&&!manifest.sources?.some(source=>source.path===entry.path)))fail()
 const origins=declaredOrigins.filter(entry=>profile.multiSource||profileName==='preview'||entry.path===undefined||entry.path===profile.source)
 if(!origins.length)fail()
 /** @type {Map<string, {start: number; end: number; textHash: string; reference: [string, string]}>} */
 const positions=new Map()
 for(const entry of origins){
  const origin=profileName==='preview'?entry:entry.origin
  const reference=entry.reference
  if(profile.multiSource&&(typeof entry.path!=='string'||!sourcesByPath.has(entry.path)||(profileName==='nativeNavigation'
    ?entry.reader!==nativeNavigationReader(entry.path)||!isHash(entry.readerHash)
      ||!NATIVE_NAVIGATION_CONSUMERS.some(item=>item.path===entry.reader&&item.sha256===entry.readerHash)
      ||!manifest.dependencies?.some(item=>item.path===entry.reader&&item.sha256===entry.readerHash)
    :!isHash(entry.policyHash))))fail()
  if(!origin||typeof origin.start!=='number'||typeof origin.end!=='number'
    ||!Number.isSafeInteger(origin.start)||!Number.isSafeInteger(origin.end)||origin.start<0||origin.end<=origin.start
    ||!isHash(origin.textHash)||!Array.isArray(reference)||reference.length!==2||reference.some(s=>typeof s!=='string'||!s)
    ||!/^\/source_[a-f0-9]{24}$/.test(entry.key??entry.resourceKey??''))fail()
  const {start,end,textHash}=origin
  const id=(profile.multiSource?entry.path+'\0':'')+start+':'+end
  if(positions.has(id))fail()
  positions.set(id,{start,end,textHash,reference:[reference[0],reference[1]]})
 }
 let bindings=0,files=0
 for(const file of indexed){
  const fileSource=sourcesByPath.get(file.path)
  if(!fileSource)continue
  if(file.sha256!==fileSource.sha256)fail()
  let matched=0
  for(const occurrence of file.occurrences??[]){
   const origin=positions.get((profile.multiSource?file.path+'\0':'')+occurrence.start+':'+occurrence.end)
   const projection=occurrence.canonicalProjection,status=occurrence.binding??''
   const existing=status==='bound-native-metadata-projection'&&projection?.profile===profileName
   if(!origin||!/^requires-/.test(status)&&!existing)continue
   if(existing&&(projection.manifest!==profile.manifest||projection.runtime!==profile.runtime
    ||projection.role!=='canonical-native-presentation'))fail()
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

/** @param {string} root @param {readonly CanonicalSourceFile[]} indexed */
export function reconcileCanonicalSourceBindings(root,indexed) {
 /** @type {Record<string, ReconciledProfile>} */
 const result={}
 const checkedScripts=new Set()
 for(const[name,profile]of Object.entries(profiles)){
  assertReviewedCanonicalConsumers(root,name)
  // Check the actual proof generator, translations and reviewed native reader before
  // allowing any original span to change from unresolved to projected.
  if(!checkedScripts.has(profile.script)){
   execFileSync(process.execPath,[path.join(root,profile.script),'--check'],{cwd:root,stdio:['ignore','pipe','pipe'],maxBuffer:2*1024*1024})
   checkedScripts.add(profile.script)
  }
  const bytes=fs.readFileSync(path.join(root,profile.manifest))
  /** @type {CanonicalManifest} */
  const manifest=JSON.parse(bytes.toString('utf8'))
  if(manifest.runtime?.sha256!==hash(fs.readFileSync(path.join(root,profile.runtime))))fail()
  if(name!=='preview'&&manifest.generatorHash!==hash(fs.readFileSync(path.join(root,profile.script))))fail()
  result[name]={...bindCheckedCanonicalSources(indexed,name,manifest,hash(bytes)),reviewedConsumers:reviewedConsumers[name]}
 }
 result.referencePlugins=reconcileReferenceSourceBindings(root,indexed)
 result.referenceLineage=reconcileReferenceLineage(root,indexed)
 result.issueForms=reconcileIssueForms(root,indexed)
 result.nativeViews=reconcileNativeViews(root,indexed)
 result.workflowOrigins=reconcileWorkflowOrigins(root,indexed)
 result.registeredReaders=reconcileRegisteredReaders(root,indexed)
 result.mcpApprovalTitles=reconcileApprovalTitleBindings(root,indexed)
 result.developerKit=reconcileKitSourceBindings(root,indexed)
 return result
}

/** @param {string} root @param {string} name @param {(file: string) => Buffer | string} [read] */
export function assertReviewedCanonicalConsumers(root,name,read=file=>fs.readFileSync(file)) {
 if(!reviewedConsumers[name])fail()
 for(const consumer of reviewedConsumers[name])if(hash(read(path.join(root,consumer.path)))!==consumer.sha256)throw Error('I18N_CANONICAL_CONSUMER_REVIEW_REQUIRED:'+consumer.path)
}

/** Refresh only already inventoried exact definitions.
 * @template {IndexCounts} T
 * @param {T} previous @param {readonly {occurrences?: readonly {binding?: string}[]}[]} files
 */
export function canonicalIndexSummary(previous,files) {
 const occurrences=files.flatMap(file=>file.occurrences??[])
 if(occurrences.length!==previous.occurrences)throw Error('I18N_CANONICAL_INDEX_SCOPE_CHANGED')
 return {...previous,
  bindingReviewOccurrences:occurrences.filter(o=>/^requires-/.test(o.binding??'')).length,
  boundCanonicalPresentationOccurrences:occurrences.filter(o=>o.binding==='bound-native-metadata-projection').length}
}

/** @param {CanonicalSourceArea} value */
export function serializeCanonicalSourceArea(value) {
 if(value.schema!=='storyforge-i18n-source-area.v1'||typeof value.area!=='string'||!Array.isArray(value.files)
  ||Object.keys(value).sort().join(',')!=='area,files,schema')fail()
 const header=JSON.stringify({schema:value.schema,area:value.area})
 return header.slice(0,-1)+',"files":[\n'+value.files.map(file=>JSON.stringify(file)).join(',\n')+'\n]}\n'
}

/** @param {string} root */
function reconcileExistingIndex(root) {
 const directory=path.join(root,'docs/roadmap/internationalization-source-index')
 const indexFile=path.join(directory,'index.json')
 /** @type {CanonicalSourceIndex} */
 const index=JSON.parse(fs.readFileSync(indexFile,'utf8'))
 if(index.schema!=='storyforge-i18n-source-index.v1'||!Array.isArray(index.areas))fail()
 const areas=index.areas.map(name=>{
  if(typeof name!=='string'||!/^[a-z-]+$/.test(name))fail()
  const file=path.join(directory,name+'.json'),bytes=fs.readFileSync(file,'utf8')
  /** @type {CanonicalSourceArea} */
  const value=JSON.parse(bytes)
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
