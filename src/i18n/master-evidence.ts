import type { LangCode } from './catalog'
import { displayMasterUI, type MasterUIKey } from './master-ui'
import type { HarnessLifecycleEvidenceV1, HarnessLifecycleStageEvidenceV1, HarnessLifecycleStageIdV1, HarnessLifecycleStageStatusV1 } from '../lib/agent/harness-evidence'
import { HARNESS_LIFECYCLE_STAGE_LABELS_V1, HARNESS_LIFECYCLE_DETAIL_TEXTS_V1, HARNESS_LIFECYCLE_CODE_SEPARATOR_V1 } from '../lib/agent/harness-evidence'

const LABELS = {
  'author-edits-saved': 'stageAuthorSaved', 'context-frozen': 'stageContextFrozen',
  'candidate-persisted': 'stageCandidateSaved', adoptable: 'stageAdoptable', 'terminal-verified': 'stageTerminalVerified',
} as const satisfies Record<HarnessLifecycleStageIdV1, MasterUIKey>
type DetailKey = keyof typeof HARNESS_LIFECYCLE_DETAIL_TEXTS_V1 & MasterUIKey
const DETAILS: Record<HarnessLifecycleStageIdV1, Partial<Record<HarnessLifecycleStageStatusV1, readonly DetailKey[]>>> = {
  'author-edits-saved': { passed: ['stageRevisionFrozen'], unavailable: ['stageLegacyNoSave'] },
  'context-frozen': { passed: ['stageManifestBound'], unavailable: ['stageLegacyNoManifest'] },
  'candidate-persisted': { unavailable: ['stageMissingCandidate'] },
  adoptable: { passed: ['stageWaitingAuthor', 'stageAdoptionCommitted'], unavailable: ['stageMissingEvidence'], blocked: ['stageReliabilityBlocked'] },
  'terminal-verified': { pending: ['stageReceiptAfterAdoption', 'stageWaitingCandidates'], passed: ['stageReceiptIssued'] },
}
/** A finite stage ID/status and its exact canonical legacy detail identify the
 * existing system presentation. Arbitrary diagnostics are never classified by
 * wording alone. Unknown evidence stays available verbatim, without changing
 * any status, hash, receipt, data owner or retry decision. */
export function harnessStagePresentationV1(locale: LangCode, stage: HarnessLifecycleStageEvidenceV1, lifecycle: HarnessLifecycleEvidenceV1): { label: string; detail: string; diagnostic?: string } {
  const labelKey = Object.prototype.hasOwnProperty.call(LABELS, stage.id) ? LABELS[stage.id] : undefined
  const originalLabel = typeof stage.label === 'string' ? stage.label : ''
  const originalDetail = typeof stage.detail === 'string' ? stage.detail : ''
  let detail: string | undefined
  if (labelKey) {
    const statuses = DETAILS[stage.id]
    const keys = Object.prototype.hasOwnProperty.call(statuses, stage.status) ? statuses[stage.status] ?? [] : []
    const key = keys.find(key => HARNESS_LIFECYCLE_DETAIL_TEXTS_V1[key] === originalDetail)
    if (key) detail = displayMasterUI(locale, key)
    if (stage.id === 'candidate-persisted' && stage.status === 'passed' && Number.isSafeInteger(lifecycle.candidateEventId) && lifecycle.candidateEventId! > 0) {
      const params = { id: String(lifecycle.candidateEventId) }
      if (originalDetail === HARNESS_LIFECYCLE_DETAIL_TEXTS_V1.stageCandidateEvent + params.id) detail = displayMasterUI(locale, 'stageCandidateEvent', params)
    }
    if (stage.id === 'terminal-verified' && stage.status === 'blocked') {
      const prefix = HARNESS_LIFECYCLE_DETAIL_TEXTS_V1.stageBlockedCodes
      if (originalDetail.startsWith(prefix)) {
        const raw = originalDetail.slice(prefix.length)
        const codes = raw.split(HARNESS_LIFECYCLE_CODE_SEPARATOR_V1)
        if (codes.length <= 128 && codes.every(code => /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(code))) detail = displayMasterUI(locale, 'stageBlockedCodes', { codes: codes.join(displayMasterUI(locale, 'listSeparator')) })
      }
    }
  }
  const diagnostic = [
    ...(!labelKey || originalLabel !== HARNESS_LIFECYCLE_STAGE_LABELS_V1[stage.id] ? [originalLabel] : []),
    ...(detail === undefined ? [originalDetail] : []),
  ].filter(Boolean).join('\n')
  return { label: labelKey ? displayMasterUI(locale, labelKey) : displayMasterUI(locale, 'evidenceUnknownStage'), detail: detail ?? displayMasterUI(locale, 'evidenceUnknownDetail'), ...(diagnostic ? { diagnostic } : {}) }
}
