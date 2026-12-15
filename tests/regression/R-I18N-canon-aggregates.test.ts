import { executeWorldLinkContextV1 } from '../../src/lib/agent/world-link-context'
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { UNCACHED_CANON_RESOURCE_PROVIDER_V1 as p } from '../../src/lib/context-gateway/canon-provider'
import { canonicalResourceDescriptorV1, verifiedResourceReadPresentationV1 } from '../../src/lib/context-gateway/resource-presentation'
import { prepareCanonContextLocale, canonContextTranslator, canonContextSourceLabel, CANON_CONTEXT_PRESENTATION_VERSION } from '../../src/i18n/canon-context'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { formatCanonWrittenBoundaryV1, formatCanonContinuityV1, formatCanonWorldLinkV1 } from '../../src/lib/context-gateway/canon-aggregate-text'
import { REFERENCE_APPLICATION_SKILL } from '../../src/lib/reference-analysis/content-skill'
import { FACT_PREDICATE_REGISTRY } from '../../src/lib/registry/fact-predicate-registry'
import { hashCanonicalValue, canonicalStringify } from '../../src/lib/agent/run/hash'
import { sha256Text } from '../../src/lib/ai/chapter-memory/text-normalization'
import { exportProjectJSON } from '../../src/lib/export/json-export'
import { executeContextGatewayV1 } from '../../src/lib/context-gateway/execution'
import { createContextGatewayToolSessionV1 } from '../../src/lib/context-gateway/tool-session'
import { createContextAccessPolicyFromSkillV1 } from '../../src/lib/context-gateway/skill-policy'
import { executeAgentTool } from '../../src/lib/agent/tool-registry'
import { getAgentSkillV1 } from '../../src/lib/agent/skill-registry'
import { seedCanonAggregateFixture, seedCanonChannelFixture } from '../fixtures/i18n/canon-aggregate-fixture'
import legacy from '../fixtures/i18n/canon-aggregate-legacy-v1.json'
import source from '../../src/i18n/domains/canon-context/zh-CN.json'

const foreign=SUPPORTED_LOCALES.filter(l=>l!=='zh-CN')
beforeEach(async()=>{vi.stubGlobal('fetch',vi.fn(()=>{throw new Error('NO_NETWORK_OR_MODEL')}));vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(1_900_000_000_000);await db.delete();await db.open()})
afterEach(()=>{expect(fetch).not.toHaveBeenCalled();db.close();vi.useRealTimers();vi.restoreAllMocks();vi.unstubAllGlobals()})
async function catalog(scope:Parameters<typeof p.listMetadata>[0]['scope'],locale?:LangCode){const items=[];let cursor:string|undefined;do{const page=await p.listMetadata({scope,locale,limit:100,cursor});items.push(...page.items);cursor=page.nextCursor??undefined}while(cursor);return items}
const selected=(d:Awaited<ReturnType<typeof catalog>>[number])=>/:(?:stage|scene):|:(?:written-boundary|continuity-tail|consistency-dossier)$/.test(d.resourceKey)||d.sourceRefs.some(r=>['references','temporalFacts','worldGroupLinks'].includes(r.table))&&(!d.resourceKey.includes(':field:')||/:(?:analysisSummary|importedData|predicate|subjectName|value)$/.test(d.resourceKey))

describe('I18N · complete dedicated Canon aggregate presentation',()=>{
 it.each(legacy.cases)('retains independently captured $mode canonical catalog and all selected four-depth bytes',async c=>{
  const f=await seedCanonAggregateFixture(c.mode as Parameters<typeof seedCanonAggregateFixture>[0]),descriptors=await catalog(f.resourceScope),chosen=descriptors.filter(selected),reads=[]
  expect(descriptors.length).toBe(c.descriptorCount);expect(chosen.map(d=>d.resourceKey)).toEqual(c.selectedKeys)
  for(const d of chosen)for(const depth of ['index','summary','focused','full'] as const)reads.push(await p.read({scope:f.resourceScope,resourceKey:d.resourceKey,depth,maxTokens:100_000}))
  // With full reads the large dossier changed. Captured independently against
  // a22a49ef3, using the same synthetic UIDs, 377 descriptors and 444 reads.
  const projectionHash = c.mode === 'capped'
    ? 'a19b22c314a74a1e41293e959de98b241f44a578021e578ed398524e06238dfe'
    : c.projectionHash
  expect(reads.length).toBe(c.readCount);expect(await hashCanonicalValue({descriptors,reads})).toBe(projectionHash)
 })
 it('tracks every actual predicate caption and the complete reference application instruction source',()=>{
  expect(Object.keys(source).filter(k=>k.startsWith('predicate_')).sort()).toEqual(FACT_PREDICATE_REGISTRY.map(p=>`predicate_${p.key}`).sort())
  for(const spec of FACT_PREDICATE_REGISTRY)canonContextSourceLabel(`predicate_${spec.key}`,spec.label)
  canonContextSourceLabel('referenceApplication',REFERENCE_APPLICATION_SKILL)
  expect(()=>canonContextSourceLabel('referenceApplication','EXCLUDED changed source')).toThrow('I18N_CANON_LABEL_SOURCE_STALE')
 })
 for(const mode of ['full','empty','stale','disabled','capped'] as const)it.each(foreign)(`%s renders ${mode} metadata/full bodies and all aggregate depths from the same canonical sources`,async locale=>{
  const f=await seedCanonAggregateFixture(mode),before=await hashCanonicalValue(await exportProjectJSON(f.scope.projectId)),canonical=await catalog(f.resourceScope),native=await catalog(f.resourceScope,locale),chosen=native.filter(selected),t=canonContextTranslator(locale)
  expect(native.map(canonicalResourceDescriptorV1)).toEqual(canonical);expect(chosen.length).toBeGreaterThan(10)
  for(const d of chosen){
   expect(d.presentation).toBeDefined();expect(d.presentation!.catalogVersion).toBe(CANON_CONTEXT_PRESENTATION_VERSION);expect(d.presentation!.title).not.toMatch(/\p{Script=Han}/u)
   const depths=/:(?:written-boundary|continuity-tail|consistency-dossier)$/.test(d.resourceKey)||/:(?:stage|scene):/.test(d.resourceKey)?['index','summary','focused','full'] as const:['full'] as const
   for(const depth of depths){const read=await p.read({scope:f.resourceScope,locale,resourceKey:d.resourceKey,depth,maxTokens:100_000}),view=await verifiedResourceReadPresentationV1(read,locale,d);expect(view.content).not.toMatch(/\p{Script=Han}/u);expect(view.complete).toBe(true);expect(view.contentHash).toBe(await sha256Text(view.content));expect(canonicalResourceDescriptorV1(read.descriptor)).toEqual(canonical.find(c=>c.resourceKey===d.resourceKey))}
  }
  const reference=chosen.find(d=>d.sourceRefs[0]?.table==='references'&&!d.resourceKey.includes(':field:'))!,read=await p.read({scope:f.resourceScope,locale,resourceKey:reference.resourceKey,depth:'full',maxTokens:100_000})
  expect(read.presentation!.content).toContain(t('referenceApplication'));expect(read.content).toContain(REFERENCE_APPLICATION_SKILL)
  const continuity=chosen.find(d=>d.resourceKey.endsWith(':continuity-tail')&&d.scope.chapterId===f.previous.chapterId)!,tail=await p.read({scope:f.resourceScope,locale,resourceKey:continuity.resourceKey,depth:'full',maxTokens:100_000})
  if(mode==='full'||mode==='empty'||mode==='capped'){const chapter=await db.chapters.get(f.previous.chapterId);expect(tail.presentation!.content).toContain(canonicalStringify(chapter!.continuityHandoff));expect(tail.presentation!.content).toContain(canonicalStringify(chapter!.planReconciliation))}
  if(mode==='disabled'||mode==='stale'){expect(tail.sourceRefs.map(r=>r.field)).toEqual(['content']);expect(tail.presentation!.content).toContain(t(mode==='disabled'?'continuityDisabled':'continuityStale',{labels:['continuitySummaryLabel','continuityHandoffLabel','continuityPlanLabel'].map(k=>t(k)).join(t('continuityLabelSeparator'))}))}

  expect(await hashCanonicalValue(await exportProjectJSON(f.scope.projectId))).toBe(before)
 },30_000)
 it.each(foreign)('%s supplies actual registered Gateway mandatory full reads and model tool reads of all dedicated aggregate families',async locale=>{
  const f=await seedCanonAggregateFixture(),c=await seedCanonChannelFixture(),items=await catalog(f.resourceScope,locale),chosen=[
   items.find(d=>d.resourceKey.endsWith(':consistency-dossier'))!,items.find(d=>d.resourceKey.endsWith(':continuity-tail'))!,items.find(d=>d.resourceKey.endsWith(':written-boundary'))!,items.find(d=>d.resourceKey.includes(':stage:')&&!d.resourceKey.includes(':event:'))!,items.find(d=>d.resourceKey.includes(':event:'))!,items.find(d=>d.resourceKey.includes(':scene:'))!,items.find(d=>d.sourceRefs[0]?.table==='references'&&!d.resourceKey.includes(':field:'))!,items.find(d=>d.sourceRefs[0]?.table==='temporalFacts'&&!d.resourceKey.includes(':field:')&&d.authority==='confirmed-evidence')!],keys=chosen.map(d=>d.resourceKey),skill=getAgentSkillV1('world-origin.worldview-field')
  const before=await hashCanonicalValue(await exportProjectJSON(f.scope.projectId)),r=await executeContextGatewayV1({locale,skill,scope:f.scope,resourceScope:f.resourceScope,worldGroupId:null,mandatoryResourceKeys:keys.filter(k=>!k.startsWith('world-link:')),mandatoryFullResourceKeys:keys.filter(k=>!k.startsWith('world-link:')),allowedResourceKeys:keys.filter(k=>!k.startsWith('world-link:')),additionalReadsEnabled:false,budgetTokens:24_000})
  const channel=await executeWorldLinkContextV1({locale,scope:c.scope,targetWorldGroupId:c.fromGroupId,worldGroupLinkId:c.linkId,query:'Original passage',budgetTokens:16_000})
  expect(channel.contextPacket.content).not.toMatch(/\p{Script=Han}/u)
  expect(r.contextPacket.content).not.toMatch(/\p{Script=Han}/u);expect(r.sourceSnapshots.length).toBe(keys.length)
  for(const d of chosen){const execution=r,snapshot=execution.sourceSnapshots.find(s=>s.resourceKey===d.resourceKey)!;expect(snapshot.presentation!.read.complete).toBe(true);expect(snapshot.sourceRefs).toEqual(d.sourceRefs)
   const session=await createContextGatewayToolSessionV1({locale,scope:execution.session.scope,policy:execution.session.policy,allowedResourceKeys:[d.resourceKey]}),result=await executeAgentTool('read_context_resource',{projectId:f.scope.projectId,scope:f.scope,worldGroupId:execution.session.scope.worldGroupId,contextGatewaySession:session},{resourceKey:d.resourceKey,depth:'full',maxTokens:12_000})
   expect(result.ok).toBe(true);expect(JSON.parse(result.content).content).toBe(snapshot.content)
  }
  const chSnapshot=channel.sourceSnapshots.find(s=>s.resourceKey===c.linkKey)!;expect(chSnapshot.presentation!.read.complete).toBe(true)
  const chSession=await createContextGatewayToolSessionV1({locale,scope:channel.session.scope,policy:channel.session.policy,allowedResourceKeys:[c.linkKey]}),chRead=await executeAgentTool('read_context_resource',{projectId:c.scope.projectId,scope:c.scope,worldGroupId:c.fromGroupId,contextGatewaySession:chSession},{resourceKey:c.linkKey,depth:'full',maxTokens:12000});expect(chRead.ok).toBe(true);expect(JSON.parse(chRead.content).content).toBe(chSnapshot.content)
  expect(await hashCanonicalValue(await exportProjectJSON(f.scope.projectId))).toBe(before)
 },30_000)
 it.each(foreign)('%s keeps authored Han/braces/markup, exact original stage/scene JSON and original reference bytes',async locale=>{
  const f=await seedCanonAggregateFixture(),author='作者原文 {text} <tag> 😀'
  await db.worldGroups.update(f.fromGroupId,{name:author});await db.references.update(f.referenceId,{note:author,analysisSummary:JSON.stringify({proseStyle:author})})
  const items=await catalog(f.resourceScope,locale),link=items.find(d=>d.sourceRefs[0]?.table==='worldGroupLinks'&&!d.resourceKey.includes(':field:'))!,reference=items.find(d=>d.resourceKey.endsWith(':field:analysisSummary'))!
  const l=await p.read({scope:f.resourceScope,locale,resourceKey:link.resourceKey,depth:'full',maxTokens:100_000});expect(l.presentation!.content).toContain(author);expect(l.presentation!.content.split(author).join('AUTHORED')).not.toMatch(/\p{Script=Han}/u)
  const a=await p.read({scope:f.resourceScope,locale,resourceKey:reference.resourceKey,depth:'full',maxTokens:100_000});expect(a.presentation!.content).toContain(JSON.stringify({proseStyle:author}))
  const ref=a.sourceRefs.find(r=>r.field==='analysisSummary')!,original=await p.readOriginal({scope:f.resourceScope,locale,resourceKey:reference.resourceKey,sourceRef:ref,maxTokens:4000});expect(original.content).toBe(JSON.stringify({proseStyle:author}));expect(original.contentHash).toBe(ref.contentHash)
  for(const d of items.filter(d=>d.resourceKey.includes(':stage:')&&!d.resourceKey.includes(':event:')||d.resourceKey.includes(':scene:'))){const read=await p.read({scope:f.resourceScope,locale,resourceKey:d.resourceKey,depth:'full',maxTokens:100_000});expect(read.presentation!.content).toBe(read.content)}
 })
 it.each(SUPPORTED_LOCALES)('%s channel entry captures language/targets before awaits and localizes all four owned failures without broadening normal work',async locale=>{
  const f=await seedCanonChannelFixture();await prepareCanonContextLocale(locale);const t=canonContextTranslator(locale),request={locale,scope:{...f.scope},targetWorldGroupId:f.fromGroupId,worldGroupLinkId:f.linkId,query:'Original captured query'}
  const pending=executeWorldLinkContextV1(request);request.locale=locale==='fr'?'de':'fr';request.targetWorldGroupId=999999;request.worldGroupLinkId=999999;request.scope.projectId=999999
  const result=await pending;expect(result.session.locale).toBe(locale);expect(result.session.scope.worldGroupId).toBe(f.fromGroupId)
  const base={locale,scope:f.scope,targetWorldGroupId:f.fromGroupId,worldGroupLinkId:f.linkId,query:'Original'}
  await expect(executeWorldLinkContextV1({...base,targetWorldGroupId:999999})).rejects.toThrow(t('linkTargetScopeError'))
  await expect(executeWorldLinkContextV1({...base,worldGroupLinkId:999999})).rejects.toThrow(t('linkScopeError'))
  const other=await db.worldGroups.add({...(await db.worldGroups.get(f.fromGroupId))!,id:undefined,name:'Unconnected original',ragDocumentId:'res:v1:world-group:00000032-0000-4000-8000-000000000003'})
  await expect(executeWorldLinkContextV1({...base,targetWorldGroupId:other})).rejects.toThrow(t('linkConnectionError'))
  const group=(await db.worldGroups.get(f.fromGroupId))!;await db.worldGroups.update(f.fromGroupId,{ragDocumentId:'invalid'})
  await expect(executeWorldLinkContextV1(base)).rejects.toThrow(t('linkIdentityError'));await db.worldGroups.update(f.fromGroupId,{ragDocumentId:group.ragDocumentId})
  await expect(executeContextGatewayV1({locale,skill:getAgentSkillV1('world-origin.worldview-field'),scope:f.scope,worldGroupId:f.fromGroupId,mandatoryResourceKeys:[f.linkKey],mandatoryFullResourceKeys:[f.linkKey],additionalReadsEnabled:false})).rejects.toThrow('hard-sufficiency')
 })
 it('retains closed rule dependencies and scope/read authority after native rendering; a legacy token hint leaves the selected body complete',async()=>{
  const f=await seedCanonAggregateFixture('disabled');await db.worldGroups.update(f.toGroupId,{ragPolicy:{fields:{takeawayRules:{enabled:false}}}});const items=await catalog(f.resourceScope,'de'),link=items.find(d=>d.sourceRefs[0]?.table==='worldGroupLinks'&&!d.resourceKey.includes(':field:'))!
  expect(link.automaticSelectionEnabled).toBe(false)
  const session=await createContextGatewayToolSessionV1({locale:'de',scope:f.resourceScope,policy:createContextAccessPolicyFromSkillV1(getAgentSkillV1('world-origin.worldview-field'))}),result=await executeAgentTool('read_context_resource',{projectId:f.scope.projectId,scope:f.scope,worldGroupId:null,contextGatewaySession:session},{resourceKey:link.resourceKey,depth:'full',maxTokens:4000});expect(result.ok).toBe(false);expect(session.capabilities.size).toBe(0)
  const dossier=items.find(d=>d.resourceKey.endsWith(':consistency-dossier'))!,limited=await p.read({scope:f.resourceScope,locale:'de',resourceKey:dossier.resourceKey,depth:'full',maxTokens:1});expect(limited.presentation!.complete).toBe(true);expect(limited.presentation!.tokenCount).toBeGreaterThan(1)
  await prepareCanonContextLocale('de');const read=await db.transaction('r',db.tables,async()=>p.read({scope:f.resourceScope,locale:'de',resourceKey:dossier.resourceKey,depth:'full',maxTokens:100_000}));expect((await verifiedResourceReadPresentationV1(read,'de')).complete).toBe(true)
  expect(limited.presentation).toEqual(read.presentation)
  expect(limited.content).toBe(read.content)
 })
 it('native dossier presentation performs the same physical DB reads as canonical presentation',async()=>{
  const f=await seedCanonAggregateFixture();await prepareCanonContextLocale('fr');const key=(await catalog(f.resourceScope)).find(d=>d.resourceKey.endsWith(':consistency-dossier'))!.resourceKey
  const spies=db.tables.map(table=>({name:table.name,get:vi.spyOn(table,'get'),where:vi.spyOn(table,'where')}))
  await p.read({scope:f.resourceScope,resourceKey:key,depth:'full',maxTokens:100_000})
  const counts=spies.map(s=>({name:s.name,get:s.get.mock.calls.length,where:s.where.mock.calls.length}))
  for(const s of spies){s.get.mockClear();s.where.mockClear()}
  await p.read({scope:f.resourceScope,locale:'fr',resourceKey:key,depth:'full',maxTokens:100_000})
  expect(spies.map(s=>({name:s.name,get:s.get.mock.calls.length,where:s.where.mock.calls.length}))).toEqual(counts)
 })
 it.each(foreign)('%s pure aggregate formatters preserve values, protocol codes and empty/reverse branches',async locale=>{
  await prepareCanonContextLocale(locale);const t=canonContextTranslator(locale),author='作者 {value} 😀'
  for(const status of ['outline','draft','revised','polished','final','opaque-status','constructor']){const r=formatCanonWrittenBoundaryV1({title:author,chapterId:'3',outlineId:'4',status,characters:'5',hash:'abc'},t);expect(r.fullContent).toContain(author);expect(r.fullContent).toContain(status)}
  const input={name:'',fromTitle:'Original A',toTitle:'Original B',bidirectional:false,type:'',description:'',from:{entry:'',exit:'',power:'',cargo:''},to:{entry:'',exit:'',power:'',cargo:''}},before=JSON.stringify(input)
  expect(formatCanonWorldLinkV1(input,t).fullContent).not.toContain(t('linkReverseEntry',{value:t('unset')}));expect(formatCanonWorldLinkV1({...input,bidirectional:true},t).fullContent).toContain(t('linkReverseEntry',{value:t('unset')}));expect(JSON.stringify(input)).toBe(before)
  expect(()=>formatCanonContinuityV1({title:'Original',derived:[{field:'constructor',value:author}],disabled:[],omitted:[],tail:''},t)).toThrow('I18N_CANON_CONTINUITY_FIELD')
 })
})
