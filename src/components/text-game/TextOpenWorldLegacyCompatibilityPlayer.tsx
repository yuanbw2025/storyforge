import { useTranslation } from '../../i18n'
import { useProjectMessageState } from '../../i18n/project-message-state'
import { ProjectCopyText } from '../../i18n/project-copy-value'
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage5 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage4 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useMemo } from 'react'
import {
  Bot,
  Check,
  Compass,
  Footprints,
  History,
  Loader2,
  MapPinned,
  Sparkles,
  UserRound,
} from 'lucide-react'
import {
  getAIConfigRequiredCopy,
  isAIConfigReady,
} from '../../lib/ai/config-readiness'
import { resolveRequestConfig } from '../../lib/ai/client'
import type { TextOpenWorldPlayerIssueV1 } from '../../lib/open-world/player-resilience'
import { useAIConfigStore } from '../../stores/ai-config'
import {
  selectTextOpenWorldAdventureActions,
  useTextOpenWorldPlayerStore,
} from '../../stores/text-open-world-player'
import TextOpenWorldGameShell from './TextOpenWorldGameShell'
import TextOpenWorldSaveSettingsPanel from './TextOpenWorldSaveSettingsPanel'

/** Compatibility player for immutable legacy ProductReleases; never a Build Preview target. */
export default function TextOpenWorldLegacyCompatibilityPlayer() {
  const { lang } = useTranslation()
  const sfProjectCopy = useSfProjectCopy()

  const store = useTextOpenWorldPlayerStore()
  const { config } = useAIConfigStore()
  const [localError, setLocalError] = useProjectMessageState('')
  const selected = store.selectedSession
  const world = store.runtimeState.openWorld
  const manifest = store.selectedManifest
  const openWorld = manifest?.openWorld
  const adventureActions = selectTextOpenWorldAdventureActions(store)
  const currentRegion = openWorld?.regions.find(region => region.key === world?.currentRegionKey)
  const currentProjection = world?.regionalProjections.find(region => region.regionKey === world.currentRegionKey)
  const travelEdges = useMemo(() => openWorld?.travelEdges.filter(edge => (
    edge.fromRegionKey === world?.currentRegionKey
      || (edge.bidirectional && edge.toRegionKey === world?.currentRegionKey)
  )) ?? [], [openWorld, world?.currentRegionKey])
  const revealed = world?.questInstances.filter(item => item.status === 'revealed') ?? []
  const active = world?.questInstances.filter(item => item.status === 'active') ?? []
  const resolvedAI = resolveRequestConfig(config, { category: 'runtime.prose.open-world-quest-expression' })
  const aiReady = isAIConfigReady(resolvedAI.config)
  const aiConfigurationIssue: TextOpenWorldPlayerIssueV1 | null = aiReady ? null : {
    state: 'degraded',
    code: 'TOW-PLAYER-OPTIONAL-AI',
    title: sfProjectCopy.text('/source_9c5bb6008d6fbfdad3529d34'),
    message: sfProjectCopy.text('/source_c942cf0e75816382fe1ff795'),
    guidance: sfProjectCopy.text('/source_ce21de05f9d283a78a4619e7', { p0: getAIConfigRequiredCopy(resolvedAI.config).formatNative(lang) }),
    retryAllowed: false,
    gameplayAvailability: 'enabled',
    recoveryActions: ['dismiss'],
  }
  const playerIssue = store.issue ?? store.presentationIssue ?? aiConfigurationIssue
  const gameplayLocked = Boolean(
    playerIssue && playerIssue.gameplayAvailability !== 'enabled',
  )
  const deterministicLocked = store.busy || gameplayLocked
  const run = async (operation: () => Promise<unknown>) => {
    setLocalError('')
    try {
      await operation()
    } catch {
      setLocalError(new ProjectCopyText('/source_452b92c12cff7f33beecbdd0', '操作未能完成，请确认当前状态后重试。'))
    }
  }
  const runPresentation = async (operation: () => Promise<unknown>) => {
    setLocalError('')
    try {
      await operation()
    } catch {
      // Optional AI failures are projected by the Store as a safe degraded issue.
    }
  }
  const publicError = localError || (store.error ? sfProjectCopy.text('/source_452b92c12cff7f33beecbdd0') : '')

  if (!selected?.id || !world || !openWorld || store.selectedSessionSource !== 'release') return null

  const selectedReleaseVersion = selected.productReleaseId == null
    ? null
    : store.releases.find(item => item.release.id === selected.productReleaseId)?.release.version ?? null
  const sourceLabel = sfProjectCopy.text('/source_3c57cabe241a4cf298f2ad20', { p0: selectedReleaseVersion ?? "?" })
  const productionKey = manifest.definition.productKey
  const currentRegionTitle = currentRegion?.title ?? world.currentRegionKey
  const currentRegionDescription = currentRegion?.description || getSfHelperCopy().text("/source_b249e852f5a28e7c95f1fac7")

  const generatedPresentation = store.generatedCandidate && <div className="mb-3 rounded border border-accent/20 bg-accent/5 p-3 text-xs">
    <strong className="flex items-center gap-1"><SfProjectMessage id="/source_d6aed0b9b109153755100706" params={{p0: (<Bot className="h-3.5 w-3.5 text-accent" />)}} /></strong>
    <h3 className="mt-2 font-semibold">{store.generatedCandidate.title}</h3>
    <p className="mt-1 text-text-muted">{store.generatedCandidate.text}</p>
    {store.generatedCandidate.dialogue && <p className="mt-1">{store.generatedCandidate.dialogue}</p>}
    <small className="mt-1 block text-[9px] text-text-muted"><SfProjectMessage id="/source_32901178a98a5f2fdd9e333f" params={{p0: (store.generatedCandidate.evidenceEventSequences.map(sequence => `#${sequence}`).join('、'))}} /></small>
  </div>

  const sceneView = <div className="space-y-3">
    <article className="open-world-game-scene-card">
      <small><SfProjectMessage id="/source_fa3def0eb9e985133a38e285" params={{p0: (currentRegionTitle)}} /></small>
      <h1>{currentRegionTitle}</h1>
      <p>{currentRegionDescription}</p>
      <span><SfProjectMessage id="/source_03118c75d848fe4bd26b06c7" params={{p0: (world.tick), p1: (world.tickLimit), p2: (store.runtimeState.lastSequence)}} /></span>
    </article>
    <article
      className="rounded border border-border bg-bg-surface p-4"
      data-open-world-ui-key="play.system-actions"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold"><SfProjectMessage id="/source_afc921af2732318ebf3618ed" params={{p0: (<Compass className="h-4 w-4 text-accent" />)}} /></div>
        <button
          type="button"
          disabled={deterministicLocked || world.ended}
          onClick={() => void run(() => store.command({ kind: 'tick' }))}
          className="flex items-center gap-1 rounded bg-accent px-3 py-2 text-xs text-white disabled:opacity-40"
        ><SfProjectMessage id="/source_a03d97edb370afb90800a104" params={{p0: (store.busy
            ? <Loader2 className="h-3 w-3 animate-spin" />
            : <History className="h-3 w-3" />)}} /></button>
      </div>
      <div className="flex flex-wrap gap-2">
        {(['observe', 'social', 'explore', 'rest'] as const).map(trigger => <button
          key={trigger}
          type="button"
          disabled={deterministicLocked || !!world.travel || world.ended}
          onClick={() => void run(() => store.command({ kind: 'draw', trigger }))}
          className="rounded border border-border px-3 py-2 text-xs"
        ><SfProjectMessage id="/source_092a6534e9bd53bd4ecd3638" params={{p0: (trigger)}} /></button>)}
      </div>
    </article>
    <article className="rounded border border-border bg-bg-surface p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold"><SfProjectMessage id="/source_ed0f3167cab4b44ff43f6f29" params={{p0: (<MapPinned className="h-4 w-4 text-accent" />)}} /></div>
        {aiReady && store.events.some(event => event.type.startsWith('world.')) && <button
          type="button"
          disabled={store.presentationBusy || deterministicLocked}
          onClick={() => void runPresentation(() => store.generatePresentation(
            'prose.open-world-scene-narration',
            sfProjectCopy.text('/source_882f046203d5d29367b7a2e6'),
            resolvedAI.config,
          ))}
          className="rounded border border-border px-2 py-1 text-[10px]"
        >{store.presentationBusy
            ? <Loader2 className="mr-1 inline h-3 w-3 animate-spin" />
            : <Sparkles className="mr-1 inline h-3 w-3" />}
          {store.presentationBusy ? <SfProjectMessage3 id="/source_0ed9f1fb0c9a35cb5d2ab1a6" /> : <SfProjectMessage2 id="/source_34f08a2a0777de2358b131fc" />}
        </button>}
      </div>
      {generatedPresentation}
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="rounded bg-bg-base p-3 text-xs">
          <small className="text-text-muted"><SfProjectMessage id="/source_ae47da87f93440fc473b609b" /></small>
          <strong className="mt-1 block"><SfProjectMessage id="/source_a482d580fcfdb19de5150247" params={{p0: (revealed.length)}} /></strong>
        </div>
        <div className="rounded bg-bg-base p-3 text-xs">
          <small className="text-text-muted"><SfProjectMessage id="/source_dc9591e56d502b436c29bdd2" /></small>
          <strong className="mt-1 block"><SfProjectMessage id="/source_a482d580fcfdb19de5150247" params={{p0: (active.length)}} /></strong>
        </div>
      </div>
      {!revealed.length && !active.length && <p className="mt-3 text-xs text-text-muted"><SfProjectMessage id="/source_f8e2a5a3370c4a5ed869ecb0" /></p>}
    </article>
    {store.runtimeState.narrative?.availableChoiceKeys?.includes('ending.world') && <section className="rounded border border-accent/30 bg-accent/5 p-5">
      <h2 className="text-lg font-semibold"><SfProjectMessage id="/source_cede6402caacd60dc883fc52" /></h2>
      <button
        type="button"
        disabled={deterministicLocked}
        onClick={() => void run(() => store.choose('ending.world'))}
        className="mt-3 rounded bg-accent px-3 py-2 text-xs text-white"
      ><SfProjectMessage id="/source_9f606327a0e72c264955c61c" /></button>
    </section>}
  </div>

  const mapView = <div className="space-y-3">
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-label={sfProjectCopy.text("/source_65882c94cb1f52512e943b36")}>
      {openWorld.regions.map(region => {
        const projection = world.regionalProjections.find(item => item.regionKey === region.key)!
        return <article key={region.key} className={`rounded border p-3 ${region.key === world.currentRegionKey ? 'border-accent bg-accent/5' : 'border-border bg-bg-surface'}`}>
          <span className="flex justify-between text-xs">
            <strong>{region.title}</strong>
            <code className="text-[9px] text-accent">{world.attentionLevels[region.key]}</code>
          </span>
          <p className="mt-1 text-xs text-text-muted">{region.description}</p>
          <small className="mt-1 block text-[9px] text-text-muted"><SfProjectMessage id="/source_85bbe6bdb67a630ca712f97d" params={{p0: (world.regionKnowledge[region.key]), p1: (Object.values(projection.issuePressures).reduce((sum, value) => sum + value, 0))}} /></small>
        </article>
      })}
    </section>
    <article className="rounded border border-border bg-bg-surface p-4">
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold"><SfProjectMessage id="/source_dac23c41a5a11ccad6b10bdb" params={{p0: (<Footprints className="h-4 w-4 text-accent" />)}} /></div>
      {world.travel && <p className="mb-3 rounded bg-accent/5 p-3 text-xs text-accent"><SfProjectMessage id="/source_ff9184fabb843cf8b267184b" params={{p0: (openWorld.regions.find(region => region.key === world.travel?.toRegionKey)?.title ?? world.travel.toRegionKey), p1: (world.travel.remainingTicks)}} /></p>}
      <div className="grid gap-2 md:grid-cols-2">
        {travelEdges.map(edge => {
          const destination = edge.fromRegionKey === world.currentRegionKey
            ? edge.toRegionKey
            : edge.fromRegionKey
          return <button
            key={edge.key}
            type="button"
            disabled={deterministicLocked || !!world.travel || world.ended}
            onClick={() => void run(() => store.command({ kind: 'travel', edgeKey: edge.key }))}
            className="rounded border border-border bg-bg-base p-3 text-left text-xs"
          >
            <strong className="flex items-center gap-1"><SfProjectMessage id="/source_6f6fef2e4cef683d17adbffd" params={{p0: (<Footprints className="h-3 w-3" />), p1: (openWorld.regions.find(item => item.key === destination)?.title)}} /></strong>
            <small className="mt-1 block text-text-muted"><SfProjectMessage id="/source_2ecb0731a2db8fd0d55f5775" params={{p0: (edge.travelTicks), p1: (edge.risk)}} /></small>
          </button>
        })}
        {!travelEdges.length && <p className="text-xs text-text-muted"><SfProjectMessage id="/source_d15a19a27bf41334f9e2b23d" /></p>}
      </div>
    </article>
  </div>

  const questsView = <div className="space-y-3">
    {generatedPresentation}
    <article className="rounded border border-border bg-bg-surface p-4">
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold"><SfProjectMessage id="/source_4a8ffb00f08a722107ba88d0" params={{p0: (<MapPinned className="h-4 w-4 text-accent" />)}} /></div>
      <div className="space-y-2">
        {revealed.map(instance => <article key={instance.instanceKey} className="rounded border border-accent/20 bg-accent/5 p-3 text-xs">
          <div className="flex justify-between gap-2"><strong>{instance.title}</strong><code>{instance.category}</code></div>
          <p className="mt-1 text-text-muted">{instance.description}</p>
          <small className="mt-1 block text-[9px] text-text-muted"><SfProjectMessage id="/source_a2a99cad0764324cd174c95a" params={{p0: (instance.channelKey), p1: (instance.deadlineTick ?? getSfHelperCopy().text("/source_4b7eb3d026a81912b5951286"))}} /></small>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={deterministicLocked}
              onClick={() => void run(() => store.command({ kind: 'quest-decision', instanceKey: instance.instanceKey, decision: 'accept' }))}
              className="rounded bg-accent px-2 py-1 text-white"
            ><SfProjectMessage4 id="/source_4a1be00a50b7bae8f03e96c8" /></button>
            <button
              type="button"
              disabled={deterministicLocked}
              onClick={() => void run(() => store.command({ kind: 'quest-decision', instanceKey: instance.instanceKey, decision: 'decline' }))}
              className="rounded border border-border px-2 py-1"
            ><SfProjectMessage4 id="/source_1623d1c8727acd2c96607a08" /></button>
            {aiReady && <button
              type="button"
              disabled={store.presentationBusy || deterministicLocked}
              onClick={() => void runPresentation(() => store.generatePresentation(
                'prose.open-world-quest-expression',
                sfProjectCopy.text('/source_69988b9a7243cb63aa4e3153', { p0: instance.instanceKey }),
                resolvedAI.config,
              ))}
              className="rounded border border-border px-2 py-1"
            >{store.presentationBusy
                ? <Loader2 className="mr-1 inline h-3 w-3 animate-spin" />
                : <Sparkles className="mr-1 inline h-3 w-3" />}
              {store.presentationBusy ? <SfProjectMessage3 id="/source_0ed9f1fb0c9a35cb5d2ab1a6" /> : <SfProjectMessage2 id="/source_4de1f77fd203d0a3f42ec77b" />}
            </button>}
          </div>
        </article>)}
        {active.map(instance => {
          const action = adventureActions.find(item => item.action.key === `resolve.${instance.questKey}`)
          return <article key={instance.instanceKey} className="rounded border border-border bg-bg-base p-3 text-xs">
            <strong>{instance.title}</strong>
            <p className="mt-1 text-text-muted"><SfProjectMessage id="/source_eddf7d648ae321e259c3317a" params={{p0: (instance.regionKey)}} /></p>
            <button
              type="button"
              disabled={!action?.available || deterministicLocked}
              onClick={() => void run(() => store.resolveAdventureAction(`resolve.${instance.questKey}`))}
              className="mt-2 rounded bg-accent px-2 py-1 text-white disabled:opacity-40"
            ><Check className="mr-1 inline h-3 w-3" />{action?.available ? <SfProjectMessage2 id="/source_c40e4b3623b41890bab08aa7" /> : action?.reason ?? <SfProjectMessage2 id="/source_fc2f4f6721daa7a60c7282f7" />}</button>
          </article>
        })}
        {!revealed.length && !active.length && <p className="text-xs text-text-muted"><SfProjectMessage id="/source_f8e2a5a3370c4a5ed869ecb0" /></p>}
      </div>
    </article>
  </div>

  const characterView = <div className="space-y-3">
    <article className="rounded border border-border bg-bg-surface p-5">
      <div className="mb-2 flex items-center gap-2 text-sm font-semibold"><SfProjectMessage id="/source_8138cf23f718f28dab07c210" params={{p0: (<UserRound className="h-4 w-4 text-accent" />)}} /></div>
      <p className="text-xs leading-5 text-text-muted">
        <SfProjectMessage id="/source_783ee5a2961550e41417dda6" /></p>
    </article>
  </div>

  const regionalProjection = <article className="rounded border border-border bg-bg-surface p-4">
    <strong className="text-sm"><SfProjectMessage id="/source_19d93aad14baa28b32f4f6d2" /></strong>
    {currentProjection ? <div className="mt-3 space-y-2 text-xs">
      <div><small className="text-text-muted"><SfProjectMessage4 id="/source_daa6d02a55bc3de909f27179" /></small>{Object.entries(currentProjection.resources).map(([key, value]) => <span key={key} className="ml-2">{key} {value}</span>)}</div>
      <div><small className="text-text-muted"><SfProjectMessage id="/source_b87e67c7dae039910f79b50f" /></small>{Object.entries(currentProjection.metrics).map(([key, value]) => <span key={key} className="ml-2">{key} {value}</span>)}</div>
      <div><small className="text-text-muted"><SfProjectMessage3 id="/source_96166b052149b9b80bd27087" /></small>{Object.entries(currentProjection.issuePressures).map(([key, value]) => <div key={key} className="mt-1 flex justify-between rounded bg-bg-base px-2 py-1"><span>{key}</span><strong>{value}</strong></div>)}</div>
    </div> : <p className="mt-2 text-xs text-text-muted"><SfProjectMessage id="/source_390424b766df1b0b58ab0b7c" /></p>}
  </article>

  const peopleAndOrganizations = <article className="rounded border border-border bg-bg-surface p-4">
    <strong className="text-sm"><SfProjectMessage id="/source_fad734567744cb05d78214a4" /></strong>
    <div className="mt-2 flex flex-wrap gap-1">
      {currentRegion?.residentParticipantKeys.map(key => <code key={key} className="rounded bg-bg-base px-2 py-1 text-[9px]">{key}</code>)}
      {currentRegion?.organizationKeys.map(key => <code key={key} className="rounded bg-accent/10 px-2 py-1 text-[9px] text-accent">{key}</code>)}
      {!currentRegion?.residentParticipantKeys.length && !currentRegion?.organizationKeys.length
        && <span className="text-xs text-text-muted"><SfProjectMessage id="/source_62fa1b393f1fd5fb6320425c" /></span>}
    </div>
  </article>

  const checkpointPanel = <TextOpenWorldSaveSettingsPanel
    sessionKey={selected.id}
    productionKey={productionKey}
    formalSaveAvailable
    audioAvailable={false}
    saves={store.saveProjection}
    versions={store.versionCompatibility}
    busy={deterministicLocked}
    error={publicError}
    onCreateManualSave={name => store.saveCheckpoint(name)}
    onForkCurrent={title => store.forkCurrent(title)}
    onForkCheckpoint={(checkpointId, title) => store.forkCheckpoint(checkpointId, title)}
    onSelectBranch={sessionId => store.select(sessionId)}
    onDeleteCheckpoint={checkpointId => store.deleteCheckpoint(checkpointId)}
    onDeleteBranch={sessionId => store.remove(sessionId)}
    onRepairCheckpoint={checkpointId => store.repairCheckpoint(checkpointId)}
    onRepairRuntimeHead={sessionId => store.repairRuntimeHead(sessionId)}
    onRefresh={() => store.refreshSaveCenter()}
  />

  const context = <div className="space-y-3">
    <article className="open-world-game-context-card">
      <small><SfProjectMessage id="/source_a85c2e0d73b8ba3783c331b3" /></small>
      <strong>{currentRegionTitle}</strong>
      <p>{currentRegionDescription}</p>
      <span>{world.regionKnowledge[world.currentRegionKey]} · {world.attentionLevels[world.currentRegionKey]}</span>
    </article>
    {regionalProjection}
    {peopleAndOrganizations}
  </div>

  return <TextOpenWorldGameShell
    sessionKey={selected.id}
    preferenceProductionKey={productionKey}
    gameTitle={manifest.definition.title}
    locationTitle={currentRegionTitle}
    sourceLabel={sourceLabel}
    views={{
      scene: sceneView,
      map: mapView,
      quests: questsView,
      character: characterView,
      more: <div className="space-y-3">{regionalProjection}{peopleAndOrganizations}{checkpointPanel}</div>,
    }}
    context={context}
    status={<>
      <span><strong><SfProjectMessage id="/source_cbbc78af3ecbdcfcfa7b7716" /></strong>{world.tick}/{world.tickLimit}</span>
      <span><strong><SfProjectMessage id="/source_e751bca25e1fc515534aecc2" /></strong>{world.travel ? <SfProjectMessage2 id="/source_ee54307d70c47425e1b718e8" params={{p0: (`${(world.travel.toRegionKey)}`), p1: (`${(world.travel.remainingTicks)}`)}} /> : <SfProjectMessage2 id="/source_e90120b55219d2e1d5ca691f" />}</span>
      <span><strong><SfProjectMessage id="/source_7c27592242b84c289b701df3" /></strong>{currentRegionTitle}</span>
      <span><SfProjectMessage id="/source_5a2fb627207b11a7053a0d4e" params={{p0: (<strong><SfProjectMessage4 id="/source_f1241a97b0821a990c660858" /></strong>), p1: (store.runtimeState.lastSequence)}} /></span>
      <span><strong><SfProjectMessage id="/source_e98757c9875dfc4e685802ec" /></strong>{store.busy ? <SfProjectMessage2 id="/source_b1f3feae4d9cb552e55ceae4" /> : publicError ? <SfProjectMessage5 id="/source_8f991eed63a324ed5cc401fe" /> : <SfProjectMessage2 id="/source_b1dfdd29e4673136768d5a2f" />}</span>
      {store.presentationBusy && <span
        role="status"
        aria-live="polite"
        data-testid="text-open-world-legacy-presentation-busy"
      ><SfProjectMessage id="/source_78a2108efd6beca733c270e3" params={{p0: (<strong><SfProjectMessage id="/source_75f4dd9806a9b145bdf60772" params={{p0: (<Loader2 className="h-3 w-3 animate-spin" />)}} /></strong>), p1: (<button
          type="button"
          className="rounded border border-border px-2 py-1"
          onClick={store.cancelPresentation}
        ><SfProjectMessage id="/source_ea6aa5fbc2d9908e5cc6dea2" /></button>)}} /></span>}
      {store.recoveryNotice && <span
        role="status"
        aria-live="polite"
        data-testid="text-open-world-legacy-recovery-notice"
      ><strong><SfProjectMessage id="/source_cefd7ff7acc9079db5bf317a" /></strong>{store.recoveryNotice}</span>}
    </>}
    navigationSupplement={<section className="open-world-game-rail-card" aria-label={sfProjectCopy.text("/source_e7d78dbb2dc1669bd3c2ddb4")}>
      <small><SfProjectMessage id="/source_02a3666575bf1be69da77791" /></small>
      <strong><SfProjectMessage id="/source_a6531803864f57900f136e04" params={{p0: (active.length), p1: (revealed.length)}} /></strong>
      <span><SfProjectMessage id="/source_ad1b13372cb41692e796e91e" /></span>
    </section>}
    tutorial={{
      productionKey,
      runtimeChannel: 'release',
      cycleKey: store.runtimeState.lastSequence,
      featureSupport: {
        scene: true,
        'system-actions': true,
        quests: true,
        'map-travel': true,
        'formal-save': true,
        'settings-help': true,
      },
      featureAvailability: {
        scene: true,
        'system-actions': !world.ended,
        quests: revealed.length + active.length > 0,
        'map-travel': travelEdges.length > 0 && !world.travel && !world.ended,
        'formal-save': true,
        'settings-help': true,
      },
      availableActionKeys: [],
      authoredTutorials: [],
    }}
    error={playerIssue ? null : publicError}
    issue={playerIssue}
    onRecover={store.issue?.retryAllowed && store.recovery
      ? () => void store.recover()
      : undefined}
    busy={store.busy}
    onExit={() => void store.select(null)}
  />
}
