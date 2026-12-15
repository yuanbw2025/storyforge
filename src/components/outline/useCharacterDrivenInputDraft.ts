import { useCallback, useEffect, useRef, useState } from 'react'
import type { CharacterDrivenPlan, CharacterDrivenPlanArc, WorkspaceScope } from '../../lib/types'
import { useCharacterDrivenPlanStore } from '../../stores/character-driven-plan'
import { assertCharacterDrivenInputExpectedV1, characterDrivenInputKeyV1, characterDrivenPlanInputKeyV1, characterDrivenPlanUidV1, readCharacterDrivenInputSourceV1 } from '../../lib/authoring/character-driven-input-save'
import { parseCharacterDrivenPlanArcs } from '../../lib/types'
import { registerPendingDraftFlusherV1 } from '../../lib/authoring/pending-edit-coordinator'
import { OutlineRulesUiErrorV1 } from '../../i18n/outline-rules-ui-source'
import { useBeforeUnload } from '../../hooks/useBeforeUnload'

type Input = { arcs: CharacterDrivenPlanArc[]; userHint: string }
const empty = (): Input => ({ arcs: [], userHint: '' })

/** Local form drafts only. The original plan store owns every write. */
export function useCharacterDrivenInputDraft(plan: CharacterDrivenPlan | null, scope: WorkspaceScope | undefined, confirmed: boolean) {
  const saveInputs = useCharacterDrivenPlanStore().saveInputs
  const save = useRef(saveInputs); save.current = saveInputs
  const [input, setInput] = useState<Input>(empty)
  const [error, setError] = useState(''), [readError, setReadError] = useState('')
  const [errorCause, setErrorCause] = useState<unknown>(null), [readErrorCause, setReadErrorCause] = useState<unknown>(null)
  const failedCause = useRef<unknown>(null)
  const [saving, setSaving] = useState(false), [composing, setComposing] = useState(false), [sourceReady, setSourceReady] = useState(false)
  const [saved, setSaved] = useState<CharacterDrivenPlan | null>(null)
  const draft = useRef<Input>(empty()), baseline = useRef(''), dirty = useRef(false), failed = useRef(''), composition = useRef(false)
  const pending = useRef<Promise<void> | null>(null)
  const owner = useRef<{ key: string; scope?: WorkspaceScope; row: CharacterDrivenPlan; confirmed: boolean; save: typeof saveInputs;
    recovery?: { row: CharacterDrivenPlan; input: Input } } | null>(null)
  const scopeKey = scope ? `${scope.projectId}:${scope.worldId}:${scope.workId}` : ''
  const key = `${scopeKey}:${plan?.id}:${plan?.createdAt}:${plan ? characterDrivenPlanUidV1(plan) : ''}`
  const desired = useRef(key); desired.current = key

  useEffect(() => {
    if (dirty.current || pending.current || composition.current) return
    let active = true
    setSourceReady(false); setReadError(''); setReadErrorCause(null); setSaved(null)
    if (!plan?.id) { owner.current = null; draft.current = empty(); baseline.current = characterDrivenInputKeyV1(draft.current); setInput(draft.current); return }
    const selected = structuredClone(plan), frozenScope = scope ? { ...scope } : undefined
    const load = confirmed && frozenScope ? readCharacterDrivenInputSourceV1(selected.id!, frozenScope) : Promise.resolve(selected)
    void load.then(row => {
      if (!active || desired.current !== key || dirty.current || pending.current || composition.current) return
      if (characterDrivenPlanUidV1(row) !== characterDrivenPlanUidV1(selected) || row.createdAt !== selected.createdAt) throw new OutlineRulesUiErrorV1('errorPlanIdentity')
      const next = { arcs: parseCharacterDrivenPlanArcs(row.arcs), userHint: row.userHint }
      if (typeof next.userHint !== 'string') throw new OutlineRulesUiErrorV1('errorPlanRequirements')
      owner.current = { key, scope: frozenScope, row, confirmed, save: save.current }
      draft.current = next; baseline.current = characterDrivenInputKeyV1(next); setInput(next)
      failed.current = ''; failedCause.current = null; setError(''); setErrorCause(null); setSourceReady(true); if (confirmed) setSaved(row)
    }).catch(cause => { if (active && desired.current === key) { setReadError(cause instanceof Error ? cause.message : new OutlineRulesUiErrorV1('errorRead').message); setReadErrorCause(cause) } })
    return () => { active = false }
  }, [key, plan?.id, plan?.createdAt, plan?.updatedAt, scopeKey, confirmed]) // eslint-disable-line react-hooks/exhaustive-deps

  const flush = useCallback(async (retry = false, force = false): Promise<void> => {
    if (composition.current) throw new OutlineRulesUiErrorV1('errorPlanComposing')
    if (failed.current && !retry) throw failedCause.current ?? new OutlineRulesUiErrorV1('errorPlanSave')
    if (pending.current) return pending.current
    if (!dirty.current && !force) return
    if (!owner.current || owner.current.key !== desired.current) throw new OutlineRulesUiErrorV1('errorPlanTarget')
    const target = owner.current
    if (force && target.confirmed && target.row.status === 'draft' && !dirty.current) return
    failed.current = ''; failedCause.current = null; setError(''); setErrorCause(null); setSaving(true)
    let submitted: Input | undefined
    const operation = (async () => {
      if (retry && target.recovery && target.scope) {
        const actual = await readCharacterDrivenInputSourceV1(target.row.id!, target.scope)
        assertCharacterDrivenInputExpectedV1(actual, target.recovery.row)
        target.row = actual; baseline.current = characterDrivenPlanInputKeyV1(actual); setSaved(actual)
        if (characterDrivenInputKeyV1(draft.current) === characterDrivenInputKeyV1(target.recovery.input)) {
          draft.current = { arcs: parseCharacterDrivenPlanArcs(actual.arcs), userHint: actual.userHint }; setInput(draft.current)
        }
        dirty.current = characterDrivenInputKeyV1(draft.current) !== baseline.current
        target.recovery = undefined
      }
      let first = force
      while (first || dirty.current) {
        first = false
        if (composition.current) break
        const snapshot = draft.current
        submitted = snapshot
        let actual: CharacterDrivenPlan | undefined
        if (target.confirmed && target.scope) actual = await target.save(target.row.id!, snapshot, { scope: target.scope, expected: target.row })
        else await target.save(target.row.id!, snapshot)
        const next = actual ? { arcs: parseCharacterDrivenPlanArcs(actual.arcs), userHint: actual.userHint } : snapshot
        if (actual && (actual.id !== target.row.id || characterDrivenPlanUidV1(actual) !== characterDrivenPlanUidV1(target.row)
          || next.userHint !== snapshot.userHint || next.arcs.length !== snapshot.arcs.length
          || next.arcs.some((arc, index) => ['name', 'role', 'initialState', 'targetState'].some(field => Reflect.get(arc, field) !== Reflect.get(snapshot.arcs[index], field))))) throw new OutlineRulesUiErrorV1('errorPlanReceipt')
        if (actual) { target.row = actual; setSaved(actual) }
        baseline.current = characterDrivenInputKeyV1(next)
        if (draft.current === snapshot) { draft.current = next; setInput(next) }
        dirty.current = characterDrivenInputKeyV1(draft.current) !== baseline.current
      }
    })().catch(cause => {
      const committed = cause && typeof cause === 'object' ? Reflect.get(cause, 'committedCharacterDrivenInputsV1') as CharacterDrivenPlan | undefined : undefined
      if (submitted && committed && committed.id === target.row.id && characterDrivenPlanUidV1(committed) === characterDrivenPlanUidV1(target.row)) target.recovery = { row: structuredClone(committed), input: submitted }
      dirty.current = true; failed.current = cause instanceof Error ? cause.message : new OutlineRulesUiErrorV1('errorPlanSave').message
      failedCause.current = cause; setErrorCause(cause); setError(failed.current); throw cause
    }).finally(() => { pending.current = null; setSaving(false) })
    pending.current = operation
    return operation
  }, [])
  useEffect(() => registerPendingDraftFlusherV1(async () => {
    await flush()
    if (dirty.current || composition.current || failed.current) throw failedCause.current ?? new OutlineRulesUiErrorV1('errorPlanUnsaved')
  }), [flush])
  useBeforeUnload(dirty.current || saving || composing || Boolean(error))
  const change = (next: Input) => {
    draft.current = structuredClone(next); dirty.current = characterDrivenInputKeyV1(next) !== baseline.current || Boolean(failed.current)
    setInput(draft.current)
  }
  const status = error ? 'failed' : saving ? 'saving' : dirty.current || composing ? 'dirty'
    : confirmed && saved && owner.current?.key === key && characterDrivenPlanInputKeyV1(saved) === characterDrivenInputKeyV1(input) ? 'saved' : 'unconfirmed'
  return { ...input, error, readError, errorCause, readErrorCause, sourceReady, status,
    setArcs: (arcs: CharacterDrivenPlanArc[]) => change({ ...draft.current, arcs }),
    setUserHint: (userHint: string) => change({ ...draft.current, userHint }), flush,
    compositionStart: () => { composition.current = true; setComposing(true) },
    compositionEnd: () => { composition.current = false; setComposing(false) },
  }
}
