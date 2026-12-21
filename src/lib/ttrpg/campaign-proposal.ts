import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import type { LangCode } from "../../i18n/catalog"
import { formatProjectCopyText, ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type {
  ProductProductionBriefV3,
  TtrpgCampaignContentV1,
  TtrpgCampaignDesignV2,
  TtrpgCampaignProposalSectionV2,
  TtrpgCampaignProposalV2,
} from '../types'
import { isSha256Hash } from '../product-production/hash'

const KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/
export const TTRPG_CAMPAIGN_PROPOSAL_SECTIONS_V2 = [
  'background', 'coreConflict', 'opening', 'fronts', 'secrets', 'endings',
] as const satisfies readonly TtrpgCampaignProposalSectionV2[]

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_3823eaa5a489caa4706f5369", `[ttrpg-campaign-proposal] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}
function exact(value: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(value).sort(); const expected = [...keys].sort()
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) fail(((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_2a52cd0a556e5a8ec27b22e8",`${sfDetailP02} 字段不精确:${sfDetailP1}`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(actual.join(','))))
}
function text(value: unknown, label: string | SfProjectCopyFragment, maximum = 10_000, allowEmpty = false): string {
  if (typeof value !== 'string') fail(((sfDetailP03)=>new SfProjectCopyText("/source_105f4c9e14088064ffa0f788",`${sfDetailP03} 必须是字符串`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  const parsed = value.trim().normalize('NFC')
  if ((!allowEmpty && !parsed) || parsed.length > maximum) fail(((sfDetailP04)=>new SfProjectCopyText("/source_cf7a17e1a1147277c73b3e4b",`${sfDetailP04} 为空或过长`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return parsed
}
function key(value: unknown, label: string | SfProjectCopyFragment): string {
  const parsed = text(value, label, 200)
  if (!KEY.test(parsed)) fail(((sfDetailP05)=>new SfProjectCopyText("/source_0efe6b06abd8fcb0c703451f",`${sfDetailP05} 不是稳定 key`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  return parsed
}
function bool(value: unknown, label: string | SfProjectCopyFragment): boolean {
  if (typeof value !== 'boolean') fail(((sfDetailP06)=>new SfProjectCopyText("/source_ffcc1906c85709f3851d8e6c",`${sfDetailP06} 必须是 boolean`,{p0:sfDetailP06}))(sfCopyParameter(label)))
  return value
}
function texts(value: unknown, label: string | SfProjectCopyFragment, minimum = 0, maximum = 20): string[] {
  if (!Array.isArray(value) || value.length < minimum || value.length > maximum) fail(((sfDetailP07)=>new SfProjectCopyText("/source_8e3231629b05b4c3482cf1b0",`${sfDetailP07} 数量无效`,{p0:sfDetailP07}))(sfCopyParameter(label)))
  const parsed = value.map((item, index) => text(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]), 2_000))
  if (new Set(parsed).size !== parsed.length) fail(((sfDetailP08)=>new SfProjectCopyText("/source_6415046bc7bd352d121bb35d",`${sfDetailP08} 不允许重复`,{p0:sfDetailP08}))(sfCopyParameter(label)))
  return parsed
}

function parseProposal(value: unknown, index: number): TtrpgCampaignProposalV2 {
  const row = record(value, `proposals[${index}]`)
  exact(row, [
    'proposalKey', 'title', 'pitch', 'background', 'coreConflict', 'structure', 'opening',
    'frontConcepts', 'secretConcepts', 'endingConcepts', 'sourceRefs',
  ], `proposals[${index}]`)
  const structure = text(row.structure, 'proposal.structure', 40)
  if (!['linear', 'branching', 'node-based', 'sandbox'].includes(structure)) fail(new SfProjectCopyText("/source_878a586fc46b3e24b433f7ff",'proposal.structure 枚举无效'))
  const sourceRefs = texts(row.sourceRefs, 'proposal.sourceRefs', 1, 100)
  sourceRefs.forEach((source, sourceIndex) => key(source, `proposal.sourceRefs[${sourceIndex}]`))
  return {
    proposalKey: key(row.proposalKey, 'proposal.proposalKey'),
    title: text(row.title, 'proposal.title', 300), pitch: text(row.pitch, 'proposal.pitch', 2_000),
    background: text(row.background, 'proposal.background'), coreConflict: text(row.coreConflict, 'proposal.coreConflict'),
    structure: structure as TtrpgCampaignProposalV2['structure'], opening: text(row.opening, 'proposal.opening'),
    frontConcepts: texts(row.frontConcepts, 'proposal.frontConcepts', 1, 8),
    secretConcepts: texts(row.secretConcepts, 'proposal.secretConcepts', 1, 12),
    endingConcepts: texts(row.endingConcepts, 'proposal.endingConcepts', 2, 8), sourceRefs,
  }
}

export function parseTtrpgCampaignDesignV2(value: unknown): TtrpgCampaignDesignV2 {
  const row = record(value, 'campaignDesign')
  exact(row, ['schema', 'version', 'origin', 'sourceWorldContentHash', 'proposals', 'selection', 'candidateEvidence'], 'campaignDesign')
  if (row.schema !== 'storyforge.ttrpg-campaign-design' || row.version !== 2) fail(new SfProjectCopyText("/source_bfa0c1136baa7be790e1f4df",'schema/version 无效'))
  const origin = text(row.origin, 'origin', 40)
  if (!['author-guided', 'ai-candidate'].includes(origin)) fail(new SfProjectCopyText("/source_7fd77641fccfe0edf525e577",'origin 无效'))
  if (!isSha256Hash(row.sourceWorldContentHash)) fail(new SfProjectCopyText("/source_7eb233b0fecfa32427b41fce",'sourceWorldContentHash 无效'))
  if (!Array.isArray(row.proposals) || row.proposals.length < 2 || row.proposals.length > 3) fail(new SfProjectCopyText("/source_db74d80594f3e20b62132a92",'必须有 2～3 个战役提案'))
  const proposals = row.proposals.map(parseProposal)
  const proposalKeys = proposals.map(proposal => proposal.proposalKey)
  if (new Set(proposalKeys).size !== proposalKeys.length) fail(new SfProjectCopyText("/source_c34e3129da52b0cb5f7abe6d",'proposalKey 重复'))
  const selection = record(row.selection, 'selection')
  exact(selection, ['baseProposalKey', 'sectionSources', 'lockedSections', 'authorNotes', 'confirmed'], 'selection')
  const baseProposalKey = key(selection.baseProposalKey, 'selection.baseProposalKey')
  if (!proposalKeys.includes(baseProposalKey)) fail(new SfProjectCopyText("/source_80b043aa74a6fa2ec5f499db",'baseProposalKey 不属于提案集'))
  const sectionSourcesRow = record(selection.sectionSources, 'selection.sectionSources')
  exact(sectionSourcesRow, TTRPG_CAMPAIGN_PROPOSAL_SECTIONS_V2, 'selection.sectionSources')
  const sectionSources = Object.fromEntries(TTRPG_CAMPAIGN_PROPOSAL_SECTIONS_V2.map(section => {
    const proposalKey = key(sectionSourcesRow[section], `selection.sectionSources.${section}`)
    if (!proposalKeys.includes(proposalKey)) fail(((sfDetailP09)=>new SfProjectCopyText("/source_4875ffb1eb1fa2e9c5de75ee",`sectionSources.${sfDetailP09} 不属于提案集`,{p0:sfDetailP09}))(sfCopyParameter(section)))
    return [section, proposalKey]
  })) as Record<TtrpgCampaignProposalSectionV2, string>
  const lockedSections = texts(selection.lockedSections, 'selection.lockedSections', 0, TTRPG_CAMPAIGN_PROPOSAL_SECTIONS_V2.length)
    .map(section => {
      if (!TTRPG_CAMPAIGN_PROPOSAL_SECTIONS_V2.includes(section as TtrpgCampaignProposalSectionV2)) fail(((sfDetailP010)=>new SfProjectCopyText("/source_c9801d6fc758b7215b41e8fc",`未知锁定分区:${sfDetailP010}`,{p0:sfDetailP010}))(sfCopyParameter(section)))
      return section as TtrpgCampaignProposalSectionV2
    })
  let candidateEvidence: TtrpgCampaignDesignV2['candidateEvidence'] = null
  if (row.candidateEvidence != null) {
    const evidence = record(row.candidateEvidence, 'candidateEvidence')
    exact(evidence, ['runId', 'candidateHash', 'contextManifestHash'], 'candidateEvidence')
    if (!Number.isInteger(evidence.runId) || Number(evidence.runId) < 1
      || !isSha256Hash(evidence.candidateHash) || !isSha256Hash(evidence.contextManifestHash)) fail(new SfProjectCopyText("/source_ceac7933c500675e70b2698a",'candidateEvidence 无效'))
    candidateEvidence = { runId: Number(evidence.runId), candidateHash: String(evidence.candidateHash), contextManifestHash: String(evidence.contextManifestHash) }
  }
  if ((origin === 'ai-candidate') !== (candidateEvidence != null)) fail(new SfProjectCopyText("/source_b8206657586309f7ed780539",'AI 提案与 durable candidate evidence 不闭合'))
  return {
    schema: 'storyforge.ttrpg-campaign-design', version: 2,
    origin: origin as TtrpgCampaignDesignV2['origin'], sourceWorldContentHash: String(row.sourceWorldContentHash),
    proposals, selection: {
      baseProposalKey, sectionSources, lockedSections,
      authorNotes: text(selection.authorNotes, 'selection.authorNotes', 4_000, true),
      confirmed: bool(selection.confirmed, 'selection.confirmed'),
    },
    candidateEvidence,
  }
}

export type TtrpgCampaignSelectionChangeV2 =
  | { kind: 'base'; proposalKey: string }
  | { kind: 'section'; section: TtrpgCampaignProposalSectionV2; proposalKey: string }
  | { kind: 'lock'; section: TtrpgCampaignProposalSectionV2; locked: boolean }
  | { kind: 'notes'; notes: string }
  | { kind: 'confirm'; confirmed: boolean }

export function changeTtrpgCampaignSelectionV2(design: TtrpgCampaignDesignV2, change: TtrpgCampaignSelectionChangeV2) {
  const next = structuredClone(design)
  const { selection } = next
  selection.confirmed = change.kind === 'confirm' ? change.confirmed : false
  switch (change.kind) {
    case 'base':
      selection.baseProposalKey = change.proposalKey
      for (const section of TTRPG_CAMPAIGN_PROPOSAL_SECTIONS_V2) {
        if (!selection.lockedSections.includes(section)) selection.sectionSources[section] = change.proposalKey
      }
      break
    case 'section':
      if (selection.lockedSections.includes(change.section)) fail(new SfProjectCopyText('/source_2d3a75523c844315bc2a8f55', '锁定分区必须先解锁才能更改来源'))
      selection.sectionSources[change.section] = change.proposalKey
      break
    case 'lock':
      selection.lockedSections = change.locked ? [...new Set([...selection.lockedSections, change.section])]
        : selection.lockedSections.filter(section => section !== change.section)
      break
    case 'notes':
      selection.authorNotes = change.notes
      break
    case 'confirm':
      break
  }
  return parseTtrpgCampaignDesignV2(next)
}

export function applyTtrpgCampaignDesignToBriefV2(brief: ProductProductionBriefV3, design: TtrpgCampaignDesignV2): ProductProductionBriefV3 {
  if (!brief.ttrpg || brief.ttrpgOpen) fail(new SfProjectCopyText('/source_6750c9ff434aafd5c18aeee8', '缺少剧本跑团方案'))
  const next = parseTtrpgCampaignDesignV2(design)
  const selectionKey = 'ttrpg-campaign-proposal-selection'
  return { ...brief, ttrpg: { ...brief.ttrpg, campaignDesign: next }, unresolvedDecisionKeys: next.selection.confirmed
    ? brief.unresolvedDecisionKeys.filter(key => key !== selectionKey) : [...new Set([...brief.unresolvedDecisionKeys, selectionKey])] }
}

export interface ResolvedTtrpgCampaignDesignV2 {
  background: string
  coreConflict: string
  opening: string
  frontConcepts: string[]
  secretConcepts: string[]
  endingConcepts: string[]
  lockedSections: TtrpgCampaignProposalSectionV2[]
}

export function resolveTtrpgCampaignDesignV2(value: TtrpgCampaignDesignV2 | unknown): ResolvedTtrpgCampaignDesignV2 {
  const design = parseTtrpgCampaignDesignV2(value)
  const donor = (section: TtrpgCampaignProposalSectionV2) => (
    design.proposals.find(proposal => proposal.proposalKey === design.selection.sectionSources[section]) ?? fail(((sfDetailP011)=>new SfProjectCopyText("/source_6383c1f3f2c17b5ba32bcca1",`分区来源缺失:${sfDetailP011}`,{p0:sfDetailP011}))(sfCopyParameter(section)))
  )
  return {
    background: donor('background').background,
    coreConflict: donor('coreConflict').coreConflict,
    opening: donor('opening').opening,
    frontConcepts: [...donor('fronts').frontConcepts],
    secretConcepts: [...donor('secrets').secretConcepts],
    endingConcepts: [...donor('endings').endingConcepts],
    lockedSections: [...design.selection.lockedSections],
  }
}

export function createAuthorGuidedTtrpgCampaignDesignV2(input: {
  locale?: LangCode
  sourceWorldContentHash: string
  title: string
  background: string
  coreConflict: string
  opening: string
  structure: TtrpgCampaignProposalV2['structure']
  sourceRefs: string[]
}): TtrpgCampaignDesignV2 {
  if (!isSha256Hash(input.sourceWorldContentHash)) fail(new SfProjectCopyText("/source_7a602de86bcfa322f300f6ed",'世界 hash 无效'))
  const sourceRefs = [...new Set(input.sourceRefs.length ? input.sourceRefs : [`world:${input.sourceWorldContentHash}`])]
  const proposals: TtrpgCampaignProposalV2[] = [
    {
      proposalKey: 'proposal.evidence-web', title: formatProjectCopyText(input.locale, '/source_7de38ef348a23e092d87f91c', `${input.title} · 证据网`, { p0: input.title }),
      pitch: formatProjectCopyText(input.locale, '/source_dc4efd2fa0017970bc5d5958', '从多条可失败前进的调查路径拼出真相，再决定公开、交换或保护。'),
      background: input.background, coreConflict: input.coreConflict, structure: 'node-based',
      opening: input.opening,
      frontConcepts: [formatProjectCopyText(input.locale, '/source_7817ef980dc99a82a509a9e5', `掌握关键证据的一方试图抢先定义“${input.coreConflict}”`, { p0: input.coreConflict }), formatProjectCopyText(input.locale, '/source_feee19798ac5480b1bfe2b23', '时间与资源压力迫使队伍在查证和行动之间取舍')],
      secretConcepts: [formatProjectCopyText(input.locale, '/source_bf8d7353b6f9fedd15d56c38', '公开事实背后还存在一个改变动机判断的隐情'), formatProjectCopyText(input.locale, '/source_9d64a26d3b58865971c2d91c', '一名关键人物只掌握局部真相且会保护自己的利益')],
      endingConcepts: [formatProjectCopyText(input.locale, '/source_4b04d22cc4687c26b16f7d35', '公开完整真相并承担后果'), formatProjectCopyText(input.locale, '/source_976c16b55a381891652e781a', '以部分真相换取眼前保护')], sourceRefs,
    },
    {
      proposalKey: 'proposal.faction-pressure', title: formatProjectCopyText(input.locale, '/source_3635af6049725ca4959d1e13', `${input.title} · 阵营压力`, { p0: input.title }),
      pitch: formatProjectCopyText(input.locale, '/source_2d2d6c4050963333b023012c', '把核心冲突拆成多个目标相斥的 Front，让关系、声望和承诺决定终局。'),
      background: formatProjectCopyText(input.locale, '/source_760d0ceb0ebcefd5a56aa465', `${input.background} 各方已经围绕这一局势形成互不兼容的利益。`, { p0: input.background }),
      coreConflict: formatProjectCopyText(input.locale, '/source_00a78cf08d7ab07570f2247b', `谁有权决定并承担“${input.coreConflict}”的结果`, { p0: input.coreConflict }), structure: 'branching',
      opening: formatProjectCopyText(input.locale, '/source_3e53260597bf6782323d28a6', `${input.opening}；第一位来访者要求队伍立刻选边。`, { p0: input.opening }),
      frontConcepts: [formatProjectCopyText(input.locale, '/source_996f7638d9f9eb703ddf326e', '强势阵营扩大控制并吸纳中立者'), formatProjectCopyText(input.locale, '/source_ec60dfee4f34318fd02dc0a6', '弱势阵营以秘密和人情争取生存空间')],
      secretConcepts: [formatProjectCopyText(input.locale, '/source_b832d0428786478300f5510a', '两个公开敌对阵营曾有一项未履行的共同承诺'), formatProjectCopyText(input.locale, '/source_d2d02755e9e0edb65efe0c95', '看似中立的见证者正在等待最有利的揭示时机')],
      endingConcepts: [formatProjectCopyText(input.locale, '/source_82b9bcbb6cd42efc37a36f72', '重建一份代价明确的新协议'), formatProjectCopyText(input.locale, '/source_04331b3e182fb19cdd2c06ec', '拒绝所有阵营并开辟危险的第三条道路')], sourceRefs,
    },
    {
      proposalKey: 'proposal.escalating-crisis', title: formatProjectCopyText(input.locale, '/source_ed1b7f692a953571e254db00', `${input.title} · 升级危机`, { p0: input.title }),
      pitch: formatProjectCopyText(input.locale, '/source_e2af16f1ed2503b55fab398d', '以可见与隐藏 Clock 推动局势，即使行动失败也产生新场景、代价与机会。'),
      background: formatProjectCopyText(input.locale, '/source_239a2c1d729a89a7c981cd9a', `${input.background} 一个正在升级的危机让既有矛盾无法继续搁置。`, { p0: input.background }),
      coreConflict: formatProjectCopyText(input.locale, '/source_3195d69b648bd877af5b5237', `${input.coreConflict}，同时必须阻止不可逆的局势升级`, { p0: input.coreConflict }), structure: input.structure,
      opening: formatProjectCopyText(input.locale, '/source_a0d42521313ccd2029682c40', `${input.opening}；第一个危险 Clock 已经推进一格。`, { p0: input.opening }),
      frontConcepts: [formatProjectCopyText(input.locale, '/source_4606f55237fe1506a9a08eaf', '直接威胁沿着六格 Clock 逐步兑现后果'), formatProjectCopyText(input.locale, '/source_bed5d7f80a7f90cc0e0c3128', '幕后推动者利用每次撤退和失败扩大优势')],
      secretConcepts: [formatProjectCopyText(input.locale, '/source_914384e1bb015443fd14517e', '危机并非自然发生，而是某个目标的副产品'), formatProjectCopyText(input.locale, '/source_8d7d948ad5a43bfc85a06f9d', '完成 Clock 不等于团灭，而会永久改变下一阶段局势')],
      endingConcepts: [formatProjectCopyText(input.locale, '/source_274d23591a2e1f9cf5b923c4', '及时阻止危机并保留调查成果'), formatProjectCopyText(input.locale, '/source_38ff44b9e8b208faf2ead507', '接受局部灾变以换取更重要的人或真相')], sourceRefs,
    },
  ]
  const baseProposalKey = proposals[0].proposalKey
  return parseTtrpgCampaignDesignV2({
    schema: 'storyforge.ttrpg-campaign-design', version: 2, origin: 'author-guided',
    sourceWorldContentHash: input.sourceWorldContentHash, proposals,
    selection: {
      baseProposalKey,
      sectionSources: Object.fromEntries(TTRPG_CAMPAIGN_PROPOSAL_SECTIONS_V2.map(section => [section, baseProposalKey])),
      lockedSections: [], authorNotes: '', confirmed: false,
    },
    candidateEvidence: null,
  })
}

/** Proves that later compilation did not silently rewrite any author-locked proposal section. */
export function validateTtrpgCampaignDesignLocksV2(input: {
  locale?: LangCode
  design: TtrpgCampaignDesignV2 | unknown
  campaign: TtrpgCampaignContentV1
}): string[] {
  const design = parseTtrpgCampaignDesignV2(input.design)
  const resolved = resolveTtrpgCampaignDesignV2(design)
  const locked = new Set(design.selection.lockedSections)
  const errors: string[] = []
  if (locked.has('background') && input.campaign.bible?.background !== resolved.background) errors.push(formatProjectCopyText(input.locale, '/source_362308176755dd7d5fdc3585', '锁定 background 被改写'))
  if (locked.has('coreConflict') && input.campaign.bible?.coreConflict !== resolved.coreConflict) errors.push(formatProjectCopyText(input.locale, '/source_a5fad63f95bc08dbbb32b891', '锁定 coreConflict 被改写'))
  const opening = input.campaign.scenes.find(scene => scene.sceneKey === input.campaign.openingSceneKey)
  if (locked.has('opening') && !opening?.description.includes(resolved.opening)) errors.push(formatProjectCopyText(input.locale, '/source_b6693cd23974eb5c5885bced', '锁定 opening 被改写'))
  const frontText = (input.campaign.fronts ?? []).flatMap(front => [front.goal, ...front.escalation, ...front.defeatConditions])
  if (locked.has('fronts')) {
    for (const concept of resolved.frontConcepts) if (!frontText.some(value => value.includes(concept))) errors.push(formatProjectCopyText(input.locale, '/source_1ce9316fff41964cbf9feb12', `锁定 Front 未落地:${concept}`, { p0: concept }))
  }
  const secretText = (input.campaign.secrets ?? []).flatMap(secret => [secret.truth, secret.revealRule])
  if (locked.has('secrets')) {
    for (const concept of resolved.secretConcepts) if (!secretText.some(value => value.includes(concept))) errors.push(formatProjectCopyText(input.locale, '/source_8e3e719c10ab26730de37c6c', `锁定 Secret 未落地:${concept}`, { p0: concept }))
  }
  const endingText = input.campaign.endings.flatMap(ending => [ending.title, ending.epilogue])
  if (locked.has('endings')) {
    for (const concept of resolved.endingConcepts) if (!endingText.some(value => value.includes(concept))) errors.push(formatProjectCopyText(input.locale, '/source_91b4e65ea65722793b45d810', `锁定 Ending 未落地:${concept}`, { p0: concept }))
  }
  return errors
}
