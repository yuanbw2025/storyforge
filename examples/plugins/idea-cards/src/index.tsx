import { useEffect, useState, useSyncExternalStore } from 'react'
import type { ExtensionContext, ExtensionRecord } from '@storyforge/plugin-sdk'
export default { activate(ctx: ExtensionContext) {
  function Ideas() {
    useSyncExternalStore(ctx.i18n.subscribe, ctx.i18n.getLocale, ctx.i18n.getLocale)
    const [rows,setRows]=useState<ExtensionRecord[]>([]),[error,setError]=useState('')
    async function load(){try{setRows(await ctx.data.list('idea'));setError('')}catch(e){setError(String(e))}}
    useEffect(()=>{void load()},[])
    return <section><h3>{ctx.i18n.text("/source_9ba0bdc45805a386f694a163")}</h3><p>{ctx.i18n.text("/source_54058d6cef6736e9151579bf")}</p><button onClick={()=>ctx.ai.propose('brainstorm',`idea_${Date.now()}`,ctx.i18n.text("/source_5f60f2484610521f8c6cacd7"))}>{ctx.i18n.text("/source_f6b8a6487e40fc50c9e9763c")}</button><button onClick={()=>void load()}>{ctx.i18n.text("/source_56758df2a6b92a1c637e311e")}</button>{error&&<p role="alert">{error}</p>}{rows.map(row=>{const idea=row.payload as {title:string;premise:string;turn:string};return <article key={row.key}><h4>{idea.title}</h4><p>{idea.premise}</p><p>{idea.turn}</p></article>})}</section>
  }
  ctx.ui.registerView('ideas',Ideas)
} }
