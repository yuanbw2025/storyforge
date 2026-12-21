import { useTranslation } from '../../i18n'
import { useMemo } from 'react'
import { worldImpactDisplayLabelsV1 } from '../../lib/consistency/world-impact'
import { WORLD_SEMANTIC_REGISTRY_V4 } from '../../lib/world-engine/semantic-registry-v4'
import type { WorldReleaseManifestV4 } from '../../lib/types/narrative-release'
import { getProjectCopy as getSfNativeCaptionCopy } from "../../i18n/project-copy-browser"
import {ProjectCopyText as SfFeedbackText, captureProjectCopyParameter as captureSfFeedbackParameter} from "../../i18n/project-copy-value"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectCopy as useSfDisplayCopy2 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage, renderProjectUiMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback, useEffect, useRef, useState } from 'react'
import type { WorkspaceScope, WorldRevision } from '../../lib/types'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import { cancelNarrativeCompilationTaskV1, continueNarrativeCompilationTaskV1, createNarrativeCompilationTaskV1,
  listNarrativeCompilationTasksV1, readNarrativeCompilationTaskV1, sealNarrativeCompilationTaskV1 } from '../../lib/world-engine/narrative-compilation-task'

type LoadedTask = Awaited<ReturnType<typeof readNarrativeCompilationTaskV1>>


/** This entire panel is behind the development-only narrative preview gate. */
export default function NarrativeCompilationPanel({ scope, selectedTables, label, parentRevisionId, revisions, disabled, onSealed }: {
  scope: WorkspaceScope; selectedTables: string[]; label: string; parentRevisionId: number | null; disabled: boolean
  revisions: WorldRevision[]
  onSealed: (revision: WorldRevision) => Promise<void>
}) {
 const sfDisplayCopy2=useSfDisplayCopy2()
const labels: Record<string, string> = { completed: sfDisplayCopy2.text("/source_0a7e3171a8491b76fab93a9e"), paused: sfDisplayCopy2.text("/source_3cbe08de5fd74da13969ab1b"), running: sfDisplayCopy2.text("/source_ccc0ed94dcd20c69397f9371"),
  recovering: sfDisplayCopy2.text("/source_20f8e5ca6d57f7d517b99cef"), failed: sfDisplayCopy2.text("/source_7e9ef4d39655399e914a443b"), cancelled: sfDisplayCopy2.text('/source_1f09917d209d3af7bbcd9e65') }

 const sfDisplayCopy=useSfDisplayCopy()


  const sfProjectCopy = useSfProjectCopy()

  const [tasks, setTasks] = useState<Awaited<ReturnType<typeof listNarrativeCompilationTasksV1>>>([])
  const [task, setTask] = useState<LoadedTask | null>(null)
  const [includeWork, setIncludeWork] = useState(false)
  const [baseRevisionId, setBaseRevisionId] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useSfProjectMessageState('')
  const controller = useRef<AbortController | null>(null)
  const mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; controller.current?.abort() } }, [])

  const reload = useCallback(async (id?: number) => {
    const rows = await listNarrativeCompilationTasksV1(scope)
    const selected = id ?? rows[0]?.id
    const loaded = selected == null ? null : await readNarrativeCompilationTaskV1(scope, selected)
    if (mounted.current) { setTasks(rows); setTask(loaded) }
  }, [scope])
  useEffect(() => { void reload().catch(error => setMessage(preserveSfProjectMessage(error, error instanceof Error ? error.message : new SfProjectCopyText("/source_114d39d126d25fabcd058075", '读取编译任务失败')))) }, [reload, setMessage])

  const act = async (action: () => Promise<void>) => {
    if (busy || disabled) return
    setBusy(true); setMessage('')
    try { await flushPendingEditsV1(); await action() }
    catch (error) { if (mounted.current) setMessage(preserveSfProjectMessage(error, error instanceof Error ? error.message : new SfProjectCopyText("/source_254c580776144fd11df6220b", '编译操作失败'))) }
    finally { if (mounted.current) setBusy(false) }
  }
  const compile = (create: boolean) => act(async () => {
    let runId = task?.snapshot.run.id
    if (create) {
      const created = await createNarrativeCompilationTaskV1({ scope, selectedTables, includeWorkSources: includeWork,
        ...(baseRevisionId === null ? {} : { baseRevisionId }) })
      runId = created.snapshot.run.id
    }
    if (runId == null) return
    await reload(runId)
    const abort = new AbortController(); controller.current = abort
    try {
      await continueNarrativeCompilationTaskV1({ scope, runId, signal: abort.signal,
        onProgress: () => { if (mounted.current) setMessage(new SfProjectCopyText("/source_d63b6c26fa5675c5157f4504", '正在整理并核验选定内容，离开页面后可回来继续。')) } })
      if (mounted.current) setMessage(new SfProjectCopyText("/source_958c3e86dc9ef98f087f7749", '编译完成。确认后可将这份快照冻结为修订。'))
    } finally { controller.current = null; await reload(runId) }
  })
  const state = task?.snapshot.projection.state
  const terminal = state && ['completed', 'failed', 'cancelled'].includes(state)
  const unavailable = !task || task.historicalOnly || Boolean(task.staleReason)
  const sealed = task?.checkpoint.result && revisions.find(row => row.contentHash === task.checkpoint.result!.contentHash)
  const update = task?.checkpoint.result?.update
  const { lang } = useTranslation()
  const impactNames = useMemo(() => {
    const saved = new Map(update?.impact.items.map(item => [item.key, item.label]) ?? [])
    const baseline = task?.checkpoint.baseline
    const next = task?.checkpoint.result?.manifest
    if (!update || !baseline || !next || task?.historicalOnly) return saved
    const before: WorldReleaseManifestV4 = JSON.parse(baseline.manifestJson)
    return worldImpactDisplayLabelsV1(update.impact, before.narrative.bundle.records, next.narrative.bundle.records,
      WORLD_SEMANTIC_REGISTRY_V4.predicates, lang)
  }, [task, update, lang])
  const fieldLabel = (pointer: string) => pointer.startsWith('/payload') ? getSfNativeCaptionCopy().text("/source_90a8875ae34f694f2bc2c77f") : pointer.startsWith('/time') ? getSfNativeCaptionCopy().text("/source_7f5c7c7d5b069c562e15a488")
    : pointer.startsWith('/visibility') ? getSfNativeCaptionCopy().text("/source_9a5ac310e42f2354091b05e9") : pointer.startsWith('/dependencies') ? getSfNativeCaptionCopy().text("/source_339ea8b6d5ec99854f197d41")
      : pointer.startsWith('/provenance') || pointer.startsWith('/evidence') ? getSfNativeCaptionCopy().text("/source_3536b8d17f4836cab1088e79") : pointer.startsWith('/author') ? getSfNativeCaptionCopy().text("/source_d5ef13a7442793bfb9bcd6b7") : getSfNativeCaptionCopy().text("/source_cf6517e8dfd9805afe38ee99")
  const comparisonRevisions = revisions.filter(row => {
    try { return JSON.parse(row.manifestJson).version === 4 } catch { return false }
  })
  const comparisonParent = task?.checkpoint.baseline ? revisions.find(row => row.contentHash === task.checkpoint.baseline!.contentHash)?.id : parentRevisionId
  return <div className="space-y-3 rounded border border-border p-3" aria-label={sfProjectCopy.text("/source_8a91ca2df46b69096e5c579f")}>
    <strong><SfProjectMessage id="/source_87b8d4fda1e302583bdc11b4" /></strong>
    <p className="text-sm text-text-secondary"><SfProjectMessage id="/source_df8ce72e58c3d1d63e2371d1" /></p>
    <label className="flex items-center gap-2 text-sm"><SfProjectMessage id="/source_9a6463601668900197be5d36" params={{p0: (<input type="checkbox" checked={includeWork} disabled={busy || disabled}
      onChange={event => setIncludeWork(event.target.checked)} />)}} /></label>
    {comparisonRevisions.length > 0 && <label className="sf-world-pipeline-field"><SfProjectMessage id="/source_3c05d68d6f29bf325276fc4f" params={{p0: (<select value={baseRevisionId ?? ''} disabled={busy || disabled}
      onChange={event => setBaseRevisionId(Number(event.target.value) || null)}>
      <option value=""><SfProjectMessage id="/source_1c7b94ee593a29f3c3613a4f" /></option>
      {comparisonRevisions.map(row => <option key={row.id} value={row.id}><SfProjectMessage id="/source_9dbb4102f5d4ab9bce6c0500" params={{p0: (row.revision), p1: (row.label)}} /></option>)}
    </select>)}} /></label>}
    <button className="sf-button sf-button-secondary" disabled={busy || disabled || selectedTables.length === 0} onClick={() => compile(true)}><SfProjectMessage id="/source_96919d9c8baf98d5d6b41668" /></button>
    {tasks.length > 0 && <label className="sf-world-pipeline-field"><SfProjectMessage id="/source_150c2934158d795c0878d47d" params={{p0: (<select value={task?.snapshot.run.id ?? ''} disabled={busy || disabled}
      onChange={event => {
        const selectedRunId = Number(event.currentTarget.value)
        void act(() => reload(selectedRunId))
      }}>{tasks.map(row => <option key={row.id} value={row.id}><SfProjectMessage3 id="/source_b5533164f818e20ca26b0f2d" params={{p0: (row.id), p1: (labels[row.status] ?? row.status)}} /></option>)}</select>)}} /></label>}
    {task && <>
      <p data-testid="narrative-compilation-state"><SfProjectMessage id="/source_3f52d09e9920b91cad2ab99e" params={{p0: (labels[state!] ?? state), p1: (task.snapshot.projection.steps['world.narrative.compile-v4']?.attempt ?? 0)}} /></p>
      {sealed && <p><SfProjectMessage id="/source_e654419bd32d109f3283d1b3" params={{p0: (sealed.revision)}} /></p>}
      <p className="text-sm text-text-secondary"><SfProjectMessage id="/source_0ed9049bcb4f29d10b370b27" params={{p0: (task.checkpoint.selectedTables.length), p1: (task.checkpoint.includeWorkSources ? getSfHelperCopy().text("/source_920dddfbf82967ff85de946c") : getSfHelperCopy().text("/source_367c7d867eb0717891e021f4"))}} /></p>
      {task.staleReason && <p role="alert">{renderProjectUiMessage(task.staleReasonCopy ?? task.staleReason)()}</p>}
      {update && <section aria-label={sfProjectCopy.text("/source_6a2c2d2c718543c569c7a380")} className="space-y-2 rounded border border-border p-2">
        <strong><SfProjectMessage id="/source_27ff08ca214bb7a9b9113f1b" /></strong>
        <p><SfProjectMessage id="/source_bc59d2a2fdc14bea7cdb2163" params={{p0: (update.impact.changedSemanticIds.length), p1: (update.impact.staleSemanticIds.length), p2: (update.impact.reviewKeys.length)}} /></p>
        <p><SfProjectMessage id="/source_5bc15b7aecbe1af77227dc86" params={{p0: (update.indexReuse.rebuiltSources.length), p1: (update.indexReuse.reusedSources.length)}} /></p>
        <p className="text-sm text-text-secondary"><SfProjectMessage id="/source_098b6619c77760259fd2cb57" /></p>
        {update.impact.unknownCoverage.length > 0 && <p role="status"><SfProjectMessage id="/source_abe284ef84aa0fc889f2608d" /></p>}
        <details><summary><SfProjectMessage id="/source_dda9d29c6f4d18e0947341f6" /></summary><ul className="max-h-72 overflow-auto text-sm">
          {update.impact.items.filter(item => item.disposition !== 'unaffected').map(item => <li key={item.key}>
            <strong>{({ rebuild: sfDisplayCopy.text("/source_4b8d9d4f385005f58a684397"), stale: sfDisplayCopy.text("/source_a93f80e0fcd3e13ae96f3c30"), review: sfDisplayCopy.text("/source_6c42f72d9f67b4a75c18d6b2") } as Record<string, string>)[item.disposition]}</strong>
            {item.locked && <SfProjectMessage2 id="/source_a44766f5f756d94979f67934" />} · {impactNames.get(item.key) ?? item.label}
            {item.fieldDiffs.length > 0 && <div><SfProjectMessage id="/source_bdf94365fe93c49a8fc5d25f" params={{p0: ([...new Set(item.fieldDiffs.map(field => fieldLabel(field.pointer)))].join(sfDisplayCopy.text('/source_855440075fd36db52ef358c3')))}} /></div>}
            {item.path.length > 0 && <div><SfProjectMessage id="/source_ba8f5785cc94404231282025" params={{p0: (!item.pathComplete && `${impactNames.get(item.pathRootKey!) ?? getSfHelperCopy().text("/source_8b869e1c57ede8b1ec799ef3")} → … → `), p1: ([impactNames.get(item.path[0].from) ?? sfDisplayCopy.text('/source_158c43caf2b511fdf1c63b77'), ...item.path.map(edge => impactNames.get(edge.to) ?? sfDisplayCopy.text('/source_3c1917e1c662c19146207ce4'))].join(' → ')), p2: (!item.pathComplete && getSfHelperCopy().text("/source_4cfa0a2294aa7d3e7b2d4f12"))}} /></div>}
            {item.unknownEdges.length > 0 && <div><SfProjectMessage id="/source_3cf338195e96ca51b4388dbd" /></div>}
          </li>)}
        </ul></details>
      </section>}
      <div className="sf-world-pipeline-actions">
        <button className="sf-button sf-button-secondary" disabled={busy || disabled || Boolean(terminal) || unavailable} onClick={() => compile(false)}><SfProjectMessage id="/source_71b1465600ab501ab22368ce" /></button>
        <button className="sf-button sf-button-secondary" disabled={disabled || Boolean(terminal) || task.historicalOnly}
          onClick={() => { void cancelNarrativeCompilationTaskV1(scope, task.snapshot.run.id).then(() => reload(task.snapshot.run.id))
            .catch(error => setMessage(preserveSfProjectMessage(error, error instanceof Error ? error.message : new SfProjectCopyText("/source_2a5d88777b6f9a4ec5047bb4", '取消失败')))) }}><SfProjectMessage id="/source_537d17f1c5313861fc1d1244" /></button>
        <button className="sf-button sf-button-secondary" disabled={busy || disabled} onClick={() => void act(() => reload(task.snapshot.run.id))}><SfProjectMessage id="/source_b2786a12592cc5e796da4997" /></button>
        <button className="sf-button sf-button-primary" disabled={busy || disabled || state !== 'completed' || unavailable || Boolean(sealed)} onClick={() => void act(async () => {
          const revision = await sealNarrativeCompilationTaskV1({ scope, runId: task.snapshot.run.id, label, parentRevisionId: comparisonParent })
          setMessage(((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_8cf52668d70d0f5e149cd5a3", `已冻结为修订 ${sfFeedbackP0}。发布版本仍需单独确认。`, {p0: sfFeedbackP0}))(captureSfFeedbackParameter(revision.revision)))
          await onSealed(revision)
        })}><SfProjectMessage id="/source_3e28b227445f6d46ffc4b265" /></button>
      </div>
    </>}
    {message && <p role="status">{message}</p>}
  </div>
}
