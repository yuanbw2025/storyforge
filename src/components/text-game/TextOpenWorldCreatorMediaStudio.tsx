import { productionCommandError } from '../../i18n/production-command'
import { useEditableDefault, useProjectCopy } from '../../i18n/project-copy-react'
import {ProjectCopyText as SfFeedbackText, captureProjectCopyParameter as captureSfFeedbackParameter} from "../../i18n/project-copy-value"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import {useTranslation as useSfHelperLocale} from "../../i18n"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyError, ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { useEffect, useMemo, useRef, useState } from 'react'
import { createLatestSnapshotReadQueue } from './latest-snapshot-read'
import { Image, Loader2, Upload, WandSparkles } from 'lucide-react'
import {
  authorizeTextOpenWorldCreatorMediaV1,
  importTextOpenWorldCreatorMediaBlobV1,
  inspectTextOpenWorldCreatorMediaWorkspaceV1,
  previewTextOpenWorldCreatorMediaV1,
} from '../../lib/product-production/service'
import type {
  TextOpenWorldCreatorMediaPreparationV1,
  TextOpenWorldCreatorMediaWorkspaceV1,
} from '../../lib/open-world/creator-media'
import type {
  TextOpenWorldCreatorMediaModeV1,
  TextOpenWorldCreatorMediaRightsBasisV1,
} from '../../lib/open-world/creator-media-contract'
import type { WorkspaceScope } from '../../lib/types'

interface ImportedSlotV1 {
  blobObjectId: number
  fileName: string
  contentHash: string
  mimeType: string
  byteSize: number
  width: number
  height: number
}

const ACKNOWLEDGEMENTS = [
  ['completeBundle', new SfProjectCopyText('/source_c50fd161d01bf85c939db85c', '本次会整体替换头像与场景背景，不保留半套混合结果。')],
  ['rightsAndProvenance', new SfProjectCopyText('/source_1c0cc5960c5a6ca149dc7f78', '我已核对来源、许可与权利说明，并授权用于本产品。')],
  ['costAndProvider', new SfProjectCopyText('/source_a2473a35adfdd9ae0b19235b', '我已核对 Provider 与费用上限；本地导入不会调用图片模型。')],
  ['oldBuildImmutable', new SfProjectCopyText('/source_14f2b972062c3640e3b8be6b', '我理解系统会创建新的子 Build，旧 Build、Release 与存档保持不变。')],
] as const

function shortHash(value: string): string {
  return `${value.slice(0, 10)}…${value.slice(-6)}`
}

export interface TextOpenWorldCreatorMediaStudioProps {
  scope: WorkspaceScope
  productionId: number
  buildId: number
  disabled?: boolean
  onChanged?: () => void | Promise<void>
}

export default function TextOpenWorldCreatorMediaStudio(
  props: TextOpenWorldCreatorMediaStudioProps,
) {
  const { lang } = useSfHelperLocale()

  const [workspace, setWorkspace] = useState<TextOpenWorldCreatorMediaWorkspaceV1 | null>(null)
  const [mode, setMode] = useState<TextOpenWorldCreatorMediaModeV1>('author-import')
  const [maximumCostUsd, setMaximumCostUsd] = useState('1.00')
  const [imports, setImports] = useState<Record<string, ImportedSlotV1>>({})
  const sfProjectCopy = useProjectCopy()
  const [source, setSource] = useEditableDefault(sfProjectCopy.text("/source_38b1f8c92dda84ce1193182c"))
  const [license, setLicense] = useEditableDefault(sfProjectCopy.text("/source_3c821711805171f4d84fc253"))
  const [rightsBasis, setRightsBasis] = useState<TextOpenWorldCreatorMediaRightsBasisV1>('author-owned')
  const [rightsNote, setRightsNote] = useEditableDefault(sfProjectCopy.text("/source_542b55c64c5e49ed38e286a0"))
  const [prepared, setPrepared] = useState<TextOpenWorldCreatorMediaPreparationV1 | null>(null)
  const [acknowledgement, setAcknowledgement] = useState<Record<(typeof ACKNOWLEDGEMENTS)[number][0], boolean>>({
    completeBundle: false,
    rightsAndProvenance: false,
    costAndProvider: false,
    oldBuildImmutable: false,
  })
  const [busyKey, setBusyKey] = useState('')
  const [message, setMessage] = useSfProjectMessageState('')
  const [error, setError] = useSfProjectMessageState('')

  const readQueue = useRef(createLatestSnapshotReadQueue())
  useEffect(() => {
    const queue = readQueue.current
    let active = true
    setWorkspace(null)
    setPrepared(null)
    setImports({})
    setError('')
    void queue.enqueue(async isCurrent => {
      try {
        const value = await inspectTextOpenWorldCreatorMediaWorkspaceV1({
          scope: props.scope,
          productionId: props.productionId,
          buildId: props.buildId,
        })
        if (active && isCurrent()) setWorkspace(value)
      } catch (cause) {
        if (active && isCurrent()) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
      }
    })
    return () => { active = false; queue.invalidate() }
  }, [props.buildId, props.productionId, props.scope, setError])

  const resetPreview = () => {
    setPrepared(null)
    setMessage('')
  }
  const allAcknowledged = ACKNOWLEDGEMENTS.every(([key]) => acknowledgement[key])
  const importsComplete = workspace != null && workspace.slots.every(slot => imports[slot.artifactKey])
  const canPreview = mode === 'provider-generate'
    ? Number.isFinite(Number(maximumCostUsd)) && Number(maximumCostUsd) > 0
    : importsComplete && Boolean(source.trim() && license.trim() && rightsNote.trim())

  const estimated = useMemo(() => prepared?.mediaPlan.estimatedRerunBudget ?? null, [prepared])

  const chooseFile = async (artifactKey: string, file: File | null) => {
    resetPreview()
    if (!file) {
      setImports(current => {
        const next = { ...current }
        delete next[artifactKey]
        return next
      })
      return
    }
    setBusyKey(`file:${artifactKey}`)
    setError('')
    try {
      const stored = await importTextOpenWorldCreatorMediaBlobV1({
        scope: props.scope,
        productionId: props.productionId,
        buildId: props.buildId,
        data: await file.arrayBuffer(),
      })
      setImports(current => ({
        ...current,
        [artifactKey]: { ...stored, fileName: file.name },
      }))
    } catch (cause) {
      setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    } finally {
      setBusyKey('')
    }
  }

  const preview = async () => {
    if (!workspace || !canPreview) return
    setBusyKey('preview')
    setError('')
    setMessage('')
    try {
      const value = await previewTextOpenWorldCreatorMediaV1({
        scope: props.scope,
        productionId: props.productionId,
        buildId: props.buildId,
        mode,
        maximumCostUsd: mode === 'provider-generate' ? Number(maximumCostUsd) : undefined,
        imports: mode === 'author-import' ? workspace.slots.map(slot => ({
          artifactKey: slot.artifactKey,
          slotKey: slot.slotKey,
          blobObjectId: imports[slot.artifactKey]!.blobObjectId,
          name: imports[slot.artifactKey]!.fileName,
          altText: slot.altText,
          source,
          license,
          rightsBasis,
          rightsNote,
        })) : undefined,
      })
      setPrepared(value)
      setAcknowledgement({
        completeBundle: false,
        rightsAndProvenance: false,
        costAndProvider: false,
        oldBuildImmutable: false,
      })
      setMessage(new SfProjectCopyText("/source_cefb949891d5b31cd34fe3e3", '媒资计划已冻结预览；完成四项确认后才能创建子 Build。'))
    } catch (cause) {
      setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    } finally {
      setBusyKey('')
    }
  }

  const authorize = async () => {
    if (!prepared || !allAcknowledged) return
    setBusyKey('authorize')
    setError('')
    try {
      const receipt = await authorizeTextOpenWorldCreatorMediaV1({ prepared, acknowledgement })
      if (!receipt.ok) {
        const message = receipt.result.message ?? receipt.errorCode
        if (message == null) throw new ProjectCopyError('/source_0d2537a5661f9e279f740b1a', '媒资授权失败')
        throw productionCommandError(receipt)
      }
      setMessage(((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_0b81e3479107fdf780e59b70", `已创建媒资子 Build #${sfFeedbackP0}，可以继续自动制作。`, {p0: sfFeedbackP0}))(captureSfFeedbackParameter(prepared.mediaPlan.targetBuildNumber)))
      setPrepared(null)
      await props.onChanged?.()
    } catch (cause) {
      setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    } finally {
      setBusyKey('')
    }
  }

  return <section className="mt-5 rounded border border-border bg-bg-elevated p-5" data-testid="text-open-world-creator-media-studio">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <span className="flex items-center gap-2"><Image className="h-4 w-4 text-accent" /><h2 className="text-sm font-semibold"><SfProjectMessage id="/source_b0a9cfe83de48bd1c0f6c3f9" /></h2></span>
        <p className="mt-2 max-w-3xl text-[10px] leading-5 text-text-muted"><SfProjectMessage id="/source_6e1f0ac7b975b4b0f9cd148f" /></p>
      </div>
      {workspace && <code className="text-[9px] text-text-muted"><SfProjectMessage id="/source_f0c4507b08b834d956a0fbc4" params={{p0: (workspace.buildNumber), p1: (shortHash(workspace.mediaRequirementsHash))}} /></code>}
    </div>
    {error && <p role="alert" className="mt-3 rounded border border-error/30 bg-error/5 p-3 text-[10px] text-error">{error}</p>}
    {!workspace && !error && <p className="mt-3 flex items-center gap-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_ee125a3350b4ff4a7ed5aeb0" params={{p0: (<Loader2 className="h-3.5 w-3.5 animate-spin" />)}} /></p>}
    {workspace && <>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <button type="button" aria-pressed={mode === 'author-import'} onClick={() => { setMode('author-import'); resetPreview() }} className={`rounded border p-3 text-left text-xs ${mode === 'author-import' ? 'border-accent bg-accent/10 text-accent' : 'border-border bg-bg-base'}`}><Upload className="mb-2 h-4 w-4" /><strong className="block"><SfProjectMessage id="/source_f797dcd7c352fac6a22637a3" /></strong><span className="mt-1 block text-[9px] text-text-muted"><SfProjectMessage id="/source_caf3f0ad3605884e164a0fec" /></span></button>
        <button type="button" aria-pressed={mode === 'provider-generate'} onClick={() => { setMode('provider-generate'); resetPreview() }} className={`rounded border p-3 text-left text-xs ${mode === 'provider-generate' ? 'border-accent bg-accent/10 text-accent' : 'border-border bg-bg-base'}`}><WandSparkles className="mb-2 h-4 w-4" /><strong className="block"><SfProjectMessage id="/source_edbf74aae72733672254f83a" /></strong><span className="mt-1 block text-[9px] text-text-muted"><SfProjectMessage id="/source_30ddbfb6936045100a57e3b4" /></span></button>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {workspace.slots.map((slot, index) => {
          const current = workspace.currentAssets[index]
          const imported = imports[slot.artifactKey]
          return <article key={slot.artifactKey} className="rounded border border-border bg-bg-base p-3 text-[10px]">
            <span className="flex items-center justify-between gap-2"><strong>{slot.slotKind === 'character-portrait' ? <SfProjectMessage2 id="/source_b7804c520bdb873feec0ccce" /> : <SfProjectMessage2 id="/source_aa5557ef66032a2451809519" />} · {slot.title}</strong><code>{slot.width}×{slot.height}</code></span>
            <p className="mt-2 text-text-muted"><SfProjectMessage id="/source_4226f6788a482a88f68a0a76" params={{p0: (slot.slotKey), p1: (current?.source ?? 'unknown'), p2: (current?.license ?? 'unknown')}} /></p>
            {mode === 'author-import' && <label className="mt-3 block rounded border border-dashed border-border p-3">
              <span className="block text-text-muted"><SfProjectMessage id="/source_b9e34e0324ac1da59bee60b6" /></span>
              <input className="mt-2 block w-full text-[10px]" type="file" accept="image/png,image/jpeg,image/webp" disabled={Boolean(props.disabled || busyKey)} onChange={event => void chooseFile(slot.artifactKey, event.currentTarget.files?.[0] ?? null)} />
              {busyKey === `file:${slot.artifactKey}` ? <span className="mt-2 flex items-center gap-1 text-accent"><SfProjectMessage id="/source_ff67c737542cc57f1cb165fc" params={{p0: (<Loader2 className="h-3 w-3 animate-spin" />)}} /></span> : imported ? <span className="mt-2 block text-success"><SfProjectMessage id="/source_d43ddda0a44f39f32ca3bf36" params={{p0: (imported.fileName), p1: (imported.width), p2: (imported.height), p3: ((imported.byteSize / 1024).toFixed(1))}} /></span> : null}
            </label>}
          </article>
        })}
      </div>
      {mode === 'author-import' ? <div className="mt-4 grid gap-3 rounded border border-border bg-bg-base p-4 md:grid-cols-2">
        <label className="text-[10px]"><SfProjectMessage id="/source_6e6175360eeae990fc386ccc" params={{p0: (<input value={source} maxLength={1000} onChange={event => { setSource(event.target.value); resetPreview() }} className="mt-1 w-full rounded border border-border bg-bg-elevated p-2" />)}} /></label>
        <label className="text-[10px]"><SfProjectMessage id="/source_badd9b2c22a1f60496e35ee9" params={{p0: (<input value={license} maxLength={500} onChange={event => { setLicense(event.target.value); resetPreview() }} className="mt-1 w-full rounded border border-border bg-bg-elevated p-2" />)}} /></label>
        <label className="text-[10px]"><SfProjectMessage id="/source_452d72f5cdab43cdfd32a06d" params={{p0: (<select value={rightsBasis} onChange={event => { setRightsBasis(event.target.value as TextOpenWorldCreatorMediaRightsBasisV1); resetPreview() }} className="mt-1 w-full rounded border border-border bg-bg-elevated p-2"><option value="author-owned"><SfProjectMessage id="/source_7f44f1285a323d981ea2bb49" /></option><option value="licensed"><SfProjectMessage id="/source_d01aaceab92aa1092c41280a" /></option><option value="public-domain"><SfProjectMessage id="/source_83a6b8bfe819059f708f0981" /></option></select>)}} /></label>
        <label className="text-[10px]"><SfProjectMessage id="/source_2f354a3aee10a0b01aa85693" params={{p0: (<textarea value={rightsNote} maxLength={2000} rows={3} onChange={event => { setRightsNote(event.target.value); resetPreview() }} className="mt-1 w-full rounded border border-border bg-bg-elevated p-2" />)}} /></label>
      </div> : <label className="mt-4 block max-w-sm text-[10px]"><SfProjectMessage id="/source_25a4d34c83f6816d8ae8e721" params={{p0: (<input type="number" min="0.01" max="1000000" step="0.01" value={maximumCostUsd} onChange={event => { setMaximumCostUsd(event.target.value); resetPreview() }} className="mt-1 w-full rounded border border-border bg-bg-base p-2" />), p1: (<span className="mt-1 block text-text-muted"><SfProjectMessage id="/source_2e53610a1e3bbcdc71e4fe9f" /></span>)}} /></label>}
      <div className="mt-4 flex flex-wrap items-center gap-3"><button type="button" disabled={Boolean(props.disabled || busyKey || !canPreview)} onClick={() => void preview()} className="rounded border border-accent/40 bg-accent/10 px-4 py-2 text-xs text-accent disabled:opacity-40">{busyKey === 'preview' ? <SfProjectMessage2 id="/source_7f2d0739a240dc5197db9746" /> : <SfProjectMessage2 id="/source_fefa277bd5fab3969a67f679" />}</button><span className="text-[9px] text-text-muted"><SfProjectMessage id="/source_06731695846c67d89cdcea1c" /></span></div>
      {prepared && estimated && <div className="mt-4 rounded border border-accent/30 bg-accent/5 p-4" data-testid="creator-media-plan-preview">
        <h3 className="text-xs font-semibold"><SfProjectMessage id="/source_edbe8557f891eb2367354516" params={{p0: (prepared.mediaPlan.targetBuildNumber)}} /></h3>
        <p className="mt-2 text-[10px] leading-5 text-text-muted"><SfProjectMessage id="/source_9822d00a27e1c653c1ac4fab" params={{p0: (prepared.mediaPlan.mode), p1: (prepared.mediaPlan.capability.adapterId), p2: (prepared.mediaPlan.staleTaskKeys.join('、')), p3: (prepared.mediaPlan.reuseTaskKeys.length), p4: (estimated.mediaCalls), p5: (estimated.maximumCostUsd?.toFixed(2) ?? getSfHelperCopy().text("/source_3832842e910c67dcd131eacf"))}} /></p>
        <fieldset className="mt-3 grid gap-2"><legend className="text-[10px] font-semibold"><SfProjectMessage3 id="/source_f715e957e5946222d3435829" /></legend>{ACKNOWLEDGEMENTS.map(([key, label]) => <label key={key} className="flex items-start gap-2 text-[10px] text-text-muted"><input type="checkbox" checked={acknowledgement[key]} onChange={event => setAcknowledgement(current => ({ ...current, [key]: event.target.checked }))} /><span>{label.formatNative(lang)}</span></label>)}</fieldset>
        <button type="button" disabled={Boolean(props.disabled || busyKey || !allAcknowledged)} onClick={() => void authorize()} className="mt-4 rounded bg-accent px-4 py-2 text-xs text-white disabled:opacity-40">{busyKey === 'authorize' ? <SfProjectMessage3 id="/source_5e5ebdbbff2a1c619cde3730" /> : <SfProjectMessage2 id="/source_05076d391a8958dbcdaab6d9" />}</button>
      </div>}
      {message && <p role="status" className="mt-3 rounded border border-success/30 bg-success/5 p-3 text-[10px] text-success">{message}</p>}
    </>}
  </section>
}
