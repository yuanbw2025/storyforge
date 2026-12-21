import { formatProjectCopyText } from '../../i18n/project-copy-value'
import type { LangCode } from '../../i18n/catalog'
import { outlineOutputLexiconV1, type OutlineOutputLexiconV1 } from '../../i18n/outline-output-parser'
/**
 * 解析 AI 生成的大纲文本，提取结构化卷/章节数据
 *
 * Phase 30.4: JSON 优先解析
 * HARNESS-11：模型输出只做确定性解析。解析失败由生成 gate 阻断，禁止在
 * 解析器内部隐藏发起第二次模型调用。
 */
import { wholeJSONContainerTextV1 } from './whole-json-container'

export interface ParsedVolume {
  title: string
  summary: string
}

export interface ParsedChapter {
  title: string
  summary: string
}

// ── JSON 提取 ──

/** null means ordinary Markdown, [] means structured output must be blocked.
 * Never reinterpret malformed JSON as headings, coerce fields, or salvage a
 * subset of an invalid array. The original response stays in the durable run. */
function parseJSONOutline(text: string, locale?: LangCode): ParsedVolume[] | null {
  try {
    const parsed: unknown = JSON.parse(wholeJSONContainerTextV1(text, formatProjectCopyText(locale, '/source_f8ce4ae7d5359104e7754dca', '大纲候选')))
    if (!Array.isArray(parsed)) return []
    const result: ParsedVolume[] = []
    for (const item of parsed) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return []
      const obj = item as Record<string, unknown>
      if (typeof obj.title !== 'string' || !obj.title.trim()) return []
      if (obj.summary !== undefined && typeof obj.summary !== 'string') return []
      result.push({ title: obj.title.trim(), summary: (obj.summary ?? '').trim() })
    }
    return result
  } catch {
    // Include JSON embedded after an explanation, without confusing a genuine
    // Markdown summary such as [系统提示] with a JSON array of objects.
    if (/^\s*[[{]/.test(text) || /```/.test(text)
      || /(?:^|\n)\s*(?:\[\s*\{|\{\s*")/.test(text)) return []
    return null
  }
}

// ── 工具函数 ──

/** 去除 markdown 格式：**bold**、##标题、*italic*、【】等 */
function stripMarkdown(s: string): string {
  return s
    .replace(/^\s*#+\s*/, '')       // ## 标题
    .replace(/\*\*(.+?)\*\*/g, '$1') // **bold**
    .replace(/\*(.+?)\*/g, '$1')     // *italic*
    .replace(/【(.+?)】/g, '$1')     // 【中括号】
    .replace(/^---+\s*$/, '')        // --- 分割线
    .trim()
}

/** 判断一行是否是 AI 开场白/结尾套话 */
function isPreambleOrClosing(line: string, locale?: LangCode): boolean {
  const trimmed = line.trim()
  if (trimmed.length === 0) return true
  if (trimmed === '---') return true

  // 开场白模式
  const preamblePatterns = [
    /^好的[，,。！!]/,
    /^以下是/,
    /^根据你/,
    /^根据您/,
    /^基于你/,
    /^基于您/,
    /^下面是/,
    /^这是一份/,
    /^我[将会来]为你/,
    /^我为你/,
    /^我将根据/,
    /^我来为你/,
  ]
  // 结尾套话
  const closingPatterns = [
    /^以上是/,
    /^以上就是/,
    /^希望这/,
    /^希望以上/,
    /^如果你需要/,
    /^如需调整/,
    /^如需修改/,
    /^需要我进一步/,
    /^是否需要/,
  ]

  for (const p of [...preamblePatterns, ...closingPatterns]) {
    if (p.test(trimmed)) return true
  }
  const rules = foreignOutlineRules(locale)
  return !!rules && rules.preamble.test(normalizeRuleText(trimmed))
}

/** 判断一行是否是非大纲的段落标题（世界观、故事核心等） */
function isNonOutlineHeading(line: string, locale?: LangCode): boolean {
  const stripped = stripMarkdown(line)
  const nonOutlinePatterns = [
    /^小说名称/,
    /^小说类型/,
    /^目标字数/,
    /^建议卷数/,
    /^世界观设定/,
    /^世界观[：:]/,
    /^故事核心/,
    /^故事背景/,
    /^核心冲突/,
    /^主题[：:]/,
    /^卷级大纲[：:]/,
    /^章节大纲[：:]/,
    /^人物设定/,
    /^角色设定/,
    /^写作说明/,
    /^注[：:]/,
    /^备注/,
  ]
  for (const p of nonOutlinePatterns) {
    if (p.test(stripped)) return true
  }
  const rules = foreignOutlineRules(locale)
  return !!rules && rules.metadata.test(normalizeRuleText(stripped))
}


const outlineRuleCache = new Map<LangCode, {
  lexicon: OutlineOutputLexiconV1; preamble: RegExp; metadata: RegExp; characters: RegExp; summary: RegExp; volume: RegExp; chapter: RegExp
}>()
const escapeRuleText = (text: string) => Array.from(text, char =>
  '.*+?^${}()|[]'.includes(char) || char.charCodeAt(0) === 92 ? String.fromCharCode(92) + char : char).join('')
const normalizeRuleText = (text: string) => text.replace(/[’‘]/g, "'")
function foreignOutlineRules(locale?: LangCode) {
  if (locale === undefined || locale === 'zh-CN') return undefined
  const cached = outlineRuleCache.get(locale)
  if (cached) return cached
  const lexicon = outlineOutputLexiconV1(locale)
  const alternatives = (words: readonly string[]) => [...new Set(words.map(normalizeRuleText))]
    .sort((a, b) => b.length - a.length).map(escapeRuleText).join('|')
  const header = (words: readonly string[]) => new RegExp('^(?:\\d+[.)、]\\s*)?(?:' + alternatives(words)
    + ')\\s*(\\d+|[IVXLCDM]+)(?=\\s|[:：—–-]|$)[\\s:：—–-]*(.*)$', 'iu')
  const rules = {
    lexicon,
    preamble: new RegExp('^(?:' + alternatives([...lexicon.preamble, ...lexicon.closing]) + ')(?=\\s|[,.:!?…]|$)', 'iu'),
    metadata: new RegExp('^(?:' + alternatives(lexicon.metadata) + ')\\s*(?:[:：]|$)', 'iu'),
    characters: new RegExp('^(?:' + alternatives(lexicon.characters) + ')\\s*[:：]', 'iu'),
    summary: new RegExp('^(?:' + alternatives(lexicon.summary) + ')\\s*[:：]\\s*', 'iu'),
    volume: header(lexicon.volume), chapter: header(lexicon.chapter),
  }
  outlineRuleCache.set(locale, rules)
  return rules
}
function foreignOutlineHeading(line: string, kind: 'volume' | 'chapter', locale?: LangCode) {
  const stripped = stripMarkdown(line), match = foreignOutlineRules(locale)?.[kind].exec(normalizeRuleText(stripped))
  return match ? { number: match[1], restTitle: stripMarkdown(match[2]), originalTitle: stripped.replace(/^\d+[.)、]\s*/, '') } : null
}
function stripForeignSummaryLabel(line: string, locale?: LangCode): string {
  const pattern = foreignOutlineRules(locale)?.summary, match = pattern?.exec(normalizeRuleText(line))
  return match ? line.slice(match[0].length) : line
}

/** 中文数字→阿拉伯数字 */
function chineseToNum(cn: string): string {
  const map: Record<string, string> = {
    '零': '0', '一': '1', '二': '2', '三': '3', '四': '4',
    '五': '5', '六': '6', '七': '7', '八': '8', '九': '9', '十': '10',
  }
  // 简单映射：一 → 1, 十二 → 12
  if (/^\d+$/.test(cn)) return cn
  if (map[cn]) return map[cn]
  // 十X 或 X十Y
  if (cn.startsWith('十')) {
    return `1${map[cn[1]] || '0'}`
  }
  if (cn.includes('十')) {
    const [a, b] = cn.split('十')
    return `${map[a] || ''}${map[b] || '0'}`
  }
  return cn
}

// ── 卷级大纲解析 ──

/** 匹配卷标题行，返回 { volNum, restTitle } 或 null */
function matchVolumeTitle(line: string, locale?: LangCode): { volNum: string; restTitle: string; originalTitle?: string } | null {
  const stripped = stripMarkdown(line)

  // 格式1: 第X卷：标题 / 第X卷 标题
  const m1 = stripped.match(
    /^(?:\d+[.)、]\s*)?第([零一二三四五六七八九十百\d]+)卷[：:：\s—-]*(.*)/
  )
  if (m1) {
    return { volNum: chineseToNum(m1[1]), restTitle: stripMarkdown(m1[2]) }
  }

  // 格式2: 卷X：标题
  const m2 = stripped.match(
    /^(?:\d+[.)、]\s*)?卷([零一二三四五六七八九十百\d]+)[：:：\s—-]*(.*)/
  )
  if (m2) {
    return { volNum: chineseToNum(m2[1]), restTitle: stripMarkdown(m2[2]) }
  }

  const foreign = foreignOutlineHeading(line, 'volume', locale)
  return foreign ? {volNum: foreign.number, restTitle: foreign.restTitle, originalTitle: foreign.originalTitle} : null
}

/**
 * 解析卷级大纲文本
 *
 * Phase 30.4: JSON 优先 → 正则降级
 */
export function parseVolumeOutlineOutput(text: string, locale?: LangCode): ParsedVolume[] {
  const structured = parseJSONOutline(text, locale)
  if (structured !== null) return structured

  // 降级：正则解析
  const volumes: ParsedVolume[] = []
  const lines = text.split('\n')

  let currentVol: { title: string; summaryLines: string[] } | null = null

  const flushVol = () => {
    if (currentVol) {
      const summary = currentVol.summaryLines
        .map(l => stripForeignSummaryLabel(stripMarkdown(l)
          .replace(/^[-*•]\s*/, '')
          .replace(/^(?:情节摘要|情节概要|摘要|内容简介|故事摘要|概述|简介)[：:：]\s*/i, '')
          .trim(), locale)
        )
        .filter(l => l.length > 0 && !isPreambleOrClosing(l, locale) && !isNonOutlineHeading(l, locale))
        .join(locale && locale !== 'zh-CN' ? ' ' : '')
      volumes.push({ title: currentVol.title, summary })
      currentVol = null
    }
  }

  for (const line of lines) {
    // 跳过 AI 套话
    if (isPreambleOrClosing(line, locale)) {
      // 但如果已经在收集某个卷的摘要，空行可以忽略但不 flush
      continue
    }

    // 跳过非大纲标题（"世界观设定"等）
    if (isNonOutlineHeading(line, locale)) {
      // 遇到非大纲标题，结束当前卷摘要收集
      flushVol()
      continue
    }

    // 尝试匹配卷标题
    const vol = matchVolumeTitle(line, locale)
    if (vol) {
      flushVol()
      const title = vol.originalTitle ?? (vol.restTitle
        ? `第${vol.volNum}卷：${vol.restTitle}`
        : `第${vol.volNum}卷`)
      currentVol = { title, summaryLines: [] }
      continue
    }

    // 如果在某个卷内，收集摘要行
    if (currentVol) {
      const stripped = line.trim()
      // 遇到"第X章"开头说明进入了章节区域，停止收集卷摘要
      if (matchChapterTitle(stripped, locale)) {
        flushVol()
        continue
      }
      if (stripped.length > 0) {
        currentVol.summaryLines.push(stripped)
      }
    }
  }

  flushVol()
  return volumes
}

// ── 章节大纲解析 ──

/** 匹配章节标题行 */
function matchChapterTitle(line: string, locale?: LangCode): { chNum: string; restTitle: string; originalTitle?: string } | null {
  const stripped = stripMarkdown(line)

  // 格式1: 第X章：标题
  const m1 = stripped.match(
    /^(?:\d+[.)、]\s*)?第([零一二三四五六七八九十百\d]+)章[：:：\s—-]*(.*)/
  )
  if (m1) {
    return { chNum: chineseToNum(m1[1]), restTitle: stripMarkdown(m1[2]) }
  }

  // 格式2: 章X：标题 / 章：标题
  const m2 = stripped.match(
    /^章([零一二三四五六七八九十百\d]*)[：:：\s—-]+(.*)/
  )
  if (m2) {
    return { chNum: m2[1] ? chineseToNum(m2[1]) : '', restTitle: stripMarkdown(m2[2]) }
  }

  const foreign = foreignOutlineHeading(line, 'chapter', locale)
  return foreign ? {chNum: foreign.number, restTitle: foreign.restTitle, originalTitle: foreign.originalTitle} : null
}

/**
 * 解析章节大纲文本
 *
 * Phase 30.4: JSON 优先 → 正则降级
 * 正则支持格式：第X章、## 第X章、**第X章**、数字序号
 */
export function parseChapterOutlineOutput(text: string, locale?: LangCode): ParsedChapter[] {
  const structured = parseJSONOutline(text, locale)
  if (structured !== null) return structured

  // 降级：正则解析
  const chapters: ParsedChapter[] = []
  const lines = text.split('\n')

  let currentCh: { title: string; summaryLines: string[] } | null = null
  let autoChapterNum = 0
  let numberedHeadings = false

  const flushCh = () => {
    if (currentCh) {
      const summary = currentCh.summaryLines
        .map(l => stripForeignSummaryLabel(stripMarkdown(l)
          .replace(/^[-*•]\s*/, '')
          .replace(/^(?:情节摘要|情节概要|摘要|内容简介|一句话概要)[：:：]\s*/i, '')
          .trim(), locale)
        )
        .filter(l => {
          if (l.length === 0) return false
          if (isPreambleOrClosing(l, locale)) return false
          // 过滤掉"涉及角色"之类的附属信息
          if (/^(?:涉及的?主要角色|主要角色|关键角色|出场角色|涉及角色)[：:：]/.test(l)) return false
          // 过滤掉"主要人物：XXX"
          if (/^主要人物[：:：]/.test(l)) return false
          if (foreignOutlineRules(locale)?.characters.test(normalizeRuleText(l))) return false
          return true
        })
        .join(locale && locale !== 'zh-CN' ? ' ' : '')
      chapters.push({ title: currentCh.title, summary })
      currentCh = null
    }
  }

  for (const line of lines) {
    if (isPreambleOrClosing(line, locale)) continue
    if (isNonOutlineHeading(line, locale)) continue

    // 尝试匹配"第X章"格式
    const ch = matchChapterTitle(line, locale)
    if (ch) {
      numberedHeadings = false
      flushCh()
      autoChapterNum++
      const num = ch.chNum || String(autoChapterNum)
      const title = ch.originalTitle ?? (ch.restTitle
        ? `第${num}章：${ch.restTitle}`
        : ((p0) => formatProjectCopyText(locale, '/source_8cc27bd2d9692135470e00b2', `第${p0}章`, { p0 }))(`${(num)}`))
      currentCh = { title, summaryLines: [] }
      continue
    }

    // 尝试匹配纯数字序号: "1. 标题" / "1、标题" / "1) 标题"
    const numMatch = line.trim().match(/^(\d+)[.)、]\s+(.+)/)
    if (numMatch && (!currentCh || numberedHeadings)) {
      flushCh()
      numberedHeadings = true
      autoChapterNum++
      const restTitle = stripMarkdown(numMatch[2])
      currentCh = { title: foreignOutlineRules(locale)?.lexicon.chapterTitle(numMatch[1], restTitle) ?? `第${numMatch[1]}章：${restTitle}`, summaryLines: [] }
      continue
    }

    // 收集摘要行
    if (currentCh) {
      const stripped = line.trim()
      if (stripped.length > 0) {
        currentCh.summaryLines.push(stripped)
      }
    }
  }

  flushCh()
  return chapters
}
