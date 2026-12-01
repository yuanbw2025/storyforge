import { getLang, useTranslation } from '../../i18n'

import { screenplayUiTextV1 } from '../../i18n/screenplay-ui'
import { useAdaptationSourceContent } from '../../hooks/useAdaptationSourceContent'
import type { AdaptationProject, AdaptationSourceUnit, WorkspaceScope } from '../../lib/types'
export default function ScreenplaySource({scope,root,units}:{scope:WorkspaceScope;root:AdaptationProject;units:AdaptationSourceUnit[]}){
  useTranslation()

 const {selected,content,error,busy,read}=useAdaptationSourceContent(scope,root)
 return <section className="sp-source"><h3>{screenplayUiTextV1(getLang(), 'msg_f9775106c5')}</h3><p>{screenplayUiTextV1(getLang(), 'msg_9ab205c1bc', { p0: String(root.activeSourceManifestVersion), p1: String(units.length) })}</p><div className="sp-source-layout"><nav aria-label={screenplayUiTextV1(getLang(), 'msg_a6f2a6b98d')}>{units.map(unit=><button className={selected===unit.sourceUnitKey?'active':''} disabled={busy} key={unit.sourceUnitKey} onClick={()=>void read(unit.sourceUnitKey)}>{unit.label}<small>{screenplayUiTextV1(getLang(), 'msg_f2cdc29eed', { p0: String(unit.wordCount) })}</small></button>)}</nav><article>{error&&<p role="alert">{error}</p>}{busy?screenplayUiTextV1(getLang(), 'msg_3d0ef515e0'):content?<pre>{content}</pre>:<p>{screenplayUiTextV1(getLang(), 'msg_c4455eb69b')}</p>}</article></div></section>
}
