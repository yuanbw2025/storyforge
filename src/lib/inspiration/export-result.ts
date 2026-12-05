import type { ReverseMultiWorldResult, ReverseResult } from '../ai/inspiration-reverse'
import { characterAxesLabel } from '../character/character-axes'
import type { InspirationResultMode } from '../types/inspiration-workspace'
import { INSPIRATION_PREPARATION_LABELS, isInspirationPreparationMode, type InspirationPreparationResult } from './preparation'

export function buildInspirationMarkdownV1(input: { workTitle: string; mode: InspirationResultMode; inspiration?: string;
  preparationResult?: InspirationPreparationResult | null; multiWorldResult?: ReverseMultiWorldResult | null; result?: ReverseResult | null }) {
  const { workTitle, mode, inspiration, preparationResult, multiWorldResult, result } = input
  const resultLabel = isInspirationPreparationMode(mode) ? INSPIRATION_PREPARATION_LABELS[mode] : '灵感反推'
  const lines: string[] = [`# ${workTitle} — ${resultLabel}结果\n`]
  if (inspiration?.trim()) lines.push(`## 原始灵感\n${inspiration}\n`)
  if (preparationResult) {
    lines.push('## 整理与判断', preparationResult.summary, '## 作者原有内容', preparationResult.authorMaterial)
    preparationResult.proposals.forEach(proposal => lines.push(`## ${proposal.title}`, proposal.content))
    if (preparationResult.openQuestions.length) lines.push('## 待决定', ...preparationResult.openQuestions)
  } else if (multiWorldResult) {
    const sc = multiWorldResult.storyCore
    lines.push('## 故事主线')
    if (sc.logline) lines.push(`- 一句话：${sc.logline}`)
    if (sc.theme) lines.push(`- 主题：${sc.theme}`)
    if (sc.centralConflict) lines.push(`- 核心冲突：${sc.centralConflict}`)
    if (sc.mainPlot) lines.push(`- 主线：${sc.mainPlot}`)
    lines.push('')
    multiWorldResult.worlds.forEach((world, index) => {
      lines.push(`## 世界 ${index + 1}：${world.name}（${world.type}）`)
      if (world.worldOrigin) lines.push(`- 世界来源：${world.worldOrigin}`)
      if (world.powerHierarchy) lines.push(`- 力量体系：${world.powerHierarchy}`)
      if (world.continentLayout) lines.push(`- 地貌分布：${world.continentLayout}`)
      if (world.historyOverview) lines.push(`- 世界历史：${world.historyOverview}`)
      if (world.factionLayout) lines.push(`- 势力分布：${world.factionLayout}`)
      if (world.entryCondition) lines.push(`- 进入条件：${world.entryCondition}`)
      if (world.powerRestriction) lines.push(`- 能力限制：${world.powerRestriction}`)
      lines.push('')
    })
    if (multiWorldResult.characters.length) {
      lines.push('## 初始角色')
      multiWorldResult.characters.forEach(character => {
        const home = character.isCrossWorld ? '跨世界' : character.homeWorld || ''
        lines.push(`- **${character.name}**（${characterAxesLabel(character)}${home ? ` · ${home}` : ''}）：${character.shortDescription}`)
      })
    }
  } else if (result) {
    const { worldview, history, storyCore } = result
    lines.push('## 世界观')
    if (worldview.worldOrigin) lines.push(`- 世界来源：${worldview.worldOrigin}`)
    if (worldview.powerHierarchy) lines.push(`- 力量体系：${worldview.powerHierarchy}`)
    if (worldview.continentLayout) lines.push(`- 地貌分布：${worldview.continentLayout}`)
    if (history.overview) lines.push(`- 世界历史：${history.overview}`)
    if (worldview.factionLayout) lines.push(`- 势力分布：${worldview.factionLayout}`)
    lines.push('\n## 故事核心')
    if (storyCore.logline) lines.push(`- 一句话：${storyCore.logline}`)
    if (storyCore.theme) lines.push(`- 主题：${storyCore.theme}`)
    if (storyCore.centralConflict) lines.push(`- 核心冲突：${storyCore.centralConflict}`)
    if (storyCore.mainPlot) lines.push(`- 主线：${storyCore.mainPlot}`)
    if (result.characters.length) {
      lines.push('\n## 初始角色')
      result.characters.forEach(character => lines.push(`- **${character.name}**（${characterAxesLabel(character)}）：${character.shortDescription}`))
    }
  }
  return { content: lines.join('\n'), filename: `${workTitle}-${resultLabel}.md` }
}
