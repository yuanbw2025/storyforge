import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from '../i18n'
import type { LangCode } from '../i18n/catalog'
import { LocalizedDomainError } from '../i18n/domain-error'
import emergency from '../i18n/emergency.json'
import { readAdaptationSourceContent } from '../lib/adaptation/source-manifest'
import type { AdaptationProject, WorkspaceScope } from '../lib/types'

const empty = { selected: '', content: '', failure: null as unknown, busy: false, locale: 'zh-CN' as LangCode }

export function useAdaptationSourceContent(scope: WorkspaceScope, root: AdaptationProject) {
  const { lang }=useTranslation()
  const request = useRef<symbol | null>(null)
  const { projectId, worldId, workId } = scope
  const { id, activeSourceManifestVersion } = root
  const ownerKey = `${projectId}:${worldId}:${workId}:${id}:${activeSourceManifestVersion}`
  const [state, setState] = useState(()=>({...empty,locale:lang,ownerKey}))

  useLayoutEffect(() => {
    setState({...empty,ownerKey})
    return () => { request.current = null }
  }, [ownerKey])

  const read=useCallback(async(key: string) => {
    const current = Symbol()
    request.current = current
    setState({ ...empty, ownerKey, selected: key, busy: true,locale:lang })
    try {
      const result = await readAdaptationSourceContent({
        locale:lang,targetScope: {projectId,worldId,workId}, adaptationProjectId: id!,
        manifestVersion: activeSourceManifestVersion, sourceUnitKeys: [key],
      })
      if (request.current === current) {
        setState({ ...empty, ownerKey, selected: key,locale:lang, content: result.units.map(unit => unit.content).join('\n\n') })
      }
    } catch (failure) {
      if (request.current === current) setState({ ...empty, ownerKey, selected: key,locale:lang, failure })
    }
  },[lang,projectId,worldId,workId,id,activeSourceManifestVersion,ownerKey])

  // Re-read only on an explicit language switch. This is a local, hash-checked
  // source read; it never invokes a model or changes the original manuscript.
  useLayoutEffect(()=>{
    if(state.ownerKey===ownerKey&&state.selected&&state.locale!==lang)void read(state.selected)
  },[lang,read,state.selected,state.locale,state.ownerKey,ownerKey])
  const visible=state.ownerKey===ownerKey?state:empty
  const error=!visible.failure?'':visible.failure instanceof LocalizedDomainError?visible.failure.formatNative(lang):lang==='zh-CN'?String(visible.failure):emergency[lang].unavailable
  return { selected:visible.selected,content:visible.locale===lang?visible.content:'',busy:visible.busy,error,read }
}
