import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import {
  assertTextOpenWorldCreatorMediaPreparationCurrentV1,
  prepareTextOpenWorldCreatorMediaV1,
} from '../../src/lib/open-world/creator-media'
import {
  readTextOpenWorldCreatorMediaExecutionAuthorityV1,
  resolveTextOpenWorldCreatorImportedMediaTaskResultV1,
  readTextOpenWorldCreatorMediaTaskBudgetV1,
} from '../../src/lib/open-world/creator-media-authority'
import { readTextOpenWorldCreatorDerivedBuildAuthorityV1 } from '../../src/lib/open-world/creator-derived-authority'
import { parseProductProductionPlanV3 } from '../../src/lib/product-production/plan'
import { verifyTextOpenWorldMediaRightsV1 } from '../../src/lib/open-world/media-quality'
import { executeProductProductionCommand } from '../../src/lib/product-production/commands'
import { setProductProductionPausedV1 } from '../../src/lib/product-production/service'
import { parseProductProductionCommandV1 } from '../../src/lib/product-production/contracts'
import {
  canonicalProductProductionJsonV2,
  hashProductProductionValueV2,
} from '../../src/lib/product-production/hash'
import { putMediaBlobObject } from '../../src/lib/product-production/media-blob-store'
import { resolveTrustedRelayMediaCapabilityV1 } from '../../src/lib/product-production/media-transport'
import { McpApplication } from '../../src/lib/storyforge-mcp/application'
import { McpAuthorWindow } from '../../src/lib/storyforge-mcp/author-window'
import { type previewMcpCreatorMediaPlan, type readMcpCreatorMediaWorkspace, recoverMcpCreatorMediaStart } from '../../src/lib/storyforge-mcp/open-world-creator-media'
import { prepareMcpGrant } from '../../src/lib/storyforge-mcp/authorization'
import { resolveWorkspaceOwnership } from '../../src/lib/workspace/ownership'
import type { ProductBuildArtifactRecordV1 } from '../../src/lib/types'
import { fixtureVisualSlots, seedCreatorMediaWorkspace, type FixtureV1 } from '../helpers/creator-media-workspace'

const governance = vi.hoisted(() => ({
  productionId: 0,
  productionStateRevision: 0,
  buildId: 0,
  buildNumber: 0,
  planHash: '',
  artifactKeys: [] as string[],
}))

vi.mock('../../src/lib/open-world/creator-artifact-governance', async importOriginal => {
  const actual = await importOriginal<typeof import('../../src/lib/open-world/creator-artifact-governance')>()
  return {
    ...actual,
    readTextOpenWorldArtifactGovernanceV1: vi.fn(async () => ({
      production: { id: governance.productionId, stateRevision: governance.productionStateRevision },
      build: { id: governance.buildId, buildNumber: governance.buildNumber, planHash: governance.planHash },
      summary: {
        currentProblemArtifactCount: 0,
        currentProductionValidatedArtifactCount: governance.artifactKeys.length,
      },
      artifacts: governance.artifactKeys.map(artifactKey => ({
        artifactKey,
        currentEpoch: true,
        health: 'verified',
        productionValidation: 'production-validated',
        artifactStatus: 'accepted',
      })),
    })),
  }
})

const PNG_1X1 = Uint8Array.from(atob(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
), char => char.charCodeAt(0)).buffer

/** A valid PNG with a large ancillary text chunk exercises file bytes, not pixel count. */
function pngWithLargeMetadata() {
  const content = new Uint8Array(1024 * 1024)
  content.set(new TextEncoder().encode('Comment\0'))
  content.fill(65, 8)
  const chunk = new Uint8Array(content.length + 12)
  new DataView(chunk.buffer).setUint32(0, content.length)
  chunk.set(new TextEncoder().encode('tEXt'), 4)
  chunk.set(content, 8)
  let crc = 0xffffffff
  for (const byte of chunk.subarray(4, chunk.length - 4)) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  new DataView(chunk.buffer).setUint32(chunk.length - 4, (crc ^ 0xffffffff) >>> 0)
  const png = new Uint8Array(PNG_1X1.byteLength + chunk.length)
  const end = PNG_1X1.byteLength - 12
  png.set(new Uint8Array(PNG_1X1, 0, end))
  png.set(chunk, end)
  png.set(new Uint8Array(PNG_1X1, end), end + chunk.length)
  return png.buffer
}

async function seedMediaFixture(): Promise<FixtureV1> {
  const { productionStateRevision, planHash, ...fixture } = await seedCreatorMediaWorkspace()
  expect(fixture.plan.tasks.find(task => task.taskKey === 'media.visual')!.outputArtifactKeys).toHaveLength(18)
  Object.assign(governance, { productionId: fixture.productionId, productionStateRevision, buildId: fixture.buildId,
    buildNumber: fixture.buildNumber, planHash, artifactKeys: fixture.plan.tasks.flatMap(task => task.outputArtifactKeys) })
  return fixture
}

async function importedPreparation(fixture: FixtureV1, data = PNG_1X1) {
  const blob = await putMediaBlobObject({
    scope: fixture.scope,
    data,
    mimeType: 'image/png',
    backend: 'indexeddb',
  })
  const derived = await readTextOpenWorldCreatorDerivedBuildAuthorityV1({
    scope: fixture.scope,
    buildId: fixture.buildId,
  })
  const visual = derived.productionPlan.tasks.find(task => task.taskKey === 'media.visual')!
  const visualSlots = fixtureVisualSlots()
  return prepareTextOpenWorldCreatorMediaV1({
    scope: fixture.scope,
    productionId: fixture.productionId,
    buildId: fixture.buildId,
    mode: 'author-import',
    imports: visual.outputArtifactKeys.map((artifactKey, index) => ({
      artifactKey,
      slotKey: visualSlots[index]!.key,
      blobObjectId: blob.id!,
      name: `导入图片${index + 1}`,
      altText: `可访问替代文本${visualSlots[index]!.subjectKey}`,
      source: '作者本地导入',
      license: '当前产品永久使用许可',
      rightsBasis: 'author-owned',
      rightsNote: '作者确认拥有完整权利。',
    })),
  })
}

describe.sequential('Text Open World G5-08 · governed Creator media Build', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
    governance.productionId = 0
    governance.productionStateRevision = 0
    governance.buildId = 0
    governance.buildNumber = 0
    governance.planHash = ''
    governance.artifactKeys = []
  })
  afterAll(() => db.close())

  it('binds each local original to the authorized MCP slot and reads back the native media child', async () => {
    const input = await seedMediaFixture()
    const before = await db.productBuilds.get(input.buildId)
    const signal = new AbortController().signal
    const auth = { ...await prepareMcpGrant('workspace-author', input.scope.projectId), expiresAt: Date.now() + 120_000, signal }
    const actor = new McpAuthorWindow()
    vi.spyOn(actor, 'withSavedAuthorState').mockImplementation(run => run())
    const app = new McpApplication(auth, actor, vi.fn(), vi.fn(), vi.fn(), { start: vi.fn() })
    const get = (operationId: string) => app.dispatch('storyforge_operation_get', { operationId })
    try {
      // This unit fixture substitutes upstream production validation only.
      // File selection, confirmations, receipts and the native child are real.
      const target = { productionId: input.productionId, buildId: input.buildId }
      const workspace = await app.dispatch('storyforge_open_world_creator_media_workspace', target)
      expect(workspace.state).toBe('available')
      const { slots, mediaRequirementsHash } = workspace.result as Awaited<ReturnType<typeof readMcpCreatorMediaWorkspace>>
      const imports = []
      for (const slot of slots) {
        const pending = await app.dispatch('storyforge_open_world_creator_media_stage', {
          ...target, mediaRequirementsHash, artifactKey: slot.artifactKey, requestKey: `stage-${slot.slotKey}`,
        })
        expect(pending.state).toBe('awaiting_author')
        const operationId = pending.operationId!
        await app.selectImportFile(operationId, new File([PNG_1X1], `original-${slot.slotKey}.png`, { type: 'image/png' }))
        await app.approve(operationId)
        const stored = await get(operationId)
        expect(stored).toMatchObject({ state: 'committed', result: { artifactKey: slot.artifactKey,
          slotKey: slot.slotKey, mediaRequirementsHash, contentHash: expect.stringMatching(/^[a-f0-9]{64}$/) } })
        expect(stored.result).not.toHaveProperty('fileName')
        imports.push({ artifactKey: slot.artifactKey, stagedOperationId: operationId,
          contentHash: (stored.result as { contentHash: string }).contentHash })
      }
      const mediaInput = { ...target, mediaRequirementsHash, media: { mode: 'author-import', imports,
        source: 'Isolated regression PNG fixture', license: 'Test-only fixture', rightsBasis: 'author-owned',
        rightsNote: 'Original test image authorized for use in this local test project.' } }
      const plan = await app.dispatch('storyforge_open_world_creator_media_plan', mediaInput)
      expect(plan.state, JSON.stringify(plan)).toBe('available')
      const prepared = plan.result as Awaited<ReturnType<typeof previewMcpCreatorMediaPlan>>
      expect(prepared.imports.every(item => !('name' in item))).toBe(true)
      expect(prepared.imports.map(item => item.contentHash)).toEqual(imports.map(item => item.contentHash))
      const start = await app.dispatch('storyforge_open_world_creator_media_start', { ...mediaInput, requestKey: 'portable-media',
        mediaPlanHash: prepared.mediaPlanHash, targetPlanHash: prepared.targetPlanHash })
      expect(start.state, JSON.stringify(start)).toBe('awaiting_author')
      await app.approve(start.operationId!)
      expect((await get(start.operationId!)).state).toBe('awaiting_author')
      expect(await db.productBuilds.where('productionId').equals(input.productionId).count()).toBe(1)
      await app.approve(start.operationId!, { creatorAcknowledgements: { media: {
        completeBundle: true, rightsAndProvenance: true, costAndProvider: true, oldBuildImmutable: true,
      } } })
      const child = await get(start.operationId!)
      expect(child).toMatchObject({ state: 'committed', result: { sourceBuildId: input.buildId,
        buildNumber: input.buildNumber + 1, importedImages: slots.length, mediaPlanHash: prepared.mediaPlanHash } })
      expect(await recoverMcpCreatorMediaStart(await resolveWorkspaceOwnership(input.scope.projectId), target, start.operationId!))
        .toEqual(child.result)
      expect(await db.productBuilds.get(input.buildId)).toEqual(before)
    } finally {
      app.dispose()
      actor.close()
    }
  }, 30_000)

  it('imports the complete visual sibling group into an immutable adjacent child Build', async () => {
    const fixture = await seedMediaFixture()
    const prepared = await importedPreparation(fixture)
    expect(prepared.mediaPlan.staleTaskKeys).toContain('media.visual')
    expect(prepared.mediaPlan.staleTaskKeys).toContain('v3.runtime-package')
    expect(prepared.mediaPlan.staleTaskKeys).toContain('qa.release')
    expect(prepared.mediaPlan.reuseTaskKeys).toContain('p0.source-lock')
    expect(prepared.mediaPlan.requiredCoverage).toEqual({
      proceduralMapReady: true,
      portraitSlotCount: 6,
      backgroundSlotCount: 12,
      audioFallback: 'silent',
    })
    expect(prepared.mediaPlan.estimatedRerunBudget.mediaCalls).toBe(0)
    await expect(assertTextOpenWorldCreatorMediaPreparationCurrentV1(prepared)).resolves.toBeUndefined()

    const command = {
      type: 'authorize-text-open-world-creator-media' as const,
      commandId: `g5-08-import:${crypto.randomUUID()}`,
      expectedStateRevision: prepared.production.stateRevision,
      baseBuildNumber: prepared.baseBuild.buildNumber,
      expectedBasePlanHash: prepared.baseBuild.planHash,
      expectedMediaPlanHash: prepared.mediaPlan.planHash,
      expectedTargetPlanHash: prepared.targetPlanHash,
      mode: prepared.mediaPlan.mode,
      acknowledgement: {
        completeBundle: true as const,
        rightsAndProvenance: true as const,
        costAndProvider: true as const,
        oldBuildImmutable: true as const,
      },
      authorizationNonce: 'g5-08-import-confirmed',
      authorizedAt: Date.now() + 1,
    }
    expect(parseProductProductionCommandV1(command)).toEqual(command)
    expect(() => parseProductProductionCommandV1({
      ...command,
      acknowledgement: { ...command.acknowledgement, rightsAndProvenance: false },
    })).toThrow(/四项作者确认不完整/)
    expect(() => parseProductProductionCommandV1({ ...command, unexpected: true }))
      .toThrow(/字段不精确/)
    const receipt = await executeProductProductionCommand({
      scope: fixture.scope,
      productionId: fixture.productionId,
      command,
      preparedCreatorMedia: prepared,
    })
    expect(receipt).toMatchObject({ ok: true, replayed: false, commandType: command.type })
    await expect(executeProductProductionCommand({
      scope: fixture.scope,
      productionId: fixture.productionId,
      command,
    })).resolves.toMatchObject({
      ok: true,
      replayed: true,
      commandType: command.type,
      result: receipt.result,
    })
    const target = await db.productBuilds.where('[productionId+buildNumber]')
      .equals([fixture.productionId, fixture.buildNumber + 1]).first()
    expect(target).toMatchObject({
      parentBuildNumber: fixture.buildNumber,
      status: 'authorized',
      planHash: prepared.targetPlanHash,
    })
    const candidates = await db.productBuildArtifacts.where('[buildId+status]')
      .equals([target!.id!, 'candidate']).toArray()
    expect(candidates).toHaveLength(18)
    expect(candidates.every(row => row.blobObjectId != null && row.rightsJson.includes('author-owned'))).toBe(true)

    const authority = await readTextOpenWorldCreatorMediaExecutionAuthorityV1({
      scope: fixture.scope,
      buildId: target!.id!,
    })
    const generic = await readTextOpenWorldCreatorDerivedBuildAuthorityV1({
      scope: fixture.scope,
      buildId: target!.id!,
    })
    expect(generic.origin).toBe('creator-media-v1')
    const direct = await resolveTextOpenWorldCreatorImportedMediaTaskResultV1({
      authority,
      taskKey: 'media.visual',
    })
    expect(direct?.result).toMatchObject({
      usage: { modelCalls: 0, mediaCalls: 0, costUsd: 0 },
    })
    expect(direct?.result.artifacts).toHaveLength(18)
    expect(direct?.authorizedStorageBytes).toBe(PNG_1X1.byteLength * 18)

    const imported = candidates[0]
    const imageRequirement = authority.executionBrief.capabilityRequirements.find(item => (
      item.requirementKey === imported.requirementKey
    ))!
    await expect(verifyTextOpenWorldMediaRightsV1({
      artifact: imported,
      qualityProfile: 'commercial-candidate',
      capabilityRequirement: imageRequirement,
    })).resolves.toMatchObject({
      origin: 'imported',
      rightsBasis: 'author-owned',
      commercialPolicyPassed: true,
    })
    // A scheduler acceptance receipt is distinct from the original import
    // command. These are structural validator cases, not a synthetic Run.
    const accepted: ProductBuildArtifactRecordV1 = {
      ...imported, status: 'accepted', producerReceiptHash: 'e'.repeat(64),
    }
    const verifyAccepted = (artifact = accepted, importAuthorizations = [authority.authorization]) => (
      verifyTextOpenWorldMediaRightsV1({
        artifact, qualityProfile: 'commercial-candidate', capabilityRequirement: imageRequirement,
        importAuthorizations,
      })
    )
    await expect(verifyAccepted()).resolves.toMatchObject({
      producerReceiptHash: accepted.producerReceiptHash, origin: 'imported', commercialPolicyPassed: true,
    })
    await expect(verifyAccepted({ ...accepted, status: 'carried-forward',
      controlEpoch: accepted.controlEpoch + 1 })).resolves.toMatchObject({ commercialPolicyPassed: true })
    await expect(verifyAccepted(accepted, [])).rejects.toThrow(/唯一授权/)
    await expect(verifyTextOpenWorldMediaRightsV1({
      artifact: accepted, qualityProfile: 'commercial-candidate', capabilityRequirement: imageRequirement,
    })).rejects.toThrow(/授权谱系/)
    await expect(verifyAccepted({ ...accepted, qualityJson: canonicalProductProductionJsonV2({
      ...JSON.parse(accepted.qualityJson), authorizationHash: 'f'.repeat(64),
    }) })).rejects.toThrow(/物理校验回执不闭合/)
    await expect(verifyAccepted({ ...accepted, rightsJson: canonicalProductProductionJsonV2({
      ...JSON.parse(accepted.rightsJson), rightsNote: 'changed after the import command',
    }) })).rejects.toThrow(/已签署文件或权利清单不一致/)
    await expect(verifyAccepted({ ...accepted, byteSize: accepted.byteSize + 1 }))
      .rejects.toThrow(/已签署文件或权利清单不一致/)
    for (const expected of ['paused', 'resumed']) {
      expect(await setProductProductionPausedV1({ scope: fixture.scope,
        production: (await db.productProductions.get(fixture.productionId))!,
        build: (await db.productBuilds.get(target!.id!))!,
      })).toBe(expected)
    }
    // This authority fixture models the scheduler's atomic Plan rebind; it
    // does not claim to run a production DAG or a real import in a browser.
    const resumed = (await db.productBuilds.get(target!.id!))!
    const reboundPlan = { ...prepared.targetPlan, controlEpoch: resumed.controlEpoch,
      tasks: prepared.targetPlan.tasks.map(task => ({ ...task, reuse: null })) }
    await db.productBuilds.update(target!.id!, { planJson: canonicalProductProductionJsonV2(reboundPlan),
      planHash: await hashProductProductionValueV2(reboundPlan) })
    const readAuthority = () => readTextOpenWorldCreatorMediaExecutionAuthorityV1({
      scope: fixture.scope, buildId: target!.id! })
    const recovered = await readAuthority()
    expect(recovered.targetProductionPlan.controlEpoch).toBe(resumed.controlEpoch)
    const recoveredImport = await resolveTextOpenWorldCreatorImportedMediaTaskResultV1({
      authority: recovered, taskKey: 'media.visual' })
    expect(recoveredImport?.result).toEqual(direct?.result)
    for (const mutated of [
      { ...reboundPlan, controlEpoch: resumed.controlEpoch + 1 },
      { ...reboundPlan, tasks: prepared.targetPlan.tasks },
      { ...reboundPlan, tasks: reboundPlan.tasks.map(task => task.taskKey === 'media.visual'
        ? { ...task, budgetReservation: { ...task.budgetReservation, maximumCostUsd: 99 } } : task) },
    ]) {
      await db.productBuilds.update(target!.id!, { planJson: canonicalProductProductionJsonV2(mutated),
        planHash: await hashProductProductionValueV2(mutated) })
      await expect(readAuthority()).rejects.toThrow()
    }
    await db.productBuilds.update(target!.id!, { planJson: canonicalProductProductionJsonV2(reboundPlan),
      planHash: await hashProductProductionValueV2(reboundPlan) })
    await db.productBuildArtifacts.update(imported.id!, { controlEpoch: resumed.controlEpoch })
    await expect(readAuthority()).rejects.toThrow(/完整暂存sibling/)
  }, 30_000)

  it('uses signed import bytes above procedural storage while preserving the frozen Plan and total ceiling', async () => {
    const fixture = await seedMediaFixture()
    const png = pngWithLargeMetadata()
    const prepared = await importedPreparation(fixture, png)
    const importedBytes = png.byteLength * 18
    const oldBudget = fixture.plan.tasks.find(task => task.taskKey === 'media.visual')!.budgetReservation
    expect(importedBytes).toBeGreaterThan(oldBudget.storageBytes)
    expect(() => parseProductProductionPlanV3(prepared.targetPlan, prepared.targetExecutionBrief))
      .not.toThrow()
    const command = {
      type: 'authorize-text-open-world-creator-media' as const,
      commandId: `g5-08-large:${crypto.randomUUID()}`,
      expectedStateRevision: prepared.production.stateRevision,
      baseBuildNumber: prepared.baseBuild.buildNumber,
      expectedBasePlanHash: prepared.baseBuild.planHash,
      expectedMediaPlanHash: prepared.mediaPlan.planHash,
      expectedTargetPlanHash: prepared.targetPlanHash,
      mode: prepared.mediaPlan.mode,
      acknowledgement: {
        completeBundle: true as const, rightsAndProvenance: true as const,
        costAndProvider: true as const, oldBuildImmutable: true as const,
      },
      authorizationNonce: 'g5-08-large-confirmed',
      authorizedAt: Date.now() + 1,
    }
    expect((await executeProductProductionCommand({
      scope: fixture.scope, productionId: fixture.productionId, command, preparedCreatorMedia: prepared,
    })).ok).toBe(true)
    const target = (await db.productBuilds.where('[productionId+buildNumber]')
      .equals([fixture.productionId, fixture.buildNumber + 1]).first())!
    const commandRow = (await db.productProductionCommands.where('[productionId+commandId]')
      .equals([fixture.productionId, command.commandId]).first())!

    const authorization = JSON.parse(commandRow.resultJson)
    const frozenBefore = (await db.productBuilds.get(target.id!))!
    const authority = await readTextOpenWorldCreatorMediaExecutionAuthorityV1({
      scope: fixture.scope, buildId: target.id!,
    })
    expect(authority.authorization.plan.version).toBe(1)
    const imported = await resolveTextOpenWorldCreatorImportedMediaTaskResultV1({
      authority, taskKey: 'media.visual',
    })
    expect(imported?.authorizedStorageBytes).toBe(importedBytes)
    const task = prepared.targetPlan.tasks.find(task => task.taskKey === 'media.visual')!
    const readBudget = () => readTextOpenWorldCreatorMediaTaskBudgetV1({
      scope: fixture.scope, buildId: target.id!, task,
    })
    expect(await readBudget()).toMatchObject({
      storageBytes: importedBytes, modelCalls: 0, inputTokens: 0, outputTokens: 0,
      mediaCalls: 0, maximumCostUsd: 0,
    })
    expect(imported?.result.usage).toMatchObject({
      storageBytes: importedBytes, modelCalls: 0, mediaCalls: 0, costUsd: 0,
    })
    expect(await db.productBuilds.get(target.id!)).toEqual(frozenBefore)
    expect(authority.executionBrief.productionBudget).toEqual(prepared.sourceExecutionBrief.productionBudget)
    await expect(readTextOpenWorldCreatorMediaTaskBudgetV1({
      scope: fixture.scope, buildId: target.id!,
      task: { ...task, budgetReservation: { ...task.budgetReservation, storageBytes: importedBytes * 2 } },
    })).rejects.toThrow(/预算任务不属于已签署Plan/)

    const { planHash: _mediaHash, ...mediaBody } = authorization.plan
    const { authorizationHash: _authorizationHash, ...authorizationBody } = authorization
    const badMediaBody = {
      ...mediaBody,
      estimatedRerunBudget: { ...mediaBody.estimatedRerunBudget, storageBytes: importedBytes - 1 },
    }
    const badMedia = { ...badMediaBody, planHash: await hashProductProductionValueV2(badMediaBody) }
    const badAuthorizationBody = { ...authorizationBody, plan: badMedia, mediaPlanHash: badMedia.planHash }
    await db.productProductionCommands.update(commandRow.id!, {
      resultJson: canonicalProductProductionJsonV2({
        ...badAuthorizationBody, authorizationHash: await hashProductProductionValueV2(badAuthorizationBody),
      }),
    })
    await expect(readTextOpenWorldCreatorMediaExecutionAuthorityV1({
      scope: fixture.scope, buildId: target.id!,
    })).rejects.toThrow(/media预算不符合签署/)
  }, 30_000)

  it('freezes a real provider identity and positive cost without dispatching during preview', async () => {
    const fixture = await seedMediaFixture()
    const derived = await readTextOpenWorldCreatorDerivedBuildAuthorityV1({
      scope: fixture.scope,
      buildId: fixture.buildId,
    })
    const task = derived.productionPlan.tasks.find(item => item.taskKey === 'media.visual')!
    const requirement = derived.contracts.executionBrief.capabilityRequirements.find(item => (
      item.requirementKey === task.capabilityRequirementKeys[0]
    ))!
    const fetcher = vi.fn()
    const provider = await resolveTrustedRelayMediaCapabilityV1({
      requirement,
      relayUrl: 'https://media.storyforge.example/relay',
      environment: 'test',
      fetcher,
      now: 100,
    })
    const prepared = await prepareTextOpenWorldCreatorMediaV1({
      scope: fixture.scope,
      productionId: fixture.productionId,
      buildId: fixture.buildId,
      mode: 'provider-generate',
      provider,
      maximumCostUsd: 2.5,
    })
    expect(fetcher).not.toHaveBeenCalled()
    expect(prepared.mediaPlan.capability).toMatchObject({
      execution: 'provider',
      adapterId: 'openai.gpt-image-2.v1',
      maximumCostUsd: 2.5,
    })
    expect(prepared.targetExecutionBrief.productionBudget.maximumCostUsd)
      .toBe(prepared.sourceExecutionBrief.productionBudget.maximumCostUsd! + 2.5)
    expect(prepared.targetPlan.tasks.find(item => item.taskKey === 'media.visual')?.budgetReservation.maximumCostUsd)
      .toBe(2.5)
  }, 30_000)

  it('fails closed when a prepared import Blob changes before authorization', async () => {
    const fixture = await seedMediaFixture()
    const prepared = await importedPreparation(fixture)
    await db.mediaBlobObjects.update(prepared.imports[0].blobObjectId, { storageState: 'corrupt' })
    await expect(assertTextOpenWorldCreatorMediaPreparationCurrentV1(prepared))
      .rejects.toThrow(/读取集合已变化|已变化|尚未 ready/)
  }, 30_000)
})
