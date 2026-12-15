import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect,it,vi } from 'vitest'
import { setLang } from '../../src/i18n'
import type { AdaptationProject,WorkspaceScope } from '../../src/lib/types'
import * as source from '../../src/lib/adaptation/source-manifest'
import { useAdaptationSourceContent } from '../../src/hooks/useAdaptationSourceContent'

prepareLanguageSwitches(['en', 'de', 'fr'])

Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true})
it('a language switch discards stale wrappers and a simultaneous owner change cannot carry a previous selection into another work',async()=>{
  vi.stubEnv('DEV',true);history.replaceState(null,'','/?i18nPreview=1');setLang('zh-CN')
  const pending:Array<{input:Parameters<typeof source.readAdaptationSourceContent>[0];resolve:()=>void;value:any}>=[]
  const reader=vi.spyOn(source,'readAdaptationSourceContent').mockImplementation(input=>new Promise(resolve=>{const job:typeof pending[number]={input,value:null,resolve:()=>resolve(job.value)};pending.push(job)}))
  const finish=(index:number,content:string)=>{pending[index].value={units:[{content}]};pending[index].resolve()}
  const host=document.createElement('div');document.body.append(host);const root=createRoot(host)
  function View({scope,adaptation}:{scope:WorkspaceScope;adaptation:AdaptationProject}){const state=useAdaptationSourceContent(scope,adaptation);return <><button onClick={()=>void state.read('unit-1')}>Read fixture</button><output>{state.selected+'|'+state.content+'|'+state.error}</output></>}
  const scope={projectId:11,worldId:12,workId:13},adaptation={id:14,activeSourceManifestVersion:1} as AdaptationProject
  try{
    await act(async()=>root.render(<View scope={scope} adaptation={adaptation}/>));await act(async()=>host.querySelector('button')!.click())
    expect(pending[0].input.locale).toBe('zh-CN')
    await act(async()=>setLang('en'));expect(pending[1].input.locale).toBe('en')
    await act(async()=>finish(1,'English wrapper: 作者原文'));expect(host.querySelector('output')!.textContent).toBe('unit-1|English wrapper: 作者原文|')
    await act(async()=>finish(0,'过期中文包装'));expect(host.textContent).not.toContain('过期中文包装')
    await act(async()=>setLang('de'));expect(pending[2].input.locale).toBe('de');expect(host.textContent).not.toContain('English wrapper')
    await act(async()=>{setLang('fr');root.render(<View scope={{projectId:21,worldId:22,workId:23}} adaptation={{...adaptation,id:24}}/>)})
    expect(reader).toHaveBeenCalledTimes(3);expect(host.querySelector('output')!.textContent).toBe('||')
    await act(async()=>finish(2,'Old work result'));expect(host.querySelector('output')!.textContent).toBe('||')
    await act(async()=>host.querySelector('button')!.click());expect(pending[3].input).toMatchObject({locale:'fr',targetScope:{projectId:21,worldId:22,workId:23},adaptationProjectId:24})
    await act(async()=>finish(3,'Nouveau texte'));expect(host.querySelector('output')!.textContent).toBe('unit-1|Nouveau texte|')
  }finally{await act(async()=>root.unmount());host.remove();vi.restoreAllMocks();setLang('zh-CN');history.replaceState(null,'','/');vi.unstubAllEnvs()}
})
