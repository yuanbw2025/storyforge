import type { LangCode } from './catalog'
import { displayTranslation, resolveCatalogMessage } from './core'
import { OutlineRulesCopilotErrorV1, OutlineRulesCopilotGateErrorV1, outlineCopilotMessageParamsV1, outlineCopilotStructuredCauseV1 } from '../lib/agent/outline-rules-errors'
import { OutlineRulesGuardErrorV1 } from '../lib/authoring/outline-rules-errors'
import { outlineRulesGuardFailureTextV1 } from './outline-rules-errors'
import { StructuredOutputPipelineErrorV1 } from '../lib/agent/structured-output-pipeline'
import zh from './domains/outline-rules-copilot-errors/zh-CN.json'
import en from './domains/outline-rules-copilot-errors/en.json'
import fr from './domains/outline-rules-copilot-errors/fr.json'
import de from './domains/outline-rules-copilot-errors/de.json'
import it from './domains/outline-rules-copilot-errors/it.json'
import es from './domains/outline-rules-copilot-errors/es.json'

export const OUTLINE_RULES_COPILOT_ERROR_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
const schemas = ['character-driven-candidate.v1', 'creative-rules-candidate.v1', 'character-revision-plan.v1', 'character-revision-candidate.v1']
export function isOutlineRulesCopilotFailureV1(error: unknown): boolean {
  return error instanceof OutlineRulesCopilotErrorV1 || error instanceof OutlineRulesCopilotGateErrorV1
    || error instanceof StructuredOutputPipelineErrorV1 && schemas.includes(error.evidence.schemaId)
}
export function outlineRulesCopilotFailureTextV1(locale: LangCode, error: unknown): string {
  return displayTranslation(locale, () => {
    const t = (key: keyof typeof zh, params?: Parameters<typeof resolveCatalogMessage>[3]) => resolveCatalogMessage(OUTLINE_RULES_COPILOT_ERROR_CATALOGS, locale, key, params)
    if (error instanceof OutlineRulesCopilotErrorV1) return t(error.key, outlineCopilotMessageParamsV1(error.params, t))
    if (error instanceof OutlineRulesGuardErrorV1) return outlineRulesGuardFailureTextV1(locale, error)
    if (error instanceof OutlineRulesCopilotGateErrorV1) return error.causes.map(cause => outlineRulesCopilotFailureTextV1(locale, cause)).join(t('issueSeparator'))
    if (error instanceof StructuredOutputPipelineErrorV1 && schemas.includes(error.evidence.schemaId)) {
      const cause = outlineCopilotStructuredCauseV1(error)
      if (cause instanceof OutlineRulesCopilotErrorV1 || cause instanceof OutlineRulesGuardErrorV1 || isOutlineRulesCopilotFailureV1(cause)) return outlineRulesCopilotFailureTextV1(locale, cause)
      return error.evidence.issues.map(issue => {
        if (issue.code === 'structured-output-empty') return t('structuredEmpty')
        if (issue.code === 'structured-output-ambiguous-root') return t('structuredAmbiguous')
        if (issue.code === 'structured-output-invalid-json') return t('structuredJson')
        if (issue.code === 'structured-output-root-mismatch') return t(error.evidence.contractShape.root === 'array' ? 'structuredArray' : 'structuredObject')
        if (issue.code === 'structured-output-unknown-field') return t(error.evidence.schemaId === 'creative-rules-candidate.v1' ? 'rulesFields' : error.evidence.schemaId === 'character-driven-candidate.v1' ? 'drivenInvalid' : error.evidence.schemaId === 'character-revision-candidate.v1' ? 'revisionPersistentUnknown' : 'revisionUnknownRoot')
        if (issue.code === 'structured-output-missing-field' && issue.path.startsWith('$.')) return error.evidence.schemaId === 'creative-rules-candidate.v1' ? t('rulesFields') : t('structuredMissing', { field: issue.path.slice(2) })
        return t('structuredSchema')
      }).join(t('issueSeparator'))
    }
    return t('structuredSchema')
  }, { strict: import.meta.env.DEV })
}
/** Known owned diagnostics are already rendered natively. Keep arbitrary
 * underlying diagnostics available, without classifying their text. */
export function outlineRulesCopilotOriginalDiagnosticV1(error: unknown): string | undefined {
  if (error instanceof OutlineRulesCopilotErrorV1) return error.diagnostic === undefined ? undefined : error.diagnostic instanceof Error ? error.diagnostic.message : String(error.diagnostic)
  if (error instanceof OutlineRulesGuardErrorV1) return undefined
  if (error instanceof OutlineRulesCopilotGateErrorV1) {
    const values = error.causes.map(outlineRulesCopilotOriginalDiagnosticV1).filter((value): value is string => value !== undefined)
    return values.length ? values.join('\n') : undefined
  }
  if (error instanceof StructuredOutputPipelineErrorV1 && schemas.includes(error.evidence.schemaId)) {
    const cause = outlineCopilotStructuredCauseV1(error)
    if (cause !== undefined) return outlineRulesCopilotOriginalDiagnosticV1(cause)
    return error.evidence.issues.some(issue => !['structured-output-empty', 'structured-output-ambiguous-root', 'structured-output-invalid-json', 'structured-output-root-mismatch'].includes(issue.code)) ? error.message : undefined
  }
  return error instanceof Error ? error.message : error === undefined || error === null ? undefined : String(error)
}
