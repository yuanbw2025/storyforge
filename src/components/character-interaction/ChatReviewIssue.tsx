import { useTranslation } from '../../i18n'
import { productProductionText } from '../../i18n/product-production'
import { useProjectCopy } from '../../i18n/project-copy-react'
import MasterFailure from '../agent/MasterFailure'

interface Props {
  issue: { code: string; message: string; severity: string }
  label?: string
  hasReport?: boolean
}

/** The stored issue belongs to the original result. Select the caption by
 * the producer's code and report state without changing the evidence. */
export default function ChatReviewIssue({ issue, label, hasReport }: Props) {
  const { lang } = useTranslation()
  const copy = useProjectCopy()
  const prefix = label ? label + productProductionText(lang, 'labelSeparator') : ''
  let text: string | undefined
  switch (issue.code) {
    case 'author-interpretation-required': text = copy.text('/source_92838f42209ffb8ad2dfbc87'); break
    case 'role-profile-author-review': text = copy.text('/source_78beac5769f087849db23afd'); break
    case 'plan-author-review': text = copy.text('/source_8e0f12e211fc7644a5cf43d8'); break
    case 'source-units-author-review':
      text = hasReport ? copy.text('/source_d74ecdf8d882bdaa3ee42462') : copy.text('/source_ea961f04555e97b8743e37c7')
      break
    case 'source-unit-confirmation-required': text = copy.text('/source_9e37fc1c904de6093cceb2da'); break
    case 'source-unit-confirmation-rejected':
      if (hasReport) text = copy.text('/source_eac64d65c7e0e7f2d950992b')
      break
    case 'source-units-rejected':
      if (hasReport) text = copy.text('/source_253e34e8c8b2b1d6cc07b69c')
      break
    case 'source-suggestion-invalid':
    case 'role-profile-invalid':
    case 'plan-invalid':
      break
    default: text = issue.message
  }
  const className = issue.severity === 'error' ? 'text-danger' : 'text-text-muted'
  if (text !== undefined) return <p className={className}>{prefix}{text}</p>
  // Malformed responses have only the original parser diagnostic, no report.
  return <div className={className}>{label && <strong>{label}</strong>}<MasterFailure error={issue.message} className={className} /></div>
}
