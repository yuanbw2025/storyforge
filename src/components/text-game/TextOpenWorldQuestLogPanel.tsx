import { useTranslation as usePlayerViewLanguage } from "../../i18n"
import { getProjectCopy as getSfNativeCaptionCopy } from "../../i18n/project-copy-browser"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage5 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage4 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useMemo, useState } from 'react'
import { BookOpenCheck, Clock3, History, MapPin, Pin, ScrollText, ShieldCheck } from 'lucide-react'
import {
  projectTextOpenWorldPlayerQuestLogV1,
  type TextOpenWorldPlayerQuestLogCategoryV1,
  type TextOpenWorldPlayerQuestLogEntryV1,
  type TextOpenWorldPlayerQuestLogStatusV1,
  type TextOpenWorldPlayerQuestLogTrackingFilterV1,
} from '../../lib/open-world/player-quest-log'
import type {
  TextOpenWorldRuntimeQuestPackagingPresentationV1,
  TextOpenWorldRuntimeQuestPackagingSlotV1,
} from '../../lib/open-world/runtime-quest-packaging'
import type { TextOpenWorldRuntimeAIFailureV1 } from '../../lib/open-world/runtime-ai-error'
import type {
  ProductRuntimeEvent,
  TextOpenWorldActionAvailabilityV1,
  TextOpenWorldSessionProjectionV1,
} from '../../lib/types'
import TextOpenWorldQuestPackagingPanel from './TextOpenWorldQuestPackagingPanel'







const CURRENT_STATUSES = new Set<TextOpenWorldPlayerQuestLogStatusV1>([
  'revealed', 'accepted', 'active', 'suspended',
])
const HISTORY_STATUSES = new Set<TextOpenWorldPlayerQuestLogStatusV1>([
  'completed', 'failed', 'expired', 'abandoned', 'withdrawn',
])

type CategoryFilter = 'all' | 'history' | TextOpenWorldPlayerQuestLogCategoryV1
type StatusFilter = 'all' | 'current' | 'history' | TextOpenWorldPlayerQuestLogStatusV1
type DeadlineFilter = 'all' | 'waits' | 'timed-open' | 'timed-expired'

const ACTION_ORDER: Record<string, number> = {
  track: 0,
  untrack: 1,
  'abandon-quest': 2,
}

function statusMatches(status: TextOpenWorldPlayerQuestLogStatusV1, filter: StatusFilter): boolean {
  if (filter === 'all') return true
  if (filter === 'current') return CURRENT_STATUSES.has(status)
  if (filter === 'history') return HISTORY_STATUSES.has(status)
  return status === filter
}

function trackingMatches(
  entry: TextOpenWorldPlayerQuestLogEntryV1,
  filter: TextOpenWorldPlayerQuestLogTrackingFilterV1,
): boolean {
  if (filter === 'all') return true
  if (filter === 'tracked') return entry.tracking != null
  if (filter === 'untracked') return entry.tracking == null
  return entry.tracking === filter
}

function trackingLabel(entry: TextOpenWorldPlayerQuestLogEntryV1): string {
  if (entry.tracking === 'primary') return getSfHelperCopy().text("/source_6438521fb3f9660264d7240e")
  if (entry.tracking === 'pinned') return getSfHelperCopy().text("/source_62ad96a53835843abd015bf6")
  return getSfHelperCopy().text("/source_223314672b200c88c53264e4")
}

function lifecycleCopy(entry: TextOpenWorldPlayerQuestLogEntryV1): string {
  if (entry.status === 'completed') return getSfHelperCopy().text("/source_df912427d54460275fb70e45")
  if (entry.status === 'failed') return getSfHelperCopy().text("/source_cef421e22cc3dda94a2ba185")
  if (entry.status === 'expired') return getSfHelperCopy().text("/source_9ccea59706b923940914e443")
  if (entry.status === 'withdrawn') return getSfHelperCopy().text("/source_3e72c4d01b2710cb3e01e927")
  if (entry.status === 'abandoned') {
    if (entry.lifecycle.reofferWindow === 'open') return getSfHelperCopy().text("/source_e6824cddfebf64a4c1f20f37")
    if (entry.lifecycle.reofferWindow === 'expired') return getSfHelperCopy().text("/source_f0599ca9a306d654f94909a9")
    return getSfHelperCopy().text("/source_d00e5eeeae05a25d3025d438")
  }
  if (entry.lifecycle.abandonment === 'protected') {
    return getSfHelperCopy().text("/source_386b75ddb762e156223d8610")
  }
  if (entry.lifecycle.abandonment === 'restartable') {
    return getSfHelperCopy().text("/source_e036eaeba48ffa740554d332")
  }
  return getSfHelperCopy().text("/source_7cd3ab37f6d6523f06d5ff92")
}

function timeCopy(entry: TextOpenWorldPlayerQuestLogEntryV1): string {
  if (entry.lifecycle.timePolicy === 'waits') return getSfHelperCopy().text("/source_142eb9eaca7856a66bf40c06")
  if (entry.status === 'expired') return getSfHelperCopy().text("/source_6cc5020c6adb9a4ba788d08b")
  return entry.deadline.label ? getSfHelperCopy().text("/source_0c40b2f225d808e5c747b49a",{p0:(`${(entry.deadline.label)}`)}) : getSfHelperCopy().text("/source_0d186c2dec95aa43bbd9e000")
}

function terminalCopy(status: TextOpenWorldPlayerQuestLogStatusV1): string | null {
  if (status === 'failed') return getSfNativeCaptionCopy().text("/source_cfda6add5e092477a83b2669")
  if (status === 'expired') return getSfNativeCaptionCopy().text("/source_ea4a29b8c37ccaf806f8397c")
  if (status === 'abandoned') return getSfNativeCaptionCopy().text("/source_a5017e1a00f4646f1d4feb47")
  if (status === 'withdrawn') return getSfNativeCaptionCopy().text("/source_6249670f5f62b48b6ca30f3c")
  if (status === 'completed') return getSfNativeCaptionCopy().text("/source_34596ab65dba5ff0e8745ae4")
  return null
}

function deadlineMatches(entry: TextOpenWorldPlayerQuestLogEntryV1, filter: DeadlineFilter): boolean {
  if (filter === 'all') return true
  if (filter === 'waits') return entry.lifecycle.timePolicy === 'waits'
  const expired = entry.status === 'expired' || entry.deadline.expired
  return entry.lifecycle.timePolicy === 'timed' && (filter === 'timed-expired' ? expired : !expired)
}

function sourceLabel(entry: TextOpenWorldPlayerQuestLogEntryV1): string {
  return entry.sourceKind === 'release' ? getSfHelperCopy().text("/source_85bda317f067044d75712233") : getSfHelperCopy().text("/source_46d7e681e39376982b2bff27")
}

function entryActions(
  entry: TextOpenWorldPlayerQuestLogEntryV1,
  actions: readonly TextOpenWorldActionAvailabilityV1[],
): TextOpenWorldActionAvailabilityV1[] {
  return actions.filter(action => (
    action.action.actorScope === 'player'
    && action.targetScope === 'quest'
    // Accept/restart/objective/reward Actions belong to their frozen authored
    // scenes. The journal owns only tracking and governed abandonment, so it
    // never becomes an alternate route that skips scene presentation.
    && ['track', 'untrack', 'abandon-quest'].includes(action.action.category)
    && action.validTargetKeys.includes(entry.instanceKey)
  )).sort((left, right) => (
    (ACTION_ORDER[left.action.category] ?? 50) - (ACTION_ORDER[right.action.category] ?? 50)
    || left.action.label.localeCompare(right.action.label)
  ))
}

export interface TextOpenWorldQuestLogPanelProps {
  sessionId: number
  projection: TextOpenWorldSessionProjectionV1
  events: readonly ProductRuntimeEvent[]
  actions: readonly TextOpenWorldActionAvailabilityV1[]
  busy: boolean
  questPackagingSlots?: Readonly<Record<string, TextOpenWorldRuntimeQuestPackagingSlotV1>>
  questPackagingPresentations?: Readonly<Record<string, TextOpenWorldRuntimeQuestPackagingPresentationV1>>
  questPackagingBusyInstanceKey?: string | null
  questPackagingIssue?: {
    questInstanceKey: string
    failure: TextOpenWorldRuntimeAIFailureV1
  } | null
  onGenerateQuestPackaging?(questInstanceKey: string): void
  onExecute(action: TextOpenWorldActionAvailabilityV1, instanceKey: string): void
  onFocusLocation(locationKey: string): void
}

export default function TextOpenWorldQuestLogPanel(props: TextOpenWorldQuestLogPanelProps) {
  const playerViewLocale = usePlayerViewLanguage().lang

 const sfDisplayCopy=useSfDisplayCopy()
const CATEGORY_LABELS: Record<TextOpenWorldPlayerQuestLogCategoryV1, string> = {
  main: sfDisplayCopy.text("/source_6c36146b3baf29f2bd75ec30"),
  significant: sfDisplayCopy.text("/source_48d595aa5da8db6644e79e22"),
  ordinary: sfDisplayCopy.text("/source_7a9f85ec36f47e5ba23c6a0e"),
  random: sfDisplayCopy.text("/source_044b013d4fab4abf157812be"),
}
const STATUS_LABELS: Record<TextOpenWorldPlayerQuestLogStatusV1, string> = {
  revealed: sfDisplayCopy.text("/source_ae47da87f93440fc473b609b"),
  accepted: sfDisplayCopy.text("/source_019d506e3b96ed1df188c17b"),
  active: sfDisplayCopy.text("/source_dc9591e56d502b436c29bdd2"),
  suspended: sfDisplayCopy.text("/source_c5bb8da78675fc78188d42c5"),
  completed: sfDisplayCopy.text("/source_07f50d7f3254b209c25788c1"),
  failed: sfDisplayCopy.text("/source_f76879ee1935a901afbb17e2"),
  expired: sfDisplayCopy.text("/source_2fe0e3339ac4d1bb337b06c5"),
  abandoned: sfDisplayCopy.text("/source_b6719689189554a458cc745a"),
  withdrawn: sfDisplayCopy.text("/source_7c50995dd29c50a32d736c8f"),
}
const OBJECTIVE_STATUS_LABELS = {
  inactive: sfDisplayCopy.text("/source_f6e0d6919f8e55ded60f6a37"),
  active: sfDisplayCopy.text("/source_dc9591e56d502b436c29bdd2"),
  completed: sfDisplayCopy.text("/source_07f50d7f3254b209c25788c1"),
  failed: sfDisplayCopy.text("/source_f9a2dd40318078b2ad027717"),
} as const

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const [category, setCategory] = useState<CategoryFilter>('all')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [tracking, setTracking] = useState<TextOpenWorldPlayerQuestLogTrackingFilterV1>('all')
  const [region, setRegion] = useState('all')
  const [owner, setOwner] = useState('all')
  const [deadline, setDeadline] = useState<DeadlineFilter>('all')
  const [selectedInstanceKey, setSelectedInstanceKey] = useState<string | null>(null)
  // Runtime restore and a few legacy test/adaptation paths can replace the
  // outer store snapshot while retaining a mutable Projection object. This is
  // intentionally recomputed so the journal never displays a stale lifecycle.
  const log = projectTextOpenWorldPlayerQuestLogV1({
    sessionId: props.sessionId,
    projection: props.projection,
    events: props.events,
  }, playerViewLocale)
  const regions = useMemo(() => {
    const byKey = new Map<string, string>()
    log.entries.forEach(entry => entry.regions.forEach(item => byKey.set(item.regionKey, item.title)))
    return [...byKey.entries()].sort((left, right) => left[1].localeCompare(right[1]))
  }, [log.entries])
  const owners = useMemo(() => {
    const byRef = new Map<string, string>()
    log.entries.forEach(entry => {
      if ((entry.owner.kind === 'actor' || entry.owner.kind === 'faction') && entry.owner.key) {
        byRef.set(`${entry.owner.kind}:${entry.owner.key}`, entry.owner.title)
      }
    })
    return [...byRef.entries()].sort((left, right) => left[1].localeCompare(right[1]))
  }, [log.entries])
  const filtered = useMemo(() => log.entries.filter(entry => (
    (category === 'all'
      || category === 'history' && HISTORY_STATUSES.has(entry.status)
      || category !== 'history' && entry.category === category)
    && statusMatches(entry.status, status)
    && trackingMatches(entry, tracking)
    && (region === 'all' || entry.regions.some(item => item.regionKey === region))
    && (owner === 'all' || `${entry.owner.kind}:${entry.owner.key ?? ''}` === owner)
    && deadlineMatches(entry, deadline)
  )), [category, deadline, log.entries, owner, region, status, tracking])
  const selected = filtered.find(entry => entry.instanceKey === selectedInstanceKey) ?? filtered[0] ?? null

  useEffect(() => {
    if (selected?.instanceKey !== selectedInstanceKey) setSelectedInstanceKey(selected?.instanceKey ?? null)
  }, [selected?.instanceKey, selectedInstanceKey])

  const selectCategory = (next: CategoryFilter) => {
    setCategory(next)
    if (next === 'history') setStatus('history')
    setSelectedInstanceKey(null)
  }
  const resetFilters = () => {
    setCategory('all')
    setStatus('all')
    setTracking('all')
    setRegion('all')
    setOwner('all')
    setDeadline('all')
    setSelectedInstanceKey(null)
  }
  const actions = selected ? entryActions(selected, props.actions) : []
  const terminal = selected ? terminalCopy(selected.status) : null

  return <section
    className="min-w-0 space-y-3 overflow-hidden"
    data-testid="text-open-world-quest-log"
    data-open-world-ui-key="overlay.quest-log"
    aria-label={sfProjectCopy.text("/source_325d4c93af0f3029c34ad146")}
  >
    <header className="rounded border border-accent/30 bg-accent/5 p-3" data-testid="text-open-world-quest-hud">
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm font-semibold"><SfProjectMessage id="/source_1d87e5d710ce1dac10d6273b" params={{p0: (<ScrollText className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />)}} /></div>
          <p className="mt-1 text-xs text-text-muted">
            <SfProjectMessage id="/source_769b70933b33e2bc12087ff9" /></p>
        </div>
        <small className="shrink-0 text-text-muted"><SfProjectMessage id="/source_5e47768f36669815a95157a5" params={{p0: (filtered.length), p1: (log.visibleTotal)}} /></small>
      </div>
      <nav className="mt-3 flex min-w-0 flex-wrap gap-2 pb-1" aria-label={sfProjectCopy.text("/source_272c49ad94614c68ecdb32d1")}>
        {([
          ['all', sfDisplayCopy.text("/source_d1be592b3d51d16781c3dee9"), log.visibleTotal],
          ['main', sfDisplayCopy.text("/source_6c36146b3baf29f2bd75ec30"), log.facets.categories.main],
          ['significant', sfDisplayCopy.text("/source_48d595aa5da8db6644e79e22"), log.facets.categories.significant],
          ['ordinary', sfDisplayCopy.text("/source_7a9f85ec36f47e5ba23c6a0e"), log.facets.categories.ordinary],
          ['random', sfDisplayCopy.text("/source_044b013d4fab4abf157812be"), log.facets.categories.random],
          ['history', sfDisplayCopy.text("/source_ed765ef62edc158375a13c2d"), log.facets.statuses.completed + log.facets.statuses.failed
            + log.facets.statuses.expired + log.facets.statuses.abandoned + log.facets.statuses.withdrawn],
        ] as const).map(([key, label, count]) => <button
          key={key}
          type="button"
          aria-pressed={category === key}
          onClick={() => selectCategory(key)}
          className="shrink-0 rounded border border-border bg-bg-surface px-2 py-1 text-xs aria-pressed:border-accent aria-pressed:text-accent"
        >
          {label} <span aria-hidden="true">{count}</span>
        </button>)}
      </nav>
      {category === 'history' && <p className="mt-1 text-[10px] text-text-muted">
        <SfProjectMessage id="/source_2c3b095cf120dbb448471236" /></p>}
      <div className="mt-2 grid min-w-0 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <label className="min-w-0 text-[10px] text-text-muted"><SfProjectMessage id="/source_27c33881747f216373f31f18" params={{p0: (<select
            aria-label={sfProjectCopy.text("/source_87090cbe72e69c0f8e39da1f")}
            value={status}
            onChange={event => { setStatus(event.target.value as StatusFilter); setSelectedInstanceKey(null) }}
            className="mt-1 block w-full min-w-0 rounded border border-border bg-bg-base px-2 py-1 text-xs text-text"
          >
            <option value="all"><SfProjectMessage id="/source_0a379c1e7398fba103b2fa17" /></option>
            <option value="current"><SfProjectMessage id="/source_75db758deaee45a01eb8ad03" /></option>
            <option value="history"><SfProjectMessage4 id="/source_ed765ef62edc158375a13c2d" /></option>
            <option value="revealed"><SfProjectMessage id="/source_ae47da87f93440fc473b609b" /></option>
            <option value="accepted"><SfProjectMessage3 id="/source_019d506e3b96ed1df188c17b" /></option>
            <option value="active"><SfProjectMessage id="/source_dc9591e56d502b436c29bdd2" /></option>
            <option value="suspended"><SfProjectMessage id="/source_c5bb8da78675fc78188d42c5" /></option>
            <option value="completed"><SfProjectMessage4 id="/source_33d8af75535e9295398dd96d" /></option>
            <option value="failed"><SfProjectMessage id="/source_f76879ee1935a901afbb17e2" /></option>
            <option value="expired"><SfProjectMessage id="/source_2fe0e3339ac4d1bb337b06c5" /></option>
            <option value="abandoned"><SfProjectMessage id="/source_b6719689189554a458cc745a" /></option>
            <option value="withdrawn"><SfProjectMessage3 id="/source_7c50995dd29c50a32d736c8f" /></option>
          </select>)}} /></label>
        <label className="min-w-0 text-[10px] text-text-muted"><SfProjectMessage id="/source_9aac360c017b02a362a964b1" params={{p0: (<select
            aria-label={sfProjectCopy.text("/source_1d05552b2b8cc2929a007605")}
            value={deadline}
            onChange={event => { setDeadline(event.target.value as DeadlineFilter); setSelectedInstanceKey(null) }}
            className="mt-1 block w-full min-w-0 rounded border border-border bg-bg-base px-2 py-1 text-xs text-text"
          >
            <option value="all"><SfProjectMessage id="/source_f3aeb016f827f644a7392726" /></option>
            <option value="waits"><SfProjectMessage id="/source_667561eac38ae3f86d4382ec" /></option>
            <option value="timed-open"><SfProjectMessage id="/source_26755c3c93a4f84e9c08754f" /></option>
            <option value="timed-expired"><SfProjectMessage id="/source_b9d8853e0ce7e6ea079c61e6" /></option>
          </select>)}} /></label>
        <label className="min-w-0 text-[10px] text-text-muted"><SfProjectMessage id="/source_7898f0370bc3eb9ee431ebee" params={{p0: (<select
            aria-label={sfProjectCopy.text("/source_a3c91bd4c16f1372c4f08722")}
            value={owner}
            onChange={event => { setOwner(event.target.value); setSelectedInstanceKey(null) }}
            className="mt-1 block w-full min-w-0 rounded border border-border bg-bg-base px-2 py-1 text-xs text-text"
          >
            <option value="all"><SfProjectMessage id="/source_85bb7ea20d60b84913896b34" /></option>
            {owners.map(([key, title]) => <option key={key} value={key}>{title}</option>)}
          </select>)}} /></label>
        <label className="min-w-0 text-[10px] text-text-muted"><SfProjectMessage id="/source_2cb71f123e1e3dcbd39a0a80" params={{p0: (<select
            aria-label={sfProjectCopy.text("/source_555319c69cdbcdb7c29f2c13")}
            value={tracking}
            onChange={event => { setTracking(event.target.value as TextOpenWorldPlayerQuestLogTrackingFilterV1); setSelectedInstanceKey(null) }}
            className="mt-1 block w-full min-w-0 rounded border border-border bg-bg-base px-2 py-1 text-xs text-text"
          >
            <option value="all"><SfProjectMessage id="/source_4abef0a5b431037d66df6610" /></option>
            <option value="tracked"><SfProjectMessage id="/source_297afb32a24522525735175f" /></option>
            <option value="primary"><SfProjectMessage id="/source_6438521fb3f9660264d7240e" /></option>
            <option value="pinned"><SfProjectMessage id="/source_62ad96a53835843abd015bf6" /></option>
            <option value="untracked"><SfProjectMessage id="/source_223314672b200c88c53264e4" /></option>
          </select>)}} /></label>
        <label className="min-w-0 text-[10px] text-text-muted"><SfProjectMessage id="/source_3ae27fec6b868613b94ae6c2" params={{p0: (<select
            aria-label={sfProjectCopy.text("/source_6d92f1a405f9ba735fe3ac86")}
            value={region}
            onChange={event => { setRegion(event.target.value); setSelectedInstanceKey(null) }}
            className="mt-1 block w-full min-w-0 rounded border border-border bg-bg-base px-2 py-1 text-xs text-text"
          >
            <option value="all"><SfProjectMessage id="/source_f7b65848b4d23012a6ce86f8" /></option>
            {regions.map(([key, title]) => <option key={key} value={key}>{title}</option>)}
          </select>)}} /></label>
      </div>
    </header>

    <div className="grid min-w-0 items-start gap-3 lg:grid-cols-[minmax(15rem,0.9fr)_minmax(0,1.6fr)]">
      <div className="min-w-0 space-y-2" role="list" aria-label={sfProjectCopy.text("/source_e9750cfd65527eca93f3433e")}>
        {filtered.map(entry => <div
          key={entry.instanceKey}
          role="listitem"
          data-quest-instance={entry.instanceKey}
          data-quest-category={entry.category}
          data-quest-status={entry.status}
          data-quest-tracking={entry.tracking ?? 'untracked'}
        >
          <button
            type="button"
            aria-current={entry.instanceKey === selected?.instanceKey || undefined}
            onClick={() => setSelectedInstanceKey(entry.instanceKey)}
            className="block w-full min-w-0 rounded border border-border bg-bg-surface p-3 text-left text-xs aria-[current=true]:border-accent aria-[current=true]:bg-accent/5"
          >
          <span className="flex min-w-0 flex-wrap items-center justify-between gap-2">
            <strong className="min-w-0 break-words">{entry.title}</strong>
            <span className="shrink-0 text-text-muted">{STATUS_LABELS[entry.status]}</span>
          </span>
          <span className="mt-1 flex min-w-0 flex-wrap gap-x-2 gap-y-1 text-[10px] text-text-muted">
            <span>{CATEGORY_LABELS[entry.category]}</span>
            <span>{trackingLabel(entry)}</span>
            <span>{entry.owner.title}</span>
            <span>{sourceLabel(entry)}</span>
            {entry.deadline.label && <span className={entry.deadline.expired ? 'text-danger' : 'text-warning'}>{entry.deadline.label}</span>}
          </span>
          {entry.currentStage && <span className="mt-1 block truncate text-text-muted"><SfProjectMessage id="/source_5240ac5d941950e9fc3cabfc" params={{p0: (entry.currentStage.title)}} /></span>}
          </button>
        </div>)}
        {!filtered.length && <div className="rounded border border-border bg-bg-surface p-4 text-xs text-text-muted">
          <p><SfProjectMessage id="/source_8230c3056180e5d7beb2429d" /></p>
          <button type="button" onClick={resetFilters} className="mt-2 rounded border border-border px-2 py-1 text-accent">
            <SfProjectMessage id="/source_657d9cbf45ec9e6a87298c93" /></button>
        </div>}
      </div>

      {selected && <article
        className="min-w-0 overflow-hidden rounded border border-border bg-bg-surface p-4"
        data-testid="text-open-world-quest-detail"
        data-quest-instance={selected.instanceKey}
      >
        <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <span className="flex flex-wrap gap-2 text-[10px]">
              <span className="rounded bg-accent/10 px-2 py-1 text-accent">{CATEGORY_LABELS[selected.category]}</span>
              <span className="rounded bg-bg-base px-2 py-1 text-text-muted">{STATUS_LABELS[selected.status]}</span>
              <span className="rounded bg-bg-base px-2 py-1 text-text-muted">{trackingLabel(selected)}</span>
              <span className="rounded bg-bg-base px-2 py-1 text-text-muted"><SfProjectMessage3 id="/source_4adccd598c048015c0275a23" params={{p0: (selected.owner.title)}} /></span>
              <span className="rounded bg-bg-base px-2 py-1 text-text-muted">{sourceLabel(selected)}</span>
            </span>
            <h2 className="mt-2 break-words text-base font-semibold">{selected.title}</h2>
          </div>
          {selected.tracking && <Pin className="h-4 w-4 shrink-0 text-accent" aria-label={trackingLabel(selected)} />}
        </div>
        <p className="mt-2 break-words text-xs text-text-muted">{selected.description}</p>

        {props.questPackagingSlots?.[selected.instanceKey] && <TextOpenWorldQuestPackagingPanel
          slot={props.questPackagingSlots[selected.instanceKey]}
          presentation={props.questPackagingPresentations?.[selected.instanceKey] ?? null}
          completed={selected.status === 'completed'}
          busy={props.questPackagingBusyInstanceKey === selected.instanceKey}
          issue={props.questPackagingIssue?.questInstanceKey === selected.instanceKey
            ? props.questPackagingIssue.failure
            : null}
          onGenerate={props.onGenerateQuestPackaging ?? (() => undefined)}
        />}

        {!!selected.knownFacts.length && <section className="mt-3 min-w-0" aria-label={sfProjectCopy.text("/source_eda266fc6872f385b6adc469")}>
          <h3 className="flex items-center gap-2 text-sm font-semibold"><SfProjectMessage id="/source_1bd8eafda469d32ef6c3ed78" params={{p0: (<BookOpenCheck className="h-4 w-4 text-accent" aria-hidden="true" />)}} /></h3>
          <div className="mt-2 space-y-2">
            {selected.knownFacts.map(fact => <div key={fact.knowledgeKey} className="min-w-0 rounded bg-bg-base p-2 text-xs">
              <span className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                <strong className="break-words">{fact.title}</strong>
                <small className={fact.visibility === 'rumor' ? 'text-warning' : 'text-accent'}>
                  {fact.visibility === 'rumor' ? <SfProjectMessage3 id="/source_872aef50f8fb01cf07855264" /> : <SfProjectMessage3 id="/source_d91004e5dddcc3c956e39b25" />}
                </small>
              </span>
              <p className="mt-1 break-words text-text-muted">{fact.content}</p>
            </div>)}
          </div>
        </section>}

        <section className="mt-3 grid min-w-0 gap-2 sm:grid-cols-2" aria-label={sfProjectCopy.text("/source_6dae8c8c0ece1ffe0a129089")}>
          <div className="min-w-0 rounded bg-bg-base p-2 text-xs">
            <span className="flex items-center gap-1 font-semibold"><SfProjectMessage id="/source_8dd41b636df1936990f4d594" params={{p0: (<ShieldCheck className="h-3.5 w-3.5 text-accent" aria-hidden="true" />)}} /></span>
            <p className="mt-1 break-words text-text-muted">{lifecycleCopy(selected)}</p>
          </div>
          <div className="min-w-0 rounded bg-bg-base p-2 text-xs">
            <span className="flex items-center gap-1 font-semibold"><SfProjectMessage id="/source_4b3b7bbde75ea63254fdb345" params={{p0: (<Clock3 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />)}} /></span>
            <p className="mt-1 break-words text-text-muted"><SfProjectMessage id="/source_37070866cca5322f4fbc6938" params={{p0: (timeCopy(selected)), p1: (selected.lifecycle.estimatedMinutes)}} /></p>
          </div>
        </section>
        {terminal && <p className="mt-3 rounded border border-border bg-bg-base p-2 text-xs" data-testid="text-open-world-quest-terminal-copy">
          {terminal}
        </p>}

        <section className="mt-4 min-w-0" aria-label={sfProjectCopy.text("/source_b341b84a73883bda780f79eb")}>
          <h3 className="text-sm font-semibold"><SfProjectMessage id="/source_b341b84a73883bda780f79eb" /></h3>
          <div className="mt-2 space-y-2">
            {selected.stages.map(stage => <div
              key={stage.stageKey}
              className="min-w-0 rounded border border-border/70 bg-bg-base p-2 text-xs"
              data-stage-position={stage.position}
            >
              <span className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                <strong className="break-words">{stage.title}</strong>
                <small className={stage.position === 'current' ? 'text-accent' : 'text-text-muted'}>
                  {stage.position === 'current' ? <SfProjectMessage5 id="/source_30b7a5d7edaaa1caa9f2f990" /> : <SfProjectMessage2 id="/source_977ca397e931158d10141325" />}
                </small>
              </span>
              <div className="mt-1 space-y-1">
                {stage.objectives.map(objective => <div key={objective.objectiveKey} className="min-w-0 rounded px-1 py-1 text-text-muted">
                  <span className="flex min-w-0 flex-wrap justify-between gap-2">
                    <span className="min-w-0 break-words">{objective.required ? '' : <SfProjectMessage2 id="/source_71c10bdab9442cc92f4f8b8d" />}{objective.title}</span>
                    <span className="shrink-0">{OBJECTIVE_STATUS_LABELS[objective.status]}</span>
                  </span>
                  {!!objective.locations.length && <div className="mt-1 flex min-w-0 flex-wrap gap-1">
                    {objective.locations.map(location => <button
                      key={location.locationKey}
                      type="button"
                      disabled={props.busy}
                      onClick={() => props.onFocusLocation(location.mapFocus.locationKey)}
                      className="max-w-full rounded border border-accent/40 px-2 py-1 text-[10px] text-accent disabled:opacity-40"
                      aria-label={sfProjectCopy2.text("/source_596aa99b03bc94a00f4923a3", {p0: (`${(location.title)}`)})}
                    >
                      <MapPin className="mr-1 inline h-3 w-3" aria-hidden="true" />
                      <span className="break-words">{location.title}</span>
                    </button>)}
                  </div>}
                </div>)}
                {!stage.objectives.length && <p className="text-text-muted"><SfProjectMessage id="/source_9b79695f576b6b4f89565d9a" /></p>}
              </div>
            </div>)}
            {!selected.stages.length && <p className="rounded bg-bg-base p-2 text-xs text-text-muted">
              <SfProjectMessage id="/source_8aaf6bd15cc58b1149e7e8e0" /></p>}
          </div>
        </section>

        {!!selected.locations.length && <section className="mt-4 min-w-0" aria-label={sfProjectCopy.text("/source_51034018165f9e79d6c3c5e9")}>
          <h3 className="text-sm font-semibold"><SfProjectMessage id="/source_16e79eb75ab3283ecba05cd6" /></h3>
          <div className="mt-2 flex min-w-0 flex-wrap gap-2">
            {selected.locations.map(location => <button
              key={location.locationKey}
              type="button"
              disabled={props.busy}
              onClick={() => props.onFocusLocation(location.mapFocus.locationKey)}
              className="max-w-full rounded border border-border bg-bg-base px-2 py-1 text-left text-xs disabled:opacity-40"
              aria-label={sfProjectCopy2.text("/source_596aa99b03bc94a00f4923a3", {p0: (`${(location.title)}`)})}
            >
              <MapPin className="mr-1 inline h-3 w-3 text-accent" aria-hidden="true" />
              <span className="break-words">{location.regionTitle} · {location.title}</span>
              {location.current && <small className="ml-1 text-accent"><SfProjectMessage id="/source_6be6c8248ec61181e81c6aaf" /></small>}
            </button>)}
          </div>
        </section>}

        <section className="mt-4 min-w-0" aria-label={sfProjectCopy.text("/source_d14cbccb136c257006efc369")}>
          <h3 className="text-sm font-semibold"><SfProjectMessage id="/source_d14cbccb136c257006efc369" /></h3>
          <div className="mt-1 rounded bg-bg-base p-2 text-xs text-text-muted">
            {!selected.reward.configured && <p><SfProjectMessage id="/source_2fda6c57a4726bdb52c7e4ce" /></p>}
            {selected.reward.configured && <>
              {selected.reward.title && <strong className="text-text">{selected.reward.title}</strong>}
              {!!selected.reward.preview.lines.length && <ul className="mt-1 list-inside list-disc">
                {selected.reward.preview.lines.map((line, index) => <li key={`${index}:${line}`}>{line}</li>)}
              </ul>}
              {(selected.reward.preview.mode === 'random-hidden'
                || selected.reward.preview.mode === 'fixed-preview-and-random-hidden') && <p className="mt-1">
                <SfProjectMessage id="/source_b8a1e715d5689eb7d2789c54" /></p>}
              {selected.reward.claimed
                ? <p className="mt-1 text-text-muted"><SfProjectMessage id="/source_ba59554fad0edd036e43a122" /></p>
                : selected.reward.claimable
                  ? <p className="mt-1 text-accent"><SfProjectMessage id="/source_c186fe9a11186bea687571e1" /></p>
                  : <p className="mt-1"><SfProjectMessage id="/source_892451bac1f9312a7214c52b" /></p>}
            </>}
          </div>
        </section>

        {!!actions.length && <section className="mt-4 min-w-0" aria-label={sfProjectCopy.text("/source_21a07234feb3b6eb867a36dc")}>
          <h3 className="text-sm font-semibold"><SfProjectMessage id="/source_71c5f2bd9da273e8e79ad3b5" /></h3>
          <div className="mt-2 flex min-w-0 flex-wrap gap-2">
            {actions.map(action => <button
              key={action.action.key}
              type="button"
              disabled={props.busy || !action.available}
              onClick={() => action.available && props.onExecute(action, selected.instanceKey)}
              className="max-w-full rounded border border-accent/40 px-2 py-1 text-xs text-accent disabled:border-border disabled:text-text-muted"
              title={!action.available ? action.unavailableReasons.map(reason => reason.message).join('；') : undefined}
              data-action-category={action.action.category}
            >
              <span className="break-words">{action.action.label}</span>
            </button>)}
          </div>
          {actions.some(action => !action.available) && <div className="mt-2 space-y-1 text-[10px] text-text-muted">
            {actions.filter(action => !action.available).map(action => <p key={action.action.key}>
              {action.action.label}：{action.unavailableReasons.map(reason => reason.message).join('；')}
            </p>)}
          </div>}
        </section>}
        {selected.lifecycle.abandonment === 'protected' && <small className="mt-3 block text-text-muted">
          <SfProjectMessage id="/source_452ec0b183ae053e5e9fc4a1" /></small>}

        <section className="mt-4 min-w-0" aria-label={sfProjectCopy.text("/source_be1df01cb458463dbb93d0d2")}>
          <h3 className="flex items-center gap-2 text-sm font-semibold"><SfProjectMessage id="/source_bc4d31ebc397c83aa9bf643d" params={{p0: (<History className="h-4 w-4 text-accent" aria-hidden="true" />)}} /></h3>
          {log.historyStatus === 'awaiting-events' && <p className="mt-2 rounded bg-bg-base p-2 text-xs text-warning" role="status">
            <SfProjectMessage id="/source_99573933851d5c863e9a3b76" /></p>}
          {log.historyStatus === 'ready' && <div className="mt-2 space-y-1">
            {selected.history.slice().reverse().map((entry, index) => <p
              key={`${entry.sequence}:${entry.kind}:${index}`}
              className="min-w-0 break-words rounded bg-bg-base px-2 py-1 text-[10px] text-text-muted"
              data-quest-history-kind={entry.kind}
            >
              <strong className="text-text">#{entry.sequence}</strong> {entry.summary}
            </p>)}
            {!selected.history.length && <p className="rounded bg-bg-base p-2 text-xs text-text-muted"><SfProjectMessage id="/source_6ec244a99c450365dab2d8ff" /></p>}
          </div>}
        </section>
      </article>}
    </div>
  </section>
}
