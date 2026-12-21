import { getLang, type LangCode } from '../../i18n'
import { readPreparedProjectCopy } from '../../i18n/project-copy-value'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
/**
 * 上下文快照 — 生成一份紧凑、AI 可读的项目状态摘要
 *
 * 用途：
 * 1. 导出为 .md 文件，可粘贴到任何 AI 聊天中"续写"
 * 2. 导入后自动注入后续 AI 调用，避免重新烧 token
 */
import { db } from '../db/schema'
import { htmlToPlainText } from '../utils/html'
import { buildBestChapterByOutlineMap } from '../chapters/selectors'
import type { OutlineNode, Chapter } from '../types'
import {
  readOwnedRows,
  resolveReadScopeLike,
  type WorkspaceScopeLike,
} from '../workspace/scope'

const SEPARATOR = '\n\n---\n\n'

/** 生成上下文快照文本 */
export async function generateContextSnapshot(scopeInput: WorkspaceScopeLike, locale: LangCode = getLang()): Promise<string> {
  const copy = readPreparedProjectCopy(locale)
  const colon = locale === 'zh-CN' ? '：' : ': '
  const scope = await resolveReadScopeLike(scopeInput)
  const projectId = scope.projectId
  const [
    project,
    work,
    worldviews,
    histories,
    storyCores,
    powerSystems,
    characters,
    outlineNodes,
    chapters,
    foreshadows,
  ] = await Promise.all([
    db.projects.get(projectId),
    db.works.get(scope.workId),
    readOwnedRows<any>(scope, 'worldviews', { owner: 'world' }),
    readOwnedRows<any>(scope, 'histories', { owner: 'world' }),
    readOwnedRows<any>(scope, 'storyCores', { owner: 'work' }),
    readOwnedRows<any>(scope, 'powerSystems', { owner: 'world' }),
    readOwnedRows<any>(scope, 'characters', { owner: 'world' }),
    readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' }),
    readOwnedRows<Chapter>(scope, 'chapters', { owner: 'work' }),
    readOwnedRows<any>(scope, 'foreshadows', { owner: 'work' }),
  ])

  if (!project || !work || work.projectId !== projectId) throw new SfProjectCopyError("/source_03ecec1eb0e487959856be70", '工作区或作品不存在')

  const sections: string[] = []

  // ── 头部 ──
  sections.push(copy.text('/source_1005b42ffd2fb9ec56cac022', {
    p0: work.title,
    p1: new Date().toLocaleString(locale),
    p2: work.genres.join(locale === 'zh-CN' ? '、' : ', ') || copy.text('/source_13144a2db1daaf4bea52569b'),
  }))

  // ── 世界观（当前字段）──
  const wv = worldviews[0]
  if (wv) {
    const parts: string[] = [copy.text('/source_f263fd97169810e0e941e8d1')]
    const fields: [string, string | undefined][] = [
      [copy.text('/source_c3ad043725064e47ed8a95ee'), wv.worldOrigin], [copy.text('/source_c10c4cc8fb71a911005248a6'), wv.powerHierarchy],
      [copy.text('/source_7a7207bc4944699e5efe2e56'), wv.worldStructure], [copy.text('/source_621aa8f286863753833c9b58'), wv.continentLayout],
      [copy.text('/source_f485ddac590d9accd18c09dd'), wv.climateByRegion], [copy.text('/source_fd68cfcd7ede0a4f9e7659bd'), wv.mountainsRivers],
      [copy.text('/source_3f7bf7ea34278a09bfd0059b'), wv.races], [copy.text('/source_1cd6a45fc0c01d2321a15204'), wv.factionLayout],
      [copy.text('/source_5852bb6f9891f29c5d2332c1'), wv.politicsOverview], [copy.text('/source_b5661e44d5b369e3323434fd'), wv.economyOverview],
      [copy.text('/source_6e30afe724c97a57ddad1761'), wv.cultureOverview],
      [copy.text('/source_c19e3aea4b27311303cec650'), wv.internalConflicts],
    ]
    for (const [label, val] of fields) {
      if (val) parts.push(`**${label}**${colon}${compress(val, 250)}`)
    }
    sections.push(parts.join('\n'))
  }

  const history = histories.find(row =>
    (row.worldGroupId ?? null) === (wv?.worldGroupId ?? null)) ?? histories[0]
  const historyOverview = history?.overview
  if (historyOverview || history?.eraSystem) {
    const parts = [copy.text('/source_5d4f2b16c36ec12cba8ac449')]
    if (historyOverview) parts.push(compress(historyOverview, 500))
    if (history?.eraSystem) parts.push(copy.text('/source_fd1707273159d53c316583e7', { p0: compress(history.eraSystem, 200) }))
    sections.push(parts.join('\n'))
  }

  // ── 故事核心 ──
  const sc = storyCores[0]
  if (sc) {
    const parts: string[] = [copy.text('/source_16b12e6f01cdd93b28495270')]
    if (sc.theme) parts.push(copy.text('/source_8f58c390727b92e57dbe4c4e', { p0: sc.theme }))
    if (sc.centralConflict) parts.push(copy.text('/source_ae401b0243ed0b1f9ed8a0fd', { p0: sc.centralConflict }))
    if (sc.plotPattern) parts.push(copy.text('/source_4d36f55d86b556547d216c89', { p0: sc.plotPattern }))
    sections.push(parts.join('\n'))
  }

  // ── 力量体系 ──
  const ps = powerSystems[0]
  if (ps?.name) {
    sections.push(copy.text('/source_da4610c8b67613fb1c711dc5', { p0: ps.name, p1: compress(ps.description || '', 300) }))
  }

  // ── 角色 ──
  if (characters.length) {
    const roleLabel: Record<string, string> = { protagonist: copy.text('/source_ffe5afc5549f5ee36c09916f'), antagonist: copy.text('/source_c230273986285b0cf9a40ad4'), supporting: copy.text('/source_f183a4f860859e213fbedd5a'), minor: copy.text('/source_db783202ab6250137b932bf4') }
    const lines = characters.map(c => {
      const role = roleLabel[c.role] || c.role
      const parts = [`- **${c.name}**${locale === 'zh-CN' ? `（${role}）` : ` (${role})`}`]
      if (c.shortDescription) parts.push(`${colon}${c.shortDescription}`)
      if (c.personality) parts.push(copy.text('/source_a0d0d52cc2636678330e2a15', { p0: compress(c.personality, 80) }))
      if (c.motivation) parts.push(copy.text('/source_2b7248a8415d28005a967096', { p0: compress(c.motivation, 80) }))
      return parts.join('')
    })
    sections.push(copy.text('/source_c2d1b18e6b518e28834a8eac', { p0: lines.join('\n') }))
  }

  // (势力已并入「势力」词条,经词条上下文源进入生成上下文)

  // ── 大纲 + 章节摘要 ──
  if (outlineNodes.length) {
    const sorted = outlineNodes.sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    const chapterMap = buildBestChapterByOutlineMap(chapters)
    sections.push(buildOutlineSection(sorted, chapterMap, locale))
  }

  // ── 伏笔 ──
  const activeForeshadows = foreshadows.filter(f => f.status === 'planned' || f.status === 'planted')
  if (activeForeshadows.length) {
    const lines = activeForeshadows.map(f =>
      `- 【${f.status === 'planted' ? copy.text('/source_acc15d976b17251c456f59a9') : copy.text('/source_181469fae7eb4de5cb6a7300')}】${f.name}${f.description ? `${colon}${compress(f.description, 100)}` : ''}`
    )
    sections.push(copy.text('/source_8c5d974c79c733d273f773b1', { p0: lines.join('\n') }))
  }

  return sections.join(SEPARATOR)
}

/** 构建大纲 + 章节摘要部分 */
function buildOutlineSection(nodes: OutlineNode[], chapterMap: Map<number, Chapter>, locale: LangCode): string {
  const copy = readPreparedProjectCopy(locale)
  const lines: string[] = [copy.text('/source_6f008fdaf44246901b0f21d4')]

  // 按层级构建树
  const rootNodes = nodes.filter(n => !n.parentId)
  for (const node of rootNodes) {
    renderNode(node, nodes, chapterMap, lines, 0, locale)
  }

  return lines.join('\n')
}

function renderNode(
  node: OutlineNode,
  allNodes: OutlineNode[],
  chapterMap: Map<number, Chapter>,
  lines: string[],
  depth: number,
  locale: LangCode,
) {
  const copy = readPreparedProjectCopy(locale)
  const colon = locale === 'zh-CN' ? '：' : ': '
  const indent = '  '.repeat(depth)
  const prefix = node.type === 'volume' ? '📖' : node.type === 'arc' ? '📂' : '📝'
  let line = `${indent}${prefix} **${node.title}**`

  if (node.summary) {
    line += `${colon}${compress(node.summary, 150)}`
  }

  // 如果是章节且有正文，附加末尾摘要
  if (node.type === 'chapter' && node.id) {
    const ch = chapterMap.get(node.id)
    if (ch?.content) {
      const plain = htmlToPlainText(ch.content)
      if (plain.length > 0) {
        const wordCount = plain.length
        const ending = plain.slice(-200).trim()
        line += copy.text('/source_7f83609fa696564b9ccbb34b', { p0: wordCount })
        line += copy.text('/source_b59076236b491137fff7e510', { p0: indent, p1: ending })
      }
    }
  }

  lines.push(line)

  // 递归子节点
  const children = allNodes.filter(n => n.parentId === node.id).sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  for (const child of children) {
    renderNode(child, allNodes, chapterMap, lines, depth + 1, locale)
  }
}

/** 截断压缩，保留前 n 个字符 */
function compress(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length > maxLen ? clean.slice(0, maxLen) + '…' : clean
}

/** 下载快照文件 */
export function downloadContextSnapshot(text: string, projectName: string, locale: LangCode = getLang()) {
  const copy = readPreparedProjectCopy(locale)
  const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = copy.text('/source_aeeaa81976cff64b3e3ffd5b', { p0: projectName, p1: new Date().toISOString().slice(0, 10) })
  a.click()
  URL.revokeObjectURL(url)
}

// ── 上下文快照本地存储 ──

const MEMO_KEY_PREFIX = 'storyforge-context-memo-'

/** 保存上下文快照到 localStorage（用于自动注入 AI 调用） */
export function saveContextMemo(projectId: number, text: string) {
  localStorage.setItem(`${MEMO_KEY_PREFIX}${projectId}`, text)
}

/** 读取已保存的上下文快照 */
export function loadContextMemo(projectId: number): string | null {
  return localStorage.getItem(`${MEMO_KEY_PREFIX}${projectId}`)
}

/** 清除上下文快照 */
export function clearContextMemo(projectId: number) {
  localStorage.removeItem(`${MEMO_KEY_PREFIX}${projectId}`)
}
