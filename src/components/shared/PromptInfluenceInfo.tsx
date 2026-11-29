import type { ChatMessage } from '../../lib/types'
import type { AgentContextEvidence } from '../../lib/agent/context-policy'
import type { PromptExecutionEvidenceV1 } from '../../lib/agent/prompt-execution'
import { CONTINUITY_CORE_START, CONTINUITY_CORE_END } from '../../lib/ai/chapter-memory/continuity-envelope'
import { useTranslation } from '../../i18n'
import { masterUITranslator, displayMasterUIParts } from '../../i18n/master-ui'
import { displayPromptModulePurposeV1 } from '../../i18n/prompt-library-labels'
import { formatNumber } from '../../i18n/format'
import { LEGACY_AUTHOR_PRIORITY_WITNESS_V1, promptOutputConstraintLocalesV1 } from '../../i18n/prompt-evidence'

const SOURCES = [
  ['creativeRules', 'influenceCreativeRules', 'influenceCreativePurpose'],
  ['worldRules', 'influenceWorldRules', 'influenceWorldPurpose'],
  ['userStyleProfile', 'influenceStyle', 'influenceStylePurpose'],
  ['references', 'influenceReferences', 'influenceReferencesPurpose'],
] as const
const DELIVERY = { full: 'influenceFull', compressed: 'influenceCompressed', truncated: 'influenceTruncated', none: 'influenceNone' } as const
const LANGUAGES = { 'zh-CN': 'influenceLangChinese', en: 'influenceLangEnglish', fr: 'influenceLangFrench', de: 'influenceLangGerman', it: 'influenceLangItalian', es: 'influenceLangSpanish' } as const
type ContextSources = Pick<AgentContextEvidence, 'included' | 'omitted' | 'trimmed' | 'sourceEvidence'>

/** Only the supplied frozen evidence and actual messages are described. No
 * active-template lookup, request rewrite, DB read or mutable locale inference. */
export default function PromptInfluenceInfo({ context, prompt, messages }: { context?: ContextSources; prompt?: PromptExecutionEvidenceV1; messages?: ChatMessage[] }) {
  const { lang } = useTranslation(), t = masterUITranslator(lang)
  const instructions = messages?.filter(message => message.role === 'system' || message.role === 'user').map(message => message.content).join('\n') ?? ''
  const state = (key: string) => {
    if (!context) return t('influenceNoEvidence')
    if (context.trimmed.includes(key)) return t('influenceTrimmed')
    const source = context.sourceEvidence?.find(item => item.key === key)
    if (source) return t(DELIVERY[source.delivery])
    return t(context.included.includes(key) ? 'influenceLegacyIncluded' : 'influenceNotIncluded')
  }
  const number = (value: number | null) => value == null ? t('influenceByConfig') : formatNumber(lang, value, { maximumSignificantDigits: 21 })
  const roles = { system: t('influenceRoleSystem'), user: t('influenceRoleUser'), assistant: t('influenceRoleAssistant') }
  return <details className="rounded border border-border/60 p-2 text-xs" aria-label={t('influenceAria')}>
    <summary className="cursor-pointer text-text-secondary">{t('influenceTitle')}</summary>
    <div className="mt-2 space-y-2 text-text-muted">
      {prompt && <>
        {prompt.templateScope === 'user'
          ? <p>{displayMasterUIParts(lang, 'influenceFrozenUser', { name: prompt.templateName }).map((part, index) => part.kind === 'parameter' ? <span key={index} data-i18n-original-content="frozen-user-template-name">{part.text}</span> : part.text)}</p>
          : <p>{t('influenceFrozenSystem', { module: displayPromptModulePurposeV1(lang, prompt.moduleKey) })}</p>}
        <p>{t('influenceTemplateMetadata', { module: prompt.moduleKey, temperature: number(prompt.effectiveTemperature), limit: number(prompt.effectiveMaxTokens) })}</p>
        {prompt.templateScope === 'system' && <details><summary>{t('influenceOriginalName')}</summary><pre data-i18n-original-diagnostic="frozen-system-template-name" className="whitespace-pre-wrap break-words">{prompt.templateName}</pre></details>}
      </>}
      <p>{t('influenceOverrides')}</p>
      {context && <table className="w-full text-left"><thead><tr><th>{t('sourceHeader')}</th><th>{t('influencePurposeHeader')}</th><th>{t('influenceStateHeader')}</th></tr></thead><tbody>{SOURCES.map(([key, label, purpose]) => <tr key={key}><td className="py-1 pr-2">{t(label)}</td><td className="pr-2">{t(purpose)}</td><td>{state(key)}</td></tr>)}</tbody></table>}
      {messages && <>
        <p>{t('influenceFinalMessages', { roles: messages.map(message => roles[message.role]).join(' → ') })}</p>
        {instructions.includes(LEGACY_AUTHOR_PRIORITY_WITNESS_V1) && <p>{t('influenceAuthorPriority')}</p>}
        {instructions.includes(CONTINUITY_CORE_START) && instructions.includes(CONTINUITY_CORE_END) && <p>{t('influenceContinuity')}</p>}
        {promptOutputConstraintLocalesV1(messages).map(locale => <p key={locale}>{t('influenceLanguage', { language: t(LANGUAGES[locale]) })}</p>)}
      </>}
      <p>{t('influenceBoundary')}</p>
    </div>
  </details>
}
