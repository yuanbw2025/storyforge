import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { liveQuery } from 'dexie'
import { db } from '../../lib/db/schema'
import { effectiveNovelProfile, effectiveWorkKind } from '../../lib/workspace/work-kind'
import './extensions.css'
const Surface = lazy(() => import('./ExtensionSurface'))
const kinds: Record<string,string> = {short:'novel',script:'screenplay',comic:'comic',motion:'motion-drama',town:'ai-town',ttrpg:'ttrpg',chat:'character-interaction',avg:'avg',adventure:'text-adventure',openworld:'text-open-world'}
export default function ProductExtensionDock({product}:{product:string}) {
  const sfProjectCopy = useSfProjectCopy()

  const [params]=useSearchParams(),[open,setOpen]=useState(false),[scope,setScope]=useState<{projectId:number;workId:number;title:string}>()
  const projectId=Number(params.get('project')),workId=Number(params.get('work'))
  useEffect(()=>{const sub=liveQuery(async()=>{const project=projectId>0?await db.projects.get(projectId):undefined;const work=await db.works.get(workId||project?.activeWorkId||-1);if(!work||!work.id||(projectId&&work.projectId!==projectId))return undefined;if(product==='world'){if(!project||project.workspacePurpose!=='world-engine'||work.worldId!==project.activeWorldId)return undefined}else if(!['adventure','openworld'].includes(product)&&effectiveWorkKind(work)!==kinds[product]||(product==='short'&&effectiveNovelProfile(work)!=='short'))return undefined;return{projectId:work.projectId,workId:work.id,title:work.title}}).subscribe({next:setScope,error:()=>setScope(undefined)});return()=>sub.unsubscribe()},[product,projectId,workId])
  if(!scope)return null
  const path=`/workshop/workbench?project=${scope.projectId}&work=${scope.workId}&owner=${product==='world'?'world':'work'}`
  // World editing already embeds scoped extension surfaces; one entry avoids duplicate activation.
  if(product==='world')return <Link className="sf-product-plugin-entry" to={path}><SfProjectMessage id="/source_2baf98be2f8352f5eeeaa3df" /></Link>
  return <><button className="sf-product-plugin-entry" aria-expanded={open} onClick={()=>setOpen(!open)}><SfProjectMessage id="/source_9b702a5b34ebba702180673c" /></button>{open&&<aside className="sf-product-plugin-dock" aria-label={sfProjectCopy.text("/source_d0f31cc3b3ebece37e9c4838")}><header className="sf-extension-actions"><h3><SfProjectMessage id="/source_f5cc46a159f73aff43860ba6" params={{p0: (scope.title)}} /></h3><button onClick={()=>setOpen(false)}><SfProjectMessage id="/source_94efba2b452978d6df3dca90" /></button><Link to={path}><SfProjectMessage id="/source_c7f6c9e31d8e45b4d2816ac4" /></Link></header><Suspense fallback={<p><SfProjectMessage id="/source_04568f66788291efd83d7c19" /></p>}><Surface projectId={scope.projectId} workId={scope.workId} owner="work"/></Suspense></aside>}</>
}
