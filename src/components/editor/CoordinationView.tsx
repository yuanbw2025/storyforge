import { editorNoticeV1, editorFailureNoticeV1 } from '../../i18n/editor-ui'
import { editorUiStateTextV1, type EditorUiStateV1 } from '../../i18n/editor-ui'
import { editorUiTextV1 } from '../../i18n/editor-ui'
import type { LangCode } from '../../i18n/catalog'
import { getLang, useTranslation } from '../../i18n'
/**
 * 三层协调视图
 * 可视化展示：场景细纲 ↔ 情感节拍 ↔ 5轨叙事引擎 的对应关系
 * 支持：冲突检测、自动适配、手动调整
 */
import { useState, useMemo, useEffect, useRef } from 'react'
import { GitBranch, Heart, AlertTriangle, Sparkles, RefreshCw, Settings2, ChevronDown, ChevronUp } from 'lucide-react'
import { NarrativeEngine, type ChapterFocus } from '../../lib/outline/narrative-engine'
import { detectOutlineBeatConflicts, adaptOutlineToBeat, adaptBeatToOutline, type ConflictWarning } from '../../lib/editor/outline-beat-conflict'
import type { DetailedOutline, EmotionBeat, EmotionBeatCard, ScenePace } from '../../lib/types'

interface Props {
  chapterTitle: string
  chapterIndex: number
  totalChapters: number
  detailedOutline?: DetailedOutline
  emotionBeatCard?: EmotionBeatCard
  onApplyOutline?: (outline: DetailedOutline) => void | Promise<void>
  onApplyBeats?: (beats: EmotionBeat[]) => void | Promise<void>
}

const EMOTION_COLORS: Record<string, string> = {
  '紧张': 'bg-red-500/20 border-red-500/50 text-red-300',
  '温馨': 'bg-amber-500/20 border-amber-500/50 text-amber-300',
  '悲伤': 'bg-blue-500/20 border-blue-500/50 text-blue-300',
  '欢乐': 'bg-yellow-500/20 border-yellow-500/50 text-yellow-300',
  '愤怒': 'bg-orange-500/20 border-orange-500/50 text-orange-300',
  '恐惧': 'bg-purple-500/20 border-purple-500/50 text-purple-300',
  '平静': 'bg-green-500/20 border-green-500/50 text-green-300',
  '震撼': 'bg-pink-500/20 border-pink-500/50 text-pink-300',
  '期待': 'bg-cyan-500/20 border-cyan-500/50 text-cyan-300',
  '热血': 'bg-rose-500/20 border-rose-500/50 text-rose-300',
}

const PACE_COLORS: Record<ScenePace, string> = {
  fast: 'bg-red-500/20 text-red-400',
  medium: 'bg-yellow-500/20 text-yellow-400',
  slow: 'bg-green-500/20 text-green-400',
  climax: 'bg-purple-500/20 text-purple-300',
}

const TRACK_ICONS: Record<string, string> = {
  momentum: '🎯',
  crisis: '⚡',
  relationship: '🤝',
  info: '👁️',
  environment: '🌍',
}

const TRACK_NAMES = (ownedLocale: LangCode): Record<string, string> => ({
  momentum: editorUiTextV1(ownedLocale, 'CoordinationView_0a177344'),
  crisis: editorUiTextV1(ownedLocale, 'CoordinationView_1fa722cc'),
  relationship: editorUiTextV1(ownedLocale, 'CoordinationView_302e27a6'),
  info: editorUiTextV1(ownedLocale, 'CoordinationView_3cd6f940'),
  environment: editorUiTextV1(ownedLocale, 'CoordinationView_840294c4'),
})

function getEmotionColor(emotion: string): string {
  for (const [key, cls] of Object.entries(EMOTION_COLORS)) {
    if (emotion.includes(key)) return cls
  }
  return 'bg-bg-elevated border-border text-text-secondary'
}

export function CoordinationView({
  chapterTitle,
  chapterIndex,
  totalChapters,
  detailedOutline,
  emotionBeatCard,
  onApplyOutline,
  onApplyBeats,
}: Props) {
  useTranslation()

  const [expanded, setExpanded] = useState(true)
  const [adaptMode, setAdaptMode] = useState<'outline' | 'beat' | null>(null)
  const [adaptSuccessNotice, setAdaptSuccess] = useState<EditorUiStateV1>(null)
  const adaptSuccess = editorUiStateTextV1(getLang(), adaptSuccessNotice)
  const [adaptErrorNotice, setAdaptError] = useState<EditorUiStateV1>(null)
  const adaptError = editorUiStateTextV1(getLang(), adaptErrorNotice)
  const saveEpoch = useRef(0)
  const saving = useRef(false)
  useEffect(() => {
    saveEpoch.current += 1
    saving.current = false
    setAdaptMode(null)
    setAdaptSuccess(null)
    setAdaptError(null)
    return () => { saveEpoch.current += 1 }
  }, [chapterTitle, detailedOutline?.id, emotionBeatCard?.id])
  const emotionBeats = emotionBeatCard?.beats ?? []

  // 计算 5轨叙事引擎状态
  const narrativeEngine = useMemo(() => new NarrativeEngine(), [])
  const focus: ChapterFocus = useMemo(() => {
    return narrativeEngine.calculateChapterFocus(chapterIndex, totalChapters)
  }, [chapterIndex, totalChapters, narrativeEngine])

  // 检测冲突
  const conflicts: ConflictWarning[] = useMemo(() => {
    if (!detailedOutline || !emotionBeatCard) return []
    return detectOutlineBeatConflicts(detailedOutline, emotionBeatCard)
  }, [detailedOutline, emotionBeatCard])

  // 区分可自动修复和不可修复的问题
  const fixableConflicts = conflicts.filter(c => c.type !== 'location')
  const infoOnlyConflicts = conflicts.filter(c => c.type === 'location')

  // 场景和节拍的对应关系
  const maxItems = Math.max(
    detailedOutline?.scenes.length || 0,
    emotionBeats.length
  )

  const handleAdapt = async (mode: 'outline' | 'beat') => {


    if (!detailedOutline || !emotionBeatCard || saving.current) return
    if (mode === 'outline' ? !onApplyOutline : !onApplyBeats) return
    const epoch = saveEpoch.current
    saving.current = true
    setAdaptMode(mode)
    setAdaptSuccess(null)
    setAdaptError(null)
    try {
      if (mode === 'outline') await onApplyOutline!(adaptOutlineToBeat(detailedOutline, emotionBeatCard))
      else await onApplyBeats!(adaptBeatToOutline(emotionBeatCard, detailedOutline).beats)
      if (epoch === saveEpoch.current) {
        setAdaptSuccess(mode === 'outline' ? editorNoticeV1('CoordinationView_76025ac3') : editorNoticeV1('CoordinationView_3e1a6198'))
      }
    } catch (error) {
      if (epoch === saveEpoch.current) setAdaptError(editorNoticeV1('CoordinationView_72335344', { p0: error instanceof Error ? editorFailureNoticeV1(error) : editorFailureNoticeV1(error) }))
    } finally {
      if (epoch === saveEpoch.current) { saving.current = false; setAdaptMode(null) }
    }
  }

  if (!detailedOutline && emotionBeats.length === 0) {
    return null
  }

  return (
    <div className="border border-border rounded-lg overflow-hidden bg-bg-card">
      {/* 标题栏 */}
      <div
        className="flex items-center justify-between px-4 py-2.5 bg-bg-surface cursor-pointer hover:bg-bg-surface/80"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center gap-3">
          <GitBranch className="w-4 h-4 text-accent" />
          <span className="text-sm font-medium text-text-primary">{editorUiTextV1(getLang(), 'CoordinationView_1a70d6a8')}</span>
          <span className="text-xs text-text-muted">— {chapterTitle}</span>

          {/* 冲突警告 */}
          {conflicts.length > 0 && (
            <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-yellow-500/10 text-yellow-400">
              <AlertTriangle className="w-3 h-3" />
              <span className="text-xs">
                {fixableConflicts.length > 0 ? editorUiTextV1(getLang(), 'CoordinationView_6e1f68fc', { p0: String(fixableConflicts.length) }) : ''}
                {fixableConflicts.length > 0 && infoOnlyConflicts.length > 0 ? ' + ' : ''}
                {infoOnlyConflicts.length > 0 ? editorUiTextV1(getLang(), 'CoordinationView_3e91fd91', { p0: String(infoOnlyConflicts.length) }) : ''}
              </span>
            </div>
          )}

          {adaptError && <p role="alert" className="text-xs text-error">{adaptError}</p>}
          {/* 成功消息 */}
          {adaptSuccess && (
            <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-green-500/10 text-green-400 animate-pulse">
              <span className="text-xs">{adaptSuccess}</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* 自动适配按钮 */}
          {(detailedOutline && emotionBeats.length > 0 && fixableConflicts.length > 0) && (
            <>
              <button
                onClick={(e) => { e.stopPropagation(); handleAdapt('beat') }}
                disabled={adaptMode !== null || !onApplyBeats}
                className="flex items-center gap-1 px-2 py-1 text-xs rounded border border-border hover:border-accent disabled:opacity-50"
                title={editorUiTextV1(getLang(), 'CoordinationView_b6ba29b3')}
              >
                <RefreshCw className={`w-3 h-3 ${adaptMode === 'beat' ? 'animate-spin' : ''}`} />
                {editorUiTextV1(getLang(), 'CoordinationView_28215cf6')}</button>
              <button
                onClick={(e) => { e.stopPropagation(); handleAdapt('outline') }}
                disabled={adaptMode !== null || !onApplyOutline}
                className="flex items-center gap-1 px-2 py-1 text-xs rounded border border-border hover:border-accent disabled:opacity-50"
                title={editorUiTextV1(getLang(), 'CoordinationView_03b62973')}
              >
                <Sparkles className={`w-3 h-3 ${adaptMode === 'outline' ? 'animate-spin' : ''}`} />
                {editorUiTextV1(getLang(), 'CoordinationView_c7b032a7')}</button>
            </>
          )}

          {expanded ?
            <ChevronDown className="w-4 h-4 text-text-muted" /> :
            <ChevronUp className="w-4 h-4 text-text-muted" />
          }
        </div>
      </div>

      {/* 展开内容 */}
      {expanded && (
        <div className="p-4 space-y-4">
          {/* 5轨叙事引擎概览 */}
          <div className="bg-bg-surface rounded-lg p-3">
            <div className="flex items-center gap-2 mb-2">
              <Settings2 className="w-4 h-4 text-cyan-400" />
              <span className="text-xs font-medium text-text-primary">{editorUiTextV1(getLang(), 'CoordinationView_d9b692d7')}</span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs text-text-muted">{editorUiTextV1(getLang(), 'CoordinationView_5821780b')}</span>
                <span className="text-xs px-2 py-0.5 rounded bg-accent/20 text-accent">
                  {TRACK_ICONS[focus.mainTrack]} {TRACK_NAMES(getLang())[focus.mainTrack]}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-text-muted">{editorUiTextV1(getLang(), 'CoordinationView_47cf3f7e')}</span>
                <div className="flex-1 h-2 bg-bg-elevated rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-green-500 via-yellow-500 to-red-500 transition-all"
                    style={{ width: `${(focus.targetTension / 10) * 100}%` }}
                  />
                </div>
                <span className="text-xs text-text-muted w-8 text-right">{focus.targetTension.toFixed(1)}</span>
              </div>
            </div>

            <div className="mt-2 flex items-center gap-1.5 flex-wrap">
              {focus.subTracks.map(track => (
                <span key={track} className="text-xs px-2 py-0.5 rounded bg-bg-elevated text-text-secondary">
                  {TRACK_ICONS[track]} {TRACK_NAMES(getLang())[track]}
                </span>
              ))}
            </div>
          </div>

          {/* 主内容区：三列对齐 */}
          {maxItems > 0 ? (
            <div className="grid grid-cols-12 gap-3">
              {/* 第一列：场景细纲 */}
              <div className="col-span-5">
                <div className="flex items-center gap-2 mb-2">
                  <GitBranch className="w-3.5 h-3.5 text-accent" />
                  <span className="text-xs font-medium text-text-primary">{editorUiTextV1(getLang(), 'CoordinationView_b79b7a45')}</span>
                  {detailedOutline && (
                    <span className="text-xs text-text-muted">({detailedOutline.scenes.length} {editorUiTextV1(getLang(), 'CoordinationView_afa1a42b')}</span>
                  )}
                </div>

                <div className="space-y-2">
                  {(detailedOutline?.scenes || []).map((scene, idx) => (
                    <SceneItem key={idx} scene={scene} index={idx} />
                  ))}
                  {!detailedOutline && (
                    <div className="text-xs text-text-muted text-center py-4 border border-dashed border-border rounded">
                      {editorUiTextV1(getLang(), 'CoordinationView_d3ebe521')}</div>
                  )}
                </div>
              </div>

              {/* 第二列：对应关系 */}
              <div className="col-span-2">
                <div className="h-full flex flex-col justify-center">
                  {Array.from({ length: maxItems }).map((_, idx) => (
                    <div key={idx} className="h-20 flex items-center justify-center">
                      <div className="w-0.5 h-full bg-gradient-to-b from-transparent via-accent/50 to-transparent" />
                    </div>
                  ))}
                </div>
              </div>

              {/* 第三列：情感节拍 */}
              <div className="col-span-5">
                <div className="flex items-center gap-2 mb-2">
                  <Heart className="w-3.5 h-3.5 text-pink-400" />
                  <span className="text-xs font-medium text-text-primary">{editorUiTextV1(getLang(), 'EmotionBeatCard_0c132d3d')}</span>
                  <span className="text-xs text-text-muted">({emotionBeats.length} {editorUiTextV1(getLang(), 'CoordinationView_b61db840')}</span>
                </div>

                <div className="space-y-2">
                  {emotionBeats.map((beat, idx) => (
                    <BeatItem key={idx} beat={beat} index={idx} />
                  ))}
                  {emotionBeats.length === 0 && (
                    <div className="text-xs text-text-muted text-center py-4 border border-dashed border-border rounded">
                      {editorUiTextV1(getLang(), 'CoordinationView_ca8c63af')}</div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-6 text-text-muted">
              <GitBranch className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm">{editorUiTextV1(getLang(), 'CoordinationView_e652838e')}</p>
              <p className="text-xs">{editorUiTextV1(getLang(), 'CoordinationView_7a7c15f1')}</p>
            </div>
          )}

          {/* 冲突警告区域 */}
          {conflicts.length > 0 && (
            <div className="bg-yellow-500/5 border border-yellow-500/30 rounded-lg p-3 space-y-2">
              <div className="flex items-center gap-2 text-yellow-400">
                <AlertTriangle className="w-4 h-4" />
                <span className="text-sm font-medium">{editorUiTextV1(getLang(), 'CoordinationView_0259eebf')}{conflicts.length} {editorUiTextV1(getLang(), 'CoordinationView_61728631')}</span>
              </div>

              {conflicts.map((conflict, idx) => (
                <div key={idx} className="text-xs pl-6">
                  <div className="flex items-start gap-1">
                    <span className="text-yellow-400">•</span>
                    <div>
                      <span className={conflict.type === 'location' ? 'text-text-muted' : 'text-text-secondary'}>
                        {conflict.message}
                      </span>
                      {conflict.detail && (
                        <span className="text-text-muted"> — {conflict.detail}</span>
                      )}
                      {/* 标记是否可自动修复 */}
                      {conflict.type !== 'location' && (
                        <span className="ml-1 text-green-400 text-[10px]">{editorUiTextV1(getLang(), 'CoordinationView_79599378')}</span>
                      )}
                      {conflict.type === 'location' && (
                        <span className="ml-1 text-text-muted text-[10px]">{editorUiTextV1(getLang(), 'CoordinationView_e0f67119')}</span>
                      )}
                    </div>
                  </div>
                </div>
              ))}

              <div className="pt-2 border-t border-yellow-500/20">
                <p className="text-xs text-text-muted">
                  💡 {conflicts.some(c => c.type !== 'location')
                    ? editorUiTextV1(getLang(), 'CoordinationView_848425b7')
                    : editorUiTextV1(getLang(), 'CoordinationView_c8051fe6')}
                </p>
              </div>
            </div>
          )}

          {/* 底部提示 */}
          <div className="text-xs text-text-muted bg-bg-surface rounded p-2">
            <span className="font-medium text-text-secondary">{editorUiTextV1(getLang(), 'CoordinationView_e8a1d304')}</span>
            {editorUiTextV1(getLang(), 'CoordinationView_62ba75fa')}</div>
        </div>
      )}
    </div>
  )
}

// 场景项组件
function SceneItem({ scene, index }: { scene: any; index: number }) {
  useTranslation()

  const paceColor = PACE_COLORS[scene.pace as ScenePace] || PACE_COLORS.medium

  return (
    <div className="border border-border rounded p-2 bg-bg-card hover:border-accent/50 transition-colors">
      <div className="flex items-start gap-2">
        <span className="text-xs font-mono text-text-muted mt-0.5">{index + 1}</span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 mb-1">
            <span className="text-xs font-medium text-text-primary truncate">{scene.title}</span>
            {scene.pace && (
              <span className={`text-[10px] px-1.5 py-0.5 rounded ${paceColor}`}>
                {scene.pace === 'climax' ? editorUiTextV1(getLang(), 'CoordinationView_24d894ea') : scene.pace === 'fast' ? editorUiTextV1(getLang(), 'CoordinationView_2846d630') : scene.pace === 'slow' ? editorUiTextV1(getLang(), 'CoordinationView_42269e26') : editorUiTextV1(getLang(), 'CoordinationView_a567bdaa')}
              </span>
            )}
          </div>
          {scene.summary && (
            <p className="text-[11px] text-text-muted line-clamp-2">{scene.summary}</p>
          )}
          {scene.conflict && (
            <div className="mt-1 text-[10px] text-red-400/80">
              {editorUiTextV1(getLang(), 'CoordinationView_73d413fa')}{scene.conflict}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// 节拍项组件
function BeatItem({ beat, index }: { beat: EmotionBeat; index: number }) {
  useTranslation()

  const emotionColor = getEmotionColor(beat.emotionTone)

  return (
    <div className="border border-border rounded p-2 bg-bg-card hover:border-accent/50 transition-colors">
      <div className="flex items-start gap-2">
        <span className="text-xs font-mono text-text-muted mt-0.5">{index + 1}</span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 mb-1">
            <span className="text-xs font-medium text-text-primary truncate">{beat.label}</span>
            {beat.emotionTone && (
              <span className={`text-[10px] px-1.5 py-0.5 rounded border ${emotionColor}`}>
                {beat.emotionTone}
              </span>
            )}
          </div>
          {beat.sceneGoal && (
            <p className="text-[11px] text-text-muted line-clamp-2">{beat.sceneGoal}</p>
          )}
          {beat.readerFeeling && (
            <div className="mt-1 text-[10px] text-pink-400/80">
              {editorUiTextV1(getLang(), 'CoordinationView_00f4e6d1')}{beat.readerFeeling}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default CoordinationView
