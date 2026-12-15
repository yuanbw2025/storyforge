import {getProjectCopy as getSfMappedCopy} from "../../i18n/project-copy-browser"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import {getLang as getSfDisplayLocale,useTranslation as useSfFormatLocale} from "../../i18n"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback, useEffect, useState } from 'react'
import type { ProductBuildArtifactRecordV1, WorkspaceScope } from '../../lib/types'
import type { AvgReviewIssuesV1 } from '../../lib/avg/artifact-contract'
import { AVG_VOICE_REVIEW_CRITERIA_V1, type AvgAuthorVoiceEvidenceV1, type AvgVoiceReviewCriterionV1 } from '../../lib/avg/voice-review-contract'
import { assertAvgVoiceReviewMeasuredSelectableV1, parseAvgAuthorVoiceReviewV1 } from '../../lib/avg/voice-review'
import { parseAvgAuthorVoiceChoice } from '../../lib/avg/audio-choice-dispatch'
import { confirmAvgWorkspaceInputV1, readAvgRawVoiceCandidateV3, readAvgVoiceCandidateV3, stageAvgAudioReviewV3, stageAvgVoiceChoiceV3 } from '../../lib/avg/assembly-service'
import VoiceAuditionPlayer from './VoiceAuditionPlayer'
import OriginalAudioComparisonPlayer from './OriginalAudioComparisonPlayer'

const LABELS: Record<AvgVoiceReviewCriterionV1, string> = {
  get 'text-match'() { return getSfMappedCopy().text("/source_a1d216fa1d6671193d3f327e") }, get pronunciation() { return getSfMappedCopy().text("/source_ee457c933d8cbe09f73376a6") }, get delivery() { return getSfMappedCopy().text("/source_b933bce19a6c7c64b203a780") }, get 'clip-boundaries'() { return getSfMappedCopy().text("/source_5a8ea58d39e797a253993567") }, get noise() { return getSfMappedCopy().text("/source_c0b0d4d31c8174789559a942") },
}
const defaults = (): AvgAuthorVoiceEvidenceV1['checks'] => AVG_VOICE_REVIEW_CRITERIA_V1.map(criterion => ({ criterion, result: 'unknown', note: '' }))
type Observation = Pick<AvgAuthorVoiceEvidenceV1, 'audioHash' | 'requestIdentityHash'> & { audition: NonNullable<AvgAuthorVoiceEvidenceV1['audition']> }
type Selected = Awaited<ReturnType<typeof readAvgVoiceCandidateV3>>
type Props = {
  scope: WorkspaceScope; productionId: number; raw: ProductBuildArtifactRecordV1; processed?: ProductBuildArtifactRecordV1; processingRequired?: boolean
  review?: ProductBuildArtifactRecordV1; pendingReview?: ProductBuildArtifactRecordV1
  choice?: ProductBuildArtifactRecordV1; pendingChoice?: ProductBuildArtifactRecordV1
  disabled: boolean; canAdopt: boolean; declaration: string
  onPending: (value: boolean) => void; onAction: (task: () => Promise<void>) => Promise<void>; onReload: () => Promise<void>
}
function candidateHash(row?: ProductBuildArtifactRecordV1) {
  try { return row ? String(JSON.parse(row.metadataJson).candidateHash ?? '') : '' } catch { return '' }
}

function ReviewSummary({ row }: { row: ProductBuildArtifactRecordV1 }) {
  useSfProjectCopy()

  try {
    const report = parseAvgAuthorVoiceReviewV1(row.payloadJson), evidence = report.audioEvidence!
    return <><p>{evidence.note}</p><ul>{evidence.checks.map(c => <li key={c.criterion}>{LABELS[c.criterion]}：{c.result === 'pass' ? <SfProjectMessage3 id="/source_636e01e0493f5a9244c19d01" /> : c.result === 'fail' ? <SfProjectMessage2 id="/source_361691222f9aa4f578648123" /> : <SfProjectMessage2 id="/source_a0ab546f6ac14f8bccf7bfa4" />} · {c.note}</li>)}</ul>
      {report.unobserved.length > 0 && <p><SfProjectMessage id="/source_1b14315811a5ebb645a27a62" params={{p0: (report.unobserved.join('；'))}} /></p>}
      {report.issues.map(issue => <p key={issue.issueKey}><SfProjectMessage id="/source_c95db87d9f6394076b2dd75a" params={{p0: (issue.evidence), p1: (issue.allowedChange), p2: (issue.recheck)}} /></p>)}</>
  } catch { return <p role="alert"><SfProjectMessage id="/source_5594ac0a492467f257574c86" /></p> }
}

function ChoiceSummary({ row }: { row: ProductBuildArtifactRecordV1 }) {
  try {
    const choice = parseAvgAuthorVoiceChoice(row.payloadJson)
    return <><p><SfProjectMessage id="/source_7d764125b16fe70388a1b217" params={{p0: (choice.asset.name), p1: (choice.asset.durationMs)}} /></p><p>{choice.declaration}</p><p><SfProjectMessage id="/source_dc1b0a748be230d86a2de80b" /></p></>
  } catch { return <p role="alert"><SfProjectMessage id="/source_b358a969903dda11736792f5" /></p> }
}

type VoiceMeasurement = Awaited<ReturnType<typeof readAvgVoiceCandidateV3>>['payload']['measurement']
function VoiceMeasurementSummary({ label, measurement }: { label: string; measurement: VoiceMeasurement }) {
  useSfFormatLocale()

  return <p><SfProjectMessage id="/source_4e355a7ee683a29c72517ecb" params={{p0: (label), p1: (measurement.sourceSampleRateHz.toLocaleString(getSfDisplayLocale())), p2: (measurement.decodedSampleRateHz.toLocaleString(getSfDisplayLocale())), p3: (measurement.channelCount), p4: (measurement.integratedLufs.toFixed(1)), p5: (measurement.truePeakDbtp.toFixed(1))}} /></p>
}

/** A single selected clip owns the bytes/URL and native playback generation.
 * Loading, author assessment, pending save, confirmation and selection are
 * distinct operations. Unknown/failed observations remain reviewable.
 */
export default function VoiceReviewPanel(props: Props) {
  return <CurrentVoiceReview key={`${props.scope.workId}:${props.raw.buildId}:${props.raw.controlEpoch}:${props.raw.artifactKey}:${props.raw.version}:${props.raw.contentHash}:${props.processingRequired ?? false}:${props.processed?.version ?? ''}:${props.processed?.contentHash ?? ''}:${props.processed?.producerReceiptHash ?? ''}`} {...props} />
}

function CurrentVoiceReview({ scope, productionId, raw, processed, processingRequired = false, review, pendingReview, choice, pendingChoice,
  disabled, canAdopt, declaration, onPending, onAction, onReload }: Props) {
  const sfProjectCopy = useSfProjectCopy()

  const [selected, setSelected] = useState<Selected | null>(null), [error, setError] = useSfProjectMessageState('')
  const [observation, setObservation] = useState<Observation | null>(null), [checks, setChecks] = useState(defaults)
  const [note, setNote] = useState(''), [repair, setRepair] = useState(''), [dirty, setDirty] = useState(false)
  const [audioMode, setAudioMode] = useState<'candidate' | 'original'>('candidate')
  const waitingForProcessing = processingRequired && !processed
  const locked = !!choice
  const processedVersion = processed?.version, processedContentHash = processed?.contentHash
  useEffect(() => {
    let active = true
    setSelected(null); setError('')
    if (waitingForProcessing) return () => { active = false }
    void readAvgVoiceCandidateV3({ scope, productionId, requirementKey: raw.artifactKey.slice('avg.voice.raw.'.length),
      version: raw.version, contentHash: raw.contentHash,
      ...(processedVersion !== undefined && processedContentHash ? { processed: { version: processedVersion, contentHash: processedContentHash } } : {}) }).then(value => { if (active) setSelected(value) })
      .catch(cause => { if (active) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) })
    return () => { active = false }
  }, [scope, productionId, raw.artifactKey, raw.version, raw.contentHash, waitingForProcessing, processedVersion, processedContentHash, setError])
  useEffect(() => { onPending(dirty); return () => onPending(false) }, [dirty, onPending])
  useEffect(() => { if (locked) setDirty(false) }, [locked])
  const observe = useCallback((value: Observation | null) => {
    setObservation(value)
    const a = value?.audition, complete = a?.outcome === 'ended' && !a.muted && a.volume > 0 && a.playbackRate === 1 && !a.seeked && a.playedMs >= a.durationMs - 1
    const partlyHeard = a && a.playedMs > 0 && !a.muted && a.volume > 0 && a.playbackRate === 1 && !a.seeked
    setChecks(old => old.map(c => !complete && c.result === 'pass' || !partlyHeard && c.result === 'fail' ? { ...c, result: 'unknown' as const } : c))
  }, [])
  const loadOriginal = useCallback(() => readAvgRawVoiceCandidateV3({ scope, productionId,
    requirementKey: raw.artifactKey.slice('avg.voice.raw.'.length), version: raw.version, contentHash: raw.contentHash }),
  [scope, productionId, raw.artifactKey, raw.version, raw.contentHash])
  const switchAudio = (next: typeof audioMode) => { if (next !== audioMode) { observe(null); setAudioMode(next) } }
  const a = observation?.audition
  const complete = !!a && a.outcome === 'ended' && !a.muted && a.volume > 0 && a.playbackRate === 1 && !a.seeked && a.playedMs >= a.durationMs - 1
  const partlyHeard = !!a && a.playedMs > 0 && !a.muted && a.volume > 0 && a.playbackRate === 1 && !a.seeked
  const processedMeasurement = selected?.processedMeasurement && 'sourceSampleRateHz' in selected.processedMeasurement
    ? selected.processedMeasurement : undefined
  const report = (): AvgReviewIssuesV1 => {
    if (!selected) throw new SfProjectCopyError("/source_fc3bd819f7e9ba2ba999abc2", '准确音频尚未核验')
    const r = selected.payload.requirement
    return { schema: 'storyforge.avg.review-issues', version: 1, targetKey: r.requirementKey,
      observations: observation ? ['audio'] : [],
      unobserved: [...(!complete ? [getSfMappedCopy().text("/source_51e966714657e2eb95977af4")] : []), ...checks.filter(c => c.result === 'unknown').map(c => getSfMappedCopy().text("/source_67a21481b94efdad66edc670", {p0: (`${(LABELS[c.criterion])}`)}))],
      issues: checks.filter(c => c.result === 'fail').map(c => ({ issueKey: `audio.${c.criterion}`, locationKey: r.assetKey,
        evidence: c.note, severity: 'blocking' as const, owner: 'media' as const, allowedChange: repair,
        impact: getSfMappedCopy().text("/source_6d8ed53bfdd9cfc4f6f55e7b"), recheck: getSfMappedCopy().text("/source_e80285d15409029a08e0e4ea", {p0: (`${(LABELS[c.criterion])}`)}) })),
      audioEvidence: { audioHash: observation?.audioHash ?? null, requestIdentityHash: selected.payload.request.identityHash,
        audition: observation?.audition ?? null, checks, note } }
  }
  let selectable = false
  if (selected && review) { try { assertAvgVoiceReviewMeasuredSelectableV1(review.payloadJson, {
    requirement: selected.payload.requirement, requestIdentityHash: selected.payload.request.identityHash,
    audio: { contentHash: selected.asset.contentHash, durationMs: selected.asset.durationMs! },
  }); selectable = true } catch { /* Show retained problems; never infer pass. */ } }
  const confirmCandidate = (row: ProductBuildArtifactRecordV1) => onAction(async () => {
    await confirmAvgWorkspaceInputV1({ scope, productionId, artifactKey: row.artifactKey, candidateVersion: row.version, candidateHash: candidateHash(row) })
    setDirty(false); await onReload()
  })
  return <section className="avg-voice-review" aria-label={sfProjectCopy.text("/source_0db6d4bc836f93117fadb183")}>
    {error && <p role="alert">{error}</p>}
    {waitingForProcessing && <p role="status"><SfProjectMessage id="/source_7e654d1d3aee3acf1ab4e85b" /></p>}
    {!selected && !error && !waitingForProcessing && <p role="status"><SfProjectMessage id="/source_9691f4e00f0db86567bf0ebc" /></p>}
    {(processed || waitingForProcessing) && <div className="avg-actions" aria-label={sfProjectCopy.text("/source_76ee196bae8fb2dfca2f3aee")}>
      <button className="lf-action" disabled={disabled} aria-pressed={audioMode === 'candidate'} onClick={() => switchAudio('candidate')}><SfProjectMessage id="/source_0f46f5d7d9aeed916cf361f6" /></button>
      <button className="lf-action" disabled={disabled} aria-pressed={audioMode === 'original'} onClick={() => switchAudio('original')}><SfProjectMessage id="/source_9291d1942b1b02f7ff52ea57" /></button>
    </div>}
    {audioMode === 'original' && <OriginalAudioComparisonPlayer identityKey={`${raw.buildId}:${raw.controlEpoch}:${raw.artifactKey}:${raw.version}:${raw.contentHash}`}
      expectedContentHash={raw.contentHash} loadSource={loadOriginal} disabled={disabled}/>}
    {selected && <>
      <h5><SfProjectMessage id="/source_3472601330e57d46a39257d6" /></h5>
      {processed && <p><SfProjectMessage id="/source_217671fe7c6fc968ebee154b" /></p>}
      <p><SfProjectMessage id="/source_25e28a6eb9545146a1008872" params={{p0: (selected.payload.preset.voiceId), p1: (selected.payload.measurement.durationMs)}} /></p>
      <VoiceMeasurementSummary label={processed ? sfProjectCopy.text('/source_1eb6d1aedc9f1c9f2db59769') : sfProjectCopy.text('/source_5c30918ae84c2d5b04a6cd2c')}
        measurement={processedMeasurement ?? selected.payload.measurement}/>
      {processed && <VoiceMeasurementSummary label={sfProjectCopy.text("/source_ed2bd3df98eaaa68d6010718")} measurement={selected.payload.measurement}/>}
      <p><SfProjectMessage id="/source_10927381b3e8f5d553c46939" /></p>
      <p><SfProjectMessage id="/source_ed40def8f7f8b37415027d09" params={{p0: (selected.payload.preset.rights.declaration)}} /></p><p><SfProjectMessage id="/source_417e033cbbb71574f24a28d8" params={{p0: (selected.payload.preset.rights.reference)}} /></p>
      <p><SfProjectMessage id="/source_08727c5d8a2b717fdb3877ee" params={{p0: (selected.payload.provider.costUsd === null ? getSfHelperCopy().text("/source_491adf87d06e89b29e72b1f1") : `$${selected.payload.provider.costUsd}`)}} /></p>
      {audioMode === 'candidate' && <VoiceAuditionPlayer sourceKey={selected.sourceKey} data={selected.data} assetKey={selected.asset.assetKey}
        contentHash={selected.asset.contentHash} requestIdentityHash={selected.payload.request.identityHash}
        durationMs={selected.asset.durationMs!} maximumDurationMs={selected.payload.requirement.maximumDurationMs}
        text={selected.payload.requirement.text} disabled={disabled} onObservation={observe} />}
      <fieldset className="avg-form" disabled={disabled || !canAdopt || locked || audioMode !== 'candidate'}>
        <legend><SfProjectMessage id="/source_86661f8d9df846edc203869d" /></legend>
        {checks.map((check, index) => <div className="avg-assembly-row" key={check.criterion}>
          <label>{LABELS[check.criterion]}<select aria-label={LABELS[check.criterion]} value={check.result} onChange={event => { setDirty(true); setChecks(old => old.map((c, i) => i === index ? { ...c, result: event.target.value as typeof c.result } : c)) }}>
            <option value="unknown"><SfProjectMessage id="/source_a0ab546f6ac14f8bccf7bfa4" /></option><option value="pass" disabled={!complete}><SfProjectMessage3 id="/source_636e01e0493f5a9244c19d01" /></option><option value="fail" disabled={!partlyHeard}><SfProjectMessage id="/source_361691222f9aa4f578648123" /></option>
          </select></label>
          <label><SfProjectMessage id="/source_f3a4c47cd211dc5acde52a5a" params={{p0: (<input value={check.note} maxLength={2000} onChange={event => { setDirty(true); setChecks(old => old.map((c, i) => i === index ? { ...c, note: event.target.value } : c)) }} />)}} /></label>
        </div>)}
        <label><SfProjectMessage id="/source_1136cb8004f21ddcdb84d3e5" params={{p0: (<textarea value={note} maxLength={4000} onChange={event => { setNote(event.target.value); setDirty(true) }} />)}} /></label>
        {checks.some(c => c.result === 'fail') && <label><SfProjectMessage id="/source_be2439574876efdeec08a6e5" params={{p0: (<textarea value={repair} maxLength={4000} onChange={event => { setRepair(event.target.value); setDirty(true) }} />)}} /></label>}
        <button className="lf-action" disabled={!dirty || !note.trim() || !declaration.trim()} onClick={() => void onAction(async () => {
          await stageAvgAudioReviewV3({ scope, productionId, requirementKey: selected.payload.requirement.requirementKey,
            rawVersion: raw.version, rawContentHash: raw.contentHash,
            ...(processed ? { processed: { version: processed.version, contentHash: processed.contentHash } } : {}), report: report(), declaration })
          setDirty(false); await onReload()
        })}><SfProjectMessage id="/source_d4506e9158f87c48050c61a3" /></button>
        <button className="lf-action" disabled={!dirty} onClick={() => { setChecks(defaults()); setNote(''); setRepair(''); setDirty(false) }}><SfProjectMessage id="/source_a6568585fcc323f16152f7ea" /></button>
      </fieldset>
    </>}
    {review && <details><summary><SfProjectMessage id="/source_85e6f7948bd3c5c749e6ac7c" params={{p0: (review.version)}} /></summary><ReviewSummary row={review}/><p><SfProjectMessage id="/source_6eebc15db814eef1acad9d55" /></p></details>}
    {pendingReview && <details open><summary><SfProjectMessage id="/source_2f8f0057ae15c3ef4a0418d6" params={{p0: (pendingReview.version)}} /></summary><ReviewSummary row={pendingReview}/>
      <button className="lf-action" disabled={disabled || dirty || !canAdopt || locked || !selected || audioMode !== 'candidate' || !candidateHash(pendingReview)} onClick={() => void confirmCandidate(pendingReview)}><SfProjectMessage id="/source_4ff28f39d6ab66bdc4824ed8" /></button></details>}
    {selected && !choice && <button className="lf-action" disabled={disabled || dirty || !canAdopt || !selectable || audioMode !== 'candidate' || !declaration.trim()} onClick={() => void onAction(async () => {
      await stageAvgVoiceChoiceV3({ scope, productionId, requirementKey: selected.payload.requirement.requirementKey,
        rawVersion: raw.version, rawContentHash: raw.contentHash,
        ...(processed ? { processed: { version: processed.version, contentHash: processed.contentHash } } : {}), declaration }); await onReload()
    })}><SfProjectMessage id="/source_11a7dbfde48b3dcf5743e870" /></button>}
    {pendingChoice && <details open><summary><SfProjectMessage id="/source_dea9604d43b871af9f02c0d5" params={{p0: (pendingChoice.version)}} /></summary><ChoiceSummary row={pendingChoice}/>
      <button className="lf-action" disabled={disabled || dirty || !canAdopt || !selected || audioMode !== 'candidate' || !candidateHash(pendingChoice)} onClick={() => void confirmCandidate(pendingChoice)}><SfProjectMessage id="/source_155d71873ce877b3299ab348" /></button></details>}
    {choice && <p><SfProjectMessage id="/source_21379fca5d0e748e0cf61475" params={{p0: (choice.version)}} /></p>}
  </section>
}
