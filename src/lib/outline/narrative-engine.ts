import { getLang, type LangCode } from "../../i18n"
import { formatProjectCopyText } from "../../i18n/project-copy-value"
/**
 * 5轨叙事引擎 — 基于 Python 伪代码的 TypeScript 实现
 *
 * 五大叙事轨道：
 * 1. momentum      — 角色动力轨
 * 2. crisis         — 危机轨
 * 3. relationship  — 关系轨
 * 4. info           — 信息不对称轨
 * 5. environment    — 环境呼吸轨
 */

export type TrackName = 'momentum' | 'crisis' | 'relationship' | 'info' | 'environment'

export interface TrackState {
  name: TrackName
  weight: number
  cooldown: number
  metadata?: Record<string, number>
}

export interface ChapterFocus {
  mainTrack: TrackName
  subTracks: TrackName[]
  targetTension: number
  promptHint: string
}

function trackDescriptions(locale: LangCode): Record<TrackName, string> { return {
  momentum: formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_eabb43ae654100d16ecc0210", '角色动力：主角的欲望、成长、内心驱动'),
  crisis: formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_3db78f8645680d955322b97a", '外部危机：压迫感、障碍、挑战升级'),
  relationship: formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_dbd5f5a59faa185a9e89365b", '角色关系：信任、背叛、结盟等社交变化'),
  info: formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_65e602c8ee4fc2a84313a980", '信息揭露：战争迷雾、秘密、真相揭露'),
  environment: formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_55d1539833d64704014fef05", '环境氛围：日常、世界规则、节奏感'),
} }

export class NarrativeEngine {
  private tracks: Map<TrackName, TrackState>
  private progress: number

  constructor(private readonly locale: LangCode = getLang()) {
    this.tracks = new Map<TrackName, TrackState>([
      ['momentum', { name: 'momentum', weight: 0.2, cooldown: 0, metadata: { desireStrength: 10, growthState: 0 } }],
      ['crisis', { name: 'crisis', weight: 0.1, cooldown: 0, metadata: { obstacleLevel: 5 } }],
      ['relationship', { name: 'relationship', weight: 0.3, cooldown: 0, metadata: { trustMatrix: 0.9 } }],
      ['info', { name: 'info', weight: 0.6, cooldown: 0, metadata: { fogOfWar: 100 } }],
      ['environment', { name: 'environment', weight: 0.8, cooldown: 0 }],
    ])
    this.progress = 0
  }

  calculateChapterFocus(chapterIndex: number, totalChapters: number): ChapterFocus {
    this.progress = totalChapters > 0 ? chapterIndex / totalChapters : 0

    const weights = this.calculateCurrentWeights()
    const sortedTracks = this.sortTracksByWeight(weights)

    const mainTrack = sortedTracks[0]
    const subTracks = sortedTracks.slice(1, 3)

    const targetTension = this.calculateTargetTension()

    const promptHint = this.buildPromptHint(mainTrack, subTracks, targetTension)

    return {
      mainTrack,
      subTracks,
      targetTension,
      promptHint,
    }
  }

  private calculateCurrentWeights(): Record<TrackName, number> {
    const t = this.progress

    const baseWeights: Record<TrackName, number> = {
      momentum: 0.2 + 0.6 * t,
      crisis: 0.1 + 0.8 * t,
      relationship: 0.3 * (1 - t) + 0.5 * t,
      info: 0.6 * (1 - t) + 0.2 * t,
      environment: 0.8 * (1 - t),
    }

    for (const [name, track] of this.tracks) {
      if (track.cooldown > 0) {
        baseWeights[name] *= 0.1
      }
    }

    return baseWeights
  }

  private sortTracksByWeight(weights: Record<TrackName, number>): TrackName[] {
    return (Object.keys(weights) as TrackName[])
      .sort((a, b) => weights[b] - weights[a])
  }

  private calculateTargetTension(): number {
    const t = this.progress
    const base = Math.sin(t * Math.PI * 5) * 3 + (t * 6) + 2
    return Math.max(1, Math.min(10, Math.round(base * 10) / 10))
  }

  private buildPromptHint(mainTrack: TrackName, subTracks: TrackName[], tension: number): string {
    const locale = this.locale
    const TRACK_DESCRIPTIONS = trackDescriptions(locale)
    const parts: string[] = []

    parts.push(((sfP0) => formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_515da320bc918e88cb0597a7", `主叙事侧重：${sfP0}`, {p0: sfP0}))(`${(TRACK_DESCRIPTIONS[mainTrack])}`))
    parts.push(((sfP0) => formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_a64b15d3a08cbc40f715713f", `副叙事侧重：${sfP0}`, {p0: sfP0}))(`${(subTracks.map(t => TRACK_DESCRIPTIONS[t]).join('、'))}`))
    parts.push(((sfP0, sfP1) => formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_3f08ab6f1ed47ab4d20cff0b", `目标张力：${sfP0}/10（${sfP1}节奏）`, {p0: sfP0, p1: sfP1}))(`${(tension)}`, `${(tension > 7 ? formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_df4bd567af49b5e475d933d8", '紧张') : tension > 4 ? formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_c7092c51fdcf2f654e49336d", '中等') : formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_0e302b4b333822bb3cf2ef87", '舒缓'))}`))

    const tensionHint = this.getTensionWritingHint(tension)
    if (tensionHint) parts.push(((sfP0) => formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_68a003e862aa899b1cb5c9a0", `写作提示：${sfP0}`, {p0: sfP0}))(`${(tensionHint)}`))

    return parts.join('\n')
  }

  private getTensionWritingHint(tension: number): string {
    const locale = this.locale
    if (tension >= 8) return formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_d2aff65b6eac71f5afb00ce8", '本章节应充满冲突和高潮，推动故事达到顶点')
    if (tension >= 6) return formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_57525abf672c1e92c878c3b2", '本章节应逐步升级矛盾，增加紧张感')
    if (tension >= 4) return formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_be39c9ebc65643dd4a321b2a", '本章节应保持中等节奏，推进情节发展')
    return formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_bbcbf9af6fce97322fa699b4", '本章节应注重氛围营造和角色内心描写')
  }

  commitFeedback(feedback: { isMajorReveal?: boolean; characterDevelopment?: boolean; trustChanged?: boolean }): void {
    if (feedback.isMajorReveal) {
      const infoTrack = this.tracks.get('info')
      if (infoTrack) {
        infoTrack.metadata!.fogOfWar = Math.max(0, (infoTrack.metadata!.fogOfWar ?? 100) - 10)
        infoTrack.cooldown = 3
      }
      const relationshipTrack = this.tracks.get('relationship')
      if (relationshipTrack) {
        relationshipTrack.metadata!.trustMatrix = Math.max(-1, (relationshipTrack.metadata!.trustMatrix ?? 0.9) - 0.4)
        relationshipTrack.cooldown = 2
      }
    }

    if (feedback.characterDevelopment) {
      const momentumTrack = this.tracks.get('momentum')
      if (momentumTrack) {
        momentumTrack.metadata!.growthState = Math.min(100, (momentumTrack.metadata!.growthState ?? 0) + 5)
        momentumTrack.cooldown = 2
      }
    }

    for (const track of this.tracks.values()) {
      if (track.cooldown > 0) {
        track.cooldown -= 1
      }
    }
  }

  getTrackDescriptions(): Record<TrackName, string> {
    return trackDescriptions(this.locale)
  }
}
