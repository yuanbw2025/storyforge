import { getLang, type LangCode } from "../../i18n"
import { formatProjectCopyText, ProjectCopyText } from "../../i18n/project-copy-value"
/**
 * 章纲生成模式定义
 * Phase 1: 快速模式 vs 精细模式（五块型）
 */

export type GenerationMode = 'quick' | 'chunked'

/**
 * 分块配置（用于精细模式）
 */
export interface ChunkedBlockConfig {
  /** 块序号 (0-based) */
  index: number
  /** 该块章节数 */
  chapterCount: number
  /** 该块占总章数比例 */
  ratio: number
  /** 该块章节序号范围 [start, end] */
  chapterRange: [number, number]
  /** 该块的叙事侧重提示（预生成，可由5轨引擎计算） */
  narrativeFocus?: string
}

/**
 * 黄金比例分块配置（支持 3-7 块）
 */
const BLOCK_LABEL_MESSAGES: Record<`/source_${string}`, ProjectCopyText> = {
  "/source_474a74ab67144dbd496dd3dd": new ProjectCopyText("/source_474a74ab67144dbd496dd3dd", "开篇铺垫"),
  "/source_2cc769b24e214badcbbb029d": new ProjectCopyText("/source_2cc769b24e214badcbbb029d", "矛盾升级"),
  "/source_0c2553a31a3e7deea4916fe4": new ProjectCopyText("/source_0c2553a31a3e7deea4916fe4", "高潮与收尾"),
  "/source_ac44f83d91da4b3bedb4d98a": new ProjectCopyText("/source_ac44f83d91da4b3bedb4d98a", "铺垫"),
  "/source_1f4d721b635887602c2784f7": new ProjectCopyText("/source_1f4d721b635887602c2784f7", "发展"),
  "/source_faccb3e6353ce949e5648b5c": new ProjectCopyText("/source_faccb3e6353ce949e5648b5c", "高潮"),
  "/source_3615b021b8af5e8273f6515d": new ProjectCopyText("/source_3615b021b8af5e8273f6515d", "收尾"),
  "/source_cc7ba0ca8030650aa5209ee4": new ProjectCopyText("/source_cc7ba0ca8030650aa5209ee4", "高潮积累"),
  "/source_111e653aeed94597f7c99aa4": new ProjectCopyText("/source_111e653aeed94597f7c99aa4", "高潮爆发"),
  "/source_84654d4144ed8cf5e15dc0ea": new ProjectCopyText("/source_84654d4144ed8cf5e15dc0ea", "开篇"),
  "/source_0b8f1e79e9491b1004e861a4": new ProjectCopyText("/source_0b8f1e79e9491b1004e861a4", "序章"),
  "/source_4514fd2179af16cac857dd15": new ProjectCopyText("/source_4514fd2179af16cac857dd15", "转折")
}


export const BLOCK_CONFIGS: Record<number, Array<{ label: string; ratio: number }>> = {
  3: [
    { label: BLOCK_LABEL_MESSAGES["/source_474a74ab67144dbd496dd3dd"].original, ratio: 0.20 },
    { label: BLOCK_LABEL_MESSAGES["/source_2cc769b24e214badcbbb029d"].original, ratio: 0.50 },
    { label: BLOCK_LABEL_MESSAGES["/source_0c2553a31a3e7deea4916fe4"].original, ratio: 0.30 },
  ],
  4: [
    { label: BLOCK_LABEL_MESSAGES["/source_ac44f83d91da4b3bedb4d98a"].original, ratio: 0.15 },
    { label: BLOCK_LABEL_MESSAGES["/source_1f4d721b635887602c2784f7"].original, ratio: 0.30 },
    { label: BLOCK_LABEL_MESSAGES["/source_faccb3e6353ce949e5648b5c"].original, ratio: 0.35 },
    { label: BLOCK_LABEL_MESSAGES["/source_3615b021b8af5e8273f6515d"].original, ratio: 0.20 },
  ],
  5: [
    { label: BLOCK_LABEL_MESSAGES["/source_ac44f83d91da4b3bedb4d98a"].original, ratio: 0.15 },
    { label: BLOCK_LABEL_MESSAGES["/source_1f4d721b635887602c2784f7"].original, ratio: 0.25 },
    { label: BLOCK_LABEL_MESSAGES["/source_cc7ba0ca8030650aa5209ee4"].original, ratio: 0.30 },
    { label: BLOCK_LABEL_MESSAGES["/source_111e653aeed94597f7c99aa4"].original, ratio: 0.20 },
    { label: BLOCK_LABEL_MESSAGES["/source_3615b021b8af5e8273f6515d"].original, ratio: 0.10 },
  ],
  6: [
    { label: BLOCK_LABEL_MESSAGES["/source_84654d4144ed8cf5e15dc0ea"].original, ratio: 0.12 },
    { label: BLOCK_LABEL_MESSAGES["/source_ac44f83d91da4b3bedb4d98a"].original, ratio: 0.18 },
    { label: BLOCK_LABEL_MESSAGES["/source_1f4d721b635887602c2784f7"].original, ratio: 0.22 },
    { label: BLOCK_LABEL_MESSAGES["/source_cc7ba0ca8030650aa5209ee4"].original, ratio: 0.18 },
    { label: BLOCK_LABEL_MESSAGES["/source_111e653aeed94597f7c99aa4"].original, ratio: 0.20 },
    { label: BLOCK_LABEL_MESSAGES["/source_3615b021b8af5e8273f6515d"].original, ratio: 0.10 },
  ],
  7: [
    { label: BLOCK_LABEL_MESSAGES["/source_0b8f1e79e9491b1004e861a4"].original, ratio: 0.08 },
    { label: BLOCK_LABEL_MESSAGES["/source_ac44f83d91da4b3bedb4d98a"].original, ratio: 0.14 },
    { label: BLOCK_LABEL_MESSAGES["/source_1f4d721b635887602c2784f7"].original, ratio: 0.18 },
    { label: BLOCK_LABEL_MESSAGES["/source_4514fd2179af16cac857dd15"].original, ratio: 0.16 },
    { label: BLOCK_LABEL_MESSAGES["/source_cc7ba0ca8030650aa5209ee4"].original, ratio: 0.16 },
    { label: BLOCK_LABEL_MESSAGES["/source_111e653aeed94597f7c99aa4"].original, ratio: 0.18 },
    { label: BLOCK_LABEL_MESSAGES["/source_3615b021b8af5e8273f6515d"].original, ratio: 0.10 },
  ],
}

export const GOLDEN_RATIO_BLOCKS = BLOCK_CONFIGS[5]

/**
 * 精细模式配置
 */
export interface ChunkedGenerationConfig {
  /** 分块数（默认 5） */
  blockCount: number
  /** 每章目标字数 */
  wordsPerChapter: number
  /** 每块剧情走向选项数（n选一，默认 3） */
  choicesPerBlock: number
  /** 是否启用5轨叙事引擎（章内细纲） */
  enableNarrativeEngine: boolean
}

/**
 * 默认为精细模式配置
 */
export const DEFAULT_CHUNKED_CONFIG: ChunkedGenerationConfig = {
  blockCount: 5,
  wordsPerChapter: 3000,
  choicesPerBlock: 1,
  enableNarrativeEngine: false,
}

/**
 * 将总章数按黄金比例分为 N 块
 * @param totalChapters 总章数
 * @param blockCount 分块数
 * @returns 各块的章节配置
 */
export function divideChaptersIntoBlocks(
  totalChapters: number,
  blockCount: number = 5,
): ChunkedBlockConfig[] {
  if (totalChapters <= 0) return []

  const config = BLOCK_CONFIGS[blockCount] || BLOCK_CONFIGS[5]
  const ratios = config.map(b => b.ratio)
  const labels = config.map(b => b.label)
  const normalizedRatios = ratios.map(r => r / ratios.reduce((a, b) => a + b, 0))

  const blocks: ChunkedBlockConfig[] = []
  let assigned = 0
  const remainders: number[] = []

  for (let i = 0; i < blockCount; i++) {
    const exact = totalChapters * normalizedRatios[i]
    const floor = Math.floor(exact)
    blocks.push({
      index: i,
      chapterCount: floor,
      ratio: normalizedRatios[i],
      chapterRange: [0, 0],
      narrativeFocus: labels[i],
    })
    remainders.push(exact - floor)
    assigned += floor
  }

  const remaining = totalChapters - assigned
  const sortedRemainders = remainders
    .map((r, i) => ({ r, i }))
    .sort((a, b) => b.r - a.r)

  for (let i = 0; i < remaining; i++) {
    blocks[sortedRemainders[i % sortedRemainders.length].i].chapterCount++
  }

  let start = 0
  for (const block of blocks) {
    const end = start + block.chapterCount - 1
    block.chapterRange = [start, end]
    start = end + 1
  }

  return blocks
}

/**
 * 获取指定块数配置的标签列表
 */
const BLOCK_LABEL_KEYS: Record<number, readonly `/source_${string}`[]> = {"3":["/source_474a74ab67144dbd496dd3dd","/source_2cc769b24e214badcbbb029d","/source_0c2553a31a3e7deea4916fe4"],"4":["/source_ac44f83d91da4b3bedb4d98a","/source_1f4d721b635887602c2784f7","/source_faccb3e6353ce949e5648b5c","/source_3615b021b8af5e8273f6515d"],"5":["/source_ac44f83d91da4b3bedb4d98a","/source_1f4d721b635887602c2784f7","/source_cc7ba0ca8030650aa5209ee4","/source_111e653aeed94597f7c99aa4","/source_3615b021b8af5e8273f6515d"],"6":["/source_84654d4144ed8cf5e15dc0ea","/source_ac44f83d91da4b3bedb4d98a","/source_1f4d721b635887602c2784f7","/source_cc7ba0ca8030650aa5209ee4","/source_111e653aeed94597f7c99aa4","/source_3615b021b8af5e8273f6515d"],"7":["/source_0b8f1e79e9491b1004e861a4","/source_ac44f83d91da4b3bedb4d98a","/source_1f4d721b635887602c2784f7","/source_4514fd2179af16cac857dd15","/source_cc7ba0ca8030650aa5209ee4","/source_111e653aeed94597f7c99aa4","/source_3615b021b8af5e8273f6515d"]}


export function getBlockLabelMessages(blockCount: number): ProjectCopyText[] {
  return (BLOCK_LABEL_KEYS[blockCount] ?? BLOCK_LABEL_KEYS[5]).map(key => BLOCK_LABEL_MESSAGES[key])
}

export function getBlockLabels(blockCount: number, locale: LangCode = getLang()): string[] {
  return getBlockLabelMessages(blockCount).map(message => locale === "zh-CN" ? message.original : message.formatNative(locale))
}

/**
 * 生成模式的用户友好描述
 */
export const GENERATION_MODE_LABELS: Record<GenerationMode, { label: string; description: string }> = {
  quick: {
    get label() { const locale = getLang(); return formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_893819bb34b0ed4f90fecfaa", "快速生成") },
    get description() { const locale = getLang(); return formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_bf005744ae6f8d0d13e92260", "一次性生成所有章节大纲，速度快，适合快速填充或草稿创作") },
  },
  chunked: {
    get label() { const locale = getLang(); return formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_bbe5ea8e6d117e790f0224e2", "精细生成") },
    get description() { const locale = getLang(); return formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_24d017cdd67452fb476d85a4", "分块生成 + 剧情走向选择，质量高，适合正式创作") },
  },
}
