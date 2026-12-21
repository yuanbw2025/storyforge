import { issueAt } from '../../i18n/validation-issues'
import { ProjectCopyDiagnosticError } from '../../i18n/project-copy-value'
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { productProductionMessage as notice, ProductProductionUiError, type ProductProductionKey, type ProductProductionUiText } from '../../i18n/product-production'
import { useProductProductionText, ProductProductionNotice } from './ProductProductionNotice'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AlertTriangle, CheckCircle2, Download, FileJson, Loader2, ShieldCheck, Share2, Upload } from 'lucide-react'
import type { CommunityWorldLicense, Project, WorldRelease } from '../../lib/types'
import {
  createWorldPackage, downloadWorldPackage, importWorldPackage, inspectWorldPackage,
  type WorldPackageManifest, type WorldPackageTrustReport, type WorldPackageUse,
} from '../../lib/world-engine/world-package'
import { exportOriginalWorldSourceWireV1, installWorldSourcePackageV1, listWorldSourceReceiptsV1, worldSourceDownloadFilenameV1 } from '../../lib/world-engine/source-receipt'
import { downloadTextFile } from '../../lib/export/text-export'
import { resolveWorkspaceScope } from '../../lib/workspace/ownership'
import { listWorldReleases } from '../../lib/world-engine/releases'

const LICENSE_OPTIONS: Array<{ value: CommunityWorldLicense; labelKey: ProductProductionKey }> = [
  { value: 'CC-BY-4.0', labelKey: 'panels84' },
  { value: 'CC-BY-SA-4.0', labelKey: 'panels85' },
  { value: 'CC-BY-NC-4.0', labelKey: 'panels86' },
  { value: 'ALL-RIGHTS-RESERVED', labelKey: 'panels87' },
]
const USE_OPTIONS: Array<{ id: WorldPackageUse; labelKey: ProductProductionKey }> = [
  { id: 'world-remix', labelKey: 'panels88' }, { id: 'ttrpg', labelKey: 'panels89' },
  { id: 'character-interaction', labelKey: 'panels90' }, { id: 'ai-town', labelKey: 'panels91' },
  { id: 'text-adventure', labelKey: 'panels92' }, { id: 'avg', labelKey: 'worldUseAvg' }, { id: 'text-open-world', labelKey: 'panels93' },
]
interface Props { project?: Project; worldReleaseRevision?: number; onImported?: (projectId: number) => void | Promise<void> }
type Preview = { wire: string; report: WorldPackageTrustReport }
type SourceChoice = Awaited<ReturnType<typeof listWorldSourceReceiptsV1>>[number]
const errorText = (error: unknown) => error instanceof Error ? error : new Error(String(error))

export default function WorldSharingPanel({ project, worldReleaseRevision = 0, onImported }: Props) {
  const { productText } = useProductProductionText()
  const fileRef = useRef<HTMLInputElement>(null)
  const epoch = useRef(0), fileRequest = useRef(0), actionRequest = useRef(0)
  const projectId = project?.id ?? null, worldId = project?.activeWorldId ?? null
  const [authorName, setAuthorName] = useState('')
  const [license, setLicense] = useState<CommunityWorldLicense>('CC-BY-4.0')
  const [allowedUses, setAllowedUses] = useState<Record<WorldPackageUse, boolean>>({
    'world-remix': true, ttrpg: true, 'character-interaction': true, 'ai-town': true,
    'text-adventure': true, avg: true, 'text-open-world': true,
  })
  const [warnings, setWarnings] = useState('')
  const [busy, setBusy] = useState(false), [reading, setReading] = useState(false)
  const [message, setMessage] = useState<ProductProductionUiText | null>(null), [fileError, setFileError] = useState<ProductProductionUiText | null>(null)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [releases, setReleases] = useState<WorldRelease[]>([]), [releaseId, setReleaseId] = useState<number | null>(null)
  const [releaseError, setReleaseError] = useState<ProductProductionUiText | null>(null)
  const [sources, setSources] = useState<SourceChoice[]>([]), [selectedKey, setSelectedKey] = useState('')
  const [libraryRevision, setLibraryRevision] = useState(0), [libraryLoading, setLibraryLoading] = useState(false)
  const [libraryError, setLibraryError] = useState<ProductProductionUiText | null>(null)
  const latestRelease = releases.find(row => row.id === releaseId) ?? null
  const selected = sources.find(row => row.key === selectedKey) ?? null

  // Invalidate old owner/unmounted UI work before any queued acknowledgement can
  // update the new view. Accepted DB operations retain their captured old owner.
  useLayoutEffect(() => {
    epoch.current += 1; fileRequest.current += 1; actionRequest.current += 1
    setBusy(false); setReading(false); setPreview(null); setMessage(null); setFileError(null)
    setSources([]); setSelectedKey(''); setLibraryError(null); setReleases([]); setReleaseId(null); setReleaseError(null)
    return () => { epoch.current += 1; fileRequest.current += 1; actionRequest.current += 1 }
  }, [projectId, worldId])

  useEffect(() => {
    let cancelled = false
    const context = epoch.current
    if (projectId == null || worldId == null) return
    setReleaseError(null)
    void resolveWorkspaceScope(projectId).then(scope => {
      if (scope.worldId !== worldId) throw new ProductProductionUiError(notice('panels94'))
      return listWorldReleases(scope)
    }).then(rows => {
      if (!cancelled && context === epoch.current) {
        setReleases(rows)
        setReleaseId(previous => rows.some(row => row.id === previous) ? previous : rows[0]?.id ?? null)
      }
    }).catch(cause => { if (!cancelled && context === epoch.current) setReleaseError(errorText(cause)) })
    return () => { cancelled = true }
  }, [projectId, worldId, worldReleaseRevision])

  useEffect(() => {
    let cancelled = false
    const context = epoch.current
    if (projectId == null || worldId == null) { setLibraryLoading(false); return }
    setLibraryLoading(true); setLibraryError(null)
    void listWorldSourceReceiptsV1({ projectId, worldId }).then(rows => {
      if (!cancelled && context === epoch.current) {
        setSources(rows)
        setSelectedKey(previous => rows.some(row => row.key === previous) ? previous : '')
      }
    }).catch(cause => {
      if (!cancelled && context === epoch.current) { setSources([]); setSelectedKey(''); setLibraryError(errorText(cause)) }
    }).finally(() => { if (!cancelled && context === epoch.current) setLibraryLoading(false) })
    return () => { cancelled = true }
  }, [projectId, worldId, worldReleaseRevision, libraryRevision])

  const beginAction = () => {
    const context = epoch.current, request = ++actionRequest.current
    setBusy(true); setMessage(null)
    return () => context === epoch.current && request === actionRequest.current
  }
  const publish = async () => {
    if (busy || projectId == null || !latestRelease?.id) return
    const selectedReleaseId = latestRelease.id
    const options = { authorName, license, allowedUses, contentWarnings: warnings ? warnings.split(/[，,\n]/) : [] }
    const current = beginAction()
    try {
      const pkg = await createWorldPackage(selectedReleaseId, options)
      if (!current()) return
      downloadWorldPackage(pkg)
      setMessage(notice('panels95'))
    } catch (error) { if (current()) setMessage(errorText(error)) }
    finally { if (current()) setBusy(false) }
  }
  const choosePackage = async (file: File) => {
    if (busy) return
    const context = epoch.current, request = ++fileRequest.current
    const current = () => context === epoch.current && request === fileRequest.current
    setReading(true); setPreview(null); setFileError(null); setMessage(null)
    try {
      if (file.size > 32 * 1024 * 1024) throw new ProductProductionUiError(notice('panels96'))
      const wire = await file.text()
      if (!current()) return
      const input: unknown = JSON.parse(wire), report = await inspectWorldPackage(input)
      if (current()) setPreview({ wire, report })
    } catch (error) { if (current()) setFileError(new ProductProductionUiError([notice('panels97'), errorText(error)], error)) }
    finally { if (current()) setReading(false) }
  }
  const installReadonly = async () => {
    if (busy || reading || !preview?.report.importable || projectId == null || worldId == null) return
    const captured = preview, owner = { projectId, worldId }, current = beginAction()
    try {
      await installWorldSourcePackageV1(owner, captured.wire)
      if (!current()) return
      setMessage(notice('panels98'))
      setPreview(previous => previous === captured ? null : previous)
      setLibraryRevision(value => value + 1)
    } catch (error) { if (current()) setMessage(errorText(error)) }
    finally { if (current()) setBusy(false) }
  }
  const importPackage = async () => {
    if (busy || reading || !preview?.report.importable || preview.report.manifest?.allowedUses['world-remix'] !== true) return
    const captured = preview, current = beginAction()
    try {
      const id = await importWorldPackage(captured.wire)
      if (!current()) return
      setMessage(notice('panels99'))
      setPreview(previous => previous === captured ? null : previous)
      await onImported?.(id)
    } catch (error) { if (current()) setMessage(errorText(error)) }
    finally { if (current()) setBusy(false) }
  }
  const exportSource = async () => {
    if (busy || libraryLoading || !selected || projectId == null || worldId == null) return
    const choice = selected, owner = { projectId, worldId }, current = beginAction()
    try {
      const wire = await exportOriginalWorldSourceWireV1(owner, choice.declarationHash)
      if (!current()) return
      await downloadTextFile(wire, worldSourceDownloadFilenameV1(choice.declaration), 'application/json')
      if (current()) setMessage(notice('panels100'))
    } catch (error) { if (current()) setMessage(errorText(error)) }
    finally { if (current()) setBusy(false) }
  }

  return <section className="sf-world-sharing" aria-label={productText('panels101')}>
    <div className="sf-section-header"><div><div className="sf-eyebrow">{productText('localPublishing')}</div><h2>{productText('panels102')}</h2></div>
      <span className="sf-product-status-chip"><ShieldCheck className="h-3.5 w-3.5" />{productText('panels103')}</span></div>
    <div className="sf-sharing-grid">
      <div className="sf-sharing-column">
        <div className="sf-sharing-title"><Share2 className="h-4 w-4" /><strong>{productText('panels104')}</strong></div>
        <p>{latestRelease ? productText('worldVersionExport', { p0: latestRelease.version }) : productText('panels107')}{productText('panels108')}</p>
        <label className="sf-sharing-label">{productText('panels109')}<select aria-label={productText('panels110')} value={releaseId ?? ''} disabled={busy} onChange={event => setReleaseId(Number(event.target.value) || null)}><option value="">{productText('panels111')}</option>{releases.map(row => <option key={row.id} value={row.id}><SfProjectMessage id="/source_cc6d4ea1e502c5fdddb707ad" params={{p0: (row.version), p1: (row.label)}} /></option>)}</select></label>
        <label className="sf-sharing-label">{productText('panels112')}<input value={authorName} disabled={busy} onChange={event => setAuthorName(event.target.value)} placeholder={productText('panels113')} /></label>
        <label className="sf-sharing-label">{productText('panels114')}<select value={license} disabled={busy} onChange={event => setLicense(event.target.value as CommunityWorldLicense)}>{LICENSE_OPTIONS.map(option => <option key={option.value} value={option.value}>{productText(option.labelKey)}</option>)}</select></label>
        <fieldset className="sf-sharing-fieldset" disabled={busy}><legend>{productText('panels115')}</legend><div className="sf-sharing-checks">{USE_OPTIONS.map(option => <label key={option.id}><input type="checkbox" checked={allowedUses[option.id]} onChange={event => setAllowedUses(previous => ({ ...previous, [option.id]: event.target.checked }))} />{productText(option.labelKey)}</label>)}</div></fieldset>
        <label className="sf-sharing-label">{productText('panels116')}<input value={warnings} disabled={busy} onChange={event => setWarnings(event.target.value)} placeholder={productText('panels117')} /></label>
        <p>{productText('panels118')}</p>
        {releaseError && <ProductProductionNotice className="sf-sharing-error" role="alert" value={releaseError} failure />}
        <button className="sf-button sf-button-primary" onClick={() => void publish()} disabled={busy || projectId == null || !latestRelease?.id || !authorName.trim()}><Download className="h-4 w-4" />{productText('panels119')}</button>
      </div>
      <div className="sf-sharing-column sf-sharing-import">
        <div className="sf-sharing-title"><FileJson className="h-4 w-4" /><strong>{productText('panels120')}</strong></div>
        <p>{productText('panels121')}</p>
        <button className="sf-button sf-button-secondary" onClick={() => fileRef.current?.click()} disabled={busy}><Upload className="h-4 w-4" />{productText('panels122')}</button>
        <input ref={fileRef} disabled={busy} className="sf-sharing-file" type="file" accept="application/json,.json" aria-label={productText('panels122')} onChange={event => { const file = event.target.files?.[0]; if (file) void choosePackage(file); event.target.value = '' }} />
        {reading && <p><Loader2 className="inline h-4 w-4 animate-spin" />{productText('panels123')}</p>}
        {fileError && <ProductProductionNotice className="sf-sharing-error" role="alert" value={fileError} failure />}
        {preview && <WorldPackagePreview preview={preview} busy={busy || reading} hasOwner={projectId != null && worldId != null} onReadonly={() => void installReadonly()} onImport={() => void importPackage()} />}
      </div>
    </div>
    <section className="sf-sharing-column" aria-label={productText('panels124')}>
      <h3>{productText('panels124')}</h3>
      <p>{productText('panels125')}</p>
      {projectId == null || worldId == null ? <p>{productText('panels126')}</p> : null}
      <label className="sf-sharing-label">{productText('panels127')}<select aria-label={productText('panels128')} value={selectedKey} disabled={busy || libraryLoading || projectId == null || worldId == null} onChange={event => setSelectedKey(event.target.value)}><option value="">{productText('panels129')}</option>{sources.map(choice => <option key={choice.key} value={choice.key}><SfProjectMessage id="/source_4b52757a242e057ede2abb64" params={{p0: (choice.declaration.authorName), p1: (choice.declaration.sourceWorldVersion), p2: (choice.declarationHash.slice(0, 12))}} /></option>)}</select></label>
      {libraryLoading && <p>{productText('panels130')}</p>}
      {libraryError && <div className="sf-sharing-error" role="alert">{productText('panels131')}<ProductProductionNotice value={libraryError} failure /></div>}
      {!libraryLoading && !libraryError && projectId != null && sources.length === 0 && <p>{productText('panels132')}</p>}
      {selected && <div data-testid="world-source-declaration"><SourceDeclarationDetails manifest={selected.declaration} /><small className="break-all">{productText('panels133')}{selected.declarationHash}</small></div>}
      <button className="sf-button sf-button-secondary" onClick={() => void exportSource()} disabled={busy || libraryLoading || !selected}><Download className="h-4 w-4" />{productText('panels134')}</button>
    </section>
    {message && <ProductProductionNotice className="sf-product-message" role="status" value={message} />}
  </section>
}

function SourceDeclarationDetails({ manifest }: { manifest: WorldPackageManifest }) {
  const { productText } = useProductProductionText()
  return <div className="sf-sharing-preview-meta">
    <strong>{manifest.name}</strong><span><SfProjectMessage id="/source_fe985ae40a56044f9712d862" params={{p0: (manifest.sourceWorldCode), p1: (manifest.sourceWorldVersion)}} /></span>
    <span>{productText('panels135')}{manifest.authorName} · {manifest.license}</span>
    <span>{productText('panels136')}</span><pre aria-label={productText('panels137')} style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{manifest.attribution || productText('panels138')}</pre>
    <div>{USE_OPTIONS.map(option => <div key={option.id}>{productText(option.labelKey)}{productText('labelSeparator')}{manifest.allowedUses[option.id] ? productText('panels139') : productText('panels140')}</div>)}</div>
    {manifest.contentWarnings.length > 0 && <div>{productText('panels141')}<ul>{manifest.contentWarnings.map((warning, index) => <li key={index} style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{warning}</li>)}</ul></div>}
  </div>
}
function WorldPackagePreview({ preview, busy, hasOwner, onReadonly, onImport }: { preview: Preview; busy: boolean; hasOwner: boolean; onReadonly: () => void; onImport: () => void }) {
  const { productText } = useProductProductionText()
  const { report } = preview, manifest = report.manifest
  return <div className={'sf-sharing-preview ' + (report.valid ? 'sf-sharing-preview-valid' : 'sf-sharing-preview-invalid')} data-testid="world-package-preview">
    <div className="sf-sharing-preview-heading">{report.valid ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}<strong>{report.valid ? productText('panels142') : productText('panels143')}</strong></div>
    {manifest && <SourceDeclarationDetails manifest={manifest} />}
    {report.errors.map((error, index) => {
      const issue = issueAt(report.errors, index)
      return <ProductProductionNotice key={index} className="sf-sharing-error"
        value={typeof issue === 'string' ? error : new ProjectCopyDiagnosticError(issue)} failure />
    })}
    {report.warnings.map(warning => <p key={warning} className="sf-sharing-warning">{warning}</p>)}
    {report.importable && <>
      <p>{productText('panels144')}{!hasOwner && productText('panels145')}</p>
      <button className="sf-button sf-button-secondary" onClick={onReadonly} disabled={busy || !hasOwner}><ShieldCheck className="h-4 w-4" />{productText('panels146')}</button>
      <p>{manifest?.allowedUses['world-remix'] ? productText('panels147') : productText('panels148')}</p>
      <button className="sf-button sf-button-primary" onClick={onImport} disabled={busy || manifest?.allowedUses['world-remix'] !== true}><ShieldCheck className="h-4 w-4" />{productText('panels149')}</button>
    </>}
  </div>
}
