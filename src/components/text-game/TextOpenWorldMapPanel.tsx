import { textOpenWorldPlayerIssueFieldCopyV1 } from '../../i18n/open-world-player-errors.generated'
import { ProjectCopyText as SfSurfaceText, type ProjectCopyFragment as SurfaceCopyFragment } from "../../i18n/project-copy-value"
import { renderProjectUiMessage as renderSurfaceCopy } from "../../i18n/project-message-state"
import { useTranslation as useNotificationLanguage } from "../../i18n"
import { useProjectCopy as useSfDisplayCopy3 } from "../../i18n/project-copy-react"
import { getProjectCopy as getSfNativeCaptionCopy } from "../../i18n/project-copy-browser"
import {getProjectCopy as getSfHelperCopy2} from "../../i18n/project-copy-browser"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectCopy as useSfDisplayCopy2 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useRef, useState } from 'react'
import {
  Clock3,
  Compass,
  Footprints,
  MapPinned,
  MapPin,
  Navigation,
  Route,
  Zap,
} from 'lucide-react'
import {
  projectTextOpenWorldPlayerMapScreenV1,
  type TextOpenWorldPlayerMapLocationFunctionV1,
  type TextOpenWorldPlayerMapLocationV1,
} from '../../lib/open-world/player-map'
import { classifyTextOpenWorldPlayerIssueV1 } from '../../lib/open-world/player-resilience'
import { projectTextOpenWorldPlayerFeedbackV1, type TextOpenWorldPlayerNotificationV1 } from '../../lib/open-world/player-notifications'
import type {
  TextOpenWorldFastTravelOptionV1,
  TextOpenWorldTravelOptionV1,
} from '../../lib/open-world/travel'
import type {
  TextOpenWorldFeedbackReceiptV1,
  TextOpenWorldSessionProjectionV1,
} from '../../lib/types'

const KNOWLEDGE_LABELS = { get unknown() { return getSfNativeCaptionCopy().text("/source_208b5ca0ae3699c0d5c03325") }, get heard() { return getSfNativeCaptionCopy().text("/source_acb083253f353ed967a8c0fd") }, get visited() { return getSfNativeCaptionCopy().text("/source_04f5000b85488879a30d5a67") }, get familiar() { return getSfNativeCaptionCopy().text("/source_963d09bf058cc2f561dbd247") } } as const
const RISK_LABELS = { get safe() { return getSfNativeCaptionCopy().text("/source_afb63a620bdcff15d8cd8869") }, get ordinary() { return getSfNativeCaptionCopy().text("/source_2c779b8e5014435d7599346c") }, get dangerous() { return getSfNativeCaptionCopy().text("/source_bf2aee38a21b9db6ac511c7b") } } as const



export interface TextOpenWorldMapTravelRequestV1 {
  sessionKey: string | number
  expectedBaseSequence: number
  kind: 'travel' | 'fast-travel'
  actionKey: string
  destinationLocationKey: string
}

export type TextOpenWorldMapTravelResultV1 =
  | TextOpenWorldFeedbackReceiptV1
  | null
  | void
  | Promise<TextOpenWorldFeedbackReceiptV1 | null | void>

interface MapSelection {
  sessionKey: string | number
  baseSequence: number
  locationKey: string
}

interface MapActionOutcome {
  sessionKey: string | number
  actionKey: string
  destinationLocationKey: string
  baseSequence: number
  feedback: TextOpenWorldFeedbackReceiptV1 | null
  error: string | SurfaceCopyFragment | null
}

function requestMatchesReceipt(
  request: TextOpenWorldMapTravelRequestV1,
  receipt: TextOpenWorldFeedbackReceiptV1,
): boolean {
  return typeof request.sessionKey === 'number'
    && receipt.sessionId === request.sessionKey
    && receipt.actionKey === request.actionKey
    && receipt.targetKey === request.destinationLocationKey
    && receipt.baseSequence === request.expectedBaseSequence
}

function errorMessage(error: unknown): string | SurfaceCopyFragment {
  const issue = classifyTextOpenWorldPlayerIssueV1({ error, surface: 'runtime-operation' })
  return issue ? textOpenWorldPlayerIssueFieldCopyV1(issue, 'message') : new SfSurfaceText("/source_6db29e21faed0210d1f14676", '地图操作未能完成。')
}

function firstReason(
  option: TextOpenWorldTravelOptionV1 | TextOpenWorldFastTravelOptionV1,
): string {
  return option.unavailableReasons[0]?.message ?? getSfHelperCopy().text("/source_9fb89412daab4a6a1e0be581")
}

function OrdinaryTravelButton(props: {
  option: TextOpenWorldTravelOptionV1
  busy: boolean
  blockedReason: string | null
  onConfirm(option: TextOpenWorldTravelOptionV1): void
}) {
  const sfProjectCopy2 = useSfProjectCopy2()

  const disabled = !props.option.available || props.busy || props.blockedReason != null
  return <button
    type="button"
    disabled={disabled}
    aria-label={sfProjectCopy2.text("/source_791cd7922b21ceba64047a07", {p0: (`${(props.option.destinationTitle)}`), p1: (`${(props.option.travelMinutes)}`), p2: (`${(RISK_LABELS[props.option.riskProfile])}`)})}
    title={props.blockedReason ?? (!props.option.available ? firstReason(props.option) : props.option.description)}
    onClick={() => props.onConfirm(props.option)}
    className="inline-flex min-h-11 items-center justify-center gap-1 rounded border border-accent/40 px-3 py-2 text-[10px] text-accent disabled:border-border disabled:text-text-muted"
  ><SfProjectMessage id="/source_2ab95a2a03deb82894ff1c94" params={{p0: (<Footprints className="h-3 w-3" aria-hidden="true" />), p1: (props.option.travelMinutes)}} /></button>
}

function FastTravelButton(props: {
  option: TextOpenWorldFastTravelOptionV1
  busy: boolean
  blockedReason: string | null
  onConfirm(option: TextOpenWorldFastTravelOptionV1): void
}) {
 const sfDisplayCopy3=useSfDisplayCopy3()


  const sfProjectCopy3 = useSfProjectCopy2()

  const disabled = !props.option.available || props.busy || props.blockedReason != null
  return <button
    type="button"
    disabled={disabled}
    aria-label={sfProjectCopy3.text("/source_3c8a1a5ee664234f5aa66a6c", {p0: (`${(props.option.label)}`), p1: (`${(props.option.destinationTitle)}`), p2: (`${(props.option.travelMinutes == null ? '' : sfDisplayCopy3.text("/source_f0edd23c72c648c54602f86b", {p0: (`${(props.option.travelMinutes)}`)}))}`)})}
    title={props.blockedReason ?? (!props.option.available ? firstReason(props.option) : props.option.description)}
    onClick={() => props.onConfirm(props.option)}
    className="inline-flex min-h-11 items-center justify-center gap-1 rounded border border-accent/40 px-3 py-2 text-[10px] text-accent disabled:border-border disabled:text-text-muted"
  ><SfProjectMessage id="/source_abbb821c2da294ee679176c1" params={{p0: (<Zap className="h-3 w-3" aria-hidden="true" />), p1: (props.option.travelMinutes ?? '—')}} /></button>
}

function LocationActions(props: {
  location: TextOpenWorldPlayerMapLocationV1
  busy: boolean
  blockedReason: string | null
  onOrdinary(option: TextOpenWorldTravelOptionV1): void
  onFast(option: TextOpenWorldFastTravelOptionV1): void
}) {
  if (props.location.current) {
    return <span className="inline-flex items-center gap-1 text-[10px] text-accent"><SfProjectMessage id="/source_51f28b1916a0f2dcb3d3f171" params={{p0: (<MapPin className="h-3 w-3" aria-hidden="true" />)}} /></span>
  }
  const hasOptions = props.location.ordinaryTravelOptions.length > 0 || props.location.fastTravelOption != null
  if (!hasOptions) return <span className="text-[10px] text-text-muted"><SfProjectMessage id="/source_d070804925bc132962294f22" /></span>
  return <div className="flex flex-wrap gap-2">
    {props.location.ordinaryTravelOptions.map(option => <OrdinaryTravelButton
      key={option.actionKey}
      option={option}
      busy={props.busy}
      blockedReason={props.blockedReason}
      onConfirm={props.onOrdinary}
    />)}
    {props.location.fastTravelOption && <FastTravelButton
      option={props.location.fastTravelOption}
      busy={props.busy}
      blockedReason={props.blockedReason}
      onConfirm={props.onFast}
    />}
  </div>
}

export default function TextOpenWorldMapPanel(props: {
  projection: TextOpenWorldSessionProjectionV1
  /** Authoritative ProductRuntime event baseline, not the nested game projection sequence. */
  runtimeEventSequence: number
  notifications?: readonly TextOpenWorldPlayerNotificationV1[]
  busy: boolean
  /** Pure UI identity: changing Session resets browsing and pending map feedback. */
  sessionKey?: string | number | null
  /** UI-only task focus. Unknown locations are ignored and never disclosed. */
  focusedLocationKey?: string | null
  /** Lets a repeated request for the same known location restore keyboard focus. */
  focusedLocationRequestId?: number | null
  onTravel(request: TextOpenWorldMapTravelRequestV1): TextOpenWorldMapTravelResultV1
}) {
  const notificationLocale = useNotificationLanguage().lang

 const sfDisplayCopy4=useSfDisplayCopy3()


 const sfDisplayCopy2=useSfDisplayCopy2()
const KIND_LABELS = {
  settlement: sfDisplayCopy2.text("/source_bb97589c8395d3c721817be2"), interior: sfDisplayCopy2.text("/source_6f92b588b1a52ec5342ca057"), wilderness: sfDisplayCopy2.text("/source_b549e3f43fcb4a559b0eab44"), dungeon: sfDisplayCopy2.text("/source_15bacb0e8d5e50e7d8a051c0"), landmark: sfDisplayCopy2.text("/source_0918c0d9a709d4a5ba18e474"),
} as const

 const sfDisplayCopy=useSfDisplayCopy()
const FUNCTION_LABELS: Record<TextOpenWorldPlayerMapLocationFunctionV1, string> = {
  narrative: getSfHelperCopy().text("/source_42388957830be762a64b9761"), service: sfDisplayCopy.text("/source_ec309ab207ef7fa31b139a74"), exploration: sfDisplayCopy.text("/source_98ceb57fd8c4192a9a808808"), combat: sfDisplayCopy.text("/source_a642a31e11820a4e919881ad"), crafting: sfDisplayCopy.text("/source_da2dadcd3ff9c5bc455a1fb2"), travel: sfDisplayCopy.text("/source_57f78ba1f93fa313830fcf5a"),
}

  const sfProjectCopy4 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const map = projectTextOpenWorldPlayerMapScreenV1(props.projection, notificationLocale)
  const sessionKey = props.sessionKey ?? 'map-session'
  const nodeByKey = new Map(map.locations.map(node => [node.locationKey, node]))
  const regionByKey = new Map(map.regions.map(region => [region.regionKey, region]))
  const focusedLocationKey = props.focusedLocationKey && nodeByKey.has(props.focusedLocationKey)
    ? props.focusedLocationKey
    : null
  const [selection, setSelection] = useState<MapSelection>(() => ({
    sessionKey,
    baseSequence: props.runtimeEventSequence,
    locationKey: focusedLocationKey ?? map.currentLocationKey,
  }))
  const selectedLocationKey = selection.sessionKey === sessionKey && nodeByKey.has(selection.locationKey)
    ? selection.locationKey
    : map.currentLocationKey
  const selectedLocation = nodeByKey.get(selectedLocationKey)!
  const selectedRegion = regionByKey.get(selectedLocation.regionKey)!
  const selectionStale = selection.sessionKey !== sessionKey
    || selection.baseSequence !== props.runtimeEventSequence
  const locationItemRefs = useRef(new Map<string, HTMLDivElement>())
  const previousCurrentLocationKey = useRef(map.currentLocationKey)
  const previousSessionKey = useRef<string | number>(sessionKey)
  const currentSessionKey = useRef<string | number>(sessionKey)
  currentSessionKey.current = sessionKey
  const requestGeneration = useRef(0)
  const submitting = useRef(false)
  const [submittingRequest, setSubmittingRequest] = useState<TextOpenWorldMapTravelRequestV1 | null>(null)
  const [mapOutcome, setMapOutcome] = useState<MapActionOutcome | null>(null)
  const selectionContext = useRef({
    sessionKey,
    baseSequence: props.runtimeEventSequence,
  })
  selectionContext.current = {
    sessionKey,
    baseSequence: props.runtimeEventSequence,
  }

  const selectLocation = (locationKey: string) => {
    if (!nodeByKey.has(locationKey)) return
    setMapOutcome(null)
    setSelection({
      sessionKey,
      baseSequence: props.runtimeEventSequence,
      locationKey,
    })
  }

  useEffect(() => {
    if (previousSessionKey.current === sessionKey) return
    previousSessionKey.current = sessionKey
    previousCurrentLocationKey.current = map.currentLocationKey
    requestGeneration.current += 1
    submitting.current = false
    setSubmittingRequest(null)
    setMapOutcome(null)
    setSelection({
      sessionKey,
      baseSequence: props.runtimeEventSequence,
      locationKey: focusedLocationKey ?? map.currentLocationKey,
    })
  }, [focusedLocationKey, map.currentLocationKey, props.runtimeEventSequence, sessionKey])

  useEffect(() => () => {
    requestGeneration.current += 1
    submitting.current = false
  }, [])

  useEffect(() => {
    if (previousCurrentLocationKey.current === map.currentLocationKey) return
    previousCurrentLocationKey.current = map.currentLocationKey
    setSelection({
      sessionKey,
      baseSequence: props.runtimeEventSequence,
      locationKey: map.currentLocationKey,
    })
  }, [map.currentLocationKey, props.runtimeEventSequence, sessionKey])

  useEffect(() => {
    if (!focusedLocationKey) return
    const context = selectionContext.current
    setMapOutcome(null)
    setSelection({
      sessionKey: context.sessionKey,
      baseSequence: context.baseSequence,
      locationKey: focusedLocationKey,
    })
    const timeout = window.setTimeout(() => locationItemRefs.current.get(focusedLocationKey)?.focus(), 0)
    return () => window.clearTimeout(timeout)
  }, [focusedLocationKey, props.focusedLocationRequestId])

  const submitTravel = (
    kind: TextOpenWorldMapTravelRequestV1['kind'],
    option: TextOpenWorldTravelOptionV1 | TextOpenWorldFastTravelOptionV1,
  ) => {
    if (!option.available || props.busy || submitting.current || selectionStale) return
    const request: TextOpenWorldMapTravelRequestV1 = {
      sessionKey: selection.sessionKey,
      expectedBaseSequence: selection.baseSequence,
      kind,
      actionKey: option.actionKey,
      destinationLocationKey: option.destinationLocationKey,
    }
    const generation = requestGeneration.current + 1
    requestGeneration.current = generation
    submitting.current = true
    setSubmittingRequest(request)
    setMapOutcome(null)
    let result: TextOpenWorldMapTravelResultV1
    try {
      result = props.onTravel(request)
    } catch (error) {
      result = Promise.reject(error)
    }
    void Promise.resolve(result)
      .then(feedback => {
        if (requestGeneration.current !== generation || currentSessionKey.current !== request.sessionKey) return
        if (!feedback) return
        setMapOutcome({
          sessionKey: request.sessionKey,
          actionKey: request.actionKey,
          destinationLocationKey: request.destinationLocationKey,
          baseSequence: request.expectedBaseSequence,
          feedback: requestMatchesReceipt(request, feedback) ? feedback : null,
          error: requestMatchesReceipt(request, feedback)
            ? null
            : new SfSurfaceText("/source_e7475b2fe30396eaa759ca01", '旅行结果与本次请求不一致，已停止显示该结果。'),
        })
      })
      .catch(error => {
        if (requestGeneration.current !== generation || currentSessionKey.current !== request.sessionKey) return
        setMapOutcome({
          sessionKey: request.sessionKey,
          actionKey: request.actionKey,
          destinationLocationKey: request.destinationLocationKey,
          baseSequence: request.expectedBaseSequence,
          feedback: null,
          error: errorMessage(error),
        })
      })
      .finally(() => {
        if (requestGeneration.current !== generation || currentSessionKey.current !== request.sessionKey) return
        submitting.current = false
        setSubmittingRequest(null)
      })
  }
  const visibleOutcome = mapOutcome?.sessionKey === sessionKey
    ? mapOutcome
    : null
  const mapFeedback = visibleOutcome?.feedback ?? null
  const mapPresentation = mapFeedback ? projectTextOpenWorldPlayerFeedbackV1(mapFeedback, props.notifications ?? [], notificationLocale) : null
  const mapError = visibleOutcome?.error ? renderSurfaceCopy(visibleOutcome.error)().trim() || null : null
  const travelBusy = props.busy || submittingRequest != null
  const highlightedRouteKeys = new Set([
    ...selectedLocation.ordinaryTravelOptions.map(option => option.edgeKey),
    ...(selectedLocation.fastTravelOption?.routeEdgeKeys ?? []),
  ].filter(edgeKey => map.routes.some(route => route.edgeKey === edgeKey)))
  const blockedReason = selectionStale
    ? getSfHelperCopy().text("/source_eed92be1bef887487276aabb")
    : null

  return <article
    className="rounded border border-border bg-bg-surface p-3 sm:p-4"
    data-testid="text-open-world-map-topology"
    data-open-world-ui-key="overlay.map"
  >
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <div className="flex items-center gap-2 text-sm font-semibold"><SfProjectMessage id="/source_93be479d7e9b6a46b391b60c" params={{p0: (<MapPinned className="h-4 w-4 text-accent" aria-hidden="true" />)}} /></div>
        <p className="mt-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_f4370bd7ad09b1497d9c2d73" /></p>
      </div>
      <div className="flex flex-wrap gap-2 text-[10px] text-text-muted" aria-label={sfProjectCopy.text("/source_e7e741dfb64676986f4ebe88")}>
        <span className="rounded border border-border px-2 py-1"><SfProjectMessage id="/source_44fc91367ab2013b7cae637b" params={{p0: (map.knownLocationCount)}} /></span>
        <span className="rounded border border-border px-2 py-1"><SfProjectMessage id="/source_5a9591fc50df1bef5c4a3a12" params={{p0: (map.visitedLocationCount)}} /></span>
        <span className="rounded border border-border px-2 py-1"><SfProjectMessage id="/source_1afc3e6897f280eb476a7f4b" params={{p0: (map.unlockedFastTravelPointCount)}} /></span>
      </div>
    </header>

    {(mapFeedback || mapError) && <section
      className={`mt-3 rounded border px-3 py-2 text-xs ${mapPresentation?.mayNarrateSuccess ? 'border-accent/40 bg-accent/5' : 'border-danger/40 bg-danger/5'}`}
      data-testid="text-open-world-map-feedback"
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      <strong>{mapPresentation?.headline ?? <SfProjectMessage2 id="/source_7a0be85a7b0f6471872f2bc8" />}</strong>
      {mapPresentation?.details.slice(0, 3).map((detail, index) => <p key={`${index}:${detail}`} className="mt-1 text-text-muted">{detail}</p>)}
      {mapError && <p className="mt-1 text-text-muted">{mapError}</p>}
    </section>}

    <div className="mt-3 flex flex-wrap gap-2" aria-label={sfProjectCopy.text("/source_f6c2fcfcfd6e3dd7161a321e")}>
      {map.regions.map(region => <button
        type="button"
        key={region.regionKey}
        onClick={() => {
          const location = region.locations.find(item => item.current) ?? region.locations[0]
          if (location) selectLocation(location.locationKey)
        }}
        className={`min-h-9 rounded-full border px-3 py-1 text-[10px] ${region.regionKey === selectedRegion.regionKey ? 'border-accent bg-accent/10 text-accent' : 'border-border text-text-muted'}`}
        aria-pressed={region.regionKey === selectedRegion.regionKey}
      >
        {region.title} · {KNOWLEDGE_LABELS[region.knowledge]}
      </button>)}
    </div>

    <div className="open-world-player-map-primary mt-3 grid min-w-0 gap-3 lg:grid-cols-[minmax(0,1fr)_12rem]">
      <section className="min-w-0" aria-label={sfProjectCopy.text("/source_8f80d56bff923edfc0d7e1e3")}>
        <svg
          role="group"
          aria-labelledby={sfProjectCopy.text("/source_836febdee0bd01213f54fb69")}
          viewBox={`-80 -80 ${map.viewBox.width + 160} ${map.viewBox.height + 160}`}
          preserveAspectRatio="xMidYMid meet"
          className="open-world-player-map-svg block h-auto min-h-[16rem] w-full rounded border border-border bg-bg-base"
          data-testid="text-open-world-map-svg"
          data-layout-source={map.layoutSource}
        >
          <title id="text-open-world-map-title"><SfProjectMessage id="/source_46a6bf4e8d2b473bf0e24bb8" /></title>
          <desc id="text-open-world-map-description"><SfProjectMessage id="/source_38e9bf061e9f550b9e1c0d5e" /></desc>
          {map.routes.map(route => {
            const from = nodeByKey.get(route.fromLocationKey)!
            const to = nodeByKey.get(route.toLocationKey)!
            const highlighted = highlightedRouteKeys.has(route.edgeKey)
            return <line
              key={route.edgeKey}
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              stroke="currentColor"
              strokeWidth={highlighted ? 13 : 8}
              strokeDasharray={route.open ? undefined : '20 16'}
              className={highlighted ? 'text-accent' : route.open ? 'text-accent/45' : 'text-text-muted/35'}
              data-map-route={route.edgeKey}
              data-route-selected={highlighted || undefined}
              aria-hidden="true"
            />
          })}
          {map.locations.map(location => {
            const selected = location.locationKey === selectedLocationKey
            const focused = location.locationKey === focusedLocationKey
            return <g
              key={location.locationKey}
              transform={`translate(${location.x} ${location.y})`}
              role="button"
              tabIndex={0}
              aria-label={sfProjectCopy4.text("/source_cbb4284ee6d9a0a51169ec7d", {p0: (`${(location.title)}`), p1: (`${(KNOWLEDGE_LABELS[location.knowledge])}`), p2: (`${(location.current ? sfDisplayCopy4.text("/source_03dcb50f52f2799109c49a7e") : '')}`)})}
              aria-pressed={selected}
              data-map-location={location.locationKey}
              data-map-knowledge={location.knowledge}
              data-task-focused={focused || undefined}
              onClick={() => selectLocation(location.locationKey)}
              onKeyDown={event => {
                if (event.key !== 'Enter' && event.key !== ' ') return
                event.preventDefault()
                selectLocation(location.locationKey)
              }}
              className="cursor-pointer"
            >
              <circle
                r="58"
                fill="transparent"
                pointerEvents="all"
                data-map-location-hit={location.locationKey}
                aria-hidden="true"
              />
              <circle r="52" className="open-world-player-map-focus-ring" aria-hidden="true" />
              {focused && <circle r={location.current ? 49 : 42} className="fill-none stroke-accent" strokeWidth="5" strokeDasharray="10 7" aria-hidden="true" />}
              {selected && <circle r={location.current ? 40 : 34} className="fill-none stroke-warning" strokeWidth="5" aria-hidden="true" />}
              <circle
                r={location.current ? 28 : 22}
                className={location.current
                  ? 'fill-accent stroke-accent'
                  : location.knowledge === 'heard'
                    ? 'fill-bg-base stroke-text-muted'
                    : 'fill-bg-surface stroke-accent/70'}
                strokeWidth="6"
                strokeDasharray={location.knowledge === 'heard' ? '8 5' : undefined}
              />
              {location.unlockedFastTravelPointKey && <text y="8" textAnchor="middle" className="fill-current text-[22px] font-bold" aria-hidden="true">↯</text>}
              <text y="-43" textAnchor="middle" className="fill-current text-[28px] font-semibold">{location.title}</text>
            </g>
          })}
        </svg>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-text-muted" aria-label={sfProjectCopy.text("/source_35afdd3212f90c7a27b389bb")}>
          <span><SfProjectMessage id="/source_952303735d057b2700f5f08f" params={{p0: (<i className="mr-1 inline-block h-2 w-2 rounded-full bg-accent" />)}} /></span>
          <span><SfProjectMessage id="/source_518084fa739482893dc4156c" params={{p0: (<i className="mr-1 inline-block h-2 w-2 rounded-full border border-warning" />)}} /></span>
          <span><SfProjectMessage id="/source_325f6014d94af5912086b18f" params={{p0: (<i className="mr-1 inline-block h-2 w-2 rounded-full border border-dashed border-text-muted" />)}} /></span>
          <span><SfProjectMessage id="/source_3fb216b43fc3d93cd8b90e84" /></span>
          <span><SfProjectMessage id="/source_6c914b99e6fd00bc6365eb2e" /></span>
        </div>
      </section>

      <aside
        className="min-w-0 rounded border border-border bg-bg-base p-3"
        aria-label={sfProjectCopy.text("/source_56f76f4944f9e3ec10d4a3c0")}
        aria-live="polite"
        data-selected-location={selectedLocation.locationKey}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <small className="text-text-muted">{selectedRegion.title} · {KNOWLEDGE_LABELS[selectedLocation.knowledge]}</small>
            <h3 className="mt-1 break-words text-sm font-semibold">{selectedLocation.title}</h3>
          </div>
          {selectedLocation.current && <MapPin className="h-4 w-4 shrink-0 text-accent" aria-label={sfProjectCopy.text("/source_6be6c8248ec61181e81c6aaf")} />}
        </div>
        {selectedLocation.kind && <p className="mt-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_eea3ab2078060f6f1f98b072" params={{p0: (KIND_LABELS[selectedLocation.kind])}} /></p>}
        {selectedLocation.description
          ? <p className="mt-2 text-xs leading-5 text-text-muted">{selectedLocation.description}</p>
          : <p className="mt-2 text-xs leading-5 text-text-muted"><SfProjectMessage id="/source_0f7fb55c3e21185245fae98f" /></p>}
        {selectedLocation.earlyArrivalDescription && <p className="mt-2 rounded border border-border px-2 py-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_156348b465afb42445c0c052" params={{p0: (selectedLocation.earlyArrivalDescription)}} /></p>}
        {selectedRegion.theme && <p className="mt-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_bfecf08d94fd6e4b68f7a3bd" params={{p0: (selectedRegion.theme)}} /></p>}
        {selectedRegion.levelBand && <p className="mt-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_913758d3cb746b13e03d04a7" params={{p0: (selectedRegion.levelBand.minimum), p1: (selectedRegion.levelBand.maximum)}} /></p>}
        {selectedLocation.functions && <div className="mt-3 flex flex-wrap gap-1" aria-label={sfProjectCopy.text("/source_224bc8560fb8b2f62aa47532")}>
          {selectedLocation.functions.map(item => <span key={item} className="rounded bg-bg-surface px-2 py-1 text-[9px] text-text-muted">{FUNCTION_LABELS[item]}</span>)}
        </div>}
        {selectedLocation.unlockedFastTravelPointKey && <p className="mt-3 flex items-center gap-1 text-[10px] text-accent"><SfProjectMessage id="/source_477b5c9b2930e6bbf793cff7" params={{p0: (<Zap className="h-3 w-3" aria-hidden="true" />)}} /></p>}

        <div className="mt-4 border-t border-border pt-3" aria-label={sfProjectCopy.text("/source_662ad9638f258d147bcaf6ab")}>
          <strong className="flex items-center gap-1 text-xs"><SfProjectMessage id="/source_5c05dbf8b3ff7b3d7e817f5e" params={{p0: (<Navigation className="h-3 w-3 text-accent" aria-hidden="true" />)}} /></strong>
          <div className="mt-2">
            <LocationActions
              location={selectedLocation}
              busy={travelBusy}
              blockedReason={blockedReason}
              onOrdinary={option => submitTravel('travel', option)}
              onFast={option => submitTravel('fast-travel', option)}
            />
          </div>
          {blockedReason && <div className="mt-2 rounded border border-warning/40 px-2 py-2 text-[10px] text-warning">
            {blockedReason}
            <button type="button" className="ml-2 underline" onClick={() => selectLocation(selectedLocation.locationKey)}><SfProjectMessage3 id="/source_8a7fc48e03c53831380b6b81" /></button>
          </div>}
          {selectedLocation.ordinaryTravelOptions.map(option => <p key={option.actionKey} className="mt-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_026027997f7d60c1572b4637" params={{p0: (<Clock3 className="mr-1 inline h-3 w-3" aria-hidden="true" />), p1: (option.travelMinutes), p2: (RISK_LABELS[option.riskProfile]), p3: (!option.available && ` · ${firstReason(option)}`)}} /></p>)}
          {selectedLocation.fastTravelOption && <p className="mt-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_8099b4a79110596d54806ec8" params={{p0: (selectedLocation.fastTravelOption.travelMinutes == null ? getSfHelperCopy2().text("/source_df407503c54ef8bb593a36f4") : getSfHelperCopy2().text("/source_e235256e9729652257e7e4b7",{p0:(`${(selectedLocation.fastTravelOption.travelMinutes)}`)})), p1: (!selectedLocation.fastTravelOption.available && ` · ${firstReason(selectedLocation.fastTravelOption)}`)}} /></p>}
        </div>
      </aside>
    </div>

    <section className="mt-4" aria-labelledby="text-open-world-map-list-title">
      <div className="flex items-center gap-2 text-xs font-semibold" id="text-open-world-map-list-title"><SfProjectMessage id="/source_f33756187085eae3e9a5b4a3" params={{p0: (<Compass className="h-3 w-3 text-accent" aria-hidden="true" />)}} /></div>
      <p className="mt-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_8348e1119373b5bc49a5d622" /></p>
      <div className="mt-2 grid gap-2 sm:grid-cols-2" aria-label={sfProjectCopy.text("/source_456c0a4dc7538f28458dd143")} role="list">
        {map.listFallback.map(location => {
          const focused = location.locationKey === focusedLocationKey
          const selected = location.locationKey === selectedLocationKey
          return <div
            key={location.locationKey}
            ref={element => {
              if (element) locationItemRefs.current.set(location.locationKey, element)
              else locationItemRefs.current.delete(location.locationKey)
            }}
            role="listitem"
            className={`min-w-0 rounded border bg-bg-base p-2 text-xs ${selected ? 'border-accent/60' : 'border-border'}${focused ? ' ring-1 ring-accent' : ''}`}
            data-task-focused={focused || undefined}
            data-selected={selected || undefined}
            aria-current={location.current ? 'location' : undefined}
            tabIndex={focused ? -1 : undefined}
          >
            <button
              type="button"
              className="flex min-h-11 w-full min-w-0 items-center justify-between gap-2 text-left"
              aria-pressed={selected}
              onClick={() => selectLocation(location.locationKey)}
            >
              <strong className="min-w-0 break-words">{location.current ? <SfProjectMessage2 id="/source_c77c8f31cd8b1faf8c0a945f" params={{p0: (`${(location.title)}`)}} /> : location.title}</strong>
              <small className="shrink-0 text-text-muted">{KNOWLEDGE_LABELS[location.knowledge]}</small>
            </button>
            {focused && <small className="mt-1 block text-accent"><SfProjectMessage id="/source_e046a3b498f27ec5157b3f8a" /></small>}
            {location.description && <p className="mt-1 text-text-muted">{location.description}</p>}
            {location.earlyArrivalDescription && <p className="mt-1 text-text-muted"><SfProjectMessage id="/source_156348b465afb42445c0c052" params={{p0: (location.earlyArrivalDescription)}} /></p>}
            {selected && <div className="mt-2 border-t border-border pt-2">
              <LocationActions
                location={location}
                busy={travelBusy}
                blockedReason={blockedReason}
                onOrdinary={option => submitTravel('travel', option)}
                onFast={option => submitTravel('fast-travel', option)}
              />
            </div>}
          </div>
        })}
      </div>
    </section>

    <section className="mt-4" aria-labelledby="text-open-world-road-list-title">
      <div className="flex items-center gap-2 text-xs font-semibold" id="text-open-world-road-list-title"><SfProjectMessage id="/source_88a101927f6e6f2729f7ccc2" params={{p0: (<Route className="h-3 w-3 text-accent" aria-hidden="true" />)}} /></div>
      <div className="mt-2 space-y-1" aria-label={sfProjectCopy.text("/source_7227caf7108ff18c893c95d3")}>
        {map.routes.map(route => {
          const travel = route.ordinaryTravelOptions[0] ?? null
          return <div key={route.edgeKey} className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded bg-bg-base px-2 py-2 text-[10px] text-text-muted">
            <span className="min-w-0 break-words"><SfProjectMessage id="/source_14aa71937ec3a2a451f2444e" params={{p0: (route.fromTitle), p1: (route.bidirectional ? '↔' : '→'), p2: (route.toTitle), p3: (route.travelMinutes), p4: (RISK_LABELS[route.riskProfile]), p5: (route.open ? getSfHelperCopy2().text("/source_713b8a47386549833ca56a50") : getSfHelperCopy2().text("/source_d82d79ae27071e050942c18d"))}} /></span>
            {travel && <button type="button" className="min-h-9 rounded border border-border px-2 py-1 text-accent" onClick={() => selectLocation(travel.destinationLocationKey)}><SfProjectMessage id="/source_ee8931b0c4e3d66bb76bbdc7" /></button>}
          </div>
        })}
        {!map.routes.length && <p className="text-xs text-text-muted"><SfProjectMessage id="/source_11b508c1236e63cd13ba7abf" /></p>}
      </div>
    </section>

    <section className="mt-4" aria-labelledby="text-open-world-fast-travel-list-title">
      <div className="flex items-center gap-2 text-xs font-semibold" id="text-open-world-fast-travel-list-title"><SfProjectMessage id="/source_f864caeadd7368a5ffac6115" params={{p0: (<Zap className="h-3 w-3 text-accent" aria-hidden="true" />)}} /></div>
      <div className="mt-2 space-y-1" aria-label={sfProjectCopy.text("/source_d9d41a660f90826037989de7")}>
        {map.locations.flatMap(location => location.fastTravelOption ? [
          <div key={location.fastTravelOption.fastTravelPointKey} className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded bg-bg-base px-2 py-2 text-[10px] text-text-muted">
            <span className="min-w-0 break-words">{location.title} · {location.fastTravelOption.travelMinutes == null ? <SfProjectMessage2 id="/source_df407503c54ef8bb593a36f4" /> : <SfProjectMessage2 id="/source_e235256e9729652257e7e4b7" params={{p0: (`${(location.fastTravelOption.travelMinutes)}`)}} />}</span>
            <button type="button" className="min-h-9 rounded border border-border px-2 py-1 text-accent" onClick={() => selectLocation(location.locationKey)}><SfProjectMessage id="/source_98a89029266ef3af3ee6c520" /></button>
          </div>,
        ] : [])}
        {!map.locations.some(location => location.fastTravelOption) && <p className="text-[10px] text-text-muted"><SfProjectMessage id="/source_b99c1cbc234bdf510a1964d7" /></p>}
      </div>
    </section>
  </article>
}
