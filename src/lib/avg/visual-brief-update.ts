import { ProjectCopyError } from '../../i18n/project-copy-value'
import { db } from '../db/schema'
import { executeProductProductionCommand } from '../product-production/commands'
import { canonicalProductProductionJsonV2, hashProductProductionValueV2 } from '../product-production/hash'
import { readProductProductionDetailsV1, type ProductProductionDetailsV1 } from '../product-production/read-details'
import type { ProductProductionBriefV3, WorkspaceScope } from '../types'
import { readAvgDraftV1 } from './draft-service'

export type AvgVisualBriefAuthorityV1 = {
  operationId: string
  expectedResultHash: string
  assertMayCommit: () => Promise<void>
}

type Preview = {
  details: ProductProductionDetailsV1
  draft: Awaited<ReturnType<typeof readAvgDraftV1>>
  parsed: ProductProductionBriefV3
  unchanged: boolean
  prefix: string
}

const same = (a: unknown, b: unknown) => canonicalProductProductionJsonV2(a) === canonicalProductProductionJsonV2(b)

/** The native preview has verified the pending Brief, selected sources and
 * required budgets. A remote confirmation is tied to this exact result. */
export async function commitAvgVisualBriefV1(input: { scope: WorkspaceScope; productionId: number }, preview: Preview,
  authority?: AvgVisualBriefAuthorityV1) {
  const { details, draft, parsed, unchanged, prefix } = preview
  if (!details.brief || (authority && await hashProductProductionValueV2(parsed) !== authority.expectedResultHash)) {
    throw new ProjectCopyError('/source_2a898ecd304eb4afac433787', '[avg-visual] 待确认的视觉方案已变化')
  }
  await authority?.assertMayCommit()
  if (unchanged) return details
  const receipt = await executeProductProductionCommand({
    scope: input.scope, productionId: input.productionId, assertCommitAuthority: authority?.assertMayCommit,
    briefCommit: authority && { tables: [db.avgAuthoringDrafts], transactionOnly: true, finalize: async (id, transaction) => {
      const current = await readAvgDraftV1(input.scope, transaction)
      const parent = details.build?.id ? await db.productBuilds.get(details.build.id) : null
      if (id !== input.productionId || !same(current, draft) || !same(parent ?? null, details.build ?? null)) {
        throw new ProjectCopyError('/source_c19fe2989ee49171c1bd0b2e', '[avg-visual] 保存前原版本或草稿已变化')
      }
      await authority.assertMayCommit()
    } },
    command: { type: 'save-brief-revision', commandId: authority?.operationId ?? prefix + crypto.randomUUID(),
      expectedStateRevision: details.production.stateRevision, parentRevision: details.brief.revision, brief: parsed },
  })
  if (!receipt.ok) throw new Error(String(receipt.result.message ?? receipt.errorCode))
  return readProductProductionDetailsV1(input.scope, input.productionId, ['avg'])
}
