import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useState } from 'react'
import type { TextOpenWorldContentRevisionV1, WorkspaceScope } from '../../lib/types'
import { listTextOpenWorldPausedRevisionTargetsV1 } from '../../lib/open-world/production-content-revision'

type Target = Awaited<ReturnType<typeof listTextOpenWorldPausedRevisionTargetsV1>>[number]
const LABELS: Record<string, string> = {
  'p2.experience-design': '体验设计与主角', 'p2.gameplay-ruleset': '玩法规则',
  'p2.presentation-profile': '呈现方式', 'p3.story-architecture': '故事架构与结局',
  'p4.region-skeleton': '地区与地图', 'p4.player-build': '玩家成长方案',
  'p5.mainline': '主线', 'p6.significant-threads': '重要故事',
  'p7.region-narrative-packs': '地区叙事', 'p8.quest-skeletons': '任务结构',
  'p8.catalog.progression': '成长与技能', 'p8.catalog.encounters': '遭遇',
  'p8.catalog.items-rewards': '物品与奖励', 'p8.catalog.crafting-economy': '配方与经济',
  'p8.catalog.npc-runtime': '角色行为', 'p8.catalog.map-interactions': '地点操作',
  'p8f.quest-finalize': '任务条件与后果', 'p9.scene-scripts': '场景正文', 'p10.system-finalize': '系统配置',
}
export default function TextOpenWorldPausedTaskRevision(props: {
  scope: WorkspaceScope; productionId: number; controlEpoch: number; busy: boolean;
  onSubmit: (revision: TextOpenWorldContentRevisionV1) => void
}) {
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
