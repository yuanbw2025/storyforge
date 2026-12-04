import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { installEcho, createEchoBrief, findInstalledEcho, openEchoPlayer } from '../../src/lib/tidemark-echo/production'
import { compileEchoPackage, measureEchoContent } from '../../src/lib/tidemark-echo/compiler'
import { createEchoWorldPreset } from '../../src/lib/world-engine/tidemark-echo-preset'
import { ECHO_ID, PLACES, hasItem } from '../../src/lib/tidemark-echo/definition'
import { echoWalkable, echoWalkingPath } from '../../src/lib/tidemark-echo/navigation'
import { createTextAdventureInstance } from '../../src/lib/product/runtime-instances'
import { commitAdventureAction, commitAdventureNarrativeChoice, readProductRuntimeState, readProductRuntimeStateVersion, createProductRuntimeCheckpoint, branchProductRuntimeSession, verifyProductRuntimeCheckpoint } from '../../src/lib/adventure/runtime-api'
import { assertProductReleaseUnchanged } from '../../src/lib/product/releases'
import { exportProjectJSON, importProjectJSON } from '../../src/lib/export/json-export'
import { cascadeDeleteProject } from '../../src/lib/registry/lifecycle'
import { useAdventureGamePlayerStore } from '../../src/stores/adventure-game-player'
import { prepareMcpGrant } from '../../src/lib/storyforge-mcp/authorization'
import { applyMcpBuiltinExampleAction, changeMcpBuiltinExampleSave, listMcpBuiltinExampleCheckpoints, listMcpBuiltinExamples,
  listMcpBuiltinExampleSaves, previewMcpBuiltinExampleAction, previewMcpBuiltinExampleSave, previewMcpBuiltinExampleStart,
  readMcpBuiltinExampleState, recoverMcpBuiltinExampleAction, recoverMcpBuiltinExampleSave, recoverMcpBuiltinExampleStart,
  startMcpBuiltinExample } from '../../src/lib/storyforge-mcp/builtin-examples'

async function act(sessionId: number, actionKey: string) {
  const base = await readProductRuntimeStateVersion(sessionId)
  return commitAdventureAction({ sessionId, actionKey, commandId: `echo-test.${crypto.randomUUID()}`, baseSequence: base.sequence, baseStateHash: base.stateHash })
}
const choose = async (sessionId: number, choiceKey: string) => {
  try { return await commitAdventureNarrativeChoice({ sessionId, choiceKey }) }
  catch (cause) { throw new Error(`Choice ${choiceKey}: ${String(cause)}`) }
}
async function go(sessionId: number, to: string) {
  const from = (await readProductRuntimeState(sessionId)).adventure!.currentLocationKey
  if (from !== to) await act(sessionId, `move.${from}.${to}`)
}
async function rejectUnchanged(id: number, key: string) {
  const before = await readProductRuntimeStateVersion(id)
  await expect(act(id, key)).rejects.toThrow()
  expect(await readProductRuntimeStateVersion(id)).toEqual(before)
}

describe('E-TEXTADV-TIDEMARK-ECHO · 有操作与后果的短篇', () => {
  beforeEach(async () => { await db.delete(); await db.open() })
  afterEach(() => db.close())

  it('MCP starts, reads and continues the actual built-in Echo edition’s exact native save', async () => {
    const auth = { ...await prepareMcpGrant('device-example-play'), signal: new AbortController().signal, expiresAt: Date.now() + 55_000 }
    const exampleId = 'tidemark-echo' as const
    expect((await listMcpBuiltinExamples(auth)).examples).toEqual(expect.arrayContaining([
      expect.objectContaining({ exampleId: 'mist-harbor-avg', kind: 'avg', installed: false }),
      expect.objectContaining({ exampleId, kind: 'text-adventure', installed: false }),
    ]))
    expect(await db.projects.count()).toBe(0)
    const start = { requestKey: 'fixture-echo-start', exampleId, journey: { kind: 'new' as const } }
    const review = await previewMcpBuiltinExampleStart(auth, start)
    expect(review.review.installationNeeded).toBe(true)
    await expect(startMcpBuiltinExample(auth, start, 'fixture-echo-incorrect', '0'.repeat(64))).rejects.toMatchObject({ state: 'conflict' })
    expect(await db.projects.count()).toBe(0)
    const opened = await startMcpBuiltinExample(auth, start, 'fixture-echo-native', review.approvalHash)
    expect(await recoverMcpBuiltinExampleStart(auth, exampleId, 'fixture-echo-native')).toEqual(opened)
    const { sessionId } = opened.save
    const state = await readMcpBuiltinExampleState(auth, { exampleId, sessionId })
    expect(state).toMatchObject({ example: { title: '潮痕：两声之间' }, state: { sessionId, choices: expect.arrayContaining([expect.objectContaining({ key: 'begin' })]) } })
    expect((await listMcpBuiltinExampleSaves(auth, exampleId)).saves.map(save => save.sessionId)).toEqual([sessionId])
    await expect(readMcpBuiltinExampleState(auth, { exampleId: 'tidemark', sessionId })).rejects.toMatchObject({ state: 'not_available' })
    const initial = await readProductRuntimeStateVersion(sessionId)
    const begin = { requestKey: 'fixture-echo-begin', exampleId, sessionId, baseSequence: initial.sequence, baseStateHash: initial.stateHash,
      perform: { kind: 'text-adventure' as const, action: { type: 'choose' as const, choiceKey: 'begin' } } }
    expect(await previewMcpBuiltinExampleAction(auth, begin)).toMatchObject({ baseSequence: initial.sequence, actionLabel: expect.any(String) })
    expect(await readProductRuntimeStateVersion(sessionId)).toEqual(initial)
    await expect(applyMcpBuiltinExampleAction(auth, { ...begin, exampleId: 'tidemark' }, 'wrong-edition')).rejects.toMatchObject({ state: 'not_available' })
    expect(await applyMcpBuiltinExampleAction(auth, begin, 'fixture-echo-native-begin')).toMatchObject({ state: 'committed' })
    expect(await recoverMcpBuiltinExampleAction(auth, exampleId, sessionId, 'fixture-echo-native-begin')).toMatchObject({ state: 'committed' })
    const accepted = await readProductRuntimeStateVersion(sessionId)
    expect(accepted.sequence).toBeGreaterThan(initial.sequence)
    const move = { ...begin, requestKey: 'fixture-echo-move', baseSequence: accepted.sequence, baseStateHash: accepted.stateHash,
      perform: { kind: 'text-adventure' as const, action: { type: 'act' as const, actionKey: 'move.quay.sluice' } } }
    await expect(previewMcpBuiltinExampleAction(auth, { ...move, baseStateHash: initial.stateHash })).rejects.toMatchObject({ state: 'conflict' })
    expect(await applyMcpBuiltinExampleAction(auth, move, 'fixture-echo-native-move')).toMatchObject({ state: 'committed' })
    expect(await readMcpBuiltinExampleState(auth, { exampleId, sessionId })).toMatchObject({ state: { location: { key: 'sluice' } } })
    const resume = { requestKey: 'fixture-echo-continue', exampleId, journey: { kind: 'existing' as const, sessionId } }
    const reviewedResume = await previewMcpBuiltinExampleStart(auth, resume)
    expect((await startMcpBuiltinExample(auth, resume, 'fixture-echo-resume', reviewedResume.approvalHash)).save.sessionId).toBe(sessionId)
    expect(await db.productRuntimeSessions.count()).toBe(1)
    const head = await readProductRuntimeStateVersion(sessionId)
    const named = { requestKey: 'fixture-echo-checkpoint', exampleId, sessionId, name: '水闸分支前',
      baseSequence: head.sequence, baseStateHash: head.stateHash }
    expect(await previewMcpBuiltinExampleSave(auth, named)).toMatchObject({ baseSequence: head.sequence, actionLabel: named.name })
    const saved = await changeMcpBuiltinExampleSave(auth, named, 'fixture-echo-checkpoint')
    if (!('checkpointId' in saved) || !saved.checkpointId) throw new Error('Expected the actual native checkpoint.')
    expect(await verifyProductRuntimeCheckpoint(saved.checkpointId)).toBe(true)
    expect(await recoverMcpBuiltinExampleSave(auth, exampleId, sessionId, 'fixture-echo-checkpoint', false)).toEqual(saved)
    expect((await listMcpBuiltinExampleCheckpoints(auth, { exampleId, sessionId })).checkpoints).toEqual(
      expect.arrayContaining([expect.objectContaining(saved)]))
    const fork = { requestKey: 'fixture-echo-branch', exampleId, sessionId, title: '水闸另一条路',
      checkpointId: saved.checkpointId, checkpointHash: saved.checkpointHash }
    await expect(previewMcpBuiltinExampleSave(auth, { ...fork, checkpointHash: '0'.repeat(64) })).rejects.toMatchObject({ state: 'conflict' })
    const branched = await changeMcpBuiltinExampleSave(auth, fork, 'fixture-echo-branch')
    expect(branched).toMatchObject({ parentSessionId: sessionId, parentThroughSequence: head.sequence })
    expect(await recoverMcpBuiltinExampleSave(auth, exampleId, sessionId, 'fixture-echo-branch', true)).toEqual(branched)
    expect(await readMcpBuiltinExampleState(auth, { exampleId, sessionId: branched.sessionId! })).toMatchObject({ state: { location: { key: 'sluice' } } })
    expect(await readProductRuntimeStateVersion(sessionId)).toEqual(head)
  }, 60_000)

  it('明确声明短篇规模，完整冻结人物、图与可读文本', async () => {
    const world = await createEchoWorldPreset()
    const brief = await createEchoBrief(world.scope, world.worldReleaseId)
    const pkg = compileEchoPackage(brief)
    const stats = measureEchoContent(pkg)
    console.info('Echo actual authored content', stats)
    expect(brief.scale).toEqual({ scope: 'short-arc', targetPlayMinutes: 5, targetWordCount: 1500, targetEndingCount: 2 })
    expect(pkg.definition.productKey).toBe(ECHO_ID)
    expect(stats.mainHan).toBeGreaterThanOrEqual(250)
    expect(stats.uniqueDialogueLines).toBeGreaterThanOrEqual(30)
    expect(stats.shortestRouteHan).toBeGreaterThan(500)
    expect(stats.shortestRouteHan).toBeLessThan(1300)
    expect(pkg.narrative.nodes).toHaveLength(12)
    for (const node of pkg.narrative.nodes) expect(pkg.narrative.beats.filter(beat => beat.nodeKey === node.key).length).toBeGreaterThanOrEqual(3)
    expect(pkg.adventure.quests).toHaveLength(3)
    expect((await createEchoWorldPreset()).worldReference.referenceHash).toBe(world.worldReference.referenceHash)
  }, 60000)

  it('紧凑区域可达，未开闸不穿越水面，打开后全部地点连通', () => {
    for (const from of PLACES) for (const to of PLACES) {
      const path = echoWalkingPath(from, to, true)
      expect(path.length).toBeGreaterThan(0)
      expect(path.every(point => echoWalkable(point, true))).toBe(true)
    }
    expect(echoWalkingPath(PLACES[0], PLACES[4], false)).toEqual([])
    expect(echoWalkingPath(PLACES[0], { x: 10, z: 6 }, true)).toEqual([])
    for (const from of [{x:4,z:2.1},{x:-6.6,z:-1.4},{x:7.7,z:1.9}]) {
      const path=echoWalkingPath(from,PLACES[4],true)
      expect(path.length).toBeGreaterThan(0)
      let previous=from
      for (const next of path) {
        for (let step=0;step<=30;step++) expect(echoWalkable({x:previous.x+(next.x-previous.x)*step/30,z:previous.z+(next.z-previous.z)*step/30},true)).toBe(true)
        previous=next
      }
    }
  })

  it('四条组合公共命令通关，机关拒绝越序，分支/物品/备份有真实后果', async () => {
    const installed = await installEcho()
    expect(await installEcho()).toEqual(installed)
    const frozen = (await db.worldReleases.toArray()).map(row => row.contentHash)
    const original = await createTextAdventureInstance({ scope: installed.scope, productReleaseId: installed.releaseId, title: '最初的接应' })
    const id = original.id!
    await rejectUnchanged(id, 'move.quay.boat')
    await choose(id, 'begin')
    await go(id, 'sluice')
    await rejectUnchanged(id, 'sluice.inlet')
    await rejectUnchanged(id, 'sluice.pressure')
    await go(id, 'gauge'); await act(id, 'inspect.gauge')
    await rejectUnchanged(id, 'inspect.gauge')
    await go(id, 'shed'); await act(id, 'take.tools')
    await go(id, 'sluice'); await act(id, 'sluice.inlet')
    await rejectUnchanged(id, 'sluice.crank')
    await act(id, 'sluice.pressure'); await act(id, 'sluice.crank')
    expect(hasItem((await readProductRuntimeState(id)).adventure?.inventory, 'state_gate')).toBe(true)
    await go(id, 'quay'); await choose(id, 'cross'); await go(id, 'boat'); await act(id, 'inspect.letter')
    const signal = await readProductRuntimeState(id)
    const checkpoint = await createProductRuntimeCheckpoint({ sessionId: id, name: '铃声前' })
    expect(await verifyProductRuntimeCheckpoint(checkpoint.id!)).toBe(true)
    for (const voice of ['ask', 'echo']) {
      const voiceBranch = await branchProductRuntimeSession({ parentSessionId: id, throughSequence: signal.lastSequence, title: voice })
      const branchId = voiceBranch.id!
      await choose(branchId, voice)
      await choose(branchId, voice === 'ask' ? 'answer.ready' : 'echo.ready')
      const decision = await readProductRuntimeState(branchId)
      for (const route of ['fast', 'careful']) {
        const branch = await branchProductRuntimeSession({ parentSessionId: branchId, throughSequence: decision.lastSequence, title: `${voice}.${route}` })
        const run = branch.id!
        await choose(run, `route.${route}`)
        await rejectUnchanged(run, route === 'fast' ? 'cut.rope' : 'lift.basket')
        await act(run, `harness.${route}`)
        if (route === 'fast') {
          await rejectUnchanged(run, 'lift.basket')
          await act(run, 'cut.rope')
        } else {
          await rejectUnchanged(run, 'cut.rope'); await rejectUnchanged(run, 'take.paper')
          await act(run, 'lift.basket')
          await rejectUnchanged(run, 'haul.rope')
          await act(run, 'take.paper'); await act(run, 'haul.rope')
        }
        await choose(run, `return.${route}`)
        await expect(choose(run, `finish.${route}`)).rejects.toThrow()
        await go(run, 'quay'); await choose(run, `finish.${route}`)
        const end = await readProductRuntimeState(run)
        expect(end.narrative?.endingKey).toBe(`ending.${route}`)
        expect(end.narrative?.variables.listened).toBe(voice === 'ask')
        expect(end.adventure?.quests.every(quest => quest.status === 'completed')).toBe(true)
        expect(hasItem(end.adventure?.inventory, 'bell')).toBe(true)
        expect(hasItem(end.adventure?.inventory, 'paper')).toBe(false)
        expect(end.adventure?.inventory.some(item => item.itemKey === 'paper' && item.ownerKey === 'zhao')).toBe(route === 'careful')
        const endCheckpoint = await createProductRuntimeCheckpoint({ sessionId: run, name: '完整接应' })
        expect(await verifyProductRuntimeCheckpoint(endCheckpoint.id!)).toBe(true)
      }
    }
    expect((await readProductRuntimeState(id)).narrative?.currentNodeKey).toBe('signal')
    expect((await db.worldReleases.toArray()).map(row => row.contentHash)).toEqual(frozen)
    await assertProductReleaseUnchanged(installed.releaseId)
    const importedId = await importProjectJSON(await exportProjectJSON(installed.scope.projectId))
    expect(importedId).not.toBe(installed.scope.projectId)
    await cascadeDeleteProject(installed.scope.projectId)
    const restored = await findInstalledEcho()
    expect(restored?.scope.projectId).toBe(importedId)
    await openEchoPlayer(restored!, false)
    expect(useAdventureGamePlayerStore.getState().selectedManifest?.definition.productKey).toBe(ECHO_ID)
    expect(await db.projects.count()).toBe(1)
    await cascadeDeleteProject(importedId)
    expect(await findInstalledEcho()).toBe(null)
    expect(await db.productRuntimeSessions.count()).toBe(0)
  }, 600000)
})
