import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import {useEffect, useMemo, useRef, useState} from 'react'
import {useTranslation} from '../../i18n'
import type {WorkspaceScope} from '../../lib/types'
import {createChatStarterDraftV1, listChatStarterExperiencesV1, previewChatStarterExperienceV1} from '../../lib/character-interaction/starter-experiences'

/** Author-only, opt-in entry. The normal blank Work keeps its current mode. */
export default function StarterExperiences({disabled, onCreated}: {disabled: boolean; onCreated: (scope: WorkspaceScope) => void | Promise<void>}) {
  const sfProjectCopy = useSfProjectCopy()
  const {lang} = useTranslation()

  const [enabled, setEnabled] = useState(false), [error, setError] = useSfProjectMessageState(''), [busy, setBusy] = useState(false)
  const [previewId, setPreviewId] = useState<string | null>(null)
  const preview = useMemo(() => previewId === null ? null : previewChatStarterExperienceV1(previewId, lang), [previewId, lang])
  const working = useRef(false), generation = useRef(0), created = useRef<WorkspaceScope | null>(null)
  useEffect(() => () => {generation.current++}, [])
  const createFromPreview = async () => {
    if (!preview || disabled || working.current) return
    const id = generation.current
    working.current = true; setBusy(true); setError('')
    try {
      // A navigation failure retries the same created Work, not its creation.
      const scope = created.current ?? (await createChatStarterDraftV1(preview.id, lang)).scope
      created.current = scope
      if (generation.current === id) await onCreated(scope)
    } catch (cause) {if (generation.current === id) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))}
    finally {if (generation.current === id) {working.current = false; setBusy(false)}}
  }
  return <section className="lf-paper" aria-label={sfProjectCopy.text("/source_17d741911ed516e96024054a")}>
    <label><SfProjectMessage id="/source_bca96eef4bb4ebbee290dc72" params={{p0: (<input type="checkbox" checked={enabled} disabled={disabled || busy} onChange={event => {
      generation.current++; setEnabled(event.target.checked); setPreviewId(null); setError(''); created.current = null
    }}/>)}} /></label>
    {enabled && <div className="space-y-3">
      <p><SfProjectMessage id="/source_3908bbb0637b442f703b542d" /></p>
      <p><SfProjectMessage id="/source_4f73d00674a7060c7aa9a34a" /></p>
      {listChatStarterExperiencesV1(lang).map(item => <article key={item.id} className="rounded border border-border p-3">
        <h3>{item.title} · {item.category}</h3><p>{item.summary}</p>
        <button type="button" className="lf-action" disabled={disabled || busy} onClick={() => {
          generation.current++; setPreviewId(item.id); setError(''); created.current = null
        }}><SfProjectMessage id="/source_08085f21242ddeb88758c8ab" params={{p0: (item.title)}} /></button>
      </article>)}
      {preview && <section aria-label={sfProjectCopy.text("/source_e00282be40c88dd5eb57add2")} className="space-y-3 rounded border border-border p-3">
        <h3>{preview.title}</h3><p>{preview.worldRequirement}</p>
        <h4><SfProjectMessage2 id="/source_7ce2ec01d363c98f273345ac" /></h4><p>{preview.settings.playerRole}</p>
        <h4><SfProjectMessage id="/source_fa8160820505cfd1080c8d47" /></h4><p>{preview.settings.openingSituation}</p>
        <h4><SfProjectMessage id="/source_1d2807950f1feaab5db95fc4" /></h4><p>{preview.settings.experience}</p>
        <h4><SfProjectMessage id="/source_4595f2e211d2c91091da73ee" /></h4><p className="whitespace-pre-wrap">{preview.settings.contentBoundaries}</p>
        <details><summary><SfProjectMessage id="/source_a90a953b1a675ed8fdbefe69" /></summary>{preview.settings.privateCharacters!.map(character => <article key={character.characterKey} className="my-3">
          <h4>{character.name}</h4><p>{character.identity}</p><p>{character.background}</p><p>{character.personality}</p><p>{character.voice}</p>
        </article>)}</details>
        <p><SfProjectMessage id="/source_4f32893335dadf2eda93fcbb" /></p>
        <button type="button" className="lf-action lf-action-primary" disabled={disabled || busy} onClick={() => void createFromPreview()}><SfProjectMessage id="/source_a9c70f320accec9134f21348" /></button>
        <button type="button" className="lf-action" disabled={busy} onClick={() => {generation.current++; setPreviewId(null); setError(''); created.current = null}}><SfProjectMessage id="/source_0d702102c9485674acf2ceaa" /></button>
      </section>}
    </div>}
    {busy && <p role="status"><SfProjectMessage id="/source_6de6edcef46dadea21715c32" /></p>}
    {error && <p role="alert">{error}</p>}
  </section>
}
