import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import {useTranslation as useSfHelperLocale} from "../../i18n"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ProductProductionBriefV3 } from '../../lib/types'
import { parseTtrpgOpenProductionReviewDraftV1 } from '../../lib/ttrpg/open-production-review'
import type { TtrpgOpenProductionReviewOwnerV1 } from '../../lib/ttrpg/open-production-review-service'
import type { TtrpgOpenProductionReviewTaskV1 } from '../../lib/ttrpg/open-production-review'

/** An editor for the existing authorDraftJson, not a second confirmation store. */
export default function TtrpgOpenProductionReview(props: ({ owner: TtrpgOpenProductionReviewOwnerV1; taskKey?: never }
  | { owner?: never; taskKey: TtrpgOpenProductionReviewTaskV1 }) & {
  brief: NonNullable<ProductProductionBriefV3['ttrpgOpen']>
  value: string
  onChange: (text: string) => void
  disabled: boolean
}) {
  useSfHelperLocale()

  const taskKey = props.owner?.taskKey ?? props.taskKey!
  const [reading, setReading] = useState(false), [error, setError] = useSfProjectMessageState(''), [page, setPage] = useState(0)
  const active = useRef(true), serial = useRef(0), current = useRef(props)
  current.current = props
  useEffect(() => { setError('') }, [props.value, setError])
  useEffect(() => {
    const generation = serial
    active.current = true
    return () => { active.current = false; generation.current++ }
  }, [])
  const parsed = useMemo(() => {
    if (!props.value.trim()) return null
    try { return { draft: parseTtrpgOpenProductionReviewDraftV1(taskKey, props.value, props.brief), error: '' } }
    catch (e) { return { draft: null, error: e instanceof Error ? e.message : String(e) } }
  }, [props.value, taskKey, props.brief])
  const draft = parsed?.draft
  const total = draft?.kind === 'facts' ? draft.artifact.factPolicy.length : draft?.kind === 'rules'
    ? draft.artifact.characterTemplates.reduce((sum, actor) => sum + Object.keys(actor.attributeMappings).length, 0) : 0
  const confirmed = draft?.kind === 'facts' ? draft.artifact.factPolicy.filter(item => item.authorConfirmed).length : draft?.kind === 'rules'
    ? draft.artifact.characterTemplates.reduce((sum, actor) => sum + Object.values(actor.attributeMappings).filter(item => item.authorConfirmed).length, 0) : 0
  const count = draft?.kind === 'facts' ? draft.artifact.factPolicy.length : draft?.artifact.characterTemplates.length ?? 0
  const pageSize = draft?.kind === 'facts' ? 25 : 5, pages = Math.max(1, Math.ceil(count / pageSize)), shownPage = Math.min(page, pages - 1)
  const load = async () => {
    const captured = current.current, token = ++serial.current
    if (!captured.owner) return
    setReading(true); setError('')
    try {
      const { readTtrpgOpenProductionReviewDraftV1 } = await import('../../lib/ttrpg/open-production-review-service')
      const text = await readTtrpgOpenProductionReviewDraftV1(captured.owner)
      if (!active.current || token !== serial.current
        || JSON.stringify(current.current.owner) !== JSON.stringify(captured.owner)) return
      if (current.current.value !== captured.value) throw new SfProjectCopyError("/source_8dcb2c3b1f10092ce624377c", '读取期间修订稿已变化，保留你的修改；需要时可清空后重新读取。')
      captured.onChange(text); setPage(0)
    } catch (e) {
      if (active.current && token === serial.current) setError(preserveSfProjectMessage(e, e instanceof Error ? e.message : String(e)))
    } finally { if (active.current && token === serial.current) setReading(false) }
  }
  const checkboxClass = 'mr-2 accent-accent'
  const cardClass = 'rounded border border-border bg-bg-base p-3'
  return <section className="mt-4 rounded border border-accent/40 bg-accent/5 p-4 text-xs text-text-primary" data-testid="ttrpg-open-production-review">
    <h3 className="font-semibold">{taskKey === 'ttrpg.open.source-facts' ? <SfProjectMessage2 id="/source_131964978e0aa501825d613f" /> : <SfProjectMessage2 id="/source_c9c1f5874e66ff57fd75d53c" />}</h3>
    <p className="my-2 leading-5 text-text-muted"><SfProjectMessage id="/source_5cfb2ca9cfaf37dbbe586310" /></p>
    {props.owner && !props.value.trim() && <button type="button" className="rounded border border-accent/40 px-3 py-2" disabled={props.disabled || reading} onClick={() => { void load() }}>
      {reading ? <SfProjectMessage2 id="/source_9278d222e282f81856e55a3e" /> : <SfProjectMessage2 id="/source_7d35ef697f2fd0a25e1c95d6" />}
    </button>}
    {parsed?.error && <p role="alert" className="my-2 text-error"><SfProjectMessage id="/source_9556cc46b8abd5d72a9d592c" params={{p0: (parsed.error)}} /></p>}
    {draft && <>
      <p className="my-3" role="status"><SfProjectMessage id="/source_af0f119d67b4b9e8a206c7e0" params={{p0: (confirmed), p1: (total)}} /></p>
      <fieldset disabled={props.disabled || reading} className="grid gap-3">
        {draft.kind === 'facts' ? draft.artifact.factPolicy.slice(shownPage * pageSize, (shownPage + 1) * pageSize).map(item => <article key={item.fact.factKey} className={cardClass}>
          <label className="block font-medium"><SfProjectMessage id="/source_77d7266b0f232b578757e42a" params={{p0: (<input type="checkbox" className={checkboxClass} checked={item.authorConfirmed}
            onChange={event => {
              const artifact = structuredClone(draft.artifact)
              artifact.factPolicy.find(row => row.fact.factKey === item.fact.factKey)!.authorConfirmed = event.target.checked
              props.onChange(JSON.stringify(artifact))
            }} />), p1: (item.fact.factKey)}} /></label>
          <p className="mt-2 break-words leading-5">{item.fact.subjectRef} · {item.fact.predicateKey} · {item.fact.objectRef ?? '—'}：{JSON.stringify(item.fact.canonicalValue)}</p>
          <p className="mt-1 text-text-muted"><SfProjectMessage id="/source_0bef29f6b3652cd9af37a68f" params={{p0: (item.fact.authority === 'invariant' ? getSfHelperCopy().text("/source_473673433c6ae6ef89ea979a") : getSfHelperCopy().text("/source_7f46a970bc19316948b75c2f")), p1: (item.fact.owner), p2: (item.fact.audience)}} /></p>
          {!!item.fact.knownByActorKeys.length && <p className="mt-1 break-words text-text-muted"><SfProjectMessage id="/source_060ceb6ef2267a83ced71edb" params={{p0: (item.fact.knownByActorKeys.join('、'))}} /></p>}
          <details className="mt-2"><summary className="cursor-pointer"><SfProjectMessage id="/source_40cd6b4c1eb36fb4abfee6b1" /></summary>
            {item.fact.sourceFieldRefs.map((ref, index) => <p key={index} className="mt-2 break-all font-mono text-[10px]">{ref.resourceKey} · {ref.fieldPath}<br />{ref.contentHash}</p>)}
            {!item.fact.sourceFieldRefs.length && <p><SfProjectMessage id="/source_f451eda76341c6ea33771ef5" /></p>}
          </details>
        </article>) : draft.artifact.characterTemplates.slice(shownPage * pageSize, (shownPage + 1) * pageSize).map(actor => <article key={actor.characterKey} className={cardClass}>
          <h4 className="font-semibold">{actor.name}</h4><p className="my-2 break-words text-text-muted"><SfProjectMessage id="/source_f961339e79bbcfc11235fada" params={{p0: (actor.characterKey), p1: (actor.role === 'player' ? getSfHelperCopy().text("/source_4d9fb9f3e16c900b96f9aa86") : 'NPC'), p2: (actor.controller), p3: (actor.seatKey ?? '—')}} /></p>
          {Object.entries(actor.attributeMappings).map(([key, mapping]) => <div key={key} className="mt-2 rounded bg-bg-elevated p-3">
            <label className="block"><SfProjectMessage id="/source_9e4d76d6951d72eeffe814d0" params={{p0: (<input type="checkbox" className={checkboxClass} checked={mapping.authorConfirmed}
              onChange={event => {
                const artifact = structuredClone(draft.artifact)
                artifact.characterTemplates.find(row => row.characterKey === actor.characterKey)!.attributeMappings[key].authorConfirmed = event.target.checked
                props.onChange(JSON.stringify(artifact))
              }} />), p1: (actor.name), p2: (props.brief.rulePack.attributes.find(attr => attr.key === key)?.name ?? key), p3: (mapping.value)}} /></label>
            <p className="mt-2 whitespace-pre-wrap leading-5">{mapping.derivationRule}</p><p className="mt-1 break-words text-text-muted"><SfProjectMessage id="/source_417e033cbbb71574f24a28d8" params={{p0: (mapping.sourceRefs.join('、') || getSfHelperCopy().text("/source_8e14c8a89a895168761cca11"))}} /></p>
          </div>)}
          <details className="mt-3"><summary className="cursor-pointer"><SfProjectMessage id="/source_b29c52d67edb4bc3aa0d5dc0" /></summary><pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap break-all text-[10px]">{JSON.stringify(actor, null, 2)}</pre></details>
        </article>)}
      </fieldset>
      {pages > 1 && <div className="mt-3 flex items-center gap-3"><button type="button" disabled={shownPage === 0} onClick={() => setPage(shownPage - 1)}><SfProjectMessage3 id="/source_e2b31088013cf2294824ecfa" /></button><span>{shownPage + 1}/{pages}</span><button type="button" disabled={shownPage + 1 === pages} onClick={() => setPage(shownPage + 1)}><SfProjectMessage3 id="/source_9b6cb8c0cf1e185ebc7dc1c0" /></button></div>}
    </>}
    {error && <p role="alert" className="mt-3 text-error">{error}</p>}
  </section>
}
