import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import {useState} from 'react'
import type {CharacterInteractionRuntimeState} from '../../lib/types'
import {chatPlayerRelationshipHistoryV1} from '../../lib/character-interaction/relationship-player-history'

type RelationshipHistory = ReturnType<typeof chatPlayerRelationshipHistoryV1>[number]

function RelationshipCard({item}: {item: RelationshipHistory}) {
  const [shown, setShown] = useState(5)
  const {relationship, actorName, history} = item
  const recent = history.slice(-shown).reverse()
  return <article className="min-w-0 space-y-2 rounded border border-border bg-bg-base p-3">
    <div className="flex flex-wrap justify-between gap-2 text-sm"><strong><SfProjectMessage id="/source_017a104d2e24631827e21146" params={{p0: (actorName), p1: (relationship.label)}} /></strong><span>{relationship.value}</span></div>
    {history.length ? <details>
      <summary className="cursor-pointer py-2 text-xs"><SfProjectMessage id="/source_393aa78a6db2232ebb2d265d" params={{p0: (history.length)}} /></summary>
      <ol className="mt-2 space-y-3">
        {recent.map(({change, source, expression}) => <li key={`${change.eventSequence}:${change.sourceEventSequence}`} data-testid="chat-relationship-cause" className="min-w-0 border-l-2 border-border pl-3">
          <p className="whitespace-pre-wrap break-words text-sm">{change.reason}</p>
          <p className="mt-1 text-xs text-text-muted">{relationship.label}：{change.before} → {change.after}</p>
          <details className="mt-1 text-xs"><summary className="cursor-pointer py-1"><SfProjectMessage id="/source_11dd36a4b89e5215da113729" /></summary>
            <div className="mt-2 space-y-2"><div><p className="mb-1 font-medium"><SfProjectMessage id="/source_e469c5fa6e80523e0ebd40b8" /></p><blockquote className="whitespace-pre-wrap break-words">{source.text}</blockquote></div>
              <div><p className="mb-1 font-medium"><SfProjectMessage id="/source_06741896cba1968a5aa2e7c7" params={{p0: (actorName)}} /></p><blockquote className="whitespace-pre-wrap break-words">{expression.text}</blockquote></div></div>
          </details>
        </li>)}
      </ol>
      {history.length > shown && <button type="button" onClick={() => setShown(count => count + 5)} className="mt-3 rounded border border-border px-3 py-2 text-xs"><SfProjectMessage id="/source_bb890db2a3b5690371718015" /></button>}
    </details> : <p className="text-xs text-text-muted"><SfProjectMessage id="/source_cfb2d9d1dba979d7735f9879" /></p>}
  </article>
}

export default function RelationshipPanel({interaction}: {interaction: CharacterInteractionRuntimeState}) {
  const relationships = chatPlayerRelationshipHistoryV1(interaction)
  return <div data-testid="chat-relationship-panel" className="min-w-0 rounded border border-border bg-bg-surface p-4">
    <h2 className="text-sm font-semibold"><SfProjectMessage id="/source_ecb6e20a88c6f03c9cbcd6f7" /></h2>
    <p className="mb-3 mt-1 text-xs text-text-muted"><SfProjectMessage id="/source_79a3e3976ed11130ffb9f566" /></p>
    <div className="space-y-3">{relationships.map(item => <RelationshipCard key={`${item.relationship.fromParticipantKey}:${item.relationship.dimensionKey}`} item={item} />)}</div>
    {!relationships.length && <p className="text-sm text-text-muted"><SfProjectMessage id="/source_b450bb9c0abeaa8dc91a440f" /></p>}
  </div>
}
