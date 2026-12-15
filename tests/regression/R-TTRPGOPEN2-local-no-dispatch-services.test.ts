import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { createAuthoredTabletopBriefFixtureV1 } from '../helpers/open-ttrpg-production'
import { openContentRevisionFixtureV1 } from '../helpers/open-ttrpg-content-revision'
import { inspectTtrpgOpenContentRevisionV1 as inspect, readTtrpgOpenContentRevisionDraftV1 as read,
  prepareTtrpgOpenContentRevisionProposalV1 as prepareContent, prepareTtrpgOpenLocalNoDispatchProposalV1 as prepare,
  submitTtrpgOpenLocalNoDispatchV1 as submit } from '../../src/lib/ttrpg/open-production-content-revision-service'
import * as service from '../../src/lib/product-production/service'
import { prepareMcpGrant } from '../../src/lib/storyforge-mcp/authorization'
import { applyMcpTtrpgRevision, previewMcpTtrpgRevision, readMcpTtrpgRevisionOptions, readMcpTtrpgRevisionSource,
  recoverMcpTtrpgRevision } from '../../src/lib/storyforge-mcp/ttrpg-production-revision'
import { resolveWorkspaceOwnership } from '../../src/lib/workspace/ownership'
beforeEach(async () => { await db.delete(); await db.open(); vi.stubGlobal('fetch', vi.fn(async () => { throw Error('No provider in local bookkeeping facade fixture') })) })
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); db.close() })
const snapshot = async () => JSON.stringify({ builds: await db.productBuilds.toArray(), productions: await db.productProductions.toArray(),
  commands: await db.productProductionCommands.toArray(), runs: await db.agentRuns.toArray(), events: await db.agentRunEvents.toArray(),
  raw: await db.agentRunArtifacts.toArray(), artifacts: await db.productBuildArtifacts.toArray(), worlds: await db.worldReleases.toArray() })
async function fixture(authored?: Awaited<ReturnType<typeof createAuthoredTabletopBriefFixtureV1>>) {
  const f = await openContentRevisionFixtureV1({ legacyNoDispatch: true, authored }), build = (await db.productBuilds.get(f.buildId))!, p = (await db.productProductions.get(f.productionId))!
  const view = { scope: f.scope, productionId: f.productionId, buildId: f.buildId, controlEpoch: build.controlEpoch,
    expectedStateRevision: p.stateRevision, planHash: build.planHash }
  const inspection = await inspect(view), source = await read({ owner: inspection.owner, artifactKey: 'ttrpg.open.situation-layer' })
  return { ...f, build, p, view, inspection, source }
}
it('previews all proven historical records without writes, then books them separately and leaves author repair explicitly pending', async () => {
  const f = await fixture(), before = await snapshot()
  expect(f.inspection.unreportedFailedCount).toBe(2)
  const prepared = await prepare({ source: f.source, commandId: 'facade.local.explicit' })
  expect(prepared.attempts.map(row => row.classification)).toEqual(['preflight-before-dispatch', 'empty-media-kernel'])
  expect(await snapshot()).toBe(before); expect(fetch).not.toHaveBeenCalled()
  await expect(prepareContent({ source: f.source, authorDraftJson: f.source.authorDraftJson, note: '尚未核对', commandId: 'not-yet-repair' })).rejects.toThrow('旧失败')
  const result = await submit(prepared)
  expect(result.receipt.ok).toBe(true); expect(result.details.production.status).toBe('paused'); expect(result.details.build?.status).toBe('paused')
  expect(result.details.production.controlEpoch).toBe(f.p.controlEpoch)
  expect(result.details.production.stateRevision).toBe(f.p.stateRevision + 1)
  await expect(read({ owner: f.source.owner, artifactKey: f.source.artifactKey })).rejects.toThrow('已变化')
  const next = await inspect({ ...f.view, expectedStateRevision: result.details.production.stateRevision })
  expect(next.unreportedFailedCount).toBe(0)
  const source = await read({ owner: next.owner, artifactKey: f.source.artifactKey }), draft = JSON.parse(source.authorDraftJson)
  draft.metadata.visualBible.characters[0].expressionBaselines = [{ expressionKey: 'neutral', prompt: '平静注视前方' }]
  const repair = await prepareContent({ source, authorDraftJson: JSON.stringify(draft), note: '作者单独核对返修', commandId: 'separate.repair' })
  expect(repair.tasks.filter(row => row.execution === 'model')).toHaveLength(0)
  expect((await db.productProductions.get(f.productionId))!.status).toBe('paused'); expect(f.calls).toHaveLength(3)
}, 30000)
it('replays the original bookkeeping receipt after the committed readback return is lost', async () => {
  const f = await fixture(), prepared = await prepare({ source: f.source, commandId: 'facade.local.lost-return' })
  const original = service.readProductProductionDetailsV1; let cut = true
  vi.spyOn(service, 'readProductProductionDetailsV1').mockImplementation(async (...args) => {
    const value = await original(...args)
    if (cut && value.production.stateRevision > f.p.stateRevision) { cut = false; throw Error('local booking committed return lost') }
    return value
  })
  await expect(submit(prepared)).rejects.toThrow('return lost')
  const build = (await db.productBuilds.get(f.buildId))!, replay = await submit(prepared)
  expect(replay.receipt).toMatchObject({ ok: true, replayed: true }); expect(await db.productBuilds.get(f.buildId)).toEqual(build)
  expect(await db.productProductionCommands.where('[productionId+commandId]').equals([f.productionId, prepared.command.commandId]).count()).toBe(1)
  expect(fetch).not.toHaveBeenCalled(); expect(f.calls).toHaveLength(3)
}, 30000)
it('uses MCP to close proven historical local attempts, then explicitly revise the exact adopted draft on the same Build', async () => {
  const f = await fixture(await createAuthoredTabletopBriefFixtureV1()), before = await snapshot()
  const owner = await resolveWorkspaceOwnership(f.scope.projectId)
  const auth = { ...await prepareMcpGrant('workspace-author', f.scope.projectId), expiresAt: Date.now() + 60_000, signal: new AbortController().signal }
  const exact = { productionId: f.productionId, buildId: f.buildId }
  const options = await readMcpTtrpgRevisionOptions(owner, exact)
  expect(options).toMatchObject({ mode: 'paused', unreportedFailedCount: 2, needsAccounting: false })
  const source = { ...exact, stateHash: options.stateHash, artifactKey: f.source.artifactKey, sourceHash: f.source.contentHash }
  const unchanged = await readMcpTtrpgRevisionSource(owner, source)
  expect(unchanged.authorDraftJson).toBe(f.source.authorDraftJson)
  await expect(readMcpTtrpgRevisionSource(owner, { ...source, sourceHash: 'f'.repeat(64) })).rejects.toThrow()
  const draft = JSON.parse(unchanged.authorDraftJson)
  draft.metadata.visualBible.characters[0].expressionBaselines = [{ expressionKey: 'neutral', prompt: '平静注视前方' }]
  const edit = { ...source, change: { kind: 'content' as const, artifactKey: source.artifactKey, sourceHash: source.sourceHash,
    note: '作者核对原稿后明确返修', authorDraftJson: JSON.stringify(draft) } }
  await expect(previewMcpTtrpgRevision(owner, edit)).rejects.toThrow('旧失败')
  const booking = { ...source, change: { kind: 'book-no-dispatch' as const, artifactKey: source.artifactKey, sourceHash: source.sourceHash } }
  const prepared = await previewMcpTtrpgRevision(owner, booking)
  expect(prepared).toMatchObject({ kind: 'book-no-dispatch', attempts: [
    { classification: 'preflight-before-dispatch' }, { classification: 'empty-media-kernel' },
  ] })
  expect(await snapshot()).toBe(before)
  const book = { ...booking, requestKey: 'mcp-verified-no-dispatch', proposalHash: prepared.proposalHash }
  await expect(applyMcpTtrpgRevision(owner, auth, { ...book, proposalHash: 'f'.repeat(64) }, book.requestKey)).rejects.toThrow()
  const booked = await applyMcpTtrpgRevision(owner, auth, book, book.requestKey)
  expect(booked).toMatchObject({ state: 'committed', result: { newModelCalls: 0 } })
  expect(await recoverMcpTtrpgRevision(owner, exact, 'book-no-dispatch', book.requestKey)).toEqual(booked)
  expect((await db.productBuilds.get(f.buildId))!.status).toBe('paused')
  const next = await readMcpTtrpgRevisionOptions(owner, exact)
  expect(next).toMatchObject({ unreportedFailedCount: 0 })
  await expect(previewMcpTtrpgRevision(owner, edit)).rejects.toThrow()
  const current = { ...edit, stateHash: next.stateHash }
  const revision = await previewMcpTtrpgRevision(owner, current)
  expect(revision).toMatchObject({ kind: 'content', blockedReason: null })
  const apply = { ...current, requestKey: 'mcp-explicit-continue', proposalHash: revision.proposalHash }
  const adopted = await applyMcpTtrpgRevision(owner, auth, apply, apply.requestKey)
  expect(adopted).toMatchObject({ state: 'committed', result: { buildId: f.buildId, status: 'building', sourceProofHash: expect.any(String) } })
  expect(await recoverMcpTtrpgRevision(owner, exact, 'content', apply.requestKey)).toEqual(adopted)
  expect(await db.productBuilds.count()).toBe(1)
  expect(fetch).not.toHaveBeenCalled()
  expect(f.calls).toHaveLength(3)
}, 30000)
it('rejects altered proofs, foreign owner and an unknown in-flight provider pause without changing the ledger', async () => {
  const f = await fixture(), prepared = await prepare({ source: f.source, commandId: 'facade.local.bad-proof' }), before = await snapshot()
  await expect(submit({ ...prepared, command: { ...prepared.command, proofs: [] } })).rejects.toThrow()
  await expect(prepare({ source: { ...f.source, owner: { ...f.source.owner, scope: { ...f.scope, workId: f.scope.workId + 1 } } }, commandId: 'foreign.local' })).rejects.toThrow()
  expect(await snapshot()).toBe(before)
  await db.productBuilds.update(f.buildId, { failureJson: JSON.stringify({ code: 'pause-provider-result-unknown', retained: f.build.failureJson }) })
  const inspection = await inspect(f.view), source = await read({ owner: inspection.owner, artifactKey: f.source.artifactKey }), paused = await snapshot()
  await expect(prepare({ source, commandId: 'cannot.replace.provider.billing' })).rejects.toThrow('在途')
  expect(await snapshot()).toBe(paused); expect(fetch).not.toHaveBeenCalled()
}, 30000)
