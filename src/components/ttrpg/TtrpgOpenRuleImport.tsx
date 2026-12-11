import { useTranslation } from '../../i18n'
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage, renderProjectUiMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { useEffect,useMemo,useRef,useState } from 'react'
import type { TtrpgRulePackRecordV1,WorkspaceScope } from '../../lib/types'
import type { RulePackV2 } from '../../lib/ttrpg/open-contract'
import { parseRulePackV2 } from '../../lib/ttrpg/rule-pack-v2'
import { saveTtrpgRulePackV2 } from '../../lib/ttrpg/rule-pack-library'
import { createStoryForgeOpenRulePackV2 } from '../../lib/ttrpg/storyforge-open-rule-pack'

/** Explicit author import uses the existing scoped rule owner and immutable identity check. */
export default function TtrpgOpenRuleImport({ scope,onSaved }: {
  scope: WorkspaceScope;onSaved: (record: TtrpgRulePackRecordV1) => void
}) {
  const { lang } = useTranslation()
  const [selection,setSelection] = useState<{ kind: 'builtin' } | { kind: 'file'; rulePack: RulePackV2 } | null>(null),[error,setError] = useSfProjectMessageState(''),[busy,setBusy] = useState(false)
  const preview = useMemo(() => {
    try { return { candidate: selection?.kind === 'builtin' ? createStoryForgeOpenRulePackV2(lang) : selection?.rulePack ?? null } }
    catch (cause) { return { error: preserveSfProjectMessage(cause, String(cause), 'string') } }
  }, [selection, lang])
  const candidate = preview.candidate
  const errorText = error || (preview.error ? renderProjectUiMessage(preview.error)() : '')
  const revision = useRef(0),active = useRef(true),saved = useRef(onSaved)
  useEffect(() => { saved.current = onSaved },[onSaved])
  useEffect(() => { active.current = true;return () => { active.current = false } },[])
  return <section className="md:col-span-2" data-testid="ttrpg-open-rule-import">
    <h4><SfProjectMessage id="/source_6098ec8ef41b61dcc3e8f778" /></h4>
    <p><SfProjectMessage id="/source_2feca728a34f573932c955d9" /></p>
    <button className="lf-action" type="button" disabled={busy} onClick={() => {
      ++revision.current;setSelection(null);setError('')
      try { setSelection({ kind: 'builtin' }) } catch (e) { setError(preserveSfProjectMessage(e, String(e), "string")) }
    }}><SfProjectMessage id="/source_5823d58d5a7bdb914c00b423" /></button>
    <label><SfProjectMessage id="/source_028098168bc473bf290881ee" params={{p0: (<input type="file" accept=".json,application/json" disabled={busy} onChange={event => {
      const file = event.target.files?.[0],request = ++revision.current
      setSelection(null);setError('')
      if (!file) return
      if (file.size > 1_048_576) { setError(new SfProjectCopyText("/source_e78c8927c13e3ce7c43ff65e", '规则文件不能超过 1 MB'));return }
      void file.text().then(text => {
        const parsed = parseRulePackV2(JSON.parse(text))
        if (active.current && request === revision.current) setSelection({ kind: 'file', rulePack: parsed })
      }).catch(e => { if (active.current && request === revision.current) setError(preserveSfProjectMessage(e, String(e), "string")) })
    }} />)}} /></label>
    {candidate && <div data-testid="ttrpg-open-rule-candidate">
      <p><SfProjectMessage id="/source_cd5d4a3c8ec234f49452e70e" params={{p0: (candidate.title), p1: (candidate.ruleSystemVersion), p2: (candidate.actions.length), p3: (candidate.interactionBindings?.length ?? 0)}} /></p>
      <p>{candidate.description}</p>
      <p>{candidate.license.name} · {candidate.license.attribution}</p>
      <p><SfProjectMessage id="/source_5132a1728df95353d0690fb4" params={{p0: (candidate.genericChecks.length), p1: (candidate.oracles.length)}} /></p>
      <details><summary><SfProjectMessage id="/source_e3fde859a3d914061c36cede" /></summary>{candidate.compendium.map(entry => <article key={entry.key}><h5>{entry.title}</h5><p>{entry.body}</p></article>)}</details>
      <ul>{candidate.interactionBindings?.map(binding => <li key={binding.interactionKey}><SfProjectMessage id="/source_acee3d2aef901867eace0f30" params={{p0: (binding.title), p1: (binding.timeCostWorldTurns)}} /></li>)}</ul>
      <p><SfProjectMessage id="/source_ab6b98abb8b7a211d27ae9a3" /></p>
      <button className="lf-action" type="button" disabled={busy} onClick={() => {
        setBusy(true);setError('')
        void saveTtrpgRulePackV2({ scope,rulePack: candidate,status: 'validated',immutable: true }).then(record => {
          if (active.current) { saved.current(record);setSelection(null) }
        }).catch(e => { if (active.current) setError(preserveSfProjectMessage(e, String(e), "string")) }).finally(() => { if (active.current) setBusy(false) })
      }}>{busy ? <SfProjectMessage3 id="/source_047865d369729ee2b1ed46e1" /> : <SfProjectMessage2 id="/source_41ca5db8c3f1b10319ab3772" />}</button>
    </div>}
    {errorText && <p role="alert">{errorText}</p>}
  </section>
}
