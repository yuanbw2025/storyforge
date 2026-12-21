import { changeLanguage } from '../../src/i18n'
import { getProjectCopy } from '../../src/i18n/project-copy-browser'
import { TEXT_OPEN_WORLD_PRODUCTION_TASK_CONTRACTS_V1 } from '../../src/lib/open-world/production-contract'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import type { TextOpenWorldResponsibilityProgressV1 } from '../../src/lib/open-world/responsibility-progress'

const read = vi.hoisted(() => vi.fn())
vi.mock('../../src/lib/open-world/responsibility-workspace', () => ({
  readTextOpenWorldResponsibilityWorkspaceV1: read,
}))
import TextOpenWorldResponsibilityOverview, {responsibilityObjective} from '../../src/components/text-game/TextOpenWorldResponsibilityOverview'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const host = document.createElement('div')
const root = createRoot(host)
afterEach(async () => { await act(async () => root.render(null)); read.mockReset() })

it('changes track and task labels in the live overview with one snapshot read', async () => {
  const tasks = TEXT_OPEN_WORLD_PRODUCTION_TASK_CONTRACTS_V1.map(task => ({
    ...task, lane: 'content', downstreamTaskKeys: [], progress: { status: 'waiting', runId: null },
  }))
  const data = {
    build: { buildNumber: 3 }, readyForAssembly: false, assemblyTasks: tasks.slice(-2),
    tracks: ['game-content', 'product-system', 'media'].map((responsibilityTrack, index) => ({
      responsibilityTrack, state: 'blocked', completedTasks: 0, totalTasks: tasks.length, completedArtifacts: 0, requiredArtifacts: 1,
      running: [], staleReasons: [], blockers: [], failures: [], degradations: [], artifacts: [],
      usage: { known: false, modelCalls: 0, mediaCalls: 0, costUsd: null }, tasks: index === 0 ? tasks : [],
    })),
  }
  read.mockResolvedValueOnce(data)
  await act(async () => root.render(createElement(TextOpenWorldResponsibilityOverview, {
    scope: { projectId: 1, worldId: 2, workId: 3 }, productionId: 4, buildId: 5, refreshToken: 'first',
    onInspectArtifact: () => {}, onInspectTask: () => {},
  })))
  const section = host.querySelector('details')!
  section.open = true
  try {
    for (const locale of ['en', 'de', 'fr', 'it', 'es', 'zh-CN'] as const) {
      await act(async () => { expect(await changeLanguage(locale)).toBe(true) })
      const copy = getProjectCopy(locale)
      for (const task of tasks) {
        const title = responsibilityObjective(task, locale)
        if (locale === 'zh-CN') expect(title).toBe(task.objective)
        expect(section.textContent).toContain(title)
      }
      for (const taskKey of ['media.audio', 'media.visual']) {
        expect(responsibilityObjective({ taskKey, objective: '' }, locale)).toBe(copy.text('/source_a2c0fb67c15ef7f6d269b6ec'))
      }
      expect(host.textContent).toContain(copy.text('/source_e8650f3431047c129d6a6507'))
      expect(host.textContent).toContain(copy.text('/source_27f4b09d7881c75d3eee5a2d'))
      if (locale !== 'zh-CN') expect(host.textContent).not.toMatch(/\p{Script=Han}|\/source_/u)
      expect(host.querySelector('details')).toBe(section)
      expect(section.open).toBe(true)
    }
    expect(read).toHaveBeenCalledTimes(1)
  } finally { await act(async () => { await changeLanguage('zh-CN') }) }
})

it('责任线刷新只保留最新 Build，旧失败不覆盖新状态', async () => {
  let rejectOld!: (error: Error) => void
  let resolveNew!: (value: TextOpenWorldResponsibilityProgressV1) => void
  read.mockReturnValueOnce(new Promise((_, reject) => { rejectOld = reject }))
    .mockReturnValueOnce(new Promise(resolve => { resolveNew = resolve }))
  const scope = { projectId: 1, worldId: 2, workId: 3 }
  const render = (buildId: number, refreshToken: string) => act(async () => {
    root.render(createElement(TextOpenWorldResponsibilityOverview, {
      scope, productionId: 4, buildId, refreshToken,
      onInspectArtifact: () => {}, onInspectTask: () => {},
    }))
  })
  await render(5, 'first')
  for (let index = 0; index < 20; index += 1) await render(6, String(index))
  expect(read).toHaveBeenCalledTimes(1)
  await act(async () => rejectOld(new Error('旧 Build 的错误')))
  expect(read).toHaveBeenCalledTimes(2)
  expect(read).toHaveBeenLastCalledWith({ scope, productionId: 4, buildId: 6 })
  expect(host.textContent).not.toContain('旧 Build 的错误')
  await act(async () => resolveNew({
    build: { buildNumber: 6 }, readyForAssembly: false, tracks: [], assemblyTasks: [],
  } as unknown as TextOpenWorldResponsibilityProgressV1))
  expect(host.textContent).toContain('Build #6')
})

it('卸载清除排队读取', async () => {
  let resolveOld!: (value: TextOpenWorldResponsibilityProgressV1) => void
  read.mockReturnValueOnce(new Promise(resolve => { resolveOld = resolve }))
  const props = {
    scope: { projectId: 1, worldId: 2, workId: 3 }, productionId: 4, buildId: 5,
    refreshToken: 'first', onInspectArtifact: () => {}, onInspectTask: () => {},
  }
  await act(async () => root.render(createElement(TextOpenWorldResponsibilityOverview, props)))
  await act(async () => root.render(createElement(TextOpenWorldResponsibilityOverview, {
    ...props, refreshToken: 'queued',
  })))
  await act(async () => root.render(null))
  await act(async () => resolveOld({
    build: { buildNumber: 5 }, readyForAssembly: false, tracks: [], assemblyTasks: [],
  } as unknown as TextOpenWorldResponsibilityProgressV1))
  expect(read).toHaveBeenCalledTimes(1)
  expect(host.textContent).toBe('')
})
