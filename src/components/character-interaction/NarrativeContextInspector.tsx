import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import {useTranslation as useSfHelperLocale} from "../../i18n"
import { useProjectMessageState as useSfProjectMessageState } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import {useEffect, useState} from 'react'
import type {WorkspaceScope} from '../../lib/types'
import {listChatContextInspectionsV1, readChatContextInspectionV1, type ChatContextInspectionV1} from '../../lib/character-interaction/context-inspector'
import type {ChatContextSelectionReasonV1} from '../../lib/character-interaction/context-selection'

const selectionReason = (reason: ChatContextSelectionReasonV1) => reason === 'current-fact' ? getSfHelperCopy().text("/source_e5e85bcc736d8f186c1398d8")
  : reason === 'player-pin' ? getSfHelperCopy().text("/source_eb7f2d4f321540b12d4d0243")
  : reason === 'pending-correction' ? getSfHelperCopy().text("/source_1d959e93e9a0a692bf402ebd")
  : reason === 'open-commitment' ? getSfHelperCopy().text("/source_b3a2ac11f0b4087143d4036f")
  : reason === 'latest-resolution' ? getSfHelperCopy().text("/source_42c0437bf2161433653bc322")
  : reason === 'protected-memory' ? getSfHelperCopy().text("/source_85e6d12ec3660c69198f1c20")
    : reason === 'dialogue' ? getSfHelperCopy().text("/source_7696df3c3f48f066942957fa") : reason === 'importance' ? getSfHelperCopy().text("/source_6be68297cf35976b2e0a3c07") : getSfHelperCopy().text("/source_b057170151e01c0405d48c7f")

function SelectionDetails(props: {title: string; items: Array<{content: string; included: boolean; reason: ChatContextSelectionReasonV1}>}) {
  useSfHelperLocale()

  const [open, setOpen] = useState(false), [limit, setLimit] = useState(12)
  const selected = props.items.filter(item => item.included).length
  return <details onToggle={event => setOpen(event.currentTarget.open)} className="rounded border border-border p-3">
    <summary className="cursor-pointer"><SfProjectMessage id="/source_d5b8ead3a8c61a33b2306570" params={{p0: (props.title), p1: (selected), p2: (props.items.length - selected)}} /></summary>
    {open && <div className="mt-2 space-y-2">
      {props.items.slice(0, limit).map((item, index) => <div key={index} className="border-t border-border pt-2">
        <p className="text-text-muted">{item.included ? <SfProjectMessage2 id="/source_76a010b509485830a59c5dd1" params={{p0: (`${(selectionReason(item.reason))}`)}} /> : <SfProjectMessage2 id="/source_f970bfeff9e0fdfd5b0787cb" />}</p>
        {item.content.length > 180 ? <details><summary className="cursor-pointer break-words"><SfProjectMessage id="/source_ef9b17220f26ad458b78d464" params={{p0: (item.content.slice(0, 180))}} /></summary><p className="whitespace-pre-wrap break-words">{item.content}</p></details>
          : <p className="whitespace-pre-wrap break-words">{item.content}</p>}
      </div>)}
      {props.items.length > limit && <button onClick={() => setLimit(value => value + 12)} className="rounded border border-border px-3 py-2"><SfProjectMessage id="/source_891ea83e54aca85182fb86ed" /></button>}
      {!props.items.length && <p className="text-text-muted"><SfProjectMessage id="/source_08dee5e44484c7ffe983c759" /></p>}
    </div>}
  </details>
}

export default function NarrativeContextInspector(props: {scope: WorkspaceScope; sessionId: number; disabled: boolean; sequence: number}) {
  const sfProjectCopy = useSfProjectCopy()
  const {lang} = useSfHelperLocale()

  const [open, setOpen] = useState(false), [revision, setRevision] = useState(0)
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listChatContextInspectionsV1>>>([])
  const [runId, setRunId] = useState<number | null>(null), [inspection, setInspection] = useState<ChatContextInspectionV1 | null>(null)
  const [loading, setLoading] = useState(false), [error, setError] = useSfProjectMessageState('')
  const {projectId, worldId, workId} = props.scope
  useEffect(() => {
    if (!open || props.disabled) return
    let current = true
    setLoading(true); setError(''); setInspection(null); setRunId(null)
    void listChatContextInspectionsV1({projectId, worldId, workId}, props.sessionId).then(list => {
      if (current) {setRows(list); setRunId(list[0]?.runId ?? null); setLoading(false)}
    }).catch(() => {if (current) {setRows([]); setError(new SfProjectCopyText("/source_56fdebaa724eccbb9e20b24e", '暂时无法读取调用记录，请稍后重新读取。')); setLoading(false)}})
    return () => {current = false}
  }, [open, props.disabled, props.sessionId, props.sequence, projectId, worldId, workId, revision, setError])
  useEffect(() => {
    if (!open || runId == null || props.disabled) return
    let current = true
    setLoading(true); setError(''); setInspection(null)
    void readChatContextInspectionV1({projectId, worldId, workId}, props.sessionId, runId, lang).then(value => {
      if (current) {setInspection(value); setLoading(false)}
    }).catch(() => {if (current) {setError(new SfProjectCopyText("/source_57b6395b71aeda0dd3fc383e", '这次调用的上下文记录不完整或无法核验。现有故事不受影响。')); setLoading(false)}})
    return () => {current = false}
  }, [open, runId, props.disabled, props.sessionId, projectId, worldId, workId, revision, setError, lang])
  const list = (items: string[]) => items.length ? <ul className="list-disc space-y-1 pl-4">{items.map((text, i) => <li key={i} className="whitespace-pre-wrap">{text}</li>)}</ul> : <p className="text-text-muted"><SfProjectMessage id="/source_847518b53b8c26b172a2ae01" /></p>
  return <section className="rounded border border-border bg-bg-surface p-4">
    <button disabled={props.disabled && !open} aria-expanded={open} onClick={() => setOpen(value => !value)} className="text-xs text-text-muted disabled:opacity-40">{open ? <SfProjectMessage2 id="/source_0c17b89cc0087b84ec189189" /> : <SfProjectMessage2 id="/source_f43f53ed596f65c246d0415b" />}</button>
    {open && <div data-testid="chat-context-inspector" className="mt-3 space-y-3 text-xs">
      <p className="text-text-muted"><SfProjectMessage id="/source_6a94489e07a31c99c0d370f3" /></p>
      {!!rows.length && <label className="block"><SfProjectMessage id="/source_ecb79d0b3ff0642b6d41c128" params={{p0: (<select aria-label={sfProjectCopy.text("/source_653edbb995413148c4541e6f")} value={runId ?? ''} disabled={props.disabled} onChange={event => setRunId(Number(event.target.value))} className="ml-2 max-w-full rounded border border-border bg-bg-base p-2">{rows.map((row, index) => <option key={row.runId} value={row.runId}>{index === 0 ? <SfProjectMessage2 id="/source_c7ca79caf924a5ae12014b06" /> : <SfProjectMessage2 id="/source_1af775a181aa461ed66c6eb8" params={{p0: (`${(index)}`)}} />} · {new Date(row.createdAt).toLocaleString(lang)}</option>)}</select>)}} /></label>}
      {loading && <p role="status"><SfProjectMessage id="/source_bf3c0a69a7e91abda3bf9e3f" /></p>}
      {error && <p role="alert">{error}</p>}
      {!loading && !error && !rows.length && <p><SfProjectMessage id="/source_fdaccd444b95a2c0aa4e4443" /></p>}
      {inspection && !inspection.available && <p role="status">{inspection.reason}</p>}
      {inspection?.available && <div className="space-y-3">
        <p><SfProjectMessage id="/source_65fd1c38510e7b01fa6425e3" params={{p0: (inspection.actorName), p1: (inspection.persona.name)}} /></p>
        <p className="whitespace-pre-wrap">{inspection.persona.description}</p>
        <div><h3 className="mb-1 font-semibold"><SfProjectMessage id="/source_acaa9cba326436040e6cb4e6" /></h3>{list(inspection.facts)}</div>
        <div><h3 className="mb-1 font-semibold"><SfProjectMessage id="/source_ddd09d01895092f61ef1d544" /></h3>{list(inspection.knowledge)}</div>
        <div><h3 className="mb-1 font-semibold"><SfProjectMessage id="/source_cc7b1f840240fa7e43f726ca" /></h3>{list(inspection.threads.map(t => `${t.title}：${t.question}`))}</div>
        <div><h3 className="mb-1 font-semibold"><SfProjectMessage id="/source_96c45283b8f5d1f5cf74d465" /></h3>{list(inspection.memories)}</div>
        {!!inspection.memoryCorrections.length && <div data-testid="chat-context-corrections" className="space-y-2">
          <h3 className="font-semibold"><SfProjectMessage id="/source_0e569918e560d547b699b524" /></h3>
          <p className="text-text-muted"><SfProjectMessage id="/source_e685732f6a93dcf067c47367" /></p>
          {inspection.memoryCorrections.map((correction, i) => <details key={i} className="rounded border border-border p-2">
            <summary className="cursor-pointer whitespace-pre-wrap break-words">{correction.content}</summary>
            <div className="mt-2">{list(correction.sources.map(source => `${source.speaker}：${source.text}`))}</div>
          </details>)}
        </div>}
        {!!inspection.commitments.length && <div data-testid="chat-context-commitments"><h3 className="mb-1 font-semibold"><SfProjectMessage id="/source_22548aae74becf87b9d19a9b" /></h3>{list(inspection.commitments.map(c => `${c.actorName}：${c.terms}（${c.resolution === null ? sfProjectCopy.text('/source_229db36e6b987064f9bf8641') : c.resolution.kind === 'fulfilled' ? sfProjectCopy.text('/source_f41500e6c93159325544fed5') : sfProjectCopy.text('/source_952ea5a1d75dd6ff78238301')}）`))}</div>}
        {inspection.selection && <div className="space-y-2" data-testid="chat-context-selection">
          <p className="text-text-muted"><SfProjectMessage id="/source_9d9b816ecf7e6c79f46f3454" /></p>
          <SelectionDetails key={`${inspection.runId}:knowledge`} title={sfProjectCopy.text("/source_5f44e0cdfce91a30a0ea3e85")} items={inspection.selection.knowledge} />
          {inspection.selection.commitments && <SelectionDetails key={`${inspection.runId}:commitments`} title={sfProjectCopy.text("/source_19b409478d41c02a2fa4995e")} items={inspection.selection.commitments} />}
          {inspection.selection.facts && <SelectionDetails title={sfProjectCopy.text("/source_55223116f3a950729bb889fd")} items={inspection.selection.facts} />}
          {inspection.selection.threads && <SelectionDetails title={sfProjectCopy.text("/source_9ab9aad8aec21a412f5a0a1b")} items={inspection.selection.threads} />}
          {inspection.selection.relationships && <SelectionDetails title={sfProjectCopy.text("/source_f963b30187bda5f671e752ba")} items={inspection.selection.relationships} />}
          <SelectionDetails key={`${inspection.runId}:memories`} title={sfProjectCopy.text("/source_d5e27425244e925a1c5e65ec")} items={inspection.selection.memories} />
        </div>}
        <div><h3 className="mb-1 font-semibold"><SfProjectMessage id="/source_6357fc19f1cc87795365402f" /></h3>{list(inspection.messages.map(m => `${m.speaker}：${m.text}`))}</div>
        <p className="text-text-muted"><SfProjectMessage id="/source_9acc5e97d21d8eb3552b3d91" params={{p0: (inspection.omissions.excludedMessages), p1: (inspection.omissions.budgetMessages)}} /></p>
        <details className="break-all text-text-muted"><summary className="cursor-pointer"><SfProjectMessage id="/source_777a65ecfc645249de516e28" /></summary><p><SfProjectMessage id="/source_fceff2a7518443af373ed181" params={{p0: (inspection.baseSequence), p1: (inspection.inputTokens)}} /></p><p><SfProjectMessage id="/source_c8f05801103ecc626054473b" params={{p0: (inspection.sourceReleaseHash)}} /></p><p><SfProjectMessage id="/source_3da8cee51c4babb18c4e7a5c" params={{p0: (inspection.manifestHash)}} /></p></details>
      </div>}
      <button disabled={props.disabled || loading} onClick={() => setRevision(value => value + 1)} className="rounded border border-border px-3 py-2 disabled:opacity-40"><SfProjectMessage id="/source_c95eda206def45e6f04a7bee" /></button>
    </div>}
  </section>
}
