import { useSyncExternalStore } from 'react'
import type { ExtensionContext } from '@storyforge/plugin-sdk'
export default { activate(ctx: ExtensionContext) {
  function Flow() {
    useSyncExternalStore(ctx.i18n.subscribe, ctx.i18n.getLocale, ctx.i18n.getLocale)
 return <section><small>{ctx.i18n.text("/source_fd011374c3dfd62e75cadfc5")}</small><h3>{ctx.i18n.text("/source_16955ec88539d972fd1f821e")}</h3><p>{ctx.i18n.text("/source_b7fb17b57c93de8ae223b1d9")}</p><ol><li>{ctx.i18n.text("/source_5c49be02d7cbfd11f073c35c")}</li><li>{ctx.i18n.text("/source_b324f0d28dfab56449657a74")}</li><li>{ctx.i18n.text("/source_61a0fcf50645e73018b090e9")}</li></ol><button onClick={() => ctx.flows.open('conflict-to-plot')}>{ctx.i18n.text("/source_0ac919787dbebfa1aa4668a6")}</button></section> }
  ctx.ui.registerView('flow', Flow)
} }
