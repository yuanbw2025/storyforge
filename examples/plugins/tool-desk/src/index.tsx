import { useState, useSyncExternalStore } from 'react'
import type { ExtensionContext } from '@storyforge/plugin-sdk'
export default { activate(ctx: ExtensionContext) {
  function Tools() {
    useSyncExternalStore(ctx.i18n.subscribe, ctx.i18n.getLocale, ctx.i18n.getLocale)
 const [query,setQuery]=useState(() => ctx.i18n.text("/source_c499ec83c91d203a288b63f3")); return <section><h3>{ctx.i18n.text("/source_35a27c066d19280c728bfcc5")}</h3><p>{ctx.i18n.text("/source_b21fe94c55f38781b55b325d")}</p><label>{ctx.i18n.text("/source_9a6ee23aa591a9f54270c355", {p0: ""})}<input value={query} onChange={e=>setQuery(e.target.value)}/></label><button onClick={()=>ctx.tools.open('local','lookup',{query})}>{ctx.i18n.text("/source_fd5900eabf52b0b6b6c91b3f")}</button></section> }
  ctx.ui.registerView('tools',Tools)
} }
