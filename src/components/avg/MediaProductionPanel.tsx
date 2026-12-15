import { projectCapabilityIssueTextV1 } from '../../i18n/capability-readiness-copy'
import { getLang as getCapabilityLocale } from '../../i18n'
import { getProjectCopy as getSfFixedCopy } from "../../i18n/project-copy-browser"
import { ProjectCopyText as SfProjectCopyText2 } from "../../i18n/project-copy-value"
import type { ProjectUiMessage as SfNoticeMessage } from '../../i18n/project-message-state'
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback,useEffect, useMemo, useState } from 'react'
import type { FrozenRuntimeMediaAssetV2, ProductBuildArtifactRecordV1, WorkspaceScope } from '../../lib/types'
import type { AvgAuthorWorkspaceV1 } from '../../lib/avg/author-workspace-contract'
import { avgMediaProductionEnabledV2, avgVoiceProductionEnabledV3 } from '../../lib/avg/assembly-contract'
import { readAvgOptionalImageDefinitionV3 } from '../../lib/avg/media-production-definition'
import { avgMediaChoiceArtifactKeyV1, avgRawMediaArtifactKeyV1, avgVisualReviewArtifactKeyV1, parseAvgVisualProductionRequirementV1,
  type AvgVisualProductionRequirementV1 } from '../../lib/avg/media-production-contract'
import { parseAvgMediaReferencesV1, type AvgMediaReferenceV1 } from '../../lib/avg/media-reference-contract'
import { importAvgMediaForAssemblyV1 } from '../../lib/avg/editor-service'
import { configureAvgChosenMediaDraftV2, confirmAvgWorkspaceInputV1, stageAvgMediaChoiceV2, keepAvgGeneratedStageDraftV1, prepareAvgAssemblyBriefV1, type readAvgAssemblyWorkspaceV1 } from '../../lib/avg/assembly-service'
import MediaAssetPreview from './MediaAssetPreview'
import MediaRecoveryPanel from './MediaRecoveryPanel'
import GeneratedReferencePicker, { type GeneratedReferenceSelection } from './GeneratedReferencePicker'
import { readAvgGeneratedReferenceImageV1 } from '../../lib/avg/media-generated-reference'
import { inspectConfiguredAgnesImageCapabilityV1 } from '../../lib/product-production/media-transport'
import CharacterFamilyPanel from './CharacterFamilyPanel'
import VisualReviewPanel from './VisualReviewPanel'
import { assertAvgVisualReviewSelectableV2 } from '../../lib/avg/visual-review-v2'
import { stageAvgMediaChoiceV5 } from '../../lib/avg/visual-review-service-v5'
import { parseAvgVisualProductionRequirementV2,type AvgVisualProductionRequirementV2 } from '../../lib/avg/media-production-contract-v2'
import { avgVisualPlanningExecutionReadyV5 } from '../../lib/avg/visual-planning-brief-v5'
import { assertAvgVisualReviewSelectableV1 } from '../../lib/avg/visual-review'
import ImageProcessingPlanPanel from './ImageProcessingPlanPanel'
import HistoricalImagePanel from './HistoricalImagePanel'
import HistoricalImagePanelV5 from './HistoricalImagePanelV5'
import { avgProcessedImageArtifactKeyV1 } from '../../lib/avg/image-processing-contract'

type View = Awaited<ReturnType<typeof readAvgAssemblyWorkspaceV1>>
type Kind = 'background' | 'character-pose' | 'character-expression' | 'cg' | 'icon' | 'detail' | 'reference'
const SIZES = [{ get label() { return getSfFixedCopy().text("/source_fe1ed7b36ca117e9c6d217e0") }, width: 576, height: 324 }, { get label() { return getSfFixedCopy().text("/source_ec8d0db85833162ef09c4896") }, width: 576, height: 768 },
  { get label() { return getSfFixedCopy().text("/source_53794f511713965b2819118f") }, width: 512, height: 512 }, { get label() { return getSfFixedCopy().text("/source_07565757b681ed7f37d5320f") }, width: 640, height: 480 }]
const hashOf = (row?: ProductBuildArtifactRecordV1) => { try { return String(JSON.parse(row?.metadataJson ?? '{}').candidateHash ?? '') } catch { return '' } }

function RawChoiceCard({ scope, productionId, requirement,visualVersion, raw, processed,needsProcessing,pending, selected, disabled, canAdopt, declaration, expanded, onExpand, onAction, onReload,reviewPolicy,review,reviewCandidate,reviewLocked,anyReviewPending,onReviewPending }: {
  scope: WorkspaceScope; productionId: number; requirement: AvgVisualProductionRequirementV1|AvgVisualProductionRequirementV2; visualVersion?:5;raw?: ProductBuildArtifactRecordV1;
  pending?: ProductBuildArtifactRecordV1; selected?: ProductBuildArtifactRecordV1; disabled: boolean; canAdopt: boolean; declaration: string;
  expanded: boolean; onExpand: () => void;
  onAction: (task: () => Promise<void>) => Promise<void>; onReload: () => Promise<void>
  processed?:ProductBuildArtifactRecordV1;needsProcessing:boolean
  reviewPolicy:boolean;review?:ProductBuildArtifactRecordV1;reviewCandidate?:ProductBuildArtifactRecordV1;reviewLocked:boolean;anyReviewPending:boolean;onReviewPending:(key:string,pending:boolean)=>void
}) {
  const sfProjectCopy2 = useSfProjectCopy2()

  const image=needsProcessing?processed:raw
  const [observed, setObserved] = useState(''),[originalObserved,setOriginalObserved]=useState(''), [reviewed, setReviewed] = useState('')
  useEffect(() => { setObserved('');setOriginalObserved('') }, [expanded, image?.contentHash,raw?.contentHash,scope.projectId,scope.worldId,scope.workId])
  const asset = useMemo(() => { try { return image ? JSON.parse(image.metadataJson) as FrozenRuntimeMediaAssetV2 : null } catch { return null } }, [image])
  const rawAsset=useMemo(()=>{try{return raw?JSON.parse(raw.metadataJson) as FrozenRuntimeMediaAssetV2:null}catch{return null}},[raw])
  const candidateHash = hashOf(pending)
  let cost: unknown = null
  try { cost = raw ? JSON.parse(raw.payloadJson).provider.costUsd : null } catch { /* Reader reports damaged evidence before preview/selection. */ }
  const reviewedKey = `${image?.contentHash ?? ''}:${candidateHash}`
  const reviewPendingChanged=useCallback((value:boolean)=>onReviewPending(requirement.requirementKey,value),[onReviewPending,requirement.requirementKey])
  const [policyReady,setPolicyReady]=useState(false),reviewJson=review?.payloadJson??'',imageHash=image?.contentHash??'',requirementJson=JSON.stringify(requirement)
  useEffect(()=>{
    let active=true;setPolicyReady(false)
    if(visualVersion===5&&reviewPolicy&&reviewJson&&imageHash){
      const check=async()=>assertAvgVisualReviewSelectableV2(reviewJson,parseAvgVisualProductionRequirementV2(JSON.parse(requirementJson)),imageHash)
      void check().then(()=>{if(active)setPolicyReady(true)}).catch(()=>{/* Unknown/blocking policy stays unselectable. */})
    }
    return()=>{active=false}
  },[visualVersion,reviewPolicy,reviewJson,imageHash,requirementJson])
  let reviewReady=!reviewPolicy
  if(visualVersion===5)reviewReady=!reviewPolicy||policyReady
  else if(reviewPolicy&&review&&image)try{assertAvgVisualReviewSelectableV1(review.payloadJson,parseAvgVisualProductionRequirementV1(requirement),image.contentHash);reviewReady=true}catch{/* Unknown/blocking records cannot select. */}
  const displayReady=observed===image?.contentHash&&(visualVersion!==5||!needsProcessing||originalObserved===raw?.contentHash)
  const original=image&&asset?<>{needsProcessing&&raw&&rawAsset&&<MediaAssetPreview scope={scope} asset={rawAsset} productionId={productionId} caption={sfProjectCopy2.text("/source_a23cd95ff7655d3c5cd81457")} onObserved={()=>setOriginalObserved(raw.contentHash)} onUnavailable={()=>setOriginalObserved('')}
    raw={{visualVersion,requirementKey:requirement.requirementKey,version:raw.version,contentHash:raw.contentHash}}/>}<MediaAssetPreview scope={scope} asset={asset} productionId={productionId} caption={needsProcessing?getSfFixedCopy().text("/source_7a0ad082bbe55c66fc154357"):undefined}
    raw={{visualVersion,requirementKey:requirement.requirementKey,version:image.version,contentHash:image.contentHash,processed:needsProcessing}} comparisonAspectRatio={reviewPolicy?requirement.width/requirement.height:undefined}
    smallImageSizes={reviewPolicy&&requirement.consumer.slot==='icon'?[32,48]:undefined} onObserved={()=>setObserved(image.contentHash)} onUnavailable={()=>setObserved('')}/></>:null
  const sourcePreviewOnly=needsProcessing&&!processed&&!!raw&&!!rawAsset
  return <article className="avg-assembly-candidate" aria-label={sfProjectCopy2.text("/source_39ffb91711b5b946f80616fb", {p0: (`${(requirement.name)}`)})}><h5>{requirement.name}</h5>
    <p>{selected ? <SfProjectMessage2 id="/source_f20500bbda6feef51adc8933" /> : raw&&sourcePreviewOnly ? <SfProjectMessage2 id="/source_ae81e635e9bad9ca7f7fea87" /> : raw ? <SfProjectMessage2 id="/source_928e9013745ce4d7f42722bb" /> : <SfProjectMessage2 id="/source_1b130189d1a91ff1a79e3104" />}{pending ? <SfProjectMessage2 id="/source_bbd997fab6f249ec22182b8b" params={{p0: (`${(pending.version)}`)}} /> : ''}</p>
    {raw && rawAsset && <button className="lf-action" disabled={anyReviewPending} onClick={onExpand}>{expanded ? <SfProjectMessage2 id="/source_f0b5b542740c778f4515a544" /> : <SfProjectMessage2 id="/source_3bf80228de8cb64171a5a76e" />}：{requirement.name}</button>}
    {sourcePreviewOnly&&<p><SfProjectMessage id="/source_43996dfe69a3d212ab361de7" /></p>}
    {sourcePreviewOnly&&expanded&&<MediaAssetPreview scope={scope} asset={rawAsset!} productionId={productionId} caption={sfProjectCopy2.text("/source_0d6ae3fa133504d25bc674bb")}
      raw={{visualVersion,requirementKey:requirement.requirementKey,version:raw!.version,contentHash:raw!.contentHash}}/>}
    {raw && image&&asset && expanded && <>{reviewPolicy?<VisualReviewPanel scope={scope} productionId={productionId} requirement={requirement} policyVersion={visualVersion===5?2:undefined} raw={raw} reviewedImage={image} accepted={review} pending={reviewCandidate}
      image={original} rawObserved={displayReady} disabled={disabled} canAdopt={canAdopt} locked={reviewLocked} declaration={declaration} onPending={reviewPendingChanged} onAction={onAction} onReload={onReload}/>:original}
      {processed&&<details><summary><SfProjectMessage id="/source_151cc7cfc8b882c2e1ad83a7" /></summary><pre>{processed.payloadJson}</pre><p><SfProjectMessage id="/source_3b6a2370cba909b2d7c58524" /></p></details>}
      {reviewPolicy&&!reviewReady&&<p><SfProjectMessage id="/source_cf21045f3291d42f69534803" /></p>}
      <p><SfProjectMessage id="/source_6b84be89c4a24da575ce88ab" params={{p0: (typeof cost === 'number' ? getSfHelperCopy().text("/source_14718de24948fbfbc433e832",{p0:(`${(cost)}`)}) : getSfHelperCopy().text("/source_7b4dd1dbedf15bf727103b45"))}} /></p>
      <button className="lf-action" disabled={disabled || anyReviewPending || !reviewReady || !canAdopt || !!selected || !displayReady} onClick={() => void onAction(async () => {
        const selection={scope,productionId,requirementKey:requirement.requirementKey,rawVersion:raw.version,rawContentHash:raw.contentHash,declaration}
        if(visualVersion===5)await stageAvgMediaChoiceV5(selection)
        else await stageAvgMediaChoiceV2({...selection,...(processed?{processed:{version:processed.version,contentHash:processed.contentHash}}:{})})
        await onReload()
      })}><SfProjectMessage id="/source_74c40855ec6a1633df9df947" params={{p0: (requirement.name)}} /></button>
      {pending && <><details><summary><SfProjectMessage id="/source_1e0d0cc32348aa0c44a09f35" /></summary><pre>{pending.payloadJson}</pre></details>
        <label><SfProjectMessage id="/source_a91b0e95852848336752ac26" params={{p0: (<input type="checkbox" disabled={disabled || !canAdopt || !displayReady} checked={reviewed === reviewedKey}
          onChange={event => setReviewed(event.target.checked ? reviewedKey : '')} />)}} /></label>
        <button className="lf-action" disabled={disabled || anyReviewPending || !reviewReady || !canAdopt || !candidateHash || !displayReady || reviewed !== reviewedKey} onClick={() => void onAction(async () => {
          await confirmAvgWorkspaceInputV1({ scope, productionId, artifactKey: pending.artifactKey, candidateVersion: pending.version, candidateHash })
          await onReload()
        })}><SfProjectMessage id="/source_985d2d3d4b2d2dd8bc612d65" params={{p0: (requirement.name)}} /></button></>}
    </>}
    {image && !asset && <p role="alert"><SfProjectMessage id="/source_2a5dd080cf2b944b90cc7c17" /></p>}
  </article>
}

/** An author-facing shell over existing draft, Harness and adoption services.
 * Editing requirements never dispatches, adopts or silently replaces pixels. */
export default function MediaProductionPanel({ scope, view, workspace, disabled, canEdit,canImportReference=canEdit, canPrepareProcessing, canAdopt, sourcesReady, declaration, generating, visible,
  onPending, onAction, onSave, onClear, onReload, onNotice, onGenerate, onCancel }: {
  scope: WorkspaceScope; view: View; workspace: AvgAuthorWorkspaceV1; disabled: boolean; canEdit: boolean;canImportReference?:boolean; canPrepareProcessing: boolean; canAdopt: boolean; sourcesReady: boolean;
  declaration: string; generating: boolean; visible: boolean; onPending: (pending: boolean) => void; onAction: (task: () => Promise<void>) => Promise<void>;
  onSave: (requirements: AvgVisualProductionRequirementV1[]) => Promise<void>; onClear: () => Promise<void>; onReload: () => Promise<void>; onNotice: (notice: SfNoticeMessage) => void;
  onGenerate: () => Promise<void>; onCancel: () => void
}) {
  const sfProjectCopy = useSfProjectCopy()
const KINDS: Array<[Kind, string]> = [['background', getSfFixedCopy().text("/source_aa5557ef66032a2451809519")], ['character-pose', getSfFixedCopy().text("/source_82d38587d720c0a1bb0e8823")], ['character-expression', getSfFixedCopy().text("/source_fd348c0376af87cb8e0e7d05")],
  ['cg', getSfFixedCopy().text("/source_412a69883e2607198870ff08")], ['icon', getSfFixedCopy().text("/source_e531643f63d70a737a3d2393")], ['detail', getSfFixedCopy().text("/source_ab96b7d4cc1b4a67e3e12529")], ['reference', getSfFixedCopy().text("/source_caf4b54679c8e2ace2463c38")]]
const PURPOSES: Array<[AvgMediaReferenceV1['purpose'], string]> = [['identity', getSfFixedCopy().text("/source_c46d708ef2410452eec253fb")], ['pose', getSfFixedCopy().text("/source_c8228f7c40cd1384d00b6abd")], ['composition', getSfFixedCopy().text("/source_662a4695c0a911d3e0101626")], ['style', getSfFixedCopy().text("/source_9fcdf28640899c0190541eb7")], ['detail', getSfFixedCopy().text("/source_5ce4ed5694c358ff1adaa178")]]


  const batchJson = JSON.stringify(workspace.mediaBatch ?? null)
  const [requirements, setRequirements] = useState(workspace.mediaBatch?.requirements ?? [])
  const [pending, setPending] = useState(false), [error, setError] = useSfProjectMessageState('')
  const [processingPending,setProcessingPending]=useState(false)
  const [rawSelectionPending,setRawSelectionPending]=useState(false)
  const editDisabled=disabled||processingPending||rawSelectionPending||view.details?.executionBrief?.avgVisualPlanning?.version===5&&!avgVisualPlanningExecutionReadyV5()
  const [familyPending,setFamilyPending]=useState(false)
  const [familyOpen,setFamilyOpen]=useState(false)
  const [reviewPending,setReviewPending]=useState<Record<string,boolean>>({})
  const anyReviewPending=Object.values(reviewPending).some(Boolean)
  const onReviewPending=useCallback((key:string,value:boolean)=>setReviewPending(old=>old[key]===value?old:{...old,[key]:value}),[])
  const [kind, setKind] = useState<Kind>('background'), [sceneKey, setSceneKey] = useState(''), [subject, setSubject] = useState(''), [variant, setVariant] = useState('')
  const [lineKey, setLineKey] = useState(''), [name, setName] = useState(''), [prompt, setPrompt] = useState(''), [negative, setNegative] = useState('')
  const [invariants, setInvariants] = useState(''), [forbidden, setForbidden] = useState(''), [size, setSize] = useState(0), [tier, setTier] = useState<'1K' | '2K'>('1K')
  const [alpha, setAlpha] = useState(false), [references, setReferences] = useState<AvgMediaReferenceV1[]>([])
  const [referenceKey, setReferenceKey] = useState(''), [purpose, setPurpose] = useState<AvgMediaReferenceV1['purpose']>('style'), [allowedChange, setAllowedChange] = useState('')
  const [generatedReference,setGeneratedReference]=useState<GeneratedReferenceSelection|null>(null)
  const [referenceNames,setReferenceNames]=useState<Record<string,string>>({})
  const [externalAllowed, setExternalAllowed] = useState(false), [derivativeAllowed, setDerivativeAllowed] = useState(false)
  const [referenceFile, setReferenceFile] = useState<File | null>(null), [referenceLicense, setReferenceLicense] = useState('')
  const [previewKey, setPreviewKey] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(!workspace.mediaBatch?.requirements.length)
  useEffect(() => { const saved = JSON.parse(batchJson) as AvgAuthorWorkspaceV1['mediaBatch'] | null; setRequirements(saved?.requirements ?? []); setPending(false); setFormOpen(!saved?.requirements.length) }, [batchJson])
  useEffect(() => { onPending(pending||familyPending||anyReviewPending||processingPending||rawSelectionPending) }, [pending, familyPending, anyReviewPending, processingPending, rawSelectionPending, onPending])
  useEffect(()=>{setGeneratedReference(null);setReferenceKey('');setReferences([]);setReferenceNames({});setExternalAllowed(false);setDerivativeAllowed(false)},[scope.projectId,scope.worldId,scope.workId])
  const changed = () => setPending(true)
  const scene = workspace.systemPlan.scenes.find(scene => scene.key === sceneKey) ?? workspace.systemPlan.scenes[0]
  const script = workspace.scripts.find(script => script.sceneKey === scene?.key)
  const trigger = script?.lines.find(line => line.lineKey === lineKey) ?? script?.lines[0]
  const items = workspace.systemPlan.version === 2 ? workspace.systemPlan.inventory.items : []
  const actor = kind.startsWith('character-'), itemKind = kind === 'icon' || kind === 'detail'
  const subjects = actor ? workspace.systemPlan.characters.map(c => ({ key: c.key, label: c.displayName, kind: 'character' }))
    : itemKind ? items.map(item => ({ key: item.key, label: item.name, kind: 'item' }))
      : kind === 'reference' ? [...workspace.systemPlan.characters.map(c => ({ key: c.key, label: c.displayName, kind: 'character' })),
        ...workspace.systemPlan.scenes.map(s => ({ key: s.key, label: s.title, kind: 'scene' })), ...items.map(i => ({ key: i.key, label: i.name, kind: 'item' }))]
        : scene ? [{ key: scene.key, label: scene.title, kind: 'scene' }] : []
  const target = subjects.find(s => s.key === subject) ?? subjects[0]
  const targetItem = items.find(i => i.key === target?.key)
  const importImages = view.media.items.map(row => row.asset).filter(asset => asset.mimeType.startsWith('image/'))
  const build = view.details?.build, productionId = view.details?.production.id
  const assembly = view.details?.executionBrief?.avgAssembly
  const visual=view.details?.executionBrief?.avgVisualPlanning,visualPlanning=!!visual
  const definition=view.imageDefinition??(view.details?.executionBrief&&!visualPlanning?readAvgOptionalImageDefinitionV3(view.details.executionBrief):null)
  const currentBatch = definition?.mediaBatch??null
  const recovery=definition?.imageRecovery
  const closed=!!build&&['cancelled','failed','recovery-required'].includes(build.status)
  const pendingNextBrief=view.details?.production.status==='brief-ready'&&view.details.brief?.revision!==build?.briefRevision
  const retainedVisualDraft=!!build&&workspace.presentation.inheritedImages?.some(entry=>(entry.source.version===2||entry.source.version===3||entry.source.version===4||entry.source.version===5||entry.source.version===6)
    &&entry.source.productionKey===view.details?.production.productionKey&&entry.source.raw.buildNumber<=build.buildNumber)
  const accepted = (key: string) => view.artifacts.find(row => row.artifactKey === key && row.status === 'accepted')
  const allChoices = !!currentBatch && currentBatch.requirements.every(r => accepted(avgMediaChoiceArtifactKeyV1(r.requirementKey)))
  const outstanding = currentBatch?.requirements.filter(r => !accepted(avgRawMediaArtifactKeyV1(r.requirementKey))).length ?? 0
  const pendingProcessing=currentBatch?.requirements.filter(r=>definition?.imageProcessing?.entries.some(e=>e.requirementKey===r.requirementKey)&&!accepted(avgProcessedImageArtifactKeyV1(r.requirementKey))).length??0
  const unfinished=outstanding+pendingProcessing
  const blockedProcessing=view.processingTasks.filter(task=>['blocked','stale'].includes(task.status))
  const newRequests=currentBatch?.requirements.filter(r=>!accepted(avgRawMediaArtifactKeyV1(r.requirementKey))&&!recovery?.retained.some(row=>row.requirementKey===r.requirementKey)&&!view.details?.executionBrief?.avgVisualPlanning?.rawReuse?.some(row=>row.requirementKey===r.requirementKey)).length??0
  const zeroImagePlan=!!(pendingNextBrief?JSON.parse(view.details!.brief!.briefJson).avgVisualPlanning?.rawReuse?.length&&JSON.parse(view.details!.brief!.briefJson).productionBudget.maximumMediaCalls===0
    :view.details?.executionBrief?.avgVisualPlanning?.rawReuse?.length&&view.details.executionBrief.productionBudget.maximumMediaCalls===0)
  const expandedKey = previewKey ?? currentBatch?.requirements.find(r => accepted(avgRawMediaArtifactKeyV1(r.requirementKey)))?.requirementKey
  const enabled = avgMediaProductionEnabledV2()
  const readiness = inspectConfiguredAgnesImageCapabilityV1({ projectId: scope.projectId })
  const resetReferenceConsent = () => { setExternalAllowed(false); setDerivativeAllowed(false) }
  const addRequirement = () => {
    try {
      if (!target) throw new SfProjectCopyError("/source_2587c8b01ace1fb4488cf073", '请先在系统规则中声明图片主体')
      if (requirements.length >= 8) throw new SfProjectCopyError("/source_1c8e286dd5b2bbda2a82ed2e", '每批最多 8 项，请分批制作')
      const id = crypto.randomUUID(), isReference = kind === 'reference', stage = !itemKind && !isReference
      const r = parseAvgVisualProductionRequirementV1({ requirementKey: `image.${id}`, revision: 1, assetKey: `avg.generated.${id}`, name, altText: name,
        family: { subjectKey: target.key, familyKey: `avg.family.${target.kind}.${target.key}`, variantKey: `variant.${id}`, revision: 1 },
        consumer: { consumerKey: `image.${id}`, domain: isReference ? 'reference' : itemKind ? kind === 'icon' ? 'inventory' : 'evidence' : 'stage',
          slot: isReference ? target.kind === 'character' ? 'identity' : 'style' : kind === 'icon' ? 'icon' : kind === 'detail' ? 'detail' : actor ? 'actor' : kind === 'cg' ? 'cg' : 'background',
          subjectKey: target.key, sceneKey: stage ? scene?.key : null, lineKey: null, required: !isReference, fallback: isReference ? 'omit' : 'none' },
        triggerBeatKey: stage ? trigger?.lineKey ?? null : null, itemVariantKey: itemKind ? variant || null : null,
        mediaKind: isReference ? target.kind === 'character' ? 'character-pose' : target.kind === 'scene' ? 'background' : 'cg' : kind === 'icon' ? 'ui' : kind === 'detail' ? 'cg' : kind,
        prompt, negativePrompt: negative, invariants: invariants.split('\n').map(s => s.trim()).filter(Boolean), forbiddenDepictions: forbidden.split('\n').map(s => s.trim()).filter(Boolean),
        width: SIZES[size].width, height: SIZES[size].height, resolutionTier: tier, alpha: alpha ? 'required' : 'not-required', references })
      setRequirements([...requirements, r]); setName(''); setPrompt(''); setReferences([]); resetReferenceConsent(); setPending(true); setFormOpen(false); setError('')
    } catch (cause) { setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) }
  }
  const addReference = async () => {
    try {
      const generated=generatedReference?await readAvgGeneratedReferenceImageV1({scope,source:generatedReference.source}):null
      const asset = generated?.asset??importImages.find(asset => asset.assetKey === referenceKey)
      if (!asset) throw new SfProjectCopyError("/source_0608a16f6d92b2253a0c1afe", '请选择当前作品的导入参考或已核验生成图')
      const next = parseAvgMediaReferencesV1([...references, { assetKey: asset.assetKey, assetVersion: asset.version, contentHash: asset.contentHash,
        mimeType: asset.mimeType, byteSize: asset.byteSize, purpose, allowedChange, dataClass: 'avg-authorized-reference', license: asset.license,
        providerInputAllowed: externalAllowed, derivativeUseAllowed: derivativeAllowed, crop: null, mask: null,
        ...(generated?{generatedSource:generated.source}:{}) }])
      setReferences(next);setReferenceNames(old=>({...old,[asset.assetKey]:asset.name})); setExternalAllowed(false); setDerivativeAllowed(false); setAllowedChange(''); changed(); setError('')
    } catch (cause) { setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) }
  }
  return <section className="lf-paper avg-image-production" aria-label={sfProjectCopy.text("/source_e83b5e83cd07cd017adb96db")}><h4><SfProjectMessage id="/source_dc31506d7ef10c3277216f87" params={{p0: (<small><SfProjectMessage id="/source_5e42855db36df8e95a65b4c8" /></small>)}} /></h4>
    <p><SfProjectMessage id="/source_32b534ab7ad69898e081f756" /></p>
    {!enabled && <p><SfProjectMessage id="/source_1ca298860666526c9c26d69f" /></p>}
    {enabled && <p>{zeroImagePlan?<SfProjectMessage2 id="/source_31ccf934a908a649aa8b7f06" />:readiness.ready ? <SfProjectMessage2 id="/source_8e2dccba30689f7ce80de097" /> : <SfProjectMessage2 id="/source_887a0184b6f264db148ccae9" params={{p0: (`${(projectCapabilityIssueTextV1(getCapabilityLocale(), readiness.issue ?? getSfHelperCopy().text("/source_4b1208a507355204c95abcc1")))}`)}} />}</p>}
    {error && <p role="alert">{error}</p>}
    {enabled&&!visualPlanning&&<details open={familyOpen} onToggle={event=>setFamilyOpen(event.currentTarget.open)}><summary><SfProjectMessage id="/source_f4378efe63a048b2deaa4ecd" /></summary><CharacterFamilyPanel scope={scope} view={view} workspace={workspace} visible={visible&&familyOpen} disabled={editDisabled||pending||anyReviewPending||!canEdit} onPending={setFamilyPending} onAction={onAction} onReload={onReload} onNotice={onNotice}/></details>}
    {workspace.mediaBatch?.characterFamily&&<p><SfProjectMessage id="/source_0379773f32d02aaa8488e35e" /></p>}
    {enabled && canImportReference && <details><summary><SfProjectMessage id="/source_7be843a6d226664c7d0100c9" /></summary><fieldset className="avg-form" disabled={editDisabled || !canImportReference || !enabled}>
      <label><SfProjectMessage id="/source_7e743b00ee88dfcfb56362a2" params={{p0: (<input type="file" accept="image/png,image/jpeg,image/webp" onChange={event => setReferenceFile(event.target.files?.[0] ?? null)} />)}} /></label>
      <label><SfProjectMessage id="/source_21d2ffe1c873138126474bd8" params={{p0: (<input value={referenceLicense} onChange={event => setReferenceLicense(event.target.value)} />)}} /></label>
      <button className="lf-action" disabled={!referenceFile || !referenceLicense.trim()} onClick={() => void onAction(async () => {
        if (!referenceFile || referenceFile.size > 8 * 1024 * 1024) throw new SfProjectCopyError("/source_bb862c820b99dfef1cb679f4", '单份参考图最多 8 MiB')
        const type = referenceFile.type || ({ png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' } as Record<string, string>)[referenceFile.name.split('.').pop()?.toLowerCase() ?? '']
        await importAvgMediaForAssemblyV1({ scope, data: await referenceFile.arrayBuffer(), mimeType: type, kind: 'background', name: referenceFile.name,
          license: referenceLicense, altText: referenceFile.name, characterTag: '' })
        await onReload(); setReferenceFile(null); onNotice(new SfProjectCopyText2("/source_5b38a623aabf356f92cc4c01", '参考图已解码并保留在当前作品，尚未加入演出。请逐项授权本次外发与衍生使用。'))
      })}><SfProjectMessage id="/source_3ee6035849e5641765decd50" /></button>
    </fieldset></details>}
    {enabled && canEdit && <><details open={formOpen} onToggle={event => setFormOpen(event.currentTarget.open)}><summary><SfProjectMessage id="/source_d1b2f051350abf8c8cd0fa07" /></summary><fieldset className="avg-form" disabled={editDisabled || !canEdit || !enabled || familyPending || !!workspace.mediaBatch?.characterFamily}>
      <legend><SfProjectMessage id="/source_d1b2f051350abf8c8cd0fa07" /></legend>
      <label><SfProjectMessage id="/source_8caf88400c532ece4bb0ccb9" params={{p0: (<select value={kind} onChange={e => { setKind(e.target.value as Kind); setSubject(''); setVariant(''); changed() }}>{KINDS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>)}} /></label>
      {!itemKind && kind !== 'reference' && <label><SfProjectMessage id="/source_3f20ae0c0e83402ebf9c8f47" params={{p0: (<select value={scene?.key ?? ''} onChange={e => { setSceneKey(e.target.value); setSubject(''); setLineKey(''); changed() }}>{workspace.systemPlan.scenes.map(s => <option key={s.key} value={s.key}>{s.title}</option>)}</select>)}} /></label>}
      {(actor || itemKind || kind === 'reference') && <label><SfProjectMessage id="/source_9e8c7b0956fa9e59be04a6b0" params={{p0: (<select value={target?.key ?? ''} onChange={e => { setSubject(e.target.value); setVariant(''); changed() }}>{subjects.map((s, i) => <option key={`${s.kind}:${s.key}:${i}`} value={s.key}>{s.label}</option>)}</select>)}} /></label>}
      {itemKind && <label><SfProjectMessage id="/source_49bb8401c90ff7c1f909ca2d" params={{p0: (<select value={variant} onChange={e => { setVariant(e.target.value); changed() }}><option value=""><SfProjectMessage id="/source_6dfe6683449173821b13e364" /></option>{targetItem?.variants.map(v => <option key={v.key} value={v.key}>{v.name}</option>)}</select>)}} /></label>}
      {!itemKind && kind !== 'reference' && <label><SfProjectMessage id="/source_a0a621f7e5247c5bc2ebf5a3" params={{p0: (<select value={trigger?.lineKey ?? ''} onChange={e => { setLineKey(e.target.value); changed() }}>{script?.lines.map(line => <option key={line.lineKey} value={line.lineKey}>{line.text}</option>)}</select>)}} /></label>}
      <label><SfProjectMessage id="/source_26b54735802876dec830fc45" params={{p0: (<input value={name} maxLength={200} onChange={e => { setName(e.target.value); changed() }} />)}} /></label>
      <label><SfProjectMessage id="/source_46dd7850dd099c83c7dcb854" params={{p0: (<textarea value={prompt} maxLength={12000} onChange={e => { setPrompt(e.target.value); changed() }} />)}} /></label>
      <label><SfProjectMessage id="/source_7239d036918d03622d62217b" params={{p0: (<textarea value={invariants} onChange={e => { setInvariants(e.target.value); changed() }} />)}} /></label>
      <label><SfProjectMessage id="/source_76c38407fe39832250393391" params={{p0: (<input value={negative} maxLength={4000} onChange={e => { setNegative(e.target.value); changed() }} />)}} /></label>
      <label><SfProjectMessage id="/source_dac5023e57fb86ec5158e8cb" params={{p0: (<textarea value={forbidden} onChange={e => { setForbidden(e.target.value); changed() }} />)}} /></label>
      <label><SfProjectMessage id="/source_91f457fddf37d600d6504ae6" params={{p0: (<select value={size} onChange={e => { setSize(Number(e.target.value)); changed() }}>{SIZES.map((s, i) => <option key={i} value={i}><SfProjectMessage id="/source_b3fb0984ca9649e4feb07c0c" params={{p0: (s.label), p1: (s.width), p2: (s.height)}} /></option>)}</select>)}} /></label>
      <label><SfProjectMessage id="/source_4591318358598fd069d3aedd" params={{p0: (<select value={tier} onChange={e => { setTier(e.target.value as '1K' | '2K'); changed() }}><option>1K</option><option>2K</option></select>)}} /></label>
      <label><SfProjectMessage id="/source_823931ca23207be643f9a276" params={{p0: (<input type="checkbox" checked={alpha} onChange={e => { setAlpha(e.target.checked); changed() }} />)}} /></label>
      <details><summary><SfProjectMessage id="/source_a36284f3e8dc8ffee059dfc8" /></summary>
        <label><SfProjectMessage id="/source_df81fe814bee432069639e4b" params={{p0: (<select value={referenceKey} onChange={e => { setReferenceKey(e.target.value);setGeneratedReference(null); resetReferenceConsent(); changed() }}><option value=""><SfProjectMessage3 id="/source_fee1e44469747a3414d3adcc" /></option>{importImages.map(a => <option key={a.assetKey} value={a.assetKey}>{a.name}</option>)}</select>)}} /></label>
        <GeneratedReferencePicker scope={scope} disabled={editDisabled} visible={visible} refreshKey={`${view.details?.build?.id??''}:${view.details?.build?.stateRevision??''}`} onAction={onAction}
          onSelect={value=>{setGeneratedReference(value);setReferenceKey('');resetReferenceConsent();changed()}}/>
        {generatedReference&&<p><SfProjectMessage id="/source_837e31c189793b052a37038b" params={{p0: (generatedReference.asset.name)}} /></p>}
        <label><SfProjectMessage id="/source_cff1f1d9b9c486f6f5929dde" params={{p0: (<select value={purpose} onChange={e => { setPurpose(e.target.value as AvgMediaReferenceV1['purpose']); resetReferenceConsent(); changed() }}>{PURPOSES.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>)}} /></label>
        <label><SfProjectMessage id="/source_bb7ca6c359b967064d728fd3" params={{p0: (<textarea value={allowedChange} maxLength={2000} onChange={e => { setAllowedChange(e.target.value); resetReferenceConsent(); changed() }} />)}} /></label>
        <label><SfProjectMessage id="/source_8daf2efe8f07a906eae2c645" params={{p0: (<input type="checkbox" checked={externalAllowed} onChange={e => { setExternalAllowed(e.target.checked); changed() }} />)}} /></label>
        <label><SfProjectMessage id="/source_6c2a3fcb2f956aba6898e242" params={{p0: (<input type="checkbox" checked={derivativeAllowed} onChange={e => { setDerivativeAllowed(e.target.checked); changed() }} />)}} /></label>
        <button className="lf-action" onClick={()=>void onAction(addReference)}><SfProjectMessage id="/source_6cc046055d13c04cdaac7a51" /></button>
        <ol>{references.map((r, i) => <li key={r.assetKey}>{i + 1}. {referenceNames[r.assetKey]??importImages.find(a => a.assetKey === r.assetKey)?.name ?? <SfProjectMessage2 id="/source_c080a7f320ad487d99335199" />} · {PURPOSES.find(([key]) => key === r.purpose)?.[1]}<button className="lf-action" onClick={() => { setReferences(references.filter((_, j) => j !== i)); changed() }}><SfProjectMessage id="/source_66f62c0a690eb23ea5809634" /></button></li>)}</ol>
      </details>
      <button className="lf-action" disabled={!name.trim() || !prompt.trim()} onClick={addRequirement}><SfProjectMessage id="/source_448c95e343cb3629d3b78f2f" /></button>
    </fieldset></details></>}
    {!visualPlanning&&<><h5><SfProjectMessage id="/source_57a06fdff970ad1b4b01186e" params={{p0: (requirements.length)}} /></h5>
    <ol>{requirements.map((r, i) => <li key={r.requirementKey}><SfProjectMessage id="/source_dd0b75c570531366822fb3a0" params={{p0: (<strong>{r.name}</strong>), p1: (KINDS.find(([key]) => key === (r.consumer.domain === 'reference' ? 'reference' : r.consumer.slot === 'icon' ? 'icon' : r.consumer.slot === 'detail' ? 'detail' : r.mediaKind))?.[1]), p2: (r.references.length)}} /><details><summary><SfProjectMessage id="/source_781c4a49a8a35bb0b10b07a7" /></summary><p>{r.prompt}</p><p><SfProjectMessage id="/source_34d30db42c201e629a843c98" params={{p0: (r.invariants.join('；') || getSfHelperCopy().text("/source_d6266f9a224dc726ccd1224c"))}} /></p><p><SfProjectMessage id="/source_1e40953d64592414b45f149a" params={{p0: ([r.negativePrompt, ...r.forbiddenDepictions].filter(Boolean).join('；') || getSfHelperCopy().text("/source_d6266f9a224dc726ccd1224c"))}} /></p><p>{r.width} × {r.height} · {r.resolutionTier} · {r.alpha === 'required' ? <SfProjectMessage2 id="/source_4f5b72ac1a25c85eb712318f" /> : <SfProjectMessage2 id="/source_e19d2100380d56e6c9353e64" />}</p><ul>{r.references.map(ref => <li key={ref.assetKey}>{ref.purpose} · {ref.allowedChange} · {ref.license}</li>)}</ul></details>
      <button className="lf-action" disabled={editDisabled || !canEdit || !enabled || familyPending || !!workspace.mediaBatch?.characterFamily} onClick={() => { setRequirements(requirements.filter((_, j) => j !== i)); changed() }}><SfProjectMessage id="/source_4c4bf3878e17c1cc58dce043" /></button></li>)}</ol>
    <div className="avg-actions"><button className="lf-action" disabled={editDisabled || !canEdit || !enabled || familyPending || !!workspace.mediaBatch?.characterFamily || !pending || !requirements.length} onClick={() => {
      if (name.trim() || prompt.trim() || references.length) { setError(new SfProjectCopyText("/source_8d49a24f63e1c93a5f9e8eb2", '请先将正在填写的图片加入需求清单，再保存整批需求')); return }
      void onAction(() => onSave(requirements))
    }}><SfProjectMessage id="/source_e6411d6c09b9c99d0ab7264e" /></button>
      <button className="lf-action" disabled={editDisabled || !pending} onClick={() => { setRequirements(workspace.mediaBatch?.requirements ?? []); setPending(false); setName(''); setPrompt(''); setReferences([]); setReferenceKey(''); setAllowedChange(''); resetReferenceConsent(); setError('') }}><SfProjectMessage id="/source_a6b48aefeffd8564e5ef1561" /></button>
      {workspace.mediaBatch && <button className="lf-action" disabled={editDisabled || !canEdit || !enabled || pending || familyPending} onClick={() => void onAction(onClear)}><SfProjectMessage id="/source_bb4f0e8496571e2c4dbcc095" /></button>}
      {workspace.mediaBatch&&build&&productionId&&(build.previewHash||closed)&&workspace.presentation.stage.assets.length>0&&<button className="lf-action" disabled={editDisabled||pending||familyPending||!canEdit} onClick={()=>void onAction(async()=>{
        await keepAvgGeneratedStageDraftV1({scope,productionId,expectedDraftRevision:view.draft.revision,expectedBuildId:build.id!})
        await onReload();onNotice(new SfProjectCopyText2("/source_5f4e7a9631cd86e537f70433", '已在编辑草稿中保留准确旧图并结束本批需求；新版本仍需核对方案与确认演出，旧图和调用账单保留。'))
      })}><SfProjectMessage id="/source_2f67cc284dccef94d1832be4" /></button>}
      <span>{pending ? <SfProjectMessage2 id="/source_814665649a94a49df53e8a99" /> : workspace.mediaBatch ? <SfProjectMessage2 id="/source_d61bc70ec9cfc42a37e074c3" /> : <SfProjectMessage2 id="/source_f3ae3c350f1868a82e187471" />}</span></div></>}
    {(workspace.mediaBatch?.visualReviewPolicy||visualPlanning)&&<ImageProcessingPlanPanel scope={scope} workspace={workspace} view={view} draftRevision={view.draft.revision} canEdit={(visualPlanning?canPrepareProcessing:canEdit)&&enabled}
      disabled={disabled||rawSelectionPending||pending||familyPending||anyReviewPending} onPending={setProcessingPending} onAction={onAction} onReload={onReload} onNotice={onNotice}/>}
    {currentBatch&&!visualPlanning&&assembly?.version!==3&&<MediaRecoveryPanel scope={scope} view={view} disabled={editDisabled||pending||familyPending||anyReviewPending} visible={visible} onAction={onAction} onReload={onReload} onNotice={onNotice}/>}
    {enabled&&visualPlanning&&build&&productionId&&(closed||build.previewHash)&&workspace.presentation.stage.assets.length>0
      &&(!pendingNextBrief||retainedVisualDraft)&&<section aria-label={sfProjectCopy.text("/source_305fcd508004288c6c29b319")}>
      <h5><SfProjectMessage id="/source_7ee171ff4137356b23b628d2" /></h5><p><SfProjectMessage id="/source_4b828328a932d64ed7f79096" /></p>
      <p><SfProjectMessage id="/source_11330e612e64d738087789f1" /></p>
      {pendingNextBrief&&<p><SfProjectMessage id="/source_061290b3223cc924b206bbf1" /></p>}
      {build.previewHash&&workspace.basePreviewHash!==build.previewHash&&<p><SfProjectMessage id="/source_fcb443d9bb755d1153af08d5" /></p>}
      <button className="lf-action" disabled={editDisabled||pending||familyPending||anyReviewPending||!!build.previewHash&&workspace.basePreviewHash!==build.previewHash} onClick={()=>void onAction(async()=>{
        await prepareAvgAssemblyBriefV1({scope,expectedDraftRevision:view.draft.revision,visualStageContinuation:{expectedBuildId:build.id!,expectedBuildRevision:build.stateRevision}})
        await onReload();onNotice(new SfProjectCopyText2("/source_2436ea241cd371a7d527a856", '已保留准确专业演出图并准备零生成调用的新方案；请到制作页核对并明确开始，当前演出仍需重新确认。'))
      })}><SfProjectMessage id="/source_3fb0affaefd4f54dce43ca62" /></button>
    </section>}
    {!!workspace.presentation.inheritedImages?.length&&<details><summary><SfProjectMessage id="/source_85610b7ae0ff2733e3f63911" params={{p0: (workspace.presentation.inheritedImages.length)}} /></summary><ul>{workspace.presentation.inheritedImages.map(entry=>{
      const source=entry.source,originalBuild=source.version===3?source.original.raw.buildNumber:source.version===4?source.original?.raw.buildNumber??source.raw.buildNumber:source.raw.buildNumber
      return <li key={entry.assetKey}><SfProjectMessage id="/source_3aa86449ce621617ae6d25b2" params={{p0: (workspace.presentation.stage.assets.find(asset=>asset.assetKey===entry.assetKey)?.name), p1: (originalBuild), p2: (source.raw.contentHash.slice(0,12)), p3: ((source.version===4||source.version===6)&&<span><SfProjectMessage id="/source_77d773fe8f2541678c1f30ad" params={{p0: (source.processing.contentHash.slice(0,12))}} /></span>)}} /><p>{entry.declaration}</p></li>
    })}</ul><p><SfProjectMessage id="/source_7cfed46e7adf76a5c34d3a1b" /></p></details>}
    {currentBatch&&closed&&<section aria-label={sfProjectCopy.text("/source_941447176c610fe100883a78")}><p><SfProjectMessage id="/source_c607bbcb23e91fad4dd31a1c" /></p><p><SfProjectMessage id="/source_06d492c43d6578344ee3d96c" /></p><button className="lf-action" disabled><SfProjectMessage id="/source_e5bf908295855808f892582a" params={{p0: (outstanding)}} /></button></section>}
    {currentBatch?.visualReviewPolicy&&closed&&<details><summary><SfProjectMessage id="/source_86d036d316c8dec06ce3c523" /></summary><p><SfProjectMessage id="/source_520825bacebfff376e1fb18d" /></p>{view.artifacts.filter(row=>row.artifactKey.startsWith('avg.review.visual.')).map(row=><article key={row.id}><p><SfProjectMessage id="/source_4b52757a242e057ede2abb64" params={{p0: (row.artifactKey), p1: (row.version), p2: (row.status)}} /></p><pre>{row.payloadJson}</pre></article>)}</details>}
    {visual?.version===5&&build&&['paused','cancelled','failed','recovery-required','preview-ready','release-ready','released'].includes(build.status)&&<HistoricalImagePanelV5 scope={scope} view={view}
      disabled={disabled||processingPending||pending||familyPending||anyReviewPending} visible={visible} onAction={onAction} onReload={onReload} onNotice={onNotice} onPending={setRawSelectionPending}/>}
    {visual?.version===4&&build&&['paused','cancelled','failed','recovery-required'].includes(build.status)&&view.artifacts.some(row=>row.artifactKey==='avg.media.compiled-visual-requirements'&&row.status==='accepted')&&<HistoricalImagePanel scope={scope} view={view} disabled={disabled||processingPending||pending||familyPending||anyReviewPending} onAction={onAction} onReload={onReload} onNotice={onNotice} onPending={setRawSelectionPending}/>}
    {currentBatch && productionId && build && !closed && <section aria-label={sfProjectCopy.text("/source_b62459a8c23098de45269652")}><h5><SfProjectMessage id="/source_2ae420e81b384fed83891bdd" params={{p0: (build.buildNumber)}} /></h5>
      <p><SfProjectMessage id="/source_0a106e8b7b34309964a23537" params={{p0: (currentBatch.requirements.length), p1: (outstanding)}} /></p>
      {!sourcesReady && <p><SfProjectMessage id="/source_54e83adb5a849f14a5b99379" /></p>}
      {blockedProcessing.map(task=><p role="alert" key={task.taskKey}><SfProjectMessage id="/source_3d2436f2bb8620f0e7e4f834" params={{p0: (task.taskKey), p1: (task.blocker??getSfHelperCopy().text("/source_b289ffa39561c2bbba67ed81"))}} /></p>)}
      {recovery&&<p><SfProjectMessage id="/source_d9733bb544558e6ee6f9b29e" params={{p0: (recovery.retained.length), p1: (recovery.rerunRequirementKeys.length)}} /></p>}
      <button className="lf-action lf-action-primary" disabled={editDisabled || pending || familyPending || anyReviewPending || blockedProcessing.length>0 || assembly?.version===3&&!avgVoiceProductionEnabledV3() || (newRequests>0&&(!enabled||!readiness.ready)) || !canAdopt || !sourcesReady || !unfinished} onClick={() => void onGenerate()}>{assembly?.version===3?<SfProjectMessage2 id="/source_3f098c7be6b9294f29cd3543" />:outstanding===0&&pendingProcessing>0?<SfProjectMessage2 id="/source_840e1f41c6f5a477f8f3d51f" />:visualPlanning&&view.details?.executionBrief?.avgVisualPlanning?.rawReuse?.length?<SfProjectMessage2 id="/source_556f0c57f4f696683960d4f5" params={{p0: (`${(newRequests)}`)}} />:recovery?<SfProjectMessage2 id="/source_556f0c57f4f696683960d4f5" params={{p0: (`${(newRequests)}`)}} />:<SfProjectMessage2 id="/source_e5bf908295855808f892582a" params={{p0: (`${(outstanding)}`)}} />}</button>
      {generating && <button className="lf-action" onClick={onCancel}><SfProjectMessage id="/source_1ed6c7b1899d84395926d929" /></button>}
      {currentBatch.requirements.map(r => <RawChoiceCard key={`${build.id}:${r.requirementKey}`} scope={scope} productionId={productionId} requirement={r} visualVersion={visual?.version===5?5:undefined}
        expanded={visible && expandedKey === r.requirementKey} onExpand={() => setPreviewKey(expandedKey === r.requirementKey ? '' : r.requirementKey)}
        raw={accepted(avgRawMediaArtifactKeyV1(r.requirementKey))} processed={accepted(avgProcessedImageArtifactKeyV1(r.requirementKey))} needsProcessing={!!definition?.imageProcessing?.entries.some(e=>e.requirementKey===r.requirementKey)} selected={accepted(avgMediaChoiceArtifactKeyV1(r.requirementKey))}
        pending={view.artifacts.find(row => row.artifactKey === avgMediaChoiceArtifactKeyV1(r.requirementKey) && row.status === 'pending')}
        disabled={editDisabled || pending || familyPending} canAdopt={canAdopt} declaration={declaration} onAction={onAction} onReload={onReload}
        reviewPolicy={!!currentBatch.visualReviewPolicy} review={accepted(avgVisualReviewArtifactKeyV1(r.requirementKey))}
        reviewCandidate={view.artifacts.filter(row=>row.artifactKey===avgVisualReviewArtifactKeyV1(r.requirementKey)&&row.status==='pending'&&row.version>(accepted(avgVisualReviewArtifactKeyV1(r.requirementKey))?.version??0)).sort((a,b)=>b.version-a.version)[0]}
        reviewLocked={Object.prototype.hasOwnProperty.call((JSON.parse(build.budgetLedgerJson) as {tasks?:object}).tasks??{},`avg.author.visual-review.${r.requirementKey}`)} anyReviewPending={anyReviewPending} onReviewPending={onReviewPending}/>) }
      <button className="lf-action" disabled={editDisabled || pending || familyPending || anyReviewPending || !canAdopt || !allChoices} onClick={() => void onAction(async () => {
        await configureAvgChosenMediaDraftV2({ scope, productionId, expectedDraftRevision: view.draft.revision }); await onReload(); onNotice(new SfProjectCopyText2("/source_8f912568cab9b8a141ca64a4", '已选图片已配置到演出草稿，请到制作页查看并确认演出候选。'))
      })}><SfProjectMessage id="/source_096bbe51a7fb3e5095c38cf4" /></button>
      {['recovery-required', 'failed', 'cancelled'].includes(build.status) && <p><SfProjectMessage id="/source_c607bbcb23e91fad4dd31a1c" /></p>}
    </section>}
  </section>
}
