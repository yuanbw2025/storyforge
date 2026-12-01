import { getLang, useTranslation } from '../../i18n'

import { comicUiTextV1, comicFailureTextV1 } from '../../i18n/comic-ui'
import { useEffect, useRef, useState } from 'react'
import type { AdaptationProject, AdaptationSourceUnit, ComicTargetSpecV1, WorkspaceScope } from '../../lib/types'
import { updateComicTargetSpecV1, readComicAuthorDraft, saveComicAuthorDraft } from '../../lib/comic/authoring'
import { assertComicTargetSpecV1 } from '../../lib/adaptation/contracts'
import { queueCandidateDraftV1, flushCandidateDraftsV1 } from '../../lib/agent/candidate-draft-coordinator'
import { registerPendingDraftFlusherV1, flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import ComicSource from './ComicSource'
import ComicTargetFields from './ComicTargetFields'

type ComicRoot = AdaptationProject & { medium: 'comic' }
interface TargetEditorProps { scope: WorkspaceScope; root: ComicRoot; onChanged: () => Promise<void> }

export default function ComicSourcePanel({ scope, root, units, onChanged }: TargetEditorProps & { units: AdaptationSourceUnit[] }) {
  useTranslation()

  if (!root.id || root.projectId !== scope.projectId || root.worldId !== scope.worldId || root.workId !== scope.workId) {
    return <p role="status">{comicUiTextV1(getLang(), 'msg_0376e33b33')}</p>
  }
  // A new owner resets the editor; metadata/revision refreshes keep local input.
  const ownerKey = `${scope.projectId}:${scope.worldId}:${scope.workId}:${root.id}`
  return <><ComicSource key={`source:${ownerKey}`} scope={scope} root={root} units={units} />
    <ComicTargetEditor key={`target:${ownerKey}`} scope={scope} root={root} onChanged={onChanged} /></>
}

function ComicTargetEditor({ scope, root, onChanged }: TargetEditorProps) {
  useTranslation()

  // Keep the rendered text and its write basis in the same snapshot.
  const [draft, setDraft] = useState(() => ({ spec: root.targetSpec, scope: { ...scope },
    revision: root.revision, key: `target:r${root.revision}` }))
  const spec = draft.spec
  const [failure, setError] = useState<unknown>('')
  const error = comicFailureTextV1(getLang(), failure)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loaded, setLoaded] = useState(false)
  const edited = useRef(false), active = useRef(true), readingRevision = useRef<number | null>(null)
  const prefix = `comic:${scope.workId}:`
  useEffect(() => { active.current = true; return () => { active.current = false } }, [])
  useEffect(() => {
    if (edited.current || readingRevision.current === root.revision
      || (readingRevision.current !== null && (loading || !loaded))) return
    const revision = root.revision
    readingRevision.current = revision
    const basis = { scope: { ...scope }, revision, key: `target:r${revision}` }
    setDraft({ ...basis, spec: root.targetSpec }); setLoading(true); setLoaded(false); setError('')
    // Same-revision metadata does not cancel/restart this real read. Dirty
    // input retains its original revision rather than borrowing a later CAS.
    void readComicAuthorDraft(basis.scope, basis.key,getLang()).then(text => {
      if (!active.current || readingRevision.current !== revision) return
      if (!edited.current) {
        const next: ComicTargetSpecV1 = text ? JSON.parse(text) : root.targetSpec
        assertComicTargetSpecV1(next)
        if (text) edited.current = true
        setDraft({ ...basis, spec: next })
      }
      setLoaded(true)
    }).catch(cause => {
      if (active.current && readingRevision.current === revision) setError(cause)
    }).finally(() => {
      if (active.current && readingRevision.current === revision) setLoading(false)
    })
  }, [scope, root.revision, root.targetSpec, loading, loaded])
  useEffect(() => registerPendingDraftFlusherV1(() => flushCandidateDraftsV1(prefix)), [prefix])
  const change = (next: ComicTargetSpecV1) => {
    if (!active.current || busy || root.status === 'complete') return
    edited.current = true; setDraft({ ...draft, spec: next })
    const { scope: owner, key } = draft
    queueCandidateDraftV1({ key: prefix + key, draft: JSON.stringify(next),
      persist: text => saveComicAuthorDraft(owner, key, text,getLang()),
      onError: cause => { if (active.current) setError(cause) } })
  }
  const save = async () => {
    if (loading || (!loaded && !edited.current) || busy || root.status === 'complete') return
    const { scope: owner, revision } = draft
    setBusy(true); setError('')
    try {
      await flushPendingEditsV1()
      if (!active.current) return
      await updateComicTargetSpecV1({ scope: owner, expectedRevision: revision, targetSpec: spec })
      if (active.current) { setLoaded(true); edited.current = false; await onChanged() }
    } catch (cause) { if (active.current) setError(cause) }
    finally { if (active.current) setBusy(false) }
  }
  return <section className="cp-planning"><h3>{comicUiTextV1(getLang(), 'msg_7a316797ac')}</h3>
    <p>{comicUiTextV1(getLang(), 'msg_cfc4dcd3dd')}</p>
    {error && <p role="alert">{error}</p>}
    <fieldset disabled={busy || root.status === 'complete'}><div className="cp-fields">
      <ComicTargetFields value={spec} onChange={change} /></div>
      <button className="primary" disabled={loading || (!loaded && !edited.current)} onClick={() => void save()}>{comicUiTextV1(getLang(), 'msg_5b773522ee')}</button>
    </fieldset>
  </section>
}
