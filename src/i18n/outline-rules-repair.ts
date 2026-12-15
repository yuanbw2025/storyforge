import type { LangCode } from './catalog'
import type { GenerationGateIssue } from '../lib/generation/generation-node'
import { outlineCopilotGateCauseV1, outlineCopilotStructuredCauseV1 } from '../lib/agent/outline-rules-errors'
import { isOutlineRulesCopilotFailureV1, outlineRulesCopilotFailureTextV1, OUTLINE_RULES_COPILOT_ERROR_CATALOGS } from './outline-rules-copilot-errors'
import { OutlineRulesGuardErrorV1 } from '../lib/authoring/outline-rules-errors'
import { outlineRulesGuardFailureTextV1, OUTLINE_RULES_ERROR_CATALOGS } from './outline-rules-errors'
import type { StructuredOutputPipelineErrorV1 } from '../lib/agent/structured-output-pipeline'
import { readCanonGateFindingV1 } from '../lib/agent/canon-validator'
import { inspectConsistencyFindingMessagesV1 } from '../lib/consistency/finding-messages'
import { consistencyFindingMessageParts, CONSISTENCY_FINDING_CATALOGS } from './consistency-findings'
import { captureStructuredOutputRepairV1, structuredOutputRepairTextV1 } from './structured-output-repair-source'

/** Presentation-only resources that can contribute to an outline repair call. */
export function outlineRulesRepairResourcesV1(locale: LangCode) {
  return { instructions: captureStructuredOutputRepairV1(locale).messages,
    copilotErrors: OUTLINE_RULES_COPILOT_ERROR_CATALOGS[locale], guards: OUTLINE_RULES_ERROR_CATALOGS[locale],
    consistency: CONSISTENCY_FINDING_CATALOGS[locale] }
}
export function outlineRulesRepairIssueTextV1(locale: LangCode, issue: GenerationGateIssue, error?: StructuredOutputPipelineErrorV1): string | undefined {
  const cause = error ? outlineCopilotStructuredCauseV1(error) : outlineCopilotGateCauseV1(issue)
  if (cause instanceof OutlineRulesGuardErrorV1) return outlineRulesGuardFailureTextV1(locale, cause)
  if (isOutlineRulesCopilotFailureV1(cause)) return outlineRulesCopilotFailureTextV1(locale, cause)
  const finding = readCanonGateFindingV1(issue)
  if (finding) {
    const inspected = inspectConsistencyFindingMessagesV1(finding)
    if (inspected.state === 'system') return structuredOutputRepairTextV1(captureStructuredOutputRepairV1(locale), 'quote', {
      reason: consistencyFindingMessageParts(locale, inspected.messages.reason).map(part => part.text).join(''), quote: finding.quote,
    })
  }
  return undefined
}
