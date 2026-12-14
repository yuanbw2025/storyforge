import { getProjectCopy as getSfNativeCaptionCopy } from "../../i18n/project-copy-browser"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { readAvgRawImageCandidateBytesV5,readAvgProcessedImageCandidateBytesV5,type AvgV5PreviewBoundary,type AvgV5ProcessedImageDisplayEvidence } from '../../lib/avg/media-candidate-preview-v5'
import type { AvgVisualRawReuseSourceV4 } from '../../lib/avg/visual-image-reuse-contract'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { FrozenRuntimeMediaAssetV2, ProductMediaKind, WorkspaceScope } from '../../lib/types'
import { readAvgDraftMediaV1 } from '../../lib/avg/editor-service'
import { readAvgRawImageCandidateBytesV2, readAvgRetainedImageCandidateBytesV1,readAvgProcessedImageCandidateBytesV1 } from '../../lib/avg/assembly-service'
import { canonicalProductProductionJsonV2 } from '../../lib/product-production/hash'
import { readAvgAdoptedGeneratedImageV2 } from '../../lib/avg/media-generated-reference'
import type { AvgGeneratedImageSource } from '../../lib/avg/media-generated-reference-contract'
import { readAvgAdoptedGeneratedVoice } from '../../lib/avg/generated-voice-source'
import type { AvgGeneratedVoiceSource } from '../../lib/avg/stage-processed-voice-source-contract'
import type { AvgHistoricalVisualBoundaryV4 } from '../../lib/avg/visual-image-history'

export const AVG_MEDIA_KIND_LABELS: Record<ProductMediaKind, string> = { get background() { return getSfNativeCaptionCopy().text("/source_bc0bc9f340ae92372220f467") }, get 'character-pose'() { return getSfNativeCaptionCopy().text("/source_4eda16d2eda4e4b645c09395") }, get 'character-expression'() { return getSfNativeCaptionCopy().text("/source_fd348c0376af87cb8e0e7d05") },
  cg: 'CG', get ui() { return getSfNativeCaptionCopy().text("/source_6abef17c0287913d18c9c1c2") }, get bgm() { return getSfNativeCaptionCopy().text("/source_50561faf3f5f0fbab3d0b9da") }, get ambience() { return getSfNativeCaptionCopy().text("/source_ddb3bf0b2a687927e8d86858") }, get sfx() { return getSfNativeCaptionCopy().text("/source_5e9d80d0e3c3953a8a5bc76a") }, get voice() { return getSfNativeCaptionCopy().text("/source_41318cd30bbc3cc22ed43940") } }
export interface AvgRawPreviewReference { requirementKey: string; version: number; contentHash: string; visualVersion?:5;historicalV5?:AvgV5PreviewBoundary; retained?:boolean;processed?:boolean;historical?:Omit<AvgHistoricalVisualBoundaryV4,'scope'>;historicalSource?:AvgVisualRawReuseSourceV4 }
const previewBackdrops = {
  original: { get label() { return getSfNativeCaptionCopy().text("/source_32c73fab65ebf9a96cee17dd") }, style: {} },
  grid: { get label() { return getSfNativeCaptionCopy().text("/source_76a8537151cccdfda6d2c3e6") }, style: { backgroundColor: '#ffffff', backgroundImage: 'repeating-conic-gradient(#d8d8d8 0 25%, #ffffff 0 50%)', backgroundSize: '20px 20px' } },
  light: { get label() { return getSfNativeCaptionCopy().text("/source_be7827203cadfb380602ec4d") }, style: { backgroundColor: '#f7f7f7', backgroundImage: 'none' } },
  neutral: { get label() { return getSfNativeCaptionCopy().text("/source_b03bb7a6c3290a78d41499d1") }, style: { backgroundColor: '#808080', backgroundImage: 'none' } },
  dark: { get label() { return getSfNativeCaptionCopy().text("/source_4ddc6d16009588c1a19e899b") }, style: { backgroundColor: '#181818', backgroundImage: 'none' } },
} satisfies Record<string, { label: string; style: CSSProperties }>
type PreviewBackdrop = keyof typeof previewBackdrops

/** Local URLs are created only after the existing owner/hash proof reader.
 * Provider URL strings and arbitrary Blob IDs are never displayed directly. */
export default function MediaAssetPreview({ scope, asset, productionId, raw, rawSound, generatedSource, generatedVoiceSource, onObserved,onUnavailable,comparisonAspectRatio,smallImageSizes,caption }: {
  scope: WorkspaceScope; asset: FrozenRuntimeMediaAssetV2; productionId?: number | null; raw?: AvgRawPreviewReference; generatedSource?: AvgGeneratedImageSource; onObserved?: () => void;onUnavailable?:()=>void
  comparisonAspectRatio?:number;smallImageSizes?:readonly number[];caption?:string
  generatedVoiceSource?: AvgGeneratedVoiceSource
  rawSound?: { artifactKey: string; version: number; contentHash: string }
}) {
  const sfProjectCopy3 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const [url, setUrl] = useState(''), [error, setError] = useSfProjectMessageState('')
  const [processingEvidence,setProcessingEvidence]=useState<AvgV5ProcessedImageDisplayEvidence|null>(null)
  const [backdrop, setBackdrop] = useState<PreviewBackdrop>('original')
  const [readAttempt, setReadAttempt] = useState(0)
  const [voiceOrigin, setVoiceOrigin] = useState<{ buildNumber: number; text: string; speaker: string | null; voiceId: string;
    declaration: string; reference: string } | null>(null)
  const unavailable=useRef(onUnavailable);unavailable.current=onUnavailable
  const audio = useRef<HTMLAudioElement>(null)
  const requirementKey = raw?.requirementKey, version = raw?.version, contentHash = raw?.contentHash
  const retained=raw?.retained??false
  const processed=raw?.processed??false,visualVersion=raw?.visualVersion
  const historicalV5Json=raw?.historicalV5?JSON.stringify(raw.historicalV5):''
  const historicalJson=raw?.historical?JSON.stringify(raw.historical):''
  const historicalSourceJson=raw?.historicalSource?JSON.stringify(raw.historicalSource):''
  const generatedSourceJson=generatedSource?JSON.stringify(generatedSource):''
  const generatedVoiceSourceJson = generatedVoiceSource ? JSON.stringify(generatedVoiceSource) : ''
  const assetJson = JSON.stringify(asset)
  const rawSoundJson = rawSound ? JSON.stringify(rawSound) : ''
  useEffect(() => {
    let alive = true, created = ''
    const element = audio.current
    setUrl(''); setError(''); setVoiceOrigin(null); setBackdrop('original');setProcessingEvidence(null)
    const current = JSON.parse(assetJson) as FrozenRuntimeMediaAssetV2
    const read = async () => {
      if(historicalV5Json&&(visualVersion!==5||!requirementKey))throw new SfProjectCopyError("/source_c61e5565545eb89150671cc5", '新版历史预览缺少准确版本')
      if ([!!requirementKey, !!rawSoundJson, !!generatedSourceJson, !!generatedVoiceSourceJson].filter(Boolean).length > 1) throw new SfProjectCopyError("/source_933749ce9659fbee9bddf2f8", '媒资预览不能同时声明多种来源')
      if (rawSoundJson) {
        if (!productionId) throw new SfProjectCopyError("/source_1da99d59fd1acd1a8dd68c9f", '原声音缺少准确制作来源')
        const candidate = await (await import('../../lib/avg/sound-workbench-service')).readAvgSoundCandidateV1({ scope, productionId, raw: JSON.parse(rawSoundJson) })
        if (canonicalProductProductionJsonV2(candidate.asset) !== canonicalProductProductionJsonV2(current)) throw new SfProjectCopyError("/source_25e467d29d0e564e85ead01e", '显示声音与准确原音频不一致')
        return candidate.data
      }
      if(historicalSourceJson&&!historicalJson)throw new SfProjectCopyError("/source_9da568d551ee06e85fe6617b", '便携原图预览缺少准确历史边界')
      if(historicalJson&&(!requirementKey||processed||retained))throw new SfProjectCopyError("/source_6df4b628563436f4856dc4a0", '历史原图预览缺少准确来源或混入了其他加工来源')
      if (generatedVoiceSourceJson) {
        const candidate = await readAvgAdoptedGeneratedVoice({ scope, source: JSON.parse(generatedVoiceSourceJson) as AvgGeneratedVoiceSource })
        if (canonicalProductProductionJsonV2(candidate.asset) !== canonicalProductProductionJsonV2(current)) throw new SfProjectCopyError("/source_dc8b87fe784692e15aa7b9df", '显示配音与准确已采用来源不一致')
        if (alive) setVoiceOrigin({ buildNumber: candidate.source.raw.buildNumber, text: candidate.requirement.text,
          speaker: candidate.requirement.speakerKey ?? null, voiceId: candidate.preset.voiceId,
          declaration: candidate.preset.rights.declaration, reference: candidate.preset.rights.reference })
        return candidate.data
      }
      if(generatedSourceJson){
        const candidate=await readAvgAdoptedGeneratedImageV2({scope,source:JSON.parse(generatedSourceJson) as AvgGeneratedImageSource})
        if(canonicalProductProductionJsonV2(candidate.asset)!==canonicalProductProductionJsonV2(current))throw new SfProjectCopyError("/source_471549390a412c45557283fa", '显示图片与准确生成参考不一致')
        return candidate.data
      }
      if (!requirementKey) return readAvgDraftMediaV1(scope, current)
      if (!productionId || version === undefined || !contentHash) throw new SfProjectCopyError("/source_35306024cc9b1c16aadbe497", '原图缺少准确制作来源')
      if(visualVersion===5&&(retained||historicalSourceJson||historicalJson))throw new SfProjectCopyError("/source_19c65508afcf2948cfcdc1ca", '新版预览不能混入旧版原图复验来源')
      if(visualVersion===5&&processed){
        const candidate=await readAvgProcessedImageCandidateBytesV5({scope,productionId,requirementKey,version,contentHash,
          ...(historicalV5Json?{historical:JSON.parse(historicalV5Json) as AvgV5PreviewBoundary}:{})})
        if(canonicalProductProductionJsonV2(candidate.asset)!==canonicalProductProductionJsonV2(current))throw new SfProjectCopyError("/source_47a6c0d0c58eae36faf43f83", '显示图片与准确原图不一致')
        if(alive)setProcessingEvidence(candidate.processingEvidence)
        return candidate.data
      }
      const reader=visualVersion===5?(processed?readAvgProcessedImageCandidateBytesV5:readAvgRawImageCandidateBytesV5)
        :processed?readAvgProcessedImageCandidateBytesV1:retained?readAvgRetainedImageCandidateBytesV1:readAvgRawImageCandidateBytesV2
      const candidate = historicalJson
        ?await(await import('../../lib/avg/visual-image-history')).readAvgHistoricalImageCandidateBytesV4({
          ...JSON.parse(historicalJson) as Omit<AvgHistoricalVisualBoundaryV4,'scope'>,scope,productionId,requirementKey,version,contentHash,...(historicalSourceJson?{source:JSON.parse(historicalSourceJson) as AvgVisualRawReuseSourceV4}:{})})
        :await reader({ scope, productionId, requirementKey, version, contentHash,...(historicalV5Json?{historical:JSON.parse(historicalV5Json) as AvgV5PreviewBoundary}:{}) })
      if (canonicalProductProductionJsonV2(candidate.asset) !== canonicalProductProductionJsonV2(current)) throw new SfProjectCopyError("/source_47a6c0d0c58eae36faf43f83", '显示图片与准确原图不一致')
      return candidate.data
    }
    void read().then(bytes => {
      if (!alive) return
      created = URL.createObjectURL(new Blob([bytes], { type: current.mimeType })); setUrl(created)
    }).catch(cause => { if (alive){setError(preserveSfProjectMessage(cause, String(cause), "string"));unavailable.current?.()} })
    return () => { alive = false; element?.pause(); if (created) URL.revokeObjectURL(created) }
  }, [scope, assetJson, productionId, requirementKey, version, contentHash, retained, processed, visualVersion, historicalV5Json, historicalJson, historicalSourceJson, generatedSourceJson, generatedVoiceSourceJson, rawSoundJson, readAttempt, setError])
  return <figure className="avg-assembly-media-preview"><figcaption>{caption??asset.name} · {AVG_MEDIA_KIND_LABELS[asset.kind]}</figcaption>
    {error && <><p role="alert">{error}</p><button className="lf-action" aria-label={sfProjectCopy3.text("/source_bcdf065141d385bbad5ae9c1", {p0: (`${(asset.name)}`)})} onClick={()=>setReadAttempt(value=>value+1)}><SfProjectMessage id="/source_72603b363b1c0a798fe66437" /></button><p><SfProjectMessage id="/source_455c1c764cd38bea79e28474" /></p></>}
    {asset.mimeType.startsWith('audio/') ? <audio ref={audio} controls src={url || undefined} preload="metadata" />
      : url ? <>{!error&&<details className="avg-preview-backdrops"><summary><SfProjectMessage id="/source_961693f42ffeac51ef0b1cb0" /></summary>
          <div role="group" aria-label={sfProjectCopy3.text("/source_348e80535f91682965cc106a", {p0: (`${(asset.name)}`)})}>
            {(Object.keys(previewBackdrops) as PreviewBackdrop[]).map(value=><button key={value} type="button" className="lf-action"
              aria-pressed={backdrop===value} onClick={()=>setBackdrop(value)}>{previewBackdrops[value].label}</button>)}
          </div><p><SfProjectMessage id="/source_a8633707682d0f604bfee542" /></p>
        </details>}
        <img key={url} src={url} alt={asset.altText || asset.name} onLoad={onObserved} onError={historicalJson||historicalV5Json||visualVersion===5||generatedSourceJson||onUnavailable?()=>{setError(new SfProjectCopyText("/source_f7ad61e35d0a99a3f87b50bb", '原图无法解码，请重新读取并核对文件。'));setProcessingEvidence(null);unavailable.current?.()}:undefined}
          style={{...previewBackdrops[backdrop].style,...(comparisonAspectRatio?{aspectRatio:comparisonAspectRatio}:{})}}/>
        {processingEvidence?.contentHash===asset.contentHash&&<ProcessingEvidenceView evidence={processingEvidence}/>}
        {smallImageSizes&&<div className="avg-review-icon-sizes">{smallImageSizes.map(size=><img key={size} src={url} alt={sfProjectCopy3.text("/source_ecb00a78db43a9e3a2d35a4a", {p0: (`${(asset.name)}`), p1: (`${(size)}`)})} style={{width:size,height:size,objectFit:'contain',...previewBackdrops[backdrop].style}}/>)}</div>}</> : <p><SfProjectMessage id="/source_a4f353a6c6ad9a26cada90b6" /></p>}
    <p><SfProjectMessage id="/source_b6154d9548331bb2a05cc3a9" params={{p0: (asset.width && asset.height ? `${asset.width} × ${asset.height}` : getSfHelperCopy().text("/source_67d54f9c74b780b7c8b29102",{p0:(`${(((asset.durationMs ?? 0) / 1000).toFixed(2))}`)})), p1: (Math.ceil(asset.byteSize / 1024))}} /></p>
    <p><SfProjectMessage id="/source_aa8706aa0d8ade710caf13af" params={{p0: (asset.source), p1: (asset.license)}} /></p>
    {voiceOrigin && <div aria-label={sfProjectCopy.text("/source_8e98fe1afc969e973621850e")}>
      <p><SfProjectMessage id="/source_04a9c6e2a782157bfda2d80d" params={{p0: (voiceOrigin.buildNumber), p1: voiceOrigin.speaker ?? sfProjectCopy.text('/source_d7ccc83c58b44901a7d25417'), p2: (voiceOrigin.voiceId)}} /></p>
      <p><SfProjectMessage id="/source_628eb5d18f537c315f527905" params={{p0: (voiceOrigin.text)}} /></p><p><SfProjectMessage id="/source_ed40def8f7f8b37415027d09" params={{p0: (voiceOrigin.declaration)}} /></p><p><SfProjectMessage id="/source_87b777fd02df2e38f6ad8dd8" params={{p0: (voiceOrigin.reference)}} /></p>
    </div>}
  </figure>
}

function ProcessingEvidenceView({evidence}:{evidence:AvgV5ProcessedImageDisplayEvidence}){
  const sfProjectCopy2 = useSfProjectCopy()

  const foreground=evidence.foreground
  const percent=(value:number)=>`${(value*100).toFixed(1)}%`
  return <section aria-label={sfProjectCopy2.text("/source_094eea63235ed0e011cf5078")}><h6><SfProjectMessage id="/source_a36ab71be78739407b18e3f3" /></h6>
    <p>{evidence.contentHash.slice(0,12)} · {evidence.output.width} × {evidence.output.height} · {evidence.output.hasAlpha?<SfProjectMessage2 id="/source_2f18cb40c8aea46db64447cd" />:<SfProjectMessage2 id="/source_551e86815a16f07189d5736c" />}</p>
    {foreground?<> {'modelId' in foreground
      ? <p><SfProjectMessage id="/source_63eed617a3c76306e2f36118" params={{p0: (foreground.algorithm), p1: (foreground.modelId), p2: (percent(foreground.modelScore)), p3: (percent(foreground.alphaCoverage)), p4: (foreground.device)}} /></p>
      : <p><SfProjectMessage id="/source_5a45227a8f6dc26abd44ffbc" params={{p0: (foreground.algorithm), p1: (percent(foreground.algorithmMaskRatio)), p2: (percent(foreground.removedPixelRatio))}} /></p>}
      {'backdropColor'in foreground&&<p><SfProjectMessage id="/source_1054d87d5550cdec0e50c3c5" params={{p0: (foreground.backdropColor.red), p1: (foreground.backdropColor.green), p2: (foreground.backdropColor.blue), p3: (percent(foreground.backdropBorderCoverage))}} /></p>}
      {'reservedBorderRatio'in foreground&&<p><SfProjectMessage id="/source_39c442d1cc9ded08a388f106" params={{p0: (percent(foreground.reservedBorderRatio))}} /></p>}
      {'background'in foreground&&<details><summary><SfProjectMessage id="/source_035210bcb74febe9fe031100" /></summary><p><SfProjectMessage id="/source_87f40ae71d247fe85f3c10c7" params={{p0: (foreground.background.median.join(', ')), p1: (percent(foreground.background.borderCoverage)), p2: (foreground.background.floodPixelCount), p3: (foreground.background.removedMaskPixelCount)}} /></p><p><SfProjectMessage id="/source_e295673ff9fae7d62802b9f8" /></p></details>}
      {'selectedCandidateIndex'in foreground&&<details><summary><SfProjectMessage id="/source_64039d19932423ad5401f8e7" /></summary>
        <p><SfProjectMessage id="/source_e8b3e1d126e964b671346901" params={{p0: (percent(foreground.maskCoverage)), p1: (percent(foreground.alphaThresholdCoverage))}} /></p>
        <table><thead><tr><th><SfProjectMessage id="/source_b128cc3bb18eff70557f7f67" /></th><th><SfProjectMessage id="/source_767223c18b7c283c85a78c61" /></th><th><SfProjectMessage id="/source_806d4ed27b5ee6a463767a9c" /></th><th><SfProjectMessage3 id="/source_83d2dd4b164e661254c3c108" /></th></tr></thead><tbody>
          {foreground.candidates.map((candidate,index)=><tr key={index}><td>{candidate.promptIndex===0?<SfProjectMessage2 id="/source_518a905c4bc78edcb1c1ed1a" />:<SfProjectMessage2 id="/source_e257dbb5766e158c792506b2" />} · {candidate.maskIndex+1}</td>
            <td>{percent(candidate.score)}</td><td>{percent(candidate.maskCoverage)}</td><td>{index===foreground.selectedCandidateIndex?<SfProjectMessage2 id="/source_711193dea267612f9b62c0de" />:<SfProjectMessage3 id="/source_db8774aa8f3a1163ec3fe2d2" />}</td></tr>)}
        </tbody></table></details>}
      <details><summary><SfProjectMessage id="/source_1a7ff77269e18516725f04b7" /></summary><p><SfProjectMessage id="/source_49baa73ac4e4c3c7a6cefc4f" params={{p0: (foreground.clearedPixelCount), p1: (foreground.translucentPixelCount), p2: (foreground.opaquePixelCount)}} /></p>
        {'correctedPixelCount'in foreground&&<p><SfProjectMessage id="/source_242513a71a7f711dca39e6cf" params={{p0: (foreground.correctedPixelCount), p1: (foreground.unsupportedBoundaryPixelCount)}} /></p>}
        {'maxCompositeResidual'in foreground&&<p><SfProjectMessage id="/source_23da1f70bee175dc8198a98d" params={{p0: (foreground.maxCompositeResidual)}} /></p>}</details>
    </>:<p><SfProjectMessage id="/source_0377d4a0161c65cc844c7323" /></p>}
    <p><SfProjectMessage id="/source_8a54c7fa85dcb7513cd3c02b" /></p>
  </section>
}
