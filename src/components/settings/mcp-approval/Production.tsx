import { ProjectCopyMessage as SfProjectMessage2 } from "../../../i18n/project-copy-react"
import { useTranslation } from '../../../i18n'
import { useProjectCopy as useConsentCopy } from '../../../i18n/project-copy-react'
import { ProjectCopyMessage as SfProjectMessage } from "../../../i18n/project-copy-react"
import { TEXT_OPEN_WORLD_FEEDBACK_MESSAGES_V1, type TextOpenWorldExperienceFeedbackDraftV1 } from '../../../lib/open-world/experience-feedback-form'
import type { McpApproval } from '../../../lib/storyforge-mcp/application'

export function ChatExperienceSummary({ summary }: { summary: NonNullable<McpApproval['chatExperience']>['summary']; zh: boolean }) {
  const consentCopy = useConsentCopy()
  return <div className="space-y-1">
    {summary.experienceInfo && <div className="whitespace-pre-wrap">
      <p>{summary.experienceInfo.author}</p><p>{summary.experienceInfo.attribution}</p><p>{summary.experienceInfo.usageTerms}</p>
    </div>}
    <p>{summary.actors.map(actor => actor.name).join(' · ')}</p>
    <p>{summary.opening.scenes.map(scene => scene.title).join(' · ')}</p>
    {!!summary.credits.length && <details><summary>{consentCopy.text('/source_2fee39cf17deeda804630135')}</summary>
      {summary.credits.map((credit, index) => <p key={index}>{[credit.name, credit.creator, credit.version].filter(Boolean).join(' · ')}</p>)}
    </details>}
    {!!summary.media.length && <details><summary>{consentCopy.text('/source_83528486db50f9bcc7ae719a')} · {summary.media.length}</summary>
      {summary.media.map((asset, index) => <p key={index}>{asset.name} · {asset.license}</p>)}
    </details>}
  </div>
}

export function ProductResumeReview({ review, restored }: { review: McpApproval['productResume']; zh: boolean; restored?: string }) {
  const consentCopy = useConsentCopy()
  if (!review) return null
  return <div className="mt-2 max-h-64 space-y-1 overflow-auto break-words text-sm">
    <p><SfProjectMessage2 id="/source_b41761a0f9a15eab25368de1" params={{p0: (review.buildNumber), p1: (consentCopy.text('/source_8b479040cb58b16f0b8e72c9')), p2: (restored ?? review.resumeState), p3: (review.controlEpoch)}} /></p>
    <p className="break-all">{consentCopy.text('/source_5e14dd91c12e6ced6fc89734')} · <code>{review.planHash}</code></p>
    {review.reservations.length > 0 && <>
      <p>{review.accounting === 'confirmed-not-charged'
        ? (consentCopy.text('/source_a9d0c7a76e12956b16ffe75b'))
        : (consentCopy.text('/source_d96ba5207be359879c178e0a'))}</p>
      <ul>{review.reservations.map(item => <li key={`${item.runId}:${item.attempt}:${item.controlEpoch}`}><SfProjectMessage2 id="/source_e6168255a3b9c07e650dc04b" params={{p0: (item.taskKey), p1: (item.runId), p2: (item.attempt), p3: (item.controlEpoch), p4: (<code>{JSON.stringify(item.upperBoundUsage)}</code>)}} /></li>)}</ul>
    </>}
  </div>
}

export function ProductTaskEvidenceReview({ evidence }: { evidence: McpApproval['productTaskEvidence']; zh: boolean }) {
  const consentCopy = useConsentCopy()
  if (!evidence) return null
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p><SfProjectMessage2 id="/source_630eed2bd923232e7a411813" params={{p0: (evidence.buildNumber), p1: (evidence.taskKey), p2: (evidence.runId)}} /></p>
    <p>{consentCopy.text('/source_d0078307486cad12963ee84e')} · {evidence.kind} · {consentCopy.text('/source_58a823852f8a9b10d8f8f2d5')} {evidence.attempt}</p>
    <p><code>{evidence.contentHash}</code></p>
  </div>
}

export function ProductPerformanceApproval({ review }: { review: McpApproval['productPerformance']; zh: boolean }) {
  const consentCopy = useConsentCopy()
  if (!review) return null
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p><SfProjectMessage2 id="/source_4e07e4e2a0d7fc0dc41abf90" params={{p0: (review.buildNumber), p1: (Math.round(review.durationMs / 60_000)), p2: (' '), p3: (consentCopy.text('/source_c0a6680bddbf3738b68c8711'))}} /></p>
    <p>{consentCopy.text('/source_0a7e63b823d8ca8a8e334698')}</p>
  </div>
}

export function ProductMediaApproval({ review }: { review: McpApproval['productMedia']; zh: boolean }) {
  const consentCopy = useConsentCopy()
  if (!review) return null
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p><SfProjectMessage2 id="/source_2c2735b01f67b2d23af0a5c3" params={{p0: (review.buildNumber), p1: (review.assetCount), p2: (consentCopy.text('/source_9db02008dac2d91fc3c97866'))}} /></p>
    <p className="break-all">{consentCopy.text('/source_d32b2f5159ef5926158e9e5d')} · <code>{review.previewHash}</code></p>
    <p>{consentCopy.text('/source_83c3adfcbd36c74167e7da13')}</p>
  </div>
}

export function OpenWorldExperienceFeedbackApproval({ review, draft, onChange }: {
  review: McpApproval['openWorldExperienceFeedback']; draft: TextOpenWorldExperienceFeedbackDraftV1;
  onChange: (draft: TextOpenWorldExperienceFeedbackDraftV1) => void; zh: boolean;
}) {
  const { lang } = useTranslation()
  const consentCopy = useConsentCopy()
  if (!review) return null
  return <fieldset className="mt-3 space-y-3 rounded border border-border p-3 text-sm">
    <legend>{consentCopy.text('/source_64b8013b7bf152000510334b')}</legend>
    <p>{consentCopy.text('/source_c73a6774d91ca0f610a2d634')} #{review.sessionId} · {consentCopy.text('/source_b5ca172146a16d9f1e4de8f1')} #{review.throughSequence}</p>
    <p>{consentCopy.text('/source_3f62c8813119b961d3af61af')}</p>
    <label className="grid gap-1">{consentCopy.text('/source_2ad72bdd12381a5fbf88555c')}
      <select value={draft.category} className="rounded border border-border bg-bg-base p-2"
        onChange={event => onChange({ ...draft, category: event.target.value as TextOpenWorldExperienceFeedbackDraftV1['category'] })}>
        {Object.entries(TEXT_OPEN_WORLD_FEEDBACK_MESSAGES_V1).map(([key, label]) =>
          <option key={key} value={key}>{label.formatNative(lang)}</option>)}
      </select>
    </label>
    <label className="grid gap-1">{consentCopy.text('/source_7ab09364bbb821490ad728f8')}
      <textarea value={draft.note} maxLength={2000} className="w-full rounded border border-border bg-bg-base p-2"
        onChange={event => onChange({ ...draft, note: event.target.value, sourceTextExcluded: false })} />
    </label>
    <label className="flex items-start gap-2">
      <input type="checkbox" checked={draft.sourceTextExcluded} onChange={event => onChange({ ...draft, sourceTextExcluded: event.target.checked })} />
      {consentCopy.text('/source_1f9310e36365beb075f1cade')}
    </label>
  </fieldset>
}

export function ProductRuntimeApproval({ review }: { review: McpApproval['productRuntime']; zh: boolean }) {
  const consentCopy = useConsentCopy()
  if (!review) return null
  const source = review.kind === 'preview' ? (consentCopy.text('/source_d32b2f5159ef5926158e9e5d')) : (consentCopy.text('/source_6f2a12d64896cdcdd236a52e'))
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p>{review.productType} · {review.label}</p>
    <p className="break-all">{source} · <code>{review.sourceHash}</code></p>
    <p className="break-all">{consentCopy.text('/source_a65ca5748276b10192800164')} · <code>{review.runtimeSourceHash}</code></p>
    {review.worldGroupId && <p>{consentCopy.text('/source_5558b33b1d0f006313f90730')} · #{review.worldGroupId}</p>}
  </div>
}

export function ProductBlockerReview({ review }: { review: McpApproval['productBlocker']; zh: boolean }) {
  const consentCopy = useConsentCopy()
  if (!review) return null
  const { accounting, action, buildNumber, disposition, draft, failureCode, note, originalResponse, taskKey } = review
  const actions = {
    'author-edit': consentCopy.text('/source_5a7b210c2dda0241f1cb3920'),
    'accept-product-private-expansion': consentCopy.text('/source_8ec89328019cdf32f62afa46'),
    'retry-source-review': consentCopy.text('/source_ddca9303ff95cbab04b63d93'),
    'confirm-character-anchors': consentCopy.text('/source_dd9d64690524e4b9b8c089bc'),
    'cancel-build': consentCopy.text('/source_ac8865081a5c8ccc5845332b'),
    'change-capability': consentCopy.text('/source_b8a665d7ee6bb24dc2e93c2b'),
    retry: consentCopy.text('/source_cd6ca5e8282933d2898a440e'),
  }
  return <div className="mt-2 max-h-64 space-y-1 overflow-auto break-words text-sm">
    <p><SfProjectMessage id="/source_f0c4507b08b834d956a0fbc4" params={{p0: (buildNumber), p1: (taskKey ?? failureCode)}} /></p>
    {review.decision && <pre className="whitespace-pre-wrap">{JSON.stringify(review.decision, null, 2)}</pre>}
    <p>{actions[action]}</p>
    {accounting && <div>
      <p>{disposition === 'confirmed-not-charged'
        ? (consentCopy.text('/source_3d7e73aa3d7799aff1b9abe6'))
        : (consentCopy.text('/source_f802470e7229f8ca0cac7573'))}</p>
      <p><SfProjectMessage2 id="/source_b4f9355b08483d9e393750e7" params={{p0: (accounting.runId), p1: (consentCopy.text('/source_58a823852f8a9b10d8f8f2d5')), p2: (accounting.attempt), p3: (' · '), p4: (consentCopy.text('/source_4a362f46769c02ad4323626c')), p5: (accounting.controlEpoch)}} /></p>
      {accounting.upperBoundUsage && <p>{consentCopy.text('/source_64c0d8bd244e9bfeb4c099ce')} ·
        {' '}<code>{JSON.stringify(accounting.upperBoundUsage)}</code></p>}
    </div>}
    {originalResponse && <p><SfProjectMessage2 id="/source_30b7e2f41014d06d22b4a042" params={{p0: (consentCopy.text('/source_7262ea53b67df7da1e52c207')), p1: (originalResponse.captureRunId), p2: (<code>{originalResponse.rawResponseHash}</code>)}} /></p>}
    {note && <p className="whitespace-pre-wrap">{note}</p>}
    {draft && <pre className="whitespace-pre-wrap">{draft}</pre>}
  </div>
}

export function CreatorEditFields({ fields }: {
  fields: import('../../../lib/storyforge-mcp/open-world-creator-edit').McpCreatorFieldReview[]; zh: boolean
}) {
  const consentCopy = useConsentCopy()
  const display = (value: unknown) => typeof value === 'string' && value.trim() ? value : JSON.stringify(value, null, 2)
  return <dl className="max-h-64 space-y-3 overflow-auto break-words">
    {fields.map(field => <div key={field.fieldId} className="rounded border border-border p-2">
      <dt className="font-medium">{field.label} <code className="break-all text-xs">{field.pointer}</code></dt>
      <dd className="grid gap-2 sm:grid-cols-2">
        <div className="min-w-0"><span className="text-text-muted">{consentCopy.text('/source_7b8501adb64df70bc49a7112')}</span>
          <pre className="whitespace-pre-wrap break-words">{field.base === undefined ? (consentCopy.text('/source_27f900eb7533cecb7dc0e282')) : display(field.base)}</pre></div>
        <div className="min-w-0"><span className="text-text-muted">{consentCopy.text('/source_0bd3c610921b3cfdeb6a5283')}</span>
          <pre className="whitespace-pre-wrap break-words">{display(field.value)}</pre></div>
      </dd>
    </div>)}
  </dl>
}

export function TtrpgProductionOriginalReview({ review }: { review: McpApproval['ttrpgProductionOriginal']; zh: boolean }) {
  const consentCopy = useConsentCopy()
  if (!review) return null
  const confirmation = {
    retain: consentCopy.text('/source_2b178dfa7282bfdd9684e5a8'),
    query: consentCopy.text('/source_5664f58e630d29e2c261f00f'),
    book: review.disposition === 'use-native-token-usage' ? (consentCopy.text('/source_0db4403b08bd46e610e1b29a'))
      : (consentCopy.text('/source_af4a14b5a8c713cd96f7b527')),
    'raw-response': consentCopy.text('/source_7fbe3e28c0138d4e526fd0a8'),
    'author-draft': consentCopy.text('/source_0bcc013c4c879b816c5933af'),
  }
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p><SfProjectMessage id="/source_ff748ad2a5766e287a9c4a12" params={{p0: (review.buildNumber), p1: (review.taskKey), p2: (review.model && <> · {review.model}</>)}} /></p>
    <p><SfProjectMessage2 id="/source_af0d8bf78a12f1503b1672a3" params={{p0: (review.runId), p1: (consentCopy.text('/source_58a823852f8a9b10d8f8f2d5')), p2: (review.attempt)}} /></p>
    <p>{confirmation[review.kind]}</p>
    {review.requestHash && <p>{consentCopy.text('/source_edf1fabfd8b0215e60b452d1')} · <code>{review.requestHash}</code></p>}
    {review.proof && <p>{consentCopy.text('/source_47deaaee3bc0c77666a7527f')} #{review.proof.runId} · <code>{review.proof.hash}</code></p>}
    {review.usage != null && <p>{consentCopy.text('/source_f2255d1dcbaadfb5b3ffe6c5')} · <code>{JSON.stringify(review.usage)}</code></p>}
    {review.authorizationBlocked && <p>{consentCopy.text('/source_82c4e7e9097f4cc51caaa0aa')}</p>}
  </div>
}

export function TtrpgProductionRevisionReview({ review }: { review: McpApproval['ttrpgProductionRevision']; zh: boolean }) {
  const consentCopy = useConsentCopy()
  if (!review) return null
  if (review.kind === 'budget') return <div className="mt-2 space-y-1 break-words text-sm">
    <p><SfProjectMessage2 id="/source_49b51f9bfd488dd8f5b4fbb6" params={{p0: (consentCopy.text('/source_4d6e8bcdb06a86c1c20a9863')), p1: (review.nextBuildNumber)}} /></p>
    <p>{consentCopy.text('/source_eae5d6b00f83f721ec5b2414')} {review.priorBudget.maximumModelCalls} → {review.values.maximumModelCalls}</p>
    <p>{consentCopy.text('/source_5e3a328099b25a8cf7b329d9')} {review.priorBudget.maximumInputTokens} → {review.values.maximumInputTokens}</p>
    <p>{consentCopy.text('/source_fd262eb9658148c5b0dfc8b6')} {review.priorBudget.maximumOutputTokens} → {review.values.maximumOutputTokens}</p>
    <p>{consentCopy.text('/source_d924d3fdbb704fc7c71555fb')}</p>
  </div>
  return <div className="mt-2 max-h-64 space-y-1 overflow-auto break-words text-sm">
    <p><SfProjectMessage2 id="/source_5a6dbebdd5deef47896781c5" params={{p0: (review.buildNumber), p1: (review.artifactKey), p2: (review.version)}} /></p>
    <p>{consentCopy.text('/source_3dc5e6701e884fca260ef22b')} · <code>{review.contentHash}</code></p>
    {review.kind === 'source' && <p>{consentCopy.text('/source_74619e63d3d3fdb6b15e832d')}</p>}
    {review.kind === 'book-no-dispatch' && <>
      <p>{consentCopy.text('/source_4034c4c6fa1c9b4bfcf8b702')}</p>
      {review.attempts.map(attempt => <p key={`${attempt.taskKey}:${attempt.controlEpoch}:${attempt.attempt}`}>
        {attempt.taskKey} · #{attempt.attempt} · {attempt.classification}
      </p>)}
    </>}
    {review.kind === 'content' && <>
      <p>{review.note}</p>
      {review.tasks.map(task => <p key={task.taskKey}>{task.taskKey} · {task.execution}</p>)}
      <pre className="whitespace-pre-wrap">{review.draft}</pre>
    </>}
  </div>
}
