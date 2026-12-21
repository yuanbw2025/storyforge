import { ProjectCopyError } from '../../i18n/project-copy-value'
import { parseProductProductionBriefV3 } from '../product-production/contracts'
import { readProductProductionDetailsV1 } from '../product-production/service'
import { parseProductProductionSourcePlanV1 } from '../product-production/source-contracts'
import type { WorkspaceScope } from '../types'
import { readChatConsultationProductionEvidenceV1 } from './consultation-harness'

// The saved source plan, not the latest conversation or editable draft, fixes
// which adopted fields and citations may be shown for this production.
export async function readSavedChatConsultationEvidenceV1(scope: WorkspaceScope, productionId: number) {
  const { production, brief } = await readProductProductionDetailsV1(scope, productionId, ['character-interaction'])
  if (!brief) return null
  const plan = await parseProductProductionSourcePlanV1(brief)
  const saved = parseProductProductionBriefV3(brief.briefJson)
  if (plan.productType !== 'character-interaction' || saved.intent.productType !== plan.productType ||
    plan.worldReference.releaseHash !== saved.source.worldContentHash) throw new ProjectCopyError('/source_724262a5ea8828f058bd4a09', '会谈依据与已保存的制作方案来源不一致')
  const pointers = plan.consultationContextManifests
  const rows = await readChatConsultationProductionEvidenceV1(scope, saved, pointers)
  return {
    productionId, title: production.title, stateRevision: production.stateRevision,
    briefRevision: brief.revision, briefHash: brief.briefHash, sourcePlanHash: plan.planHash,
    total: pointers.length, rows,
  }
}
