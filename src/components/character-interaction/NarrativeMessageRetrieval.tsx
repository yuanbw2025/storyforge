import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import type {ChatMessageRetrievalPlanV1} from '../../lib/character-interaction/narrative-retrieval-service'

export default function NarrativeMessageRetrieval(props: {plan: ChatMessageRetrievalPlanV1; disabled: boolean; onConfirm(): void; onCancel(): void; onEdit(): void}) {
  const {plan} = props
  return <section data-testid="chat-message-retrieval-preview" className="rounded border border-accent/30 bg-bg-surface p-4">
    <h2 className="text-sm font-semibold">{plan.excluded ? '恢复消息上下文' : '排除消息的影响'}</h2>
    <blockquote className="my-3 whitespace-pre-wrap rounded bg-bg-base p-3 text-sm">{plan.text}</blockquote>
    <p className="text-xs text-text-secondary"><SfProjectMessage id="/source_51599460c937440779f53ab0" params={{p0: (plan.excluded ? '恢复后，这条原文可再次按角色视角和上下文预算选取。' : '排除后，角色生成与情境审查不再选取这条对话原文。消息仍保存在聊天记录中。')}} /></p>
    <p className="mt-2 text-xs text-text-muted"><SfProjectMessage id="/source_248c5b2c737daed7ec6651c3" params={{p0: (plan.retained.facts), p1: (plan.retained.threads), p2: (plan.retained.memories), p3: (plan.retained.relationships)}} /></p>
    <p className="mt-2 text-xs text-text-muted"><SfProjectMessage id="/source_1e7d28e1ec11afd532eb9fcc" /></p>
    <div className="mt-3 flex flex-wrap gap-2">
      <button disabled={props.disabled} onClick={props.onConfirm} className="rounded bg-accent px-3 py-1.5 text-xs text-white disabled:opacity-40">{plan.excluded ? '确认恢复上下文' : '仅排除对话上下文'}</button>
      <button disabled={props.disabled} onClick={props.onEdit} className="rounded border border-border px-3 py-1.5 text-xs disabled:opacity-40"><SfProjectMessage id="/source_0c83f0b31ede0e67cc73eb5f" /></button>
      <button disabled={props.disabled} onClick={props.onCancel} className="rounded border border-border px-3 py-1.5 text-xs disabled:opacity-40">取消</button>
    </div>
  </section>
}
