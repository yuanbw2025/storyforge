import { useEffect, useState, useSyncExternalStore } from 'react'
import type { ExtensionContext, HistoryEntry } from '@storyforge/plugin-sdk'
export default { activate(ctx: ExtensionContext) {
  function Board() {
    useSyncExternalStore(ctx.i18n.subscribe, ctx.i18n.getLocale, ctx.i18n.getLocale)
    const [rows, setRows] = useState<HistoryEntry[]>([]), [error, setError] = useState('')
    useEffect(() => { ctx.domain.history.list().then(setRows).catch(e => setError(String(e))) }, [])
    return <section><div className="sf-extension-actions"><h3>{ctx.i18n.text("/source_ef31175860ec475f1394a3bc")}</h3><button onClick={() => ctx.ai.openReview('timeline', ctx.i18n.text("/source_5c7077475b13f933f3f154d7"))}>{ctx.i18n.text("/source_de1a0e2be686dcfbaf1fe937")}</button></div><div className="sf-extension-grid">{rows.map((row, index) => <article key={row.id}><small>{ctx.i18n.text("/source_48100b50433be9838b2cdf7a", {p0: (index + 1), p1: (row.time || ctx.i18n.text("/source_5f11300492d0e3695bd6cdfa"))})}</small><h4>{row.title}</h4><p>{row.description}</p></article>)}</div>{!rows.length && <p>{ctx.i18n.text("/source_144af2f3e42f8e03129776cb")}</p>}{error && <p role="alert">{error}</p>}</section>
  }
  ctx.ui.registerView('board', Board)
} }
