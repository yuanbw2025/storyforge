import { useTranslation } from '../../i18n'
import { shortNovelTranslatorV1, shortNovelFailureTextV1 } from '../../i18n/short-novel'
import { useEffect, useState } from 'react'
import { liveQuery } from 'dexie'
import type { CreationReleaseV1, Project, WorkspaceScope } from '../../lib/types'
import { resolveScope } from '../../lib/workspace/scope'
import { listShortNovelReleasesV1, readShortNovelReleaseManifestV1, renderShortNovelReleaseJsonV1, renderShortNovelReleaseMarkdownV1, renderShortNovelReleaseTextV1 } from '../../lib/short-novel/service'

/** Historical shortform releases remain readable after the same Work expands to longform. */
export default function ShortNovelHistory({project}:{project:Project}) {
  const { lang } = useTranslation(), t = shortNovelTranslatorV1(lang)
  const [state,setState] = useState<{scope:WorkspaceScope;rows:CreationReleaseV1[]}|null>(null)
  const [error,setError] = useState<unknown>('')
  const errorText = shortNovelFailureTextV1(lang, error)
  useEffect(()=>{
    const sub=liveQuery(async()=>{const scope=await resolveScope({projectId:project.id!});return {scope,rows:await listShortNovelReleasesV1(scope)}}).subscribe({next:setState,error:cause=>setError(cause)})
    return ()=>sub.unsubscribe()
  },[project.id])
  const download=async(row:CreationReleaseV1,format:'md'|'txt'|'json')=>{
    try {
      const manifest=await readShortNovelReleaseManifestV1(state!.scope,row.id!)
      const body=format==='md'?renderShortNovelReleaseMarkdownV1(manifest):format==='txt'?renderShortNovelReleaseTextV1(manifest):renderShortNovelReleaseJsonV1(manifest)
      const url=URL.createObjectURL(new Blob([body],{type:format==='json'?'application/json':'text/plain;charset=utf-8'}))
      const a=document.createElement('a');a.href=url;a.download=t('historyFilename', { p0: manifest.work.title.replace(/[\\/:*?"<>|]/g,'_'), p1: row.version, p2: format });a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
    } catch(cause){setError(cause)}
  }
  if(!state?.rows.length&&!error)return null
  return <details className="lf-paper"><summary>{t('historyVersions')}</summary><p>{t('historyNotice')}</p>{state?.rows.map(row=><div key={row.id}><strong>{row.label}</strong>{(['md','txt','json'] as const).map(format=><button className="lf-action" key={format} onClick={()=>void download(row,format)}>{t('download')} {format.toUpperCase()}</button>)}</div>)}{errorText&&<p role="alert">{errorText}</p>}</details>
}
