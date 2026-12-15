import { getProjectCopy as getRemainingCopy } from "../../i18n/project-copy-browser"
import { renderProjectUiMessage as renderRemainingMessage } from "../../i18n/project-message-state"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useRef, useState } from 'react'
import type { WorkspaceScope } from '../../lib/types'
import type { AvgMediaReferenceV2 } from '../../lib/avg/media-reference-contract-v2'
import type { AvgVisualRawReuseSourceV5 } from '../../lib/avg/visual-image-reuse-contract'
import { AVG_REGION_COMPOSITE_ALGORITHM_V1, parseAvgImageRegionCompositeRecipeV3, deriveAvgRegionCompositeGeometryV1,
  type AvgImageRegionCompositeRecipeV3, type AvgRegionRectV1 } from '../../lib/avg/image-region-composite-contract'
import type { readAvgRegionEditorImagesV1, previewAvgRegionEditorV1 } from '../../lib/avg/image-region-editor-preview'
import RegionCompositeImageEditor from './RegionCompositeImageEditor'

type Images = Awaited<ReturnType<typeof readAvgRegionEditorImagesV1>>
type Trial = Awaited<ReturnType<typeof previewAvgRegionEditorV1>>
const blank = (): AvgRegionRectV1 => ({ x: 0, y: 0, width: 0, height: 0 })
const identity = (ref: AvgMediaReferenceV2) => `${ref.assetKey}:${ref.assetVersion}:${ref.contentHash}`

export default function RegionCompositeRecipeEditor({ scope, references, source, recipe, disabled, onChange, onValid, onPending }: {
  scope: WorkspaceScope; references: AvgMediaReferenceV2[]; source?: AvgVisualRawReuseSourceV5; recipe: AvgImageRegionCompositeRecipeV3 | null;
  disabled: boolean; onChange: (recipe: AvgImageRegionCompositeRecipeV3) => void; onValid: (valid: boolean) => void; onPending: (pending: boolean) => void
}) {
  const sfProjectCopy = useSfProjectCopy()

  const options = references.filter(ref => ref.purpose === 'identity' && ref.generatedSource && ref.providerInputAllowed && ref.derivativeUseAllowed)
  const savedIdentity = recipe ? `${recipe.baseReference.assetKey}:${recipe.baseReference.assetVersion}:${recipe.baseReference.contentHash}` : ''
  const [selected, setSelected] = useState(savedIdentity || (options[0] ? identity(options[0]) : ''))
  const [images, setImages] = useState<Images | null>(null), [urls, setUrls] = useState<{ raw: string; base: string } | null>(null)
  const [loadError, setLoadError] = useSfProjectMessageState(''), [trialError, setTrialError] = useSfProjectMessageState(''), [loading, setLoading] = useState(false)
  const [index, setIndex] = useState(0), [busy, setBusy] = useState(false), [trial, setTrial] = useState<Trial | null>(null), [trialUrl, setTrialUrl] = useState('')
  const running = useRef<AbortController | null>(null), callback = useRef(onValid), pendingCallback = useRef(onPending); callback.current = onValid; pendingCallback.current = onPending
  const optionJson = JSON.stringify(options), sourceJson = JSON.stringify(source ?? null), scopeJson = JSON.stringify(scope)
  const reference = options.find(ref => identity(ref) === selected), referenceJson = JSON.stringify(reference ?? null), recipeJson = JSON.stringify(recipe)
  useEffect(() => {
    const next = JSON.parse(optionJson) as AvgMediaReferenceV2[]
    if (!next.some(ref => identity(ref) === selected)) setSelected(next.find(ref => identity(ref) === savedIdentity) ? savedIdentity : next[0] ? identity(next[0]) : '')
  }, [optionJson, selected, savedIdentity])
  useEffect(() => {
    let active = true; setImages(null); setLoadError(''); setLoading(false)
    if (sourceJson === 'null' || referenceJson === 'null') return
    setLoading(true)
    void import('../../lib/avg/image-region-editor-preview').then(api => api.readAvgRegionEditorImagesV1({ scope: JSON.parse(scopeJson),
      source: JSON.parse(sourceJson), reference: JSON.parse(referenceJson) })).then(value => { if (active) setImages(value) })
      .catch(error => { if (active) setLoadError(preserveSfProjectMessage(error, error instanceof Error ? error.message : new SfProjectCopyText("/source_8cf746b99bf1623b7c8662b2", '无法读取这两张图'))) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [scopeJson, sourceJson, referenceJson, setLoadError])
  useEffect(() => {
    if (!images) { setUrls(null); return }
    const raw = URL.createObjectURL(new Blob([images.raw.data], { type: images.raw.asset.mimeType })), base = URL.createObjectURL(new Blob([images.base.data], { type: images.base.asset.mimeType }))
    setUrls({ raw, base }); return () => { URL.revokeObjectURL(raw); URL.revokeObjectURL(base) }
  }, [images])
  useEffect(() => { running.current?.abort(); running.current = null; setBusy(false); setTrial(null); setTrialError('') }, [recipeJson, scopeJson, sourceJson, referenceJson, setTrialError])
  useEffect(() => () => { running.current?.abort() }, [])
  useEffect(() => {
    if (!trial) { setTrialUrl(''); return }
    const url = URL.createObjectURL(new Blob([trial.data], { type: 'image/png' })); setTrialUrl(url); return () => URL.revokeObjectURL(url)
  }, [trial])
  const matches = !!recipe && savedIdentity === selected && !!images && recipe.width === images.base.width && recipe.height === images.base.height
  let validation = ''
  if (recipe) { try { parseAvgImageRegionCompositeRecipeV3(recipe); if (images) deriveAvgRegionCompositeGeometryV1(recipe, images.raw.width, images.raw.height) }
    catch (error) { validation = error instanceof Error ? renderRemainingMessage(preserveSfProjectMessage(error, error.message))() : getRemainingCopy().text("/source_4009b40e0dc0e4b58888e5cc") } }
  const valid = matches && !loading && !loadError && !validation
  useEffect(() => { callback.current(valid); return () => callback.current(false) }, [valid])
  const pendingBase = !disabled && !!recipe && savedIdentity !== selected
  useEffect(() => { pendingCallback.current(pendingBase); return () => pendingCallback.current(false) }, [pendingBase])
  const selectedRegion = recipe?.regions[index]
  const editRegion = (side: 'source' | 'target', rect: AvgRegionRectV1) => {
    if (!recipe || !matches || disabled) return
    onChange({ ...recipe, regions: recipe.regions.map((region, i) => i === index ? { ...region, [side]: rect } : region) })
  }
  const begin = () => {
    if (!images || !reference || disabled) return
    onChange({ schema: 'storyforge.avg.image-processing-recipe', version: 3, algorithm: AVG_REGION_COMPOSITE_ALGORITHM_V1,
      width: images.base.width, height: images.base.height, baseReference: { assetKey: reference.assetKey, assetVersion: reference.assetVersion, contentHash: reference.contentHash },
      regions: [], alphaPolicy: 'preserve-base-alpha', declaration: recipe?.declaration ?? '' }); setIndex(0)
  }
  const preview = async () => {
    if (!valid || !recipe || !images || busy || running.current || disabled) return
    const controller = new AbortController(); running.current = controller; setBusy(true); setTrialError(''); setTrial(null)
    try { const api = await import('../../lib/avg/image-region-editor-preview'), output = await api.previewAvgRegionEditorV1({ scope, recipe, sourceRead: images.sourceRead, signal: controller.signal })
      if (!controller.signal.aborted && running.current === controller) setTrial(output)
    } catch (error) { if (!controller.signal.aborted && running.current === controller) setTrialError(preserveSfProjectMessage(error, error instanceof Error ? error.message : new SfProjectCopyText("/source_a6ffc5622b8c776481df9360", '本地试算失败'))) }
    finally { if (running.current === controller) { running.current = null; setBusy(false) } }
  }
  return <section aria-label={sfProjectCopy.text("/source_f71bbaa34fe8de71e3beb0fc")} style={{ gridColumn: '1 / -1', minWidth: 0 }}><h6><SfProjectMessage id="/source_303486d06cdaec9feed2d2ac" /></h6>
    <p><SfProjectMessage id="/source_861f2d46df3ca1c4135a7100" /></p>
    {!source ? <p><SfProjectMessage id="/source_c3a3129c9c0c665da4f021c2" /></p> : !options.length ? <p><SfProjectMessage id="/source_48d14c3ee2e1009bc9020fa3" /></p> : <>
      <label><SfProjectMessage id="/source_4439668e32edbcddc83d314c" params={{p0: (<select aria-label={sfProjectCopy.text("/source_b94528141979fd8fac910db7")} disabled={disabled || busy} value={selected} onChange={event => setSelected(event.target.value)}>
        {options.map((ref, i) => <option key={identity(ref)} value={identity(ref)}><SfProjectMessage id="/source_3f333d962dc5af7caf71343f" params={{p0: (i + 1), p1: (ref.assetVersion)}} /></option>)}
      </select>)}} /></label>
      {loading && <p role="status"><SfProjectMessage id="/source_4e318365d4fedee44a2b9f47" /></p>}{loadError && <p role="alert">{loadError}</p>}
      {!!images && <p><SfProjectMessage id="/source_f0fee5696cf8965744ce449d" params={{p0: (images.raw.asset.name), p1: (images.base.asset.name)}} /></p>}
      {!matches && <button className="lf-action" disabled={!images || disabled || loading || busy} onClick={begin}>{recipe ? <SfProjectMessage2 id="/source_8c6dfc9e8eb98f5eb9416d8d" /> : <SfProjectMessage2 id="/source_5eca3f409b1ba82ec7ecb36c" />}</button>}
      {!!recipe && matches && <>
        <p><SfProjectMessage id="/source_f566c06cb08fd7236f1302c4" /></p>
        <label><SfProjectMessage id="/source_dfc354ad58d2521e738e0afa" params={{p0: (<select aria-label={sfProjectCopy.text("/source_b1fcb77fdeb3507468405362")} disabled={disabled || !recipe.regions.length || busy} value={index} onChange={event => setIndex(Number(event.target.value))}>
          {recipe.regions.map((_, i) => <option key={i} value={i}><SfProjectMessage id="/source_fbf82074825e7efd4ff8847c" params={{p0: (i + 1)}} /></option>)}
        </select>)}} /></label>
        <button className="lf-action" disabled={disabled || busy || recipe.regions.length >= 4} onClick={() => { onChange({ ...recipe, regions: [...recipe.regions, { source: blank(), target: blank(), featherPx: 0 }] }); setIndex(recipe.regions.length) }}><SfProjectMessage id="/source_b3096d5fd0d73c8bf1daa39b" /></button>
        <button className="lf-action" disabled={disabled || busy || !selectedRegion} onClick={() => { onChange({ ...recipe, regions: recipe.regions.filter((_, i) => i !== index) }); setIndex(Math.max(0, index - 1)) }}><SfProjectMessage id="/source_225c78db9baf2da42823c7d5" /></button>
        {!!selectedRegion && <label><SfProjectMessage id="/source_11835d3583750954930e013f" params={{p0: (<input aria-label={sfProjectCopy.text("/source_7e481a01475616e8f80bf346")} type="number" min={0} max={16} value={selectedRegion.featherPx} disabled={disabled || busy}
          onChange={event => { const value = Number(event.target.value); if (Number.isFinite(value)) onChange({ ...recipe, regions: recipe.regions.map((region, i) => i === index ? { ...region, featherPx: value } : region) }) }} />)}} /></label>}
      </>}
      <button className="lf-action" disabled={!valid || busy || disabled} onClick={() => void preview()}><SfProjectMessage id="/source_01dd102c5562dab3427f4aa5" /></button>
      {busy && <><p role="status"><SfProjectMessage id="/source_6fba6b639a7385ffcb6e073d" /></p><button className="lf-action" onClick={() => { running.current?.abort(); running.current = null; setBusy(false); setTrial(null) }}><SfProjectMessage id="/source_d72c2f9ecf10a37d8b5b4754" /></button></>}
      {trialError && <p role="alert">{trialError}</p>}
      {!!images && !!urls && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,220px),1fr))', gap: 12 }}>
        <RegionCompositeImageEditor label={sfProjectCopy.text("/source_8ad3bdda93c412a708804509")} url={urls.raw} width={images.raw.width} height={images.raw.height} value={matches ? selectedRegion?.source : undefined}
          disabled={disabled || busy || !matches || !selectedRegion} onChange={rect => editRegion('source', rect)} />
        <RegionCompositeImageEditor label={sfProjectCopy.text("/source_bb854c67f2c476e833d305b4")} url={urls.base} width={images.base.width} height={images.base.height} value={matches ? selectedRegion?.target : undefined}
          disabled={disabled || busy || !matches || !selectedRegion} onChange={rect => editRegion('target', rect)} />
        <figure style={{ margin: 0, minWidth: 0 }}><p><SfProjectMessage id="/source_8cd9b81486c908840cafdb6a" params={{p0: (images.base.width), p1: (images.base.height)}} /></p>
          {trial && trialUrl ? <><img src={trialUrl} alt={sfProjectCopy.text("/source_087bf971e7fde98d1c2d0867")} style={{ width: '100%', maxHeight: 600, objectFit: 'contain', background: '#c6c6c6' }} />
            <figcaption><SfProjectMessage id="/source_9c9ac7d862b016850c1f3961" params={{p0: (trial.receipt.preservation.changedPixelCount)}} /></figcaption></>
            : <div style={{ aspectRatio: `${images.base.width}/${images.base.height}`, background: '#e5e5e5', padding: 12 }}><SfProjectMessage id="/source_691f34d9a69bc9183923dfca" /></div>}
        </figure>
      </div>}
      {!!recipe && matches && validation && <p role="status"><SfProjectMessage id="/source_2ae6dd660c6580c8e5cff1eb" params={{p0: (validation)}} /></p>}
    </>}
  </section>
}
