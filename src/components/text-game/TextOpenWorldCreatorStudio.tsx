import { presentTextOpenWorldCreatorWorldSourceV1 } from '../../lib/open-world/creator-source'
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import {useTranslation as useSfHelperLocale} from "../../i18n"
import {getLang as getSfDisplayLocale} from "../../i18n"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { preserveProjectUiMessage, useProjectMessageState as useSfProjectMessageState } from "../../i18n/project-message-state"
import { ProjectCopyError as SfProjectCopyError, ProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import TextOpenWorldNovelWorldDraft from './TextOpenWorldNovelWorldDraft'
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react'
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  CircleAlert,
  Database,
  FileSearch,
  FileText,
  Globe2,
  Loader2,
  LockKeyhole,
  Sparkles,
} from 'lucide-react'
import {
  inspectTextOpenWorldCreatorWorldSourceV1,
  listTextOpenWorldCreatorWorldSourcesV1,
} from '../../lib/open-world/creator-source'
import { parseProductProductionHandoffV1 } from '../../lib/product-production/handoff'
import type {
  ProductProductionHandoffV1,
  TextOpenWorldCreatorSourceGapV1,
  TextOpenWorldCreatorSourceReadinessV1,
  TextOpenWorldCreatorSourceSelectionV1,
  TextOpenWorldCreatorWorldSourceCandidateV1,
  WorkspaceScope,
} from '../../lib/types'

export type CreatorSourceKindV1 = 'world-release' | 'novel'

export type TextOpenWorldCreatorStudioSelectionV1 = TextOpenWorldCreatorSourceSelectionV1

export interface TextOpenWorldCreatorStudioProps {
  /** Stage-one world context. It is deliberately independent from novelScope. */
  worldScope?: WorkspaceScope | null
  /** Current author-owned novel Work context. It may belong to another project. */
  novelScope?: WorkspaceScope | null
  /** Routing identity only; never used to infer either source owner. */
  worldGroupId?: number | null
  initialSource?: ProductProductionHandoffV1 | null
  initialSourceKind?: CreatorSourceKindV1
  onContinue?: (selection: TextOpenWorldCreatorStudioSelectionV1) => void
}

const SOURCE_KINDS: CreatorSourceKindV1[] = ['world-release', 'novel']







function formatDate(value: number): string {
  return new Intl.DateTimeFormat(getSfDisplayLocale(), {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

function formatCount(value: number): string {
  return new Intl.NumberFormat(getSfDisplayLocale()).format(value)
}

function safeError(cause: unknown, fallback: ProjectCopyText) {
  return preserveProjectUiMessage(cause, cause instanceof Error && cause.message.trim() ? cause.message : fallback)
}

function stableHandoffJson(value: ProductProductionHandoffV1 | null | undefined): string {
  if (value == null) return ''
  const row = value as unknown
  if (!row || typeof row !== 'object' || Array.isArray(row)) return JSON.stringify(row) ?? String(row)
  const source = row as Record<string, unknown>
  return JSON.stringify(Object.fromEntries(
    Object.keys(source).sort().map(key => [key, source[key]]),
  ))
}

function readinessLabel(value: TextOpenWorldCreatorSourceReadinessV1): string {
  if (value === 'ready') return getSfHelperCopy().text("/source_eb1b8e1b3be85a362a6d2ee7")
  if (value === 'ready-with-gaps') return getSfHelperCopy().text("/source_853f4585de7c56f5ab18f6fe")
  return getSfHelperCopy().text("/source_b42f5a06e731a3400eb48669")
}


function GapList(props: { gaps: TextOpenWorldCreatorSourceGapV1[] }) {
  const sfProjectCopy = useSfProjectCopy()

  if (!props.gaps.length) {
    return <div className="rounded-lg border border-success/30 bg-success/5 p-3 text-xs text-success"><SfProjectMessage id="/source_9337a4ef87fa5581f0d340c0" params={{p0: (<CheckCircle2 className="mr-2 inline h-4 w-4" aria-hidden="true" />)}} /></div>
  }
  return <div className="space-y-2" aria-label={sfProjectCopy.text("/source_61d2890312c4e97463e4b1c9")}>
    {props.gaps.map((gap, index) => <article
      key={`${gap.severity}:${gap.title}:${index}`}
      className={`rounded-lg border p-3 ${gap.severity === 'blocking'
        ? 'border-danger/35 bg-danger/5'
        : gap.severity === 'warning'
          ? 'border-warning/35 bg-warning/5'
          : 'border-border bg-bg-base'}`}
    >
      <div className="flex items-start gap-2">
        {gap.severity === 'blocking'
          ? <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
          : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />}
        <span>
          <strong className="block text-xs text-text-primary">{gap.title}</strong>
          <small className="mt-1 block leading-5 text-text-muted">{gap.detail}</small>
        </span>
      </div>
    </article>)}
  </div>
}

function ReadinessBadge(props: { value: TextOpenWorldCreatorSourceReadinessV1 }) {
  useSfHelperLocale()

  return <span
    data-testid="creator-source-readiness"
    className={`rounded-full border px-2.5 py-1 text-[10px] font-medium ${props.value === 'blocked'
      ? 'border-danger/40 bg-danger/10 text-danger'
      : props.value === 'ready-with-gaps'
        ? 'border-warning/40 bg-warning/10 text-warning'
        : 'border-success/40 bg-success/10 text-success'}`}
  >{readinessLabel(props.value)}</span>
}

export function TextOpenWorldCreatorStudio(props: TextOpenWorldCreatorStudioProps) {
 const sfDisplayCopy=useSfDisplayCopy()
const AREA_LABELS: Record<string, string> = {
  foundation: sfDisplayCopy.text("/source_6d01362bf29a06e010d0f80f"),
  story: sfDisplayCopy.text("/source_3caff766c7bddf40601d7cf6"),
  characters: sfDisplayCopy.text("/source_acae74bd42b4e88a0af84292"),
  relations: sfDisplayCopy.text("/source_e29c6b2a2801e659afab62a6"),
  entities: sfDisplayCopy.text("/source_ae12347b71e009402e383cda"),
  storylines: sfDisplayCopy.text("/source_e8968d4c3efe641c08dc456a"),
  outline: sfDisplayCopy.text("/source_dbd2d7ec9164bc7885374631"),
  'detailed-outline': sfDisplayCopy.text("/source_bd057f2ebc49011d517d355e"),
  manuscript: sfDisplayCopy.text("/source_a77a84219ac1f8550683cf98"),
  'multi-world': sfDisplayCopy.text("/source_a34e1e8c80e6faa1ca64d7ca"),
}
const REQUIREMENT_STATUS_LABELS: Record<string, string> = {
  matched: sfDisplayCopy.text("/source_a42029434c657221de200d74"),
  missing: sfDisplayCopy.text("/source_65364e6fd8c7b5f19a8d86c1"),
  conflict: sfDisplayCopy.text("/source_2013adbbe45e60b6567be5f7"),
  omitted: sfDisplayCopy.text("/source_61494e8916b18d7456cb3f26"),
  insufficient: sfDisplayCopy.text("/source_4c788fb385f27a5a0d501453"),
}
const CAPABILITY_STATUS_LABELS: Record<string, string> = {
  available: sfDisplayCopy.text("/source_4d99c976beb8827ecac5f423"),
  partial: sfDisplayCopy.text("/source_932996720dc431681ee2cde7"),
  missing: sfDisplayCopy.text("/source_65364e6fd8c7b5f19a8d86c1"),
}

  const sfProjectCopy2 = useSfProjectCopy()

  const worldProjectId = props.worldScope?.projectId ?? null
  const worldId = props.worldScope?.worldId ?? null
  const worldWorkId = props.worldScope?.workId ?? null
  const novelProjectId = props.novelScope?.projectId ?? null
  const novelWorldId = props.novelScope?.worldId ?? null
  const novelWorkId = props.novelScope?.workId ?? null
  const worldScope = useMemo<WorkspaceScope | null>(() => (
    worldProjectId == null || worldId == null || worldWorkId == null
      ? null
      : { projectId: worldProjectId, worldId, workId: worldWorkId }
  ), [worldProjectId, worldId, worldWorkId])
  const novelScope = useMemo<WorkspaceScope | null>(() => (
    novelProjectId == null || novelWorldId == null || novelWorkId == null
      ? null
      : { projectId: novelProjectId, worldId: novelWorldId, workId: novelWorkId }
  ), [novelProjectId, novelWorldId, novelWorkId])
  const initialSourceJson = stableHandoffJson(props.initialSource)
  const hasInitialSource = initialSourceJson !== ''
  const initialKind: CreatorSourceKindV1 = hasInitialSource
    ? 'world-release'
    : props.initialSourceKind ?? (worldScope ? 'world-release' : 'novel')
  const initialIntentKey = hasInitialSource
    ? `world:${initialSourceJson}`
    : `kind:${props.initialSourceKind ?? ''}`
  const [sourceKind, setSourceKind] = useState<CreatorSourceKindV1>(initialKind)
  const [loading, setLoading] = useState(false)
  const [sourceError, setError] = useSfProjectMessageState('')
  const error = sourceError.replace(/^\[[^\]]+\]\s*/, '').slice(0, 300)
  const [worldSources, setWorldSources] = useState<TextOpenWorldCreatorWorldSourceCandidateV1[] | null>(null)
  const [selectedWorldId, setSelectedWorldId] = useState<string | null>(null)
  const [worldPreview, setWorldPreview] = useState<TextOpenWorldCreatorWorldSourceCandidateV1 | null>(null)
  const requestGeneration = useRef(0)
  const routeIntentKey = useRef(initialIntentKey)
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

  const invalidateRequest = () => {
    requestGeneration.current += 1
    setLoading(false)
  }

  const clearWorldState = () => {
    setWorldSources(null)
    setSelectedWorldId(null)
    setWorldPreview(null)
  }

  const activateSource = (next: CreatorSourceKindV1) => {
    if (next === sourceKind) return
    invalidateRequest()
    setError('')
    if (next === 'novel') clearWorldState()
    setSourceKind(next)
  }

  useEffect(() => {
    if (routeIntentKey.current === initialIntentKey) return
    routeIntentKey.current = initialIntentKey
    requestGeneration.current += 1
    setLoading(false)
    setError('')
    clearWorldState()
    setSourceKind(hasInitialSource ? 'world-release' : props.initialSourceKind ?? initialKind)
  }, [hasInitialSource, initialIntentKey, initialKind, props.initialSourceKind, setError])

  useEffect(() => {
    const generation = ++requestGeneration.current
    setLoading(true)
    setError('')

    const load = async () => {
      try {
        if (sourceKind === 'world-release') {
          clearWorldState()
          let handoff: ProductProductionHandoffV1 | null = null
          if (initialSourceJson) {
            handoff = parseProductProductionHandoffV1(JSON.parse(initialSourceJson))
            if (handoff.productType !== 'text-open-world') {
              throw new SfProjectCopyError("/source_00190e91af056e58239b81e6", '该来源交接不属于文字开放世界，不能在此继续。')
            }
          }
          if (!worldScope) {
            if (handoff) throw new SfProjectCopyError("/source_b25c15b0c64bf042c7b79e9e", '来源交接缺少对应的世界工作区，不能核验版本归属。')
            if (generation === requestGeneration.current) setWorldSources([])
            return
          }
          const sources = await listTextOpenWorldCreatorWorldSourcesV1(worldScope)
          if (generation !== requestGeneration.current) return
          setWorldSources(sources)
          if (!handoff) return
          // A legacy handoff carries only R. It may select a verified native source;
          // an installed declaration must still be explicitly chosen in the picker.
          const matched = sources.find(item => item.worldReference.localReleaseRecordId === handoff.worldReleaseId
            && item.sourcePurpose?.origin.kind === 'local-author')
          if (!matched || matched.worldReference.releaseHash !== handoff.worldContentHash) {
            throw new SfProjectCopyError("/source_6377644893ca1d8edcc2872d", '来源交接的世界版本或完整 Hash 已失效，请重新选择。')
          }
          setSelectedWorldId(matched.sourceChoiceKey ?? null)
          const inspected = await inspectTextOpenWorldCreatorWorldSourceV1({
            scope: worldScope,
            localReleaseRecordId: handoff.worldReleaseId,
            expectedReleaseHash: handoff.worldContentHash,
            sourcePurpose: matched.sourcePurpose,
          })
          if (generation !== requestGeneration.current) return
          setWorldPreview(inspected)
        }
      } catch (cause) {
        if (generation !== requestGeneration.current) return
        setError(safeError(cause, new ProjectCopyText("/source_b3c524a0200b958cb0cebd6f", '来源暂时无法核验，请稍后重试。')))
      } finally {
        if (generation === requestGeneration.current) setLoading(false)
      }
    }
    void load()
    return () => {
      if (generation === requestGeneration.current) requestGeneration.current += 1
    }
  }, [sourceKind, worldScope, novelScope, props.worldGroupId, initialSourceJson, setError])

  const selectWorld = async (candidate: TextOpenWorldCreatorWorldSourceCandidateV1) => {
    if (!worldScope || !candidate.sourcePurpose) return
    const generation = ++requestGeneration.current
    setSelectedWorldId(candidate.sourceChoiceKey ?? null)
    setWorldPreview(null)
    setError('')
    setLoading(true)
    try {
      const inspected = await inspectTextOpenWorldCreatorWorldSourceV1({
        scope: worldScope,
        localReleaseRecordId: candidate.worldReference.localReleaseRecordId,
        expectedReleaseHash: candidate.worldReference.releaseHash,
        sourcePurpose: candidate.sourcePurpose,
      })
      if (generation === requestGeneration.current) setWorldPreview(inspected)
    } catch (cause) {
      if (generation === requestGeneration.current) {
        setError(safeError(cause, new ProjectCopyText("/source_002984eb677517c4ab4c9bd2", '世界版本核验失败，请重新选择。')))
      }
    } finally {
      if (generation === requestGeneration.current) setLoading(false)
    }
  }

  const onTabKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex = index
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = (index + 1) % SOURCE_KINDS.length
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (index - 1 + SOURCE_KINDS.length) % SOURCE_KINDS.length
    } else if (event.key === 'Home') nextIndex = 0
    else if (event.key === 'End') nextIndex = SOURCE_KINDS.length - 1
    else return
    event.preventDefault()
    activateSource(SOURCE_KINDS[nextIndex]!)
    queueMicrotask(() => tabRefs.current[nextIndex]?.focus())
  }

  const continueToBrief = () => {
    if (!props.onContinue) return
    if (sourceKind === 'world-release' && worldScope && worldPreview
      && worldPreview.readiness !== 'blocked') {
      props.onContinue({
        sourceKind,
        sourceScope: worldScope,
        localReleaseRecordId: worldPreview.worldReference.localReleaseRecordId,
        expectedReleaseHash: worldPreview.worldReference.releaseHash,
        preview: worldPreview,
      })
      return
    }
  }

  const canContinue = Boolean(props.onContinue && sourceKind === 'world-release'
    && worldPreview && worldPreview.readiness !== 'blocked')

  return <main
    className="mx-auto w-full max-w-6xl space-y-5 p-4 text-text-primary md:p-6"
    data-testid="text-open-world-creator-studio"
    aria-busy={loading || undefined}
  >
    <header className="rounded-xl border border-border bg-bg-elevated p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="text-[10px] font-semibold tracking-[0.2em] text-accent"><SfProjectMessage id="/source_a7a8b643eb6b375ea9e5b28d" /></span>
          <h1 className="mt-2 text-xl font-semibold"><SfProjectMessage id="/source_ec57f94caa5b68fd5a73e388" /></h1>
          <p className="mt-2 max-w-3xl text-xs leading-6 text-text-muted">
            <SfProjectMessage id="/source_e6fc2e77c892c74467c35cb1" /></p>
        </div>
        <span className="rounded-full border border-border bg-bg-base px-3 py-1.5 text-[10px] text-text-muted">
          <SfProjectMessage id="/source_e4fb9d63c64faae31f007440" /></span>
      </div>
      <div className="mt-4 flex items-start gap-3 rounded-lg border border-accent/25 bg-accent/5 p-3 text-xs leading-5 text-text-muted" role="note">
        <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
        <strong className="font-medium text-text-primary"><SfProjectMessage id="/source_b3c590a16ee6741baa210c30" /></strong>
        <span><SfProjectMessage id="/source_d6d361ad413726baeb1c1152" /></span>
      </div>
    </header>

    <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-bg-elevated p-2" role="tablist" aria-label={sfProjectCopy2.text("/source_03f39d6c6673e5c5684105cd")}>
      {SOURCE_KINDS.map((kind, index) => <button
        key={kind}
        ref={node => { tabRefs.current[index] = node }}
        id={`creator-source-tab-${kind}`}
        type="button"
        role="tab"
        aria-selected={sourceKind === kind}
        aria-controls={`creator-source-panel-${kind}`}
        tabIndex={sourceKind === kind ? 0 : -1}
        className={`flex min-h-14 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${sourceKind === kind
          ? 'bg-accent text-white shadow-sm'
          : 'text-text-muted hover:bg-bg-hover hover:text-text-primary'}`}
        onClick={() => activateSource(kind)}
        onKeyDown={event => onTabKeyDown(event, index)}
      >
        {kind === 'world-release' ? <Globe2 className="h-4 w-4" aria-hidden="true" /> : <BookOpen className="h-4 w-4" aria-hidden="true" />}
        {kind === 'world-release' ? <SfProjectMessage2 id="/source_3ae31b835a20ef92a060ba9b" /> : <SfProjectMessage2 id="/source_40203cdf248de3fd09f6b4ff" />}
      </button>)}
    </div>

    {loading && <div
      className="flex min-h-24 items-center justify-center gap-3 rounded-xl border border-border bg-bg-elevated text-xs text-text-muted"
      role="status"
      aria-live="polite"
      data-testid="creator-source-loading"
    ><SfProjectMessage id="/source_9477fead6dea140cd277c943" params={{p0: (<Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />)}} /></div>}

    {error && <div className="rounded-xl border border-danger/40 bg-danger/5 p-4 text-sm text-danger" role="alert" data-testid="creator-source-error">
      <CircleAlert className="mr-2 inline h-4 w-4" aria-hidden="true" />{error}
    </div>}

    {sourceKind === 'world-release' && <section
      id="creator-source-panel-world-release"
      role="tabpanel"
      aria-labelledby="creator-source-tab-world-release"
      hidden={sourceKind !== 'world-release'}
      className="space-y-4"
    >
      {!loading && worldSources?.length === 0 && <div className="rounded-xl border border-dashed border-border bg-bg-elevated p-8 text-center" data-testid="creator-world-empty">
        <Globe2 className="mx-auto h-8 w-8 text-text-muted" aria-hidden="true" />
        <h2 className="mt-3 text-sm font-semibold"><SfProjectMessage id="/source_8b03deda6aa83027f607291b" /></h2>
        <p className="mt-2 text-xs text-text-muted"><SfProjectMessage id="/source_73777cf6ea32f39ad6e335c7" /></p>
      </div>}

      {worldSources && worldSources.length > 0 && <div className="grid gap-3 md:grid-cols-2" role="radiogroup" aria-label={sfProjectCopy2.text("/source_3ae31b835a20ef92a060ba9b")}>
        {worldSources.map(source => {
          const selected = source.sourceChoiceKey === selectedWorldId
          return <button
            key={source.sourceChoiceKey ?? source.worldReference.releaseUid}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={loading || !source.purposeAllowed}
            className={`rounded-xl border p-4 text-left transition-colors disabled:opacity-60 ${selected
              ? 'border-accent bg-accent/5'
              : 'border-border bg-bg-elevated hover:border-accent/40'}`}
            onClick={() => void selectWorld(source)}
          >
            <span className="flex items-start justify-between gap-3">
              <span>
                <small className="block text-[10px] text-text-muted"><SfProjectMessage id="/source_5bc12c44c9d9e41f087d3f69" params={{p0: (source.worldName), p1: (source.worldReference.releaseVersion)}} /></small>
                <strong className="mt-1 block text-sm">{source.label}</strong>
                {source.sourceAuthorName && <small className="block text-[10px] text-text-muted">{source.sourceAuthorName} · {source.sourceLicense}</small>}
                {source.sourceAttribution && <small className="block text-[10px] text-text-muted"><SfProjectMessage id="/source_6129014cc46037f545f3455a" params={{p0: (source.sourceAttribution)}} /></small>}
                {source.sourceWarnings?.map((warning, index) => <small key={index} className="block text-[10px] text-text-muted"><SfProjectMessage id="/source_1aa1df195a8868284030192b" params={{p0: (warning)}} /></small>)}
                {!source.purposeAllowed && <small className="block text-[10px] text-text-muted"><SfProjectMessage id="/source_3a7f885c0ca9546b74a1695c" /></small>}
                {source.workTitle && <small className="mt-1 block text-[10px] text-text-muted"><SfProjectMessage id="/source_efe197af865c45360f4b9a62" params={{p0: (source.workTitle)}} /></small>}
              </span>
              <ReadinessBadge value={source.readiness} />
            </span>
            <span className="mt-3 block text-[10px] text-text-muted"><SfProjectMessage id="/source_4096131f97da3bce805522c1" params={{p0: (formatCount(source.resourceCounts.totalResources)), p1: (formatCount(source.resourceCounts.totalRows))}} /></span>
            <code className="mt-2 block break-all text-[9px] leading-4 text-text-muted"><SfProjectMessage id="/source_541e31308ffbc5c6377014f8" params={{p0: (source.worldReference.releaseHash)}} /></code>
          </button>
        })}
      </div>}

      {worldPreview && <article className="space-y-4 rounded-xl border border-border bg-bg-elevated p-5" data-testid="creator-world-preview">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <small className="text-[10px] text-text-muted"><SfProjectMessage id="/source_9ab3a558adfc28d814d9852c" /></small>
            <h2 className="mt-1 text-base font-semibold"><SfProjectMessage id="/source_fe985ae40a56044f9712d862" params={{p0: (worldPreview.worldName), p1: (worldPreview.worldReference.releaseVersion)}} /></h2>
            <p className="mt-1 text-xs text-text-muted"><SfProjectMessage id="/source_713e58f2c39f4f2dbe86b268" params={{p0: (formatDate(worldPreview.releasedAt))}} /></p>
          </div>
          <ReadinessBadge value={worldPreview.readiness} />
        </header>
        <dl className="grid gap-3 text-xs md:grid-cols-2">
          <div className="rounded-lg bg-bg-base p-3"><dt className="text-text-muted"><SfProjectMessage id="/source_13c41fa586eeea40a97cb911" /></dt><dd className="mt-1"><code className="break-all text-[10px]">{worldPreview.worldReference.releaseHash}</code></dd></div>
          <div className="rounded-lg bg-bg-base p-3"><dt className="text-text-muted"><SfProjectMessage id="/source_2692eab6bdb18b1ffb93cb19" /></dt><dd className="mt-1"><code className="break-all text-[10px]">{worldPreview.worldReference.capabilityIdentity.catalogHash}</code></dd></div>
          <div className="rounded-lg bg-bg-base p-3"><dt className="text-text-muted"><SfProjectMessage id="/source_d65c6dd4b0f05f0cdce0c359" /></dt><dd className="mt-1 font-medium"><SfProjectMessage id="/source_980fda45d8ef30186d314726" params={{p0: (formatCount(worldPreview.resourceCounts.totalResources))}} /></dd></div>
          <div className="rounded-lg bg-bg-base p-3"><dt className="text-text-muted"><SfProjectMessage id="/source_fc315c44bca1554845d2b763" /></dt><dd className="mt-1 font-medium"><SfProjectMessage id="/source_d4a79ad79ceda202c348df8b" params={{p0: (formatCount(worldPreview.resourceCounts.totalRows))}} /></dd></div>
        </dl>
        <section>
          <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold"><SfProjectMessage id="/source_14d2e7fc0138be6826021648" params={{p0: (<Database className="h-4 w-4" aria-hidden="true" />)}} /></h3>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {worldPreview.capabilities.map(capability => <div key={capability.area} className="rounded-lg border border-border bg-bg-base p-3 text-xs">
              <span className="flex items-center justify-between gap-2"><strong>{AREA_LABELS[capability.area] ?? capability.area}</strong><small className="text-text-muted">{CAPABILITY_STATUS_LABELS[capability.status] ?? capability.status}</small></span>
              <small className="mt-1 block text-text-muted"><SfProjectMessage id="/source_2211667c3de7da209b7dce6d" params={{p0: (capability.resourceCount), p1: (capability.rowCount)}} /></small>
            </div>)}
          </div>
        </section>
        <section>
          <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold"><SfProjectMessage id="/source_bca083991b1e4d095d3fc133" params={{p0: (<FileSearch className="h-4 w-4" aria-hidden="true" />)}} /></h3>
          <div className="grid gap-2 md:grid-cols-2">
            {presentTextOpenWorldCreatorWorldSourceV1(worldPreview, getSfDisplayLocale()).requirements.map(requirement => <div key={requirement.key} className="rounded-lg border border-border bg-bg-base p-3 text-xs">
              <span className="flex items-center justify-between gap-2"><strong>{requirement.label}</strong><small className="text-text-muted">{REQUIREMENT_STATUS_LABELS[requirement.status] ?? requirement.status}</small></span>
              <small className="mt-1 block text-text-muted"><SfProjectMessage id="/source_3a40bb0014f0209ed52a7841" params={{p0: (requirement.matchedResourceKeys.length), p1: (requirement.minimumResources)}} /></small>
            </div>)}
          </div>
        </section>
        <GapList gaps={presentTextOpenWorldCreatorWorldSourceV1(worldPreview, getSfDisplayLocale()).gaps} />
      </article>}
    </section>}

    {sourceKind === 'novel' && <section
      id="creator-source-panel-novel" role="tabpanel" aria-labelledby="creator-source-tab-novel"
    ><TextOpenWorldNovelWorldDraft sourceScope={novelScope} /></section>}

    <footer className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-bg-elevated p-4">
      <span className="flex items-center gap-2 text-xs text-text-muted"><FileText className="h-4 w-4" aria-hidden="true" />{sourceKind === 'world-release' ? <SfProjectMessage2 id="/source_4970db1d089ed07ecadd0cc0" /> : <SfProjectMessage2 id="/source_af07afdf54d43bd0c784471d" />}</span>
      <span className="flex items-center gap-3">
        {!props.onContinue && <small className="text-[10px] text-text-muted"><SfProjectMessage id="/source_70a2f567e60210e5c35d80b9" /></small>}
        <button
          type="button"
          data-testid="creator-source-continue"
          disabled={!canContinue}
          aria-disabled={!canContinue}
          className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white disabled:cursor-not-allowed disabled:opacity-40"
          onClick={continueToBrief}
        ><SfProjectMessage id="/source_64436320550f3208068e8167" params={{p0: (<Sparkles className="h-4 w-4" aria-hidden="true" />)}} /></button>
      </span>
    </footer>
  </main>
}

export default TextOpenWorldCreatorStudio
