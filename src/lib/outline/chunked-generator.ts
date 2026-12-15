import { ProjectCopyText, type ProjectCopyFragment } from "../../i18n/project-copy-value"
import { prepareOutlineRequestLocaleV1 } from "../../i18n/outline-request"
import { getLang, type LangCode } from "../../i18n"
import { formatProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
/**
 * 分块章纲生成器 — Phase 2
 *
 * 将一卷分为 N 块，按黄金比例分配章数。
 * 采用迭代式交互：每次生成一个剧情走向方案，用户可收藏/重生成/选定。
 * 5轨引擎仅在生成章节细纲时使用，不在走向规划阶段使用。
 */
import type { ChatMessage } from '../types'
import { executeRegisteredAIEntryV1 } from '../agent/formal-ai-entry'
import type { AIRequestConfigResolution } from '../ai/client'
import { parseChapterOutlineOutput, type ParsedChapter } from '../ai/parse-outline-output'
import { useAIConfigStore } from '../../stores/ai-config'
import { divideChaptersIntoBlocks, getBlockLabels, getBlockLabelMessages, type ChunkedGenerationConfig } from './generation-modes'
import { NarrativeEngine, type ChapterFocus } from './narrative-engine'
import {
  type DirectionTemplate,
  parseDirectionTemplate,
  DIRECTION_TEMPLATE_PROMPT,
} from './direction-template'

export interface StoryArcCompliance {
  score: number | null             // 0-100, 故事线符合度评分
  coveredEvents: string[]          // 已覆盖的关键事件
  missingEvents: string[]          // 缺失的关键事件
  suggestions: string[]            // AI 建议添加的内容
  storyArcStage?: string           // 对应的故事线阶段名称
}

export interface BlockChoice {
  id: string
  title: string
  description: string
  template: DirectionTemplate
  focus: ChapterFocus
  storyArcCompliance?: StoryArcCompliance  // 故事线符合度
}

export interface BlockGenerationResult {
  blockIndex: number
  blockLabel: string
  chapterRange: [number, number]
  chapters: ParsedChapter[]
  selectedChoiceId?: string
  selectedChoice?: BlockChoice
}

export interface ChunkedGenerationProgress {
  currentBlockIndex: number
  totalBlocks: number
  currentBlockLabel: string
  stage: string | ProjectCopyFragment
  waitingForChoice: boolean
  choices?: BlockChoice[]
}

export interface ChunkedGenerationResult {
  blockCount?: number
  blocks: BlockGenerationResult[]
  totalChapters: number
  cancelled: boolean
  elapsed: number
}

export type ChoiceAction =
  | { type: 'accept'; choiceId: string }
  | { type: 'regenerate'; choiceId?: string }
  | { type: 'favorite'; choiceId: string; isFavorite: boolean }
  | { type: 'cancel' }

export interface ChunkedGenerationOptions {
  instructionLocale?: LangCode
  projectId?: number
  volumeId: number
  volumeTitle: string
  volumeSummary: string
  worldContext: string
  characterContext: string
  worldRulesContext: string
  storyArcContext?: string  // 故事线上下文（新增）
  storyArcStage?: string   // 当前块对应的故事线阶段（新增）
  previousVolumeSummary?: string
  userHint?: string
  config: ChunkedGenerationConfig
  totalChapters: number
  onProgress?: (progress: ChunkedGenerationProgress) => void
  onChoiceNeeded?: (
    currentChoice: BlockChoice | null,
    favoriteChoices: BlockChoice[],
    regenerate: () => Promise<BlockChoice>,
  ) => Promise<{ action: 'accept'; choiceId: string } | { action: 'cancel' }>
  signal?: AbortSignal
  resume?: { blocks: BlockGenerationResult[]; choices?: BlockChoice[]; selectedChoiceId?: string }
  onCheckpoint?: (value: { blocks: BlockGenerationResult[]; choices: BlockChoice[]; selectedChoiceId?: string; phase: 'direction' | 'choice' | 'chapters' | 'ready' }) => Promise<void>
  runChapterModel?: (messages: ChatMessage[], blockIndex: number) => Promise<string>
  beforeDirectionDispatch?: () => Promise<void>
  model?: AIRequestConfigResolution
  stopAfterBlock?: boolean
}

export async function generateSingleDirection(
  options: ChunkedGenerationOptions,
  blockIndex: number,
  blockLabel: string,
  chapterRange: [number, number],
  engine: NarrativeEngine,
  choiceIndex: number = 0,
  variationHint?: string,
): Promise<BlockChoice> {
  const locale = options.instructionLocale ?? getLang()
  await prepareOutlineRequestLocaleV1(locale)
  const blockCount = chapterRange[1] - chapterRange[0] + 1

  const blockPrompt = DIRECTION_TEMPLATE_PROMPT(
    blockIndex,
    blockLabel,
    chapterRange,
    blockCount,
    undefined, locale,
  )

  const variationPrompt = variationHint
    ? ((sfP0) => formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_5ff79e073b8277af210995c3", `\n\n【重要】${sfP0}\n`, {p0: sfP0}))(`${(variationHint)}`)
    : ''

  const messages: ChatMessage[] = [
    {
      role: 'system',
      content: ((sfP0, sfP1, sfP2, sfP3, sfP4, sfP5, sfP6) => formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_c61873978ac3ac7f8f9b6822", `你是一位专业的小说结构师。请基于以下信息为「${sfP0}」设计一个剧情走向方案。

${sfP1}

卷大纲：${sfP2}

世界观：${sfP3}

角色：${sfP4}

世界规则：${sfP5}

${sfP6}`, {p0: sfP0, p1: sfP1, p2: sfP2, p3: sfP3, p4: sfP4, p5: sfP5, p6: sfP6}))(`${(options.volumeTitle)}`, `${(options.storyArcContext
  ? ((sfP0, sfP1) => formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_ab62f1afa7f13557ce0e9002", `【必须遵守的故事线框架】\n${sfP0}\n${sfP1}`, {p0: sfP0, p1: sfP1}))(`${(options.storyArcContext)}`, `${(options.storyArcStage ? ((sfP0) => formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_aee88d48c34c077a5e74e594", `\n【当前块对应阶段】${sfP0}\n你必须在这个框架内设计剧情，建议包含该阶段的关键事件。`, {p0: sfP0}))(`${(options.storyArcStage)}`) : formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_60db1e8fcf49d1b734601355", '\n你必须在这个框架内设计剧情。'))}`)
  : formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_9e2830acd945034b1190a0d7", '⚠️ 没有预设的故事线框架，你可以自由设计剧情走向。'))}`, `${(options.volumeSummary)}`, `${(options.worldContext)}`, `${(options.characterContext)}`, `${(options.worldRulesContext)}`, `${(options.storyArcContext ? formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_dd006229edde82909b6e0795", '重要：你可以返回一个可选的 JSON 对象放在响应末尾，包含 "compliance" 字段（对象，含 "score"(0-100)、"coveredEvents"(数组)、"missingEvents"(数组)、"suggestions"(数组)）和 "storyArcStage"(字符串)，用于说明你的方案与故事线的符合程度。JSON 格式：{"compliance": {...}, "storyArcStage": "..."}') : '')}`),
    },
    ...(options.previousVolumeSummary
      ? [{ role: 'user' as const, content: ((sfP0) => formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_6fcd29790af4e2c350f16549", `前一卷概要：${sfP0}`, {p0: sfP0}))(`${(options.previousVolumeSummary)}`) }]
      : []),
    {
      role: 'user',
      content: `${options.userHint ? ((sfP0) => formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_d5deada9bead8c8328851294", `补充说明：${sfP0}\n\n`, {p0: sfP0}))(`${(options.userHint)}`) : ''}${variationPrompt}${blockPrompt}`,
    },
  ]

  const config = options.model?.config ?? useAIConfigStore.getState().config
    const rawOutput = await executeRegisteredAIEntryV1('outline.chunked.generate', messages, config, {
      category: 'outline.chunked-direction',
      projectId: options.projectId,
      transportRetryPolicy: options.model ? 'none' : undefined,
    }, options.signal, options.beforeDirectionDispatch && { beforeModelDispatch: options.beforeDirectionDispatch }, undefined, options.model)

    const template = parseDirectionTemplate(rawOutput, locale)
    const title = template.title || ((sfP0) => formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_f7cf5b5000350c40ede5411d", `方案 ${sfP0}`, {p0: sfP0}))(`${(choiceIndex + 1)}`)

    const focus = engine.calculateChapterFocus(
      chapterRange[0] + Math.floor(blockCount / 2),
      options.totalChapters,
    )

    // Use AI's self-assessed tension if available, otherwise fall back to engine calculation
    const aiTension = template.tension > 0 ? template.tension : focus.targetTension
    const finalFocus: ChapterFocus = {
      ...focus,
      targetTension: Math.round(aiTension * 10) / 10,
    }

    // 解析故事线符合度（如果有故事线约束）
    let storyArcCompliance: StoryArcCompliance | undefined
    if (options.storyArcContext) {
      storyArcCompliance = parseStoryArcCompliance(rawOutput, options.storyArcStage, locale)
    }

    return {
      id: `choice-${blockIndex}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title,
      description: rawOutput,
      template,
      focus: finalFocus,
      storyArcCompliance,
    }

}

export async function regenerateDirection(
  options: ChunkedGenerationOptions,
  blockIndex: number,
  blockLabel: string,
  chapterRange: [number, number],
  engine: NarrativeEngine,
  previousChoices: BlockChoice[] = [],
): Promise<BlockChoice> {
  const locale = options.instructionLocale ?? getLang()
  options = { ...options, instructionLocale: locale }
  await prepareOutlineRequestLocaleV1(locale)
  const variationStrategies = [
    formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_c6674213de6df3586676a7df", '请提供一个与之前完全不同的剧情走向方案，采用截然不同的核心冲突和叙事角度'),
    formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_4df17dc1991f5f8c807dd769", '请换一个思路，聚焦于不同角色的视角和成长轨迹，形成全新的剧情脉络'),
    formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_6a131a764137c0a1bba554da", '请重新构思，改变关键事件的排列顺序和侧重点，创造意料之外的转折'),
    formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_89f7df2ebc3cfe1cada84fea", '请尝试另一种风格，加强或减弱某类叙事张力（如悬疑、情感、冲突），探索不同的情感基调'),
    formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_197a57103d038e89a53a5937", '请突破常规思维，引入一个全新的关键变量或转折点，使整体走向产生质的变化'),
  ]

  const strategyIndex = previousChoices.length % variationStrategies.length
  const variationHint = variationStrategies[strategyIndex]

  if (previousChoices.length > 0) {
    const previousTitles = previousChoices.map(c => c.title).join('、')
    return generateSingleDirection(
      options,
      blockIndex,
      blockLabel,
      chapterRange,
      engine,
      previousChoices.length,
      ((sfP0, sfP1) => formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_4d884b19b4755357781116ea", `${sfP0}\n\n已生成的方案：${sfP1}。请确保新方案与以上所有方案在核心思路上有显著差异。`, {p0: sfP0, p1: sfP1}))(`${(variationHint)}`, `${(previousTitles)}`),
    )
  }

  return generateSingleDirection(
    options,
    blockIndex,
    blockLabel,
    chapterRange,
    engine,
    0,
    variationHint,
  )
}

export async function runChunkedOutlineGeneration(
  options: ChunkedGenerationOptions,
): Promise<ChunkedGenerationResult> {
  const locale = options.instructionLocale ?? getLang()
  options = { ...options, instructionLocale: locale }
  await prepareOutlineRequestLocaleV1(locale)
  const { config } = options
  const engine = new NarrativeEngine(locale)
  const blocks = divideChaptersIntoBlocks(options.totalChapters, config.blockCount)
  const startTime = Date.now()
  const results: BlockGenerationResult[] = [...(options.resume?.blocks ?? [])]

  const blockLabels = getBlockLabels(config.blockCount, locale)

  const nextBlockIndex = (results[results.length - 1]?.blockIndex ?? -1) + 1
  for (let i = nextBlockIndex; i < blocks.length; i++) {
    if (blocks[i].chapterCount === 0) continue
    if (options.signal?.aborted) {
      return {
        blockCount: config.blockCount, blocks: results,
        totalChapters: results.reduce((s, b) => s + b.chapters.length, 0),
        cancelled: true,
        elapsed: Date.now() - startTime
      }
    }

    const block = blocks[i]
    const blockLabel = blockLabels[i] || ((sfP0) => formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_150986f017fde87d50aa1861", `第${sfP0}块`, {p0: sfP0}))(`${(i + 1)}`)

    options.onProgress?.({
      currentBlockIndex: i,
      totalBlocks: blocks.length,
      currentBlockLabel: blockLabel,
      stage: ((sfP0) => new ProjectCopyText("/source_c0d405a565c36b2175a684d7", `正在为「${sfP0}」生成剧情走向...`, {p0: sfP0}))(getBlockLabelMessages(config.blockCount)[i]),
      waitingForChoice: false,
    })

    const restored = i === nextBlockIndex ? options.resume : undefined
    const allChoices = [...(restored?.choices ?? [])]
    if (!allChoices.length) {
      await options.onCheckpoint?.({ blocks: results, choices: [], phase: 'direction' })
      allChoices.push(await generateSingleDirection(options, i, blockLabel, block.chapterRange, engine))
    }
    let currentChoice = allChoices[0]
    const favoriteChoices: BlockChoice[] = allChoices.slice(1)
    let selectedChoice: BlockChoice | null = allChoices.find(c => c.id === restored?.selectedChoiceId) ?? null

    while (!selectedChoice && !options.signal?.aborted) {
      await options.onCheckpoint?.({ blocks: results, choices: allChoices, phase: 'choice' })
      options.onProgress?.({
        currentBlockIndex: i,
        totalBlocks: blocks.length,
        currentBlockLabel: blockLabel,
        stage: ((sfP0) => new ProjectCopyText("/source_d4562597540ac034c31a5bfb", `请审阅「${sfP0}」的剧情走向（可收藏或重新生成）`, {p0: sfP0}))(getBlockLabelMessages(config.blockCount)[i]),
        waitingForChoice: true,
        choices: [currentChoice, ...favoriteChoices],
      })

      if (options.onChoiceNeeded) {
        const result = await options.onChoiceNeeded(
          currentChoice,
          favoriteChoices,
          async () => {
            const allPreviousChoices = [currentChoice, ...favoriteChoices]
            const newChoice = await regenerateDirection(
              options, i, blockLabel, block.chapterRange, engine,
              allPreviousChoices,
            )
            favoriteChoices.push(currentChoice)
            allChoices.unshift(newChoice)
            currentChoice = newChoice
            await options.onCheckpoint?.({ blocks: results, choices: allChoices, phase: 'choice' })
            return newChoice
          },
        )

        if (result.action === 'accept') {
          selectedChoice = allChoices.find(c => c.id === result.choiceId) ?? null
          if (!selectedChoice) throw new SfProjectCopyError("/source_fddef0b5479cd62a1af7002e", '所选剧情走向已失效，请重新选择。')
        } else if (result.action === 'cancel') {
          return {
            blockCount: config.blockCount, blocks: results,
            totalChapters: results.reduce((s, b) => s + b.chapters.length, 0),
            cancelled: true,
            elapsed: Date.now() - startTime,
          }
        }
      } else {
        selectedChoice = currentChoice
      }
    }

    if (options.signal?.aborted || !selectedChoice) {
      return {
        blockCount: config.blockCount, blocks: results,
        totalChapters: results.reduce((s, b) => s + b.chapters.length, 0),
        cancelled: true,
        elapsed: Date.now() - startTime,
      }
    }

    options.onProgress?.({
      currentBlockIndex: i,
      totalBlocks: blocks.length,
      currentBlockLabel: blockLabel,
      stage: ((sfP0, sfP1) => new ProjectCopyText("/source_5673d5e10131f7f641c388a5", `正在生成「${sfP0}」的 ${sfP1} 章内容...`, {p0: sfP0, p1: sfP1}))(getBlockLabelMessages(config.blockCount)[i], `${(block.chapterCount)}`),
      waitingForChoice: false,
    })

    await options.onCheckpoint?.({ blocks: results, choices: allChoices, selectedChoiceId: selectedChoice.id, phase: 'chapters' })
    const chapters = await generateBlockChapters(options, i, block.chapterRange, selectedChoice, engine)

    results.push({
      blockIndex: i,
      blockLabel,
      chapterRange: block.chapterRange,
      chapters,
      selectedChoiceId: selectedChoice.id,
      selectedChoice,
    })
    await options.onCheckpoint?.({ blocks: results, choices: [], phase: 'ready' })
    if (options.stopAfterBlock) break
  }

  const totalChapters = results.reduce((sum, block) => sum + block.chapters.length, 0)
  return {
    blockCount: config.blockCount, blocks: results,
    totalChapters,
    cancelled: totalChapters !== options.totalChapters,
    elapsed: Date.now() - startTime,
  }
}

async function generateBlockChapters(
  options: ChunkedGenerationOptions,
  blockIndex: number,
  chapterRange: [number, number],
  choice: BlockChoice,
  engine: NarrativeEngine,
): Promise<ParsedChapter[]> {
  const locale = options.instructionLocale ?? getLang()
  const chapterCount = chapterRange[1] - chapterRange[0] + 1

  const systemPrompt = ((sfP0, sfP1, sfP2, sfP3, sfP4) => formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_da436c34cada8a27d7dd693b", `每章计划承载约 ${sfP0} 字正文，请据此安排事件密度。\n作者补充要求：${sfP1}\n你是一位专业的小说章节大纲撰写者。请基于以下信息为「${sfP2}」的第 ${sfP3}-${sfP4} 章生成详细的章节大纲。`, {p0: sfP0, p1: sfP1, p2: sfP2, p3: sfP3, p4: sfP4}))(`${(options.config.wordsPerChapter)}`, `${(options.userHint || formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_08f309ffd39b5fd5c7a8fb43", '无'))}`, `${(options.volumeTitle)}`, `${(chapterRange[0] + 1)}`, `${(chapterRange[1] + 1)}`)

  const choiceContext = formatDirectionTemplate(choice.template, choice.description, locale)

  const narrativeHint = options.config.enableNarrativeEngine
    ? choice.focus.promptHint
    : ''

  const messages: ChatMessage[] = [
    {
      role: 'system',
      content: systemPrompt,
    },
    ...(options.previousVolumeSummary
      ? [{ role: 'user' as const, content: ((sfP0) => formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_6fcd29790af4e2c350f16549", `前一卷概要：${sfP0}`, {p0: sfP0}))(`${(options.previousVolumeSummary)}`) }]
      : []),
    {
      role: 'user',
      content: ((sfP0, sfP1, sfP2, sfP3, sfP4, sfP5, sfP6, sfP7, sfP8, sfP9) => formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_9ea9abf7add99e336d44cbbb", `卷大纲：${sfP0}\n\n世界观：${sfP1}\n\n角色：${sfP2}\n\n世界规则：${sfP3}\n\n${sfP4}${sfP5}选定的剧情走向方案：\n${sfP6}\n\n请严格按照以上走向方案，为第 ${sfP7}-${sfP8} 章生成 ${sfP9} 章的详细大纲。严格只返回 JSON 数组，每项包含 title（章节标题）、summary（章节内容摘要），不得附加解释。`, {p0: sfP0, p1: sfP1, p2: sfP2, p3: sfP3, p4: sfP4, p5: sfP5, p6: sfP6, p7: sfP7, p8: sfP8, p9: sfP9}))(`${(options.volumeSummary)}`, `${(options.worldContext)}`, `${(options.characterContext)}`, `${(options.worldRulesContext)}`, `${(narrativeHint)}`, `${(narrativeHint ? '\n\n' : '')}`, `${(choiceContext)}`, `${(chapterRange[0] + 1)}`, `${(chapterRange[1] + 1)}`, `${(chapterCount)}`),
    },
  ]

  const config = useAIConfigStore.getState().config
    const rawOutput = options.runChapterModel ? await options.runChapterModel(messages, blockIndex) : await executeRegisteredAIEntryV1('outline.chunked.generate', messages, config, {
      category: 'outline.chunked-chapters',
      projectId: options.projectId,
    }, options.signal)

    const parsed = parseChapterOutlineOutput(rawOutput, locale)
    if (parsed.length !== chapterCount) throw ((sfErrorP0, sfErrorP1) => new SfProjectCopyError("/source_c21721366fea7422108ab04c", `本块需要 ${sfErrorP0} 章，实际解析到 ${sfErrorP1} 章，未进入下一块。`, {p0: sfErrorP0, p1: sfErrorP1}))(`${(chapterCount)}`, `${(parsed.length)}`)

    if (options.config.enableNarrativeEngine && parsed.length > 0) {
      const hasReveal = parsed.some(ch => /揭秘|发现|真相/.test(ch.summary))
      const hasDevelopment = parsed.some(ch => /成长|转变|领悟/.test(ch.summary))
      engine.commitFeedback({
        isMajorReveal: hasReveal,
        characterDevelopment: hasDevelopment,
      })
    }

    return parsed

}

function formatDirectionTemplate(template: DirectionTemplate, rawDescription: string, locale: LangCode = getLang()): string {
  const parts: string[] = []

  if (template.title && template.title !== rawDescription) {
    parts.push(((sfP0) => formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_89d3d6cfbdf77121198f23ae", `方案标题：《${sfP0}》`, {p0: sfP0}))(`${(template.title)}`))
  }
  if (template.coreConflict) {
    parts.push(((sfP0) => formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_8c0f2b77fadd55015cb6115d", `核心冲突：${sfP0}`, {p0: sfP0}))(`${(template.coreConflict)}`))
  }
  if (template.characterChange) {
    parts.push(((sfP0) => formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_42070670bda2dd2127463397", `角色关系变化：${sfP0}`, {p0: sfP0}))(`${(template.characterChange)}`))
  }
  if (template.keyEvents.length > 0) {
    parts.push(((sfP0) => formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_5a6254fe2060ef0c232633c7", `关键事件序列：\n${sfP0}`, {p0: sfP0}))(`${(template.keyEvents.map((e, i) => `${i + 1}. ${e}`).join('\n'))}`))
  }
  if (template.mainNarrativeTrack) {
    parts.push(((sfP0) => formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_515da320bc918e88cb0597a7", `主叙事侧重：${sfP0}`, {p0: sfP0}))(`${(template.mainNarrativeTrack)}`))
  }
  if (template.tension > 0) {
    parts.push(((sfP0) => formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_41c00541e5079b1536c41e41", `目标张力：${sfP0}/10`, {p0: sfP0}))(`${(template.tension)}`))
  }

  if (parts.length === 0) {
    return rawDescription
  }

  return parts.join('\n')
}

/**
 * 解析 AI 返回的故事线符合度信息
 */
function parseStoryArcCompliance(rawOutput: string, expectedStage?: string, locale: LangCode = getLang()): StoryArcCompliance {
  // 尝试找到 JSON 部分
  const jsonMatch = rawOutput.match(/\{[\s\S]*?"compliance"[\s\S]*?\}/)
  if (!jsonMatch) {
    // 如果没有找到 JSON，返回一个默认值
    return {
      score: null,
      coveredEvents: [],
      missingEvents: [],
      suggestions: [formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_41b0072491c5a5152fe04db8", 'AI 未返回符合度评估，建议人工检查')],
      storyArcStage: expectedStage,
    }
  }

  try {
    const jsonStr = jsonMatch[0]
    const parsed = JSON.parse(jsonStr)

    const compliance = parsed.compliance || {}
    return {
      score: typeof compliance.score === 'number' && Number.isFinite(compliance.score) ? Math.min(100, Math.max(0, compliance.score)) : null,
      coveredEvents: compliance.coveredEvents || [],
      missingEvents: compliance.missingEvents || [],
      suggestions: compliance.suggestions || [],
      storyArcStage: parsed.storyArcStage || expectedStage,
    }
  } catch {
    // JSON 解析失败，返回默认值
    return {
      score: null,
      coveredEvents: [],
      missingEvents: [],
      suggestions: [formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_5c1c2278a3c97e4be0dfb43d", 'AI 返回格式异常，建议人工检查')],
      storyArcStage: expectedStage,
    }
  }
}
