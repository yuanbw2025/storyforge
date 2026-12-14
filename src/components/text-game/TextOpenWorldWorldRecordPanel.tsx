import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import {
  TEXT_OPEN_WORLD_PLAYER_WORLD_RECORD_TABS_V1,
  type TextOpenWorldPlayerWorldRecordEncyclopediaCategoryV1,
  type TextOpenWorldPlayerWorldRecordProjectionV1,
  type TextOpenWorldPlayerWorldRecordTabV1,
} from '../../lib/open-world/player-world-record'



const ATTITUDE_CLASSES = {
  bad: 'border-red-500/30 bg-red-500/5 text-red-700 dark:text-red-300',
  neutral: 'border-border bg-bg-base text-text-muted',
  good: 'border-emerald-500/30 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300',
} as const

function EmptyState({ children }: { children: ReactNode }) {
  return <p className="rounded border border-dashed border-border bg-bg-base/60 px-3 py-5 text-center text-xs text-text-muted">{children}</p>
}

export default function TextOpenWorldWorldRecordPanel(props: {
  sessionKey: number | string
  projection: TextOpenWorldPlayerWorldRecordProjectionV1
  onFocusLocation(locationKey: string): void
}) {
 const sfDisplayCopy=useSfDisplayCopy()
const TAB_LABELS: Record<TextOpenWorldPlayerWorldRecordTabV1, string> = {
  relationships: sfDisplayCopy.text('/source_e29c6b2a2801e659afab62a6'),
  encyclopedia: sfDisplayCopy.text("/source_0062b9767b551b0be4c5a0a5"),
  rumors: sfDisplayCopy.text("/source_872aef50f8fb01cf07855264"),
  history: sfDisplayCopy.text("/source_275feed2c12bdf9a99dc1a53"),
  achievements: sfDisplayCopy.text("/source_100ce3f2ec074c8328e9b438"),
}

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const [activeTab, setActiveTab] = useState<TextOpenWorldPlayerWorldRecordTabV1>('relationships')
  const [encyclopediaCategory, setEncyclopediaCategory] = useState<'all' | TextOpenWorldPlayerWorldRecordEncyclopediaCategoryV1>('all')
  const [encyclopediaQuery, setEncyclopediaQuery] = useState('')
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

  useEffect(() => {
    setActiveTab('relationships')
    setEncyclopediaCategory('all')
    setEncyclopediaQuery('')
  }, [props.sessionKey])

  const filteredEncyclopediaEntries = useMemo(() => {
    const query = encyclopediaQuery.trim().toLocaleLowerCase()
    return props.projection.encyclopedia.entries.filter(entry => (
      (encyclopediaCategory === 'all' || entry.category === encyclopediaCategory)
        && (!query || `${entry.title}\n${entry.summary}\n${entry.details.join('\n')}`.toLocaleLowerCase().includes(query))
    ))
  }, [encyclopediaCategory, encyclopediaQuery, props.projection.encyclopedia.entries])

  const moveTabFocus = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TEXT_OPEN_WORLD_PLAYER_WORLD_RECORD_TABS_V1.length
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TEXT_OPEN_WORLD_PLAYER_WORLD_RECORD_TABS_V1.length) % TEXT_OPEN_WORLD_PLAYER_WORLD_RECORD_TABS_V1.length
    if (event.key === 'Home') nextIndex = 0
    if (event.key === 'End') nextIndex = TEXT_OPEN_WORLD_PLAYER_WORLD_RECORD_TABS_V1.length - 1
    if (nextIndex == null) return
    event.preventDefault()
    const nextTab = TEXT_OPEN_WORLD_PLAYER_WORLD_RECORD_TABS_V1[nextIndex]
    setActiveTab(nextTab)
    tabRefs.current[nextIndex]?.focus()
  }

  return <article
    className="rounded border border-border bg-bg-surface p-4"
    data-testid="text-open-world-world-record-panel"
  >
    <div className="mb-3">
      <h2 className="text-sm font-semibold"><SfProjectMessage id="/source_a55224c98a97b8eb3ff4cf05" /></h2>
      <p className="mt-1 text-[11px] text-text-muted"><SfProjectMessage id="/source_09e7830e16660974861eaad0" /></p>
    </div>

    <div
      role="tablist"
      aria-label={sfProjectCopy.text("/source_14f1bc0bdf704a4494e30372")}
      className="grid grid-cols-3 gap-1 rounded bg-bg-base p-1 sm:grid-cols-5"
    >
      {TEXT_OPEN_WORLD_PLAYER_WORLD_RECORD_TABS_V1.map((tab, index) => <button
        key={tab}
        ref={node => { tabRefs.current[index] = node }}
        id={`text-open-world-world-record-tab-${tab}`}
        type="button"
        role="tab"
        aria-selected={activeTab === tab}
        aria-controls={`text-open-world-world-record-panel-${tab}`}
        data-open-world-ui-key={tab === 'relationships' ? 'overlay.relationships' : undefined}
        tabIndex={activeTab === tab ? 0 : -1}
        onClick={() => setActiveTab(tab)}
        onKeyDown={event => moveTabFocus(event, index)}
        className={`rounded px-2 py-2 text-xs transition-colors ${activeTab === tab ? 'bg-accent text-white' : 'text-text-muted hover:bg-bg-surface hover:text-text-primary'}`}
      >{TAB_LABELS[tab]}</button>)}
    </div>

    {activeTab === 'relationships' && <section
      id="text-open-world-world-record-panel-relationships"
      role="tabpanel"
      aria-labelledby="text-open-world-world-record-tab-relationships"
      data-testid="text-open-world-relationships"
      className="mt-4 space-y-4"
    >
      <div className="rounded border border-border bg-bg-base p-3">
        <div className="flex items-center justify-between gap-3 text-xs">
          <strong><SfProjectMessage id="/source_5a9d00ebb4a37ef520ee656f" /></strong>
          <span>{props.projection.relationships.morality.value}</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded bg-border" aria-hidden="true">
          <div
            className="h-full rounded bg-accent"
            style={{ width: `${Math.max(0, Math.min(100, ((props.projection.relationships.morality.value - props.projection.relationships.morality.minimum) / Math.max(1, props.projection.relationships.morality.maximum - props.projection.relationships.morality.minimum)) * 100))}%` }}
          />
        </div>
        <p className="mt-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_c5e6a4617f4ce299b417586f" params={{p0: (props.projection.relationships.morality.minimum), p1: (props.projection.relationships.morality.maximum)}} /></p>
      </div>

      <div>
        <h3 className="mb-2 text-xs font-semibold"><SfProjectMessage id="/source_f4e1e2aea201f0d073343667" /></h3>
        {props.projection.relationships.factions.length ? <ul className="space-y-1">
          {props.projection.relationships.factions.map(faction => <li key={faction.uiId} className="flex items-center justify-between gap-3 rounded bg-bg-base px-3 py-2 text-xs">
            <span>{faction.title}</span><strong><SfProjectMessage id="/source_bd44c0027df6fdf06c32a708" params={{p0: (faction.affinity)}} /></strong>
          </li>)}
        </ul> : <EmptyState><SfProjectMessage id="/source_3abeb17925f01493550b8ed9" /></EmptyState>}
      </div>

      <div>
        <h3 className="mb-2 text-xs font-semibold"><SfProjectMessage2 id="/source_f0b22db4e2d8ac1767331e0c" /></h3>
        {props.projection.relationships.actors.length ? <ul className="space-y-2">
          {props.projection.relationships.actors.map(actor => <li key={actor.uiId} className="rounded border border-border p-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong>{actor.name}</strong>
              <span className={`rounded border px-2 py-0.5 text-[10px] ${ATTITUDE_CLASSES[actor.attitude]}`}>{actor.attitudeLabel}</span>
            </div>
            <p className="mt-2 text-text-muted"><SfProjectMessage id="/source_f903ca5584653f219cfac451" params={{p0: (actor.greetingTone)}} /></p>
            {actor.factionTitle && <p className="mt-1 text-[11px] text-text-muted"><SfProjectMessage id="/source_9264914e70860c3cc3eb123b" params={{p0: (actor.factionTitle)}} /></p>}
            {!!actor.contextLabels.length && <p className="mt-1 text-[11px] text-text-muted">{actor.contextLabels.join(' · ')}</p>}
            {!!actor.knownReasonLabels.length && <p className="mt-1 text-[11px] text-text-muted"><SfProjectMessage id="/source_b3971c0dd8be99714c8fe23f" params={{p0: (actor.knownReasonLabels.join('、'))}} /></p>}
            <p className="mt-1 text-[11px] text-text-muted">{actor.optionalInteractionSummary}{actor.tradeSummary ? ` · ${actor.tradeSummary}` : ''}</p>
          </li>)}
        </ul> : <EmptyState><SfProjectMessage id="/source_b33b2c33ba13490b6d97e888" /></EmptyState>}
      </div>

      <div>
        <h3 className="mb-2 text-xs font-semibold"><SfProjectMessage id="/source_7a5ed8170da27967b8ac121a" /></h3>
        {props.projection.relationships.recentChanges.length ? <ol className="space-y-2">
          {props.projection.relationships.recentChanges.map(change => <li key={change.uiId} className="rounded bg-bg-base p-3 text-xs">
            <div className="flex flex-wrap justify-between gap-2"><strong>{change.title}</strong>{change.timeLabel && <span className="text-[10px] text-text-muted">{change.timeLabel}</span>}</div>
            {change.detail && <p className="mt-1 text-text-muted">{change.detail}</p>}
          </li>)}
        </ol> : <EmptyState><SfProjectMessage id="/source_ecf4a91e732a230742f0f017" /></EmptyState>}
      </div>
    </section>}

    {activeTab === 'encyclopedia' && <section
      id="text-open-world-world-record-panel-encyclopedia"
      role="tabpanel"
      aria-labelledby="text-open-world-world-record-tab-encyclopedia"
      className="mt-4 space-y-3"
    >
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_10rem]">
        <label className="text-[11px] text-text-muted"><SfProjectMessage id="/source_6861bafb31f5444e9c18dead" params={{p0: (<input
            type="search"
            value={encyclopediaQuery}
            onChange={event => setEncyclopediaQuery(event.target.value)}
            placeholder={sfProjectCopy.text("/source_5c90d6011cebb95c45e71661")}
            className="mt-1 w-full rounded border border-border bg-bg-base px-2 py-2 text-xs text-text-primary"
          />)}} /></label>
        <label className="text-[11px] text-text-muted"><SfProjectMessage id="/source_1040a61562edce1b47d7c76b" params={{p0: (<select
            value={encyclopediaCategory}
            onChange={event => setEncyclopediaCategory(event.target.value as typeof encyclopediaCategory)}
            className="mt-1 w-full rounded border border-border bg-bg-base px-2 py-2 text-xs text-text-primary"
          >
            <option value="all"><SfProjectMessage2 id="/source_d1be592b3d51d16781c3dee9" /></option>
            {props.projection.encyclopedia.categories.map(category => <option key={category.kind} value={category.kind}>{category.label}（{category.count}）</option>)}
          </select>)}} /></label>
      </div>
      {filteredEncyclopediaEntries.length ? <ul className="grid gap-2 lg:grid-cols-2">
        {filteredEncyclopediaEntries.map(entry => <li key={entry.uiId} className="rounded border border-border p-3 text-xs">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div><span className="text-[10px] text-text-muted">{entry.categoryLabel}</span><h3 className="font-semibold">{entry.title}</h3></div>
            <span className="rounded bg-bg-base px-2 py-1 text-[10px] text-text-muted">{entry.certaintyLabel}</span>
          </div>
          <p className="mt-2 text-text-muted">{entry.summary}</p>
          {entry.details.map((detail, index) => <p key={`${entry.uiId}-detail-${index}`} className="mt-1 text-[11px] text-text-muted">{detail}</p>)}
          {entry.mapFocus && <button
            type="button"
            onClick={() => props.onFocusLocation(entry.mapFocus!.locationKey)}
            className="mt-3 rounded border border-border px-2 py-1 text-[11px] hover:border-accent hover:text-accent"
          ><SfProjectMessage id="/source_48ac3b45dddd86094ce576e4" /></button>}
        </li>)}
      </ul> : <EmptyState>{props.projection.encyclopedia.entries.length ? sfProjectCopy2.text("/source_54cd1c05d94258caddf94e48") : sfProjectCopy2.text("/source_ee9e85d05d69fe8750cb2d79")}</EmptyState>}
    </section>}

    {activeTab === 'rumors' && <section
      id="text-open-world-world-record-panel-rumors"
      role="tabpanel"
      aria-labelledby="text-open-world-world-record-tab-rumors"
      className="mt-4"
    >
      {props.projection.rumors.entries.length ? <ul className="space-y-2">
        {props.projection.rumors.entries.map(rumor => <li key={rumor.uiId} className="rounded border border-border p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong><SfProjectMessage id="/source_4d8d30629c22fd22afd794d9" /></strong>
            <span className="rounded bg-bg-base px-2 py-1 text-[10px]"><SfProjectMessage id="/source_5b6732f1603f0a10ec8cb4e4" params={{p0: (rumor.reliabilityLabel)}} /></span>
          </div>
          <p className="mt-2">{rumor.text}</p>
          <p className="mt-2 text-[11px] text-text-muted">{rumor.relatedFactStatusLabel}</p>
          {(rumor.heardAtLabel || rumor.regionTitle) && <p className="mt-1 text-[10px] text-text-muted">{[rumor.heardAtLabel, rumor.regionTitle].filter(Boolean).join(' · ')}</p>}
        </li>)}
      </ul> : <EmptyState><SfProjectMessage id="/source_8432fc5954336b12cb91dc3c" /></EmptyState>}
    </section>}

    {activeTab === 'history' && <section
      id="text-open-world-world-record-panel-history"
      role="tabpanel"
      aria-labelledby="text-open-world-world-record-tab-history"
      className="mt-4 space-y-4"
    >
      {props.projection.history.status === 'awaiting-events' && <p className="rounded border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs" role="status"><SfProjectMessage id="/source_d1b596cf36f203fc97163956" /></p>}
      <div>
        <h3 className="mb-2 text-xs font-semibold"><SfProjectMessage id="/source_d874ef32f947fbb946d4a027" /></h3>
        {props.projection.history.eventEntries.length ? <ol className="space-y-2">
          {props.projection.history.eventEntries.map(entry => <li key={entry.uiId} className="rounded border border-border p-3 text-xs">
            <div className="flex flex-wrap items-start justify-between gap-2"><div><span className="text-[10px] text-text-muted">{entry.categoryLabel} · {entry.originLabel}</span><h4 className="font-semibold">{entry.headline}</h4></div>{entry.timeLabel && <span className="text-[10px] text-text-muted">{entry.timeLabel}</span>}</div>
            {entry.details.map((detail, index) => <p key={`${entry.uiId}-detail-${index}`} className="mt-1 text-text-muted">{detail}</p>)}
          </li>)}
        </ol> : <EmptyState>{props.projection.history.status === 'awaiting-events' ? sfProjectCopy2.text("/source_74c163803fbee233d1b9e582") : sfProjectCopy2.text("/source_fb2a8d52a85b77fc41b2c9f2")}</EmptyState>}
      </div>
      <div>
        <h3 className="mb-2 text-xs font-semibold"><SfProjectMessage id="/source_f25b755315b956f8b5579aa4" /></h3>
        {props.projection.history.knowledgeEntries.length ? <ol className="space-y-2">
          {props.projection.history.knowledgeEntries.map(entry => <li key={entry.uiId} className="rounded bg-bg-base p-3 text-xs">
            <div className="flex flex-wrap items-start justify-between gap-2"><div><span className="text-[10px] text-text-muted">{entry.kindLabel}</span><h4 className="font-semibold">{entry.headline}</h4></div><span className="text-[10px] text-text-muted">{entry.timeLabel}</span></div>
            {entry.details.map((detail, index) => <p key={`${entry.uiId}-detail-${index}`} className="mt-1 text-text-muted">{detail}</p>)}
            {entry.regionTitle && <p className="mt-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_64940e5de8c81ac400473ef1" params={{p0: (entry.regionTitle)}} /></p>}
          </li>)}
        </ol> : <EmptyState><SfProjectMessage id="/source_16a316c2b6d75fb72e5ef236" /></EmptyState>}
      </div>
    </section>}

    {activeTab === 'achievements' && <section
      id="text-open-world-world-record-panel-achievements"
      role="tabpanel"
      aria-labelledby="text-open-world-world-record-tab-achievements"
      className="mt-4 space-y-3"
    >
      <div className="rounded bg-bg-base p-3 text-xs">
        <strong><SfProjectMessage id="/source_68f1b539a15d4afb99d6c988" params={{p0: (props.projection.achievements.earnedCount), p1: (props.projection.achievements.totalCount)}} /></strong>
        <p className="mt-1 text-[11px] text-text-muted"><SfProjectMessage id="/source_4444a0d638f103e43a52e7ac" params={{p0: (props.projection.achievements.lockedCount)}} /></p>
      </div>
      {props.projection.achievements.earned.length ? <ul className="space-y-2">
        {props.projection.achievements.earned.map(achievement => <li key={achievement.uiId} className="rounded border border-border p-3 text-xs">
          <div className="flex flex-wrap items-start justify-between gap-2"><strong>{achievement.title}</strong>{achievement.earnedAtLabel && <span className="text-[10px] text-text-muted">{achievement.earnedAtLabel}</span>}</div>
          <p className="mt-1 text-text-muted">{achievement.description}</p>
          {achievement.regionTitle && <p className="mt-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_86167c856f4ba81f5e26844c" params={{p0: (achievement.regionTitle)}} /></p>}
        </li>)}
      </ul> : <EmptyState><SfProjectMessage id="/source_ef7b3cf646de0091008d24f2" /></EmptyState>}
    </section>}
  </article>
}
