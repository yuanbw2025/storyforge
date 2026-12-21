import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { prepareProjectCopyLocale, projectCopyTranslator } from '../../src/i18n/project-copy'
import { projectAdventureTranscript } from '../../src/lib/adventure/player-experience'
import { db } from '../../src/lib/db/schema'
import type { AdventureActionHistoryEntry, AdventureProductRuntimePackageV1, ProductRuntimeEvent } from '../../src/lib/types'
import { loadCurrentProductWorldSourceCatalogV1, seedCurrentProductWorld } from '../helpers/current-product-world'
import { createTextAdventureFoundationRuntimePackageV2 } from '../helpers/text-adventure-v2-foundation'

describe('TEXTADV · 行动正文只读取明确绑定的叙事场景', () => {
  let fixture: AdventureProductRuntimePackageV1
  let manifest: AdventureProductRuntimePackageV1

  beforeAll(async () => {
    await db.delete()
    await db.open()
    const owned = await seedCurrentProductWorld('行动正文场景边界')
    const sourceCatalog = await loadCurrentProductWorldSourceCatalogV1({
      scope: owned.scope, worldReleaseId: owned.release.id!, productType: 'text-adventure',
    })
    fixture = createTextAdventureFoundationRuntimePackageV2({
      worldRelease: owned.release as typeof owned.release & { id: number }, sourceCatalog,
    }) as AdventureProductRuntimePackageV1
  })
  afterAll(() => db.close())
  beforeEach(() => { manifest = structuredClone(fixture) })

  function transcript(actionKey: string, outcome: AdventureActionHistoryEntry['outcome'] = 'success') {
    const action = manifest.adventure.actions.find(item => item.key === actionKey)!
    const history: AdventureActionHistoryEntry = {
      eventSequence: 10, resultingSequence: 10, commandId: 'test:scene-bound-result',
      actionKey, kind: action.kind, outcome, narrative: '本次行动的正式结算。',
    }
    return projectAdventureTranscript(manifest, [history], [])[0].blocks
  }

  function bindCurrentScene(actionKey: string, nodeKey = 'opening') {
    const action = manifest.adventure.actions.find(item => item.key === actionKey)!
    action.requirements = [{ narrativePath: '__storyforge.currentNarrativeNodeKey', narrativeEquals: nodeKey }]
    return action
  }

  it('道具行动只展示本次结算，不重复入场或泄露同一道具在后续幕的剧情', () => {
    const action = bindCurrentScene('action.equip.cloak')
    action.targetKey = 'item.storm-cloak'
    manifest.narrative.beats.unshift({
      beatKey: 'future.prop', nodeKey: 'ending.rescue', kind: 'narration', speakerKey: null,
      text: '守灯披风在终章码头飘动，尚未发生的航行已经结束。', order: 0,
    })
    const blocks = transcript(action.key)
    expect(blocks).toEqual([{ kind: 'narration', speaker: null, text: '本次行动的正式结算。' }])
  })

  it('同一角色跨场景出场时，不按全局首次对白补充后续剧情', () => {
    const action = bindCurrentScene('action.talk.keeper')
    const profile = manifest.interaction.profiles.find(item => item.participantKey === action.interaction!.participantKey)!
    manifest.narrative.beats.unshift(
      { beatKey: 'future.dialogue', nodeKey: 'ending.rescue', kind: 'dialogue', speakerKey: profile.characterKey, text: '终章的秘密。', order: 0 },
      { beatKey: 'current.dialogue', nodeKey: 'opening', kind: 'dialogue', speakerKey: profile.characterKey, text: '开场的提醒。', order: 2 },
    )
    const blocks = transcript(action.key)
    expect(blocks).toContainEqual({ kind: 'dialogue', speaker: profile.name, text: '开场的提醒。' })
    expect(blocks.map(block => block.text)).not.toContain('终章的秘密。')
  })

  it.each(['success', 'costly-success'] as const)('已成功推进的选择读取目标节点：%s', outcome => {
    const blocks = transcript('action.choose.rescue', outcome)
    expect(blocks.map(block => block.text)).toContain('你把光束推向海面。第一声归航汽笛穿透浓雾。')
    expect(blocks.map(block => block.text)).not.toContain('新透镜嵌入灯芯。两条互相冲突的光路同时亮起。')
  })

  it.each(['failure', 'not-attempted'] as const)('没有完成的选择只展示实际结算，不泄露选择目标：%s', outcome => {
    expect(transcript('action.choose.rescue', outcome)).toEqual([
      { kind: 'narration', speaker: null, text: '本次行动的正式结算。' },
    ])
  })

  it.each(['action.talk.keeper', 'action.equip.cloak', 'action.look.harbor'])('旧包没有场景绑定时保留原始结果：%s', actionKey => {
    const action = manifest.adventure.actions.find(item => item.key === actionKey)!
    action.requirements = []
    const profile = manifest.interaction.profiles[0]
    manifest.narrative.beats.unshift({
      beatKey: 'future.unbound', nodeKey: 'ending.rescue', kind: 'dialogue', speakerKey: profile.characterKey,
      text: '守灯披风揭示终章的秘密。', order: 0,
    })
    expect(transcript(actionKey)).toEqual([{ kind: 'narration', speaker: null, text: '本次行动的正式结算。' }])
  })

  it('重访开场地点时，观察遵从当前场景绑定，不退回开场正文', () => {
    const action = bindCurrentScene('action.look.harbor', 'crossroads')
    const blocks = transcript(action.key)
    expect(blocks.map(block => block.text)).toContain('新透镜嵌入灯芯。两条互相冲突的光路同时亮起。')
    expect(blocks.map(block => block.text)).not.toContain('雾潮已经漫过外港石阶，废弃灯塔仍在远处一明一灭。')
  })

  it('检查点分支重置事件序号后，代价归属本次行动，不泄漏到继承的父历史', async () => {
    const actionKey = 'action.equip.cloak'
    const history = (commandId: string, eventSequence: number): AdventureActionHistoryEntry => ({
      commandId, eventSequence, resultingSequence: eventSequence, actionKey,
      kind: 'use', outcome: 'costly-success', narrative: '本次行动已经完成。',
    })
    const event = (sequence: number, type: ProductRuntimeEvent['type'], body: object, commandId: string | null = null): ProductRuntimeEvent => ({
      projectId: 1, worldGroupId: null, sessionId: 21, sequence, type, actorKey: 'player',
      targetKey: null, commandId, baseSequence: null, baseStateHash: null,
      payloadJson: JSON.stringify(body), createdAt: 1,
    })
    const events = [
      event(1, 'adventure.resource.changed', { resourceKey: 'resource.mana', delta: -1, after: 9 }),
      event(2, 'adventure.action.committed', { commandId: 'child:first', actionKey }, 'child:first'),
      event(3, 'adventure.resource.changed', { resourceKey: 'resource.health', delta: -1, after: 13 }),
      event(4, 'adventure.action.committed', { commandId: 'child:second', actionKey }, 'child:second'),
    ]
    const projected = projectAdventureTranscript(manifest, [
      history('parent:collision', 2), history('parent:last', 154),
      history('child:first', 2), history('child:second', 4),
    ], events)
    expect(projected[0].changes).toEqual([])
    expect(projected[1].changes).toEqual([])
    expect(projected[2].changes).toEqual(['法力 -1（9）'])
    expect(projected[3].changes).toEqual(['生命 -1（13）'])

    const authored = 'Pearl 珍珠 {p0}'
    const source = structuredClone(manifest)
    const item = source.adventure.items[0]
    item.title = authored
    const ledger = [
      event(1, 'adventure.item.gained', { itemKey: item.key, quantity: 2 }),
      event(2, 'adventure.item.state-changed', { itemKey: item.key, state: 'equipped' }),
      event(3, 'adventure.item.state-changed', { itemKey: item.key, state: 'carried' }),
      event(4, 'adventure.condition.removed', { conditionKey: 'Cold' }),
      event(5, 'adventure.quest.accepted', { questKey: 'Quest' }),
      event(6, 'adventure.quest.completed', { questKey: 'Quest' }),
      event(7, 'adventure.quest.failed', { questKey: 'Other' }),
      event(8, 'adventure.check.resolved', { evidence: { outcome: 'costly-success', total: 7, difficulty: 6 } }),
      event(9, 'adventure.action.committed', { commandId: 'child:last', actionKey }, 'child:last'),
    ]
    const actions = [history('child:last', 9)]
    const before = JSON.stringify([source, actions, ledger])
    const chinese = projectAdventureTranscript(source, actions, ledger)[0]
    expect(chinese.changes.slice(1, 7)).toEqual([
      `装备：${authored}`, `收起：${authored}`, '解除状态：Cold', '接受任务：Quest', '完成任务：Quest', '任务失败：Other',
    ])
    const applied = [event(8, 'adventure.condition.applied', { conditionKey: 'Cold' }), ledger[8]!]
    expect(projectAdventureTranscript(source, actions, applied)[0].changes).toEqual(['获得状态：Cold'])
    const labels = new Set<string>()
    for (const locale of ['en', 'fr', 'de', 'it', 'es'] as const) {
      await prepareProjectCopyLocale(locale)
      const appliedText = projectCopyTranslator(locale).text('/source_748be870000a11442e3a4867', { p0: 'Cold' })
      expect(projectAdventureTranscript(source, actions, applied, locale)[0].changes).toEqual([appliedText])
      const entry = projectAdventureTranscript(source, actions, ledger, locale)[0]
      expect(entry).toEqual({ ...chinese, changes: entry.changes })
      expect(entry.changes).toHaveLength(8)
      for (const line of entry.changes.slice(0, 3)) expect(line).toContain(authored)
      expect(entry.changes.join('').split(authored).join('')).not.toMatch(/\p{Script=Han}|\/source_|\{p\d+\}/u)
      labels.add(entry.changes[4])
      if (locale === 'en') expect(entry.changes).toEqual([
        `Received: ${authored} ×2`, `Equipped: ${authored}`, `Unequipped: ${authored}`, 'Status removed: Cold',
        'Quest accepted: Quest', 'Quest completed: Quest', 'Quest failed: Other', 'Action check: 7/6 · Success at a cost',
      ])
    }
    expect(labels.size).toBe(5)
    expect(JSON.stringify([source, actions, ledger])).toBe(before)
  })
})
