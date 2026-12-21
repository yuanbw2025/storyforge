import { projectCopyParts } from '../../i18n/project-copy-value'
import type { LangCode } from '../../i18n/catalog'
import { formatProjectCopyText as sfRuntimeText } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { RulePackV1, TtrpgCampaignContentV1, TtrpgCharacterTemplateV1, TtrpgProductionBriefV2 } from '../types'
import { createCompleteTtrpgCharacterSheetV2 } from './character-sheet'
import { evaluateRuleNumberExpressionV1 } from './rule-pack'
import { assertTtrpgNoRestrictedTextV1 } from './information-boundary'

export interface TtrpgAuthoredScenarioV1 {
  schema: 'storyforge.ttrpg-authored-scenario'
  version: 1
  characters: Array<{ key: string; seatKey: string | null; name: string; description: string; appearance: string;
    background: string; goal: string; secret: string; portrayal: string; leverage: string;
    strengthAttributeKey: string; weaknessAttributeKey: string }>
  scenes: Array<{ nodeKey: string; description: string; gmTruth: string; failureForward: string; participantKeys: string[] }>
  clues: Array<{ key: string; title: string; description: string; conclusionKey: string; required: boolean;
    visibility: 'public' | 'discoverable'; paths: Array<{ nodeKey: string; actionKey: string; failForward: string }> }>
  quests: Array<{ key: string; title: string; objective: string; requiredConclusionKeys: string[] }>
  endings: Array<{ nodeKey: string; title: string; epilogue: string; requiredConclusionKeys: string[]; forbiddenConclusionKeys: string[] }>
}
function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_0e02d17b498044e5880961c0", `[ttrpg-scenario] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function object(value: unknown, fields: string[], label: string | SfProjectCopyFragment) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_5cf5d8a877a98018687c1da3",`${sfDetailP0} 必须为对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  const row = value as Record<string, unknown>
  const missing = fields.filter(key => !Object.prototype.hasOwnProperty.call(row, key))
  const unknown = Object.keys(row).filter(key => !fields.includes(key))
  if (missing.length || unknown.length) fail(((sfDetailP02,sfDetailP1,sfDetailP2)=>new SfProjectCopyText("/source_c6700fcd23d2694d3e1efbe7",`${sfDetailP02} 字段不精确 missing=${sfDetailP1} unknown=${sfDetailP2}`,{p0:sfDetailP02,p1:sfDetailP1,p2:sfDetailP2}))(sfCopyParameter(label),sfCopyParameter(missing.join(',')),sfCopyParameter(unknown.join(','))))
  return row
}
function text(value: unknown, label: string | SfProjectCopyFragment, maximum = 2000) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maximum) fail(((sfDetailP03)=>new SfProjectCopyText("/source_e4f5883647744fabc9cfed0e",`${sfDetailP03} 文本无效`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  return value.trim().normalize('NFC')
}
function key(value: unknown) { const result = text(value, 'key', 200); if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(result)) fail(new SfProjectCopyText("/source_3e67bcc2804f07567fd571a4",'key 必须是 ASCII 标识：字母、数字、点、下划线、冒号或连字符；中文姓名只放 name')); return result }
function list(value: unknown, maximum: number, minimum = 1): unknown[] {
  if (!Array.isArray(value) || value.length < minimum || value.length > maximum) fail(new SfProjectCopyText("/source_38938b596f80114d2fc4c234",'内容数量不符合边界'))
  return value
}
function keys(value: unknown, minimum = 0) { const rows = list(value, 80, minimum).map(key); if (new Set(rows).size !== rows.length) fail(new SfProjectCopyText("/source_428f04a372d4abd1643114b5",'引用重复')); return rows }
export function parseTtrpgAuthoredScenarioV1(value: unknown): TtrpgAuthoredScenarioV1 {
  const row = object(value, ['schema', 'version', 'characters', 'scenes', 'clues', 'quests', 'endings'], 'scenario')
  if (row.schema !== 'storyforge.ttrpg-authored-scenario' || row.version !== 1) fail(new SfProjectCopyText("/source_61e21f440de29d828176e9c2",'schema 不支持'))
  const characters = list(row.characters, 20, 2).map(value => {
    const actor = object(value, ['key', 'seatKey', 'name', 'description', 'appearance', 'background', 'goal', 'secret', 'portrayal', 'leverage', 'strengthAttributeKey', 'weaknessAttributeKey'], 'character')
    return { key: key(actor.key), seatKey: actor.seatKey == null ? null : key(actor.seatKey), name: text(actor.name, 'name', 100),
      description: text(actor.description, 'description', 1200), appearance: text(actor.appearance, 'appearance', 800), background: text(actor.background, 'background'),
      goal: text(actor.goal, 'goal', 1000), secret: text(actor.secret, 'secret', 1200), portrayal: text(actor.portrayal, 'portrayal', 800), leverage: text(actor.leverage, 'leverage', 1000),
      strengthAttributeKey: key(actor.strengthAttributeKey), weaknessAttributeKey: key(actor.weaknessAttributeKey) }
  })
  if (new Set(characters.map(actor => actor.key)).size !== characters.length || !characters.some(actor => actor.seatKey == null)) fail(new SfProjectCopyText("/source_ede598f0c1b70c059bd32a65",'角色身份重复或缺少 NPC'))
  const scenes = list(row.scenes, 80, 3).map(value => {
    const scene = object(value, ['nodeKey', 'description', 'gmTruth', 'failureForward', 'participantKeys'], 'scene')
    return { nodeKey: key(scene.nodeKey), description: text(scene.description, new SfProjectCopyText("/source_ac1bc43041f15ec5a4d30b2b",'场景可见描述'), 4000), gmTruth: text(scene.gmTruth, new SfProjectCopyText("/source_eeff601f462722e1d7288050",'场景真相')),
      failureForward: text(scene.failureForward, new SfProjectCopyText("/source_7c0e08e4a327add925b06ef3",'失败推进'), 1200), participantKeys: keys(scene.participantKeys, 1) }
  })
  const clues = list(row.clues, 80, 3).map(value => {
    const clue = object(value, ['key', 'title', 'description', 'conclusionKey', 'required', 'visibility', 'paths'], 'clue')
    if (typeof clue.required !== 'boolean' || !['public', 'discoverable'].includes(String(clue.visibility))) fail(new SfProjectCopyText("/source_8b0ca0e696cc4887a188b457",'线索可见性或必要性无效'))
    return { key: key(clue.key), title: text(clue.title, new SfProjectCopyText("/source_0fac8f4765d9ffedf4379723",'线索标题'), 200), description: text(clue.description, new SfProjectCopyText("/source_7906ea828cc1c3e0779494e2",'线索内容')), conclusionKey: key(clue.conclusionKey),
      required: clue.required, visibility: clue.visibility as 'public' | 'discoverable', paths: list(clue.paths, 12, clue.required ? 2 : 1).map(value => {
        const path = object(value, ['nodeKey', 'actionKey', 'failForward'], 'path')
        return { nodeKey: key(path.nodeKey), actionKey: key(path.actionKey), failForward: text(path.failForward, new SfProjectCopyText("/source_71bc6131d54e2b01a5ba9c4a",'线索失败推进'), 1000) }
      }) }
  })
  const quests = list(row.quests, 12).map(value => {
    const quest = object(value, ['key', 'title', 'objective', 'requiredConclusionKeys'], 'quest')
    return { key: key(quest.key), title: text(quest.title, new SfProjectCopyText("/source_2c43cd7db1492ffaf8fb1370",'任务名'), 200), objective: text(quest.objective, new SfProjectCopyText("/source_f617beed33b049918b00a621",'任务目标'), 1200), requiredConclusionKeys: keys(quest.requiredConclusionKeys, 1) }
  })
  const endings = list(row.endings, 8).map(value => {
    const ending = object(value, ['nodeKey', 'title', 'epilogue', 'requiredConclusionKeys', 'forbiddenConclusionKeys'], 'ending')
    return { nodeKey: key(ending.nodeKey), title: text(ending.title, new SfProjectCopyText("/source_506453f8d998a3e5ca2a321e",'结局名'), 200), epilogue: text(ending.epilogue, new SfProjectCopyText("/source_48a88d877a9fbebf84125711",'尾声'), 5000),
      requiredConclusionKeys: keys(ending.requiredConclusionKeys), forbiddenConclusionKeys: keys(ending.forbiddenConclusionKeys) }
  })
  for (const ids of [scenes.map(scene => scene.nodeKey), clues.map(clue => clue.key), quests.map(quest => quest.key), endings.map(ending => ending.nodeKey)])
    if (new Set(ids).size !== ids.length) fail(new SfProjectCopyText("/source_86ba7ff619d01939c833dd53",'场景、线索、任务或结局重复'))
  for (const clue of clues) if (new Set(clue.paths.map(path => `${path.nodeKey}:${path.actionKey}`)).size !== clue.paths.length)
    fail(new SfProjectCopyText("/source_2533cc1912f9be13efb1f401",'同一场景和行动重复列出，不能算作两条线索发现路径'))
  if (!endings.some(ending => ending.requiredConclusionKeys.length === 0 && ending.forbiddenConclusionKeys.length === 0))
    fail(new SfProjectCopyText("/source_e64d749886d526b51ff8ace4",'至少需要一个不依赖线索的退场结局，避免调查失败后无路可走'))
  const secrets = [...characters.map(actor => actor.secret), ...scenes.map(scene => scene.gmTruth),
    ...clues.filter(clue => clue.visibility === 'discoverable').map(clue => clue.description)]
  const playerSecrets = characters.filter(actor => actor.seatKey != null).map(actor => actor.secret)
  const checkPublic = (value: string, label: string, authorized: string[] = []) => {
    try {
      assertTtrpgNoRestrictedTextV1(value, playerSecrets)
      assertTtrpgNoRestrictedTextV1(value, secrets, authorized)
    } catch (error) { fail(projectCopyParts([label, ': ', error instanceof Error ? error.message : new SfProjectCopyText('/source_9942c38139ba411b2f02bd70', '私密信息校验失败')])) }
  }
  for (const actor of characters) checkPublic(actor.description, `character:${actor.key}.description`)
  for (const clue of clues) assertTtrpgNoRestrictedTextV1(clue.description, playerSecrets)
  for (const scene of scenes) {
    const ending = endings.find(item => item.nodeKey === scene.nodeKey)
    // A gated ending may repeat evidence it requires, but never a player's private history.
    const authorized = ending ? clues.filter(clue => ending.requiredConclusionKeys.includes(clue.conclusionKey))
      .map(clue => clue.description) : []
    checkPublic(scene.description, `scene:${scene.nodeKey}.description`, authorized)
    if (ending) checkPublic(ending.epilogue, `ending:${ending.nodeKey}.epilogue`, authorized)
  }
  return { schema: 'storyforge.ttrpg-authored-scenario', version: 1, characters, scenes, clues, quests, endings }
}

/** Replace compiler scaffolding with reviewed model-authored content; mechanics stay deterministic. */
export function applyTtrpgAuthoredScenarioV1(base: TtrpgCampaignContentV1, value: TtrpgAuthoredScenarioV1, rulePack: RulePackV1, brief: TtrpgProductionBriefV2, locale?: LangCode): TtrpgCampaignContentV1 {
  const scenario = parseTtrpgAuthoredScenarioV1(value), campaign = structuredClone(base)
  const selectedSeats = brief.table.seats.map(seat => seat.seatKey).sort()
  const authoredSeats = scenario.characters.flatMap(actor => actor.seatKey == null ? [] : [actor.seatKey]).sort()
  if (JSON.stringify(selectedSeats) !== JSON.stringify(authoredSeats)) fail(new SfProjectCopyText("/source_b34bd516c4b5f7dda58b4ae2",'AI 角色卡没有逐一覆盖冻结玩家席位'))
  if (scenario.scenes.length !== base.scenes.length || scenario.scenes.some(scene => !base.scenes.some(item => item.sceneKey === scene.nodeKey))) fail(new SfProjectCopyText("/source_3678ceefa759ad9eb9cb5153",'场景没有覆盖已验收的叙事图'))
  const npcBase = base.characterTemplates.find(actor => actor.role === 'npc') ?? fail(new SfProjectCopyText("/source_0c641a03d9f96881aa48eeb8",'基础 NPC 规则映射缺失'))
  const refs = base.bible.sourceRefs
  const alias = new Map<string, string>()
  const characters = scenario.characters.map((actor, index): TtrpgCharacterTemplateV1 => {
    const original = actor.seatKey == null ? npcBase : base.characterTemplates.find(item => item.seatKey === actor.seatKey) ?? fail(new SfProjectCopyText("/source_27261f1c08638e0e7c23b048",'玩家席位缺失'))
    const characterKey = actor.seatKey == null ? `npc.authored.${index + 1}` : original.characterKey
    alias.set(actor.key, characterKey)
    const frozenName = actor.seatKey == null ? '' : brief.table.seats.find(seat => seat.seatKey === actor.seatKey)?.characterName
    if (frozenName && frozenName !== actor.name) fail(((sfDetailP04)=>new SfProjectCopyText("/source_4e85ad76112a5d63864c853d",`模型改写了已确认角色姓名:${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(frozenName)))
    const strength = rulePack.attributes.find(item => item.key === actor.strengthAttributeKey)
    const weakness = rulePack.attributes.find(item => item.key === actor.weaknessAttributeKey)
    if (!strength || !weakness || strength.key === weakness.key) fail(new SfProjectCopyText("/source_db1068eb9f78af3b7087fd41",'角色强弱项必须使用不同的冻结属性'))
    const attributes = { ...original.attributes }
    // Preserve the base point total, including at attribute caps. No model-supplied numeric fields.
    const shift = Math.min(1, strength.maximum - attributes[strength.key], attributes[weakness.key] - weakness.minimum)
    attributes[strength.key] += shift; attributes[weakness.key] -= shift
    if (!original.characterSheet) fail(new SfProjectCopyText("/source_23d054176eb53504af16990e",'基础角色缺少已确认角色卡'))
    const progression = structuredClone(original.characterSheet.rules.progression)
    if (rulePack.advancement.progressionModel === 'numeric-level' && Object.prototype.hasOwnProperty.call(attributes, 'level')) {
      if (progression.model !== 'numeric-level' || !Number.isInteger(attributes.level)
        || attributes.level < 1 || attributes.level > rulePack.advancement.maximumLevel) fail(new SfProjectCopyText("/source_a9cbc6f35621f5f1e8e34132",'角色等级不符合冻结规则'))
      if (original.role === 'player' && attributes.level !== progression.level) fail(new SfProjectCopyText("/source_37b57d2e70d2d74951ba8da9",'角色强弱项不能改写已确认的玩家初始等级'))
      progression.level = attributes.level
    }
    const sourceRefs = actor.seatKey == null ? [...refs] : [...original.sourceRefs]
    const template: Omit<TtrpgCharacterTemplateV1, 'characterSheet'> = { ...original, characterKey, name: actor.name, description: actor.description,
      attributes, sourceRefs, portraitAssetKey: null,
      attributeMappings: Object.fromEntries(rulePack.attributes.map(attribute => [attribute.key, { value: attributes[attribute.key],
        derivationRule: ((sfRuntimeP0,sfRuntimeP1) => sfRuntimeText(locale, "/source_519bf452755c6c7434846364", `依据角色已确认的强项 ${sfRuntimeP0} 与弱项 ${sfRuntimeP1}，在冻结 RulePack 边界内等额调整。`, {p0:sfRuntimeP0,p1:sfRuntimeP1}))(`${(strength.name)}`,`${(weakness.name)}`), sourceRefs, authorConfirmed: brief.confirmations.numericMappings }])),
      resources: Object.fromEntries(rulePack.resources.map(resource => [resource.key, resource.initialMode === 'maximum' ? evaluateRuleNumberExpressionV1(resource.maximumFormula, attributes) : resource.minimum])),
      playerProfile: actor.seatKey == null ? null : { privateGoal: actor.goal, secret: actor.secret, portrayal: actor.portrayal },
      gmProfile: actor.seatKey == null ? { objective: actor.goal, secret: actor.secret, portrayal: actor.portrayal, leverage: actor.leverage,
        escalation: sfRuntimeText(locale, "/source_232b8ce99e543e838235cf3d", '只依据已知事实采取行动；不改骰、不夺走真人玩家选择、不越过冻结揭示路径。') } : null,
    }
    return { ...template, characterSheet: createCompleteTtrpgCharacterSheetV2({ locale, template, rulePack, authoringMode: 'ai',
      identity: { name: actor.name, appearance: actor.appearance, background: actor.background, shortTermGoal: actor.goal, desires: [actor.goal] },
      progression }) }
  })
  const sceneKeys = new Set(base.scenes.map(scene => scene.sceneKey)), actionKeys = new Set(rulePack.actions.map(action => action.key))
  campaign.characterTemplates = characters
  campaign.clues = scenario.clues.map(clue => ({ clueKey: clue.key, title: clue.title, description: clue.description, conclusionKey: clue.conclusionKey,
    required: clue.required, visibility: clue.visibility, sourceRefs: [...refs], discoveryPaths: clue.paths.map((path, index) => {
      if (!sceneKeys.has(path.nodeKey) || !actionKeys.has(path.actionKey)) fail(new SfProjectCopyText("/source_e0a9cbba5ac9c10dcd1a30c6",'发现路径引用了未冻结的场景或行动'))
      return { pathKey: `${clue.key}.path.${index + 1}`, sceneKey: path.nodeKey, actionKey: path.actionKey, failForward: path.failForward }
    }) }))
  campaign.scenes = base.scenes.map(scene => {
    const authored = scenario.scenes.find(item => item.nodeKey === scene.sceneKey)!
    const participantKeys = authored.participantKeys.map(key => alias.get(key) ?? fail(((sfDetailP05)=>new SfProjectCopyText("/source_8c01e3f2a0aa80a09cc52cfd",`场景角色引用不存在:${sfDetailP05}`,{p0:sfDetailP05}))(sfCopyParameter(key))))
    if (characters.some(actor => actor.role === 'player' && !participantKeys.includes(actor.characterKey)))
      fail(new SfProjectCopyText("/source_3a98ab2662e6051f182b9fa0",'当前共同场景主持要求所有已选择玩家在场，不能生成无人接手的分队场景'))
    return { ...scene, description: authored.description, gmSecret: authored.gmTruth, failureForward: authored.failureForward, participantKeys,
      clueKeys: campaign.clues.filter(clue => clue.discoveryPaths.some(path => path.sceneKey === scene.sceneKey)).map(clue => clue.clueKey) }
  })
  campaign.quests = scenario.quests.map(quest => ({ questKey: quest.key, title: quest.title, objective: quest.objective,
    requiredConclusionKeys: quest.requiredConclusionKeys, failureForward: sfRuntimeText(locale, "/source_9616e5d5fec69146f8ede25a", '失败保留证据，通过冻结的其他发现路径继续调查。') }))
  campaign.endings = scenario.endings.map((ending, index) => ({ endingKey: `ending.authored.${index + 1}`, title: ending.title,
    requirements: [((sfRuntimeP0) => sfRuntimeText(locale, "/source_1335c142300f8fc1e644d2af", `玩家到达 ${sfRuntimeP0} 并满足证据条件`, {p0:sfRuntimeP0}))(`${(ending.nodeKey)}`)], epilogue: ending.epilogue,
    trigger: { sceneKey: ending.nodeKey, requiredConclusionKeys: ending.requiredConclusionKeys, forbiddenConclusionKeys: ending.forbiddenConclusionKeys } }))
  const terminals = base.scenes.filter(scene => scene.nextSceneKeys.length === 0).map(scene => scene.sceneKey).sort()
  if (JSON.stringify(terminals) !== JSON.stringify(scenario.endings.map(ending => ending.nodeKey).sort())) fail(new SfProjectCopyText("/source_f717e570a1cd6585183673a0",'每个叙事终点必须有且只有一个可结算结局'))
  campaign.handouts = campaign.clues.map(clue => ({ handoutKey: `handout.${clue.clueKey}`, title: clue.title, body: clue.description,
    fallbackText: clue.description, revealClueKey: clue.clueKey, assetKey: null }))
  campaign.advancementMilestones = campaign.quests.map((quest, index) => ({ milestoneKey: `milestone.${index + 1}`, title: ((sfRuntimeP0) => sfRuntimeText(locale, "/source_081599b5ab4fb6c323d7fbca", `完成：${sfRuntimeP0}`, {p0:sfRuntimeP0}))(`${(quest.title)}`), award: rulePack.advancement.awardPerMilestone }))
  // Secrets are tied to actual model-authored evidence, never an unrelated generic clue.
  campaign.secrets = campaign.secrets.map((secret, index) => ({ ...secret,
    holderKeys: characters.filter(actor => actor.role === 'npc').map(actor => actor.characterKey),
    relatedClueKeys: campaign.clues.slice(index, index + 1).map(clue => clue.clueKey) }))
  campaign.fronts = campaign.fronts.map(front => ({ ...front, participantKeys: characters.filter(actor => actor.role === 'npc').map(actor => actor.characterKey) }))
  const characterKeys = new Set(characters.map(actor => actor.characterKey))
  if (campaign.tabletop) {
    for (const map of campaign.tabletop.maps) map.tokens = map.tokens.filter(token => characterKeys.has(token.entityKey))
  }
  if (campaign.visualBible) campaign.visualBible.characters = characters.map(actor => ({
    characterKey: actor.characterKey, identityPrompt: `${actor.name}。${actor.characterSheet!.identity.appearance}`,
    silhouette: actor.characterSheet!.identity.appearance, attire: actor.characterSheet!.identity.occupation || sfRuntimeText(locale, "/source_b615d7bdf73c2ecb534950eb", '符合角色身份的服装'),
    markers: [], colorPalette: ['#23313b', '#d8bc83', '#8ca3ac'], expressionBaselines: [{ expressionKey: 'neutral', prompt: sfRuntimeText(locale, "/source_b4e7cc743adf8b093a2897de", '自然专注') }], referenceAssetKeys: [],
  }))
  if (campaign.mediaManifest) {
    const originalSlots = base.mediaManifest!.slots
    const changedKinds = new Set(['character-portrait', 'character-expression', 'token', 'handout'])
    const slots = originalSlots.filter(slot => !changedKinds.has(slot.kind)).map(slot => {
      const scene = campaign.scenes.find(scene => slot.kind === 'scene' && scene.sceneKey === slot.targetRef)
      return scene ? { ...slot, assetKey: null, fallbackText: scene.description, promptTemplate: ((sfRuntimeP0,sfRuntimeP1) => sfRuntimeText(locale, "/source_188736745f033475ad4de8c1", `场景：${sfRuntimeP0}。${sfRuntimeP1}`, {p0:sfRuntimeP0,p1:sfRuntimeP1}))(`${(scene.title)}`,`${(scene.description)}`) } : slot
    })
    for (const actor of characters) {
      for (const kind of ['character-portrait', 'character-expression', 'token'] as const) {
        const template = originalSlots.find(slot => slot.kind === kind)
        if (!template) continue
        const appearance = actor.characterSheet!.identity.appearance
        slots.push({ ...template, slotKey: `${kind}.${actor.characterKey}`, targetRef: actor.characterKey, assetKey: null,
          fallbackText: kind === 'token' ? actor.name : appearance, altText: `${actor.name}：${appearance}`,
          promptTemplate: `${actor.name}。${appearance}。${kind === 'token' ? sfRuntimeText(locale, "/source_43bc8ce7546a7b6394c7123c", '透明背景的桌面角色标记') : sfRuntimeText(locale, "/source_3a8ae3e7b2db74c97cded251", '自然专注的角色肖像')}` })
      }
    }
    const handoutTemplate = originalSlots.find(slot => slot.kind === 'handout')
    if (handoutTemplate) for (const handout of campaign.handouts) slots.push({ ...handoutTemplate,
      slotKey: `handout.${handout.handoutKey}`, targetRef: handout.handoutKey, assetKey: null,
      fallbackText: handout.fallbackText, altText: handout.title, promptTemplate: ((sfRuntimeP0,sfRuntimeP1) => sfRuntimeText(locale, "/source_24fd50dde332e04a3cff39c0", `调查手记：${sfRuntimeP0}。${sfRuntimeP1}`, {p0:sfRuntimeP0,p1:sfRuntimeP1}))(`${(handout.title)}`,`${(handout.body)}`) })
    campaign.mediaManifest.slots = slots
  }
  campaign.tags = [...new Set([...campaign.tags, 'model-authored-scenario-v1'])]
  return campaign
}
