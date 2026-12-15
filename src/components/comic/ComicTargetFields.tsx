import { getLang, useTranslation } from '../../i18n'

import { comicUiTextV1 } from '../../i18n/comic-ui'
import type { ComicTargetSpecV1 } from '../../lib/types'
export default function ComicTargetFields({value:v,onChange}:{value:ComicTargetSpecV1;onChange:(value:ComicTargetSpecV1)=>void}) {
  useTranslation()

 const set=(patch:Partial<ComicTargetSpecV1>)=>onChange({...v,...patch})
 return <>
 <label>{comicUiTextV1(getLang(), 'msg_57d27af932')}<select value={v.readingDirection} onChange={e=>set({readingDirection:e.target.value as 'ltr'|'rtl'})}><option value="ltr">{comicUiTextV1(getLang(), 'msg_3b0749d109')}</option><option value="rtl">{comicUiTextV1(getLang(), 'msg_0923e84f3a')}</option></select></label>
 <label>{comicUiTextV1(getLang(), 'msg_d42cdec0f2')}<input type="number" min={1} max={100} value={v.chapterCount} onChange={e=>set({chapterCount:Number(e.target.value)})}/></label>
 <label>{comicUiTextV1(getLang(), 'msg_44a63d2253')}<input type="number" min={1} max={100} value={v.targetPagesPerChapter} onChange={e=>set({targetPagesPerChapter:Number(e.target.value)})}/></label>
 <label>{comicUiTextV1(getLang(), 'msg_e831819d5e')}<select value={v.colorMode} onChange={e=>set({colorMode:e.target.value as ComicTargetSpecV1['colorMode']})}><option value="color">{comicUiTextV1(getLang(), 'msg_db57813f39')}</option><option value="grayscale">{comicUiTextV1(getLang(), 'msg_1ad93b9f7a')}</option><option value="monochrome">{comicUiTextV1(getLang(), 'msg_47d88357c5')}</option></select></label>
 <label>{comicUiTextV1(getLang(), 'msg_37ef33fff6')}<input value={v.audience} onChange={e=>set({audience:e.target.value})}/></label>
 <label>{comicUiTextV1(getLang(), 'msg_0b59f70f31')}<select value={v.renderCandidatesPerPanel} onChange={e=>set({renderCandidatesPerPanel:Number(e.target.value) as 2|3|4})}>{[2,3,4].map(n=><option key={n}>{n}</option>)}</select></label>
 <label className="cp-wide">{comicUiTextV1(getLang(), 'msg_fa09bc8682')}<textarea value={v.artStyleBrief} onChange={e=>set({artStyleBrief:e.target.value})}/></label>
 {(['width','height','bleed'] as const).map((key,i)=><label key={key}>{[comicUiTextV1(getLang(), 'msg_a93e243cd1'),comicUiTextV1(getLang(), 'msg_e1a305a9ef'),comicUiTextV1(getLang(), 'msg_497b79c69b')][i]}<input type="number" min={key==='bleed'?0:1} value={v.pageSize[key]} onChange={e=>set({pageSize:{...v.pageSize,[key]:Number(e.target.value)}})}/></label>)}
 <label>{comicUiTextV1(getLang(), 'msg_3703f68a9d')}<select value={v.pageSize.unit} onChange={e=>set({pageSize:{...v.pageSize,unit:e.target.value as 'px'|'mm'}})}><option value="px">{comicUiTextV1(getLang(), 'msg_b512acc781')}</option><option value="mm">{comicUiTextV1(getLang(), 'msg_0d858112ea')}</option></select></label>
 </>
}
