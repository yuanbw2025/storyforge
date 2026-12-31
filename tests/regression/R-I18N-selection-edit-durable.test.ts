import { installCapturedLongformTemplates } from '../helpers/longform-legacy-library'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Table } from 'dexie'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { changeLanguage, setLang, translate } from '../../src/i18n'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { SelectionEditError } from '../../src/i18n/selection-edit-error'
import { buildSelectionEditPromptV1, SELECTION_EDIT_ACTIONS, selectionPromptModuleKeyV1 } from '../../src/lib/ai/adapters/selection-edit-adapter'
import { renderPrompt } from '../../src/lib/ai/prompt-engine'
import { SYSTEM_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds'
import { validateSelectionEditTargetV1, generateSelectionEditCandidateV1, adoptSelectionEditCandidateV1, acknowledgeSelectionCheckReportV1, readPendingSelectionEditCandidateV1 } from '../../src/lib/agent/run/selection-edit-durable'
import { createAgentRunCheckpointV1 } from '../../src/lib/agent/run/checkpoint'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import { db } from '../../src/lib/db/schema'
import { exportProjectJSON, importProjectJSON } from '../../src/lib/export/json-export'
import { PROJECT_TABLES } from '../../src/lib/registry/project-tables'
import { usePromptStore } from '../../src/stores/prompt'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { finalizeCurrentFixtureV1 } from '../helpers/current-resource-identity'
import legacy from '../fixtures/i18n/selection-edit-legacy-v1.json'
import foreignLegacy from '../fixtures/i18n/selection-edit-foreign-legacy-v1.json'

const SOURCE='<p>Rain covered the square. The bell rang behind Mira. She kept walking.</p>'
const SELECTED='The bell rang behind Mira.'
const OUTPUT='Behind Mira, the old bronze bell rang again.'
const EXPECTED=SOURCE.replace(SELECTED,OUTPUT)
const seeds=SYSTEM_PROMPT_SEEDS.filter(seed=>['chapter.polish','chapter.expand','chapter.condense','chapter.rewrite','chapter.check','chapter.de-ai'].includes(seed.moduleKey))
const snapshot=()=>({from:26,to:51,text:SELECTED,sourceHtml:SOURCE})
async function fixture(){
 const made=await seedCurrentWorkspace('I18N_SELECTION_WORK')
 const {projectId,worldId,workId}=made.scope,now=Date.now()
 const worldGroupId=await db.worldGroups.add({projectId,worldId,name:'AUTHOR_WORLD',description:'',type:'primary',order:0,createdAt:now,updatedAt:now}) as number
 const outlineNodeId=await db.outlineNodes.add({projectId,workId,worldGroupId,parentId:null,type:'chapter',title:'AUTHOR_CHAPTER',summary:'',order:0,createdAt:now,updatedAt:now}) as number
 const chapterId=await db.chapters.add({projectId,outlineNodeId,title:'AUTHOR_CHAPTER',content:SOURCE,wordCount:13,status:'draft',order:0,notes:'',createdAt:now,updatedAt:now}) as number
 await finalizeCurrentFixtureV1(projectId)
 return {scope:made.scope,worldGroupId,chapterId}
}
const preview=({outputText}:{outputText:string})=>SOURCE.replace(SELECTED,outputText)
const nextLocale=(locale:LangCode):LangCode=>locale==='fr'?'es':'fr'
beforeEach(async()=>{
 vi.stubEnv('DEV',true);window.history.replaceState(null,'','/?i18nPreview=1');setLang('zh-CN')
 vi.stubGlobal('fetch',vi.fn(()=>{throw new Error('NO_EXTERNAL_CALLS')}))
 await db.delete();await db.open()
 const templates=seeds.map((seed,index)=>({...structuredClone(seed),id:index+1,createdAt:1,updatedAt:1}))
 await db.promptTemplates.bulkAdd(templates);usePromptStore.setState({templates,loaded:true,initializationIssue:null})
})
afterEach(()=>{expect(fetch).not.toHaveBeenCalled();db.close();setLang('zh-CN');window.history.replaceState(null,'','/');vi.unstubAllGlobals();vi.unstubAllEnvs();vi.restoreAllMocks()})

it('guards the full migrated selection closure and the two legacy editor entry functions against direct/encoded Han literals',()=>{
 const scan=(node:ts.Node,hits:string[])=>{if((ts.isStringLiteralLike(node)||ts.isJsxText(node)||ts.isTemplateHead(node)||ts.isTemplateMiddle(node)||ts.isTemplateTail(node))&&/\p{Script=Han}/u.test(node.text))hits.push(node.text);ts.forEachChild(node,n=>scan(n,hits))}
 for(const file of ['src/lib/ai/adapters/selection-edit-adapter.ts','src/lib/agent/run/selection-edit-durable.ts','src/components/editor/FloatingToolbar.tsx','src/components/editor/SelectionEditFailure.tsx','src/i18n/selection-edit-error.ts']){
  const ast=ts.createSourceFile(file,readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true,file.endsWith('tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS),hits:string[]=[];scan(ast,hits);expect(hits,file).toEqual([])
 }
 const editor=ts.createSourceFile('ChapterEditor.tsx',readFileSync('src/components/editor/ChapterEditor.tsx','utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),found:string[]=[]
 const visit=(node:ts.Node)=>{if(ts.isVariableDeclaration(node)&&ts.isIdentifier(node.name)&&['handlePolish','handleExpand'].includes(node.name.text)){found.push(node.name.text);const hits:string[]=[];scan(node,hits);expect(hits).toEqual([])}ts.forEachChild(node,visit)};visit(editor);expect(found.sort()).toEqual(['handleExpand','handlePolish'])
})

it.each(SUPPORTED_LOCALES)('builds all seven complete %s adapter requests with exact author input and translated defaults',async locale=>{
 await changeLanguage(locale)
 for(const action of SELECTION_EDIT_ACTIONS){
  const messages=buildSelectionEditPromptV1(action,SELECTED),text=messages.map(row=>row.content).join('\n')
  expect(text).toContain(SELECTED);expect(text).not.toContain('Rain covered the square');expect(text).not.toContain('She kept walking')
  expect(text).not.toContain('{{');if(locale!=='zh-CN')expect(text).not.toMatch(/\p{Script=Han}/u)
  if(action==='polish')expect(text).toContain(translate(locale,'selectionEdit.polishInstruction'))
 }
})

it('keeps the original Chinese request bytes for the five legacy actions and binds both de-AI actions to chapter.de-ai',()=>{
 for(const action of SELECTION_EDIT_ACTIONS){
  const expected = action==='deai' || action==='deai-full' ? 'chapter.de-ai' : `chapter.${action}` as const
  expect(selectionPromptModuleKeyV1(action)).toBe(expected)
  const template=usePromptStore.getState().getActive(expected,'zh-CN')
  const context=action==='polish'?{text:SELECTED,instruction:'优化文笔，使表达更准确、生动，同时保持事实与原意不变'}:action==='expand'?{text:SELECTED,userHint:undefined}:{text:SELECTED}
  expect(buildSelectionEditPromptV1(action,SELECTED,'zh-CN')).toEqual(renderPrompt(template,context).messages)
 }
})

it('keeps the selection bounds separate from the non-empty whole chapter requirement',()=>{
 const target=(text:string)=>({...snapshot(),text,sourceHtml:'<p>'+text+'</p>'})
 expect(()=>validateSelectionEditTargetV1(target(' '),'deai-full')).toThrow(new SelectionEditError('sourceEmpty'))
 for(const text of ['short','x'.repeat(5000)]){
  expect(()=>validateSelectionEditTargetV1(target(text),'deai')).toThrow(new SelectionEditError('selectionLength'))
  expect(()=>validateSelectionEditTargetV1(target(text),'deai-full')).not.toThrow()
 }
 for(const count of [6,4999])expect(()=>validateSelectionEditTargetV1(target('x'.repeat(count)),'deai')).not.toThrow()
})

it.each(SUPPORTED_LOCALES)('freezes %s before the model awaits and adopts after display changes without a repeated call or stale history',async locale=>{
 await changeLanguage(locale);const f=await fixture();let finish!:()=>void;const gate=new Promise<void>(resolve=>{finish=resolve})
 const run=vi.fn(async(messages:{content:string}[])=>{const text=messages.map(row=>row.content).join('\n');expect(text).toContain(SELECTED);if(locale!=='zh-CN')expect(text).not.toMatch(/\p{Script=Han}/u);await gate;return OUTPUT})
 const pending=generateSelectionEditCandidateV1({...f,action:'rewrite',selection:snapshot(),previewReplacement:preview,runAI:run})
 await vi.waitFor(()=>expect(run).toHaveBeenCalledOnce());await changeLanguage(nextLocale(locale));finish()
 const generated=await pending;expect(generated.candidate.promptLocale).toBe(locale);expect(generated.candidate.selectedText).toBe(SELECTED)
 expect(generated.snapshot.contract.objective).toBe(translate(locale,'selectionEdit.objectiveEdit',{action:translate(locale,'selectionEdit.actions.rewrite')}))
 const recovered=await readPendingSelectionEditCandidateV1(f);expect(recovered?.candidate).toEqual(generated.candidate)
 expect((await db.chapters.get(f.chapterId))!.content).toBe(SOURCE)
 const adopted=await adoptSelectionEditCandidateV1({scope:f.scope,runId:generated.snapshot.run.id});expect(adopted.snapshot.projection.state).toBe('completed');expect(adopted.receiptHash).toHaveLength(64)
 expect((await db.chapters.get(f.chapterId))!.content).toBe(EXPECTED);expect(run).toHaveBeenCalledOnce()
 await changeLanguage(locale);const again=await adoptSelectionEditCandidateV1({scope:f.scope,runId:generated.snapshot.run.id});expect(again.receiptHash).toBe(adopted.receiptHash);expect(run).toHaveBeenCalledOnce()
})

it.each(SUPPORTED_LOCALES)('keeps a %s check report read-only and can close it after a display change',async locale=>{
 await changeLanguage(locale);const f=await fixture();const before=await db.chapters.get(f.chapterId);const run=vi.fn(async()=>'No verifiable problems.')
 const generated=await generateSelectionEditCandidateV1({...f,action:'check',selection:snapshot(),runAI:run})
 await changeLanguage(nextLocale(locale));await expect(adoptSelectionEditCandidateV1({scope:f.scope,runId:generated.snapshot.run.id})).rejects.toMatchObject({key:'checkCannotWrite'})
 const closed=await acknowledgeSelectionCheckReportV1({scope:f.scope,runId:generated.snapshot.run.id});expect(closed.snapshot.projection.state).toBe('completed');expect(closed.receiptHash).toHaveLength(64)
 expect(await db.chapters.get(f.chapterId)).toEqual(before);expect(run).toHaveBeenCalledOnce()
})

it.each([legacy,foreignLegacy])('recovers and adopts the genuine pre-locale checkpoint ($provenance) without adding fields or changing original checkpoint hashes',async legacy=>{
 installCapturedLongformTemplates(legacy.candidate.action === 'rewrite' ? 'chapter.rewrite' : 'chapter.polish')
 const registered=new Map(PROJECT_TABLES.map(row=>[row.name,row.table]))
 for(const [name,rows] of Object.entries(legacy.tables)){const table=registered.get(name) as Table|undefined;expect(table,name).toBeDefined();await table!.bulkPut(structuredClone(rows))}
 const checkpoints=await db.agentRunCheckpoints.toArray();expect('promptLocale' in legacy.candidate).toBe(false)
 await changeLanguage('de');const restored=await readPendingSelectionEditCandidateV1({scope:legacy.scope,worldGroupId:legacy.worldGroupId,chapterId:legacy.chapterId})
 expect(restored?.candidate).toEqual(legacy.candidate);expect(restored?.candidate).not.toHaveProperty('promptLocale')
 expect(await db.agentRunCheckpoints.toArray()).toEqual(checkpoints)
 const adopted=await adoptSelectionEditCandidateV1({scope:legacy.scope,runId:legacy.runId});expect(adopted.snapshot.projection.state).toBe('completed');expect(adopted.candidate).toEqual(legacy.candidate)
 expect((await db.chapters.get(legacy.chapterId))!.content).toBe(legacy.expected);expect(await db.agentRunCheckpoints.get(checkpoints[0].id!)).toEqual(checkpoints[0])
})

it.each(SUPPORTED_LOCALES)('preserves %s language evidence in backup and keeps imported nonportable candidates cancelled in the new scope',async locale=>{
 await changeLanguage(locale);const f=await fixture(),generated=await generateSelectionEditCandidateV1({...f,action:'rewrite',selection:snapshot(),previewReplacement:preview,runAI:async()=>OUTPUT})
 const checkpoint=(await db.agentRunCheckpoints.where('runId').equals(generated.snapshot.run.id).toArray())[0]
 expect(JSON.parse(checkpoint.resumePayloadJson!).promptLocale).toBe(locale)
 const backup=await exportProjectJSON(f.scope.projectId);expect(backup.agentRunCheckpoints.map(row=>row.resumePayloadJson)).toContain(checkpoint.resumePayloadJson)
 const projectId=await importProjectJSON(backup),project=(await db.projects.get(projectId))!
 const imported=(await db.agentRuns.where('projectId').equals(projectId).toArray()).find(run=>run.contractJson.includes('prose.selection-edit'))!
 expect(imported.status).toBe('cancelled');expect(imported.terminalReceiptHash).toBeNull()
 const chapter=(await db.chapters.where('projectId').equals(projectId).toArray())[0],group=(await db.worldGroups.where('projectId').equals(projectId).toArray())[0]
 const scope={projectId,worldId:project.activeWorldId!,workId:project.activeWorkId!}
 expect(await readPendingSelectionEditCandidateV1({scope,chapterId:chapter.id!,worldGroupId:group.id!})).toBeNull()
 await expect(adoptSelectionEditCandidateV1({scope,runId:imported.id!})).rejects.toThrow()
 expect((await db.chapters.get(chapter.id!))!.content).toBe(SOURCE);expect(await db.agentRunCheckpoints.get(checkpoint.id!)).toEqual(checkpoint)
})

it.each(['not-supported',null,42])('rejects checkpoint language %j even inside an otherwise verified and rehashed envelope',async invalid=>{
 await changeLanguage('en');const f=await fixture(),generated=await generateSelectionEditCandidateV1({...f,action:'rewrite',selection:snapshot(),previewReplacement:preview,runAI:async()=>OUTPUT})
 const {candidateHash:_candidateHash,...original}=generated.candidate;const body={...original,promptLocale:invalid};const bad={...body,candidateHash:await hashCanonicalValue(body)}
 await createAgentRunCheckpointV1({scope:f.scope,runId:generated.snapshot.run.id,resumePayload:bad})
 expect(await readPendingSelectionEditCandidateV1(f)).toBeNull()
 await expect(adoptSelectionEditCandidateV1({scope:f.scope,runId:generated.snapshot.run.id})).rejects.toMatchObject({key:'invalidLocale'})
 expect((await db.chapters.get(f.chapterId))!.content).toBe(SOURCE)
})

it('rejects a changed language hash and still marks actual prompt changes stale after a display change',async()=>{
 await changeLanguage('en');const f=await fixture(),generated=await generateSelectionEditCandidateV1({...f,action:'rewrite',selection:snapshot(),previewReplacement:preview,runAI:async()=>OUTPUT})
 await createAgentRunCheckpointV1({scope:f.scope,runId:generated.snapshot.run.id,resumePayload:{...generated.candidate,promptLocale:'fr'}})
 await expect(adoptSelectionEditCandidateV1({scope:f.scope,runId:generated.snapshot.run.id})).rejects.toMatchObject({key:'candidateHashMismatch'})
 await createAgentRunCheckpointV1({scope:f.scope,runId:generated.snapshot.run.id,resumePayload:generated.candidate})
 await changeLanguage('es');const active=usePromptStore.getState().templates.find(row=>row.moduleKey==='chapter.rewrite')!
 await db.promptTemplates.update(active.id!,{systemPrompt:active.systemPrompt+' AUTHOR_CHANGED_RULE'});await usePromptStore.getState().reload()
 await expect(adoptSelectionEditCandidateV1({scope:f.scope,runId:generated.snapshot.run.id})).rejects.toMatchObject({key:'promptStale'})
 expect((await db.chapters.get(f.chapterId))!.content).toBe(SOURCE)
})

it('captures caller-owned selection, action and scope before awaits, retaining the original request when caller objects mutate',async()=>{
 await changeLanguage('en');const f=await fixture();let release!:()=>void;const gate=new Promise<void>(resolve=>{release=resolve});const run=vi.fn(async()=>{await gate;return OUTPUT})
 const input={...f,scope:{...f.scope},selection:snapshot(),instruction:'ORIGINAL_INSTRUCTION',action:'rewrite' as 'rewrite'|'check',previewReplacement:preview,runAI:run}
 const pending=generateSelectionEditCandidateV1(input);await vi.waitFor(()=>expect(run).toHaveBeenCalledOnce())
 input.scope.workId+=100;input.instruction='MUTATED_CALLER';input.selection.text='MUTATED_CALLER';input.selection.sourceHtml='<p>MUTATED_CALLER</p>';input.action='check';input.previewReplacement=()=>'<p>MUTATED_CALLER</p>'
 await changeLanguage('fr');release();const generated=await pending
 expect(generated.candidate).toMatchObject({workId:f.scope.workId,action:'rewrite',instruction:'ORIGINAL_INSTRUCTION',promptLocale:'en',selectedText:SELECTED,expectedContentHtml:EXPECTED})
 expect((await db.chapters.get(f.chapterId))!.content).toBe(SOURCE);expect(run).toHaveBeenCalledOnce()
})

it('blocks invalid request language and an unavailable prompt before creating any run or model request',async()=>{
 const f=await fixture(),run=vi.fn(async()=>OUTPUT)
 await expect(generateSelectionEditCandidateV1({...f,locale:'invalid' as never,action:'rewrite',selection:snapshot(),previewReplacement:preview,runAI:run})).rejects.toBeInstanceOf(SelectionEditError)
 usePromptStore.setState({initializationIssue:'identityConflict'})
 await expect(generateSelectionEditCandidateV1({...f,action:'rewrite',selection:snapshot(),previewReplacement:preview,runAI:run})).rejects.toMatchObject({key:'promptLibrary.identityConflict'})
 expect(await db.agentRuns.count()).toBe(0);expect(run).not.toHaveBeenCalled();expect((await db.chapters.get(f.chapterId))!.content).toBe(SOURCE)
})
