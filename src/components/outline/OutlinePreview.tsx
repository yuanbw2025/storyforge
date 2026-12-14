import { useTranslation } from '../../i18n'
import { getProjectCopy as getSfPanelCopy } from "../../i18n/project-copy-browser"
import { ProjectCopyText as SfPanelText } from "../../i18n/project-copy-value"
import { renderProjectUiMessage as renderSfPanelMessage, preserveProjectUiMessage as preserveSfPanelMessage, useProjectMessageState as useSfPanelMessageState } from "../../i18n/project-message-state"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
/**
 * 大纲预览面板 — Phase D3
 *
 * 一个章节的完整信息聚合视图：
 * - 章节标题 + 摘要
 * - 开头衔接 + 结尾悬念
 * - 出场角色列表
 * - 相关伏笔（埋设/呼应/回收）
 * - 场景地点 + 情绪走向
 */
import { useMemo } from 'react'
import { X, MapPin, Users, BookOpen, Zap, TrendingUp, Bookmark } from 'lucide-react'
import { useDetailedOutlineStore } from '../../stores/detailed-outline'
import { useCharacterStore } from '../../stores/character'
import { useForeshadowStore } from '../../stores/foreshadow'
import { useOutlineStore } from '../../stores/outline'
import { useChapterStore } from '../../stores/chapter'
import { parseForeshadowEchoChapterIds } from '../../lib/foreshadow/context'
import type { EmotionArc, ScenePace } from '../../lib/types'
import { useAuthorRecordSavesV1 } from '../shared/AuthorRecordSaveScope'
import AcknowledgedTextField from '../shared/AcknowledgedTextField'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'

interface Props {
  /** 当前章节的 outlineNodeId */
  outlineNodeId: number
  /** 关闭回调 */
  onClose: () => void
}

const EMOTION_LABELS: Record<EmotionArc, { label: string; color: string }> = {
  rising:  { get label() { return getSfPanelCopy().text("/source_07e438ec0475317ac1a8ddb7") }, color: 'text-success' },
  falling: { get label() { return getSfPanelCopy().text("/source_76882bb5330722f6aada004c") }, color: 'text-info' },
  flat:    { get label() { return getSfPanelCopy().text("/source_53b7f840409de13530bf366b") }, color: 'text-text-muted' },
  wave:    { get label() { return getSfPanelCopy().text("/source_f99730a83f7de6b0e55a6fa9") }, color: 'text-warning' },
  climax:  { get label() { return getSfPanelCopy().text("/source_712ba0479edb9deb5f67d637") }, color: 'text-error' },
}

const PACE_COLORS: Record<ScenePace, string> = {
  slow:   'bg-info/15 text-info',
  medium: 'bg-text-muted/15 text-text-secondary',
  fast:   'bg-warning/15 text-warning',
  climax: 'bg-error/15 text-error',
}



export default function OutlinePreview({ outlineNodeId, onClose }: Props) {
 const { lang } = useTranslation()
 const sfDisplayCopy=useSfDisplayCopy()
const PACE_LABELS: Record<ScenePace, string> = {
  slow: getSfPanelCopy().text("/source_10ffd2636b0db642b0bc3733"), medium: getSfPanelCopy().text("/source_ed420b1dd2740b8fff6c0139"), fast: getSfPanelCopy().text("/source_63aafe3681387b29ab3e7c1a"), climax: sfDisplayCopy.text("/source_a3dd2da9ba4c82368d19cbc4"),
}

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const { nodes, updateNode } = useOutlineStore()
  const { detailedOutlines } = useDetailedOutlineStore()
  const { characters } = useCharacterStore()
  const { foreshadows } = useForeshadowStore()
  const { chapters } = useChapterStore()

  const node = nodes.find(n => n.id === outlineNodeId)
  const detail = detailedOutlines.find(d => d.outlineNodeId === outlineNodeId)
  const chapterId = chapters.find(ch => ch.outlineNodeId === outlineNodeId)?.id ?? null

  // FB-3:章节大纲(摘要)可手动编辑 —— 此前只读显示,用户无法改了再用。
  const localSave = useAuthorRecordSavesV1('outlineNodes', node)
  const [closeError, setCloseError] = useSfPanelMessageState('')

  // 查找关联角色
  const appearingChars = useMemo(() => {
    if (!detail?.appearingCharacterIds?.length) return []
    return detail.appearingCharacterIds
      .map(id => characters.find(c => c.id === id))
      .filter(Boolean)
  }, [detail?.appearingCharacterIds, characters])

  // 查找关联伏笔
  const relatedForeshadows = useMemo(() => {
    if (!detail?.foreshadowIds?.length) return []
    return detail.foreshadowIds
      .map(id => foreshadows.find(f => f.id === id))
      .filter(Boolean)
  }, [detail?.foreshadowIds, foreshadows])

  // 本章涉及的伏笔（伏笔表存 chapter.id，不是 outlineNodeId）
  const chapterForeshadows = useMemo(() => {
    if (chapterId == null) return []
    return foreshadows.filter(f =>
      f.plantChapterId === chapterId ||
      f.resolveChapterId === chapterId ||
      f.expectedResolveChapterId === chapterId ||
      parseForeshadowEchoChapterIds(f.echoChapterIds).includes(chapterId)
    )
  }, [foreshadows, chapterId])

  // 合并两个来源的伏笔（去重）
  const allForeshadows = useMemo(() => {
    const map = new Map<number, typeof foreshadows[0]>()
    for (const f of [...relatedForeshadows, ...chapterForeshadows]) {
      if (f && f.id) map.set(f.id, f)
    }
    return Array.from(map.values())
  }, [relatedForeshadows, chapterForeshadows])

  if (!node) return null

  return (
    <div aria-label={sfProjectCopy.text("/source_145f8b9e81da631d324a866c")} className="bg-bg-surface border border-border rounded-xl overflow-hidden shadow-lg">
      {/* 头部 */}
      <div className="flex items-center justify-between px-4 py-3 bg-bg-elevated border-b border-border">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-accent" />
          <h3 className="text-sm font-bold text-text-primary">{node.title}</h3>
        </div>
        <button aria-label={sfProjectCopy.text("/source_313c9abaca1cce5cf44876d7")} onClick={() => {
          void flushPendingEditsV1().then(onClose).catch(cause => setCloseError(preserveSfPanelMessage(cause, cause instanceof Error ? cause.message : new SfPanelText("/source_c08d495786d3b74f1a120837", "章节摘要尚未保存，输入已保留。"))))
        }} className="p-1 text-text-muted hover:text-text-primary rounded transition-colors">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 space-y-4 max-h-[60vh] overflow-y-auto">
        {closeError && <p role="alert" className="text-xs text-error">{closeError}</p>}
        {/* 章节摘要(章节大纲)— FB-3:可手动编辑,失焦自动保存 */}
        {(
          <div>
            <SectionLabel icon={<BookOpen className="w-3 h-3" />} label={sfProjectCopy.text("/source_edb0ff72d26a74d0e7a3eacf")} />
            <AcknowledgedTextField key={node.id} label={sfProjectCopy.text("/source_7c9cd38b2c1a772da4b463d4")} value={node.summary} localSave={localSave('summary')} markdownRead
              onCommit={(summary, expected, intent) => {
                if (node.id == null) throw new SfProjectCopyError("/source_87a942b974d5af6dbb3e4d30", '原章纲已不存在，摘要输入已保留。')
                const options = { expected: { summary: expected as string } }
                if (!intent) return updateNode(node.id, { summary }, options)
                const { projectId, worldId, workId } = intent.expected.identity
                return updateNode(node.id, { summary }, { ...options, scope: { projectId, worldId, workId }, confirmation: intent })
              }}
              rows={3}
              placeholder={sfProjectCopy.text("/source_19bd3afcd074178024ec6d41")}
              className="w-full px-2 py-1.5 bg-bg-base border border-border rounded text-sm text-text-secondary leading-relaxed resize-y focus:outline-none focus:border-accent"
            />
          </div>
        )}

        {/* 开头衔接 + 结尾悬念 */}
        {(detail?.openingHook || detail?.endingCliffhanger) && (
          <div className="grid grid-cols-2 gap-3">
            {detail.openingHook && (
              <div className="bg-bg-base rounded-lg p-3">
                <span className="text-[10px] font-medium text-accent uppercase tracking-wide"><SfProjectMessage2 id="/source_c8432ceb4bc381114f571579" /></span>
                <p className="text-xs text-text-primary mt-1">{detail.openingHook}</p>
              </div>
            )}
            {detail.endingCliffhanger && (
              <div className="bg-bg-base rounded-lg p-3">
                <span className="text-[10px] font-medium text-warning uppercase tracking-wide"><SfProjectMessage2 id="/source_6e41a0934a005569c8bd19f9" /></span>
                <p className="text-xs text-text-primary mt-1">{detail.endingCliffhanger}</p>
              </div>
            )}
          </div>
        )}

        {/* 场景地点 + 情绪走向 */}
        <div className="flex items-center gap-4 flex-wrap">
          {detail?.sceneLocation && (
            <div className="flex items-center gap-1.5 text-xs text-text-secondary">
              <MapPin className="w-3 h-3" />
              <span>{detail.sceneLocation}</span>
            </div>
          )}
          {detail?.emotionArc && (
            <span className={`text-xs ${EMOTION_LABELS[detail.emotionArc]?.color || ''}`}>
              {EMOTION_LABELS[detail.emotionArc]?.label || detail.emotionArc}
            </span>
          )}
        </div>

        {/* 出场角色 */}
        {appearingChars.length > 0 && (
          <div>
            <SectionLabel icon={<Users className="w-3 h-3" />} label={sfProjectCopy2.text("/source_7fa6c679b053934d46fae513", {p0: (`${(appearingChars.length)}`)})} />
            <div className="flex flex-wrap gap-1.5">
              {appearingChars.map(c => c && (
                <span key={c.id} className="inline-flex items-center gap-1 px-2 py-1 bg-accent/10 text-accent text-xs rounded-full">
                  {c.name}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* 相关伏笔 */}
        {allForeshadows.length > 0 && (
          <div>
            <SectionLabel icon={<Bookmark className="w-3 h-3" />} label={sfProjectCopy2.text("/source_9ad670541ba92bb1cf60b4aa", {p0: (`${(allForeshadows.length)}`)})} />
            <div className="space-y-1">
              {allForeshadows.map(f => {
                let role: string | SfPanelText = ''
                if (chapterId != null && f.plantChapterId === chapterId) role = new SfPanelText("/source_1267498820d61344ec5cf762", "埋设")
                else if (chapterId != null && (f.resolveChapterId === chapterId || f.expectedResolveChapterId === chapterId)) role = new SfPanelText("/source_52ebc60e96e66fe6e42980de", "回收")
                else role = new SfPanelText("/source_016deee9c1c2452f7f6fb1a8", "呼应")

                const roleColors: Record<string, string> = {
                  '埋设': 'bg-info/15 text-info',
                  '回收': 'bg-success/15 text-success',
                  '呼应': 'bg-warning/15 text-warning',
                }

                return (
                  <div key={f.id} className="flex items-center gap-2 text-xs">
                    <span className={`px-1.5 py-0.5 rounded text-[10px] ${roleColors[String(role)] || ''}`}>{renderSfPanelMessage(role)()}</span>
                    <span className="text-text-primary font-medium">{f.name}</span>
                    <span className="text-text-muted truncate flex-1">{f.description}</span>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* 场景列表 */}
        {detail?.scenes && detail.scenes.length > 0 && (
          <div>
            <SectionLabel icon={<Zap className="w-3 h-3" />} label={sfProjectCopy2.text("/source_2dd27054b7651be41bdb0ce8", {p0: (`${(detail.scenes.length)}`)})} />
            <div className="space-y-1.5">
              {detail.scenes.map((s, idx) => (
                <div key={s.sceneId} className="flex items-start gap-2 text-xs">
                  <span className="text-text-muted w-4 text-right shrink-0 mt-0.5">{idx + 1}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-text-primary font-medium">{s.title}</span>
                      <span className={`px-1 py-0.5 rounded text-[10px] ${PACE_COLORS[s.pace]}`}>
                        {PACE_LABELS[s.pace]}
                      </span>
                      {s.estimatedWords > 0 && (
                        <span className="text-text-muted"><SfProjectMessage id="/source_b3495bda667ccf5763eabc2d" params={{p0: (s.estimatedWords)}} /></span>
                      )}
                    </div>
                    {s.summary && <p className="text-text-muted mt-0.5">{s.summary}</p>}
                  </div>
                </div>
              ))}
              <div className="text-xs text-text-muted text-right pt-1 border-t border-border"><SfProjectMessage id="/source_618b761d4a5982caf1dae53e" params={{p0: (<TrendingUp className="w-3 h-3 inline mr-1" />), p1: (detail.scenes.reduce((s, sc) => s + (sc.estimatedWords || 0), 0).toLocaleString(lang))}} /></div>
            </div>
          </div>
        )}

        {/* 空状态 */}
        {!detail && !node.summary && (
          <div className="text-center py-8 text-text-muted text-sm">
            <SfProjectMessage id="/source_87838f2c239e6fa9ea447d93" /></div>
        )}
      </div>
    </div>
  )
}

function SectionLabel({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <div className="flex items-center gap-1.5 text-[10px] font-semibold text-text-muted uppercase tracking-wide mb-1.5">
      {icon}
      {label}
    </div>
  )
}
