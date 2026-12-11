import {afterEach, beforeEach, expect, it, vi} from 'vitest'
import {db} from '../../src/lib/db/schema'
import {seedCurrentWorkspace} from '../helpers/current-workspace'
import {prepareLongformStartProposalV1} from '../../src/lib/agent/longform-start-plan'
import type {MasterAgentPlan} from '../../src/lib/agent/orchestrator'
import {stampNewRecord} from '../../src/lib/workspace/scope'
import {prepareProjectCopyLocale, projectCopyTranslator} from '../../src/i18n/project-copy'

const author = 'Write in français, 保留原文 {keep} 😀'
function plan(instruction = author): MasterAgentPlan {
  return {summary: 'Author summary 原文', workflow: {version: 1, workflowId: 'single-domain-direct', reasonCodes: []}, tasks: [
    {id: 'draft', agentId: 'prose', skillId: 'prose.generate', instruction, dependsOn: [], requestContext: {originalRequest: author, plannerInstruction: instruction}},
  ]}
}
beforeEach(async () => {await db.delete(); await db.open(); vi.stubGlobal('fetch', vi.fn(() => {throw Error('NO_NETWORK_OR_MODEL')}))})
afterEach(() => {expect(fetch).not.toHaveBeenCalled(); vi.unstubAllGlobals(); db.close()})

it('uses the captured English planner language for a minimal proposal without changing author tasks or stored data', async () => {
  const {scope} = await seedCurrentWorkspace('Author 原文')
  const input = plan(), before = JSON.stringify(input), tables = await Promise.all(db.tables.map(async table => [table.name, await table.toArray()]))
  const result = await prepareLongformStartProposalV1(input, scope, null, 'en')
  expect(result.tasks.map(task => task.skillId)).toEqual(['outline.volumes', 'outline.chapters', 'prose.generate'])
  expect(result.tasks[2]).toEqual({...input.tasks[0], dependsOn: ['start-draft-chapter']})
  for (const task of result.tasks.slice(0, 2)) {
    expect(task.instruction).toContain(author)
    expect(task.instruction.replace(author, '')).not.toMatch(/\p{Script=Han}/u)
    expect(task.requestContext).toBe(input.tasks[0].requestContext)
  }
  expect(result.summary).not.toMatch(/\p{Script=Han}/u)
  expect(JSON.stringify(input)).toBe(before)
  expect(await Promise.all(db.tables.map(async table => [table.name, await table.toArray()]))).toEqual(tables)

  const now = Date.now(), volume = await db.outlineNodes.add(stampNewRecord(scope, 'outlineNodes', {
    projectId: scope.projectId, title: 'Author volume 原文', summary: author, type: 'volume', parentId: null, order: 0, worldGroupId: null, createdAt: now, updatedAt: now,
  }, {owner: 'work'})) as number
  const withVolume = await prepareLongformStartProposalV1(input, scope, null, 'en')
  expect(withVolume.tasks.map(task => task.skillId)).toEqual(['outline.chapters', 'prose.generate'])
  expect(withVolume.tasks[0].dependsOn).toEqual([])
  const missing = await prepareLongformStartProposalV1(plan('第八章，原文不要改'), scope, null, 'en')
  expect(missing.tasks).toEqual([]); expect(missing.summary).toContain('八')
  expect(missing.summary.replace('八', '')).not.toMatch(/\p{Script=Han}/u)
  await db.outlineNodes.add(stampNewRecord(scope, 'outlineNodes', {
    projectId: scope.projectId, title: 'Author chapter 原文', summary: author, type: 'chapter', parentId: volume, order: 0, worldGroupId: null, createdAt: now, updatedAt: now,
  }, {owner: 'work'}))
  expect(await prepareLongformStartProposalV1(input, scope, null, 'en')).toBe(input)
})

it('has complete six-language fixed instructions with exact author parameters, without repeating planner business', async () => {
  for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await prepareProjectCopyLocale(locale)
    const copy = projectCopyTranslator(locale)
    for (const key of ['/source_cfc94620e2fc13971bdb675e', '/source_d22ff40f99ae9d9c135f41c4', '/source_28128eb83468aaed1809ef5f'] as const) {
      const text = copy.text(key, {p0: author}); expect(text).toContain(author)
      if (locale !== 'zh-CN') expect(text.replace(author, '')).not.toMatch(/\p{Script=Han}/u)
    }
    expect(copy.text('/source_dfeb0126b935d8ccfdf0a8e1')).toBeTruthy()
    expect(copy.text('/source_06a0db531e6d86abcbb5d4b4', {p0: '八'})).toContain('八')
  }
})
