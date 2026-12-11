import { useEffect, useState, useSyncExternalStore } from 'react'
import type { ExtensionContext, ExtensionRecord } from '@storyforge/plugin-sdk'
export default {
  activate(ctx: ExtensionContext) {
    function Notes() {
    useSyncExternalStore(ctx.i18n.subscribe, ctx.i18n.getLocale, ctx.i18n.getLocale)
      const [text, setText] = useState(''), [record, setRecord] = useState<ExtensionRecord | undefined>(), [message, setMessage] = useState<string | { saved: true }>(''), [busy, setBusy] = useState(false), [ready, setReady] = useState(false)
      useEffect(() => { let active = true; ctx.data.list('note').then(rows => { if (active) { setRecord(rows[0]); setText(String((rows[0]?.payload as { text?: string })?.text ?? '')); setReady(true) } }).catch(e => active && setMessage(String(e))); return () => { active = false } }, [])
      async function save() { setBusy(true); try { const row = await ctx.data.put({ key: 'main', schemaId: 'note', payload: { text }, expectedRevision: record?.revision ?? null }); setRecord(row); setMessage({ saved: true }) } catch (e) { setMessage(String(e)) } finally { setBusy(false) } }
      return <section><h3>{ctx.i18n.text("/source_91c0c39dab4b1bd5a10816a4")}</h3><p>{ctx.i18n.text("/source_073533159a5342c3bd95727e")}</p><textarea aria-label={ctx.i18n.text("/source_f156fe1768b7a9ddda5439d9")} disabled={!ready || busy} value={text} maxLength={20000} rows={8} onChange={e => setText(e.target.value)} placeholder={ctx.i18n.text("/source_c3fa36f77c939bf662d197dc")}/><div className="sf-extension-actions"><button onClick={() => void save()} disabled={busy || !ready}>{busy ? ctx.i18n.text("/source_996e0560b892f265c2024def") : ctx.i18n.text("/source_b29051d6c3f8caa417352226")}</button><span role="status">{typeof message === 'string' ? message : ctx.i18n.text("/source_33b0e536c6c9bf315963084c")}</span></div></section>
    }
    ctx.ui.registerView('notes', Notes)
  },
}
