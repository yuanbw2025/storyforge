import { useTranslation } from '../../i18n'
import { displayConsistencyFinding, displayConsistencyFindingParts } from '../../i18n/consistency-findings'
import { inspectConsistencyFindingMessagesV1 } from '../../lib/consistency/finding-messages'
import type { ConsistencyFinding } from '../../lib/ai/adapters/consistency-audit-adapter'

export function ConsistencyFindingNotice({ finding }: { finding: ConsistencyFinding }) {
  const { lang } = useTranslation()
  const state = inspectConsistencyFindingMessagesV1(finding).state
  if (state === 'system') return null
  return <p className="mb-1 text-[11px] text-text-muted" role={state === 'unverified' ? 'status' : undefined} data-testid="consistency-text-notice">
    {displayConsistencyFinding(lang, state === 'original' ? 'originalText' : 'invalidSystemText')}
  </p>
}

/** Stored report and manuscript fields remain untouched. Only verified code
 * identities select localized messages; model/history text stays an exact leaf. */
export default function ConsistencyFindingText({ finding, field }: { finding: ConsistencyFinding; field: 'category' | 'reason' | 'suggestion' | number }) {
  const { lang } = useTranslation()
  const original = typeof field === 'number' ? finding.evidence[field]?.quote ?? '' : finding[field] ?? ''
  const inspection = inspectConsistencyFindingMessagesV1(finding)
  if (inspection.state === 'unverified') return <details data-testid="consistency-text-unverified">
    <summary className="cursor-pointer text-[11px] text-text-muted">{displayConsistencyFinding(lang, 'recordedText')}</summary>
    <span data-i18n-original-content="consistency-unverified-field">{original}</span>
  </details>
  const ref = inspection.state === 'system'
    ? typeof field === 'number' ? inspection.messages.evidence[field] : inspection.messages[field] : null
  if (!ref) return <span data-i18n-original-content="consistency-review">{original}</span>
  return <>{displayConsistencyFindingParts(lang, ref).map((part, index) => part.original && part.kind === 'parameter'
    ? <span key={index} data-i18n-original-content="consistency-message-parameter" data-i18n-parameter={part.name}>{part.text}</span>
    : <span key={index}>{part.text}</span>)}</>
}
