import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import {useTranslation as useSfHelperLocale} from "../../i18n"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import type {ChatHistoricalOptionsPlanV1} from '../../lib/character-interaction/narrative-options-history'
import type {ChatNarrativeOptionKeyV1} from '../../lib/character-interaction/narrative-options'

export default function NarrativeHistoryOptions(props: {
  plan: ChatHistoricalOptionsPlanV1
  names: Record<string, string>
  disabled: boolean
  onChoose: (key: ChatNarrativeOptionKeyV1) => void
  onCancel: () => void
}) {
  useSfHelperLocale()

  return <section data-testid="chat-historical-options" className="space-y-3 rounded border border-accent/30 bg-bg-surface p-4">
    <h2 className="text-sm font-semibold"><SfProjectMessage id="/source_52b41a372fe65ef4d8a5fcf7" /></h2>
    <p className="text-xs text-text-muted"><SfProjectMessage id="/source_9f50057e1182c0d4572937fb" params={{p0: (Math.max(0, props.plan.edit.removedMessageCount - 1))}} /></p>
    <div className="grid gap-3 md:grid-cols-2">{props.plan.options.map((option, index) => <article key={option.key} className="space-y-2 rounded border border-border bg-bg-base p-3">
      <h3 className="text-xs font-semibold"><SfProjectMessage id="/source_8d4c016c112a570557cf2458" params={{p0: (index + 1), p1: (option.key === props.plan.selectedOptionKey ? getSfHelperCopy().text("/source_1518cbe7c053d58852028878") : '')}} /></h3>
      <p className="whitespace-pre-wrap text-sm">{option.text}</p>
      <p className="text-xs text-text-muted"><SfProjectMessage id="/source_8f683c8c687d1c74d8158f8c" params={{p0: (option.audienceKeys.map(key => props.names[key] ?? key).join('、'))}} /></p>
      {option.key !== props.plan.selectedOptionKey && <button disabled={props.disabled} onClick={() => props.onChoose(option.key)} className="rounded bg-accent px-3 py-2 text-xs text-white disabled:opacity-40"><SfProjectMessage id="/source_d860735979771dfe1aaa93b6" params={{p0: (index + 1)}} /></button>}
    </article>)}</div>
    <p className="text-xs text-text-muted"><SfProjectMessage id="/source_159c1cf83e03ab65e85976ed" /></p>
    <button disabled={props.disabled} onClick={props.onCancel} className="rounded border border-border px-3 py-2 text-xs"><SfProjectMessage id="/source_633c1872a73377a7f8bcadc4" /></button>
  </section>
}
