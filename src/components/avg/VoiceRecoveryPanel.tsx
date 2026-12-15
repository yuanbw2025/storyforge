import { useTranslation } from '../../i18n'
import { mediaReviewText } from '../../i18n/product-media-failure'
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import type { ProjectUiMessage as SfNoticeMessage } from '../../i18n/project-message-state'
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { WorkspaceScope } from '../../lib/types'
import { avgVoiceProductionEnabledV3 } from '../../lib/avg/assembly-contract'
import { parseAvgStoredAssemblyBriefV3 } from '../../lib/avg/voice-assembly-storage'
import { parseProductProductionBriefV3 } from '../../lib/product-production/contracts'
import { prepareAvgVoiceRecoveryBriefV1, readAvgRawVoiceCandidateV3, readAvgVoiceRecoveryOptionsV1, type readAvgAssemblyWorkspaceV1 } from '../../lib/avg/assembly-service'
import VoiceAuditionPlayer from './VoiceAuditionPlayer'
import MediaAssetPreview from './MediaAssetPreview'
import { parseAvgAuthorWorkspaceV1 } from '../../lib/avg/author-workspace-contract'

type View = Awaited<ReturnType<typeof readAvgAssemblyWorkspaceV1>>
type Options = Awaited<ReturnType<typeof readAvgVoiceRecoveryOptionsV1>>
const noObservation = () => {} // Read-only comparison never writes an audition or pass.

function RecoveryVoiceAudio({ scope, productionId, item, disabled, onSeen }: {
  scope: WorkspaceScope; productionId: number; item: Options['voices'][number]; disabled: boolean
  onSeen: (key: string, hash: string) => void
}) {
  const [clip, setClip] = useState<Awaited<ReturnType<typeof readAvgRawVoiceCandidateV3>> | null>(null), [error, setError] = useSfProjectMessageState('')
  useEffect(() => {
    let active = true; setClip(null); setError('')
    if (item.version !== null && item.contentHash) void readAvgRawVoiceCandidateV3({ scope, productionId,
      requirementKey: item.requirementKey, version: item.version, contentHash: item.contentHash }).then(value => {
      if (!active) return
      setClip(value); onSeen(item.requirementKey, value.asset.contentHash)
    }).catch(cause => { if (active) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) })
    return () => { active = false }
  }, [scope, productionId, item.requirementKey, item.version, item.contentHash, onSeen, setError])
  return <>{error && <p role="alert">{error}</p>}{!clip && !error && <p><SfProjectMessage id="/source_6508365dc6fd23c5d7bc0453" /></p>}
    {clip && <VoiceAuditionPlayer sourceKey={clip.sourceKey} data={clip.data} assetKey={clip.asset.assetKey}
      contentHash={clip.asset.contentHash} requestIdentityHash={clip.payload.request.identityHash}
      durationMs={clip.payload.measurement.durationMs} maximumDurationMs={clip.payload.requirement.maximumDurationMs}
      text={clip.payload.requirement.text} disabled={disabled} onObservation={noObservation} />}</>
}

export default function VoiceRecoveryPanel({ scope, view, disabled, visible, onPending, onAction, onReload, onNotice }: {
  scope: WorkspaceScope; view: View; disabled: boolean; visible: boolean; onPending: (value: boolean) => void
  onAction: (action: () => Promise<void>) => Promise<void>; onReload: () => Promise<void>; onNotice: (text: SfNoticeMessage) => void
}) {
  const sfProjectCopy2 = useSfProjectCopy2()

  const { lang } = useTranslation()
  const sfProjectCopy = useSfProjectCopy()

  const build = view.details?.build, productionId = view.details?.production.id, stored = view.details?.executionBrief?.avgAssembly
  const eligible = !!build && !build.previewHash && stored?.version === 3 && ['cancelled', 'failed', 'recovery-required'].includes(build.status)
  const pendingBrief = eligible && view.details?.production.status === 'brief-ready' && view.details.brief?.revision !== build?.briefRevision
  const pendingBriefJson = pendingBrief ? view.details?.brief?.briefJson : undefined
  const savedAssembly = useMemo(() => {
    const pending = pendingBriefJson ? parseProductProductionBriefV3(pendingBriefJson).avgAssembly : undefined
    return pending?.version === 3 ? parseAvgStoredAssemblyBriefV3(pending).assembly : null
  }, [pendingBriefJson])
  const [revising, setRevising] = useState(false)
  const [options, setOptions] = useState<Options | null>(null), [error, setError] = useSfProjectMessageState('')
  const [voices, setVoices] = useState<string[]>([]), [images, setImages] = useState<string[]>([])
  const [seenVoices, setSeenVoices] = useState<Record<string, string>>({}), [seenImages, setSeenImages] = useState<Record<string, string>>({})
  const [voiceOpen, setVoiceOpen] = useState(''), [imageOpen, setImageOpen] = useState(''), [reviewed, setReviewed] = useState(false), [dirty, setDirty] = useState(false)
  const markVoiceSeen = useCallback((key: string, hash: string) => setSeenVoices(old => old[key] === hash ? old : { ...old, [key]: hash }), [])
  useEffect(() => { setRevising(false) }, [scope, productionId, build?.id, build?.stateRevision])
  useEffect(() => {
    let active = true; setOptions(null)
    setVoices(revising ? savedAssembly?.voice.recovery?.retained.map(item => item.requirementKey) ?? [] : [])
    setImages(revising ? savedAssembly?.image?.imageRecovery?.retained.map(item => item.requirementKey) ?? [] : [])
    setSeenVoices({}); setSeenImages({})
    setVoiceOpen(''); setImageOpen(''); setReviewed(false); setDirty(false); setError('')
    if (eligible && (!pendingBrief || revising) && productionId) void readAvgVoiceRecoveryOptionsV1(scope, productionId)
      .then(value => { if (active) setOptions(value) }).catch(cause => { if (active) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) })
    return () => { active = false }
  }, [scope, productionId, build?.id, build?.stateRevision, eligible, pendingBrief, revising, savedAssembly, view.draft.revision, setError])
  useEffect(() => { onPending(dirty); return () => onPending(false) }, [dirty, onPending])
  if (!eligible || !productionId || !build) return null
  if (pendingBrief && savedAssembly && !revising) {
    const a = savedAssembly, recovery = a.voice.recovery
    return recovery ? <section aria-label={sfProjectCopy.text("/source_476eb0325d06ce3b0d95d4d9")}><h4><SfProjectMessage id="/source_505ace072a4694001aa84157" /></h4>
      <p><SfProjectMessage id="/source_74c297fe6c449f0a5952c0ec" params={{p0: (recovery.retained.length), p1: (recovery.rerunRequirementKeys.length), p2: (a.image && getSfHelperCopy().text("/source_1883437dae7bfaa50ba65339",{p0:(`${(a.image.imageRecovery?.retained.length ?? 0)}`)}))}} /></p>
      <p><SfProjectMessage id="/source_b8778bdc614622afff1984dd" /></p>
      <p><SfProjectMessage id="/source_556fea420643f856fec47c92" /></p>
      <button className="lf-action" disabled={disabled || !visible} onClick={() => setRevising(true)}><SfProjectMessage id="/source_8e1dab15ba75692e798ffb17" /></button>
    </section> : null
  }
  const voiceReruns = options?.voices.filter(r => !voices.includes(r.requirementKey)) ?? []
  const imageReruns = options?.images?.items.filter(r => !images.includes(r.requirementKey)) ?? []
  const proposedImages = parseAvgAuthorWorkspaceV1(view.draft.editorJson).mediaBatch?.requirements ?? []
  const imageRequestCount = proposedImages.filter(r => !images.includes(r.requirementKey)).length
  const unseenRetained = !!options && (options.voices.some(r => voices.includes(r.requirementKey) && (!r.contentHash || seenVoices[r.requirementKey] !== r.contentHash))
    || options.images?.items.some(r => images.includes(r.requirementKey) && (!r.proof || seenImages[r.requirementKey] !== r.proof.contentHash)))
  const blocked = [...voiceReruns, ...imageReruns].some(r => !!r.retryBlocker)
  const changed = () => { setDirty(true); setReviewed(false) }
  return <section aria-label={sfProjectCopy.text("/source_476eb0325d06ce3b0d95d4d9")}><h4><SfProjectMessage id="/source_029425407373ce339ed829ae" /></h4>
    <p><SfProjectMessage id="/source_364c5ab606a2e5c54b7000f2" /></p>
    {error && <p role="alert">{error}</p>}{!options && !error && <p><SfProjectMessage id="/source_e3a895b3fd5ebbb44dda9e26" /></p>}
    {options?.voices.map((item, index) => <article aria-label={sfProjectCopy2.text("/source_ef079c26fb44ec1ce7afe384", {p0: (`${(index + 1)}`)})} key={item.requirementKey}>
      <p>{item.text}</p><p><SfProjectMessage id="/source_a83cd16269ba1c88d4b13fec" params={{p0: (item.voiceId), p1: (item.costUsd === null ? getSfHelperCopy().text("/source_491adf87d06e89b29e72b1f1") : `$${item.costUsd}`)}} /></p>
      {item.asset && item.contentHash && item.version !== null ? <>
        <button className="lf-action" disabled={disabled} onClick={() => setVoiceOpen(voiceOpen === item.requirementKey ? '' : item.requirementKey)}><SfProjectMessage id="/source_ae853811ac72fc952558f1f1" params={{p0: (index + 1)}} /></button>
        {visible && voiceOpen === item.requirementKey && <RecoveryVoiceAudio key={`${build.id}:${item.requirementKey}:${item.contentHash}`} scope={scope} productionId={productionId} item={item} disabled={disabled} onSeen={markVoiceSeen} />}
        <label><SfProjectMessage id="/source_2c9a5273ae8e893867c727c5" params={{p0: (<input type="checkbox" checked={voices.includes(item.requirementKey)} disabled={disabled || seenVoices[item.requirementKey] !== item.contentHash}
          onChange={e => { setVoices(e.target.checked ? [...voices, item.requirementKey] : voices.filter(k => k !== item.requirementKey)); changed() }} />)}} /></label>
      </> : <p><SfProjectMessage id="/source_beab314548cd70def0dd0519" params={{p0: (mediaReviewText(item, 'issue', lang))}} /></p>}
      {!voices.includes(item.requirementKey) && item.retryBlocker && <p role="alert">{mediaReviewText(item, 'retryBlocker', lang)}</p>}
    </article>)}
    {options?.images && <section aria-label={sfProjectCopy.text("/source_ecfc20db54e071781e7b825a")}><h5><SfProjectMessage id="/source_bc6a94dbbb974f6eef4b2847" /></h5>
      {options.images.items.map(item => <article key={item.requirementKey}><strong>{item.name}</strong>
        {item.asset && item.proof ? <><button className="lf-action" disabled={disabled} onClick={() => setImageOpen(imageOpen === item.requirementKey ? '' : item.requirementKey)}><SfProjectMessage id="/source_2a056325bd0385b1051149cb" params={{p0: (item.name)}} /></button>
          {visible && imageOpen === item.requirementKey && <MediaAssetPreview scope={scope} productionId={productionId} asset={item.asset}
            raw={{ requirementKey: item.requirementKey, version: item.proof.artifactVersion, contentHash: item.proof.contentHash, retained: true }}
            onObserved={() => setSeenImages(old => old[item.requirementKey] === item.proof!.contentHash ? old : { ...old, [item.requirementKey]: item.proof!.contentHash })} />}
          <label><SfProjectMessage id="/source_de5eb7f58ae6f75d291d324f" params={{p0: (<input type="checkbox" checked={images.includes(item.requirementKey)} disabled={disabled || seenImages[item.requirementKey] !== item.proof.contentHash}
            onChange={e => { setImages(e.target.checked ? [...images, item.requirementKey] : images.filter(k => k !== item.requirementKey)); changed() }} />), p1: (item.name)}} /></label>
        </> : <p><SfProjectMessage id="/source_1f66d233b231a485261fd0a3" params={{p0: (mediaReviewText(item, 'issue', lang))}} /></p>}
        {!images.includes(item.requirementKey) && item.retryBlocker && <p role="alert">{mediaReviewText(item, 'retryBlocker', lang)}</p>}
      </article>)}
    </section>}
    <p><SfProjectMessage id="/source_c3e48acd2236528dfbb35787" params={{p0: (voices.length), p1: (voiceReruns.length), p2: (images.length), p3: (imageRequestCount)}} /></p>
    <label><SfProjectMessage id="/source_28598dd2e0323d355ba4cef7" params={{p0: (<input type="checkbox" checked={reviewed} disabled={disabled || !options || unseenRetained} onChange={e => { setReviewed(e.target.checked); setDirty(true) }} />)}} /></label>
    <button className="lf-action" disabled={disabled || !options || !reviewed || unseenRetained || blocked || !avgVoiceProductionEnabledV3()} onClick={() => void onAction(async () => {
      await prepareAvgVoiceRecoveryBriefV1({ scope, productionId, expectedDraftRevision: view.draft.revision, expectedBuildId: options!.buildId,
        expectedBuildRevision: options!.buildRevision, retainedRequirementKeys: voices,
        ...(options!.images ? { retainedImageRequirementKeys: images } : {}),
        declaration: '作者明确保留本次勾选的准确原音频/原图，其他项在新版本明确开始后至多各请求一次；保留项重新评审/审听和采用，原始结果、失败和未知费用不改写。' })
      setDirty(false); setRevising(false); await onReload(); onNotice(new SfProjectCopyText("/source_56741126ef082ae0a561d9bd", '图音恢复方案已保存，尚未开始。请到制作页核对并明确开始新版本。'))
    })}><SfProjectMessage id="/source_a2b8d95213d1e7b3847e3f83" /></button>
    {dirty && <button className="lf-action" disabled={disabled} onClick={() => { setVoices([]); setImages([]); setReviewed(false); setDirty(false) }}><SfProjectMessage id="/source_e57557e0835e4e966d7d4a1b" /></button>}
    {revising && <button className="lf-action" disabled={disabled} onClick={() => { setRevising(false); setDirty(false) }}><SfProjectMessage id="/source_2501e8e47e49702b281deae1" /></button>}
  </section>
}
