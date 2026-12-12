import { getLang, type LangCode } from "../../i18n"
import { formatProjectCopyText, readPreparedProjectCopy } from "../../i18n/project-copy-value"
export interface DirectionTemplate {
  title: string
  coreConflict: string
  characterChange: string
  keyEvents: string[]
  mainNarrativeTrack: string
  tension: number
}

export const EMPTY_DIRECTION_TEMPLATE: DirectionTemplate = {
  title: '',
  coreConflict: '',
  characterChange: '',
  keyEvents: [],
  mainNarrativeTrack: '',
  tension: 5,
}

export function parseDirectionTemplate(rawOutput: string, locale?: LangCode): DirectionTemplate {
  const jsonMatch = rawOutput.match(/\{[\s\S]*\}/)
  if (!jsonMatch) {
    return fallbackParse(rawOutput, locale)
  }

  try {
    const parsed = JSON.parse(jsonMatch[0])
    return {
      title: parsed.title || extractTitle(rawOutput, locale),
      coreConflict: parsed.coreConflict || '',
      characterChange: parsed.characterChange || '',
      keyEvents: Array.isArray(parsed.keyEvents) ? parsed.keyEvents : [],
      mainNarrativeTrack: parsed.mainNarrativeTrack || '',
      tension: typeof parsed.tension === 'number' ? parsed.tension : 5,
    }
  } catch {
    return fallbackParse(rawOutput, locale)
  }
}

function fallbackParse(rawOutput: string, locale?: LangCode): DirectionTemplate {
  if (locale && locale !== "zh-CN") return localizedFallbackParse(rawOutput, locale)
  const title = extractTitle(rawOutput, locale)
  const lines = rawOutput.split('\n').map(l => l.trim()).filter(l => l)

  const sections: Record<string, string> = {}
  let currentKey = ''

  for (const line of lines) {
    if (/^(核心冲突|角色关系|关键事件|叙事|张力|tension|冲突|角色|事件)/.test(line)) {
      currentKey = line.split(/[:：]/)[0].trim()
      sections[currentKey] = ''
    } else if (currentKey && !line.startsWith('{') && !line.startsWith('}')) {
      sections[currentKey] += (sections[currentKey] ? '\n' : '') + line
    }
  }

  const keyEvents: string[] = []
  const eventSection = sections['关键事件'] || sections['事件'] || ''
  if (eventSection) {
    const eventLines = eventSection.split('\n').filter(l => /^[\d]+\.|^[-*•]/.test(l.trim()))
    for (const el of eventLines) {
      const cleaned = el.replace(/^[\d]+\.|^[-*•]\s*/, '').trim()
      if (cleaned) keyEvents.push(cleaned)
    }
  }

  let tension = 5
  const tensionMatch = rawOutput.match(/tension[:：]\s*(\d+)/i) || rawOutput.match(/张力[:：]\s*(\d+)/)
  if (tensionMatch) {
    tension = Math.max(1, Math.min(10, parseInt(tensionMatch[1], 10)))
  }

  return {
    title,
    coreConflict: sections['核心冲突'] || sections['冲突'] || lines.find(l => l.includes('冲突')) || '',
    characterChange: sections['角色关系'] || sections['角色'] || lines.find(l => l.includes('关系')) || '',
    keyEvents,
    mainNarrativeTrack: sections['叙事'] || '',
    tension,
  }
}

function extractTitle(text: string, locale: LangCode = getLang()): string {
  const match = text.match(/《(.+?)》/)
  if (match) return match[1]
  const firstLine = text.split('\n').find(l => l.trim()) || ''
  if (firstLine.length > 30) return firstLine.slice(0, 30)
  return firstLine || formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_15cbc371605c794b3254f5ff", '未命名方案')
}

export const DIRECTION_TEMPLATE_PROMPT = (blockIndex: number, blockLabel: string, chapterRange: [number, number], blockCount: number, hint?: string, locale: LangCode = getLang()): string => ((sfP0, sfP1, sfP2, sfP3, sfP4, sfP5, sfP6) => formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_17879369d386666ed8c933a2", `
【当前块定位】第 ${sfP0} 块，标题为「${sfP1}」，章节 ${sfP2}-${sfP3}，共 ${sfP4} 章

${sfP5}
【固定输出格式】请严格使用以下 JSON 格式输出剧情走向方案：

\`\`\`json
{
  "title": "方案标题（用《》包裹，如《暗流涌动》）",
  "coreConflict": "核心冲突与转折点（50-100字）",
  "characterChange": "角色关系变化（50-100字）",
  "keyEvents": ["事件1描述", "事件2描述", "事件3描述"],
  "mainNarrativeTrack": "主叙事侧重（如：角色动力轨/危机轨/关系轨/信息轨/环境轨）",
  "tension": 5
}
\`\`\`

【格式要求】
1. 严格使用 JSON 格式，用 \`\`\`json 和 \`\`\` 包裹
2. 所有字段必须填写，不允许空值
3. keyEvents 数组包含 3-5 个关键事件
4. tension 范围 1-10，表示本块的整体紧张度（1最舒缓，10最紧张）
5. mainNarrativeTrack 选择：角色动力轨、危机轨、关系轨、信息轨、环境轨

【内容要求】
- 本方案必须是独立且完整的剧情走向，覆盖整个 ${sfP6} 章
- 冲突设计要有层次，体现从开篇到收尾的完整弧线
- 角色变化要具体，不能泛泛而谈
- 关键事件要具体到能直接作为章纲核心
`, {p0: sfP0, p1: sfP1, p2: sfP2, p3: sfP3, p4: sfP4, p5: sfP5, p6: sfP6}))(`${(blockIndex + 1)}`, `${(blockLabel)}`, `${(chapterRange[0] + 1)}`, `${(chapterRange[1] + 1)}`, `${(blockCount)}`, `${(hint ? ((sfP0) => formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_e5b7b0f20ff8f6b0af87f867", `【补充说明】${sfP0}\n`, {p0: sfP0}))(`${(hint)}`) : '')}`, `${(blockCount)}`)

export const NARRATIVE_TRACKS = {
  get momentum() { const locale = getLang(); return formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_876e58956f1f022966008557", '角色动力轨') },
  get crisis() { const locale = getLang(); return formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_ee3d367080785a2a9efa7756", '危机轨') },
  get relationship() { const locale = getLang(); return formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_71194b5cfe5150f5cb04499b", '关系轨') },
  get info() { const locale = getLang(); return formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_335e4d9962d85cbc68712e38", '信息轨') },
  get environment() { const locale = getLang(); return formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_99e8ef55bf883b7c8426cdc7", '环境轨') },
} as const

export type NarrativeTrackKey = keyof typeof NARRATIVE_TRACKS

export function translateTrackName(track: string): string {
  return NARRATIVE_TRACKS[track as NarrativeTrackKey] || track
}


function localizedFallbackParse(rawOutput: string, locale: LangCode): DirectionTemplate {
  const headings: Record<string, string> = {}
  headings[readPreparedProjectCopy(locale).text("/source_8c0f2b77fadd55015cb6115d", {p0: "__SF_FIELD__"}).split("__SF_FIELD__")[0].replace(/[:：]\s*$/, "").trim().toLocaleLowerCase(locale)] = "coreConflict"
  headings[readPreparedProjectCopy(locale).text("/source_42070670bda2dd2127463397", {p0: "__SF_FIELD__"}).split("__SF_FIELD__")[0].replace(/[:：]\s*$/, "").trim().toLocaleLowerCase(locale)] = "characterChange"
  headings[readPreparedProjectCopy(locale).text("/source_5a6254fe2060ef0c232633c7", {p0: "__SF_FIELD__"}).split("__SF_FIELD__")[0].replace(/[:：]\s*$/, "").trim().toLocaleLowerCase(locale)] = "keyEvents"
  headings[readPreparedProjectCopy(locale).text("/source_515da320bc918e88cb0597a7", {p0: "__SF_FIELD__"}).split("__SF_FIELD__")[0].replace(/[:：]\s*$/, "").trim().toLocaleLowerCase(locale)] = "mainNarrativeTrack"
  headings[readPreparedProjectCopy(locale).text("/source_41c00541e5079b1536c41e41", {p0: "__SF_FIELD__"}).split("__SF_FIELD__")[0].replace(/[:：]\s*$/, "").trim().toLocaleLowerCase(locale)] = "tension"
  const sections: Record<string, string> = {}, lines = rawOutput.split('\n').map(line => line.trim()).filter(Boolean)
  let current = ''
  for (const raw of lines) {
    const line = raw.replace(/^#{1,6}\s*/, '').replace(/\*\*/g, ''), parts = line.match(/^(.+?)[:：]\s*(.*)$/)
    const label = (parts?.[1] ?? line).trim(), field = headings[label.toLocaleLowerCase(locale)]
      ?? (['coreConflict', 'characterChange', 'keyEvents', 'mainNarrativeTrack', 'tension'].includes(label) ? label : undefined)
    if (field) { current = field; sections[current] = parts?.[2] ?? '' }
    else if (current && !line.startsWith('{') && !line.startsWith('}')) sections[current] += (sections[current] ? '\n' : '') + raw
  }
  const value = Number.parseInt(sections.tension, 10)
  return {title: extractTitle(rawOutput, locale), coreConflict: sections.coreConflict ?? '', characterChange: sections.characterChange ?? '',
    keyEvents: (sections.keyEvents ?? '').split('\n').filter(line => /^(?:\d+\.|[-*•])/.test(line.trim())).map(line => line.replace(/^(?:\d+\.|[-*•])\s*/, '').trim()).filter(Boolean),
    mainNarrativeTrack: sections.mainNarrativeTrack ?? '', tension: Number.isFinite(value) ? Math.max(1, Math.min(10, value)) : 5}
}
