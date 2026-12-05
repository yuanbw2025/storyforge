import {ProjectCopyText as SfFeedbackText} from "../../i18n/project-copy-value"
import type {ProjectUiMessage as SfFeedbackMessage} from "../../i18n/project-message-state"
import {getProjectCopy as getSfInitialCopy} from "../../i18n/project-copy-browser"
import {getLang as getSfDisplayLocale} from "../../i18n"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useRef, useState } from 'react'
import type { ProductRuntimeCheckpoint, ProductRuntimeSession } from '../../lib/types'

/** Save controls use the existing verified checkpoint/branch commands; no private runtime projection. */
export default function TtrpgOpenSavePanel(props: {
  session: ProductRuntimeSession
  checkpoints: ProductRuntimeCheckpoint[]
  busy: boolean
  onBusyChange: (busy: boolean) => void
  onCheckpoint: (name: string) => Promise<void>
  onBranch: (title: string) => Promise<number>
  onRestoreCheckpoint: (id: number) => Promise<number>
}) {
  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const [checkpointName, setCheckpointName] = useState(() => getSfInitialCopy().text("/source_0f2aa4209fedb6ac8de1f68c"))
  const [branchTitle, setBranchTitle] = useState(() => getSfInitialCopy().text("/source_c07d63d128f8e3a83d68b90b"))
  const [pending, setPending] = useState(false), [error, setError] = useSfProjectMessageState(''), [notice, setNotice] = useSfProjectMessageState('')
  const locked = useRef(false), live = useRef(true)
  useEffect(() => { live.current = true; return () => { live.current = false } }, [])
  const run = async (job: () => Promise<unknown>, message: SfFeedbackMessage) => {
    if (locked.current || props.busy) return
    locked.current = true; setPending(true); setError(''); setNotice(''); props.onBusyChange(true)
    try { await job(); if (live.current) setNotice(message) }
    catch (cause) { if (live.current) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : new SfProjectCopyText("/source_333402e5d50456ad79311ddd", '存档操作未完成，请保留当前进度并重试。'))) }
    finally { locked.current = false; props.onBusyChange(false); if (live.current) setPending(false) }
  }
  return <section className="rounded border border-border bg-bg-base p-4" data-testid="ttrpg-open-save-and-branch">
    <h2 className="font-semibold text-text-primary"><SfProjectMessage id="/source_4bcf87f2210688df0accd759" /></h2>
    <p className="mt-1 text-sm text-text-secondary"><SfProjectMessage id="/source_ada7361f26eb279dfd20a114" /></p>
    <p className="mt-1 text-xs text-text-muted"><SfProjectMessage id="/source_3f6570053013308590d9d56a" /></p>
    {props.busy && <p role="status"><SfProjectMessage id="/source_7155b6cbcb566d1634030693" /></p>}
    {pending && <p role="status"><SfProjectMessage id="/source_ef98aff831f1fbc2b68c5c87" /></p>}
    {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    <fieldset disabled={pending || props.busy} className="mt-3 space-y-3">
      <div className="flex flex-wrap gap-2">
        <label><SfProjectMessage id="/source_e89ce7934a8785140adb1c5b" params={{p0: (<input aria-label={sfProjectCopy.text("/source_71cf04f057b706a2ab213aab")} value={checkpointName} onChange={e => setCheckpointName(e.target.value)} className="rounded border border-border bg-bg-surface px-2 py-1" />)}} /></label>
        <button disabled={!checkpointName.trim()} onClick={() => void run(() => props.onCheckpoint(checkpointName.trim()), new SfFeedbackText("/source_07fdece89f69a6b0dca504f5", '检查点已保存。'))}><SfProjectMessage id="/source_f045a6471e5971a886eca60d" /></button>
      </div>
      <div className="flex flex-wrap gap-2">
        <label><SfProjectMessage id="/source_938d2122673dcaac3b87ba93" params={{p0: (<input aria-label={sfProjectCopy.text("/source_107468227a1a05bba65a3267")} value={branchTitle} onChange={e => setBranchTitle(e.target.value)} className="rounded border border-border bg-bg-surface px-2 py-1" />)}} /></label>
        <button disabled={!branchTitle.trim()} onClick={() => void run(() => props.onBranch(branchTitle.trim()), new SfFeedbackText("/source_63faea0a23019bc6813d3906", '已建立新分支。'))}><SfProjectMessage id="/source_503d4f77d33e5ace24896248" /></button>
      </div>
      <ul className="space-y-2">
        {props.checkpoints.filter(row => row.sessionId === props.session.id).map(row => <li key={row.id} className="flex flex-wrap items-center gap-2">
          <span>{row.name} · {new Date(row.createdAt).toLocaleString(getSfDisplayLocale())}</span>
          <button disabled={row.id == null} onClick={() => void run(() => props.onRestoreCheckpoint(row.id!), new SfFeedbackText("/source_1c34434ef0d898ead3f9f3e3", '已建立恢复分支。'))} aria-label={sfProjectCopy2.text("/source_7af002381407c4c65d353812", {p0: (`${(row.name)}`)})}><SfProjectMessage id="/source_defd452ac99255391f510728" /></button>
        </li>)}
      </ul>
      {props.checkpoints.length === 0 && <p className="text-sm text-text-muted"><SfProjectMessage id="/source_40a1f91c32d8f358b2502a39" /></p>}
    </fieldset>
  </section>
}
