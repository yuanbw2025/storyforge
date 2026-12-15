import { useSyncExternalStore } from 'react'
import type {ExtensionContext} from '@storyforge/plugin-sdk'
export default {activate(ctx:ExtensionContext){function Rules(){
    useSyncExternalStore(ctx.i18n.subscribe, ctx.i18n.getLocale, ctx.i18n.getLocale)
return <section><h3>{ctx.i18n.text("/source_c3353d890a844806a8ddf7ef")}</h3><p>{ctx.i18n.text("/source_d3b185a91d02cfd75e1816df")}</p><button onClick={()=>ctx.rules.install('harbor')}>{ctx.i18n.text("/source_703406036a273a707d3e9291")}</button></section>}ctx.ui.registerView('rules',Rules)}}
