import * as creativeArtifacts from '../../src/lib/agent/creative-reliability'
import {sha256Text} from '../../src/lib/ai/chapter-memory/text-normalization'
import {hashCanonicalValue} from '../../src/lib/agent/run/hash'
import {exportProjectJSON,importProjectJSON} from '../../src/lib/export/json-export'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { readyOpenTtrpgSessionV1, openEnvelopeV1, OPEN_HUMAN_VIEWER } from '../helpers/open-ttrpg-session'
import { generateTtrpgOpenIntentCandidateV1, executeTtrpgOpenIntentRequestV1,
  readTtrpgOpenIntentCandidateV1, recoverTtrpgOpenRuntimeCandidateV1 } from '../../src/lib/ttrpg/open-intent-harness'
import { prepareTtrpgOpenIntentInputV1 } from '../../src/lib/ttrpg/open-intent-input'
import { startTtrpgOpenEpochV1, startTtrpgOpenIntentCandidateOperationV1, changeTtrpgSafetyStatus } from '../../src/lib/ttrpg/runtime-commands'
import { parseTtrpgRuntimeStateV2 } from '../../src/lib/ttrpg/open-runtime-contract'
import { readProductRuntimeState } from '../../src/lib/product/runtime-core'
import { readInstanceAgentRunV1 } from '../../src/lib/agent/run/event-store'
import { readAgentRunArtifactExactV1 } from '../../src/lib/memory/artifact-store'
import type { ChatResult } from '../../src/lib/ai/client'
import type { ChatMessage } from '../../src/lib/types'

const output = JSON.stringify({ goal: '调查河港', method: '观察岸边', targetRefs: [], declaredResources: [], declaredAssumptions: [], requestedOutcome: null })

const completeLargeRaw = (kind:'invalid-text'|'valid-json') => kind==='invalid-text'
  ? '【原答首😀】'+('a😀\r\n'.repeat(27000))+'【原答尾🧭】'
  : JSON.stringify({...JSON.parse(output),goal:'【JSON原答首】调查河港',requestedOutcome:'记录结果【JSON原答尾】'})
    .replace(',"method":',',\n'+(' \t\n'.repeat(45000))+'"method":')

describe('R-TTRPGOPEN1 governed one-send intent transport and recoverable candidates', () => {
  beforeEach(async () => { await db.delete(); await db.open() })
  afterEach(() => { vi.restoreAllMocks();vi.unstubAllGlobals();db.close() })
  async function setup() {
    const fixture = await readyOpenTtrpgSessionV1('open semantic candidate', pkg => {
      pkg.ttrpg!.campaign.runtimePolicy.enabled = true
      pkg.ttrpg!.campaign.runtimePolicy.maximumEpochTokens = 50_000
    })
    await startTtrpgOpenEpochV1({ ...await openEnvelopeV1(fixture.sessionId, 'intent.epoch'), viewerKey: OPEN_HUMAN_VIEWER,
      triggerKind: 'submit-action', rawInput: '调查河港' })
    const input = { ...await openEnvelopeV1(fixture.sessionId, 'intent.prepare'), scope: fixture.scope,
      actorKey: 'hero', viewerKey: OPEN_HUMAN_VIEWER, rawInput: '调查河港', maximumOutputTokens: 800, maximumCostUsd: 0.1 }
    const resume = (prepared: { runId: number; requestKey: string }) => ({ scope: fixture.scope,
      sessionId: fixture.sessionId, viewerKey: OPEN_HUMAN_VIEWER, ...prepared })
    return { fixture, input, resume }
  }

  it.each(['invalid-text','valid-json'] as const)('retains >120k %s original/editable/raw bytes and hashes through the real harness, reopen and local recovery without another send',async kind=>{
    const {fixture,input,resume}=await setup(),raw=completeLargeRaw(kind),before=await readProductRuntimeState(fixture.sessionId)
    expect(raw.length).toBeGreaterThan(120000)
    const runAI=vi.fn(async()=>raw),generated=await generateTtrpgOpenIntentCandidateV1({...input,runAI}),read=resume(generated.prepared)
    expect(runAI).toHaveBeenCalledOnce()
    expect(generated.candidate.artifact.originalText).toBe(raw);expect(generated.candidate.artifact.editableText).toBe(raw)
    expect(generated.candidate.rawResponseHash).toBe(await sha256Text(raw))
    expect(generated.candidate.artifact.callEvidence[0].outputHash).toBe(generated.candidate.rawResponseHash)
    const {candidateHash,...body}=generated.candidate
    expect(await hashCanonicalValue(body)).toBe(candidateHash)
    expect(await readAgentRunArtifactExactV1({projectId:fixture.scope.projectId,artifactKind:'raw-response',contentHash:generated.candidate.rawResponseHash})).toBe(raw)
    // B35/B39：完整合法 JSON 不再因固定字符帽被拒；超大响应仍受冻结预算约束，
    // 且不执行任何行动。非法文本仍按协议阻断。
    if (kind === 'invalid-text') {
      expect(generated.candidate.intent).toBeNull();expect(generated.candidate.artifact.status).toBe('manual-repair')
      expect(generated.candidate.artifact.issues.some(i=>i.code==='ttrpg-open-intent-protocol')).toBe(true)
      expect(generated.candidate.artifact.validFragments).toEqual([])
    } else {
      expect(generated.candidate.intent?.goal).toBeTruthy()
      expect(generated.candidate.artifact.issues.some(i=>i.code==='ttrpg-open-intent-protocol')).toBe(false)
      expect(generated.candidate.artifact.issues.some(i=>i.code==='ttrpg-open-intent-budget')).toBe(false)
    }
    expect(generated.candidate.artifact.rejectedFragments).toEqual([])
    await expect(readTtrpgOpenIntentCandidateV1({...read,viewerKey:'viewer.not-the-author'})).rejects.toThrow()
    const after=await readProductRuntimeState(fixture.sessionId)
    expect(after.entities).toEqual(before.entities);expect(after.ttrpg!.checks).toEqual(before.ttrpg!.checks)
    expect(parseTtrpgRuntimeStateV2(after.ttrpg)!.openRun!.worldTime).toEqual(parseTtrpgRuntimeStateV2(before.ttrpg)!.openRun!.worldTime);expect(parseTtrpgRuntimeStateV2(after.ttrpg)!.openRun!.operations).toEqual([])
    if (kind === 'invalid-text') await expect(startTtrpgOpenIntentCandidateOperationV1({...await openEnvelopeV1(fixture.sessionId,'fullraw.invalid-adopt'),...read,candidateHash,decision:'start'})).rejects.toThrow()
    db.close();await db.open()
    expect(await readTtrpgOpenIntentCandidateV1(read)).toEqual(generated.candidate)
    expect(await recoverTtrpgOpenRuntimeCandidateV1(read)).toEqual(generated.candidate)
    expect(await executeTtrpgOpenIntentRequestV1({...read,runAI})).toEqual({status:'not-sent'})
    expect(runAI).toHaveBeenCalledOnce()
    const snapshot=await readInstanceAgentRunV1(fixture.scope,generated.prepared.runId)
    expect(snapshot.events.some(e=>e.type==='confirmation.recorded'||e.type==='runtime.candidate.adopted')).toBe(false)
    expect(parseTtrpgRuntimeStateV2((await readProductRuntimeState(fixture.sessionId)).ttrpg)!.openRun!.operations).toEqual([])
  })

  it('keeps a genuinely retained legacy clipped candidate and its saved hash unchanged instead of regenerating it with the new full-text default',async()=>{
    const {fixture,input,resume}=await setup(),raw=completeLargeRaw('invalid-text'),original=creativeArtifacts.parseCreativeArtifactV1
    // Emulate only the exact historical caller clipping before its real
    // artifact/Manifest/candidate/checkpoint writes; no alternate runner.
    const oldCaller=vi.spyOn(creativeArtifacts,'parseCreativeArtifactV1').mockImplementation(value=>{
      const row=value as Record<string,unknown>
      return original(row?.originalText===raw?{...row,originalText:raw.slice(0,120000),editableText:raw.slice(0,120000)}:value)
    })
    const runAI=vi.fn(async()=>raw),generated=await generateTtrpgOpenIntentCandidateV1({...input,runAI})
    oldCaller.mockRestore()
    expect(generated.candidate.artifact.originalText).toHaveLength(120000)
    const oldHash=generated.candidate.candidateHash,read=resume(generated.prepared)
    db.close();await db.open()
    const recovered=await recoverTtrpgOpenRuntimeCandidateV1(read)
    expect(recovered).toEqual(generated.candidate);expect(recovered!.candidateHash).toBe(oldHash)
    expect(await readAgentRunArtifactExactV1({projectId:fixture.scope.projectId,artifactKind:'raw-response',contentHash:generated.candidate.rawResponseHash})).toBe(raw)
    expect(await executeTtrpgOpenIntentRequestV1({...read,runAI})).toEqual({status:'not-sent'});expect(runAI).toHaveBeenCalledOnce()
  })

  it('exports/imports the full original and editable candidate bytes without granting an imported request paid or adoption authority',async()=>{
    const {fixture,input,resume}=await setup(),raw=completeLargeRaw('invalid-text'),runAI=vi.fn(async()=>raw)
    const generated=await generateTtrpgOpenIntentCandidateV1({...input,runAI}),snapshot=await readInstanceAgentRunV1(fixture.scope,generated.prepared.runId)
    let candidateArtifactHash:string|undefined
    for(const e of snapshot.events)if(e.type==='evidence.artifact.recorded'&&e.payload.artifactKind==='source-snapshot'){
      const body=JSON.parse(await readAgentRunArtifactExactV1({projectId:fixture.scope.projectId,artifactKind:'source-snapshot',contentHash:e.payload.contentHash}))
      if(body.schema==='storyforge.ttrpg-open-intent-candidate'&&body.candidateHash===generated.candidate.candidateHash)candidateArtifactHash=e.payload.contentHash
    }
    expect(candidateArtifactHash).toBeTruthy()
    const projectId=await importProjectJSON(await exportProjectJSON(fixture.scope.projectId)),session=(await db.productRuntimeSessions.where('projectId').equals(projectId).toArray())[0]
    const imported=(await db.agentRuns.where('productRuntimeSessionId').equals(session.id!).toArray())[0]
    expect(imported.portableRuntimeOriginJson).toBeTruthy()
    const saved=JSON.parse(await readAgentRunArtifactExactV1({projectId,artifactKind:'source-snapshot',contentHash:candidateArtifactHash!}))
    expect(saved.candidateHash).toBe(generated.candidate.candidateHash)
    expect(saved.artifact.originalText).toBe(raw);expect(saved.artifact.editableText).toBe(raw)
    expect(saved.artifact.callEvidence).toEqual(generated.candidate.artifact.callEvidence)
    expect(await readAgentRunArtifactExactV1({projectId,artifactKind:'raw-response',contentHash:generated.candidate.rawResponseHash})).toBe(raw)
    const read={...resume(generated.prepared),scope:{projectId,worldId:session.worldId!,workId:session.workId!},sessionId:session.id!,runId:imported.id!}
    const before=await readProductRuntimeState(session.id!)
    await expect(readTtrpgOpenIntentCandidateV1(read)).rejects.toThrow(/导入|历史/)
    await expect(executeTtrpgOpenIntentRequestV1({...read,runAI})).rejects.toThrow()
    expect(await readProductRuntimeState(session.id!)).toEqual(before);expect(runAI).toHaveBeenCalledOnce()
  },30000)

  it('stores raw text and CreativeArtifact before human review, restores the same candidate without another send', async () => {
    const { fixture, input, resume } = await setup()
    const before = await readProductRuntimeState(fixture.sessionId)
    const declared = '这是角色提出的猜测，尚未验证'
    const runAI = vi.fn(async () => `\`\`\`json\n${JSON.stringify({ ...JSON.parse(output), declaredAssumptions: [declared] })}\n\`\`\``)
    const generated = await generateTtrpgOpenIntentCandidateV1({ ...input, runAI })
    expect(runAI).toHaveBeenCalledTimes(1)
    expect(generated.candidate.artifact.status).toBe('usable-with-warnings')
    expect(generated.candidate.intent).toMatchObject({ actorKey: 'hero', goal: '调查河港', source: 'player' })
    expect(generated.candidate.artifact.assumptions).toEqual([{ version: 1, id: 'assumption.0', text: declared,
      derivedFrom: [`raw-response:${generated.candidate.rawResponseHash}:declaredAssumptions[0]`], confidence: 'low', conflictsWith: [], status: 'provisional' }])
    expect(generated.candidate.artifact.originalText).toBe(await readAgentRunArtifactExactV1({ projectId: fixture.scope.projectId,
      artifactKind: 'raw-response', contentHash: generated.candidate.rawResponseHash }))
    const after = await readProductRuntimeState(fixture.sessionId)
    expect(after.entities).toEqual(before.entities)
    expect(parseTtrpgRuntimeStateV2(after.ttrpg)!.openRun!.worldTime).toEqual(parseTtrpgRuntimeStateV2(before.ttrpg)!.openRun!.worldTime)
    expect(parseTtrpgRuntimeStateV2(after.ttrpg)!.openRun!.coordination.calls[0].usage!.actualCostUsd).toBeNull()
    await db.agentRunCheckpoints.where('runId').equals(generated.prepared.runId).delete()
    db.close(); await db.open()
    expect(await readTtrpgOpenIntentCandidateV1(resume(generated.prepared))).toEqual(generated.candidate)
    expect(await executeTtrpgOpenIntentRequestV1({ ...resume(generated.prepared), runAI })).toEqual({ status: 'not-sent' })
    expect(runAI).toHaveBeenCalledTimes(1)
    const snapshot = await readInstanceAgentRunV1(fixture.scope, generated.prepared.runId)
    expect(snapshot.events.some(event => event.type === 'confirmation.recorded' || event.type === 'runtime.candidate.adopted')).toBe(false)
  })
  it('retains long declared assumptions as complete content without throwing or sending again (B35/B39)', async () => {
    const { fixture, input, resume } = await setup(), raw = JSON.stringify({ ...JSON.parse(output), declaredAssumptions: ['a'.repeat(2001)] })
    const runAI = vi.fn(async () => raw), before = await readProductRuntimeState(fixture.sessionId)
    const generated = await generateTtrpgOpenIntentCandidateV1({ ...input, runAI })
    // B35：语义内容不再设固定文字帽；长声明完整进入候选与假设证据。
    expect(generated.candidate.intent?.declaredAssumptions).toEqual(['a'.repeat(2001)])
    expect(generated.candidate.artifact.assumptions.map(row => row.text)).toEqual(['a'.repeat(2001)])
    expect(generated.candidate.artifact.originalText).toBe(raw)
    expect(generated.candidate.artifact.issues.some(row => row.code === 'ttrpg-open-intent-protocol')).toBe(false)
    expect(await readTtrpgOpenIntentCandidateV1(resume(generated.prepared))).toEqual(generated.candidate)
    expect(await executeTtrpgOpenIntentRequestV1({ ...resume(generated.prepared), runAI })).toEqual({ status: 'not-sent' })
    expect(runAI).toHaveBeenCalledTimes(1)
    const after = await readProductRuntimeState(fixture.sessionId)
    expect(after.entities).toEqual(before.entities); expect(parseTtrpgRuntimeStateV2(after.ttrpg)!.openRun!.worldTime).toEqual(parseTtrpgRuntimeStateV2(before.ttrpg)!.openRun!.worldTime)
  })
  it.each(['not-json', JSON.stringify({ ...JSON.parse(output), actorKey: 'other-human' }),
    JSON.stringify({ ...JSON.parse(output), targetRefs: ['secret.hidden-owner'] })])('retains invalid raw output with no automatic repair (%s)', async raw => {
    const { fixture, input } = await setup()
    const runAI = vi.fn(async () => raw)
    const generated = await generateTtrpgOpenIntentCandidateV1({ ...input, runAI })
    expect(runAI).toHaveBeenCalledTimes(1)
    expect(generated.candidate.artifact.status).toBe('manual-repair')
    expect(generated.candidate.intent).toBeNull()
    expect(generated.candidate.artifact.originalText).toBe(raw)
    expect((await readProductRuntimeState(fixture.sessionId)).ttrpg!.openRun!.coordination.calls[0].status).toBe('succeeded')
  })
  it('records a charged response but blocks its candidate after a safety pause during generation', async () => {
    const { fixture, input } = await setup()
    const generated = await generateTtrpgOpenIntentCandidateV1({ ...input, runAI: async (_messages, _signal, result) => {
      await changeTtrpgSafetyStatus({ ...await openEnvelopeV1(fixture.sessionId, 'intent.pause'), status: 'paused',
        reason: '暂停', changedBy: 'hero', viewerKey: OPEN_HUMAN_VIEWER })
      result.usage = { inputTokens: 2200, outputTokens: 40, totalTokens: 2240 }
      return output
    } })
    expect(generated.candidate.artifact.status).toBe('blocked')
    expect(generated.candidate.artifact.issues.some(issue => issue.code === 'ttrpg-open-intent-stale')).toBe(true)
    expect((await readProductRuntimeState(fixture.sessionId)).ttrpg!.openRun!.coordination.calls[0]).toMatchObject({ status: 'succeeded',
      usage: { source: 'provider', inputTokens: 2200, outputTokens: 40, actualCostUsd: null } })
  })
  it('holds an uncertain external result, terminates the Run and never silently resends', async () => {
    const { fixture, input, resume } = await setup()
    const runAI = vi.fn(async () => { throw new Error('simulated transport interruption') })
    await expect(generateTtrpgOpenIntentCandidateV1({ ...input, runAI })).rejects.toThrow(/interruption/)
    const state = await readProductRuntimeState(fixture.sessionId), call = state.ttrpg!.openRun!.coordination.calls[0]
    expect(call.status).toBe('unknown')
    const run = await db.agentRuns.toCollection().first()
    expect((await readInstanceAgentRunV1(fixture.scope, run!.id!)).projection.state).toBe('failed')
    expect(await executeTtrpgOpenIntentRequestV1({ ...resume({ runId: run!.id!, requestKey: call.requestKey }), runAI })).toEqual({ status: 'not-sent' })
    expect(runAI).toHaveBeenCalledTimes(1)
  })
  it('gives concurrent executors only one actual transport call', async () => {
    const { input, resume } = await setup()
    const prepared = await prepareTtrpgOpenIntentInputV1({ ...input, modelIdentity: { provider: 'test-adapter', model: 'injected' } })
    const runAI = vi.fn(async () => output)
    const results = await Promise.all([executeTtrpgOpenIntentRequestV1({ ...resume(prepared), runAI }),
      executeTtrpgOpenIntentRequestV1({ ...resume(prepared), runAI })])
    expect(results.map(result => result.status).sort()).toEqual(['candidate', 'not-sent'])
    expect(runAI).toHaveBeenCalledTimes(1)
  })
  it('returns on human cancellation even when the transport ignores AbortSignal, preserving unknown usage', async () => {
    const { fixture, input } = await setup()
    const controller = new AbortController()
    let entered!: () => void
    const started = new Promise<void>(resolve => { entered = resolve })
    const generation = generateTtrpgOpenIntentCandidateV1({ ...input, signal: controller.signal, runAI: async () => {
      entered(); return new Promise<string>(() => {})
    } })
    const rejection = expect(generation).rejects.toThrow()
    await started; controller.abort()
    await rejection
    expect((await readProductRuntimeState(fixture.sessionId)).ttrpg!.openRun!.coordination.calls[0]).toMatchObject({ status: 'unknown',
      usage: { source: 'unknown', inputTokens: null, outputTokens: null, actualCostUsd: null } })
  })
  it('blocks another request in the same epoch after a non-retryable provider denial', async () => {
    const { fixture, input } = await setup()
    const runAI = vi.fn(async (_messages: ChatMessage[], _signal: AbortSignal, result: ChatResult) => {
      result.requestLifecycle = { phase: 'response-observed', responseStatus: 403 }
      throw new Error('simulated denied request')
    })
    await expect(generateTtrpgOpenIntentCandidateV1({ ...input, runAI })).rejects.toThrow(/denied/)
    expect((await readProductRuntimeState(fixture.sessionId)).ttrpg!.openRun!.coordination.calls[0]).toMatchObject({ status: 'failed',
      terminalReason: 'provider-denied-no-retry' })
    await expect(generateTtrpgOpenIntentCandidateV1({ ...input, ...await openEnvelopeV1(fixture.sessionId, 'intent.no-retry'), runAI })).rejects.toThrow(/回执/)
    expect(runAI).toHaveBeenCalledTimes(1)
    expect(await db.agentRuns.count()).toBe(1)
  })
  it('rejects a different transport identity before the send permit', async () => {
    const { fixture, input, resume } = await setup()
    const prepared = await prepareTtrpgOpenIntentInputV1({ ...input, modelIdentity: { provider: 'ollama', model: 'author-chosen' } })
    const runAI = vi.fn(async () => output)
    await expect(executeTtrpgOpenIntentRequestV1({ ...resume(prepared), runAI })).rejects.toThrow(/冻结请求/)
    expect(runAI).not.toHaveBeenCalled()
    expect((await readProductRuntimeState(fixture.sessionId)).ttrpg!.openRun!.coordination.calls[0].status).toBe('prepared')
  })
})
