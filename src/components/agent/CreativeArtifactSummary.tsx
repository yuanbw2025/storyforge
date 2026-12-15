import { creativeIssueText } from '../../i18n/creative-issues'
import type { CreativeArtifactV1 } from '../../lib/agent/creative-reliability'
import type { NarrativeBriefV1 } from '../../lib/agent/narrative-brief'
import { useTranslation } from '../../i18n'
import { masterUITranslator } from '../../i18n/master-ui'
import { formatNumber } from '../../i18n/format'

const STATUS_VIEW = {
  ready: {
    label: 'artifactReady',
    className: 'border-success/30 bg-success/5 text-success',
  },
  'usable-with-warnings': {
    label: 'artifactWarnings',
    className: 'border-warning/40 bg-warning/5 text-warning',
  },
  'manual-repair': {
    label: 'artifactManualRepair',
    className: 'border-warning/40 bg-warning/5 text-warning',
  },
  blocked: {
    label: 'artifactBlocked',
    className: 'border-error/40 bg-error/5 text-error',
  },
} as const

const REPAIR_LABELS = {
  repaired: 'repairSucceeded',
  partial: 'repairPartial',
  failed: 'repairFailed',
} as const

export default function CreativeArtifactSummary({
  artifact,
  narrativeBrief,
  readOnly = false,
}: {
  artifact: CreativeArtifactV1
  narrativeBrief?: NarrativeBriefV1
  readOnly?: boolean
}) {
  const { lang } = useTranslation(), t = masterUITranslator(lang)
  const count = (value: number) => formatNumber(lang, value)
  const view = STATUS_VIEW[artifact.status]
  const totalTokens = artifact.callEvidence.reduce(
    (sum, call) => sum + (call.totalTokens ?? 0),
    0,
  )
  const tokenEvidenceComplete = artifact.callEvidence.every(call => call.totalTokens != null)
  const totalLatencyMs = artifact.callEvidence.reduce((sum, call) => sum + (call.latencyMs ?? 0), 0)
  const latencyEvidenceComplete = artifact.callEvidence.every(call => call.latencyMs != null)
  const totalCostUsd = artifact.callEvidence.reduce(
    (sum, call) => sum + (call.estimatedCostUsd ?? 0),
    0,
  )
  const costEvidenceComplete = artifact.callEvidence.every(call => call.estimatedCostUsd != null)

  return (
    <section
      aria-label={t('artifactStatusAria')}
      className={`mt-2 rounded border px-2.5 py-2 text-[10px] ${view.className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong className="text-[11px]">{readOnly && artifact.status === 'ready' ? t('artifactSavedReadOnly') : t(view.label)}</strong>
        <span>
          {t('modelCallCount', { count: artifact.callEvidence.length })}
          {tokenEvidenceComplete ? t('tokenUsage', { tokens: count(totalTokens) }) : t('tokenUsageIncomplete')}
        </span>
      </div>
      <p className="mt-1">
        {costEvidenceComplete ? t('estimatedCost', { cost: formatNumber(lang, totalCostUsd, { style: 'currency', currency: 'USD', minimumFractionDigits: 6, maximumFractionDigits: 6 }) }) : t('costUnavailable')}
        {' · '}
        {latencyEvidenceComplete ? t('modelLatency', { latency: count(totalLatencyMs) }) : t('latencyIncomplete')}
      </p>
      {artifact.repair && (
        <p className="mt-1">{t(REPAIR_LABELS[artifact.repair.result])}</p>
      )}
      {artifact.validFragments.length > 0 && artifact.rejectedFragments.length > 0 && (
        <p className="mt-1">
          {t('fragmentOutcome', { valid: count(artifact.validFragments.length), rejected: count(artifact.rejectedFragments.length) })}
        </p>
      )}
      {narrativeBrief && (
        <details className="mt-1.5">
          <summary className="cursor-pointer">{t('storyProgressGoal')}</summary>
          <div className="mt-1 space-y-0.5">
            <p>{t('briefGoal', { value: narrativeBrief.creativeGoal })}</p>
            <p>{t('briefEntry', { value: narrativeBrief.entryState })}</p>
            <p>{t('briefDesire', { value: narrativeBrief.protagonistDesire })}</p>
            <p>{t('briefObstacle', { value: narrativeBrief.obstacle })}</p>
            <p>{t('briefChoice', { value: narrativeBrief.requiredChoice })}</p>
            <p>{t('briefStakes', { value: narrativeBrief.stakes })}</p>
            <p>{t('briefChange', { value: narrativeBrief.exitChange })}</p>
            <p>{t('briefNextPressure', { value: narrativeBrief.nextPressure })}</p>
            {narrativeBrief.mustHonor.length > 0 && (
              <div className="pt-0.5">
                <p>{t('projectEvidence')}</p>
                <ul className="list-disc pl-4">
                  {narrativeBrief.mustHonor.slice(0, 8).map((item, index) => (
                    <li key={`${index}:${item}`}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </details>
      )}
      {artifact.assumptions.length > 0 && (
        <details className="mt-1.5">
          <summary className="cursor-pointer">
            {t('assumptionsCount', { count: artifact.assumptions.length })}
          </summary>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {artifact.assumptions.slice(0, 12).map(assumption => (
              <li key={assumption.id}>{assumption.text}</li>
            ))}
          </ul>
        </details>
      )}
      {artifact.issues.length > 0 && (
        <details className="mt-1.5">
          <summary className="cursor-pointer">{t('issueCount', { count: artifact.issues.length })}</summary>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {artifact.issues.slice(0, 8).map((issue, index) => (
              <li key={`${issue.code}:${issue.path}:${index}`}>{creativeIssueText(lang, issue)}</li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
