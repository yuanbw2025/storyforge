import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { changeLanguage, prepareLocale } from '../../src/i18n'
import AdventureGamePlayer from '../../src/components/text-game/AdventureGamePlayer'
import { DialogProvider } from '../../src/components/shared/Dialog'
import {
  commitAdventureAction,
  readProductRuntimeStateVersion,
  verifyProductRuntimeCheckpoint,
} from '../../src/lib/adventure/runtime-api'
import { db } from '../../src/lib/db/schema'
import { useAdventureGamePlayerStore } from '../../src/stores/adventure-game-player'
import { seedCurrentProductBuild } from '../helpers/current-product-build'
import {
  loadCurrentProductWorldSourceCatalogV1,
  seedCurrentProductWorld,
} from '../helpers/current-product-world'
import { createTextAdventureFoundationRuntimePackageV2 } from '../helpers/text-adventure-v2-foundation'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

beforeAll(async () => {
  for (const locale of ['zh-CN', 'en', 'de'] as const) await prepareLocale(locale)
}, 20_000)

describe('TEXTADV-2 · 玩家界面纵切面', () => {
  let host: HTMLDivElement
  let root: Root

  beforeEach(async () => {
    localStorage.clear()
    sessionStorage.clear()
    await db.delete()
    await db.open()
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    host.remove()
    db.close()
  })

  it('switches an existing console response and quest labels without replaying commands or changing author content', async () => {
    const oldUrl = location.href
    history.replaceState(null, '', '/?i18nPreview=1')
    try {
      await changeLanguage('en')
      const owned = await seedCurrentProductWorld('Console language')
      const sourceCatalog = await loadCurrentProductWorldSourceCatalogV1({scope:owned.scope, worldReleaseId:owned.release.id!, productType:'text-adventure'})
      const runtimePackage = createTextAdventureFoundationRuntimePackageV2({worldRelease:owned.release as typeof owned.release & {id:number}, sourceCatalog})
      const place = '作者码头 / Quai {p0}'
      runtimePackage.adventure!.locations[0].title = place
      const built = await seedCurrentProductBuild({scope:owned.scope,worldRelease:owned.release as typeof owned.release & {id:number},runtimePackage,title:'Auteur 原标题'})
      const authorBytes = JSON.stringify(runtimePackage)
      await act(async () => root.render(createElement(DialogProvider, null, createElement(AdventureGamePlayer, {
        project:owned.project, scope:owned.scope, worldGroupId:null, initialSessionId:built.session.id!,
      }))))
      await act(async () => {
        await vi.waitFor(() => expect(useAdventureGamePlayerStore.getState()).toMatchObject({loading:false,selectedSessionId:built.session.id!}))
      })
      const before = JSON.stringify(useAdventureGamePlayerStore.getState().runtimeState)
      const command = host.querySelector<HTMLInputElement>('.adventure-command-center form input')!
      expect(command).toBeTruthy()
      const submit = async (text: string) => {
        await act(async () => {
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(command, text)
          command.dispatchEvent(new Event('input', {bubbles:true}))
        })
        await act(async () => command.form!.dispatchEvent(new Event('submit', {bubbles:true,cancelable:true})))
      }
      await submit('help')
      const response = host.querySelector('.adventure-system-response')!
      expect(response.textContent).toContain('examine '+place)
      expect(response.textContent).toContain('“State”, “Backpack”, “Skills”, “Quests”, “Log”, or “Saves”')
      await act(async () => { await changeLanguage('de') })
      expect(host.querySelector('.adventure-system-response')).toBe(response)
      expect(response.textContent).toContain(place+' betrachten')
      expect(response.textContent).toContain('„Zustand“, „Rucksack“, „Fertigkeiten“, „Aufträge“, „Protokoll“ oder „Spielstände“')
      await submit('Hilfe')
      expect(response.textContent).toContain(place+' betrachten')
      expect(host.querySelector('.adventure-command-center form input')).toBe(command)
      await submit('Rucksack')
      expect(response.textContent).not.toContain('背包：')
      await act(async () => { await changeLanguage('en') })
      expect(response.textContent).not.toContain('（已装备）')
      await submit('quests')
      expect(response.textContent).not.toMatch(/进行中|已完成|可接取/)
      await act(async () => { await changeLanguage('de') })
      expect(response.textContent).not.toMatch(/进行中|已完成|可接取/)
      expect(JSON.stringify(useAdventureGamePlayerStore.getState().runtimeState)).toBe(before)
      expect(JSON.stringify(runtimePackage)).toBe(authorBytes)
    } finally {
      await changeLanguage('zh-CN')
      history.replaceState(null, '', oldUrl)
    }
  })

  it('真实加载 V2 存档，展示角色、区域、装备，并在重新装载后恢复正式状态', async () => {
    const owned = await seedCurrentProductWorld('TEXTADV-2 玩家界面')
    const sourceCatalog = await loadCurrentProductWorldSourceCatalogV1({
      scope: owned.scope,
      worldReleaseId: owned.release.id!,
      productType: 'text-adventure',
    })
    const runtimePackage = createTextAdventureFoundationRuntimePackageV2({
      worldRelease: owned.release as typeof owned.release & { id: number },
      sourceCatalog,
    })
    if (runtimePackage.adventure?.version !== 2) throw new Error('玩家界面夹具未进入 AdventureContentV2')
    const legacyClock = runtimePackage.adventure.resources.find(resource => resource.role === 'clock')!
    legacyClock.initial = 3600
    legacyClock.maximum = 10_000
    runtimePackage.adventure.resources.find(resource => resource.role === 'skill-points')!.initial = 1
    runtimePackage.adventure.locations[0].title = '**封港仓房**'
    // Visible ending choices still depend on their frozen adventure-action guards.
    for (const choice of runtimePackage.narrative.choices.filter(item => item.targetNodeKey.startsWith('ending.'))) {
      choice.availableConditionJson = '{}'
    }
    runtimePackage.interaction.profiles = runtimePackage.interaction.profiles.map((profile, index) => ({
      ...profile, characterKey: `generated:participant.${index + 1}`, name: `产品角色 ${index + 1}`,
    }))
    await seedCurrentProductBuild({ scope: owned.scope, worldRelease: owned.release as typeof owned.release & { id: number },
      runtimePackage, title: '另一个作品版本' })
    const built = await seedCurrentProductBuild({
      scope: owned.scope,
      worldRelease: owned.release as typeof owned.release & { id: number },
      runtimePackage,
      title: '雾潮灯塔 V2',
      seed: 'text-adventure-v2-ui-seed',
    })

    const renderPlayer = async () => {
      await act(async () => {
        root.render(createElement(DialogProvider, null, createElement(AdventureGamePlayer, {
          project: owned.project,
          scope: owned.scope,
          worldGroupId: null,
          initialSessionId: built.session.id!,
        })))
      })
      await act(async () => {
        await vi.waitFor(() => {
          const state = useAdventureGamePlayerStore.getState()
          expect(state.loading).toBe(false)
          expect(state.selectedSessionId).toBe(built.session.id!)
        })
      })
      expect(host.textContent).toContain('封港仓房')
    }
    const clickNavigation = async (label: string) => {
      const button = Array.from(host.querySelectorAll<HTMLButtonElement>('nav[aria-label="冒险功能"] button'))
        .find(item => item.textContent?.includes(label))
      if (!button) throw new Error(`缺少玩家界面入口:${label}`)
      await act(async () => button.click())
    }
    const closePanel = async () => {
      const button = host.querySelector<HTMLButtonElement>('button[aria-label="关闭面板"]')
      if (!button) throw new Error('缺少面板关闭入口')
      await act(async () => button.click())
    }

    await renderPlayer()
    expect(host.textContent).toContain('离线确定性模式')
    expect(host.textContent).toContain('雾港 · 内港区')
    expect(host.textContent).toContain('封港钟前 +0 分钟')
    expect(host.textContent).not.toContain('封港钟前 +3600 分钟')
    expect(host.textContent).not.toContain('**封港仓房**')
    expect(host.textContent).toContain('没有可交谈的人')
    expect(host.textContent).not.toContain('产品角色 1')
    expect(host.textContent).not.toContain('交谈：守钟人')

    await clickNavigation('角色')
    const character = host.querySelector('[aria-label="角色状态"]')
    expect(character?.textContent).toContain('守灯学徒 · 等级 1')
    expect(character?.textContent).toContain('生命')
    expect(character?.textContent).toContain('法力')
    expect(character?.textContent).toContain('基础属性')
    await closePanel()

    await clickNavigation('地图')
    const world = host.querySelector('[aria-label="区域地图"]')
    expect(world?.textContent).toContain('雾港')
    expect(world?.textContent).toContain('外海灯塔带')
    expect(world?.textContent).toContain('回声盐沼')
    expect(world?.textContent).toContain('前往')
    expect(world?.textContent).not.toContain('灯塔底层')
    expect(world?.textContent).not.toContain('灯塔核心')
    await closePanel()

    await clickNavigation('背包')
    const inventory = host.querySelector('[aria-label="背包"]')
    expect(inventory?.textContent).toContain('守灯披风')
    expect(inventory?.textContent).toContain('装备守灯披风')
    await closePanel()

    await clickNavigation('装备')
    const initialEquipment = host.querySelector('[aria-label="装备"]')
    expect(initialEquipment?.textContent).toContain('未装备')
    expect(initialEquipment?.textContent).toContain('装备守灯披风')
    await closePanel()

    await clickNavigation('技能')
    const skills = host.querySelector('[aria-label="技能"]')
    expect(skills?.textContent).toContain('可分配技能点1')
    const upgradeNavigation = skills?.querySelector<HTMLButtonElement>('button[aria-label="提升导航"]')
    expect(upgradeNavigation?.disabled).toBe(false)
    await act(async () => {
      upgradeNavigation?.click()
      await vi.waitFor(() => {
        expect(useAdventureGamePlayerStore.getState().runtimeState.adventure?.resources['resource.skill-points']).toBe(0)
        expect(useAdventureGamePlayerStore.getState().runtimeState.adventure?.abilities['ability.navigation']).toBe(2)
      })
    })
    expect(skills?.textContent).toContain('可分配技能点0')
    expect(upgradeNavigation?.disabled).toBe(true)
    await closePanel()

    await clickNavigation('任务')
    const quests = host.querySelector('[aria-label="任务"]')
    expect(quests?.textContent).toContain('主线任务')
    expect(quests?.textContent).toContain('当前阶段 · 穿越盐沼')
    expect(quests?.textContent).toContain('确认穿过盐沼的路线')
    expect(quests?.textContent).toContain('地点：回声盐沼')
    expect(quests?.textContent).toContain('可行路线 · 1')
    expect(quests?.textContent).toContain('辨认稳定路线')
    expect(quests?.textContent).toContain('感知 门槛 99')
    expect(quests?.textContent).toContain('前往回声盐沼后尝试')
    expect(quests?.textContent).toContain('失败有代价，但仍会推进目标')
    expect(Array.from(quests?.querySelectorAll<HTMLButtonElement>('button') ?? [])
      .find(button => button.textContent?.includes('辨认稳定路线'))?.disabled).toBe(true)
    await closePanel()

    await clickNavigation('关系')
    const relationships = host.querySelector('[aria-label="人物关系"]')
    expect(relationships?.textContent).toContain('产品角色 1')
    expect(relationships?.textContent).toContain('关系由玩家行动的正式事件推进')
    await closePanel()

    await clickNavigation('显示')
    const accessibility = host.querySelector('[aria-label="阅读与可访问性"]')
    const fontScale = accessibility?.querySelector<HTMLSelectElement>('select[aria-label="正文字号"]')
    const highContrast = Array.from(accessibility?.querySelectorAll<HTMLInputElement>('input[type="checkbox"]') ?? [])
      .find(input => input.parentElement?.textContent?.includes('高对比度'))
    const reducedMotion = Array.from(accessibility?.querySelectorAll<HTMLInputElement>('input[type="checkbox"]') ?? [])
      .find(input => input.parentElement?.textContent?.includes('减少动态效果'))
    expect(fontScale).toBeTruthy()
    expect(highContrast).toBeTruthy()
    expect(reducedMotion).toBeTruthy()
    await act(async () => {
      if (fontScale) {
        fontScale.value = '1.3'
        fontScale.dispatchEvent(new Event('change', { bubbles: true }))
      }
      highContrast?.click()
      reducedMotion?.click()
    })
    expect(host.querySelector('[data-testid="adventure-game-player"]')?.className).toContain('adventure-high-contrast')
    expect(host.querySelector('[data-testid="adventure-game-player"]')?.className).toContain('adventure-reduced-motion')
    expect(host.querySelector<HTMLElement>('[data-testid="adventure-game-player"]')?.style.getPropertyValue('--adventure-font-scale')).toBe('1.3')
    expect(JSON.parse(localStorage.getItem('storyforge.text-adventure.accessibility') ?? '{}')).toMatchObject({
      fontScale: 1.3,
      highContrast: true,
      reducedMotion: true,
    })
    await closePanel()

    await clickNavigation('存档')
    const saves = host.querySelector('[aria-label="存档与时间线"]')
    expect(saves?.textContent).toContain('运行版本')
    expect(built.buildId).not.toBe(1)
    expect(saves?.textContent).toContain('Build 预览 #1')
    expect(saves?.textContent).not.toContain(`Build 预览 #${built.buildId}`)
    expect(saves?.textContent).toContain('内容校验')
    expect(saves?.textContent).toContain('纯文字完整模式')
    await closePanel()

    const parentResolver = useAdventureGamePlayerStore.getState().selectedMediaResolver
    expect(parentResolver).not.toBeNull()
    await act(async () => {
      await useAdventureGamePlayerStore.getState().saveCheckpoint('切换分支前')
    })
    const checkpoint = useAdventureGamePlayerStore.getState().checkpoints[0]
    await db.productRuntimeCheckpoints.update(checkpoint.id!, {
      stateJson: '{}', stateHash: '0'.repeat(64),
    })
    expect(await verifyProductRuntimeCheckpoint(checkpoint.id!)).toBe(false)
    let childSessionId = 0
    await act(async () => {
      childSessionId = await useAdventureGamePlayerStore.getState().forkCheckpoint(checkpoint.id!, '原子媒资分支')
    })
    const branchState = useAdventureGamePlayerStore.getState()
    expect(branchState).toMatchObject({
      selectedSessionId: childSessionId,
      selectedSourceSessionId: childSessionId,
    })
    expect(branchState.selectedMediaResolver).not.toBeNull()
    expect(branchState.selectedMediaResolver).not.toBe(parentResolver)
    await expect(branchState.selectedMediaResolver!.preload({ assetKeys: [], maximumBytes: 1024 }))
      .resolves.toMatchObject({ failures: [], usedBytes: 0 })
    await act(async () => useAdventureGamePlayerStore.getState().select(built.session.id!))

    await act(async () => root.unmount())
    const base = await readProductRuntimeStateVersion(built.session.id!)
    await commitAdventureAction({
      sessionId: built.session.id!,
      actionKey: 'action.equip.cloak',
      commandId: 'ui:equip-cloak',
      baseSequence: base.sequence,
      baseStateHash: base.stateHash,
    })
    await useAdventureGamePlayerStore.getState().select(null)
    root = createRoot(host)
    await renderPlayer()
    expect(host.querySelector('[data-testid="adventure-game-player"]')?.className).toContain('adventure-high-contrast')
    expect(host.querySelector<HTMLElement>('[data-testid="adventure-game-player"]')?.style.getPropertyValue('--adventure-font-scale')).toBe('1.3')
    await clickNavigation('背包')
    const equippedInventory = host.querySelector('[aria-label="背包"]')
    const repeatedEquip = Array.from(equippedInventory?.querySelectorAll<HTMLButtonElement>('button') ?? [])
      .find(button => button.textContent?.includes('装备守灯披风'))
    expect(repeatedEquip?.disabled).toBe(true)
    expect(equippedInventory?.textContent).toContain('这个行动已经完成。')
    await closePanel()
    await clickNavigation('装备')
    const equipment = host.querySelector('[aria-label="装备"]')
    expect(equipment?.textContent).toContain('身体')
    expect(equipment?.textContent).toContain('守灯披风')
    expect(equipment?.textContent).toContain('感知 +1')
    await closePanel()

    for (const actionKey of [
      'action.move.marsh', 'action.find.route', 'action.move.tower',
      'action.take.lens',
    ]) {
      await act(async () => useAdventureGamePlayerStore.getState().act(actionKey, `ui-complete:${actionKey}`))
    }
    await act(async () => useAdventureGamePlayerStore.getState().choose('choice.enter-core'))
    expect(host.textContent).toContain('先完成现场探索，再作最终抉择')
    expect(host.textContent).not.toContain('最终抉择已经解锁')
    await act(async () => useAdventureGamePlayerStore.getState().act(
      'action.prepare.rescue',
      'ui-complete:action.prepare.rescue',
    ))
    expect(host.textContent).toContain('最终抉择已经解锁')
    expect(host.textContent).not.toContain('先完成现场探索，再作最终抉择')
    await act(async () => useAdventureGamePlayerStore.getState().choose('choice.rescue'))
    expect(useAdventureGamePlayerStore.getState().runtimeState.narrative).toMatchObject({
      completed: true,
      endingKey: 'ending.rescue',
    })
    await act(async () => useAdventureGamePlayerStore.getState().select(null))
    expect(host.textContent).toContain('冒险存档')
    expect(host.textContent).toContain('已通关')
    expect(host.textContent).not.toContain('新冒险 · 可继续')
  })

  it('父子序号相同时仅播放新行动，润色也不覆盖继承的父记录', async () => {
    const owned = await seedCurrentProductWorld('分支逐句播放')
    const sourceCatalog = await loadCurrentProductWorldSourceCatalogV1({
      scope: owned.scope, worldReleaseId: owned.release.id!, productType: 'text-adventure',
    })
    const runtimePackage = createTextAdventureFoundationRuntimePackageV2({
      worldRelease: owned.release as typeof owned.release & { id: number }, sourceCatalog,
    })
    const action = runtimePackage.adventure.actions.find(item => item.kind === 'look')!
    action.repeatable = true
    const built = await seedCurrentProductBuild({ scope: owned.scope,
      worldRelease: owned.release as typeof owned.release & { id: number }, runtimePackage, title: '分支播放' })
    const store = useAdventureGamePlayerStore.getState
    await store().load(owned.scope, null)
    await store().select(built.session.id!)
    await store().act(action.key, 'ui.branch.parent')
    const childId = await store().forkCurrent('子时间线')
    await act(async () => {
      root.render(createElement(DialogProvider, null, createElement(AdventureGamePlayer, {
        project: owned.project, scope: owned.scope, worldGroupId: null, initialSessionId: childId,
      })))
    })
    await act(async () => vi.waitFor(() => {
      expect(store().loading).toBe(false)
      expect(store().selectedSessionId).toBe(childId)
    }))
    await act(async () => store().act(action.key, 'ui.branch.child-first'))
    const firstReveal = Array.from(host.querySelectorAll<HTMLButtonElement>('button'))
      .find(button => button.textContent === '展开本场全文')!
    await act(async () => firstReveal.click())
    await act(async () => store().act(action.key, 'ui.branch.child-collision'))
    const history = store().runtimeState.adventure!.actionHistory
    expect(history).toHaveLength(3)
    expect(history[0].eventSequence).toBe(history[2].eventSequence)
    const entries = host.querySelectorAll('.adventure-console-entry')
    expect(entries).toHaveLength(3)
    expect(entries[0].className).not.toContain('is-playing')
    expect(entries[2].className).toContain('is-playing')
    expect(host.querySelectorAll('.adventure-console-entry.is-playing')).toHaveLength(1)
    await act(async () => useAdventureGamePlayerStore.setState({ generatedNarrative: {
      version: 1, portable: false, kind: 'adventure-narration-candidate', runId: 1,
      productRuntimeSessionId: childId, baseSequence: history[2].eventSequence,
      stateHash: '', visibilityHash: '', releaseHash: '', contextManifestHash: '',
      commandId: null, candidateHash: '', narrative: '本次分支专属润色。',
      evidenceEventSequences: [history[2].eventSequence],
    } }))
    const reveal = Array.from(host.querySelectorAll<HTMLButtonElement>('button'))
      .find(button => button.textContent === '展开本场全文')!
    await act(async () => reveal.click())
    const revealed = host.querySelectorAll('.adventure-console-entry')
    expect(revealed[0].textContent).not.toContain('本次分支专属润色')
    expect(revealed[2].textContent).toContain('本次分支专属润色')
  })

  it('全量媒资验收默认使用冻结目录总 bytes，不会用 64 MiB 隐式丢弃后续素材', async () => {
    const preload = vi.fn(async () => ({ urls: {}, failures: [], usedBytes: 0 }))
    const first = { assetKey: 'image.001', byteSize: 40 * 1024 * 1024 }
    const second = { assetKey: 'image.002', byteSize: 40 * 1024 * 1024 }
    useAdventureGamePlayerStore.setState({
      selectedManifest: {
        presentation: { assets: [first, second] },
      } as never,
      selectedMediaResolver: {
        preload,
        read: vi.fn(),
        dispose: vi.fn(),
      } as never,
    })

    await expect(useAdventureGamePlayerStore.getState().preloadMedia()).resolves.toEqual({
      urls: {}, failures: [],
    })
    expect(preload).toHaveBeenCalledWith({
      assetKeys: ['image.001', 'image.002'],
      maximumBytes: 80 * 1024 * 1024,
    })
  })
})
