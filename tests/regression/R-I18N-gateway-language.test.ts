import { readAgentRunV1 } from '../../src/lib/agent/run/event-store'
import { runDurableReadOnlyAgentV1 } from '../../src/lib/agent/run/read-only-durable'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareRegisteredContextLocale, registeredContextTranslator } from '../../src/i18n/registered-context'
import { formatAgentToolCatalog, buildAgentProtocolSystemPrompt, buildNativeAgentSystemPrompt } from '../../src/lib/agent/protocol'
import { runReadOnlyAgent, type RunReadOnlyAgentInput } from '../../src/lib/agent/runner'
import { CONTEXT_GATEWAY_READ_TOOLS_V1 } from '../../src/lib/agent/context-gateway-tools'
import { executeAgentTool } from '../../src/lib/agent/tool-registry'
import { executeContextGatewayV1 } from '../../src/lib/context-gateway/execution'
import { createContextGatewayToolSessionV1 } from '../../src/lib/context-gateway/tool-session'
import { formatGatewayPlanningGoal, formatGatewayResourceBlock, formatGatewayAdditionalBlock, formatGatewayOriginalBlock } from '../../src/lib/context-gateway/context-text'
import { CANON_RESOURCE_PROVIDER_V1 } from '../../src/lib/context-gateway/canon-provider'
import { createContextAccessPolicyFromSkillV1 } from '../../src/lib/context-gateway/skill-policy'
import { assembleContextGatewayPacketV1 } from '../../src/lib/agent/context-gateway-input'
import { sha256Text } from '../../src/lib/ai/chapter-memory/text-normalization'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import { exportProjectJSON } from '../../src/lib/export/json-export'
import { seedGatewayLanguageFixture } from '../fixtures/i18n/gateway-language-fixture'
import * as resourceSelector from '../../src/lib/context-gateway/selector'
import { createContextSufficiencyReportV1 } from '../../src/lib/context-gateway/contracts'
import legacy from '../fixtures/i18n/gateway-language-legacy-v1.json'

const TOOLS = CONTEXT_GATEWAY_READ_TOOLS_V1.map(tool => tool.name)
beforeEach(async () => {
  window.history.replaceState(null, '', '/')
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('NO_NETWORK_OR_MODEL') }))
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(1_900_000_000_000)
  await db.delete(); await db.open()
})
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); db.close(); setLang('zh-CN'); vi.useRealTimers(); vi.restoreAllMocks(); window.history.replaceState(null, '', '/'); vi.unstubAllGlobals(); vi.unstubAllEnvs() })

describe('I18N · captured Gateway request language foundation', () => {
  it('keeps the full old Chinese text/native protocol and five-tool catalog byte-for-byte', () => {
    expect(TOOLS).toEqual(legacy.tools); expect(formatAgentToolCatalog(TOOLS)).toBe(legacy.catalog)
    expect(buildAgentProtocolSystemPrompt(TOOLS)).toBe(legacy.textPrompt); expect(buildNativeAgentSystemPrompt()).toBe(legacy.nativePrompt)
  })
  it.each(legacy.cases)('keeps actual pre-migration $mode packets, source blocks, decisions and original scope identity', async row => {
    const f = await seedGatewayLanguageFixture(row.mode as 'empty' | 'full' | 'original')
    const r = await executeContextGatewayV1({ skill: f.skill, scope: f.scope, worldGroupId: null, query: 'Original races', additionalReadsEnabled: false, ...(row.mode === 'original' ? { mandatoryResourceKeys: [f.key], mandatoryOriginalResourceKeys: [f.key] } : {}) })
    expect(r.contextPacket.content).toBe(row.content); expect(await sha256Text(r.contextPacket.content)).toBe(row.hash)
    expect(r.sourceBlocks).toEqual(row.sourceBlocks); expect(r.retrievalTrace.mandatory.concat(r.retrievalTrace.autoSelected)).toEqual(row.decisions)
    expect(r.session.scopeFingerprint).toBe(row.scopeFingerprint)
  })
  it.each(SUPPORTED_LOCALES)('%s renders complete protocol framing and all five Gateway tool descriptions without changing schemas or grants', async locale => {
    await prepareRegisteredContextLocale(locale); const t = registeredContextTranslator(locale), before = JSON.stringify(CONTEXT_GATEWAY_READ_TOOLS_V1)
    const text = buildAgentProtocolSystemPrompt(TOOLS, t), native = buildNativeAgentSystemPrompt(t)
    expect(text).toContain(t('agentTextDataBoundary')); expect(text).toContain(t('agentBatchCalls')); expect(text).toContain('projectId'); expect(text).toContain('worldGroupId')
    for (const key of ['gatewayToolQuery','gatewayToolList','gatewayToolSearch','gatewayToolRead','gatewayToolOriginal'] as const) expect(text).toContain(t(key))
    expect(text).toContain(JSON.stringify({ type: 'final', answer: t('agentFinalExampleAnswer') }))
    expect(native).toContain(t('agentNativeCalls')); expect(native).toContain(t('agentNativeDataBoundary'))
    if (locale !== 'zh-CN') expect(text+native).not.toMatch(/\p{Script=Han}/u)
    expect(JSON.stringify(CONTEXT_GATEWAY_READ_TOOLS_V1)).toBe(before)
  })
  it.each(SUPPORTED_LOCALES)('%s renders all packet/planning branches without rewriting author text or identifiers', async locale => {
    await prepareRegisteredContextLocale(locale); const t = registeredContextTranslator(locale), body = '原始作者 {value} <tag> 😀', key = 'character:original-key', row = { kind: 'character', title: '原始标题 {title}', depth: 'original', content: body }, before = JSON.stringify(row)
    expect(formatGatewayResourceBlock(row,t)).toContain(body); expect(formatGatewayResourceBlock(row,t)).toContain(row.title)
    expect(formatGatewayAdditionalBlock({ key, depth: 'full', content: body },t)).toBe(t('gatewayAdditionalBlock',{key,depth:'full',content:body}))
    expect(formatGatewayOriginalBlock({key,content:body},t)).toBe(t('gatewayOriginalBlock',{key,content:body}))
    const goal = formatGatewayPlanningGoal({skill:'world-origin.worldview-field',query:body,selected:[key],missing:['early-anchor']},t)
    expect(goal).toContain(t('gatewayPlanningInstruction')); expect(goal).toContain(body); expect(goal).toContain(key); expect(goal).toContain('early-anchor')
    expect(formatGatewayPlanningGoal({skill:'original-skill',selected:[],missing:[]},t)).toContain(t('gatewayQuery',{query:t('gatewayNone')}))
    expect(JSON.stringify(row)).toBe(before)
  })
  it.each(SUPPORTED_LOCALES)('%s freezes Gateway language before awaits and forwards it to catalog/full/original provider operations', async locale => {
    const f = await seedGatewayLanguageFixture('original'), before = await hashCanonicalValue(await exportProjectJSON(f.scope.projectId))
    const catalog = vi.spyOn(CANON_RESOURCE_PROVIDER_V1,'listMetadata'), original = vi.spyOn(CANON_RESOURCE_PROVIDER_V1,'readOriginal')
    const request = { locale, skill:f.skill, scope:f.scope, worldGroupId:null,query:'Original races',mandatoryResourceKeys:[f.key],mandatoryOriginalResourceKeys:[f.key],additionalReadsEnabled:false }
    const pending = executeContextGatewayV1(request); request.locale = locale === 'fr' ? 'de' : 'fr'; await changeLanguage(locale === 'fr' ? 'en' : 'fr')
    const r = await pending; expect(r.session.locale).toBe(locale)
    expect(catalog).toHaveBeenCalled(); expect(original).toHaveBeenCalled()
    for (const [arg]of catalog.mock.calls) expect(arg.locale).toBe(locale)
    for (const [arg]of original.mock.calls) expect(arg.locale).toBe(locale)
    const old = legacy.cases.find(row=>row.mode==='original')!
    expect(r.retrievalTrace.mandatory.concat(r.retrievalTrace.autoSelected)).toEqual(old.decisions)
    expect(r.session.scopeFingerprint).toBe(old.scopeFingerprint)
    expect(r.contextPacket.content).toContain('Original races {value} 😀')
    expect(r.contextPacket.contentHash).toBe(await sha256Text(r.contextPacket.content))
    expect(assembleContextGatewayPacketV1(r,100_000).segments[0].label).toBe(registeredContextTranslator(locale)('labelRagSelection'))
    expect(await hashCanonicalValue(await exportProjectJSON(f.scope.projectId))).toBe(before)
  })
  it.each(SUPPORTED_LOCALES)('%s carries captured locale through actual model tool reads, capabilities and original evidence without widening permissions', async locale => {
    const f = await seedGatewayLanguageFixture(), session = await createContextGatewayToolSessionV1({locale,scope:{...f.scope,worldGroupId:null},policy:createContextAccessPolicyFromSkillV1(f.skill)})
    const policyBefore = structuredClone(session.policy), hashBefore = session.policyHash
    const read = vi.spyOn(CANON_RESOURCE_PROVIDER_V1,'read'), original = vi.spyOn(CANON_RESOURCE_PROVIDER_V1,'readOriginal'), context={projectId:f.scope.projectId,scope:f.scope,worldGroupId:null,contextGatewaySession:session}
    const result = await executeAgentTool('read_context_resource',context,{resourceKey:f.key,depth:'full',maxTokens:4000})
    expect(result.ok).toBe(true); const wire=JSON.parse(result.content), capability=wire.sourceRefCapabilities[0]
    const originalResult=await executeAgentTool('read_original_evidence',context,{sourceRef:capability,maxTokens:4000})
    expect(originalResult.ok).toBe(true); expect(JSON.parse(originalResult.content).content).toBe('Original races {value} 😀')
    for (const [arg]of read.mock.calls) expect(arg.locale).toBe(locale)
    for (const [arg]of original.mock.calls) expect(arg.locale).toBe(locale)
    const blocked = await executeAgentTool('read_context_resource',context,{resourceKey:f.key,depth:'full',maxTokens:4000,locale:'de'})
    expect(blocked.ok).toBe(false)
    expect(blocked.error).toContain('locale')
    if (locale !== 'zh-CN') expect(blocked.error).not.toMatch(/\p{Script=Han}|\/source_/u)
    expect(session.policy).toEqual(policyBefore); expect(session.policyHash).toBe(hashBefore)
    const row = (await db.worldviews.toArray())[0]; await db.worldviews.update(row.id!, { races: 'Changed original races' })
    const stale = await executeAgentTool('read_original_evidence',context,{sourceRef:capability,maxTokens:4000})
    expect(stale.ok).toBe(false)
  })
  it('sends the localized tool failure to the next model request without retrying the rejected read', async () => {
    const f = await seedGatewayLanguageFixture()
    const session = await createContextGatewayToolSessionV1({
      locale: 'en', scope: { ...f.scope, worldGroupId: null }, policy: createContextAccessPolicyFromSkillV1(f.skill),
    })
    const read = vi.spyOn(CANON_RESOURCE_PROVIDER_V1, 'read')
    const requests: string[] = []
    const result = await runReadOnlyAgent({
      goal: 'Author 原文 $&', context: { projectId: f.scope.projectId, scope: f.scope, contextGatewaySession: session },
      allowedToolNames: TOOLS,
      model: { complete: async messages => {
        requests.push(messages[messages.length - 1].content)
        return { content: JSON.stringify(requests.length === 1
          ? { type: 'tool', calls: [{ name: 'read_context_resource', arguments: { resourceKey: f.key, locale: 'de' } }] }
          : { type: 'final', answer: 'Done' }) }
      } },
    })
    expect(result.status).toBe('completed')
    expect(result.toolCalls).toBe(1)
    expect(requests).toHaveLength(2)
    expect(requests[0]).toContain('Author 原文 $&')
    expect(requests[1]).toContain('Parameter not allowed: locale')
    expect(requests[1]).not.toMatch(/\p{Script=Han}|\/source_/u)
    expect(read).not.toHaveBeenCalled()
  })
  it.each(SUPPORTED_LOCALES)('%s supplies the actual readonly Runner with a native complete text protocol and captured user-goal wrapper', async locale => {
    await prepareRegisteredContextLocale(locale); const t = registeredContextTranslator(locale); let calls=0
    const f = await seedGatewayLanguageFixture(), session = await createContextGatewayToolSessionV1({locale,scope:{...f.scope,worldGroupId:null},policy:createContextAccessPolicyFromSkillV1(f.skill)})
    const request: RunReadOnlyAgentInput = {goal:'Original author goal {value} 😀',context:{projectId:f.scope.projectId,scope:f.scope,contextGatewaySession:session},allowedToolNames:TOOLS,model:{complete:async messages=>{
      calls++; expect(messages[0].content).toBe(buildAgentProtocolSystemPrompt(TOOLS,t)); expect(messages[1].content).toBe(t('agentUserGoal',{goal:'Original author goal {value} 😀'}))
      return {content:JSON.stringify({type:'final',answer:'Original answer 😀'})}
    }}}
    const pending=runReadOnlyAgent(request); request.goal='EXCLUDED changed goal'; request.allowedToolNames=[]; await changeLanguage(locale==='fr'?'de':'fr');const result=await pending
    expect(calls).toBe(1);expect(result.status).toBe('completed');expect(result.answer).toBe('Original answer 😀');expect(result.toolCalls).toBe(0)
  })
  it.each(SUPPORTED_LOCALES)('%s refuses a conflicting explicit request language before any model call', async locale => {
    const f=await seedGatewayLanguageFixture(), session=await createContextGatewayToolSessionV1({locale,scope:{...f.scope,worldGroupId:null},policy:createContextAccessPolicyFromSkillV1(f.skill)}), complete=vi.fn()
    await expect(runReadOnlyAgent({locale:locale==='fr'?'de':'fr',goal:'Original goal',context:{projectId:f.scope.projectId,contextGatewaySession:session},allowedToolNames:TOOLS,model:{complete}})).rejects.toThrow('I18N_GATEWAY_LOCALE_MISMATCH')
    expect(complete).not.toHaveBeenCalled()
    await expect(runDurableReadOnlyAgentV1({locale:locale==='fr'?'de':'fr',scope:f.scope,worldGroupId:null,goal:'Original goal',context:{projectId:f.scope.projectId,scope:f.scope,contextGatewaySession:session},allowedToolNames:TOOLS,model:{complete},executionBinding:{provider:'synthetic',model:'synthetic',adapterVersion:'synthetic-v1'}})).rejects.toThrow('I18N_GATEWAY_LOCALE_MISMATCH')
    expect(complete).not.toHaveBeenCalled();expect(await db.agentRuns.count()).toBe(0)
  })

  it.each(TOOLS)('%s refuses stale translated tool descriptions when the registered source changes', name => {
    const tool=CONTEXT_GATEWAY_READ_TOOLS_V1.find(tool=>tool.name===name)!
    const original=tool.description
    try { tool.description=original+' Original changed metadata'; expect(()=>formatAgentToolCatalog([tool.name])).toThrow('I18N_TOOL_METADATA_SOURCE_STALE') }
    finally { tool.description=original }
  })

  it('preserves prototype adapter methods and their receiver while preparing language resources', async () => {
    class Adapter {
      calls=0
      async complete() { this.calls++; return { content: JSON.stringify({ type:'final',answer:'Original class answer' }) } }
    }
    const model=new Adapter(), result=await runReadOnlyAgent({locale:'en',goal:'Original class goal',context:{projectId:1},allowedToolNames:TOOLS,model})
    expect(result.status).toBe('completed');expect(result.answer).toBe('Original class answer');expect(model.calls).toBe(1)
  })

  it('does not dispatch a planner for an English request just because the retired token hint is small', async () => {
    const f = await seedGatewayLanguageFixture('complex')
    const complete = vi.fn(async () => ({ content: JSON.stringify({ type: 'final', answer: 'Stop' }) }))
    const actual = await executeContextGatewayV1({
      locale: 'en', skill: f.skill, scope: f.scope, worldGroupId: null, query: 'Original races navigator',
      budgetTokens: 1, additionalReadModel: { complete },
    })
    expect(actual.path).toBe('deterministic-fast')
    expect(actual.contextPacket.content).toContain('Original navigator 7')
    expect(complete).not.toHaveBeenCalled()
  })

  it.each(SUPPORTED_LOCALES)('%s passes the captured language to the planner with a simulated optional gap',async locale=>{
    const f = await seedGatewayLanguageFixture('complex')
    await prepareRegisteredContextLocale(locale)
    // CTXG7 delivers the entire selection even with a small token hint. Supply
    // just the optional gap and leave the real packet, planner and runner intact.
    const select = resourceSelector.selectContextResourcesV1
    vi.spyOn(resourceSelector, 'selectContextResourcesV1').mockImplementationOnce(async input => {
      const actual = await select(input)
      expect(actual.sufficiency.additionalRead).toBe('not-needed')
      const sufficiency = await createContextSufficiencyReportV1({
        readsAllowed: input.readsAllowed,
        assumptions: actual.sufficiency.assumptions,
        obligations: [...actual.sufficiency.obligations, {
          id: 'entity:optional-reference', kind: 'entity', status: 'missing', required: false,
          evidenceResourceKeys: [], reasonCode: 'optional-reference-missing',
        }],
      })
      return { ...actual, sufficiency }
    })
    const t=registeredContextTranslator(locale);let calls=0
    const r=await executeContextGatewayV1({locale,skill:f.skill,scope:f.scope,worldGroupId:null,query:'Original races navigator',additionalReadModel:{complete:async messages=>{
      calls++;expect(messages[0].content).toContain(t('agentTextDataBoundary'));expect(messages[1].content).toContain(t('gatewayPlanningInstruction'))
      expect(messages[1].content).toContain(t('gatewayTask',{skill:f.skill.id}));expect(messages[1].content).toContain('Original races navigator')
      if(locale!=='zh-CN')expect(messages.map(m=>m.content).join('\n')).not.toMatch(/\p{Script=Han}/u)
      await changeLanguage(locale==='fr'?'de':'fr');return{content:JSON.stringify({type:'final',answer:'Original bounded stop'})}
    }}})
    expect(calls).toBe(1);expect(r.path).toBe('bounded-additional-read');expect(r.metrics.additionalPlanningModelCalls).toBe(1)
    expect(r.session.locale).toBe(locale);expect(r.metrics.additionalToolCalls).toBe(0)
  })

  it.each(SUPPORTED_LOCALES)('%s freezes the actual durable readonly request language and reopens the original successful result without another model call',async locale=>{
    const f=await seedGatewayLanguageFixture();await prepareRegisteredContextLocale(locale);const t=registeredContextTranslator(locale), beforeExport=await exportProjectJSON(f.scope.projectId);let calls=0
    const input={locale,scope:f.scope,worldGroupId:null,context:{projectId:f.scope.projectId,scope:f.scope},goal:'Original durable goal',allowedToolNames:TOOLS,
      executionBinding:{provider:'synthetic',model:'synthetic-gateway-language',adapterVersion:'synthetic-v1'},model:{complete:async(messages:Parameters<import('../../src/lib/agent/runner').AgentModelAdapter['complete']>[0])=>{
        calls++;expect(messages[0].content).toBe(buildAgentProtocolSystemPrompt(TOOLS,t));expect(messages[1].content).toBe(t('agentUserGoal',{goal:'Original durable goal'}))
        return{content:JSON.stringify({type:'final',answer:'Original durable answer'})}
      }}}
    const pending=runDurableReadOnlyAgentV1(input); input.locale=locale==='fr'?'de':'fr'; await changeLanguage(input.locale)
    const r=await pending;expect(calls).toBe(1);expect(r.execution.status).toBe('completed');expect(r.projection.state).toBe('paused');expect((await readAgentRunV1(f.scope,r.runId)).contract.permissions.writeTargets).toEqual([])
    expect(r.liveResult!.transcript[0].content).toBe(buildAgentProtocolSystemPrompt(TOOLS,t))
    // A UI language change does not authorize changing the recorded instruction language.
    await expect(runDurableReadOnlyAgentV1({ ...input, runId: r.runId })).rejects.toThrow()
    expect(calls).toBe(1)
    const restored=await runDurableReadOnlyAgentV1({...input,locale,runId:r.runId})
    expect(restored.resumed).toBe(true);expect(restored.execution).toEqual(Object.fromEntries(Object.entries(r.liveResult!).filter(([key])=>!['transcript','events'].includes(key))));expect(restored.liveResult).toBeNull();expect(calls).toBe(1)
    const [before,after]=[beforeExport,await exportProjectJSON(f.scope.projectId)].map(data=>Object.fromEntries(Object.entries(data).filter(([key])=>!['exportedAt','agentRuns','agentRunEvents','agentRunCheckpoints','agentRunArtifacts'].includes(key))))
    expect(await hashCanonicalValue(after)).toBe(await hashCanonicalValue(before))
  })

})
