import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { createMasterAgentPlan } from '../../src/lib/agent/orchestrator'
import { runDurableMasterAgentPlanV1, restoreMasterAgentCandidatesV1 } from '../../src/lib/agent/run/master-durable'
import { commitMasterAgentCandidateAdoptionV1 } from '../../src/lib/agent/run/master-adoption'
import { getOrCreateAgentConversation, updateAgentEventCandidate } from '../../src/lib/agent/conversations'
import { readAgentRunV1 } from '../../src/lib/agent/run/event-store'
import { verifyMasterAgentRunV1 } from '../../src/lib/agent/run/master-verification'
import { AgentTeamBudgetTracker } from '../../src/lib/agent/team-budget'
import { allocateHistoryEventDraftIdsV1, parseHistoryEventCandidatesV1, type HistoryEventCreationRequestV1 } from '../../src/lib/history/event-creation-contract'
import { readHistoryEventCreationSnapshotV1 } from '../../src/lib/history/event-creation-adoption'
import { useHistoricalStore } from '../../src/stores/historical'
import { usePromptStore } from '../../src/stores/prompt'
import { adopt } from '../../src/lib/registry/adopt'

beforeEach(async()=>{await db.delete();await db.open();usePromptStore.setState({templates:[],loaded:false})})
afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks();usePromptStore.setState({templates:[],loaded:false});db.close()})
async function setup() {
  const f=await seedCurrentWorkspace('061 原事件选字段完善'),id=await useHistoricalStore.getState().addEvent({projectId:f.scope.projectId,title:'作者原事件',era:'custom',year:19,date:'炭火十九年',description:'完整原过程 Ω',impact:'原后果不改',isHistorical:true,relatedChapterIds:[]},f.scope)
  const before=(await db.historicalTimelineEvents.get(id))!,request:HistoryEventCreationRequestV1={mode:'refine',draftIds:allocateHistoryEventDraftIdsV1(1),targetId:id,fields:['description']}
  return {...f,id,before,request}
}
async function fixture() {
  const f=await setup(),plan=await createMasterAgentPlan({projectId:f.scope.projectId,scope:f.scope,worldGroupId:null,request:'只完善原事件的过程，先给候选。',pinnedTask:{agentId:'world-origin',skillId:'world-origin.history-event-refine',instruction:'保留原事实及其他字段，只完善过程。',historyEventRequest:f.request}})
  const conversation=await getOrCreateAgentConversation({projectId:f.scope.projectId,scope:f.scope,worldGroupId:null,purpose:'test-event-refine'})
  const fetch=vi.fn(async(_url:unknown,init?:RequestInit)=>{const sent=JSON.parse(String(init?.body)).messages.map((row:{content:string})=>row.content).join('\n');expect(sent).toContain(f.before.description);expect(sent).toContain('固定目标');expect(sent).toContain(f.request.draftIds[0]);return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({version:1,events:[{draftId:f.request.draftIds[0],description:'待确认完善过程\n尾空格  '}]})}}],usage:{prompt_tokens:1000,completion_tokens:200,total_tokens:1200}}),{status:200})})
  vi.stubGlobal('fetch',fetch)
  const run=await runDurableMasterAgentPlanV1({scope:f.scope,worldGroupId:null,conversationId:conversation.id!,plan,budget:new AgentTeamBudgetTracker('balanced')})
  return {...f,plan,run,fetch}
}
it('freezes exact original record and field permission, restores unselected output and denies model writing unrequested fields',async()=>{
  const f=await fixture(),c=f.run.candidates[0]
  expect(f.fetch).toHaveBeenCalledTimes(1);expect(f.plan.tasks[0].promptExecution?.moduleKey).toBe('history.event-refine')
  expect((await readAgentRunV1(f.scope,f.run.runId)).contract.permissions.writeTargets).toEqual([{table:'historicalTimelineEvents',fields:['description'],mode:'author-confirmed'}])
  const restored=(await restoreMasterAgentCandidatesV1({scope:f.scope,runId:f.run.runId})).candidates[0];expect(JSON.parse(restored.draft).selectedIds).toBeUndefined()
  await expect(commitMasterAgentCandidateAdoptionV1({scope:f.scope,worldGroupId:null,runId:f.run.runId,candidateEventId:c.event.id!})).rejects.toThrow('先选择')
  expect(()=>parseHistoryEventCandidatesV1(JSON.stringify({version:1,events:[{draftId:f.request.draftIds[0],title:'不得改名',description:'候选'}]}),f.request,false)).toThrow()
  expect(await db.historicalTimelineEvents.get(f.id)).toEqual(f.before)
})
it('atomically updates only chosen original fields with the Run receipt and preserves original identity/metadata and row count',async()=>{
  const f=await fixture(),c=f.run.candidates[0],data=JSON.parse(c.draft);data.selectedIds=[f.request.draftIds[0]];data.events[0].description='作者改过的完善过程\r\n尾空格  ';data.events[0].title='未获权限的候选改名'
  await updateAgentEventCandidate(c.event.id!,f.scope.projectId,JSON.stringify(data),f.scope)
  const ref={scope:f.scope,worldGroupId:null,runId:f.run.runId,candidateEventId:c.event.id!}
  await expect(commitMasterAgentCandidateAdoptionV1(ref,{afterBusinessAdoption:()=>{throw Error('original refine receipt fault')}})).rejects.toThrow('original refine receipt fault')
  expect(await db.historicalTimelineEvents.get(f.id)).toEqual(f.before)
  await commitMasterAgentCandidateAdoptionV1(ref);await commitMasterAgentCandidateAdoptionV1(ref)
  const after=(await db.historicalTimelineEvents.get(f.id))!;expect({...after,updatedAt:f.before.updatedAt}).toEqual({...f.before,description:data.events[0].description})
  expect(await db.historicalTimelineEvents.count()).toBe(1);expect((await verifyMasterAgentRunV1({scope:f.scope,runId:f.run.runId})).accepted).toBe(true);expect(f.fetch).toHaveBeenCalledTimes(1)
})
it('rejects old create-Skill escalation and foreign targets before calls; retains candidate/input when any original field changes',async()=>{
  const f=await fixture(),c=f.run.candidates[0]
  await expect(createMasterAgentPlan({projectId:f.scope.projectId,scope:f.scope,worldGroupId:null,request:'不能借创建权限更新',pinnedTask:{agentId:'world-origin',skillId:'world-origin.history-events',instruction:'越权',historyEventRequest:f.request}})).rejects.toThrow('固定Skill')
  const snapshot=await readHistoryEventCreationSnapshotV1({...f.scope,worldGroupId:null},f.request)
  await expect(adopt({target:'historicalTimelineEvents',mode:'add-many',historyEventCreation:snapshot,data:{version:1,events:[{draftId:f.request.draftIds[0],title:'',era:'',date:'',description:'候选',impact:''}],selectedIds:f.request.draftIds}})).rejects.toThrow('固定')
  const foreign=await seedCurrentWorkspace('外部原事件'),foreignId=await useHistoricalStore.getState().addEvent({projectId:foreign.scope.projectId,title:'外部',era:'custom',year:null,date:'外部日期',description:'不得访问',isHistorical:false},foreign.scope)
  await expect(readHistoryEventCreationSnapshotV1({...f.scope,worldGroupId:null},{...f.request,targetId:foreignId})).rejects.toThrow('唯一原事件')
  const data=JSON.parse(c.draft);data.selectedIds=f.request.draftIds;await updateAgentEventCandidate(c.event.id!,f.scope.projectId,JSON.stringify(data),f.scope)
  await db.historicalTimelineEvents.update(f.id,{impact:'作者生成期间改后果'})
  await expect(commitMasterAgentCandidateAdoptionV1({scope:f.scope,worldGroupId:null,runId:f.run.runId,candidateEventId:c.event.id!})).rejects.toThrow('原历史')
  expect((await db.historicalTimelineEvents.get(f.id))!.impact).toBe('作者生成期间改后果');expect((await restoreMasterAgentCandidatesV1({scope:f.scope,runId:f.run.runId})).candidates[0].draft).toContain('待确认完善过程');expect(f.fetch).toHaveBeenCalledTimes(1)
})
