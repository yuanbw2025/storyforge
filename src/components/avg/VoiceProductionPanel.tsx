import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import type { ProjectUiMessage as SfNoticeMessage } from '../../i18n/project-message-state'
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback, useEffect, useState, type ComponentProps } from 'react'
import type { ProductBuildArtifactRecordV1, WorkspaceScope } from '../../lib/types'
import type { AvgAuthorWorkspaceV1 } from '../../lib/avg/author-workspace-contract'
import { avgVoiceProductionEnabledV3 } from '../../lib/avg/assembly-contract'
import { avgRawVoiceArtifactKeyV1, avgVoiceChoiceArtifactKeyV1, avgVoiceReviewArtifactKeyV1 } from '../../lib/avg/voice-assembly-contract'
import { parseAvgStoredAssemblyBriefV3 } from '../../lib/avg/voice-assembly-storage'
import { readAvgVoiceDraftV1, type AvgVoiceDraftLineV1 } from '../../lib/avg/voice-draft-contract'
import { clearAvgVoiceProductionDraftV1, saveAvgVoiceProductionDraftV1, saveAvgVoiceProcessingDraftV1 } from '../../lib/avg/voice-draft-service'
import { hashAvgSpeechProtocolV1, parseAvgSpeechProtocolV1 } from '../../lib/avg/voice-request-contract'
import { AVG_LOCAL_VOICE_PROVIDER_V1, AVG_LOCAL_VOICE_MODEL_V1, AVG_LOCAL_VOICE_IDS_V1, AVG_LOCAL_VOICE_RIGHTS_REFERENCE_V1, avgLocalVoiceProtocolV1 } from '../../lib/avg/voice-local-profile'
import { readConfiguredAvgVoiceDraftRouteV1 } from '../../lib/avg/media-capability'
import { configureAvgChosenVoiceDraftV3, keepAvgGeneratedVoiceStageDraftV1, type readAvgAssemblyWorkspaceV1 } from '../../lib/avg/assembly-service'
import VoiceReviewPanel from './VoiceReviewPanel'
import VoiceRecoveryPanel from './VoiceRecoveryPanel'
import { stopProductProductionV1 } from '../../lib/product-production/service'
import { canonicalStringify } from '../../lib/agent/run/hash'
import VoiceProcessingDraftPanel from './VoiceProcessingDraftPanel'
import { avgAudioProcessingExecutionReadyV1 } from '../../lib/avg/audio-production-brief'
import { avgProcessedAudioArtifactKeyV1 } from '../../lib/avg/audio-production-contract'
import VoiceLocalRepairPanel from './VoiceLocalRepairPanel'

type View = Awaited<ReturnType<typeof readAvgAssemblyWorkspaceV1>>
type DraftLine = AvgVoiceDraftLineV1 & { voiceId: string; rightsDeclaration: string; rightsReference: string; presetRevision: number }
type PanelProps = {
  scope: WorkspaceScope; view: View; workspace: AvgAuthorWorkspaceV1; disabled: boolean; canEdit: boolean
  canAdopt: boolean; sourcesReady: boolean; declaration: string; visible: boolean; generating: boolean
  onPending: (pending: boolean) => void; onAction: (task: () => Promise<void>) => Promise<void>
  onReload: () => Promise<void>; onGenerate: () => Promise<void>; onCancel: () => void; onNotice: (text: SfNoticeMessage) => void
}

function VoiceBatchEditor({ scope, view, workspace, disabled, canEdit, onPending, onAction, onReload, onNotice }: Pick<PanelProps,
  'scope' | 'view' | 'workspace' | 'disabled' | 'canEdit' | 'onPending' | 'onAction' | 'onReload' | 'onNotice'>) {
 const sfDisplayCopy=useSfDisplayCopy()


  const sfProjectCopy = useSfProjectCopy()

  const saved = workspace.voiceProduction ? readAvgVoiceDraftV1(workspace.voiceProduction).voice : null
  const [local, setLocal] = useState(!saved || saved.protocol.provider === AVG_LOCAL_VOICE_PROVIDER_V1)
  const [model, setModel] = useState(saved?.protocol.model ?? AVG_LOCAL_VOICE_MODEL_V1)
  const [inputLimit, setInputLimit] = useState(saved?.protocol.maximumInputCharacters ?? 4096)
  const [instructions, setInstructions] = useState(saved?.protocol.supportsInstructions ?? false)
  const [instructionLimit, setInstructionLimit] = useState(saved?.protocol.maximumInstructionsCharacters || 2000)
  const [speed, setSpeed] = useState(!!saved?.protocol.speedRange)
  const [minimumSpeed, setMinimumSpeed] = useState(saved?.protocol.speedRange?.minimum ?? 0.5)
  const [maximumSpeed, setMaximumSpeed] = useState(saved?.protocol.speedRange?.maximum ?? 2)
  const [rows, setRows] = useState<DraftLine[]>(() => saved?.batch.requirements.map(r => {
    const preset = saved.batch.presets.find(p => p.presetKey === r.presetKey)!
    return { requirementKey: r.requirementKey, assetKey: r.assetKey, sceneKey: r.sceneKey, lineKey: r.lineKey,
      presetKey: r.presetKey, presetRevision: preset.revision, maximumDurationMs: r.maximumDurationMs,
      performance: structuredClone(r.performance), voiceId: preset.voiceId,
      rightsDeclaration: preset.rights.declaration, rightsReference: preset.rights.reference }
  }) ?? [])
  const [pending, setPending] = useState(false)
  useEffect(() => { onPending(pending); return () => onPending(false) }, [pending, onPending])
  const change = (action: () => void) => { action(); setPending(true) }
  const update = (index: number, update: (row: DraftLine) => void) => change(() => setRows(old => old.map((r, i) => {
    if (i !== index) return r
    const next = structuredClone(r); update(next)
    if (old.some((other, j) => j !== i && other.presetKey === next.presetKey)
      && (next.voiceId !== r.voiceId || next.rightsDeclaration !== r.rightsDeclaration || next.rightsReference !== r.rightsReference)) {
      next.presetKey = `voice.preset.${crypto.randomUUID()}`; next.presetRevision = 1
    }
    return next
  })))
  const lineOptions = workspace.scripts.flatMap(script => script.lines.map((line, index) => ({ sceneKey: script.sceneKey, line,
    label: sfProjectCopy.text('/source_928d2148516239fcaa186b31', { p0: workspace.systemPlan.scenes.find(s => s.key === script.sceneKey)?.title ?? sfProjectCopy.text('/source_f7031b9aa0db417bd1e4073d'), p1: index + 1 }) })))
  const save = async () => {
    const route = local ? undefined : await readConfiguredAvgVoiceDraftRouteV1({ projectId: scope.projectId, model })
    const protocol = local ? await avgLocalVoiceProtocolV1() : parseAvgSpeechProtocolV1({ schema: 'storyforge.avg.speech-protocol', version: 1,
      adapterId: 'storyforge.avg.compatible-speech.v1', provider: 'agnes', model, ...route,
      voices: [...new Set(rows.map(r => r.voiceId))].map(voiceId => ({ voiceId, locales: ['zh-CN'] })), outputFormat: 'wav',
      maximumInputCharacters: inputLimit, supportsInstructions: instructions,
      maximumInstructionsCharacters: instructions ? instructionLimit : 0,
      speedRange: speed ? { minimum: minimumSpeed, maximum: maximumSpeed } : null })
    const capabilityHash = await hashAvgSpeechProtocolV1(protocol)
    await saveAvgVoiceProductionDraftV1({ scope, expectedDraftRevision: view.draft.revision, protocol,
      presets: [...new Map(rows.map(r => [r.presetKey, r])).values()].map(r => ({ presetKey: r.presetKey, revision: r.presetRevision,
        adapterId: protocol.adapterId, provider: protocol.provider, model: protocol.model, voiceId: r.voiceId,
        locale: 'zh-CN', endpointRouteHash: protocol.endpointRouteHash, capabilityHash,
        rights: { basis: 'provider-preset', declaration: r.rightsDeclaration, reference: r.rightsReference } })),
      lines: rows.map(({ voiceId: _voiceId, rightsDeclaration: _declaration, rightsReference: _reference, presetRevision: _revision, ...line }) => line) })
    setPending(false); await onReload(); onNotice(new SfProjectCopyText("/source_b1d73a7d413afd37529cd22b", '准确配音需求已保存，没有调用服务。请核对制作方案后另行明确开始。'))
  }
  return <section aria-label={sfProjectCopy.text("/source_6ddec71974a87d37b92ea7ec")}><h4><SfProjectMessage id="/source_c54e93eb64fec03b37c89be3" params={{p0: (<small><SfProjectMessage id="/source_5e42855db36df8e95a65b4c8" /></small>)}} /></h4>
    <p><SfProjectMessage id="/source_d1d4c768c7383b9d5800b2fa" /></p>
    <p><SfProjectMessage id="/source_63116938e89f145b9a57330e" /></p>
    <fieldset className="avg-form" disabled={disabled || !canEdit}>
      <legend><SfProjectMessage id="/source_5d776de5a1205ccd026842ff" /></legend>
      {local ? <p><SfProjectMessage id="/source_ad969f85c1a6c0ee8d9c82a2" /></p>
        : <><p><SfProjectMessage id="/source_a5fe990391835acc478eacb0" /></p><button type="button" onClick={() => change(() => {
          setLocal(true); setModel(AVG_LOCAL_VOICE_MODEL_V1)
          setRows(old => old.map(r => ({ ...r, voiceId: 'Serena', presetRevision: r.presetRevision + 1,
            rightsDeclaration: sfProjectCopy.text('/source_a1dbfe4a7ff6be0dad8a2b4d'),
            rightsReference: AVG_LOCAL_VOICE_RIGHTS_REFERENCE_V1, performance: { ...r.performance, speed: null } })))
        })}><SfProjectMessage id="/source_2ca6e58b8eaeb3dc3a4cd74a" /></button></>}
      {!local && <><label><SfProjectMessage id="/source_2388bf6ff7bde9813741e866" params={{p0: (<input value={model} maxLength={200} onChange={e => change(() => setModel(e.target.value))} />)}} /></label>
      <p><SfProjectMessage id="/source_a745ac3ed712e3932a9afa61" /></p>
      <label><SfProjectMessage id="/source_09847b0fef9c6772c6493737" params={{p0: (<input type="number" min={1} max={4096} value={inputLimit} onChange={e => change(() => setInputLimit(Number(e.target.value)))} />)}} /></label>
      <label><SfProjectMessage id="/source_cd6e416e830bc93160910f01" params={{p0: (<input type="checkbox" checked={instructions} onChange={e => change(() => setInstructions(e.target.checked))} />)}} /></label>
      {instructions && <label><SfProjectMessage id="/source_7be30d8a5275f363c829e668" params={{p0: (<input type="number" min={1} max={4096} value={instructionLimit} onChange={e => change(() => setInstructionLimit(Number(e.target.value)))} />)}} /></label>}
      <label><SfProjectMessage id="/source_0a654f48031200045b6526fb" params={{p0: (<input type="checkbox" checked={speed} onChange={e => change(() => setSpeed(e.target.checked))} />)}} /></label>
      {speed && <><label><SfProjectMessage id="/source_f0f96c620a991ba486d07ff9" params={{p0: (<input type="number" min={0.25} max={4} step={0.05} value={minimumSpeed} onChange={e => change(() => setMinimumSpeed(Number(e.target.value)))} />)}} /></label>
        <label><SfProjectMessage id="/source_5441169324f98734dfc4ea69" params={{p0: (<input type="number" min={0.25} max={4} step={0.05} value={maximumSpeed} onChange={e => change(() => setMaximumSpeed(Number(e.target.value)))} />)}} /></label></>}
      </>}
      <h5><SfProjectMessage id="/source_3d04ae8b736ecd33576caeae" /></h5>
      {lineOptions.map(option => <label key={`${option.sceneKey}:${option.line.lineKey}`}><input type="checkbox"
        checked={rows.some(r => r.sceneKey === option.sceneKey && r.lineKey === option.line.lineKey)}
        disabled={rows.length >= 8 && !rows.some(r => r.sceneKey === option.sceneKey && r.lineKey === option.line.lineKey)}
        onChange={e => change(() => setRows(old => e.target.checked ? [...old, {
          requirementKey: `voice.${crypto.randomUUID()}`, assetKey: `voice.asset.${crypto.randomUUID()}`,
          presetKey: `voice.preset.${crypto.randomUUID()}`, presetRevision: 1, sceneKey: option.sceneKey, lineKey: option.line.lineKey,
          maximumDurationMs: 10_000, performance: { revision: 1, intent: 'natural-reading', pronunciations: [], instructions: null, speed: null },
          voiceId: local ? 'Serena' : '',
          rightsDeclaration: local ? sfProjectCopy.text('/source_a1dbfe4a7ff6be0dad8a2b4d') : '',
          rightsReference: local ? AVG_LOCAL_VOICE_RIGHTS_REFERENCE_V1 : '',
        }] : old.filter(r => r.sceneKey !== option.sceneKey || r.lineKey !== option.line.lineKey)))} />
        {option.label}：{option.line.text}</label>)}
      {rows.map((row, index) => <fieldset key={row.requirementKey}><legend><SfProjectMessage id="/source_78025d413139ee195ece993d" params={{p0: (index + 1)}} /></legend>
        <p>{lineOptions.find(o => o.sceneKey === row.sceneKey && o.line.lineKey === row.lineKey)?.line.text ?? <SfProjectMessage2 id="/source_527b13d4069e2bbae05f3c18" />}</p>
        <label><SfProjectMessage id="/source_62dd2041e86e565d6a3f1d4e" params={{p0: (local ? <select value={row.voiceId} onChange={e => update(index, r => { r.voiceId = e.target.value })}>
          {AVG_LOCAL_VOICE_IDS_V1.map(id => <option key={id} value={id}>{({ Vivian: sfDisplayCopy.text("/source_8021f3329ffb1f5599e64235"), Serena: sfDisplayCopy.text("/source_c19badc7b59b4e5c90eff25d"), Uncle_Fu: sfDisplayCopy.text("/source_bc40875a07b21491e8269e15"), Dylan: sfDisplayCopy.text("/source_5b2e4e3cafe9cfaa511267c7"), Eric: sfDisplayCopy.text("/source_94fda59201fbc752dc1dc74c") })[id]} · {id}</option>)}
        </select> : <input value={row.voiceId} maxLength={200} onChange={e => update(index, r => { r.voiceId = e.target.value })} />)}} /></label>
        <label><SfProjectMessage id="/source_96bf150fbc20ef9e153c49b3" params={{p0: (<textarea value={row.rightsDeclaration} maxLength={4000} onChange={e => update(index, r => { r.rightsDeclaration = e.target.value })} />)}} /></label>
        <label><SfProjectMessage id="/source_ff1a5909ce65ca04ee61e848" params={{p0: (<input value={row.rightsReference} maxLength={2000} onChange={e => update(index, r => { r.rightsReference = e.target.value })} />)}} /></label>
        <label><SfProjectMessage id="/source_f60add5f727f33fd8208cb99" params={{p0: (<input type="number" min={1} max={120} value={row.maximumDurationMs / 1000} onChange={e => update(index, r => { r.maximumDurationMs = Number(e.target.value) * 1000 })} />)}} /></label>
        <label><SfProjectMessage id="/source_df58d9e4d975fbdaf58f2613" params={{p0: (<select value={row.performance.intent === 'natural-reading' ? 'natural-reading' : 'custom'} onChange={e => update(index, r => { r.performance.intent = e.target.value === 'natural-reading' ? 'natural-reading' : '' })}><option value="natural-reading"><SfProjectMessage id="/source_fc9050cda7cf54ae45a69a6e" /></option><option value="custom"><SfProjectMessage id="/source_698985e4ba6e4f36fbed1cb7" /></option></select>)}} /></label>
        {row.performance.intent !== 'natural-reading' && <label><SfProjectMessage id="/source_bf707c4f75a0a922b38e8ef9" params={{p0: (<input value={row.performance.intent} maxLength={2000} onChange={e => update(index, r => { r.performance.intent = e.target.value })} />)}} /></label>}
        <label><SfProjectMessage id="/source_5ad332a3219a073f1f8f5d13" params={{p0: (<textarea value={row.performance.instructions ?? ''} maxLength={4000} onChange={e => update(index, r => { r.performance.instructions = e.target.value || null })} />)}} /></label>
        <label><SfProjectMessage id="/source_7e92efb3fc589c353a4fea9b" params={{p0: (<input disabled={local} type="number" min={0.5} max={2} step={0.05} value={row.performance.speed ?? ''} onChange={e => update(index, r => { r.performance.speed = e.target.value === '' ? null : Number(e.target.value) })} />)}} /></label>
        {row.performance.pronunciations.map((entry, i) => <div className="avg-assembly-row" key={i}>
          <label><SfProjectMessage id="/source_9daadb9c261f705e49c6abc1" params={{p0: (<input value={entry.phrase} maxLength={200} onChange={e => update(index, r => { r.performance.pronunciations[i].phrase = e.target.value })} />)}} /></label>
          <label><SfProjectMessage id="/source_0b0c00e8f1ab967cf0403cdf" params={{p0: (<input value={entry.reading} maxLength={500} onChange={e => update(index, r => { r.performance.pronunciations[i].reading = e.target.value })} />)}} /></label>
          <button type="button" onClick={() => update(index, r => { r.performance.pronunciations.splice(i, 1) })}><SfProjectMessage id="/source_7233d8e86435deaa0ac88cb2" /></button>
        </div>)}
        <button type="button" disabled={row.performance.pronunciations.length >= 32} onClick={() => update(index, r => { r.performance.pronunciations.push({ phrase: '', reading: '' }) })}><SfProjectMessage id="/source_0f0ec48690021942ef1c9027" /></button>
      </fieldset>)}
      {local && <p><SfProjectMessage id="/source_f2a9b7ab42d9619e965be5ea" /></p>}
      <p><SfProjectMessage id="/source_7fa0ededf0de9331d599bc2e" params={{p0: (workspace.presentation.reading ? getSfHelperCopy().text("/source_67d54f9c74b780b7c8b29102",{p0:(`${(workspace.presentation.reading.maximumVoiceWaitMs / 1000)}`)}) : getSfHelperCopy().text("/source_2003fe1d386f649a2c14087a"))}} /></p>
      <button className="lf-action" disabled={!pending || !rows.length || !model.trim()} onClick={() => void onAction(save)}><SfProjectMessage id="/source_015ba38a260ed249970ac601" /></button>
      {workspace.voiceProduction && <button className="lf-action" disabled={pending} onClick={() => void onAction(async () => {
        await clearAvgVoiceProductionDraftV1({ scope, expectedDraftRevision: view.draft.revision }); await onReload(); onNotice(new SfProjectCopyText("/source_186c25b861989756791d06ab", '未使用的配音批次已移除，原制作和费用记录保留。'))
      })}><SfProjectMessage id="/source_03ddafc8af175bf13c9c1670" params={{p0: (workspace.voiceProcessing ? getSfHelperCopy().text("/source_8bf33676f5f8d37af2410feb") : '')}} /></button>}
    </fieldset>
    {pending && <button className="lf-action" disabled={disabled} onClick={() => void onAction(async () => {
      setPending(false); await onReload()
    })}><SfProjectMessage id="/source_c30ea9fd340871385233a221" /></button>}
  </section>
}

function VoiceCandidate({ row, onReviewPending, ...props }: Omit<ComponentProps<typeof VoiceReviewPanel>, 'raw' | 'onPending'> & {
  row: ProductBuildArtifactRecordV1; onReviewPending: (key: string, value: boolean) => void
}) {
  const onPending = useCallback((value: boolean) => onReviewPending(row.artifactKey, value), [onReviewPending, row.artifactKey])
  return <VoiceReviewPanel {...props} raw={row} onPending={onPending} />
}

export default function VoiceProductionPanel(props: PanelProps) {
  const sfProjectCopy2 = useSfProjectCopy()

  const { scope, view, workspace, disabled, canEdit, canAdopt, sourcesReady, declaration, visible, generating,
    onPending, onAction, onReload, onGenerate, onCancel, onNotice } = props
  const [formPending, setFormPending] = useState(false), [recoveryPending, setRecoveryPending] = useState(false), [reviews, setReviews] = useState<Record<string, boolean>>({})
  const [processingPending, setProcessingPending] = useState(false)
  const [localRepairPending, setLocalRepairPending] = useState(false)
  const [expanded, setExpanded] = useState(''), [discard, setDiscard] = useState(0)
  const reviewPending = Object.values(reviews).some(Boolean)
  const onReviewPending = useCallback((key: string, value: boolean) => setReviews(old => old[key] === value ? old : { ...old, [key]: value }), [])
  const inputPending = formPending || processingPending || localRepairPending
  useEffect(() => { onPending(inputPending || reviewPending || recoveryPending); return () => onPending(false) }, [inputPending, reviewPending, recoveryPending, onPending])
  const stored = view.details?.executionBrief?.avgAssembly
  const assembly = stored?.version === 3 ? parseAvgStoredAssemblyBriefV3(stored).assembly : null
  const batch = assembly?.voice.batch, productionId = view.details?.production.id
  const accepted = (key: string) => view.artifacts.find(a => a.artifactKey === key && a.status === 'accepted')
  const pending = (key: string) => view.artifacts.find(a => a.artifactKey === key && a.status === 'pending')
  const outstanding = batch?.requirements.filter(r => !accepted(avgRawVoiceArtifactKeyV1(r.requirementKey))) ?? []
  const processing = view.details?.executionBrief?.avgAudioProcessing?.entries.filter(e => e.domain === 'voice') ?? []
  const unfinishedProcessing = processing.filter(e => !accepted(avgProcessedAudioArtifactKeyV1('voice', e.requirementKey)))
  const newRequests = outstanding.filter(r => !assembly?.voice.recovery?.retained.some(a => a.requirementKey === r.requirementKey)).length
  const allChoices = !!batch && batch.requirements.every(r => accepted(avgVoiceChoiceArtifactKeyV1(r.requirementKey)))
  const enabled = avgVoiceProductionEnabledV3()
  const pendingBrief = view.details?.production.status === 'brief-ready' && view.details.brief?.revision !== view.details.build?.briefRevision
  const editableVoice = workspace.voiceProduction ? readAvgVoiceDraftV1(workspace.voiceProduction).voice : null
  const canFinishBatch = !!assembly && !!editableVoice
    && canonicalStringify({ batch: assembly.voice.batch, protocol: assembly.voice.protocol, binding: assembly.voice.binding }) === canonicalStringify(editableVoice)
    && assembly.voice.batch.requirements.some(r => workspace.presentation.stage.assets.some(asset => asset.kind === 'voice' && asset.assetKey === r.assetKey))
  const stoppedBatch = !!view.details?.build && ['cancelled', 'failed', 'recovery-required'].includes(view.details.build.status)
  return <section className="lf-paper" aria-label={sfProjectCopy2.text("/source_ab0cec5aba5c3e8dbc4fcba4")}>
    <VoiceBatchEditor key={`${scope.workId}:${workspace.voiceProduction?.contentHash ?? 'new'}:${discard}`} {...props}
      disabled={disabled || reviewPending || recoveryPending || processingPending || localRepairPending || !!workspace.voiceLocalRepair || generating} canEdit={canEdit && !generating} onPending={setFormPending}
      onReload={async () => { await onReload(); setDiscard(n => n + 1) }} />
    {editableVoice && (workspace.voiceProcessing || import.meta.env.VITE_STORYFORGE_AVG_AUDIO_PROCESSING === '1') && <VoiceProcessingDraftPanel
      key={`${scope.workId}:${workspace.voiceProduction!.contentHash}:${canonicalStringify(workspace.voiceProcessing ?? null)}:${discard}`}
      requirements={editableVoice.batch.requirements} saved={workspace.voiceProcessing} ready={avgAudioProcessingExecutionReadyV1()}
      disabled={disabled || !canEdit || formPending || reviewPending || recoveryPending || localRepairPending || !!workspace.voiceLocalRepair || generating} onPending={setProcessingPending}
      onSave={async plan => {
        let saved = false
        await onAction(async () => {
          await saveAvgVoiceProcessingDraftV1({ scope, expectedDraftRevision: view.draft.revision, plan })
          await onReload(); saved = true
          onNotice(new SfProjectCopyText("/source_303ee985c728a194a0396232", '音量调整要求已保存，原音频保留。请重新核对制作方案后另行明确开始。'))
        })
        return saved
      }} />}
    {(workspace.voiceLocalRepair || import.meta.env.VITE_STORYFORGE_AVG_AUDIO_PROCESSING === '1') && <VoiceLocalRepairPanel
      key={`${scope.workId}:${view.draft.revision}`} scope={scope} view={view} workspace={workspace}
      disabled={disabled || !canEdit || formPending || processingPending || reviewPending || recoveryPending || generating}
      onPending={setLocalRepairPending} onAction={onAction} onReload={onReload} onNotice={onNotice} />}
    {!enabled && <p><SfProjectMessage id="/source_b7c7c5b96c1a4f56d88e05ae" /></p>}
    {canFinishBatch && productionId && view.details?.build?.id
      && (view.details.build.previewHash || ['cancelled', 'failed', 'recovery-required'].includes(view.details.build.status)) && <button className="lf-action"
        disabled={disabled || (!canEdit && !stoppedBatch) || inputPending || reviewPending || recoveryPending || generating || pendingBrief}
        onClick={() => void onAction(async () => {
          await keepAvgGeneratedVoiceStageDraftV1({ scope, productionId, expectedDraftRevision: view.draft.revision,
            expectedBuildId: view.details!.build!.id! })
          await onReload(); setDiscard(n => n + 1)
          onNotice(new SfProjectCopyText("/source_f3bf3c6e4fa9f13cb1e17e9e", '已保留准确已采用配音并结束本批需求；后续版本仍需核对原句和演出并确认采用，旧音频及调用账单保留。'))
        })}><SfProjectMessage id="/source_7d6db022388f213e348186d1" /></button>}
    {batch && productionId && !pendingBrief && <>
      <h4><SfProjectMessage id="/source_45b468a237c92f5890dd986d" /></h4><p><SfProjectMessage id="/source_7121cd66cef3592b54694bb0" params={{p0: (batch.requirements.length), p1: (outstanding.length), p2: (newRequests)}} /></p>
      {!!processing.length && <p><SfProjectMessage id="/source_db5b3a17c497bd0c1bb2bfab" params={{p0: (unfinishedProcessing.length)}} /></p>}
      {assembly?.image && <p><SfProjectMessage id="/source_398308c527e772eb3d95aeb1" params={{p0: (assembly.image.mediaBatch.requirements.filter(r => !accepted(`avg.media.raw.${r.requirementKey}`) && !assembly.image!.imageRecovery?.retained.some(a => a.requirementKey === r.requirementKey)).length)}} /></p>}
      {generating ? <button className="lf-action" onClick={onCancel}><SfProjectMessage id="/source_2ed5ff2063cda61dd160a22c" /></button> : <button className="lf-action" disabled={disabled || inputPending || reviewPending || recoveryPending || !enabled || !canAdopt || !sourcesReady || (!outstanding.length && !unfinishedProcessing.length)} onClick={() => void onGenerate()}><SfProjectMessage id="/source_753446146b991762ae042349" /></button>}
      {batch.requirements.map(r => { const raw = accepted(avgRawVoiceArtifactKeyV1(r.requirementKey)); return <article className="avg-assembly-candidate" key={r.requirementKey}>
        <p>{r.text}</p>{raw ? <><button className="lf-action" disabled={inputPending || reviewPending || recoveryPending} onClick={() => setExpanded(expanded === r.requirementKey ? '' : r.requirementKey)}><SfProjectMessage id="/source_de7aedacf8d74906aa65a93d" /></button>
          {expanded === r.requirementKey && <VoiceCandidate scope={scope} productionId={productionId} row={raw}
            processed={accepted(`avg.voice.processed.${r.requirementKey}`)}
            processingRequired={processing.some(entry => entry.requirementKey === r.requirementKey)}
            review={accepted(avgVoiceReviewArtifactKeyV1(r.requirementKey))} pendingReview={pending(avgVoiceReviewArtifactKeyV1(r.requirementKey))}
            choice={accepted(avgVoiceChoiceArtifactKeyV1(r.requirementKey))} pendingChoice={pending(avgVoiceChoiceArtifactKeyV1(r.requirementKey))}
            disabled={disabled || !visible || inputPending || recoveryPending || generating} canAdopt={canAdopt} declaration={declaration}
            onReviewPending={onReviewPending} onAction={onAction} onReload={onReload} />}</> : <p><SfProjectMessage id="/source_41701958ee2ffae506ae8da6" /></p>}
      </article> })}
      <button className="lf-action" disabled={disabled || inputPending || reviewPending || recoveryPending || !canAdopt || !allChoices} onClick={() => void onAction(async () => {
        await configureAvgChosenVoiceDraftV3({ scope, productionId, expectedDraftRevision: view.draft.revision }); await onReload()
        onNotice(new SfProjectCopyText("/source_77d2d4a5f2bcdc9387a184b0", '已采用配音已配置到准确句子。请回到制作页另外确认演出，再生成联合预览。'))
      })}><SfProjectMessage id="/source_0a79c100bb3e3e15d05dd364" /></button>
      {canAdopt && <button className="lf-action" disabled={disabled || inputPending || reviewPending || recoveryPending || generating} onClick={() => void onAction(async () => {
        await stopProductProductionV1({ scope, production: view.details!.production }); await onReload()
        onNotice(new SfProjectCopyText("/source_7efe6760083f7f019728bc33", '本批已明确停止，原始结果和调用记录保留。请核对保留/重录清单后准备新版本。'))
      })}><SfProjectMessage id="/source_e43f94582562644fd20c700c" /></button>}
    </>}
    {!workspace.voiceLocalRepair && <VoiceRecoveryPanel scope={scope} view={view} disabled={disabled || inputPending || reviewPending || generating} visible={visible}
      onPending={setRecoveryPending} onAction={onAction} onReload={onReload} onNotice={onNotice} />}
  </section>
}
