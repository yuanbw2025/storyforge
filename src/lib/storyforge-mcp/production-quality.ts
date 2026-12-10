import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { db } from '../db/schema'
import { listCompletedProductBuildPlaythroughsV1, readLatestProductBrowserPerformanceGateV1,
  readLatestProductBuildMainRouteGateV1, readLatestProductMediaRuntimeGateV1,
  readLatestTextAdventureHumanPlaytestGateV1, readLatestTextAdventureHumanVisualReviewGateV1 } from '../product-production/quality-receipts'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { hashMcpFile } from './attachments'
import { McpActionError, mcpUnavailable } from './authorization'
import { requireMcpProduction } from './production'

type Owner = WorkspaceOwnershipResolution
type Target = McpToolArguments['storyforge_product_production_quality']
type Read = McpToolArguments['storyforge_product_production_quality_read']

const commonGates = ['browser-performance', 'main-route', 'media-runtime'] as const
const adventureGates = [...commonGates, 'human-playtest', 'human-visual'] as const
const readers = {
  'browser-performance': readLatestProductBrowserPerformanceGateV1,
  'main-route': readLatestProductBuildMainRouteGateV1,
  'media-runtime': readLatestProductMediaRuntimeGateV1,
  'human-playtest': readLatestTextAdventureHumanPlaytestGateV1,
  'human-visual': readLatestTextAdventureHumanVisualReviewGateV1,
}
const changed = () => new McpActionError('conflict', 'Read the current verified receipt for this Build and quality gate.')

async function locateBuild(owner: Owner, { productionId, buildId }: Target) {
  const [production, build] = await Promise.all([requireMcpProduction(owner, productionId), db.productBuilds.get(buildId)])
  if (build?.productionId !== productionId || !await assertRecordInScope(owner.scope, 'productBuilds', build, { owner: 'work' })) throw mcpUnavailable()
  return { production, build, address: { scope: owner.scope, productBuildId: buildId },
    gates: production.productType === 'text-adventure' ? adventureGates : commonGates }
}

export async function listMcpProductionQuality(owner: Owner, input: Target) {
  const { production, build, address, gates } = await locateBuild(owner, input)
  const [receipts, routes] = await Promise.all([
    Promise.allSettled(gates.map(gate => readers[gate](address))),
    listCompletedProductBuildPlaythroughsV1(address).catch(() => null),
  ])
  const offset = input.playthroughOffset ?? 0
  const playthroughs = routes?.filter(route => route.sessionKind === production.productType) ?? []
  const page = playthroughs.slice(offset, offset + 25)
  return { productionId: input.productionId, buildId: input.buildId, buildNumber: build.buildNumber, buildStatus: build.status,
    previewHash: build.previewHash, packageHash: build.packageHash, productType: production.productType,
    gates: receipts.map((result, index) => {
      const gate = gates[index]!
      if (result.status === 'rejected') return { gate, state: 'unverified' }
      const receipt = result.value?.gateReceipt
      return receipt ? { gate, state: receipt.status, gateId: receipt.gateId, receiptHash: receipt.receiptHash }
        : { gate, state: 'missing' }
    }),
    playthroughs: page, playthroughState: routes ? 'available' : 'unverified',
    nextPlaythroughOffset: offset + page.length < playthroughs.length ? offset + page.length : null }
}

export async function readMcpProductionQualityReceipt(owner: Owner, input: Read, signal: AbortSignal) {
  const { production, build, address, gates } = await locateBuild(owner, input)
  if (!gates.some(gate => gate === input.gate)) throw mcpUnavailable()
  const native = await readers[input.gate](address).catch(() => { throw changed() })
  if (!native || native.gateReceipt.receiptHash !== input.receiptHash) throw changed()
  const blob = new Blob([native.row.receiptJson], { type: 'application/json;charset=utf-8' })
  const review = { title: production.title, buildNumber: build.buildNumber, buildId: input.buildId, gate: input.gate,
    gateId: native.gateReceipt.gateId, status: native.gateReceipt.status, receiptHash: native.gateReceipt.receiptHash,
    contentHash: await hashMcpFile(blob, signal) }
  return { review, blob, filename: `storyforge-${input.gate}-receipt.json` }
}
