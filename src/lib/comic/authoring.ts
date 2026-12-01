import type { LangCode } from '../../i18n/catalog'
import { comicUiTextV1 } from '../../i18n/comic-ui-text'
import { ComicMessageErrorV1, comicDiagnosticTextV1 } from '../../i18n/comic-diagnostics'
import { db } from '../db/schema'
import { resolveScope, scopeTransactionTables } from '../workspace/scope'
import { assertComicTargetSpecV1 } from '../adaptation/contracts'
import { appendAgentEvent, getOrCreateAgentConversation, readAgentEvents } from '../agent/conversations'
import type { ComicTargetSpecV1, WorkspaceScope } from '../types'
export function defaultComicTargetSpec(sourceLocale:LangCode='zh-CN'):ComicTargetSpecV1 {
 return {format:'page-comic',audience:comicUiTextV1(sourceLocale,'msg_fd30ecb2c2'),readingDirection:'ltr',chapterCount:1,targetPagesPerChapter:8,pageSize:{width:1200,height:1700,unit:'px',bleed:0},colorMode:'color',artStyleBrief:comicUiTextV1(sourceLocale,'msg_c26fb4820f'),renderCandidatesPerPanel:3,imageCapabilityRequirement:{referenceImage:true,deterministicSeed:false,inpainting:false,commercialUseRequired:true,minimumWidth:512,minimumHeight:512}}
}
export async function requireComicAuthorRoot(input:WorkspaceScope) {
 const scope=await resolveScope({scope:input});const root=await db.adaptationProjects.where('workId').equals(scope.workId).first()
 if(!root?.id||root.medium!=='comic'||root.projectId!==scope.projectId||root.worldId!==scope.worldId)throw new ComicMessageErrorV1('msg_5124da03d8')
 return {scope,root}
}
/** Drafts are Work-owned author events, never a second copy of confirmed comic fields. */
export async function readComicAuthorDraft(scope:WorkspaceScope,key:string,locale:LangCode='zh-CN'):Promise<string|null> {
 await requireComicAuthorRoot(scope)
 const c=await getOrCreateAgentConversation({projectId:scope.projectId,scope,worldGroupId:null,purpose:`comic-author-draft:${key}`,title:comicDiagnosticTextV1(locale,'msg_52f02c43e9')})
 const rows=await readAgentEvents(c.id!,scope);return rows[rows.length-1]?.content??null
}
export async function saveComicAuthorDraft(scope:WorkspaceScope,key:string,content:string,locale:LangCode='zh-CN') {
 await requireComicAuthorRoot(scope)
 const c=await getOrCreateAgentConversation({projectId:scope.projectId,scope,worldGroupId:null,purpose:`comic-author-draft:${key}`,title:comicDiagnosticTextV1(locale,'msg_52f02c43e9')})
 await appendAgentEvent({projectId:scope.projectId,scope,conversationId:c.id!,kind:'message',role:'user',content})
}
export async function updateComicTargetSpecV1(input:{scope:WorkspaceScope;expectedRevision:number;targetSpec:ComicTargetSpecV1}) {
 assertComicTargetSpecV1(input.targetSpec);const {root}=await requireComicAuthorRoot(input.scope)
 return db.transaction('rw',scopeTransactionTables(db.adaptationProjects,db.comicPanels,db.comicPages),async()=>{
  const current=await db.adaptationProjects.get(root.id!)
  if(!current||current.medium!=='comic'||current.revision!==input.expectedRevision)throw new ComicMessageErrorV1('msg_014100e588')
  if(current.status==='complete')throw new ComicMessageErrorV1('msg_489584c725')
  const pages=await db.comicPages.where('adaptationProjectId').equals(root.id!).toArray()
  if(pages.length)await db.comicPanels.where('pageId').anyOf(pages.map(p=>p.id!)).modify({narrativeReviewRevision:null,visualReviewRevision:null,visualReviewBasis:null,visualReviewedAt:null})
  await db.adaptationProjects.update(root.id!,{targetSpec:structuredClone(input.targetSpec),briefSourceManifestVersion:null,planSourceManifestVersion:null,visualBibleSourceManifestVersion:null,status:'brief-review',revision:current.revision+1,updatedAt:Date.now()})
 })
}
