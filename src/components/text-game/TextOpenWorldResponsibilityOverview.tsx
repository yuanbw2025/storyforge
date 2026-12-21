import type { LangCode } from '../../i18n/catalog'
import { useTranslation } from '../../i18n'
import { productProductionLaneLabel, productProductionStatusLabel, productProductionText } from '../../i18n/product-production'
import { responsibilityDetails } from '../../lib/open-world/responsibility-progress'
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useRef, useState } from 'react'
import { createLatestSnapshotReadQueue } from './latest-snapshot-read'
import type { WorkspaceScope } from '../../lib/types'
import { readTextOpenWorldResponsibilityWorkspaceV1 } from '../../lib/open-world/responsibility-workspace'
import type {
  TextOpenWorldResponsibilityProgressV1,
  TextOpenWorldResponsibilityStateV1,
} from '../../lib/open-world/responsibility-progress'



export function responsibilityObjective(task: {taskKey: string; objective: string}, locale: LangCode) {
  const copy = getSfHelperCopy(locale)
  switch (task.taskKey) {
    case 'p0.source-lock': return copy.text('/source_202e9ac6131adc6638c521bd')
    case 'p1.source-curation': return copy.text('/source_b6e1096fad181b0fdd6642e2')
    case 'p2.experience-design': return copy.text('/source_8cdc11d8689a1334b426976f')
    case 'p2.gameplay-ruleset': return copy.text('/source_803489f8024478539651613a')
    case 'p2.presentation-profile': return copy.text('/source_14df5a5ad4bc92d2e8e1430b')
    case 'p3.story-architecture': return copy.text('/source_b95e68d06e79026b26a74e3b')
    case 'p4.region-skeleton': return copy.text('/source_9c74ccc0a2abb3e12540edba')
    case 'p4.player-build': return copy.text('/source_0a30f326fc86f08aee3a9d66')
    case 'p5.mainline': return copy.text('/source_2b7f54893405aaf38e97613f')
    case 'p6.significant-threads': return copy.text('/source_2011410ef3568813e3f2fd2e')
    case 'p7.region-narrative-packs': return copy.text('/source_d339a4cbd5f641f830ddea42')
    case 'p8.quest-skeletons': return copy.text('/source_b341753c977032032f4ecd72')
    case 'p8.catalog.progression': return copy.text('/source_b1280f2b3be3105ac3b09d01')
    case 'p8.catalog.encounters': return copy.text('/source_fb52121109d5e3cc7b252f60')
    case 'p8.catalog.items-rewards': return copy.text('/source_9942f34799df9abbf1a3efd8')
    case 'p8.catalog.crafting-economy': return copy.text('/source_06220d1e2ae4b9929b1162ff')
    case 'p8.catalog.npc-runtime': return copy.text('/source_284e0982343ad2cbb327f0cb')
    case 'p8.catalog.map-interactions': return copy.text('/source_e6e7983951be625c7c4d6637')
    case 'p8f.quest-finalize': return copy.text('/source_178bd81b4f58bf6f45a0bc5e')
    case 'p9.scene-scripts': return copy.text('/source_c7bb2c47b6e461b8ec0dccc2')
    case 'p10.system-finalize': return copy.text('/source_6fdb167ed442fb4abc8e28cd')
    case 'v1.deterministic-preflight': return copy.text('/source_0323231f2257d99fef3609f5')
    case 'v2.balance-review': return copy.text('/source_ebb8311c295ee09e36ecea8f')
    case 'v2.semantic-review': return copy.text('/source_15b2ba82a0a091bb789d8cf0')
    case 'v3.runtime-package': return copy.text('/source_fff5a1fc88682ffda069d745')
    case 'qa.release': return copy.text('/source_65e6e95df03cd731e21135ab')
    case 'media.visual':
    case 'media.audio': return copy.text('/source_a2c0fb67c15ef7f6d269b6ec')
    default: return task.objective
  }
}

export interface TextOpenWorldResponsibilityOverviewProps {
  scope: WorkspaceScope
  productionId: number
  buildId: number
  refreshToken: string
  onInspectArtifact: (artifactKey: string) => void
  onInspectTask: (taskKey: string) => void
}

export default function TextOpenWorldResponsibilityOverview(props: TextOpenWorldResponsibilityOverviewProps) {
  const { lang } = useTranslation()
  const separator = productProductionText(lang, 'listSeparator')
  const sfDisplayCopy = useSfProjectCopy()
  const trackLabels = {
    'game-content': sfDisplayCopy.text('/source_e8650f3431047c129d6a6507'),
    'product-system': productProductionText(lang, 'productSystemConfiguration134'),
    media: sfDisplayCopy.text('/source_27f4b09d7881c75d3eee5a2d'),
  }
  const LABELS: Record<TextOpenWorldResponsibilityStateV1, string> = {
    'not-started': sfDisplayCopy.text("/source_541e6553303b9e13a101aa8e"), running: sfDisplayCopy.text("/source_78426880e6a3844bda5a759c"), blocked: sfDisplayCopy.text("/source_8fb3a3261b4386457f8adef2"),
    failed: sfDisplayCopy.text("/source_a726eb7554432e93df969ac7"), ready: sfDisplayCopy.text("/source_41cf9e7a90e05b7f143efd91"), stale: sfDisplayCopy.text("/source_2afe57ef9374c47d13639b52"),
  }

  const { projectId, worldId, workId } = props.scope
  const [result, setResult] = useState<TextOpenWorldResponsibilityProgressV1 | null>(null)
  const [error, setError] = useSfProjectMessageState('')
  const [refresh, setRefresh] = useState(0)
  const readQueue = useRef(createLatestSnapshotReadQueue())
  useEffect(() => {
    const queue = readQueue.current
    setResult(null)
    setError('')
    void queue.enqueue(async isCurrent => {
      try {
        const value = await readTextOpenWorldResponsibilityWorkspaceV1({
          scope: { projectId, worldId, workId }, productionId: props.productionId, buildId: props.buildId,
        })
        if (isCurrent()) setResult(value)
      } catch (cause) {
        if (isCurrent()) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : new SfProjectCopyText("/source_be9466029b800277d96d0226", '暂时无法核验生产状态')))
      }
    })
    return () => { queue.invalidate() }
  }, [projectId, worldId, workId, props.productionId, props.buildId, props.refreshToken, refresh, setError])

  return <section className="mt-5 rounded border border-border bg-bg-elevated p-4" aria-label={sfDisplayCopy.text("/source_5b1e878d2bc95ac5aef8c90c")}
    data-testid="text-open-world-responsibilities">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-sm font-semibold"><SfProjectMessage id="/source_5b1e878d2bc95ac5aef8c90c" /></h2>
      <button type="button" className="rounded border border-border px-3 py-2 text-xs"
        onClick={() => setRefresh(value => value + 1)}><SfProjectMessage id="/source_58c1fda9bc65d612d8bda982" /></button>
    </div>
    <p className="mt-2 text-xs leading-5 text-text-muted"><SfProjectMessage id="/source_405ee2aa402c01fa49bd43c3" /></p>
    {!result && !error && <p role="status" className="mt-3 text-xs"><SfProjectMessage id="/source_2b0532fdd002ede3f9615f69" /></p>}
    {error && <p role="alert" className="mt-3 break-words text-xs text-error">{error}</p>}
    {result && <>
      <p role="status" className="mt-3 text-xs"><SfProjectMessage id="/source_867c7acb2d8b3284c7593a23" params={{p0: (result.build.buildNumber), p1: (result.readyForAssembly ? getSfHelperCopy().text("/source_a0890b861dade6ccc531ed6c") : getSfHelperCopy().text("/source_39df28dc1caaf2e110acd1b1"))}} /></p>
      <div className="mt-3 grid min-w-0 gap-3 lg:grid-cols-3">{result.tracks.map(track => <details
        key={track.responsibilityTrack} className="min-w-0 rounded border border-border bg-bg-base p-3"
        data-testid={`responsibility-${track.responsibilityTrack}`}>
        <summary className="cursor-pointer text-xs">
          <strong>{trackLabels[track.responsibilityTrack]}</strong><span className="ml-2">{LABELS[track.state]}</span>
          <span className="mt-2 block text-text-muted"><SfProjectMessage id="/source_167433cc780ef17ac96b16e8" params={{p0: (track.completedTasks), p1: (track.totalTasks), p2: (track.completedArtifacts), p3: (track.requiredArtifacts)}} /></span>
        </summary>
        <div className="mt-3 space-y-3 text-xs leading-5">
          <p><SfProjectMessage id="/source_4e6bf36638523838b4d8639d" params={{p0: (track.usage.modelCalls), p1: (track.usage.mediaCalls), p2: (track.usage.costUsd === null
            ? getSfHelperCopy().text("/source_74ee05d478048c1385cba1be") : `$${track.usage.costUsd.toFixed(4)}`), p3: (!track.usage.known && getSfHelperCopy().text("/source_189672b167b2f71fa9d76a9a"))}} /></p>
          <p className="text-text-muted"><SfProjectMessage id="/source_2a700fac883f4541f7ffaca5" /></p>
          {track.running.length > 0 && <p className="break-words"><SfProjectMessage id="/source_bd74d52bf0edef02f344c265" params={{p0: (track.running.join(separator))}} /></p>}
          {track.staleReasons.length > 0 && <ul className="max-h-40 overflow-auto text-warning">
            {responsibilityDetails(track.staleReasons, lang).map(reason => <li key={reason} className="break-all">{reason}</li>)}
          </ul>}
          {track.blockers.length > 0 && <details><summary className="cursor-pointer"><SfProjectMessage id="/source_e0c32ca0946aff9227cbdc65" params={{p0: (track.blockers.length)}} /></summary>
            <ul className="mt-2 max-h-60 space-y-2 overflow-auto">{responsibilityDetails(track.blockers, lang).map(reason => <li className="break-all" key={reason}>{reason}</li>)}</ul>
          </details>}
          {track.failures.map(failure => <p key={failure.taskKey} className="break-all text-warning">{failure.taskKey}{productProductionText(lang, 'labelSeparator')}
            {failure.retryReady ? <SfProjectMessage2 id="/source_24fc0a494c926868ce649168" /> : <SfProjectMessage2 id="/source_adfbf7f787a3adc82e0adc0a" />}
          </p>)}
          {track.degradations.length > 0 && <details><summary className="cursor-pointer"><SfProjectMessage id="/source_3690ba98d5bb54e8f42a5a42" params={{p0: (track.degradations.length)}} /></summary>
            <ul className="mt-2 space-y-1">{responsibilityDetails(track.degradations, lang).map(item => <li className="break-words" key={item}>{item}</li>)}</ul>
          </details>}
          <details><summary className="cursor-pointer"><SfProjectMessage id="/source_2a6d0fd31ea55939fd9c4a02" /></summary>
            <ul className="mt-2 max-h-96 space-y-3 overflow-auto">{track.tasks.map(task => <li key={task.taskKey}>
              <strong className="break-all">{task.stage} · {task.taskKey}</strong>
              <p>{responsibilityObjective(task, lang)}</p><p><SfProjectMessage id="/source_3c3a373a6946db6052efc500" params={{p0: productProductionLaneLabel(task.lane, lang), p1: productProductionStatusLabel(task.progress.status, lang)}} /></p>
              <p className="break-all"><SfProjectMessage id="/source_97bc039a66281365116d0d29" params={{p0: (task.inputArtifactKeys.join(separator) || getSfHelperCopy().text("/source_07be29ac25acd63d1ab947f0"))}} /></p>
              <p className="break-all"><SfProjectMessage id="/source_f7285b18b02eadcec63ecf17" params={{p0: (task.downstreamTaskKeys.join(separator) || getSfHelperCopy().text("/source_f4f9c6b1712aaf65cefa10ca"))}} /></p>
              {task.progress.runId && <button type="button" onClick={() => props.onInspectTask(task.taskKey)}
                className="mt-1 rounded border border-border px-2 py-1"><SfProjectMessage id="/source_4dafa1f1d44fe64c299662d5" /></button>}
            </li>)}</ul>
          </details>
          <details><summary className="cursor-pointer"><SfProjectMessage id="/source_0dd5e35ad893c8db04ce49d4" /></summary>
            <ul className="mt-2 max-h-96 space-y-3 overflow-auto">{track.artifacts.map(artifact => <li key={artifact.artifactKey}>
              <strong className="break-all">{artifact.artifactKey}</strong>
              <p><SfProjectMessage id="/source_d643ffebab7ff17a80263053" params={{p0: (artifact.ownerTaskKey)}} /></p>
              <p>{artifact.verified ? <SfProjectMessage2 id="/source_a286a36100e6a6e21925e746" /> : <SfProjectMessage2 id="/source_db17b8c23ef0241bbf741cf5" />}{artifact.version !== null ? ` · v${artifact.version}` : ''}</p>
              <p className="break-all"><SfProjectMessage id="/source_5e2f6e90c3166300a3863465" params={{p0: (artifact.consumerTaskKeys.join(separator) || getSfHelperCopy().text("/source_8fd3995443decf9d2c5bba7e"))}} /></p>
              <button type="button" onClick={() => props.onInspectArtifact(artifact.artifactKey)}
                className="mt-1 rounded border border-accent/40 px-2 py-1 text-accent"><SfProjectMessage id="/source_b4c55ab8ec9f0174668bf0da" /></button>
            </li>)}</ul>
          </details>
        </div>
      </details>)}</div>
      <p className="mt-3 text-xs text-text-muted"><SfProjectMessage id="/source_320acd5756de17bebd08808a" params={{p0: (result.assemblyTasks.map(task => `${task.stage} ${productProductionStatusLabel(task.progress.status, lang)}`).join(' · '))}} /></p>
    </>}
  </section>
}
