import type { AgentRunEventPayloadByTypeV1 } from '../../src/lib/types/agent-run'
import { createAgentRunV1, appendAgentRunEventV1, readAgentRunV1 } from '../../src/lib/agent/run/event-store'
import { createContextManifestV1, createContextManifestV2FromV1 } from '../../src/lib/agent/run/context-manifest'
import { recordContextGatewayPreflightEvidenceV1, finalizeContextGatewayAttemptEvidenceV1, inspectContextGatewayManifestFreshnessV1, verifyContextGatewayPreflightEvidenceV1 } from '../../src/lib/context-gateway/attempt-evidence'
import { readAgentRunArtifactExactV1 } from '../../src/lib/memory/artifact-store'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { CANON_RESOURCE_PROVIDER_V1 as provider, UNCACHED_CANON_RESOURCE_PROVIDER_V1 as uncached, contextResourceSpecsV1, readCanonicalDescriptorV1 } from '../../src/lib/context-gateway/canon-provider'
import { capResourcePresentationV1, canonicalResourceDescriptorV1, verifiedResourcePresentationMetadataV1, verifiedResourceReadPresentationV1, verifyResourcePresentationEvidenceV1 } from '../../src/lib/context-gateway/resource-presentation'
import { prepareCanonContextLocale, canonContextTranslator, canonContextSourceLabel } from '../../src/i18n/canon-context'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { FIELD_BY_TARGET } from '../../src/lib/registry/field-registry'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import { sha256Text } from '../../src/lib/ai/chapter-memory/text-normalization'
import { estimateTokens } from '../../src/lib/ai/context-budget'
import { exportProjectJSON } from '../../src/lib/export/json-export'
import { executeContextGatewayV1 } from '../../src/lib/context-gateway/execution'
import { createContextGatewayToolSessionV1 } from '../../src/lib/context-gateway/tool-session'
import { createContextAccessPolicyFromSkillV1 } from '../../src/lib/context-gateway/skill-policy'
import { executeAgentTool } from '../../src/lib/agent/tool-registry'
import { stampNewRecord } from '../../src/lib/workspace/scope'
import { seedGatewayLanguageFixture } from '../fixtures/i18n/gateway-language-fixture'
import legacy from '../fixtures/i18n/canon-presentation-legacy-v1.json'
import source from '../../src/i18n/domains/canon-context/zh-CN.json'

const foreign = SUPPORTED_LOCALES.filter(locale => locale !== 'zh-CN')
beforeEach(async()=>{vi.stubGlobal('fetch',vi.fn(()=>{throw new Error('NO_NETWORK_OR_MODEL')}));vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(1_900_000_000_000);await db.delete();await db.open()})
afterEach(()=>{expect(fetch).not.toHaveBeenCalled();db.close();vi.useRealTimers();vi.restoreAllMocks();vi.unstubAllGlobals()})
async function catalog(scope: Parameters<typeof provider.listMetadata>[0]['scope'], locale?: LangCode) {
 const items=[];let cursor:string|undefined
 do {const page=await uncached.listMetadata({scope,locale,cursor,limit:100});items.push(...page.items);cursor=page.nextCursor??undefined}while(cursor)
 return items
}
async function richFixture() {
 const f=await seedGatewayLanguageFixture('complex')
 for(const table of ['worldviews','storyCores','characters'] as const) {
  const fields=Object.entries(source).filter(([key])=>key.startsWith(`field_${table}_`)).map(([key])=>key.slice(`field_${table}_`.length))
  const values=Object.fromEntries(fields.filter(k=>!['roleWeight','moralAxis','orderAxis','relationships'].includes(k)).map(key=>[key,`Original ${key} {value} 😀`]))
  const row=(await db[table].toArray())[0];await db.table<Record<string,unknown>,number>(table).update(row.id!,values)
 }
 return {...f,resourceScope:{...f.scope,worldGroupId:null}}
}

describe('I18N · canonical identity and ephemeral native Canon presentation',()=>{
 it('retains actual old Chinese metadata and all four read depths byte-for-byte',async()=>{
  const f=await seedGatewayLanguageFixture('complex'),scope={...f.scope,worldGroupId:null},items=await catalog(scope)
  expect(await hashCanonicalValue(items)).toBe(legacy.descriptorsHash)
  for(const row of legacy.reads)expect(await hashCanonicalValue(await uncached.read({scope,resourceKey:row.resourceKey,depth:row.depth as 'index'|'summary'|'focused'|'full',maxTokens:100_000}))).toBe(row.hash)
 })
 it('tracks all current registered table captions and readable Chinese field captions; registry changes require review',()=>{
  const actual=new Set<string>()
  for(const spec of contextResourceSpecsV1()) {
   const key=`table_${spec.name}`;canonContextSourceLabel(key,spec.resourceIdentity.label);actual.add(key)
   if(spec.resourceIdentity.descriptorMode!=='registered-fields')continue
   for(const field of [...new Map((FIELD_BY_TARGET.get(spec.name)??[]).map(f=>[f.field,f])).values()]) {
    const label=field.label??field.labels?.find(l=>/[\u3400-\u9fff]/.test(l))??field.field
    if(!/\p{Script=Han}/u.test(label)||/(?:Id|Ids|Hash)$/.test(field.field))continue
    const k=`field_${spec.name}_${field.field}`;canonContextSourceLabel(k,label);actual.add(k)
   }
  }
  expect([...actual].sort()).toEqual(Object.keys(source).filter(k=>/^(?:table|field)_/.test(k)).sort())
  expect(()=>canonContextSourceLabel('table_characters','EXCLUDED stale system label')).toThrow('I18N_CANON_LABEL_SOURCE_STALE')
 })
 // Hundreds of real DB/hash reads verify compatibility; this is not a product latency benchmark.
 it.each(foreign)('%s renders actual record and field projections while canonical descriptors/reads and exports remain identical',async locale=>{
  const f=await richFixture(),before=await hashCanonicalValue(await exportProjectJSON(f.scope.projectId)),canonical=await catalog(f.resourceScope),native=await catalog(f.resourceScope,locale)
  expect(native.map(canonicalResourceDescriptorV1)).toEqual(canonical)
  const selected=native.filter(d=>/^(?:worldview-field|story-core-field|character):/.test(d.resourceKey))
  expect(selected.length).toBeGreaterThan(60)
  for(const d of selected) {
   const m=await verifiedResourcePresentationMetadataV1(d,locale);expect(m).not.toBeNull();expect(m!.title).not.toMatch(/\p{Script=Han}/u)
   for(const depth of ['index','summary','focused','full'] as const) {
    const read=await uncached.read({scope:f.resourceScope,locale,resourceKey:d.resourceKey,depth,maxTokens:100_000}),old=await uncached.read({scope:f.resourceScope,resourceKey:d.resourceKey,depth,maxTokens:100_000})
    const {presentation,...raw}=read;expect({...raw,descriptor:canonicalResourceDescriptorV1(raw.descriptor)}).toEqual(old)
    const view=await verifiedResourceReadPresentationV1(read,locale,d)
    expect(view.content).not.toMatch(/\p{Script=Han}/u);expect(view.contentHash).toBe(await sha256Text(view.content));expect(view.tokenCount).toBe(estimateTokens(view.content));expect(view.complete).toBe(true)
    expect(presentation!.content).toBe(view.content);expect(m!.depthHashes[depth]).toBe(view.contentHash)
   }
  }
  expect(await hashCanonicalValue(await exportProjectJSON(f.scope.projectId))).toBe(before)
 },15_000)
 it.each(foreign)('%s delivers native actual Gateway and model tools; source capabilities still return exact original bytes and detect stale edits',async locale=>{
  const f=await seedGatewayLanguageFixture(),scope={...f.scope,worldGroupId:null},key=f.key.replace(':field:races',''),items=await catalog(scope,locale),record=items.find(d=>d.resourceKey===key)!
  const before=await hashCanonicalValue(await exportProjectJSON(f.scope.projectId))
  const result=await executeContextGatewayV1({locale,skill:f.skill,scope:f.scope,worldGroupId:null,mandatoryResourceKeys:[key],mandatoryFullResourceKeys:[key],additionalReadsEnabled:false,budgetTokens:100_000})
  expect(result.contextPacket.content).not.toMatch(/\p{Script=Han}/u);expect(result.contextPacket.content).toContain(record.presentation!.title)
  const snapshot=result.sourceSnapshots.find(s=>s.resourceKey===key)!
  expect(snapshot.presentation).toBeDefined();await verifyResourcePresentationEvidenceV1(snapshot.presentation!,snapshot.content)
  const session=await createContextGatewayToolSessionV1({locale,scope,policy:createContextAccessPolicyFromSkillV1(f.skill)}),context={projectId:f.scope.projectId,scope:f.scope,worldGroupId:null,contextGatewaySession:session}
  const list=await executeAgentTool('list_context_catalog',context,{limit:10});expect(list.ok).toBe(true);expect(list.content).not.toMatch(/\p{Script=Han}/u)
  const read=await executeAgentTool('read_context_resource',context,{resourceKey:f.key,depth:'full',maxTokens:4000});expect(read.ok).toBe(true)
  const wire=JSON.parse(read.content);expect(wire.descriptor.title).toBe(items.find(d=>d.resourceKey===f.key)!.presentation!.title);expect(wire.contentHash).toBe(await sha256Text(wire.content));await verifyResourcePresentationEvidenceV1(wire.presentation,wire.content)
  const original=await executeAgentTool('read_original_evidence',context,{sourceRef:wire.sourceRefCapabilities[0],maxTokens:4000});expect(original.ok).toBe(true);expect(JSON.parse(original.content).content).toBe('Original races {value} 😀')
  expect(await hashCanonicalValue(await exportProjectJSON(f.scope.projectId))).toBe(before)
  const row=(await db.worldviews.toArray())[0];await db.worldviews.update(row.id!,{races:'Changed original'})
  const stale=await executeAgentTool('read_original_evidence',context,{sourceRef:wire.sourceRefCapabilities[0],maxTokens:4000});expect(stale.ok).toBe(false)
 })
 it.each(foreign)('%s preserves author Han, custom labels, braces and markup; localizes only synthetic item event grammar',async locale=>{
  const f=await seedGatewayLanguageFixture(),now=Date.now(),scope={...f.scope,worldGroupId:null},author='作者原文 {value} <tag> 😀'
  await db.worldviews.update((await db.worldviews.toArray())[0].id!,{races:author})
  const categoryId=await db.codexCategories.add(stampNewRecord(f.scope,'codexCategories',{projectId:f.scope.projectId,ragDocumentId:'res:v1:codex-category:00000031-0000-4000-8000-000000000001',domain:'natural',name:'Original category',description:'',order:0,parentId:null,fieldSchema:JSON.stringify([{key:'customOne',label:'作者标签 {title}',type:'text'}]),worldGroupId:null,createdAt:now,updatedAt:now},{owner:'world'}))
  await db.codexEntries.add(stampNewRecord(f.scope,'codexEntries',{projectId:f.scope.projectId,ragDocumentId:'res:v1:codex-entry:00000031-0000-4000-8000-000000000001',worldGroupId:null,categoryId,name:'作者标题 {title}',summary:author,description:author,fields:JSON.stringify({customOne:author}),tags:'[]',origin:'manual',sourceEvidenceQuotes:'[]',sourceContentHash:'',producerRunId:null,producerCandidateHash:null,order:0,createdAt:now,updatedAt:now},{owner:'world'}))
  await db.itemLedger.add(stampNewRecord(f.scope,'itemLedger',{projectId:f.scope.projectId,ragDocumentId:'res:v1:item-ledger:00000031-0000-4000-8000-000000000001',heldByName:'',itemName:author,quantity:2,action:'gain',chapterTitle:author,createdAt:now,updatedAt:now},{owner:'work'}))
  const items=await catalog(scope,locale),custom=items.find(d=>d.resourceKey.endsWith(':field:custom.customOne'))!,event=items.find(d=>d.resourceKey.endsWith(':field:event'))!
  const customRead=await readCanonicalDescriptorV1({scope,locale,descriptor:custom,depth:'full',maxTokens:4000}),customView=await verifiedResourceReadPresentationV1(customRead,locale)
  expect(customView.content).toBe(author);expect(customView.title).toContain('作者标签 {title}');expect(customView.title).toContain('作者标题 {title}')
  const eventRead=await uncached.read({scope,locale,resourceKey:event.resourceKey,depth:'full',maxTokens:4000}),view=await verifiedResourceReadPresentationV1(eventRead,locale),t=canonContextTranslator(locale)
  expect(view.content).toBe(t('itemGain',{holder:t('unknownHolder'),quantity:'2',item:author,chapter:t('chapterSuffix',{title:author})}));expect(eventRead.content).toContain('未知持有人获得')
  const read=await uncached.read({scope,locale,resourceKey:f.key,depth:'full',maxTokens:4000});expect((await verifiedResourceReadPresentationV1(read,locale)).content).toBe(author)
 })
 it.each(foreign)('%s persists native source snapshots and validates actual preflight/Manifest freshness after another display language is requested',async locale=>{
  const f=await seedGatewayLanguageFixture(),gateway=await executeContextGatewayV1({locale,skill:f.skill,scope:f.scope,worldGroupId:null,additionalReadsEnabled:false})
  let snapshot=await createAgentRunV1({scope:f.scope,contract:{version:1,objective:'Original readonly fixture',workflowKind:'direct-generation',runtimeBindingHash:'a'.repeat(64),scope:{projectId:f.scope.projectId,worldGroupId:null},permissions:{contextSourceKeys:['ragSelection'],writeTargets:[]},budget:{maxModelCalls:1,maxToolCalls:12,maxInputTokens:10_000,maxOutputTokens:2000,maxAttemptsPerStep:1},acceptance:[{id:'candidate',kind:'output-present',required:true}],verificationPlan:[{id:'terminal',kind:'terminal',verifier:'i18n-canon31',criterionIds:['candidate']}],failurePolicy:{onProtocolError:'fail',onVerificationFailure:'fail',onStaleInput:'pause-for-author'}}})
  const runId=snapshot.run.id,append=async<T extends 'step.scheduled'|'step.started'|'model.requested'|'model.responded'>(type:T,payload:AgentRunEventPayloadByTypeV1[T])=>{
   snapshot=await appendAgentRunEventV1({scope:f.scope,runId,type,payload,expectedLastSequence:snapshot.projection.lastSequence})
  }
  await append('step.scheduled',{stepId:'native'});await append('step.started',{stepId:'native',attempt:1})
  const request={messages:[{role:'user',content:gateway.contextPacket.content}]},common={scope:f.scope,runId,stepId:'native',attempt:1,contextPacket:gateway.contextPacket,selector:gateway.selector,renderedRequest:request}
  const source=gateway.sourceSnapshots.find(s=>s.presentation)!;expect(source).toBeDefined()
  const bad=structuredClone(source);bad.presentation!.read.content+='excluded'
  const sequence=snapshot.projection.lastSequence
  await expect(recordContextGatewayPreflightEvidenceV1({...common,sourceSnapshots:[bad]})).rejects.toThrow('I18N_RESOURCE_PRESENTATION_INTEGRITY')
  expect((await readAgentRunV1(f.scope,runId)).projection.lastSequence).toBe(sequence)
  const preflight=await recordContextGatewayPreflightEvidenceV1({...common,sourceSnapshots:gateway.sourceSnapshots});snapshot=preflight.snapshot
  const ref=preflight.evidence.artifacts.find(a=>a.role==='source-snapshot'&&a.resourceKey===source.resourceKey)!
  const body=await readAgentRunArtifactExactV1({projectId:f.scope.projectId,artifactKind:'source-snapshot',contentHash:ref.contentHash}),stored=JSON.parse(body)
  expect(stored.presentation).toEqual(source.presentation);expect(stored.content).toBe(source.content);expect(await sha256Text(body)).toBe(ref.contentHash)
  const v1=await createContextManifestV1({version:1,runId,stepId:'native',attempt:1,scope:{projectId:f.scope.projectId,worldGroupId:null},inputBudget:10_000,totalInputTokens:gateway.contextPacket.tokenCount,sources:[{key:'ragSelection',status:'included',contentHash:gateway.contextPacket.contentHash,tokens:gateway.contextPacket.tokenCount}]})
  const baseManifest=await createContextManifestV2FromV1({manifest:v1,scope:f.scope}),candidate='Original synthetic response',candidateHash=await sha256Text(candidate)
  await append('model.requested',{stepId:'native',attempt:1,bindingHash:preflight.evidence.promptHash});await append('model.responded',{stepId:'native',attempt:1,outputHash:candidateHash})
  const result=await finalizeContextGatewayAttemptEvidenceV1({scope:f.scope,runId,stepId:'native',attempt:1,baseManifest,preflight:preflight.evidence,selector:gateway.selector,sufficiency:gateway.sufficiency,retrievalTrace:gateway.retrievalTrace,gatewayVersionHash:gateway.contextPacket.gatewayVersionHash,policyHash:gateway.session.policyHash,rawResponse:{content:candidate},candidateHash})
  await catalog({...f.scope,worldGroupId:null},locale==='fr'?'de':'fr')
  const verified=await verifyContextGatewayPreflightEvidenceV1({scope:f.scope,runId,stepId:'native',attempt:1,preflight:preflight.evidence,selector:gateway.selector,sufficiency:gateway.sufficiency,retrievalTrace:gateway.retrievalTrace,gatewayVersionHash:gateway.contextPacket.gatewayVersionHash,policyHash:gateway.session.policyHash})
  expect(verified).toBeDefined()
  const freshness=await inspectContextGatewayManifestFreshnessV1({manifest:result.manifest,session:gateway.session})
  expect(freshness.status).toBe('fresh')
  await db.worldviews.update((await db.worldviews.toArray())[0].id!,{races:'Changed author value'})
  expect((await inspectContextGatewayManifestFreshnessV1({manifest:result.manifest,session:gateway.session})).status).toBe('stale')
 })
 it('isolates locale caches and cursors and keeps native reads valid inside an already prepared Dexie snapshot',async()=>{
  const f=await seedGatewayLanguageFixture(),scope={...f.scope,worldGroupId:null};await prepareCanonContextLocale('fr');await prepareCanonContextLocale('de')
  const a=await provider.listMetadata({scope,locale:'fr',limit:1}),b=await provider.listMetadata({scope,locale:'de',limit:1})
  expect(a.items[0].contentHash).toBe(b.items[0].contentHash);expect(a.items[0].presentation!.title).not.toBe(b.items[0].presentation!.title)
  await expect(provider.listMetadata({scope,locale:'de',limit:1,cursor:a.nextCursor!})).rejects.toThrow('cursor-scope')
  const read=await db.transaction('r',db.projects,db.worlds,db.works,db.worldviews,db.worldGroups,async()=>uncached.read({scope,locale:'fr',resourceKey:f.key,depth:'full',maxTokens:4000}))
  expect((await verifiedResourceReadPresentationV1(read,'fr')).content).toBe('Original races {value} 😀')
  await expect(verifiedResourceReadPresentationV1(read,'de')).rejects.toThrow('I18N_RESOURCE_PRESENTATION_INTEGRITY')
 })
 it('fits tiny native budgets and rejects false completeness, content, locale, catalog, source identity and selection metadata',async()=>{
  const f=await seedGatewayLanguageFixture(),scope={...f.scope,worldGroupId:null},key=f.key.replace(':field:races',''),read=await uncached.read({scope,locale:'en',resourceKey:key,depth:'full',maxTokens:100_000})
  for(const mutate of [(r:typeof read)=>{r.presentation!.content+='tampered'},(r:typeof read)=>{r.presentation!.complete=false},(r:typeof read)=>{r.presentation!.canonicalReadHash='0'.repeat(64)},(r:typeof read)=>{r.presentation!.locale='fr'},(r:typeof read)=>{r.descriptor.presentation!.catalogVersion='0'.repeat(64)},(r:typeof read)=>{r.descriptor.policyHash='0'.repeat(64)},(r:typeof read)=>{delete r.presentation}]) {
   const changed=structuredClone(read);mutate(changed);await expect(verifiedResourceReadPresentationV1(changed,'en',read.descriptor)).rejects.toThrow('I18N_RESOURCE_PRESENTATION_INTEGRITY')
  }
  for(const maxTokens of [1,2,Math.max(1,read.presentation!.tokenCount-1)]) {
   const limited=await uncached.read({scope,locale:'en',resourceKey:key,depth:'full',maxTokens}),view=await verifiedResourceReadPresentationV1(limited,'en')
   expect(view.tokenCount).toBeLessThanOrEqual(maxTokens);expect(view.complete).toBe(false)
  }
  expect(capResourcePresentationV1('😀'.repeat(100),1,'a long marker')).toBe('')
 })
 it.each(SUPPORTED_LOCALES)('%s rejects a complete summary returned for a requested full read, in both mandatory Gateway and model tools',async locale=>{
  const f=await seedGatewayLanguageFixture(),scope={...f.scope,worldGroupId:null},key=f.key.replace(':field:races','')
  vi.spyOn(provider,'read').mockImplementation(input=>uncached.read({...input,depth:'summary'}))
  await expect(executeContextGatewayV1({locale,skill:f.skill,scope:f.scope,worldGroupId:null,mandatoryResourceKeys:[key],mandatoryFullResourceKeys:[key],additionalReadsEnabled:false})).rejects.toThrow('deterministic-read-integrity')
  const session=await createContextGatewayToolSessionV1({locale,scope,policy:createContextAccessPolicyFromSkillV1(f.skill)})
  const result=await executeAgentTool('read_context_resource',{projectId:f.scope.projectId,scope:f.scope,worldGroupId:null,contextGatewaySession:session},{resourceKey:key,depth:'full',maxTokens:4000})
  expect(result.ok).toBe(false);expect(session.capabilities.size).toBe(0)
 })
 it('accepts a complete native mandatory body even when the untranslated canonical framing exceeds that same budget',async()=>{
  const f=await seedGatewayLanguageFixture(),scope={...f.scope,worldGroupId:null},key=f.key.replace(':field:races',''),d=(await catalog(scope,'en')).find(d=>d.resourceKey===key)!
  const budget=d.presentation!.tokenEstimate.full!
  expect(budget).toBeLessThan(d.tokenEstimate.full!)
  const read=await uncached.read({scope,locale:'en',resourceKey:key,depth:'full',maxTokens:budget})
  expect(read.contentHash).not.toBe(d.contentHash);expect((await verifiedResourceReadPresentationV1(read,'en',d)).complete).toBe(true)
  await expect(executeContextGatewayV1({locale:'en',skill:f.skill,scope:f.scope,worldGroupId:null,mandatoryResourceKeys:[key],mandatoryFullResourceKeys:[key],additionalReadsEnabled:false,budgetTokens:budget})).resolves.toMatchObject({version:'context-gateway-execution-v1'})
 })
})
