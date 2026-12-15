import { useEffect, useState, useSyncExternalStore } from 'react'
import type { ExtensionContext, HistoryEntry } from '@storyforge/plugin-sdk'
export default { activate(ctx: ExtensionContext) {
  function Timeline() {
    const locale=useSyncExternalStore(ctx.i18n.subscribe, ctx.i18n.getLocale, ctx.i18n.getLocale)
    const [rows, setRows] = useState<HistoryEntry[]>([]), [search, setSearch] = useState(''), [title, setTitle] = useState(''), [time, setTime] = useState(''), [description, setDescription] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false)
    const [display,setDisplay]=useState<{locale:ReturnType<ExtensionContext['i18n']['getLocale']>;source:HistoryEntry[];rows:HistoryEntry[]}>()
    async function load() { setRows(await ctx.domain.history.list()) }
    useEffect(() => { void load().catch(e => setError(String(e))) }, [])
    useEffect(()=>{
      let active=true
      const formatted=rows.map(async row=>({
        ...row,time:String(await ctx.services.call('storyforge.calendar.format','format',row.time)),
      }))
      void Promise.all(formatted).then(value=>{if(active)setDisplay({locale,source:rows,rows:value})})
        .catch(e=>{if(active)setError(String(e))})
      return()=>{active=false}
    },[rows,locale])
    const visibleRows=display?.locale===locale&&display.source===rows?display.rows:rows
    async function add() { setBusy(true); try { await ctx.domain.history.create({ title, time, description }); setTitle(''); setDescription(''); await load() } catch (e) { setError(String(e)) } finally { setBusy(false) } }
    return <section><header className="sf-extension-actions"><div><small>{ctx.i18n.text("/source_9de2b92e946328176fd26003")}</small><h3>{ctx.i18n.text("/source_c33a2f55ae37e0ef62ff1b83")}</h3></div><button onClick={() => ctx.ai.openReview('history', ctx.i18n.text("/source_7fd41f18e7507e41f0ad1b1f"))}>{ctx.i18n.text("/source_52a121ee787d9b83fd449195")}</button></header><input aria-label={ctx.i18n.text("/source_84318c9eddef4aaa1ebb710a")} placeholder={ctx.i18n.text("/source_20c83f321dfb2529d012093f")} value={search} onChange={e => setSearch(e.target.value)}/><div className="sf-extension-grid">{visibleRows.filter(row => `${row.title} ${row.description} ${row.time}`.includes(search)).map(row => <article key={row.id}><small>{row.time || ctx.i18n.text("/source_23b3b5fd1011bdd8af973be5")}</small><h4>{row.title}</h4><p>{row.description}</p></article>)}</div>{!rows.length && <p>{ctx.i18n.text("/source_461bc60797a4343b34a0df6f")}</p>}<details><summary>{ctx.i18n.text("/source_3a1c4c8ad2a02b3d7506081f")}</summary><label>{ctx.i18n.text("/source_7ba8c1df82bdc7f8f48d5127", {p0: ""})}<input value={title} maxLength={200} onChange={e => setTitle(e.target.value)}/></label><label>{ctx.i18n.text("/source_dd24a8026f06e73318b5dcde", {p0: ""})}<input value={time} maxLength={200} onChange={e => setTime(e.target.value)}/></label><label>{ctx.i18n.text("/source_251d61387112fbf6e70b73c4", {p0: ""})}<textarea value={description} maxLength={20000} onChange={e => setDescription(e.target.value)}/></label><button disabled={busy || !title.trim()} onClick={() => void add()}>{ctx.i18n.text("/source_420dbfbe897c49232750b389")}</button></details>{error && <p role="alert">{error}</p>}</section>
  }
  ctx.ui.registerView('timeline', Timeline)
} }
