import { db } from '../db/schema'
import { resolveScope, scopeTransactionTables } from '../workspace/scope'
import { assertComicTargetSpecV1 } from '../adaptation/contracts'
import { appendAgentEvent, getOrCreateAgentConversation, readActiveAgentConversationV1, readAgentEvents } from '../agent/conversation-channel'
import type { ComicTargetSpecV1, WorkspaceScope } from '../types'
export { defaultComicTargetSpec } from '../adaptation/target-defaults'
export async function requireComicAuthorRoot(input:WorkspaceScope) {
 const scope=await resolveScope({scope:input});const root=await db.adaptationProjects.where('workId').equals(scope.workId).first()
 if(!root?.id||root.medium!=='comic'||root.projectId!==scope.projectId||root.worldId!==scope.worldId)throw new Error('当前漫画作品不存在或不属于此工作区')
 return {scope,root}
}
/** Drafts are Work-owned author events, never a second copy of confirmed comic fields. */
export async function readComicAuthorDraft(scope:WorkspaceScope,key:string):Promise<string|null> {
 await requireComicAuthorRoot(scope)
 const conversation=await readActiveAgentConversationV1(scope,`comic-author-draft:${key}`,null)
 if(conversation?.id==null)return null
 const rows=await readAgentEvents(conversation.id,scope);return rows[rows.length-1]?.content??null
}
export async function saveComicAuthorDraft(scope:WorkspaceScope,key:string,content:string) {
 await requireComicAuthorRoot(scope)
 const c=await getOrCreateAgentConversation({projectId:scope.projectId,scope,worldGroupId:null,purpose:`comic-author-draft:${key}`,title:'漫画编辑草稿'})
 await appendAgentEvent({projectId:scope.projectId,scope,conversationId:c.id!,kind:'message',role:'user',content})
}
export async function updateComicTargetSpecV1(input:{scope:WorkspaceScope;expectedRevision:number;targetSpec:ComicTargetSpecV1}) {
 assertComicTargetSpecV1(input.targetSpec);const {root}=await requireComicAuthorRoot(input.scope)
 return db.transaction('rw',scopeTransactionTables(db.adaptationProjects,db.comicPanels,db.comicPages),async()=>{
  const current=await db.adaptationProjects.get(root.id!)
  if(!current||current.medium!=='comic'||current.revision!==input.expectedRevision)throw new Error('漫画规格已变化，请重新读取')
  if(current.status==='complete')throw new Error('请先重新打开漫画审校')
  const pages=await db.comicPages.where('adaptationProjectId').equals(root.id!).toArray()
  if(pages.length)await db.comicPanels.where('pageId').anyOf(pages.map(p=>p.id!)).modify({narrativeReviewRevision:null,visualReviewRevision:null,visualReviewBasis:null,visualReviewedAt:null})
  await db.adaptationProjects.update(root.id!,{targetSpec:structuredClone(input.targetSpec),briefSourceManifestVersion:null,planSourceManifestVersion:null,visualBibleSourceManifestVersion:null,status:'brief-review',revision:current.revision+1,updatedAt:Date.now()})
 })
}
