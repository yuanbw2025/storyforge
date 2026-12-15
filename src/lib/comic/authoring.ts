import type { LangCode } from '../../i18n/catalog'
import { ComicMessageErrorV1, comicDiagnosticTextV1 } from '../../i18n/comic-diagnostics'
import type { Transaction } from 'dexie'
import { db } from '../db/schema'
import { resolveScope, scopeTransactionTables } from '../workspace/scope'
import { assertComicTargetSpecV1 } from '../adaptation/contracts'
import { candidateDraftItemKeysV1 } from '../agent/candidate-draft-coordinator'
import { readWorkAuthorDraftEventsV1, writeWorkAuthorDraftEventV1 } from '../authoring/work-author-drafts'
import type { AdaptationProject, ComicPage, ComicPanel, ComicTargetSpecV1, ComicVisualSubject, ComicVisualSubjectAuthorDraftV1, WorkspaceScope } from '../types'
export { defaultComicTargetSpec } from '../adaptation/target-defaults'
export async function requireComicAuthorRoot(input:WorkspaceScope,transaction?:Transaction) {
 const scope=await resolveScope({scope:input},transaction)
 const adaptations=transaction?.table<AdaptationProject,number>(db.adaptationProjects.name)??db.adaptationProjects
 const root=await adaptations.where('workId').equals(scope.workId).first()
 if(!root?.id||root.medium!=='comic'||root.projectId!==scope.projectId||root.worldId!==scope.worldId)throw new ComicMessageErrorV1('msg_5124da03d8')
 return {scope,root}
}

export function comicPanelDraftKeyV1(panel: Pick<ComicPanel, 'id' | 'revision'>) { return `panel:${panel.id}:r${panel.revision}` }
export function comicPageSummaryDraftKeyV1(page: Pick<ComicPage, 'id' | 'revision'>) { return `page:${page.id}:summary:r${page.revision}` }
export function comicVisualSubjectDraftKeyV1(subject: Pick<ComicVisualSubject, 'id' | 'revision'>) { return `subject:${subject.id}:r${subject.revision}` }

export function comicCandidateDraftKeyV1(runId: number) { return `candidate:${runId}` }

export function comicAuthorDraftChannelV1(key: string, locale: LangCode = 'zh-CN') {
  return { purpose: 'comic-author-draft:' + key, title: comicDiagnosticTextV1(locale,'msg_52f02c43e9') }
}

export function readComicCandidateDraftV1(savedText: string | null, original: unknown, originalSelection = original) {
  let draft: { text?: string; accepted?: string[]; visualConfirmed?: boolean } | null = null
  try {
    const parsed = savedText ? JSON.parse(savedText) : null
    if (parsed?.comicAuthorCandidate === 1) draft = parsed
  } catch { /* The earlier workbench stored the raw JSON text. */ }
  return {
    text: draft?.text ?? savedText ?? JSON.stringify(original, null, 2),
    keys: draft?.accepted ?? candidateDraftItemKeysV1(originalSelection),
    visualConfirmed: draft?.visualConfirmed === true,
  }
}

export function encodeComicCandidateDraftV1(text: string, accepted: readonly string[], visualConfirmed: boolean) {
  return JSON.stringify({ comicAuthorCandidate: 1, text, accepted, visualConfirmed })
}

export function comicCandidateKeysAfterEditV1(previousText: string, text: string, accepted: ReadonlySet<string>) {
  try {
    const previous = new Set(candidateDraftItemKeysV1(JSON.parse(previousText)))
    const current = candidateDraftItemKeysV1(JSON.parse(text))
    return new Set(current.filter(key => accepted.has(key) || !previous.has(key)))
  } catch { return accepted }
}

export function comicVisualSubjectDraftV1(subject: ComicVisualSubject): ComicVisualSubjectAuthorDraftV1 {
  const { stableKey, kind, characterId, locationRefKey, label, design, sourceUnitIds, status } = subject
  return { stableKey, kind, characterId, locationRefKey, label, design: structuredClone(design), sourceUnitIds: [...sourceUnitIds], status }
}

/** Drafts are Work-owned author events, never a second copy of confirmed comic fields. */
export async function readComicAuthorDraft(scope:WorkspaceScope,key:string,transactionOrLocale?: Transaction | LangCode):Promise<string|null> {
  const transaction = typeof transactionOrLocale === 'string' ? undefined : transactionOrLocale
 await requireComicAuthorRoot(scope,transaction)
 const rows = await readWorkAuthorDraftEventsV1(scope, comicAuthorDraftChannelV1(key).purpose, transaction)
 return rows[rows.length - 1]?.content ?? null
}
export async function saveComicAuthorDraft(scope:WorkspaceScope,key:string,content:string,locale:LangCode='zh-CN') {
 await requireComicAuthorRoot(scope)
 await writeWorkAuthorDraftEventV1(scope, comicAuthorDraftChannelV1(key, locale), content)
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
