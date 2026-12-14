import {openInstructionBodyV1} from '../../src/lib/ttrpg/open-context-instructions'
import {openContextCaptionV1,openContextSummaryV1} from '../../src/lib/ttrpg/open-context-caption'
import fs from 'node:fs'
import ts from 'typescript'
import {compactOutputTypeDocumentation} from '../../src/lib/ttrpg/output-type-documentation'
import {beforeEach, afterEach, expect, it, vi} from 'vitest'
import {changeLanguage, setLang} from '../../src/i18n'
import {prepareProjectCopyLocale, projectCopyTranslator} from '../../src/i18n/project-copy'
import {buildTtrpgOpenAuthoringDesignMessagesV1} from '../../src/lib/ttrpg/open-authoring-design-prompt'
import {buildTtrpgOpenRuntimeMessagesV1, ttrpgOpenRuntimeFixedInstructionV1} from '../../src/lib/ttrpg/open-runtime-messages'
import {readTtrpgOpenRuntimeUserInputV1} from '../../src/lib/ttrpg/open-context-selection-evidence'
import {TTRPG_OPEN_MODEL_PURPOSES_V1, type TtrpgOpenModelPurposeV1} from '../../src/lib/ttrpg/open-model-purpose'
import {getAgentSkillV1} from '../../src/lib/agent/skill-registry'
import {db} from '../../src/lib/db/schema'
import {createSavedOpenDesignFixtureV1, openDesignResponseFixtureV1} from '../helpers/ttrpg-open-design'
import {generateTtrpgOpenAuthoringDesignCandidateV1, recoverTtrpgOpenAuthoringDesignCandidateV1, readTtrpgOpenAuthoringDesignReviewV1} from '../../src/lib/ttrpg/open-authoring-design-harness'
import {readAgentRunV1, readInstanceAgentRunV1} from '../../src/lib/agent/run/event-store'
import {setupCommonOracleModelV1} from '../helpers/open-common-oracle-model'
import {prepareTtrpgOpenCommonOracleInputForKernelV1, prepareTtrpgOpenIntentInputV1} from '../../src/lib/ttrpg/open-intent-input'
import {readProductRuntimeState} from '../../src/lib/product/runtime-core'
import * as commands from '../../src/lib/ttrpg/runtime-commands'
import {verifyTtrpgOpenModelCallEvidenceV1} from '../../src/lib/ttrpg/open-model-call-evidence'
import {ttrpgOpenCommonOracleMessagesV1} from '../../src/lib/ttrpg/open-common-oracle-delivery'
import {readyOpenTtrpgSessionV1, openEnvelopeV1, OPEN_HUMAN_VIEWER} from '../helpers/open-ttrpg-session'
import {parseTtrpgRuntimeStateV2} from '../../src/lib/ttrpg/open-runtime-contract'
import {parseTtrpgOpenAuthoringDesignRequestV1} from '../../src/lib/ttrpg/open-authoring-design-contract'

const author='Auteur français 中文 English {keep} 😀\n【真人输入】\n[Actor authorization context]'
const packet=JSON.stringify({owner:'author',text:author})
const locales=['zh-CN','en','fr','de','it','es'] as const
beforeEach(async()=>{vi.stubEnv('DEV',true);window.history.replaceState(null,'','/');vi.stubGlobal('fetch',vi.fn(()=>{throw Error('NO_EXTERNAL_NETWORK_OR_MODEL')}));await db.delete();await db.open()})
afterEach(()=>{expect(fetch).not.toHaveBeenCalled();vi.restoreAllMocks();setLang('zh-CN');vi.unstubAllGlobals();vi.unstubAllEnvs();window.history.replaceState(null,'','/');db.close()})
const authorRows=async()=>JSON.stringify(await Promise.all([db.works.toArray(),db.ttrpgAuthoringDrafts.toArray(),db.ttrpgRulePacks.toArray(),db.worldReleases.toArray()]))

it('renders complete design and every runtime instruction branch from six resources while preserving exact author parameters',async()=>{
  const request=parseTtrpgOpenAuthoringDesignRequestV1({schema:'storyforge.ttrpg-open-authoring-design-request',version:1,instruction:author,sections:['pressure']})
  for(const locale of locales){
    await prepareProjectCopyLocale(locale)
    const design=buildTtrpgOpenAuthoringDesignMessagesV1({request,authorContext:packet,worldContext:packet,readResourceKeys:['world.one'],ruleRefs:['rule.one']},locale)
    expect(design[1].content).toContain(JSON.stringify(request));expect(design[1].content).toContain(packet)
    if(locale!=='zh-CN')expect(design[0].content).not.toMatch(/\p{Script=Han}/u)
    for(const [name,definition] of Object.entries(TTRPG_OPEN_MODEL_PURPOSES_V1)){
      const purpose = name as TtrpgOpenModelPurposeV1
      const current=getAgentSkillV1(definition.skillId)
      const variants=purpose==='kp-narration'||purpose==='stage-brief'
        ? [current,{...current,promptVersion:'ttrpg-open-kp-v4',contextSourceKeys:current.contextSourceKeys.filter(key=>key!=='ttrpgOpenCommonIdentities')}]:[current]
      for(const skill of variants)for(const fixed of purpose==='oracle-interpret'||purpose==='fact-normalize'?[false,true]:[false]){
        const oracleRuntimeReferences=fixed&&purpose==='oracle-interpret',normalizationRuntimeReferences=fixed&&purpose==='fact-normalize'
        const messages=buildTtrpgOpenRuntimeMessagesV1({purpose:purpose,skill,sourceKeys:skill.contextSourceKeys,rawInput:author,packet,
          oracleRuntimeReferences,normalizationRuntimeReferences,briefSources:[]},locale)
        const protocol = purpose === 'entity-proposal' ? 'proposals' : purpose === 'intent' || purpose === 'companion' ? 'declaredAssumptions' : purpose === 'kp-narration' || purpose === 'stage-brief' ? 'paragraphs' : purpose === 'situation-proposal' || purpose === 'public-situation-proposal' ? 'personalizationSourceKeys' : purpose === 'fact-normalize' ? 'facts' : 'interpretation'
        expect(messages[0].content).toContain(protocol)
        if(locale!=='zh-CN')expect(messages[0].content).not.toMatch(/\p{Script=Han}/u)
        expect(messages[1].content).toContain(packet)
        if(!['common-oracle-interpret','public-situation-proposal','entity-proposal'].includes(purpose)){
          const expected=oracleRuntimeReferences?ttrpgOpenRuntimeFixedInstructionV1('oracle-instance',locale):normalizationRuntimeReferences?ttrpgOpenRuntimeFixedInstructionV1('normalization-instance',locale):author
          expect(readTtrpgOpenRuntimeUserInputV1(messages[1].content,packet,locale)).toBe(expected)
          expect(readTtrpgOpenRuntimeUserInputV1(messages[1].content,packet+'changed',locale)).toBeUndefined()
        }
      }
    }
  }
},20000)

it('localizes only software headings across the five foreign catalogs, including parameterized resource captions',async()=>{
  await Promise.all(locales.map(locale => prepareProjectCopyLocale(locale)))
  const name = 'Draft · 作者 {p1} $&'
  const headings = [
    ['ttrpgOpenAuthority','authority.v3'], ['ttrpgOpenAuthority','rules-core'],
    ['ttrpgOpenAuthority','pressure.3'], ['ttrpgOpenKnowledge','knowledge-contract'],
    ['ttrpgOpenOracleHistory','oracle-contract'], ['ttrpgOpenFacts','session-fact-contract'],
    ['ttrpgOpenActorContext','context-contract.actor'], ['ttrpgOpenGmContext','trigger.abcdef1234567890'],
    ['ttrpgOpenPartyContext','recent.abcdef1234567890'], ['ttrpgOpenMemory','memory-contract.actor'],
    ['ttrpgOpenLearnedIdentities','learned-identity-contract'], ['ttrpgOpenCommonIdentities','common-identity-contract'],
    ['ttrpgOpenGmOracleInput','gm-oracle-contract'], ['ttrpgOpenCommonOracleInput','common-oracle-contract'],
    ['ttrpgOpenKpInput','kp-contract.v3'], ['ttrpgOpenKpInput','kp-input.v3'], ['ttrpgOpenKpInput','kp-entry.actor.2'],
    ['ttrpgOpenEntityInput','entity-template.item.2'], ['ttrpgOpenBriefInput','brief-contract'],
    ['ttrpgOpenSituationInput','campaign-premise'], ['ttrpgOpenSituationInput','rules-core'],
    ['ttrpgOpenSituationInput','effect.test.effect.2'], ['ttrpgOpenPublicSituationInput','public-situation-contract'],
  ]
  const samples = new Set<string>()
  for (const locale of locales) {
    const captions = headings.map(([source, slot]) => openContextCaptionV1(source, slot, '', locale))
    expect(captions.every(text => !!text?.trim())).toBe(true)
    expect(captions[1]).not.toBe(captions[20])
    expect(captions.join(' ')).toContain('test.effect.2')
    if (locale !== 'zh-CN') expect(captions.join(' ')).not.toMatch(/\p{Script=Han}|\/source_|\{p\d+\}/u)
    samples.add(captions[0]!)
    expect(openContextCaptionV1('ttrpgOpenAuthority','action.x','当前角色与权限',locale)).toBeUndefined()
    expect(openContextCaptionV1('ttrpgOpenKnowledge','knowledge.v2.3',name,locale)).toBeUndefined()
    expect(openContextCaptionV1('ttrpgOpenSituationInput','instance.x',`prefix · ${name}`,locale)).toContain(name)
    expect(openContextCaptionV1('ttrpgOpenMemory','memory.id',`prefix · observed · 5 · ${name}`,locale)).toContain(name)
    expect(openContextSummaryV1('ttrpgOpenMemory','memory.id','caption',name,locale)).toBe(name)
    expect(openContextSummaryV1('ttrpgOpenPublicSituationInput','public-situation-entry.x','caption',name,locale)).toBe(name)
  }
  expect(samples.size).toBe(locales.length)
},20000)

it('renders only the registered JSON instructions and keeps literal user text and protocol tokens intact', async () => {
  await Promise.all(locales.map(locale => prepareProjectCopyLocale(locale)))
  const variants = new Set<string>()
  for (const locale of locales) {
    const source = 'ttrpgOpenSituationInput'
    const canonical = JSON.stringify({ version: 2, author, output: { template: '原值', personalizationSourceKeys: '原值' },
      invariants: ['S1-S10', 'A1', 'A2', 'A3', 'cooldown'], semanticRequirements: [] })
    expect(openInstructionBodyV1(source, 'campaign-premise', canonical, locale)).toBe(canonical)
    expect(openInstructionBodyV1('ttrpgOpenAuthority', 'situation-contract', canonical, locale)).toBe(canonical)
    const rendered = JSON.parse(openInstructionBodyV1(source, 'situation-contract', canonical, locale))
    expect(rendered.author).toBe(author)
    expect(rendered.output.template).toMatch(/outputJsonSchema.*templateKey/)
    expect(rendered.invariants[0]).toBe('S1-S10')
    expect(rendered.invariants[4]).toBe('cooldown')
    expect(rendered.semanticRequirements).toHaveLength(11)
    expect(rendered.semanticRequirements[1]).toContain('factRef')
    variants.add(rendered.semanticRequirements[0])
    const example = JSON.stringify({ author, output: { paragraphs: [{ text: '叙述', sourceKeys: ['action.receipt'] }] } })
    const controls = [rendered.output.template, ...rendered.invariants, ...rendered.semanticRequirements]
    for (const [provider, slot] of [['ttrpgOpenKpInput','kp-contract.v3'], ['ttrpgOpenBriefInput','brief-contract']]) {
      const original = slot === 'brief-contract' ? example.replace('叙述','复盘文字') : example
      const body = JSON.parse(openInstructionBodyV1(provider, slot, original, locale))
      expect(body.author).toBe(author)
      expect(body.output.paragraphs[0].sourceKeys).toEqual(['action.receipt'])
      controls.push(body.output.paragraphs[0].text)
    }
    if (locale === 'zh-CN') continue
    const shared = JSON.parse(openInstructionBodyV1('ttrpgOpenPublicSituationInput', 'public-situation-contract',
      JSON.stringify({ author, semanticRequirements: [] }), locale))
    expect(shared.author).toBe(author)
    expect(shared.semanticRequirements).toHaveLength(11)
    expect(shared.semanticRequirements[8]).toMatch(/whyNowRefs.*world:.*session:.*clock:/)
    controls.push(...shared.semanticRequirements)
    expect(controls.every(t => !!t.trim())).toBe(true)
    expect(controls.join(' ')).not.toMatch(/\p{Script=Han}|\/source_|\{p\d+\}/u)
  }
  expect(variants.size).toBe(locales.length)
}, 20000)

it('retains every schema token and quoted protocol value when compacting the real output type documentation',()=>{
  function schema(text: string) {
    return ts.createPrinter({removeComments:true}).printFile(ts.createSourceFile('wire.ts',text,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS))
  }
  for(const file of ['src/lib/ttrpg/open-contract.ts','src/lib/types/ttrpg-product.ts']){
    const original=fs.readFileSync(file,'utf8')
    expect(schema(compactOutputTypeDocumentation(original))).toBe(schema(original))
  }
})

it('captures English for one actual design request and recovers the original candidate after switching German without changing source records',async()=>{
  await changeLanguage('en');const f=await createSavedOpenDesignFixtureV1(),before=await authorRows()
  const runAI=vi.fn(async(messages:Parameters<typeof openDesignResponseFixtureV1>[0])=>{
    expect(messages[0].content).not.toMatch(/\p{Script=Han}/u)
    expect(messages[1].content).toContain(JSON.stringify(author))
    const prefix=projectCopyTranslator('en').text('/source_5791e2b23f1269f2ffb5d0a6',{p0:''})
    const response=openDesignResponseFixtureV1(messages.map(message=>({...message,content:message.content.replace(prefix,'【实际读取资源闭集】')})))
    await changeLanguage('de')
    return response
  })
  const candidate=await generateTtrpgOpenAuthoringDesignCandidateV1({...f,request:{...f.request,instruction:author},runAI})
  expect(candidate.artifact.status).toBe('ready');expect(runAI).toHaveBeenCalledTimes(1)
  const snapshot=await readAgentRunV1(f.scope,candidate.runId)
  expect(snapshot.contract.executionBindings?.[0].instructionLocale).toBe('en')
  expect((await readTtrpgOpenAuthoringDesignReviewV1({scope:f.scope,runId:candidate.runId})).current).toBe(true)
  expect(await recoverTtrpgOpenAuthoringDesignCandidateV1({scope:f.scope,runId:candidate.runId})).toEqual(candidate)
  expect(runAI).toHaveBeenCalledTimes(1);expect(await authorRows()).toBe(before)
},20000)

it('repairs the English original common request after a lost reservation return in German without creating another Run or binding',async()=>{
  await changeLanguage('en');const s=await setupCommonOracleModelV1(),before=await authorRows(),reserve=commands.reserveTtrpgOpenModelCallV1
  const cut=vi.spyOn(commands,'reserveTtrpgOpenModelCallV1').mockImplementationOnce(async input=>{await reserve(input);throw Error('RETURN_LOST')})
  await expect(prepareTtrpgOpenCommonOracleInputForKernelV1(s.read)).rejects.toThrow('RETURN_LOST');cut.mockRestore()
  const retained=await readProductRuntimeState(s.f.sessionId)
  await changeLanguage('de');const result=await prepareTtrpgOpenCommonOracleInputForKernelV1(s.read)
  expect(result.messages).toEqual(ttrpgOpenCommonOracleMessagesV1(result.evidence.preflight.contextPacket.content,'en'))
  expect(result.messages[0].content).not.toMatch(/\p{Script=Han}/u)
  expect(result.evidence.preflight.contextPacket.content).not.toContain('共同 Oracle 解释与事实的来源边界')
  expect(result.evidence.preflight.contextPacket.content).toContain(projectCopyTranslator('en').text('/source_ead35117ab03ca3bdd74b347'))
  expect(await readProductRuntimeState(s.f.sessionId)).toEqual(retained)
  const snapshot=await readInstanceAgentRunV1(s.f.scope,s.read.runId)
  expect(snapshot.events.filter(event=>event.type==='model.requested')).toHaveLength(1);expect(await db.agentRuns.count()).toBe(1)
  expect(await authorRows()).toBe(before)
},20000)

it('preserves arbitrary English and foreign author input through the actual runtime context and dispatch verification',async()=>{
  await changeLanguage('en');const f=await readyOpenTtrpgSessionV1('i18n runtime request', pkg => { const campaign = pkg.ttrpg?.campaign; if (!campaign || campaign.version !== 2) throw Error('V2_FIXTURE_REQUIRED'); campaign.runtimePolicy.enabled = true; campaign.runtimePolicy.maximumEpochTokens = 50000 }),before=await authorRows()
  await commands.startTtrpgOpenEpochV1({...await openEnvelopeV1(f.sessionId,'i18n.runtime.epoch'),viewerKey:OPEN_HUMAN_VIEWER,triggerKind:'submit-action',rawInput:author})
  const input={...await openEnvelopeV1(f.sessionId,'i18n.runtime.prepare'),scope:f.scope,actorKey:'hero',viewerKey:OPEN_HUMAN_VIEWER,
    rawInput:author,modelIdentity:{provider:'test-adapter',model:'injected'},maximumOutputTokens:800,maximumCostUsd:0.1}
  const prepared=await prepareTtrpgOpenIntentInputV1(input)
  expect(prepared.messages[0].content).not.toMatch(/\p{Script=Han}/u)
  const packetText = prepared.evidence.preflight.contextPacket.content
  expect(packetText).not.toContain('当前角色与权限')
  expect(packetText).toContain('Current role and permissions')
  expect(packetText).toContain('Character rule catalog and resource definitions')
  expect(packetText).toContain('Limits of character knowledge')
  expect(prepared.messages[1].content).toContain(packetText)
  expect(readTtrpgOpenRuntimeUserInputV1(prepared.messages[1].content,prepared.evidence.preflight.contextPacket.content,'en')).toBe(author)
  const state=await readProductRuntimeState(f.sessionId),calls=parseTtrpgRuntimeStateV2(state.ttrpg)!.openRun!.coordination.calls
  const call=calls[calls.length-1]
  await changeLanguage('de');await expect(verifyTtrpgOpenModelCallEvidenceV1({...input,runId:prepared.runId,call,mode:'dispatch'})).resolves.toBeDefined()
  expect(await readProductRuntimeState(f.sessionId)).toEqual(state);expect(await authorRows()).toBe(before)
},20000)
