import { codexNoticeText } from '../../i18n/codex-diagnostic'
import { useTranslation } from '../../i18n'
import { getProjectCopy as getSfPendingCopy } from "../../i18n/project-copy-browser"
import { ProjectCopyText as SfPendingText } from "../../i18n/project-copy-value"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { useAIConfigStore } from '../../stores/ai-config'
import { codexRequest, isLocalCodexHost, type CodexModel, type CodexReceipt, type CodexStatus } from '../../lib/ai/codex-transport'
import { clearLocalCodexHandoff, disconnectLocalCodex, readLocalCodexHandoff, startLocalCodexLogin, subscribeLocalCodexHandoff } from '../../lib/ai/codex-connection'

export default function CodexConnectionCard() {
  const { lang } = useTranslation()
  const sfProjectCopy = useSfProjectCopy()

  const model = useAIConfigStore(s => s.config.model)
  const setConfig = useAIConfigStore(s => s.setConfig)
  const [status, setStatus] = useState<CodexStatus | null>(null)
  const [models, setModels] = useState<CodexModel[]>([])
  const [records, setRecords] = useState<CodexReceipt[]>([])
  const [error, setError] = useSfProjectMessageState('')
  const [busy, setBusy] = useState(false)
  const handoff = useSyncExternalStore(subscribeLocalCodexHandoff, readLocalCodexHandoff)
  const disconnected = handoff.kind === 'disconnected'
  const refresh = useCallback(async () => {
    setBusy(true); setError('')
    if (readLocalCodexHandoff().kind === 'disconnected') clearLocalCodexHandoff()
    try {
      const account = await codexRequest<CodexStatus>('/status')
      setStatus(account)
      const recent = await codexRequest<{ records: CodexReceipt[] }>('/requests')
      setRecords(recent.records)
      if (account.state === 'ready') {
        clearLocalCodexHandoff()
        setModels((await codexRequest<{ models: CodexModel[] }>('/models')).models)
      } else setModels([])
    } catch (e) { setStatus(null); setModels([]); setError(preserveSfProjectMessage(e, e instanceof Error ? e.message : new SfProjectCopyText("/source_89c4766afc85125fd76d094d", '连接失败'))) }
    finally { setBusy(false) }
  }, [setError])
  useEffect(() => { if (isLocalCodexHost()) void refresh() }, [refresh])
  async function action(kind: 'login' | 'disconnect') {
    setBusy(true); setError('')
    try {
      if (kind === 'login') {
        await startLocalCodexLogin()
      } else {
        await disconnectLocalCodex()
      }
    } catch (e) { setError(preserveSfProjectMessage(e, e instanceof Error ? e.message : new SfPendingText("/source_54364c9bbbc33b94e1081f90", "操作失败"))) }
    finally { setBusy(false) }
  }
  const button = 'rounded border border-border px-3 py-1.5 text-xs hover:border-accent disabled:opacity-40'
  return <section aria-label={sfProjectCopy.text("/source_1643d1af77f8d61072042f28")} className="codex-local-connection space-y-3 rounded-lg border border-border bg-bg-base p-4 text-sm text-text-secondary">
    <p className="font-medium text-text-primary"><SfProjectMessage id="/source_f14c286d24ff1404f75832ab" /></p>
    <p className="text-xs"><SfProjectMessage id="/source_78721446436386f4224bf586" /></p>
    {!isLocalCodexHost() ? <p role="status"><SfProjectMessage id="/source_59fb274bc6087a9b447fb42e" /></p> : <>
      <p role="status">{busy ? <SfProjectMessage2 id="/source_8be0ea36a9bba286a545597e" /> : disconnected ? <SfProjectMessage2 id="/source_2fdb36b285459f026c9be785" /> : status?.state === 'ready' ? <SfProjectMessage2 id="/source_5155061486092908fcae2cfc" params={{p0: (`${(status.label ? codexNoticeText(status.label, lang) : status.label)}`), p1: (`${(status.plan || 'ChatGPT')}`), p2: (`${(status.version ? ` · ${status.version}` : '')}`)}} /> : status?.state === 'wrong-auth' ? status.message && codexNoticeText(status.message, lang) : status?.state === 'login-required' ? <SfProjectMessage2 id="/source_0e318664a2fbc4c090ad428e" /> : <SfProjectMessage2 id="/source_93ae902da0d34f7562370bb0" />}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} disabled={busy} onClick={() => void refresh()}><SfProjectMessage id="/source_36b9504747f4ef00bbea72fe" /></button>
        {status && status.state !== 'ready' && <button type="button" className={button} disabled={busy} onClick={() => void action('login')}><SfProjectMessage id="/source_88c526b7a08a03f880ebe148" /></button>}
        {!disconnected && status?.state === 'ready' && <button type="button" className={button} disabled={busy} onClick={() => void action('disconnect')}><SfProjectMessage id="/source_c1553dca9e94fa401c689c1d" /></button>}
      </div>
      {handoff.kind === 'login-ready' && <p><SfProjectMessage id="/source_15dcdf9a5bbce85be9cf0c3f" params={{p0: (<a href={handoff.url} target="_blank" rel="noreferrer" className="text-accent underline"><SfProjectMessage id="/source_468004879924d2aa11f604c9" /></a>)}} /></p>}
      <label className="block"><SfProjectMessage id="/source_64b4c281186c3c613a1b7c91" params={{p0: (<select aria-label={sfProjectCopy.text("/source_a67942b2283ba739dff2a26f")} className="mt-1 w-full rounded border border-border bg-bg-surface p-2" value={model} onChange={e => setConfig({ model: e.target.value })}>
          <option value=""><SfProjectMessage id="/source_9e034fe69cb739000b9daae1" /></option>
          {model && !models.some(m => m.id === model) && <option value={model}><SfProjectMessage id="/source_617afc193a0eda356e3c1d8b" params={{p0: (model)}} /></option>}
          {models.map(m => <option key={m.id} value={m.id}>{m.label} · {m.id}{m.isDefault ? <SfProjectMessage2 id="/source_017101c3228676252a845535" /> : ''}</option>)}
        </select>)}} /></label>
      <p className="text-xs text-text-muted"><SfProjectMessage id="/source_6b61c746f4053d657e337ccc" /></p>
      {!disconnected && records.length > 0 && <details>
        <summary className="cursor-pointer"><SfProjectMessage id="/source_d06fc88dad0e70b00038e386" /></summary>
        <p className="my-2 text-xs"><SfProjectMessage id="/source_91e35167bf693e8210580f14" /></p>
        <div className="max-h-96 space-y-2 overflow-auto">{records.map(r => <article key={r.id} className="rounded border border-border p-2 text-xs">
          <p>{new Date(r.createdAt).toLocaleString(lang)} · {r.model} · {({ accepted: getSfPendingCopy().text("/source_615e902bcce5422b29444eae"), running: getSfPendingCopy().text("/source_969ef41f7e5bf3a8b5c80c2c"), completed: getSfPendingCopy().text("/source_07f50d7f3254b209c25788c1"), failed: r.dispatched ? getSfPendingCopy().text("/source_c7128709d9686c105f912a7a") : getSfPendingCopy().text("/source_a8f011b3298b73c89666da3b"), cancelled: getSfPendingCopy().text("/source_1f09917d209d3af7bbcd9e65"), unknown: getSfPendingCopy().text("/source_fb7e71452c047b3d9cce8a6e") })[r.status]}</p>
          <p className="break-all text-text-muted">{r.id}</p>
          {r.error && <p>{codexNoticeText(r.error, lang)}</p>}
          {['accepted', 'running'].includes(r.status) && <button type="button" className={button} onClick={() => { void codexRequest(`/requests/${r.id}/cancel`, {}).then(refresh).catch(e => setError(preserveSfProjectMessage(e, String(e), "string"))) }}><SfProjectMessage3 id="/source_2a07882ac07738514987ccfd" /></button>}
          {r.text && <details><summary><SfProjectMessage id="/source_26726fa5f9bdbe4efebcdf97" /></summary><textarea readOnly aria-label={sfProjectCopy.text("/source_badafc46b852e8e5fa264f0c")} value={r.text} className="mt-1 h-32 w-full rounded bg-bg-surface p-2" /></details>}
        </article>)}</div>
      </details>}
    </>}
    {error && <p role="alert" className="text-red-400">{error}</p>}
  </section>
}
