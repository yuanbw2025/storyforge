import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import {useTranslation as useSfHelperLocale} from "../../i18n"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import type {CharacterInteractionRuntimeState} from '../../lib/types'
import {chatVisibleCommitmentsV1} from '../../lib/character-interaction/narrative-commitments'

export default function CommitmentPanel({interaction}: {interaction: CharacterInteractionRuntimeState}) {
  useSfHelperLocale()

  const commitments = chatVisibleCommitmentsV1(interaction, interaction.playerKey)
  const open = commitments.filter(c => c.resolution === null), closed = commitments.filter(c => c.resolution !== null)
  const card = (item: typeof commitments[number]) => {
    const speaker = interaction.profiles.find(p => p.participantKey === item.actorKey)?.name ?? getSfHelperCopy().text("/source_1be1b87e201a88ce09544aef")
    const source = interaction.messages.find(m => m.messageId === item.declared.messageId)!
    const request = item.requested && interaction.messages.find(m => m.messageId === item.requested!.messageId)!
    const result = item.resolution && interaction.messages.find(m => m.messageId === item.resolution!.messageId)!
    return <article key={item.commitmentKey} data-testid="chat-commitment-entry" className="min-w-0 space-y-2 rounded border border-border bg-bg-base p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs"><strong>{speaker}</strong><span className="text-text-muted">{item.resolution === null ? <SfProjectMessage2 id="/source_84acae1054f05e59aa9111a0" /> : item.resolution.kind === 'fulfilled' ? <SfProjectMessage2 id="/source_7ba125a0cc5c46f937853676" /> : <SfProjectMessage3 id="/source_7c50995dd29c50a32d736c8f" />}</span></div>
      <p className="whitespace-pre-wrap break-words text-sm">{item.terms}</p>
      {item.resolution && <p className="whitespace-pre-wrap break-words text-xs text-text-muted">{item.resolution.kind === 'fulfilled' ? <SfProjectMessage2 id="/source_b638d79eeb86b8dbc6cd28f9" /> : <SfProjectMessage2 id="/source_9cbbb1480d636dc67544cccd" />}：{item.resolution.excerpt}</p>}
      <details className="text-xs"><summary className="cursor-pointer py-1"><SfProjectMessage id="/source_74f57ce7bb012f5ac34a6368" /></summary>
        <div className="mt-2 space-y-3">
          {request && <div><p className="mb-1 font-medium"><SfProjectMessage id="/source_087fed08bf7de457150d03ae" /></p><blockquote className="whitespace-pre-wrap break-words border-l-2 border-border pl-3">{request.text}</blockquote></div>}
          <div><p className="mb-1 font-medium"><SfProjectMessage id="/source_e4ebf8d0bd430f7591ddac28" /></p><blockquote className="whitespace-pre-wrap break-words border-l-2 border-border pl-3">{source.text}</blockquote></div>
          {result && <div><p className="mb-1 font-medium">{item.resolution!.kind === 'fulfilled' ? <SfProjectMessage2 id="/source_38df1b6b3b47f8be042e7378" /> : <SfProjectMessage2 id="/source_73e5076b361b5f1cd01995a9" />}</p><blockquote className="whitespace-pre-wrap break-words border-l-2 border-border pl-3">{result.text}</blockquote></div>}
        </div>
      </details>
    </article>
  }
  return <div data-testid="chat-commitment-panel" className="min-w-0 rounded border border-border bg-bg-surface p-4 lg:col-span-2">
    <h2 className="text-sm font-semibold"><SfProjectMessage id="/source_28ce8f4aa6c75f3ba9a564c3" /></h2>
    <p className="mb-3 mt-1 text-xs text-text-muted"><SfProjectMessage id="/source_b1bf68ebe9fbb69e7f7bd3fc" /></p>
    <div className="space-y-3">{open.map(card)}</div>
    {!open.length && <p className="text-sm text-text-muted"><SfProjectMessage id="/source_93d17dd13ec87667bdc2453a" /></p>}
    {!!closed.length && <details className="mt-3"><summary className="cursor-pointer py-2 text-sm"><SfProjectMessage id="/source_c09e07296e0830fc304a7d27" params={{p0: (closed.length)}} /></summary><div className="mt-2 space-y-3">{closed.map(card)}</div></details>}
  </div>
}
