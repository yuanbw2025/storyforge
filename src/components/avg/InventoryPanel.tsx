import { projectUiFailure, useProjectMessageState } from '../../i18n/project-message-state'
import { ProjectCopyMessage as SfProjectMessage4 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useState } from 'react'
import type { AvgInventoryEntryV1 } from '../../lib/avg/inventory-runtime'

export function InventoryPanel(props: { entries: AvgInventoryEntryV1[]; mediaUrls: Record<string, string>; busy: boolean; onAction(action: AvgInventoryEntryV1['actions'][number]): Promise<string> }) {
  const sfProjectCopy = useSfProjectCopy()

  const [feedback, setFeedback] = useProjectMessageState('')
  const [selection, setSelection] = useState<string | null>(null)
  const selected = props.entries.find(e => e.instanceKey === selection) ?? props.entries[0]
  return <><div className="avg-inventory">
    <nav aria-label={sfProjectCopy.text("/source_ece323ddde0d52cd70c39629")}>{props.entries.map(entry => <button key={entry.instanceKey} type="button" aria-pressed={selected?.instanceKey === entry.instanceKey} onClick={() => setSelection(entry.instanceKey)}>
      {entry.iconAssetKey && props.mediaUrls[entry.iconAssetKey] && <img src={props.mediaUrls[entry.iconAssetKey]} alt="" />}
      <span>{entry.name}</span><small>{entry.category === 'evidence' ? <SfProjectMessage3 id="/source_edc28c5ab31a07e7165faf2e" /> : <SfProjectMessage4 id="/source_64c7ae4a491326c7da0d5fc0" />} · ×{entry.quantity}</small>
    </button>)}</nav>
    {selected ? <article aria-label={sfProjectCopy.text("/source_50c1b8f7a1bb9a85e6931e2b")}><h3>{selected.name}</h3>
      {selected.detailAssetKey && props.mediaUrls[selected.detailAssetKey] && <img className="avg-inventory-detail-image" src={props.mediaUrls[selected.detailAssetKey]} alt={selected.name} />}
      <p>{selected.description}</p><small>{selected.inspected ? <SfProjectMessage2 id="/source_8028201c37f466c72ecb2883" /> : <SfProjectMessage2 id="/source_6d974d18d47d33c5d23bbd96" />}</small>
      <div className="avg-inventory-actions">{selected.actions.map(action => <div key={action.key}><button type="button" disabled={props.busy || !action.enabled} onClick={() => { setFeedback(''); void props.onAction(action).then(setFeedback).catch(error => setFeedback(projectUiFailure(error))) }}>{action.label}</button>{!action.enabled && <small>{action.reason}</small>}</div>)}</div>
    </article> : <p><SfProjectMessage id="/source_df065b1da163c751f68259bd" /></p>}
  </div>{feedback && <p className="avg-inventory-feedback" role="status">{feedback}</p>}</>
}
