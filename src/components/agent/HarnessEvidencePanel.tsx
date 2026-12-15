import PromptInfluenceInfo from '../shared/PromptInfluenceInfo'
import type { AgentContextEvidence } from '../../lib/agent/context-policy'
import type { HarnessLifecycleEvidenceV1 } from '../../lib/agent/harness-evidence'
import type { PromptExecutionEvidenceV1 } from '../../lib/agent/prompt-execution'
import { useTranslation } from '../../i18n'
import { masterUITranslator, type MasterUIKey } from '../../i18n/master-ui'
import { harnessStagePresentationV1 } from '../../i18n/master-evidence'
import { formatNumber } from '../../i18n/format'

const DELIVERY_KEYS = { full: 'deliveryFull', compressed: 'deliveryCompressed', truncated: 'deliveryTruncated', none: 'deliveryNone' } as const
const PROFILE_KEYS = { lean: 'profileLean', balanced: 'profileBalanced', full: 'profileFull' } as const
const STATUS_STYLES = { passed: 'text-success', pending: 'text-accent', blocked: 'text-error', unavailable: 'text-text-muted' } as const

export default function HarnessEvidencePanel({ contextEvidence, lifecycle, promptExecutionEvidence }: { contextEvidence?: AgentContextEvidence; lifecycle?: HarnessLifecycleEvidenceV1; promptExecutionEvidence?: PromptExecutionEvidenceV1 }) {
  const { lang } = useTranslation(), t = masterUITranslator(lang)
  const hash = (value?: string) => value ? `${value.slice(0, 12)}…` : t('noValue')
  const count = (value?: number) => value == null ? t('unknownValue') : formatNumber(lang, value)
  const hashLine = (key: MasterUIKey, value?: string) => <p className="font-mono">{t(key, { value: hash(value) })}</p>
  const context = contextEvidence ?? lifecycle?.contextEvidence, prompt = promptExecutionEvidence ?? lifecycle?.promptExecutionEvidence
  if (!context && !lifecycle && !prompt) return null
  const included = context?.included ?? [], omitted = context?.omitted ?? [], trimmed = context?.trimmed ?? []
  const separator = t('listSeparator')
  return <details className="mt-2 rounded border border-border/60 bg-bg-base px-3 py-2 text-[10px] text-text-muted">
    <summary className="cursor-pointer text-text-secondary">
      <span>{t('evidenceView')}</span>{context ? ` · ${t('evidenceSourceCount', { count: included.length })}` : ''}<span> · {t('harnessRunEvidence')}</span>
    </summary>
    <div className="mt-2 space-y-2 break-words">
      <PromptInfluenceInfo context={context} prompt={prompt} />
      {lifecycle && <div aria-label={t('harnessLifecycleAria')} className="grid gap-1 sm:grid-cols-5">
        {lifecycle.stages.map(item => {
          const view = harnessStagePresentationV1(lang, item, lifecycle)
          return <div key={item.id} className="rounded border border-border/50 bg-bg-surface px-2 py-1.5">
            <p className={STATUS_STYLES[item.status]}>{item.status === 'passed' ? '✓' : item.status === 'pending' ? '…' : item.status === 'blocked' ? '×' : '—'}{' '}{view.label}</p>
            <p className="mt-0.5 leading-4">{view.detail}</p>
            {view.diagnostic !== undefined && <details><summary>{t('evidenceOriginalStage')}</summary><pre data-i18n-original-diagnostic="harness-stage" className="whitespace-pre-wrap break-words">{view.diagnostic}</pre></details>}
          </div>
        })}
      </div>}
      {context && <div>
        <p>{t('contextBudget', { used: count(context.estimatedInputTokens ?? 0), limit: count(context.inputBudgetTokens ?? 0), profile: t(PROFILE_KEYS[context.profile]) })}</p>
        {context.sourceEvidence?.length ? <div className="mt-1 overflow-x-auto">
          <table className="w-full min-w-[34rem] border-collapse text-left">
            <thead><tr className="border-b border-border/50 text-text-secondary">
              <th className="py-1 pr-2 font-medium">{t('evidenceSourceId')}</th><th className="py-1 pr-2 font-medium">{t('deliveryHeader')}</th><th className="py-1 pr-2 font-medium">{t('charactersHeader')}</th><th className="py-1 pr-2 font-medium">{t('evidenceTokens')}</th><th className="py-1 font-medium">{t('originalHashHeader')}</th>
            </tr></thead>
            <tbody>{context.sourceEvidence.map(source => <tr key={source.key} className="border-b border-border/30 last:border-0">
              <td className="py-1 pr-2 text-text-secondary"><code data-i18n-protocol="context-source-key">{source.key}</code></td>
              <td className={source.delivery === 'truncated' ? 'py-1 pr-2 text-warning' : 'py-1 pr-2'}>{t(DELIVERY_KEYS[source.delivery])}</td>
              <td className="py-1 pr-2">{count(source.originalCharacters)} → {count(source.inputCharacters)}</td><td className="py-1 pr-2">{count(source.originalTokens)} → {count(source.inputTokens)}</td>
              <td className="py-1 font-mono" title={source.sourceHash}>{hash(source.sourceHash)}</td>
            </tr>)}</tbody>
          </table>
        </div> : <p className="mt-1">{t('includedSources', { labels: included.join(separator) || t('noValue') })}{t('legacySourceEvidence')}</p>}
        {trimmed.length > 0 && <p className="mt-1 text-warning">{t('removedForBudget', { labels: trimmed.join(separator) })}</p>}
        {omitted.length > 0 && <p className="mt-1">{t('missingOrDisabled', { labels: omitted.join(separator) })}</p>}
      </div>}
      {(lifecycle || prompt) && <div className="grid gap-x-4 gap-y-1 border-t border-border/40 pt-2 sm:grid-cols-2">
        {lifecycle?.runId && <p>{t('evidenceRunId', { id: String(lifecycle.runId) })}</p>}
        {lifecycle?.contentRevisionHash && hashLine('contentRevision', lifecycle.contentRevisionHash)}
        {lifecycle?.contextManifestHash && hashLine('evidenceManifestHash', lifecycle.contextManifestHash)}
        {lifecycle?.candidateHash && hashLine('candidateHash', lifecycle.candidateHash)}
        {lifecycle?.adoptionHash && hashLine('adoptionHash', lifecycle.adoptionHash)}
        {lifecycle?.terminalReceiptHash && hashLine('terminalReceipt', lifecycle.terminalReceiptHash)}
        {prompt && hashLine('promptTemplateHash', prompt.templateHash)}{prompt && hashLine('actualPromptHash', prompt.renderedPromptHash)}
      </div>}
    </div>
  </details>
}
