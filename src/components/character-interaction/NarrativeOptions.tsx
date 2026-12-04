import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import type {ChatNarrativeOptionsPreviewV1} from '../../lib/character-interaction/narrative-options-preview'
import type {ChatNarrativeOptionKeyV1} from '../../lib/character-interaction/narrative-options'

export default function NarrativeOptions(props: {
  candidate: ChatNarrativeOptionsPreviewV1
  disabled: boolean
  onChoose: (key: ChatNarrativeOptionKeyV1) => void
  onCancel: () => void
}) {
  const {candidate} = props
  return <section data-testid="chat-narrative-options" className="space-y-3 rounded border border-accent/30 bg-bg-surface p-4">
    <h2 className="text-sm font-semibold"><SfProjectMessage id="/source_6c34a8e3667fd4f96661251a" /></h2>
    <p className="text-xs text-text-muted"><SfProjectMessage id="/source_bce65147e73948fde4552b15" /></p>
    {candidate.selectedOptionKey && <p className="text-xs text-text-muted"><SfProjectMessage id="/source_426101f87a8fe1150d7fc8bb" /></p>}
    {candidate.unavailableReason && <p role="status" className="text-xs text-warning">{candidate.unavailableReason}</p>}
    <div className="grid gap-3 md:grid-cols-2">{candidate.options.map((option, i) => <article key={option.key} className="space-y-3 rounded border border-border bg-bg-base p-3">
      <h3 className="text-xs font-semibold"><SfProjectMessage id="/source_4a3639f0e4287f32728d9a4d" params={{p0: (i + 1)}} /></h3><p className="whitespace-pre-wrap text-sm">{option.text}</p>
      <button disabled={props.disabled || !!candidate.unavailableReason || !!candidate.selectedOptionKey && candidate.selectedOptionKey !== option.key} onClick={() => props.onChoose(option.key)} className="rounded bg-accent px-3 py-2 text-xs text-white disabled:opacity-40">{candidate.selectedOptionKey === option.key ? <SfProjectMessage2 id="/source_706ca6b26d230d6c451d1e9f" /> : <SfProjectMessage2 id="/source_906469048cd228af17fed89c" params={{p0: (`${(i + 1)}`)}} />}</button>
    </article>)}</div>
    <button disabled={props.disabled} onClick={props.onCancel} className="rounded border border-border px-3 py-2 text-xs"><SfProjectMessage id="/source_1595d9869de3bed6fa0662e8" /></button>
  </section>
}
