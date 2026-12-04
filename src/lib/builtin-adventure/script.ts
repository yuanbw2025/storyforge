import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { FrozenNarrativeBeat } from '../types'

export function parseAuthoredScript(script: string, cast: Record<string, unknown>): FrozenNarrativeBeat[] {
  const beats: FrozenNarrativeBeat[] = []
  let nodeKey = ''; let order = 0
  for (const line of script.split('\n').map(line => line.trim()).filter(Boolean)) {
    if (line.startsWith('@@ ')) { nodeKey = line.slice(3); order = 0; continue }
    if (!nodeKey) throw new SfProjectCopyError("/source_0f8c5d2d14111ea563b15519", '剧本段落缺少场景标记')
    const divider = line.indexOf('|')
    if (divider < 1) throw ((sfErrorP03) => new SfProjectCopyError("/source_80b6e96750c2b93ef084fd4d", `剧本格式错误：${sfErrorP03}`, {p0: sfErrorP03}))(`${(nodeKey)}`)
    const speaker = line.slice(0, divider); const text = line.slice(divider + 1).trim()
    if (speaker !== '_' && !Object.prototype.hasOwnProperty.call(cast, speaker)) throw ((sfErrorP02) => new SfProjectCopyError("/source_f5b82e731cc4be7069fadff1", `未知发言人：${sfErrorP02}`, {p0: sfErrorP02}))(`${(speaker)}`)
    if (!text) throw ((sfErrorP0) => new SfProjectCopyError("/source_903702a493cb3b27e9ac7077", `空白台词：${sfErrorP0}`, {p0: sfErrorP0}))(`${(nodeKey)}`)
    beats.push({ beatKey: `${nodeKey}.b${order}`, nodeKey, kind: speaker === '_' ? 'narration' : 'dialogue', speakerKey: speaker === '_' ? null : speaker, text, order: order++ })
  }
  if (new Set(beats.map(beat => beat.beatKey)).size !== beats.length) throw new SfProjectCopyError("/source_778778efc519f67c6f4bd9d9", '重复剧本场景')
  return beats
}
