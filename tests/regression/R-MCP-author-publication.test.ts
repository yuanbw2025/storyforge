import { afterEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { creatorReleaseAuthorizationNonceHash, validateTextOpenWorldCreatorReleaseAuthorizationV1 } from '../../src/lib/open-world/creator-release-contract'
import * as service from '../../src/lib/product-production/service'
import * as adoption from '../../src/lib/product-production/adoption'
import { McpApplication } from '../../src/lib/storyforge-mcp/application'
import { McpAuthorWindow } from '../../src/lib/storyforge-mcp/author-window'
import { prepareMcpGrant, readAuthorizedWorkspace } from '../../src/lib/storyforge-mcp/authorization'
import { readMcpCreatorVisualReview } from '../../src/lib/storyforge-mcp/open-world-creator-visual'
import { readMcpOpenWorldCreatorQuality } from '../../src/lib/storyforge-mcp/open-world-creator-release'
import { seedMcpCreatorPreview } from '../helpers/mcp-authored-world'

afterEach(() => { vi.restoreAllMocks(); db.close() })

it('only suggests import recovery for the matching Build and never revalidates on read', async () => {
  await db.open()
  const { projectId, productionId, buildId } = await seedMcpCreatorPreview()
  const auth = { ...await prepareMcpGrant('workspace-author', projectId), signal: new AbortController().signal, expiresAt: Date.now() + 60_000 }
  const owner = await readAuthorizedWorkspace(auth)
  const target = { productionId, buildId }
  const restore = vi.spyOn(service, 'recoverImportedProductProductionProofsV1')
  const progress = await service.readProductProductionProgressV1({ scope: owner.scope, productionId })
  const read = vi.spyOn(service, 'readProductProductionProgressV1')
  const imported = { ...progress, terminal: false, importedProofRecoveryRequired: true }
  read.mockResolvedValue({ ...imported, buildId: buildId + 1 })
  await expect(readMcpCreatorVisualReview(owner, target)).rejects.toThrow('Review the exact current Creator images')
  read.mockResolvedValue(imported)
  await expect(readMcpCreatorVisualReview(owner, target)).rejects.toThrow('revalidate-import')
  await expect(readMcpOpenWorldCreatorQuality(owner, target, auth.signal)).rejects.toThrow('revalidate-import')
  read.mockResolvedValue({ ...progress, importedProofRecoveryRequired: false })
  await expect(readMcpOpenWorldCreatorQuality(owner, target, auth.signal)).rejects.toThrow('no verified assembly')
  expect(restore).not.toHaveBeenCalled()
}, 45_000)

it('binds Creator publication to the current author, four acknowledgements and one operation, stopping before the native transaction', async () => {
  await db.open()
  const { projectId, productionId, buildId } = await seedMcpCreatorPreview()
  const [production, build] = await Promise.all([db.productProductions.get(productionId), db.productBuilds.get(buildId)])
  if (!production || !build) throw new Error('Missing authored preview')
  const target = { productionId, buildId }
  const auth = { ...await prepareMcpGrant('workspace-author', projectId), signal: new AbortController().signal, expiresAt: Date.now() + 60_000 }
  const actor = new McpAuthorWindow()
  vi.spyOn(actor, 'withSavedAuthorState').mockImplementation(run => run())
  const app = new McpApplication(auth, actor, vi.fn(), vi.fn(), vi.fn(), { start: vi.fn() })
  try {
    const preview = () => app.dispatch('storyforge_open_world_creator_release_preview', target)
    const blocked = await preview()
    expect(blocked).toMatchObject({ state: 'conflict',
      message: expect.stringContaining('storyforge_open_world_creator_quality_read') })
    expect(blocked).not.toHaveProperty('result')
    // The fixture lacks production quality evidence. Exercise the handoff in isolation,
    // intercept the transaction, and require that the application never claims success.
    const hash = (n: number) => n.toString(16).repeat(64)
    const prepared: adoption.PreparedProductProductionAdoptionV1 = {
      productType: 'text-open-world', releaseVersion: 1, title: production.title, mediaAssetKeys: [],
      intent: { schema: 'storyforge.product-production-adoption-intent', version: 1, ...target,
        productionKey: production.productionKey, expectedStateRevision: production.stateRevision,
        buildNumber: build.buildNumber, controlEpoch: build.controlEpoch, briefHash: build.briefHash, planHash: build.planHash,
        manifestHash: hash(1), packageHash: hash(2), previewHash: build.previewHash, qualityReportHash: hash(3),
        rootTerminalReceiptHash: hash(4), browserPerformanceReceiptHash: null, mainRoutePlaythroughReceiptHash: null,
        mediaRuntimeReceiptHash: null, worldReleaseId: production.creatorSourceWorldReleaseId ?? null, worldContentHash: hash(5) },
      adoptionIntentHash: hash(6),
      creatorRelease: { sourceKind: 'world-release', sourceVersionHash: hash(5), sourceBoundaryHash: hash(7), sourcePlanHash: hash(8),
        sourcePinHash: hash(9), sourceManifestHash: hash(10), artifactSetHash: hash(11), integrationReportHash: hash(12),
        governanceSnapshotHash: hash(13), releaseQualityReceiptHash: hash(14) },
    }
    vi.spyOn(adoption, 'prepareProductProductionAdoption').mockResolvedValue(prepared)
    const submit = vi.spyOn(adoption, 'publishProductProductionBuild').mockRejectedValue(new Error('Test transaction interrupted'))
    expect(await preview()).toMatchObject({ state: 'available', result: { ...target, releaseQualityReceiptHash: hash(14) } })
    const publish = (requestKey: string, qualityReceiptHash: string) => app.dispatch('storyforge_open_world_creator_publish', {
      ...target, requestKey, label: '档案馆校样', adoptionIntentHash: hash(6), expectedPackageHash: hash(2), qualityReceiptHash,
    })
    expect((await publish('stale-creator-quality', hash(15))).state).toBe('conflict')
    const pending = await publish('current-creator-quality', hash(14))
    expect(pending.state).toBe('awaiting_author')
    const id = pending.operationId!
    const checks = { sourceAndRightsReviewed: true, buildAndQualityReviewed: true, immutableReleaseReviewed: true, publishNow: false }
    await app.approve(id, { creatorAcknowledgements: { publication: checks } })
    expect(submit).not.toHaveBeenCalled()
    await app.approve(id, { creatorAcknowledgements: { publication: { ...checks, publishNow: true } } })
    expect(submit).toHaveBeenCalledTimes(1)
    const call = submit.mock.calls[0][0]
    const authorization = await validateTextOpenWorldCreatorReleaseAuthorizationV1(call.creatorReleaseAuthorization!)
    expect(call.command).toMatchObject({ commandId: id, creatorReleaseAuthorizationHash: authorization.authorizationHash })
    expect(authorization.authorizationNonceHash).toBe(await creatorReleaseAuthorizationNonceHash(id, authorization))
    expect(authorization.authorizationNonceHash).not.toBe(await creatorReleaseAuthorizationNonceHash('different-operation', authorization))
    expect((await app.dispatch('storyforge_operation_get', { operationId: id })).state).toBe('needs_verification')
    expect(await db.productReleases.where('projectId').equals(projectId).count()).toBe(0)
    expect(submit).toHaveBeenCalledTimes(1)
  } finally { app.dispose() }
}, 45_000)
