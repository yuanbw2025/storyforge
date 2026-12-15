import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import {useTranslation as useSfHelperLocale} from "../../i18n"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import type {ChatMessageRetrievalPlanV1} from '../../lib/character-interaction/narrative-retrieval-service'

export default function NarrativeMessageRetrieval(props: {plan: ChatMessageRetrievalPlanV1; disabled: boolean; onConfirm(): void; onCancel(): void; onEdit(): void}) {
  useSfHelperLocale()

  const {plan} = props
  return <section data-testid="chat-message-retrieval-preview" className="rounded border border-accent/30 bg-bg-surface p-4">
    <h2 className="text-sm font-semibold">{plan.excluded ? <SfProjectMessage2 id="/source_bf71b5103a94e0a3fe09c478" /> : <SfProjectMessage2 id="/source_02904a776f2dde6c119540f5" />}</h2>
    <blockquote className="my-3 whitespace-pre-wrap rounded bg-bg-base p-3 text-sm">{plan.text}</blockquote>
    <p className="text-xs text-text-secondary"><SfProjectMessage id="/source_51599460c937440779f53ab0" params={{p0: (plan.excluded ? getSfHelperCopy().text("/source_09d6052ed2753460b98c32f7") : getSfHelperCopy().text("/source_a5921b200d08483aae744a9a"))}} /></p>
    <p className="mt-2 text-xs text-text-muted"><SfProjectMessage id="/source_248c5b2c737daed7ec6651c3" params={{p0: (plan.retained.facts), p1: (plan.retained.threads), p2: (plan.retained.memories), p3: (plan.retained.relationships)}} /></p>
    <p className="mt-2 text-xs text-text-muted"><SfProjectMessage id="/source_1e7d28e1ec11afd532eb9fcc" /></p>
    <div className="mt-3 flex flex-wrap gap-2">
      <button disabled={props.disabled} onClick={props.onConfirm} className="rounded bg-accent px-3 py-1.5 text-xs text-white disabled:opacity-40">{plan.excluded ? <SfProjectMessage2 id="/source_c7311c53803e33aee9cb108d" /> : <SfProjectMessage2 id="/source_23418ed25e0fdf30c782664a" />}</button>
      <button disabled={props.disabled} onClick={props.onEdit} className="rounded border border-border px-3 py-1.5 text-xs disabled:opacity-40"><SfProjectMessage id="/source_0c83f0b31ede0e67cc73eb5f" /></button>
      <button disabled={props.disabled} onClick={props.onCancel} className="rounded border border-border px-3 py-1.5 text-xs disabled:opacity-40"><SfProjectMessage3 id="/source_215e853d69bb5f2b982b1335" /></button>
    </div>
  </section>
}
