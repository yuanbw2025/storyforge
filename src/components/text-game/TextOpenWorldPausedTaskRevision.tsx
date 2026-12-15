import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useState } from 'react'
import type { TextOpenWorldContentRevisionV1, WorkspaceScope } from '../../lib/types'
import { listTextOpenWorldPausedRevisionTargetsV1 } from '../../lib/open-world/production-content-revision'

type Target = Awaited<ReturnType<typeof listTextOpenWorldPausedRevisionTargetsV1>>[number]

export default function TextOpenWorldPausedTaskRevision(props: {
  scope: WorkspaceScope; productionId: number; controlEpoch: number; busy: boolean;
  onSubmit: (revision: TextOpenWorldContentRevisionV1) => void
}) {
 const sfDisplayCopy=useSfDisplayCopy()
const LABELS: Record<string, string> = {
  'p2.experience-design': sfDisplayCopy.text("/source_bc8c6ba098c207fb498a959a"), 'p2.gameplay-ruleset': sfDisplayCopy.text("/source_3e890d601a164899cc40a8fd"),
  'p2.presentation-profile': sfDisplayCopy.text("/source_ca02ad0b6db9fa1a10e74f8f"), 'p3.story-architecture': sfDisplayCopy.text("/source_d6b278d5e8c1c7343c398167"),
  'p4.region-skeleton': sfDisplayCopy.text("/source_15abd47c3e35be40b32cf44e"), 'p4.player-build': sfDisplayCopy.text("/source_abc9c45a99f286a4a44cbd43"),
  'p5.mainline': sfDisplayCopy.text('/source_6c36146b3baf29f2bd75ec30'), 'p6.significant-threads': sfDisplayCopy.text("/source_81585d6cccaa7ad16abf3409"),
  'p7.region-narrative-packs': sfDisplayCopy.text("/source_6ccda46640f9a7f4b313114e"), 'p8.quest-skeletons': sfDisplayCopy.text("/source_07693b366cc0f44a8df13edd"),
  'p8.catalog.progression': sfDisplayCopy.text("/source_f081cc10407eefa6f7a0bce3"), 'p8.catalog.encounters': sfDisplayCopy.text("/source_1cf797a7bf9460f43c153e2a"),
  'p8.catalog.items-rewards': sfDisplayCopy.text("/source_a121727a62a99eee3a62927f"), 'p8.catalog.crafting-economy': sfDisplayCopy.text("/source_3c5e83ff186234e259f566f4"),
  'p8.catalog.npc-runtime': sfDisplayCopy.text("/source_a3e38797e69831f137c73d49"), 'p8.catalog.map-interactions': sfDisplayCopy.text("/source_bbc373642daf200ae98c53df"),
  'p8f.quest-finalize': sfDisplayCopy.text("/source_f7ef312d10cd41b1432f96c4"), 'p9.scene-scripts': sfDisplayCopy.text("/source_742213e814f92ffa71e57771"), 'p10.system-finalize': sfDisplayCopy.text("/source_3eb621eb41cca699b27d6f34"),
}

  const sfProjectCopy = useSfProjectCopy()

  const [targets, setTargets] = useState<Target[] | null>(null)
  const [selection, setSelection] = useState('')
  const [note, setNote] = useState('')
  const [draft, setDraft] = useState('')
  const [error, setError] = useSfProjectMessageState('')
  useEffect(() => {
    let current = true
    setTargets(null); setSelection(''); setNote(''); setDraft(''); setError('')
    void listTextOpenWorldPausedRevisionTargetsV1({ scope: props.scope, productionId: props.productionId })
      .then(rows => { if (current) setTargets(rows) })
      .catch(cause => { if (current) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) })
    return () => { current = false }
  }, [props.scope, props.productionId, props.controlEpoch, setError])
  const selected = targets?.find(row => row.taskKey === selection)
  return <details className="mt-5 rounded border border-border bg-bg-elevated p-5" data-testid="open-world-paused-content-revision">
    <summary className="cursor-pointer text-sm font-semibold"><SfProjectMessage id="/source_d4a1a5cc332aef6b0721dc0a" /></summary>
    <p className="my-3 text-xs leading-6 text-text-muted"><SfProjectMessage id="/source_23702d403bc40d2ec0806cff" /></p>
    {error && <p role="alert" className="text-xs text-error">{error}</p>}
    {!error && targets == null && <p className="text-xs text-text-muted"><SfProjectMessage id="/source_761d8738ada1847e82b29c59" /></p>}
    {targets?.length === 0 && <p className="text-xs text-text-muted"><SfProjectMessage id="/source_ec455d04e5de40bc83e21798" /></p>}
    {!!targets?.length && <>
      <label className="grid gap-2 text-xs"><SfProjectMessage id="/source_55c87e5fbdbf7a98d74fcf1e" params={{p0: (<select aria-label={sfProjectCopy.text("/source_7559f90f0bcf4632c3e122a5")} value={selection} disabled={props.busy}
        onChange={event => { setSelection(event.target.value); setNote(''); setDraft('') }} className="rounded border border-border bg-bg-base p-2">
        <option value=""><SfProjectMessage id="/source_8483f7f66bcec60f9a313b23" /></option>{targets.map(row => <option key={row.taskKey} value={row.taskKey}>{LABELS[row.taskKey] ?? row.taskKey}</option>)}
      </select>)}} /></label>
      {selected && <>
        <p className="my-2 text-xs text-text-muted"><SfProjectMessage id="/source_6e0ac5da0c7351f558500130" params={{p0: (selected.expectedArtifacts.length)}} /></p>
        <label className="mt-3 grid gap-2 text-xs"><SfProjectMessage id="/source_1c23ff15a8360a98c3bd440c" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_6e6926349f228cfc5af7e5da")} value={note} maxLength={2000}
          onChange={event => setNote(event.target.value)} className="rounded border border-border bg-bg-base p-3" />)}} /></label>
        <label className="mt-3 grid gap-2 text-xs"><SfProjectMessage id="/source_9059138627132ea6ea69ca94" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_35657be913f67d6da448cb22")} value={draft} maxLength={120000}
          onChange={event => setDraft(event.target.value)} className="min-h-60 rounded border border-border bg-bg-base p-3 font-mono" />)}} /></label>
        <button disabled={props.busy || !note.trim() || !draft.trim()} onClick={() => props.onSubmit({ ...selected, note, authorDraftJson: draft })}
          className="mt-3 rounded bg-accent px-4 py-2 text-xs text-white disabled:opacity-40"><SfProjectMessage id="/source_8583a2c7819738f66b2ce0ab" /></button>
      </>}
    </>}
  </details>
}
