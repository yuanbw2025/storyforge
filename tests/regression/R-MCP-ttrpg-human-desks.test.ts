import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { parseMcpTool, type McpToolArguments } from '../../scripts/storyforge-mcp/catalog.mjs'
import { db } from '../../src/lib/db/schema'
import { prepareMcpGrant } from '../../src/lib/storyforge-mcp/authorization'
import { resolveWorkspaceOwnership } from '../../src/lib/workspace/ownership'
import { saveTtrpgOpenPreviewEnabledV1 } from '../../src/lib/ttrpg/open-preview-preferences'
import { applyMcpDesk, prepareMcpDesk, recoverMcpDesk, type DeskProof } from '../../src/lib/storyforge-mcp/ttrpg-desks'
import { listMcpTtrpgOpenSeats } from '../../src/lib/storyforge-mcp/ttrpg-open'
import { readTtrpgOpenEntityDeskV1 } from '../../src/lib/ttrpg/open-entity-desk'
import { readTtrpgOpenFactDeskV1 } from '../../src/lib/ttrpg/open-fact-desk'
import { readTtrpgOpenIdentityKnowledgeDeskV1 } from '../../src/lib/ttrpg/open-identity-knowledge-service'
import { applyMcpModelDesk, prepareMcpModelDesk } from '../../src/lib/storyforge-mcp/ttrpg-model-desks'
import { seedTtrpgOpenBriefDeskV1 } from '../helpers/open-ttrpg-brief-desk'
import { readTtrpgOpenBriefDeskV1, requestTtrpgOpenBriefDeskV1 } from '../../src/lib/ttrpg/open-brief-service'
import { readTtrpgOpenEntityModelDeskV1, requestTtrpgOpenEntityModelDeskV1 } from '../../src/lib/ttrpg/open-entity-model-desk'
import { setupOpenEntityModelV1 } from '../helpers/open-entity-model'
import profile from '../../scripts/ttrpg-local-tts/reading-profile.json'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import { sha256Text } from '../../src/lib/ai/chapter-memory/text-normalization'
import { setupAudioRuntimeV1, audioWavFixtureV1 } from '../helpers/open-audio-runtime'
import { applyMcpAudio, prepareMcpAudio, type AudioConsent } from '../../src/lib/storyforge-mcp/ttrpg-audio'
import { readTtrpgOpenAudioDeskV1 } from '../../src/lib/ttrpg/open-audio-service'
import { setupOpenEntityPlanningV1 } from '../helpers/open-entity-runtime'
import { setupIdentityKnowledgeRuntimeV1 } from '../helpers/open-identity-knowledge-runtime'

type Change = McpToolArguments['storyforge_ttrpg_open_desk_change']['change']
async function connect(projectId: number, sessionId: number, viewerKey: string) {
  const owner = await resolveWorkspaceOwnership(projectId)
  const auth = { ...await prepareMcpGrant('workspace-author', projectId), signal: new AbortController().signal, expiresAt: Date.now() + 60_000 }
  return async (change: Change, expectRefusal = false) => {
    const { baseSequence, baseStateHash } = await listMcpTtrpgOpenSeats(owner, sessionId)
    const args = { sessionId, viewerKey, role: 'host' as const, baseSequence, baseStateHash, requestKey: crypto.randomUUID(), change }
    const name = 'storyforge_ttrpg_open_desk_change'
    expect(parseMcpTool('workspace-read', name, args, 'upper.ttrpg').ok).toBe(false)
    const parsed = parseMcpTool('workspace-author', name, args, 'upper.ttrpg')
    if (!parsed.ok || parsed.name !== name) throw new Error('Expected a native desktop review')
    if (expectRefusal) {
      await expect(prepareMcpDesk(owner, parsed.args)).rejects.toThrow()
      return
    }
    const { review } = await prepareMcpDesk(owner, parsed.args)
    expect(review.text).not.toContain('reviewKey')
    expect(review.text).not.toContain('frozenContentJson')
    await expect(applyMcpDesk(owner, auth, parsed.args, { ...review, text: '' }, async () => {})).rejects.toThrow()
    let proof: DeskProof | undefined
    const out = await applyMcpDesk(owner, auth, parsed.args, review, async p => { proof = p })
    expect(out.result).toMatchObject({ sequence: baseSequence + 1, action: change.kind })
    expect(await recoverMcpDesk(owner, proof!)).toEqual(out.result)
  }
}

async function modelAction(address: { scope: { projectId: number }; sessionId: number; viewerKey: string },
  action: McpToolArguments['storyforge_ttrpg_open_model_desk']['action']) {
  const { scope: { projectId }, sessionId, viewerKey } = address
  const owner = await resolveWorkspaceOwnership(projectId)
  const auth = { ...await prepareMcpGrant('workspace-author', projectId), signal: new AbortController().signal, expiresAt: Date.now() + 60_000 }
  const { seats, baseSequence, baseStateHash } = await listMcpTtrpgOpenSeats(owner, sessionId)
  const role = seats.find(row => row.viewerKey === viewerKey)!.role
  const head = { sessionId, viewerKey, role, baseSequence, baseStateHash, requestKey: crypto.randomUUID() }
  const nativeRequestKey = 'nativeRequestKey' in action ? action.nativeRequestKey : undefined
  const { review: read } = await prepareMcpDesk(owner, { ...head, panel: action.panel, nativeRequestKey })
  const name = 'storyforge_ttrpg_open_model_desk'
  const parsed = parseMcpTool('workspace-author', name, { ...head, action, reviewHash: read.deskHash }, 'upper.ttrpg')
  if (!parsed.ok || parsed.name !== name) throw new Error('Missing model panel authority')
  const { review } = await prepareMcpModelDesk(owner, parsed.args)
  await expect(prepareMcpModelDesk(owner, { ...parsed.args, reviewHash: '0'.repeat(64) })).rejects.toThrow()
  await expect(applyMcpModelDesk(owner, auth, parsed.args, { ...review, text: 'changed' })).rejects.toThrow()
  return applyMcpModelDesk(owner, auth, parsed.args, review)
}

describe('MCP human campaign panels', { timeout: 60000 }, () => {
  beforeEach(async () => { await db.delete(); await db.open(); saveTtrpgOpenPreviewEnabledV1(true) })
  afterEach(() => { vi.unstubAllGlobals(); saveTtrpgOpenPreviewEnabledV1(false); db.close() })

  it('uses the original oracle to assert and retire a fact, then approves an exact entity plan before creating it', async () => {
    const { f, input, proposals } = await setupOpenEntityPlanningV1(pkg => { pkg.ttrpg!.campaign.gmMode = 'human' }, 'viewer.gm')
    const address = { scope: f.scope, sessionId: f.sessionId, viewerKey: 'viewer.gm' }
    const change = await connect(f.scope.projectId, f.sessionId, address.viewerKey)
    await change({ kind: 'assert-fact', oracleSourceRef: input.oracleSourceRef, includeRuntimeEntities: false,
      proposal: { kind: 'relation', subjectRef: 'keeper', predicateKey: 'knows', objectRef: 'harbor', canonicalValue: true,
        detail: '守灯人了解港口。', sourceFactRefs: ['fact.harbor'], audience: 'party', knownByActorKeys: ['hero', 'companion.1', 'companion.2'],
        supersedes: null, supersedeReason: null } })
    const fact = (await readTtrpgOpenFactDeskV1(address))!.facts[0].fact
    expect(fact.detail).toBe('守灯人了解港口。')
    await change({ kind: 'retire-fact', factKey: fact.factKey, reason: '撤销先前的推断' })
    expect((await readTtrpgOpenFactDeskV1(address))!.facts[0].fact.retired).toBe(true)
    await change({ kind: 'propose-entities', oracleSourceRef: input.oracleSourceRef, proposals: proposals.slice(0, 2) })
    const { operationKey, planHash, approvals } = (await readTtrpgOpenEntityDeskV1(address))!.pending!
    await change({ kind: 'create-entities', operationKey, planHash: '0'.repeat(64) }, true)
    for (const { actorKey } of approvals) await change({ kind: 'review-entities', operationKey, planHash, actorKey, decision: 'approve' })
    await change({ kind: 'create-entities', operationKey, planHash })
    expect((await readTtrpgOpenEntityDeskV1(address))!.entities).toEqual(expect.arrayContaining([expect.objectContaining({ name: proposals[0].name })]))
  })

  it('reads an original recap response, recovers and adopts the same candidate without another call', async () => {
    const { host } = await seedTtrpgOpenBriefDeskV1(true)
    let calls = 0
    await requestTtrpgOpenBriefDeskV1({ ...host, rawInput: '回顾旧港。', submissionKey: 'recap.first', maximumCostUsd: 0.1, runAI: async () => {
      calls++
      return JSON.stringify({ paragraphs: [{ text: '英雄仍在怀疑旧港船只的问题。', sourceKeys: ['memory.brief-desk.shared'] }] })
    } })
    const original = (await readTtrpgOpenBriefDeskV1(host))!
    const candidateHash = original.candidate!.candidateHash
    const recovered = await modelAction(host, { kind: 'recover', panel: 'brief' })
    expect(JSON.parse(recovered.content).candidate.candidateHash).toBe(candidateHash)
    expect(recovered.content).not.toContain('GM-PRIVATE-BRIEF-DESK-EXCLUDED')
    const saved = await modelAction(host, { kind: 'adopt', panel: 'brief', candidateHash })
    expect(JSON.parse(saved.content).saved).toBe(true)
    const closed = await modelAction(host, { kind: 'finish', panel: 'brief', epochKey: original.epochKey! })
    expect(JSON.parse(closed.content).currentWindow).toBe(false)
    expect(calls).toBe(1)
  })

  it('pins one model draft by native request key and leaves the entity plan for its human approvals', async () => {
    const s = await setupOpenEntityModelV1('party')
    const address = { scope: s.f.scope, sessionId: s.f.sessionId, viewerKey: s.viewerKey }
    const original = (await readTtrpgOpenEntityModelDeskV1(address))!
    const { requestKey } = await requestTtrpgOpenEntityModelDeskV1({ ...address, expectedSequence: original.sequence,
      selection: s.selection, maximumCostUsd: 0.1, submissionKey: 'model.desk.request', decision: 'request-this-entity-draft',
      runAI: async () => JSON.stringify({ proposals: [s.proposal] }) })
    const page = (await readTtrpgOpenEntityModelDeskV1({ ...address, requestKey }))!
    await modelAction(address, { kind: 'adopt', panel: 'entity-model', nativeRequestKey: requestKey, candidateHash: page.request!.candidate!.candidateHash })
    const after = (await readTtrpgOpenEntityDeskV1(address))!
    expect(after.pending?.origin).toBe('model')
    expect(after.entities).toHaveLength(0)
  })

  it('previews a pronunciation locally, reserves only that reading and cancels it without generation', async () => {
    const s = await setupAudioRuntimeV1(true, '编号001。')
    const { viewerKey, sessionId, scope: { projectId } } = s.owner
    const owner = await resolveWorkspaceOwnership(projectId)
    const auth = { ...await prepareMcpGrant('workspace-author', projectId), signal: new AbortController().signal, expiresAt: Date.now() + 60_000 }
    const act = async (action: McpToolArguments['storyforge_ttrpg_open_audio']['action']) => {
      const { seats, baseSequence, baseStateHash } = await listMcpTtrpgOpenSeats(owner, sessionId)
      const role = seats.find(row => row.viewerKey === viewerKey)!.role
      const args = { sessionId, viewerKey, role, baseSequence, baseStateHash, requestKey: crypto.randomUUID(), action }
      const { review } = await prepareMcpAudio(owner, auth, args)
      return applyMcpAudio(owner, auth, args, review)
    }
    const overrides = [{ textOffset: 2, textLength: 3, spokenText: '零零一' }]
    const preview = { schema: 'storyforge.ttrpg-local-tts-reading-preview', version: 1, profileHash: await hashCanonicalValue(profile), normalizerSha256: profile.normalizerSha256,
      status: 'ready-for-reading-review', sourceText: s.text, sourceTextSha256: await sha256Text(s.text), overrides, readingText: '编号零零一。', normalizedText: '编号零零一.',
      normalizedTextSha256: await sha256Text('编号零零一.'), issues: [], issueCount: 0, issueOffsetsReferTo: 'readingText-utf16', modelCalled: false, generationAllowed: false, adoptionAllowed: false, network: 'disabled' }
    const mock = vi.fn(async () => new Response(JSON.stringify(preview), { headers: { 'Content-Type': 'application/json' } }))
    vi.stubGlobal('fetch', mock)
    const { ticket } = await act({ kind: 'preview-reading', narrationSourceRef: s.narrationSourceRef, audience: 'party', privateActorKey: null,
      part: { textOffset: 0, textLength: s.text.length }, overrides })
    expect(ticket).toBeTruthy()
    const reserved = await act({ kind: 'reserve-voice', ticket: ticket! })
    const result = JSON.parse(reserved.content)
    expect(result.generationAllowed).toBe(false)
    const cancelled = await act({ kind: 'cancel-unsent', nativeRequestKey: result.requestKey })
    expect(cancelled.baseSequence).toBe(reserved.baseSequence + 1)
    expect(mock).toHaveBeenCalledTimes(1)
  })

  it('binds the supplied track to one connection, rechecks the audience and stops the original clip', async () => {
    const { owner: address, narrationSourceRef } = await setupAudioRuntimeV1()
    const { scope: { projectId }, viewerKey, sessionId } = address
    const owner = await resolveWorkspaceOwnership(projectId)
    const auth = { ...await prepareMcpGrant('workspace-author', projectId), signal: new AbortController().signal, expiresAt: Date.now() + 60_000 }
    const act = async (action: McpToolArguments['storyforge_ttrpg_open_audio']['action'], consent?: AudioConsent) => {
      const { seats, baseSequence, baseStateHash } = await listMcpTtrpgOpenSeats(owner, sessionId)
      const role = seats.find(row => row.viewerKey === viewerKey)!.role
      const name = 'storyforge_ttrpg_open_audio'
      const command = parseMcpTool('workspace-author', name, {
        sessionId, viewerKey, role, baseSequence, baseStateHash, requestKey: crypto.randomUUID(), action,
      }, 'upper.ttrpg')
      if (!command.ok || command.name !== name) throw new Error('Invalid audio request')
      if (action.kind === 'confirm-audio') {
        await expect(prepareMcpAudio(owner, { ...auth, signal: new AbortController().signal }, command.args)).rejects.toThrow()
      }
      const { review } = await prepareMcpAudio(owner, auth, command.args)
      if (action.kind === 'prepare-upload') {
        await expect(applyMcpAudio(owner, auth, command.args, review, { file: consent?.file })).rejects.toThrow()
      }
      return applyMcpAudio(owner, auth, command.args, review, consent)
    }
    const testFile = new File([audioWavFixtureV1()], 'track.wav', { type: 'audio/wav' })
    const prepared = await act({ kind: 'prepare-upload', channel: 'music', audience: 'party', privateActorKey: null, fade: 0,
      narrationSourceRef, durationMs: 250, source: '测试样本', license: '限测试' }, { file: testFile, confirmed: true })
    expect(prepared.ticket).toBeTruthy()
    expect((await readTtrpgOpenAudioDeskV1(address)).tracks).toHaveLength(0)
    await act({ kind: 'confirm-audio', ticket: prepared.ticket! })
    const { tracks } = await readTtrpgOpenAudioDeskV1(address)
    expect(tracks).toHaveLength(1)
    await expect(act({ kind: 'confirm-audio', ticket: prepared.ticket! })).rejects.toThrow()
    await act({ kind: 'stop', sourceRef: tracks[0].sourceRef })
    expect((await readTtrpgOpenAudioDeskV1(address)).tracks).toHaveLength(0)
  })

  it('binds the native identity review to the witnessed observation and exact recipients', async () => {
    const { f, owner, request } = await setupIdentityKnowledgeRuntimeV1()
    const change = await connect(f.scope.projectId, f.sessionId, owner.viewerKey)
    const { mode: _mode, ...fields } = request
    await change({ kind: 'observe-identities', ...fields, entityRefs: ['never-observed'] }, true)
    await change({ kind: 'observe-identities', ...fields })
    expect((await readTtrpgOpenIdentityKnowledgeDeskV1(owner)).learned.length).toBeGreaterThan(0)
  })
})
