import {getProjectCopy as getSfMappedCopy} from "../../i18n/project-copy-browser"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import {getLang as getSfDisplayLocale} from "../../i18n"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback, useEffect, useState } from 'react'
import type { ProductBuildArtifactRecordV1, WorkspaceScope } from '../../lib/types'
import { readAvgRawSoundCandidateV1, readAvgSoundCandidateV1, stageAvgSoundReviewV1, stageAvgSoundChoiceV1 } from '../../lib/avg/sound-workbench-service'
import { confirmAvgWorkspaceInputV1 } from '../../lib/avg/assembly-service'
import { parseAvgAuthorSoundReviewV3, type AvgAuthorSoundEvidenceV1, type AvgSoundReviewCriterionV1, type AvgSoundReviewIssuesV3 } from '../../lib/avg/sound-review-contract'
import { assertAvgSoundReviewMeasuredSelectableV3, avgSoundReviewCriteriaV1 } from '../../lib/avg/sound-review'
import { parseAvgAuthorSoundChoice } from '../../lib/avg/audio-choice-dispatch'
import SoundAuditionPlayer, { type SoundObservation } from './SoundAuditionPlayer'
import OriginalAudioComparisonPlayer from './OriginalAudioComparisonPlayer'

const LABELS: Record<AvgSoundReviewCriterionV1, string> = { get 'purpose-fit'() { return getSfMappedCopy().text("/source_98e096bc186450bbeb40346e") }, get 'noise-distortion'() { return getSfMappedCopy().text("/source_7dfd65baff6af8249d854fd1") }, get 'clip-boundaries'() { return getSfMappedCopy().text("/source_5a8ea58d39e797a253993567") }, get 'instrumental-only'() { return getSfMappedCopy().text("/source_5bf58db82ea21a8233e3ee2f") }, get 'loop-seam'() { return getSfMappedCopy().text("/source_d11560a226d73bb8d0f5f2f7") } }
type Selected = Awaited<ReturnType<typeof readAvgSoundCandidateV1>>
type Props = { scope: WorkspaceScope; productionId: number; raw: ProductBuildArtifactRecordV1; processed?: ProductBuildArtifactRecordV1; processingRequired?: boolean
  review?: ProductBuildArtifactRecordV1; pendingReview?: ProductBuildArtifactRecordV1; choice?: ProductBuildArtifactRecordV1; pendingChoice?: ProductBuildArtifactRecordV1
  disabled: boolean; canAdopt: boolean; declaration: string; onPending: (value: boolean) => void
  onAction: (action: () => Promise<void>) => Promise<void>; onReload: () => Promise<void> }
const ref = (row: ProductBuildArtifactRecordV1) => ({ artifactKey: row.artifactKey, version: row.version, contentHash: row.contentHash })
const candidateHash = (row: ProductBuildArtifactRecordV1) => { try { return String(JSON.parse(row.metadataJson).candidateHash ?? '') } catch { return '' } }
function eligible(a: SoundObservation['audition'] | undefined, criterion: AvgSoundReviewCriterionV1, passing: boolean) {
  const heard = !!a && a.playedMs > 0 && !a.muted && a.volume > 0 && a.playbackRate === 1 && !a.seeked
  return heard && (!passing || a.outcome === 'ended' && a.completedCycles >= 1 && a.playedMs >= a.durationMs * a.completedCycles - 1)
    && (criterion !== 'loop-seam' || a.continuousLoops >= 1 && a.completedCycles >= (passing ? 2 : 1) && a.playedMs > a.durationMs)
}
function Summary({ row }: { row: ProductBuildArtifactRecordV1 }) {
  useSfProjectCopy()

  try {
    const r = parseAvgAuthorSoundReviewV3(row.payloadJson)
    return <><p>{r.soundEvidence.note}</p><ul>{r.soundEvidence.checks.map(c => <li key={c.criterion}>{LABELS[c.criterion]}：{c.result === 'pass' ? <SfProjectMessage3 id="/source_636e01e0493f5a9244c19d01" /> : c.result === 'fail' ? <SfProjectMessage2 id="/source_361691222f9aa4f578648123" /> : <SfProjectMessage2 id="/source_a0ab546f6ac14f8bccf7bfa4" />} · {c.note}</li>)}</ul>
      {r.unobserved.map((text, i) => <p key={i}><SfProjectMessage id="/source_67a21481b94efdad66edc670" params={{p0: (text)}} /></p>)}{r.issues.map(i => <p key={i.issueKey}><SfProjectMessage id="/source_6f29c1305ba655683b2251c2" params={{p0: (i.evidence), p1: (i.allowedChange), p2: (i.recheck)}} /></p>)}</>
  } catch { return <p role="alert"><SfProjectMessage id="/source_258c64ae91b8f8c94c0a65cc" /></p> }
}
export default function SoundReviewPanel(props: Props) {
  return <CurrentSoundReview key={`${props.scope.workId}:${props.raw.buildId}:${props.raw.controlEpoch}:${props.raw.artifactKey}:${props.raw.version}:${props.raw.contentHash}:${props.processingRequired ?? false}:${props.processed?.artifactKey ?? ''}:${props.processed?.version ?? ''}:${props.processed?.contentHash ?? ''}:${props.processed?.producerReceiptHash ?? ''}`} {...props}/>
}
function CurrentSoundReview({ scope, productionId, raw, processed, processingRequired = false, review, pendingReview, choice, pendingChoice, disabled, canAdopt, declaration, onPending, onAction, onReload }: Props) {
  const sfProjectCopy = useSfProjectCopy()

  const [selected, setSelected] = useState<Selected | null>(null), [error, setError] = useSfProjectMessageState('')
  const [observation, setObservation] = useState<SoundObservation | null>(null), [checks, setChecks] = useState<AvgAuthorSoundEvidenceV1['checks']>([])
  const [note, setNote] = useState(''), [repair, setRepair] = useState(''), [dirty, setDirty] = useState(false)
  const [audioMode, setAudioMode] = useState<'candidate' | 'original'>('candidate')
  const waitingForProcessing = processingRequired && !processed
  const processedKey = processed?.artifactKey, processedVersion = processed?.version, processedHash = processed?.contentHash
  useEffect(() => {
    let active = true; setSelected(null); setError('')
    if (waitingForProcessing) return () => { active = false }
    void readAvgSoundCandidateV1({ scope, productionId, raw: { artifactKey: raw.artifactKey, version: raw.version, contentHash: raw.contentHash },
      ...(processedKey && processedVersion !== undefined && processedHash ? { processed: { artifactKey: processedKey, version: processedVersion, contentHash: processedHash } } : {}) }).then(value => {
      if (active) { setSelected(value); setChecks(avgSoundReviewCriteriaV1(value.payload).map(criterion => ({ criterion, result: 'unknown', note: '' }))) }
    }).catch(cause => { if (active) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) })
    return () => { active = false }
  }, [scope, productionId, raw.artifactKey, raw.version, raw.contentHash, waitingForProcessing, processedKey, processedVersion, processedHash, setError])
  useEffect(() => { onPending(dirty); return () => onPending(false) }, [dirty, onPending])
  useEffect(() => { if (choice) setDirty(false) }, [choice])
  const observe = useCallback((value: SoundObservation | null) => {
    setObservation(value)
    setChecks(old => old.map(c => c.result === 'pass' && !eligible(value?.audition, c.criterion, true)
      || c.result === 'fail' && !eligible(value?.audition, c.criterion, false) ? { ...c, result: 'unknown' as const } : c))
  }, [])
  const loadOriginal = useCallback(() => readAvgRawSoundCandidateV1({ scope, productionId,
    raw: { artifactKey: raw.artifactKey, version: raw.version, contentHash: raw.contentHash } }),
  [scope, productionId, raw.artifactKey, raw.version, raw.contentHash])
  const switchAudio = (next: typeof audioMode) => { if (next !== audioMode) { observe(null); setAudioMode(next) } }
  const a = observation?.audition
  const complete = !!a && a.outcome === 'ended' && !a.muted && a.volume > 0 && a.playbackRate === 1 && !a.seeked && a.completedCycles >= 1 && a.playedMs >= a.durationMs * a.completedCycles - 1
  const report = (): AvgSoundReviewIssuesV3 => {
    if (!selected) throw new SfProjectCopyError("/source_ddd3ebc3d9aef9ef1c373e15", '准确声音尚未核验')
    const t = selected.payload.requirement.template
    return { schema: 'storyforge.avg.review-issues', version: 3, targetKey: t.requirementKey,
      observations: observation ? ['audio'] : [], unobserved: [...(!complete ? [getSfMappedCopy().text("/source_1cc3af22dd4b8607cdb52ffe")] : []), ...checks.filter(c => c.result === 'unknown').map(c => getSfMappedCopy().text("/source_67a21481b94efdad66edc670", {p0: (`${(LABELS[c.criterion])}`)}))],
      issues: checks.filter(c => c.result === 'fail').map(c => ({ issueKey: `sound.${c.criterion}`, locationKey: t.assetKey, severity: 'blocking', owner: 'media',
        evidence: c.note, allowedChange: repair, impact: getSfMappedCopy().text("/source_aa28613e48b0e4fe74872f3d"), recheck: getSfMappedCopy().text("/source_c532a483ddf833cd174cdca2", {p0: (`${(LABELS[c.criterion])}`)}) })),
      soundEvidence: { audioHash: observation?.audioHash ?? null, requestIdentityHash: selected.payload.requirement.identityHash,
        audition: observation?.audition ?? null, checks, note } }
  }
  let selectable = false
  if (selected && review) { try { assertAvgSoundReviewMeasuredSelectableV3(review.payloadJson, { raw: selected.payload, audio: selected.measurement }); selectable = true } catch { /* retained unknown/failure remains visible */ } }
  const confirmCandidate = (row: ProductBuildArtifactRecordV1) => onAction(async () => {
    await confirmAvgWorkspaceInputV1({ scope, productionId, artifactKey: row.artifactKey, candidateVersion: row.version, candidateHash: candidateHash(row) })
    setDirty(false); await onReload()
  })
  return <section className="avg-sound-review" aria-label={sfProjectCopy.text("/source_9caf16b6cbd755771d1f1478")}>
    {error && <p role="alert">{error}</p>}{waitingForProcessing && <p role="status"><SfProjectMessage id="/source_d16c6b7152a0d6795d0651c2" /></p>}
    {!selected && !error && !waitingForProcessing && <p role="status"><SfProjectMessage id="/source_27f2ede4440983aaebf076b9" /></p>}
    {(processed || waitingForProcessing) && <div className="avg-actions" aria-label={sfProjectCopy.text("/source_ed8ff25efaf00ff9c7248603")}>
      <button className="lf-action" disabled={disabled} aria-pressed={audioMode === 'candidate'} onClick={() => switchAudio('candidate')}><SfProjectMessage id="/source_ca76cec38d25f3bc3f10db56" /></button>
      <button className="lf-action" disabled={disabled} aria-pressed={audioMode === 'original'} onClick={() => switchAudio('original')}><SfProjectMessage id="/source_570cb5c0a9a3381b964befad" /></button>
    </div>}
    {audioMode === 'original' && <OriginalAudioComparisonPlayer identityKey={`${raw.buildId}:${raw.controlEpoch}:${raw.artifactKey}:${raw.version}:${raw.contentHash}`}
      expectedContentHash={raw.contentHash} loadSource={loadOriginal} disabled={disabled}/>}
    {selected && <><h5><SfProjectMessage id="/source_968f4c95ee5ccacd1cbd64e9" params={{p0: (selected.payload.requirement.template.purpose)}} /></h5>
      {processed && <p><SfProjectMessage id="/source_217671fe7c6fc968ebee154b" /></p>}
      <p><SfProjectMessage id="/source_e8669f98c81fc62ba30ee9f2" params={{p0: (selected.measurement.durationMs), p1: (selected.measurement.channelCount)}} /></p>
      {processed && selected.originalMeasurement && <p><SfProjectMessage id="/source_3b9c25530347b4afb248606f" params={{p0: (selected.originalMeasurement.decodedSampleRateHz.toLocaleString(getSfDisplayLocale())), p1: (selected.originalMeasurement.integratedLufs.toFixed(1)), p2: (selected.originalMeasurement.truePeakDbtp.toFixed(1))}} /></p>}
      <p><SfProjectMessage id="/source_78edd044531af3a3c9b4dc70" params={{p0: (processed ? getSfHelperCopy().text("/source_f79a666b74226b33dd3d1f00") : getSfHelperCopy().text("/source_3057417df7f20efb3398a39f")), p1: (selected.measurement.decodedSampleRateHz.toLocaleString(getSfDisplayLocale())), p2: (selected.measurement.integratedLufs.toFixed(1)), p3: (selected.measurement.truePeakDbtp.toFixed(1)), p4: ('loopSeamDbfs' in selected.measurement && <><SfProjectMessage id="/source_3ab5dcde64e699aac1338c10" params={{p0: (selected.measurement.loopSeamDbfs.toFixed(1))}} /></>)}} /></p>
      <p><SfProjectMessage id="/source_10927381b3e8f5d553c46939" /></p>
      <p><SfProjectMessage id="/source_2c5a4b2af2b69e764c1bbb6d" params={{p0: (selected.asset.license), p1: (selected.payload.requirement.dispatch.operation === 'import-licensed-audio' && <a href={selected.payload.requirement.dispatch.source.publisherPage} target="_blank" rel="noreferrer"><SfProjectMessage id="/source_f0019c94355ffb43b305aa70" /></a>)}} /></p>
      {audioMode === 'candidate' && <SoundAuditionPlayer sourceKey={selected.sourceKey} data={selected.data} assetKey={selected.asset.assetKey} contentHash={selected.asset.contentHash}
        requestIdentityHash={selected.payload.requirement.identityHash} durationMs={selected.measurement.durationMs}
        channelCount={selected.measurement.channelCount} loop={selected.payload.requirement.template.cue.loop} variant={processed ? 'processed' : 'original'} disabled={disabled} onObservation={observe}/>}
      <fieldset className="avg-form" disabled={disabled || !canAdopt || !!choice || audioMode !== 'candidate'}><legend><SfProjectMessage id="/source_c8d5c31e4b1f5b3bdbf10766" /></legend>
        {checks.map((check, index) => <div className="avg-assembly-row" key={check.criterion}>
          <label>{LABELS[check.criterion]}<select aria-label={LABELS[check.criterion]} value={check.result} onChange={event => {
            const value = event.target.value as typeof check.result; setDirty(true); setChecks(old => old.map((c, i) => i === index ? { ...c, result: value } : c))
          }}><option value="unknown"><SfProjectMessage id="/source_a0ab546f6ac14f8bccf7bfa4" /></option><option value="pass" disabled={!eligible(a, check.criterion, true)}><SfProjectMessage3 id="/source_636e01e0493f5a9244c19d01" /></option><option value="fail" disabled={!eligible(a, check.criterion, false)}><SfProjectMessage id="/source_361691222f9aa4f578648123" /></option></select></label>
          <label><SfProjectMessage id="/source_f3a4c47cd211dc5acde52a5a" params={{p0: (<input value={check.note} maxLength={2000} onChange={event => { const value = event.target.value; setDirty(true); setChecks(old => old.map((c, i) => i === index ? { ...c, note: value } : c)) }}/>)}} /></label>
        </div>)}
        <label><SfProjectMessage id="/source_6d7745f67d08fcfdb533fc5c" params={{p0: (<textarea value={note} maxLength={4000} onChange={e => { setNote(e.target.value); setDirty(true) }}/>)}} /></label>
        {checks.some(c => c.result === 'fail') && <label><SfProjectMessage id="/source_7b359e8148dc1b20181f909b" params={{p0: (<textarea value={repair} maxLength={4000} onChange={e => { setRepair(e.target.value); setDirty(true) }}/>)}} /></label>}
        <button className="lf-action" disabled={!dirty || !note.trim() || !declaration.trim()} onClick={() => void onAction(async () => {
          await stageAvgSoundReviewV1({ scope, productionId, raw: ref(raw), ...(processed ? { processed: ref(processed) } : {}), report: report(), declaration }); setDirty(false); await onReload()
        })}><SfProjectMessage id="/source_043d1176ffceb0effda74e4a" /></button>
        <button className="lf-action" disabled={!dirty} onClick={() => { setChecks(old => old.map(c => ({ ...c, result: 'unknown', note: '' }))); setNote(''); setRepair(''); setDirty(false) }}><SfProjectMessage id="/source_2343e95ad5b8b0a2f3ebb111" /></button>
      </fieldset></>}
    {review && <details><summary><SfProjectMessage id="/source_2ede5c3fc4ecad2ba3497493" params={{p0: (review.version)}} /></summary><Summary row={review}/></details>}
    {pendingReview && <details open><summary><SfProjectMessage id="/source_3109ef27fc6a643bad05524e" params={{p0: (pendingReview.version)}} /></summary><Summary row={pendingReview}/>
      <button className="lf-action" disabled={disabled || dirty || !canAdopt || !!choice || !selected || audioMode !== 'candidate' || !candidateHash(pendingReview)} onClick={() => void confirmCandidate(pendingReview)}><SfProjectMessage id="/source_4096e8dfe58a9fd70f58283a" /></button></details>}
    {selected && !choice && <button className="lf-action" disabled={disabled || dirty || !!pendingReview || !canAdopt || !selectable || audioMode !== 'candidate' || !declaration.trim()} onClick={() => void onAction(async () => {
      await stageAvgSoundChoiceV1({ scope, productionId, raw: ref(raw), ...(processed ? { processed: ref(processed) } : {}), declaration }); await onReload()
    })}>{processed ? <SfProjectMessage2 id="/source_b0b735468b8db9f5ff98dfa7" /> : <SfProjectMessage2 id="/source_c6e3c028a8aa594a9eada79a" />}</button>}
    {pendingChoice && <details open><summary><SfProjectMessage id="/source_ced75ae40d2b58de1e5a211f" params={{p0: (pendingChoice.version)}} /></summary>
      <p>{parseAvgAuthorSoundChoice(pendingChoice.payloadJson).declaration}</p>
      <button className="lf-action" disabled={disabled || dirty || !canAdopt || !selected || audioMode !== 'candidate' || !candidateHash(pendingChoice)} onClick={() => void confirmCandidate(pendingChoice)}>{processed || processingRequired ? <SfProjectMessage2 id="/source_5d020e6186e664d0b8a712c8" /> : <SfProjectMessage2 id="/source_f92579a2c8a23f390dd5df52" />}</button></details>}
    {choice && <p><SfProjectMessage id="/source_b01f64bc95fac98b13ef84ed" params={{p0: (choice.version)}} /></p>}
    <p><SfProjectMessage id="/source_b47e8a06aadab872b953acc7" /></p>
  </section>
}
