import { renderProjectUiMessage as renderRemainingMessage } from "../../i18n/project-message-state"
import { getProjectCopy as getSfNativeCaptionCopy } from "../../i18n/project-copy-browser"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import {getLang as getSfDisplayLocale,useTranslation as useSfFormatLocale} from "../../i18n"
import { creatorArtifactLabel, creatorReferenceFieldLabel } from '../../i18n/creator-artifact-captions.generated'
import { creatorEntityTitle, creatorDiagnosticMessage } from '../../i18n/creator-artifact-messages'
import { ProjectCopyMessage as SfProjectMessage4, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileSearch,
  Loader2,
  RefreshCw,
} from 'lucide-react'
import {
  pageTextOpenWorldArtifactGovernanceV1,
  readTextOpenWorldArtifactGovernanceV1,
  type TextOpenWorldArtifactBrowserModeV1,
  type TextOpenWorldArtifactEvidenceRefV1,
  type TextOpenWorldArtifactGovernanceProjectionV1,
  type TextOpenWorldArtifactProductionValidationV1,
  type TextOpenWorldGovernedArtifactHealthV1,
  type TextOpenWorldGovernedArtifactV1,
  type TextOpenWorldGovernedEntityV1,
} from '../../lib/open-world/creator-artifact-governance'
import { prepareTextOpenWorldCreatorArtifactEditV1 } from '../../lib/product-production/service'
import { createLatestSnapshotReadQueue } from './latest-snapshot-read'
import type { WorkspaceScope } from '../../lib/types'
import TextOpenWorldCreatorArtifactEditor, {
  type TextOpenWorldCreatorArtifactEditSelectionV1,
} from './TextOpenWorldCreatorArtifactEditor'

export interface TextOpenWorldCreatorArtifactBrowserProps {
  scope: WorkspaceScope
  productionId: number
  refreshToken?: string | number
  focusArtifact?: { artifactKey: string; requestId: number } | null
  readOnly?: boolean
  onRepairBuildCreated?: (result: {
    productionId: number
    baseBuildNumber: number
    targetBuildNumber: number
  }) => void | Promise<void>
}

const TABS: ReadonlyArray<{ key: TextOpenWorldArtifactBrowserModeV1; label: string }> = [
  { key: 'content', get label() { return getSfNativeCaptionCopy().text("/source_cf6517e8dfd9805afe38ee99") } },
  { key: 'artifacts', get label() { return getSfNativeCaptionCopy().text("/source_e06171a1c467f2d4d883a386") } },
  { key: 'diagnostics', get label() { return getSfNativeCaptionCopy().text("/source_40ff6300f9817debba19c804") } },
]

const ENTITY_STATUS_LABELS: Record<TextOpenWorldGovernedEntityV1['status'], string> = {
  get verified() { return getSfNativeCaptionCopy().text("/source_af6725bb9d01292f51984bd3") },
  get 'pending-reference'() { return getSfNativeCaptionCopy().text("/source_1b2973c8515b5bd24367d8b7") },
  get dangling() { return getSfNativeCaptionCopy().text("/source_1848711c4fbf19b7297e69c6") },
}

const HEALTH_LABELS: Record<TextOpenWorldGovernedArtifactHealthV1, string> = {
  get verified() { return getSfNativeCaptionCopy().text("/source_e4c7828869dc092a7f6716ae") },
  get pending() { return getSfNativeCaptionCopy().text("/source_7f750504c5bac7d8914076b6") },
  get stale() { return getSfNativeCaptionCopy().text("/source_c3a44f922d805e435a538b11") },
  get invalid() { return getSfNativeCaptionCopy().text("/source_f99564c0e1f03a5a5af1fe7c") },
  get corrupt() { return getSfNativeCaptionCopy().text("/source_8595973696b441c7d5796f9d") },
  get dangling() { return getSfNativeCaptionCopy().text("/source_e25cb5aafd2bfdbe0a75d323") },
}

const PRODUCTION_VALIDATION_LABELS: Record<TextOpenWorldArtifactProductionValidationV1, string> = {
  get 'production-validated'() { return getSfNativeCaptionCopy().text("/source_a286a36100e6a6e21925e746") },
  get 'integrity-only'() { return getSfNativeCaptionCopy().text("/source_bae36d55c1e53f8e4b48f714") },
  get 'not-applicable'() { return getSfNativeCaptionCopy().text("/source_2746d995801b1cc88d3b666d") },
}

const PAGE_SIZES = [20, 30, 50] as const
function formatDate(value: number): string {
  return new Intl.DateTimeFormat(getSfDisplayLocale(), {
    dateStyle: 'medium', timeStyle: 'short',
  }).format(new Date(value))
}

function entityLocator(entity: TextOpenWorldGovernedEntityV1): string {
  return `entity:${entity.identity}`
}

function artifactLocator(artifact: TextOpenWorldGovernedArtifactV1): string {
  return `artifact:${artifact.artifactKey}:v${artifact.version}:row${artifact.rowId}`
}

function EvidenceList(props: {
  evidence: TextOpenWorldArtifactEvidenceRefV1[]
  total: number
  truncated: number
}) {
  if (!props.evidence.length) {
    return <p className="text-xs text-text-muted"><SfProjectMessage id="/source_22ff6a8c5c83dae2c35764e3" /></p>
  }
  return <>
    <ul className="space-y-2" data-testid="text-open-world-artifact-source-evidence">
      {props.evidence.map((item, index) => <li
        key={`${item.kind}:${item.field}:${item.key}:${index}`}
        className="rounded border border-border bg-bg-base px-3 py-2 text-xs"
      >
        <span className="text-[10px] text-text-muted">{item.kind} · {item.field}</span>
        <code className="mt-1 block break-all text-[11px]">{item.key}</code>
      </li>)}
    </ul>
    {props.truncated > 0 && <p className="mt-2 text-xs text-warning"><SfProjectMessage id="/source_34e31fa08aaeae9d8923330c" params={{p0: (props.total), p1: (props.truncated)}} /></p>}
  </>
}

function EntityDetail(props: { entity: TextOpenWorldGovernedEntityV1 }) {
  const { lang } = useSfFormatLocale()
  const { entity } = props
  return <article data-testid="text-open-world-creator-entity-detail">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-accent">{entity.kind}</p>
        <h3 className="mt-1 break-words text-lg font-semibold">{creatorEntityTitle(lang, entity)}</h3>
        <code className="mt-1 block break-all text-[10px] text-text-muted">{entity.identity}</code>
      </div>
      <span className="rounded-full border border-border bg-bg-base px-2.5 py-1 text-[10px]">
        {ENTITY_STATUS_LABELS[entity.status]}
      </span>
    </div>

    {entity.summary && <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-text-secondary">{entity.summary}</p>}

    <dl className="mt-4 grid gap-2 text-xs sm:grid-cols-2">
      <div className="rounded border border-border bg-bg-base p-3">
        <dt className="text-text-muted"><SfProjectMessage id="/source_7245fbfacfe97c3ee83a3805" /></dt>
        <dd className="mt-1 break-all font-mono">{entity.key}</dd>
      </div>
      <div className="rounded border border-border bg-bg-base p-3">
        <dt className="text-text-muted"><SfProjectMessage id="/source_85d117fa16fdaf774c62bcbb" /></dt>
        <dd className="mt-1 break-all font-mono"><SfProjectMessage id="/source_fe985ae40a56044f9712d862" params={{p0: (entity.artifactKey), p1: (entity.artifactVersion)}} /></dd>
      </div>
      <div className="rounded border border-border bg-bg-base p-3 sm:col-span-2">
        <dt className="text-text-muted"><SfProjectMessage id="/source_bd86e3f9b141bb41bf27a44f" /></dt>
        <dd className="mt-1 break-all font-mono">{entity.artifactContentHash}</dd>
      </div>
    </dl>

    {!!entity.fields.length && <section className="mt-5" aria-labelledby="text-open-world-entity-fields-title">
      <h4 id="text-open-world-entity-fields-title" className="mb-2 text-xs font-semibold"><SfProjectMessage id="/source_a07059cdcae8df5542b084fb" /></h4>
      <dl className="space-y-2">
        {entity.fields.map(field => <div key={field.key} className="rounded border border-border p-3 text-xs">
          <dt className="font-medium text-text-muted">{field.label}</dt>
          <dd className="mt-1 whitespace-pre-wrap break-words leading-5">{field.value}</dd>
        </div>)}
      </dl>
    </section>}

    <section className="mt-5" aria-labelledby="text-open-world-entity-references-title">
      <h4 id="text-open-world-entity-references-title" className="mb-2 text-xs font-semibold"><SfProjectMessage id="/source_05cfe60742299c79bec2e758" params={{p0: (entity.referenceCount)}} /></h4>
      {entity.references.length ? <ul className="space-y-2">
        {entity.references.map(reference => <li
          key={`${reference.field}:${reference.targetIdentity}`}
          className="rounded border border-border bg-bg-base p-3 text-xs"
          data-open-world-artifact-locator={`entity:${reference.targetIdentity}`}
        >
          <span className="text-text-muted">{creatorReferenceFieldLabel(lang, reference.targetKind, reference.field)} · {reference.targetKind} · {reference.status}</span>
          <code className="mt-1 block break-all">{reference.targetIdentity}</code>
        </li>)}
      </ul> : <p className="text-xs text-text-muted"><SfProjectMessage id="/source_a0a7ba4df17d2350dcaae461" /></p>}
      {entity.truncatedReferenceCount > 0 && <p className="mt-2 text-xs text-warning"><SfProjectMessage id="/source_e391f904a1cdd33f99f8470f" params={{p0: (entity.truncatedReferenceCount)}} /></p>}
    </section>

    <section className="mt-5" aria-labelledby="text-open-world-entity-evidence-title">
      <h4 id="text-open-world-entity-evidence-title" className="mb-2 text-xs font-semibold"><SfProjectMessage3 id="/source_3536b8d17f4836cab1088e79" /></h4>
      <EvidenceList
        evidence={entity.sourceEvidence}
        total={entity.sourceEvidenceCount}
        truncated={entity.truncatedSourceEvidenceCount}
      />
    </section>
  </article>
}

function ArtifactDetail(props: { artifact: TextOpenWorldGovernedArtifactV1 }) {
  const { lang } = useSfFormatLocale()

  const { artifact } = props
  return <article data-testid="text-open-world-creator-artifact-detail">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-accent">{artifact.group}</p>
        <h3 className="mt-1 break-words text-lg font-semibold">{creatorArtifactLabel(lang, artifact.kind, artifact.label)}</h3>
        <code className="mt-1 block break-all text-[10px] text-text-muted">{artifact.artifactKey}</code>
      </div>
      <div className="flex flex-wrap justify-end gap-1.5">
        <span className="rounded-full border border-border bg-bg-base px-2.5 py-1 text-[10px]">
          {HEALTH_LABELS[artifact.health]}
        </span>
        <span className="rounded-full border border-border bg-bg-base px-2.5 py-1 text-[10px]">
          {PRODUCTION_VALIDATION_LABELS[artifact.productionValidation]}
        </span>
      </div>
    </div>

    <dl className="mt-4 grid gap-2 text-xs sm:grid-cols-2">
      <div className="rounded border border-border bg-bg-base p-3"><dt className="text-text-muted"><SfProjectMessage id="/source_a80a96aa94b3bf756d0818a6" /></dt><dd className="mt-1 break-all font-mono">{artifact.kind}</dd></div>
      <div className="rounded border border-border bg-bg-base p-3"><dt className="text-text-muted"><SfProjectMessage id="/source_6d43acd98d7caad7ce142961" /></dt><dd className="mt-1"><SfProjectMessage id="/source_cc6d4ea1e502c5fdddb707ad" params={{p0: (artifact.version), p1: (artifact.artifactStatus)}} /></dd></div>
      <div className="rounded border border-border bg-bg-base p-3"><dt className="text-text-muted"><SfProjectMessage id="/source_75a01e524d5a04900ac2363c" /></dt><dd className="mt-1 break-all">{artifact.producerRunId == null ? <SfProjectMessage4 id="/source_030b6e817d46a1f57ec1c1aa" /> : `#${artifact.producerRunId} · ${artifact.producerRunState ?? getSfHelperCopy().text("/source_93e474c68ed556478a63700b")}`}</dd></div>
      <div className="rounded border border-border bg-bg-base p-3"><dt className="text-text-muted"><SfProjectMessage id="/source_d51f335c13bdcb610615c74f" /></dt><dd className="mt-1">{artifact.controlEpoch}{artifact.currentEpoch ? <SfProjectMessage2 id="/source_4b2232f71f258db393281cf1" /> : <SfProjectMessage2 id="/source_c1eb2557f108481bf150c4c1" />}</dd></div>
      <div className="rounded border border-border bg-bg-base p-3 sm:col-span-2"><dt className="text-text-muted"><SfProjectMessage id="/source_df8ca29e9fa4f5c2d8716fca" /></dt><dd className="mt-1 break-all font-mono">{artifact.contentHash}</dd></div>
      <div className="rounded border border-border bg-bg-base p-3 sm:col-span-2"><dt className="text-text-muted"><SfProjectMessage id="/source_85b0457603f39560bb2b3782" /></dt><dd className="mt-1 break-all font-mono">{artifact.inputHash}</dd></div>
      {artifact.producerReceiptHash && <div className="rounded border border-border bg-bg-base p-3 sm:col-span-2"><dt className="text-text-muted"><SfProjectMessage id="/source_2d8278386e46a267b18cbd5c" /></dt><dd className="mt-1 break-all font-mono">{artifact.producerReceiptHash}</dd></div>}
      <div className="rounded border border-border bg-bg-base p-3"><dt className="text-text-muted"><SfProjectMessage id="/source_07b091a3fdc4e4c03cd047b5" /></dt><dd className="mt-1 break-all font-mono">{artifact.schema ?? <SfProjectMessage2 id="/source_524a0bd8be900fcf7e5f8276" />}</dd></div>
      <div className="rounded border border-border bg-bg-base p-3"><dt className="text-text-muted"><SfProjectMessage id="/source_59e400da3b0ea4d5079cc50b" /></dt><dd className="mt-1"><SfProjectMessage id="/source_1e23bfb6ee58274cfee2eab9" params={{p0: (artifact.byteSize.toLocaleString(getSfDisplayLocale())), p1: (formatDate(artifact.updatedAt))}} /></dd></div>
      <div className="rounded border border-border bg-bg-base p-3 sm:col-span-2"><dt className="text-text-muted"><SfProjectMessage id="/source_6dab65ab7d7d8768991bdd14" /></dt><dd className="mt-1 break-all font-mono">{artifact.validatorId ?? <SfProjectMessage2 id="/source_7e9bd4afcb45d871f7f7afe4" />}</dd></div>
      {artifact.validationReceiptHash && <div className="rounded border border-border bg-bg-base p-3 sm:col-span-2"><dt className="text-text-muted"><SfProjectMessage id="/source_106bf962cdf614fcacc1ce2f" /></dt><dd className="mt-1 break-all font-mono">{artifact.validationReceiptHash}</dd></div>}
    </dl>

    <section className="mt-5" aria-labelledby="text-open-world-artifact-entities-title">
      <h4 id="text-open-world-artifact-entities-title" className="mb-2 text-xs font-semibold"><SfProjectMessage id="/source_47cb098e65f0290f69e96c5a" /></h4>
      {artifact.entityIdentities.length ? <ul className="flex flex-wrap gap-2">
        {artifact.entityIdentities.map(identity => <li key={identity}>
          <code
            className="block max-w-full break-all rounded border border-border bg-bg-base px-2 py-1 text-[10px]"
            data-open-world-artifact-locator={`entity:${identity}`}
          >{identity}</code>
        </li>)}
      </ul> : <p className="text-xs text-text-muted"><SfProjectMessage id="/source_351575321185a399e8b8249b" /></p>}
    </section>

    <section className="mt-5" aria-labelledby="text-open-world-artifact-evidence-title">
      <h4 id="text-open-world-artifact-evidence-title" className="mb-2 text-xs font-semibold"><SfProjectMessage3 id="/source_3536b8d17f4836cab1088e79" /></h4>
      <EvidenceList
        evidence={artifact.sourceEvidence}
        total={artifact.sourceEvidenceCount}
        truncated={artifact.truncatedSourceEvidenceCount}
      />
    </section>

    {!!artifact.diagnostics.length && <section className="mt-5" aria-labelledby="text-open-world-artifact-diagnostics-title">
      <h4 id="text-open-world-artifact-diagnostics-title" className="mb-2 text-xs font-semibold"><SfProjectMessage id="/source_40ff6300f9817debba19c804" /></h4>
      <ul className="space-y-2">
        {artifact.diagnostics.map((diagnostic, index) => <li
          key={`${diagnostic.code}:${index}`}
          className="rounded border border-warning/40 bg-warning/5 p-3 text-xs"
        >
          <code className="text-[10px] text-warning">{diagnostic.code}</code>
          <p className="mt-1 leading-5">{creatorDiagnosticMessage(lang, diagnostic)}</p>
        </li>)}
      </ul>
    </section>}
  </article>
}

export function TextOpenWorldCreatorArtifactBrowser(
  props: TextOpenWorldCreatorArtifactBrowserProps,
) {
  const { lang } = useSfFormatLocale()
  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const [projection, setProjection] = useState<TextOpenWorldArtifactGovernanceProjectionV1 | null>(null)
  const [mode, setMode] = useState<TextOpenWorldArtifactBrowserModeV1>('content')
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState('all')
  const [status, setStatus] = useState('verified')
  const [pageNumber, setPageNumber] = useState(1)
  const [pageSize, setPageSize] = useState<(typeof PAGE_SIZES)[number]>(30)
  const [selectedLocator, setSelectedLocator] = useState<string | null>(null)
  const [mobileDetail, setMobileDetail] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useSfProjectMessageState('')
  const readQueue = useRef(createLatestSnapshotReadQueue())
  const editPreflightGeneration = useRef(0)
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])
  const rowRefs = useRef(new Map<string, HTMLButtonElement>())

  const scope = useMemo<WorkspaceScope>(() => ({
    projectId: props.scope.projectId,
    worldId: props.scope.worldId,
    workId: props.scope.workId,
  }), [props.scope.projectId, props.scope.workId, props.scope.worldId])
  const identityKey = `${scope.projectId}:${scope.worldId}:${scope.workId}:${props.productionId}`
  const load = useCallback(() => {
    setLoading(true)
    setError('')
    return readQueue.current.enqueue(async isCurrent => {
      try {
        const next = await readTextOpenWorldArtifactGovernanceV1({
          scope,
          productionId: props.productionId,
        })
        if (isCurrent()) setProjection(next)
      } catch (cause) {
        if (isCurrent()) {
          setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
        }
      } finally {
        if (isCurrent()) setLoading(false)
      }
    })
  }, [props.productionId, scope, setError])

  useEffect(() => {
    setProjection(null)
    setMode('content')
    setQuery('')
    setKind('all')
    setStatus('verified')
    setPageNumber(1)
    setSelectedLocator(null)
    setMobileDetail(false)
  }, [identityKey])

  useEffect(() => {
    if (!props.focusArtifact) return
    setMode('artifacts')
    setQuery(props.focusArtifact.artifactKey)
    setKind('all')
    setStatus('all')
    setPageNumber(1)
    setSelectedLocator(null)
    setMobileDetail(false)
  }, [props.focusArtifact])

  useEffect(() => {
    const queue = readQueue.current
    void load()
    return () => { queue.invalidate() }
  }, [load, props.refreshToken])

  const kinds = useMemo(() => {
    if (!projection) return []
    const values = mode === 'content'
      ? projection.entities.map(entity => entity.kind)
      : projection.artifacts.map(artifact => artifact.kind)
    return [...new Set(values)].sort((left, right) => left.localeCompare(right))
  }, [mode, projection])

  const page = useMemo(() => projection ? pageTextOpenWorldArtifactGovernanceV1({
    projection,
    locale: lang,
    expectedSnapshotHash: projection?.snapshotHash,
    mode,
    query,
    kind,
    entityStatus: mode === 'content'
      ? status as TextOpenWorldGovernedEntityV1['status'] | 'all'
      : undefined,
    health: mode === 'content' ? 'all' : status as TextOpenWorldGovernedArtifactHealthV1 | 'all',
    page: pageNumber,
    pageSize,
  }) : null, [kind, lang, mode, pageNumber, pageSize, projection, query, status])

  const rows = useMemo(() => page
    ? mode === 'content'
      ? page.entities.map(item => ({ type: 'entity' as const, locator: entityLocator(item), item }))
      : page.artifacts.map(item => ({ type: 'artifact' as const, locator: artifactLocator(item), item }))
    : [], [mode, page])

  const effectiveLocator = rows.some(row => row.locator === selectedLocator)
    ? selectedLocator : rows[0]?.locator ?? null
  const selectedEntity = mode === 'content'
    ? page?.entities.find(item => entityLocator(item) === effectiveLocator) ?? null : null
  const selectedArtifact = mode !== 'content'
    ? page?.artifacts.find(item => artifactLocator(item) === effectiveLocator) ?? null : null
  const selectedEntityArtifactMatches = selectedEntity
    ? projection?.artifacts.filter(artifact => (
      artifact.artifactKey === selectedEntity.artifactKey
      && artifact.version === selectedEntity.artifactVersion
      && artifact.contentHash === selectedEntity.artifactContentHash
    )) ?? []
    : []
  const selectedBackingArtifact = selectedEntity
    ? selectedEntityArtifactMatches.length === 1 ? selectedEntityArtifactMatches[0]! : null
    : selectedArtifact
  const editSelection = useMemo<TextOpenWorldCreatorArtifactEditSelectionV1 | null>(() => {
    const artifactKey = selectedEntity?.artifactKey ?? selectedArtifact?.artifactKey
    if (!projection || !artifactKey || !selectedBackingArtifact) return null
    return {
      scope,
      productionId: props.productionId,
      buildId: projection.build.id,
      expectedSnapshotHash: projection.snapshotHash,
      artifactKey,
      entityIdentity: selectedEntity?.identity ?? null,
    }
  }, [projection, props.productionId, scope, selectedArtifact?.artifactKey,
    selectedBackingArtifact, selectedEntity?.artifactKey, selectedEntity?.identity])
  const editGovernanceEligible = !props.readOnly && editSelection != null
    && selectedBackingArtifact?.currentEpoch === true
    && selectedBackingArtifact.health === 'verified'
    && selectedBackingArtifact.productionValidation === 'production-validated'
    && ['accepted', 'carried-forward'].includes(selectedBackingArtifact.artifactStatus)
    && (selectedEntity == null || selectedEntity.status === 'verified')
  const editSelectionKey = editSelection ? [
    editSelection.scope.projectId,
    editSelection.scope.worldId,
    editSelection.scope.workId,
    editSelection.productionId,
    editSelection.buildId,
    editSelection.expectedSnapshotHash,
    editSelection.artifactKey,
    editSelection.entityIdentity ?? 'artifact',
  ].join(':') : null
  const [editPreflight, setEditPreflight] = useState<{
    selectionKey: string | null
    state: 'idle' | 'checking' | 'eligible' | 'ineligible'
    reason: string | null
  }>({ selectionKey: null, state: 'idle', reason: null })

  useEffect(() => {
    const current = ++editPreflightGeneration.current
    if (!editSelection || !editGovernanceEligible || !editSelectionKey) {
      setEditPreflight({ selectionKey: editSelectionKey, state: 'idle', reason: null })
      return () => { editPreflightGeneration.current += 1 }
    }
    setEditPreflight({ selectionKey: editSelectionKey, state: 'checking', reason: null })
    void prepareTextOpenWorldCreatorArtifactEditV1(editSelection).then(context => {
      if (editPreflightGeneration.current !== current) return
      if (!context.editableFields.length) {
        setEditPreflight({
          selectionKey: editSelectionKey,
          state: 'ineligible',
          get reason() { return getSfNativeCaptionCopy().text("/source_67fd0b4293749ac098a44c89") },
        })
        return
      }
      setEditPreflight({ selectionKey: editSelectionKey, state: 'eligible', reason: null })
    }).catch(cause => {
      if (editPreflightGeneration.current !== current) return
      const renderReason = renderRemainingMessage(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
      setEditPreflight({
        selectionKey: editSelectionKey,
        state: 'ineligible',
        get reason() { return renderReason() },
      })
    })
    return () => { editPreflightGeneration.current += 1 }
  }, [editGovernanceEligible, editSelection, editSelectionKey])

  const editEligible = editGovernanceEligible
    && editPreflight.selectionKey === editSelectionKey
    && editPreflight.state === 'eligible'
  const editIneligibleReason = !editSelection || !selectedBackingArtifact
    ? getSfNativeCaptionCopy().text("/source_ae0d56611636a48335d3d9f1")
    : selectedBackingArtifact.health !== 'verified'
        ? getSfNativeCaptionCopy().text("/source_f1e4593f53dd50d02950855f")
        : selectedBackingArtifact.productionValidation !== 'production-validated'
          ? getSfNativeCaptionCopy().text("/source_f2f6df6e70db09648e8499ad")
          : !selectedBackingArtifact.currentEpoch
            ? getSfNativeCaptionCopy().text("/source_1fc2f1575a1e769c2d7babda")
            : selectedEntity && selectedEntity.status !== 'verified'
              ? getSfNativeCaptionCopy().text("/source_972f9ee0507b30cd5e0e2c03")
              : editPreflight.state === 'checking'
                ? getSfNativeCaptionCopy().text("/source_c27966f0bbe403af7dfbaeb5")
                : editPreflight.reason
                  ?? getSfNativeCaptionCopy().text("/source_0597d2ad1d48c074d64c4515")

  useEffect(() => {
    if (page && page.page !== pageNumber) setPageNumber(page.page)
    if (effectiveLocator !== selectedLocator) {
      setSelectedLocator(effectiveLocator)
      setMobileDetail(false)
    }
  }, [effectiveLocator, page, pageNumber, selectedLocator])

  const chooseMode = (next: TextOpenWorldArtifactBrowserModeV1) => {
    setMode(next)
    setKind('all')
    setStatus(next === 'content' ? 'verified' : 'all')
    setPageNumber(1)
    setSelectedLocator(null)
    setMobileDetail(false)
  }

  const moveTabFocus = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length
    else if (event.key === 'Home') nextIndex = 0
    else if (event.key === 'End') nextIndex = TABS.length - 1
    if (nextIndex == null) return
    event.preventDefault()
    chooseMode(TABS[nextIndex].key)
    tabRefs.current[nextIndex]?.focus()
  }

  const chooseRow = (locator: string) => {
    setSelectedLocator(locator)
    setMobileDetail(true)
  }

  const returnToList = () => {
    setMobileDetail(false)
    const restoreFocus = () => {
      if (effectiveLocator) rowRefs.current.get(effectiveLocator)?.focus()
    }
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(restoreFocus)
    else queueMicrotask(restoreFocus)
  }

  const resetFilters = () => {
    setQuery('')
    setKind('all')
    setStatus(mode === 'content' ? 'verified' : 'all')
    setPageNumber(1)
  }

  return <section
    className="mt-5 w-full space-y-4 text-text-primary"
    data-testid="text-open-world-creator-artifact-browser"
    aria-busy={loading}
  >
    <header className="rounded-xl border border-border bg-bg-elevated p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="text-[10px] font-semibold tracking-[0.2em] text-accent"><SfProjectMessage id="/source_67bb9b1e20db8ea4baada3d4" /></span>
          <h2 className="mt-2 text-xl font-semibold">{projection?.production.title ?? <SfProjectMessage2 id="/source_480def54fdb70d5f6617e269" />}</h2>
          <p className="mt-2 max-w-3xl text-xs leading-5 text-text-muted">
            <SfProjectMessage id="/source_4c7dcbc1fec19368d541f120" /></p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs disabled:opacity-40"
          aria-label={sfProjectCopy.text("/source_e6380b4bd84fe37b1b7f7045")}
        ><SfProjectMessage id="/source_6e57afd2070814d2db6d10ce" params={{p0: (loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <RefreshCw className="h-4 w-4" aria-hidden="true" />)}} /></button>
      </div>
      {projection && <dl className="mt-4 grid gap-2 text-[10px] text-text-muted sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded border border-border bg-bg-base p-3"><dt><SfProjectMessage3 id="/source_efdb5a3cd4d5216023e8bd86" /></dt><dd className="mt-1 text-text-primary">#{projection.build.buildNumber} · {projection.build.status}</dd></div>
        <div className="rounded border border-border bg-bg-base p-3"><dt><SfProjectMessage id="/source_75c99bcdbdb107794bd977d6" /></dt><dd className="mt-1 text-text-primary">{projection.summary.currentProductionValidatedArtifactCount}</dd></div>
        <div className="rounded border border-border bg-bg-base p-3"><dt><SfProjectMessage id="/source_546a0c2ab5ed09371e3a9120" /></dt><dd className="mt-1 text-text-primary">{projection.summary.currentIntegrityOnlyArtifactCount}</dd></div>
        <div className="rounded border border-border bg-bg-base p-3"><dt><SfProjectMessage id="/source_090c8567016fa57bb35fae4f" /></dt><dd className="mt-1 text-text-primary">{projection.summary.entityCount} / {projection.summary.currentProblemArtifactCount}</dd></div>
        <div className="rounded border border-border bg-bg-base p-3"><dt><SfProjectMessage id="/source_7890730027e93ebfe1257bba" /></dt><dd className="mt-1 break-all font-mono text-text-primary">{projection.snapshotHash}</dd></div>
      </dl>}
    </header>

    {error && <div role="alert" className="rounded-lg border border-danger/40 bg-danger/5 p-4 text-sm text-danger">
      <AlertTriangle className="mr-2 inline h-4 w-4" aria-hidden="true" />{error}
      {projection && <p className="mt-1 text-xs text-text-muted"><SfProjectMessage id="/source_6199513b45eecceeda93f578" /></p>}
    </div>}

    {!projection && loading && <section className="rounded-xl border border-border bg-bg-elevated p-8 text-center text-sm text-text-muted"><SfProjectMessage id="/source_d5fb2aacbefdd1cc5e4b49b0" params={{p0: (<Loader2 className="mx-auto mb-3 h-5 w-5 animate-spin" aria-hidden="true" />)}} /></section>}

    {projection && <section className="rounded-xl border border-border bg-bg-elevated p-4 md:p-5">
      <div role="tablist" aria-label={sfProjectCopy.text("/source_94e6e6ad63dbd8c26cf58328")} className="grid grid-cols-3 gap-1 rounded-lg bg-bg-base p-1">
        {TABS.map((tab, index) => <button
          key={tab.key}
          ref={node => { tabRefs.current[index] = node }}
          id={`text-open-world-artifact-browser-tab-${tab.key}`}
          type="button"
          role="tab"
          aria-selected={mode === tab.key}
          aria-controls={`text-open-world-artifact-browser-panel-${tab.key}`}
          tabIndex={mode === tab.key ? 0 : -1}
          onClick={() => chooseMode(tab.key)}
          onKeyDown={event => moveTabFocus(event, index)}
          className={`rounded px-3 py-2 text-xs transition-colors ${mode === tab.key ? 'bg-accent text-white' : 'text-text-muted hover:bg-bg-surface hover:text-text-primary'}`}
        >{tab.label}</button>)}
      </div>

      <section
        id={`text-open-world-artifact-browser-panel-${mode}`}
        role="tabpanel"
        aria-labelledby={`text-open-world-artifact-browser-tab-${mode}`}
        className="mt-4"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(240px,1fr)_220px_220px_120px]">
          <label className="grid gap-1 text-xs text-text-muted"><SfProjectMessage id="/source_1f81648028c979b58da8e491" params={{p0: (<input
              type="search"
              value={query}
              onChange={event => { setQuery(event.target.value); setPageNumber(1) }}
              placeholder={mode === 'content' ? sfProjectCopy2.text("/source_ce1c1cad49b2bf384903038a") : sfProjectCopy2.text("/source_f65c4960917803f2b44bf1bf")}
              className="rounded-lg border border-border bg-bg-base px-3 py-2 text-sm text-text-primary"
            />)}} /></label>
          <label className="grid gap-1 text-xs text-text-muted"><SfProjectMessage id="/source_c9271bfa6239ff82c8189776" params={{p0: (<select value={kind} onChange={event => { setKind(event.target.value); setPageNumber(1) }} className="rounded-lg border border-border bg-bg-base px-3 py-2 text-sm text-text-primary">
              <option value="all"><SfProjectMessage id="/source_267c4a7a86dd1849959b0724" /></option>
              {kinds.map(value => <option key={value} value={value}>{value}</option>)}
            </select>)}} /></label>
          <label className="grid gap-1 text-xs text-text-muted"><SfProjectMessage id="/source_27c33881747f216373f31f18" params={{p0: (<select value={status} onChange={event => { setStatus(event.target.value); setPageNumber(1) }} className="rounded-lg border border-border bg-bg-base px-3 py-2 text-sm text-text-primary">
              <option value="all"><SfProjectMessage id="/source_0a379c1e7398fba103b2fa17" /></option>
              {mode === 'content'
                ? Object.entries(ENTITY_STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)
                : Object.entries(HEALTH_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>)}} /></label>
          <label className="grid gap-1 text-xs text-text-muted"><SfProjectMessage id="/source_205511707aa9704c89a67134" params={{p0: (<select value={pageSize} onChange={event => { setPageSize(Number(event.target.value) as (typeof PAGE_SIZES)[number]); setPageNumber(1) }} className="rounded-lg border border-border bg-bg-base px-3 py-2 text-sm text-text-primary">
              {PAGE_SIZES.map(value => <option key={value} value={value}>{value}</option>)}
            </select>)}} /></label>
        </div>

        <div className="mt-4 grid min-w-0 gap-4 md:grid-cols-[minmax(260px,0.8fr)_minmax(0,1.5fr)]">
          <div className={mobileDetail ? 'hidden md:block' : 'block'}>
            <div className="mb-2 flex items-center justify-between gap-2 text-xs text-text-muted">
              <span><SfProjectMessage id="/source_8bffb87bc38bc9a4a13abd64" params={{p0: (page?.total ?? 0), p1: (page?.page ?? 1), p2: (page?.pageCount ?? 1)}} /></span>
              {(query || kind !== 'all' || status !== 'all') && <button type="button" className="underline" onClick={resetFilters}><SfProjectMessage id="/source_657d9cbf45ec9e6a87298c93" /></button>}
            </div>
            {rows.length ? <ul className="space-y-2" aria-label={mode === 'content' ? sfProjectCopy2.text("/source_bc776b722ab12c4a2b4b2144") : sfProjectCopy2.text("/source_5f870c84ef2b242b281b23a5")}>
              {rows.map(row => {
                const title = row.type === 'entity' ? creatorEntityTitle(lang, row.item) : creatorArtifactLabel(lang, row.item.kind, row.item.label)
                const subtitle = row.type === 'entity'
                  ? `${row.item.kind} · ${ENTITY_STATUS_LABELS[row.item.status]}`
                  : `${row.item.kind} · v${row.item.version} · ${HEALTH_LABELS[row.item.health]} · ${PRODUCTION_VALIDATION_LABELS[row.item.productionValidation]}`
                return <li key={row.locator}>
                  <button
                    ref={node => {
                      if (node) rowRefs.current.set(row.locator, node)
                      else rowRefs.current.delete(row.locator)
                    }}
                    type="button"
                    onClick={() => chooseRow(row.locator)}
                    aria-current={effectiveLocator === row.locator ? 'true' : undefined}
                    data-open-world-artifact-locator={row.locator}
                    className={`w-full rounded-lg border p-3 text-left ${effectiveLocator === row.locator ? 'border-accent bg-accent/10' : 'border-border bg-bg-base hover:border-accent/50'}`}
                  >
                    <strong className="block break-words text-xs">{title}</strong>
                    <span className="mt-1 block break-all text-[10px] text-text-muted">{subtitle}</span>
                    <code className="mt-1 block break-all text-[10px] text-text-muted">{row.type === 'entity' ? row.item.identity : row.item.artifactKey}</code>
                  </button>
                </li>
              })}
            </ul> : <div className="rounded-lg border border-dashed border-border bg-bg-base p-7 text-center text-xs text-text-muted">
              <FileSearch className="mx-auto mb-2 h-5 w-5" aria-hidden="true" />
              {mode === 'diagnostics' ? <SfProjectMessage2 id="/source_52156b28fcd126031f2efe10" /> : <SfProjectMessage2 id="/source_9c6745c15a1f37199f18e34f" />}
            </div>}

            {page && page.pageCount > 1 && <nav className="mt-3 flex items-center justify-between gap-3" aria-label={sfProjectCopy.text("/source_1e03c7623bb37f02af966aa3")}>
              <button type="button" disabled={page.page <= 1} onClick={() => { setPageNumber(page.page - 1); setMobileDetail(false) }} className="inline-flex items-center gap-1 rounded border border-border px-3 py-2 text-xs disabled:opacity-35"><SfProjectMessage id="/source_614eb63b0973c7c52b540c8b" params={{p0: (<ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />)}} /></button>
              <span className="text-[10px] text-text-muted"><SfProjectMessage id="/source_75aba8c4f7013963ec105a51" params={{p0: (page.pageSize)}} /></span>
              <button type="button" disabled={page.page >= page.pageCount} onClick={() => { setPageNumber(page.page + 1); setMobileDetail(false) }} className="inline-flex items-center gap-1 rounded border border-border px-3 py-2 text-xs disabled:opacity-35"><SfProjectMessage id="/source_3654ad317e7b26596b1b7655" params={{p0: (<ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />)}} /></button>
            </nav>}
          </div>

          <div className={`${mobileDetail ? 'block' : 'hidden md:block'} min-w-0 rounded-xl border border-border bg-bg-surface p-4 md:p-5`}>
            <button type="button" onClick={returnToList} className="mb-4 inline-flex items-center gap-1 text-xs text-accent md:hidden"><SfProjectMessage id="/source_e68d8784153872b1872c26d1" params={{p0: (<ArrowLeft className="h-4 w-4" aria-hidden="true" />)}} /></button>
            {selectedEntity ? <>
              <EntityDetail entity={selectedEntity} />
              {editSelection && <TextOpenWorldCreatorArtifactEditor
                key={`${editSelection.expectedSnapshotHash}:${editSelection.artifactKey}:${editSelection.entityIdentity}`}
                selection={editSelection}
                eligible={editEligible}
                ineligibleReason={editIneligibleReason}
                onRepairBuildCreated={async result => {
                  await load()
                  await props.onRepairBuildCreated?.(result)
                }}
              />}
            </> : selectedArtifact ? <>
              <ArtifactDetail artifact={selectedArtifact} />
              {editSelection && <TextOpenWorldCreatorArtifactEditor
                key={`${editSelection.expectedSnapshotHash}:${editSelection.artifactKey}:artifact`}
                selection={editSelection}
                eligible={editEligible}
                ineligibleReason={editIneligibleReason}
                onRepairBuildCreated={async result => {
                  await load()
                  await props.onRepairBuildCreated?.(result)
                }}
              />}
            </> : <p className="py-10 text-center text-xs text-text-muted"><SfProjectMessage id="/source_f69c97c316dbfe9950d37aa2" /></p>}
          </div>
        </div>
      </section>
    </section>}

    <p className="sr-only" aria-live="polite">
      {loading ? <SfProjectMessage2 id="/source_3bcbd7534effa88ac244f216" /> : projection ? <SfProjectMessage2 id="/source_e72316700da571fa92b6921c" params={{p0: (`${(projection.snapshotHash)}`)}} /> : ''}
    </p>
    {projection && !loading && !error && <span className="sr-only"><SfProjectMessage id="/source_59fbd8493caaf2ae4795d670" params={{p0: (<CheckCircle2 aria-hidden="true" />)}} /></span>}
  </section>
}

export default TextOpenWorldCreatorArtifactBrowser
