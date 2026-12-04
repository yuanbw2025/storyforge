import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { useState } from 'react'
import type { AvgReadingHistoryV1 } from '../../lib/avg/reading-contract'
import StageAudio from './StageAudio'

/** History audio is ephemeral and read-only: no reading/Cue/rule command. */
export function ReadingHistory(props: { entries: AvgReadingHistoryV1[]; urls: Record<string, string>; volume: number; paused: boolean
  onReplayRequested?:(assetKey:string|null)=>void; failedAssetKeys?:readonly string[] }) {
  const [replay, setReplay] = useState<{ index: number; generation: number } | null>(null)
  const selected = replay && props.entries.find(e => e.index === replay.index)
  const src = selected?.kind === 'line' && selected.voiceAssetKey ? props.urls[selected.voiceAssetKey] : null
  return <div className="avg-history">{props.entries.map(entry => entry.kind === 'choice' ? <article key={entry.index} className="avg-history-choice"><strong><SfProjectMessage3 id="/source_83d2dd4b164e661254c3c108" /></strong><p>{entry.text}</p></article> : <article key={entry.index} data-visit={entry.visit}>
    <strong>{entry.speaker}</strong><p>{entry.text}</p>
    {entry.voiceAssetKey && (props.urls[entry.voiceAssetKey]||props.onReplayRequested) && <button type="button" onClick={() => {setReplay({ index: entry.index, generation: (replay?.generation ?? 0)+1 });props.onReplayRequested?.(entry.voiceAssetKey)}}><SfProjectMessage id="/source_a1f17094c25ce3c29f25d76e" params={{p0: (entry.index+1)}} /></button>}
  </article>)}{!props.entries.length && <p><SfProjectMessage id="/source_f6eb12d5d0035249a6f51b30" /></p>}
    {selected?.kind==='line'&&selected.voiceAssetKey&&<>
      {src?<StageAudio key={`${replay!.index}:${replay!.generation}`} src={src} volume={props.volume} loop={false} channel="history" paused={props.paused} />:<p role="status">{props.failedAssetKeys?.includes(selected.voiceAssetKey)?<SfProjectMessage2 id="/source_9c42557fd3d973833390e063" />:<SfProjectMessage2 id="/source_6daccbf6c2aee41817fb51ea" />}</p>}
      <button type="button" onClick={() => {setReplay(null);props.onReplayRequested?.(null)}}><SfProjectMessage id="/source_c0229fbc8c1a1315fe82f9c6" /></button>
    </>}
  </div>
}
