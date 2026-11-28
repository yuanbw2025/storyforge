import { CANON_RESOURCE_PROVIDER_V1 } from '../../../src/lib/context-gateway/canon-provider'
import { selectContextResourcesV1 } from '../../../src/lib/context-gateway/selector'
import { createContextAccessPolicyFromSkillV1 } from '../../../src/lib/context-gateway/skill-policy'
import { db } from '../../../src/lib/db/schema'
import { stampNewRecord } from '../../../src/lib/workspace/scope'
import { getAgentSkillV1 } from '../../../src/lib/agent/skill-registry'
import { seedCurrentWorkspace } from '../../helpers/current-workspace'

export async function seedGatewayLanguageFixture(mode: 'empty' | 'full' | 'original' | 'complex' = 'full') {
  const f = await seedCurrentWorkspace('Original gateway workspace'), scope = f.scope, now = Date.now()
  await db.projects.update(scope.projectId, { workspaceUid: 'WS-00000000-0000-4000-8000-000000000030' })
  await db.worlds.update(scope.worldId, { code: 'S-I18N30-FIX001' })
  await db.works.update(scope.workId, { code: 'WORK-00000000-0000-4000-8000-000000000030' })
  const uid = 'res:v1:worldview:00000030-0000-4000-8000-000000000001'
  if (mode !== 'empty') await db.worldviews.add(stampNewRecord(scope, 'worldviews', { projectId: scope.projectId, worldGroupId: null, ragDocumentId: uid, races: 'Original races {value} 😀', cultureOverview: 'Original cultural overview.', createdAt: now, updatedAt: now }, { owner: 'world' }))
  if (mode === 'complex') {
    await db.storyCores.add(stampNewRecord(scope,'storyCores',{projectId:scope.projectId,worldGroupId:null,ragDocumentId:'res:v1:story-core:00000030-0000-4000-8000-000000000001',logline:'Original navigator seeks the lost map.',theme:'Original choices',centralConflict:'',plotPattern:'',createdAt:now,updatedAt:now},{owner:'work'}))
    for(let index=0;index<8;index++) await db.characters.add(stampNewRecord(scope,'characters',{
      projectId:scope.projectId,ragDocumentId:`res:v1:character:00000030-0000-4000-8000-${String(index+1).padStart(12,'0')}`,
      homeWorldGroupId:null,isCrossWorld:false,name:`Original navigator ${index}`,roleWeight:index===0?'main':'secondary',moralAxis:'neutral',orderAxis:'neutral',
      shortDescription:('Original tidal memory and old route '.repeat(40))+index,identity:index%2?'Original mirror kin':'Original tide kin',goals:'Original shared gateway',
      appearance:'',personality:'',background:'',motivation:'',abilities:'',relationships:'[]',arc:'',createdAt:now,updatedAt:now,
    },{owner:'world'}))
  }
  const key = `worldview-field:${uid}:field:races`
  return { ...f, mode, key, skill: getAgentSkillV1('world-origin.worldview-field') }
}

/** Find an actual soft deficit using the real finite selector; no planning call
 * is dispatched while choosing the bounded fixture budget. */
export async function gatewayPlanningBudget(f: Awaited<ReturnType<typeof seedGatewayLanguageFixture>>) {
  const scope={...f.scope,worldGroupId:null}, descriptors=[]
  let cursor: string | undefined
  do { const page=await CANON_RESOURCE_PROVIDER_V1.listMetadata({scope,limit:100,cursor});descriptors.push(...page.items);cursor=page.nextCursor??undefined }while(cursor)
  const accessPolicy=createContextAccessPolicyFromSkillV1(f.skill)
  for(let budgetTokens=100;budgetTokens<=4000;budgetTokens+=25){
    try { const selected=await selectContextResourcesV1({taskKind:f.skill.contextTaskKind,accessPolicy,scope,descriptors,budgetTokens,query:'Original races navigator',readsAllowed:true})
      if(selected.sufficiency.additionalRead==='needed'&&selected.selected.length&&!selected.sufficiency.obligations.some(row=>row.required&&(row.status==='missing'||row.status==='conflicted')))return budgetTokens
    }catch{ /* A smaller budget can fail a hard obligation, as in the old CTXG fixture. */ }
  }
  throw new Error('No actual bounded Gateway planning fixture')
}
