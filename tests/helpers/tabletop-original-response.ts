import { db } from '../../src/lib/db/schema'
import { executeProductProductionCommand } from '../../src/lib/product-production/commands'
import { resolveConfiguredTextCapabilityV1 } from '../../src/lib/product-production/capabilities'
import { createConfiguredProductProductionExecutorV1 } from '../../src/lib/product-production/production-executor'
import type { authoredOpenProductionFixtureV1 } from './open-ttrpg-production'
import { openProductionCompilerFixtureV1 } from './open-ttrpg-production-artifacts'

export async function authorizeTabletopResponseFixture({ scope, productionId, brief }: Awaited<ReturnType<typeof authoredOpenProductionFixtureV1>>) {
  const data = await openProductionCompilerFixtureV1(true, {scope,productionId,brief})
  const previous = (await db.productProductions.get(productionId))!
  if (!(await executeProductProductionCommand({ scope, productionId, command: { type: 'save-brief-revision',
    commandId: 'native-binding.save', expectedStateRevision: previous.stateRevision,
    parentRevision: previous.currentBriefRevision, brief } })).ok) throw new Error('Cannot prepare the original production request')
  const current = (await db.productProductions.get(productionId))!
  const row = (await db.productProductionBriefs.where('[productionId+revision]').equals([productionId, current.currentBriefRevision!]).first())!
  if (!(await executeProductProductionCommand({ scope, productionId, command: { type: 'authorize-start',
    commandId: 'native-binding.start', expectedStateRevision: current.stateRevision,
    briefRevision: row.revision, briefHash: row.briefHash, authorizationNonce: 'explicit.fixture.author' } })).ok) throw new Error('Cannot prepare the original production request')
  const requirementKey = brief.capabilityRequirements.find(r => r.mediaClass === 'text')!.requirementKey
  const resolved = await resolveConfiguredTextCapabilityV1({ projectId: scope.projectId, category: 'product-production', requirementKey })
  const capabilityBindings = [{ requirementKey, adapterId: 'configured-text.v1', bindingHash: resolved.receipt.capabilityHash,
    provider: resolved.receipt.provider, model: resolved.receipt.model }]
  const executor = createConfiguredProductProductionExecutorV1({ production: (await db.productProductions.get(productionId))!, brief })
  return { scope, productionId, brief, capabilityBindings, executor, data }
}
