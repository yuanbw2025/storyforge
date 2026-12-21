import { referenceDimensionLabel } from '../../i18n/reference-dimensions'
import { renderProjectUiMessage } from '../../i18n/project-message-state'
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import {useTranslation as useSfHelperLocale} from "../../i18n"
import { ProjectCopyMessage as SfProjectMessage4 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
/**
 * Phase 28.2 — 结构化分析报告查看器
 *
 * 替代原 ChunkAnalysisViewer，新增：
 *  · 左侧 TOC 侧边导航（按维度分组 + 锚点跳转）
 *  · 合并视图（去重后按维度展示）+ 分块视图（原始逐块查看）
 *  · 角色合并卡片
 *  · 全书 AI 总结展示
 *  · 每条标注 chunk 来源
 */
import { useState, useMemo, useRef, useCallback, useEffect } from 'react'
import {
  AlertTriangle, Check, ChevronDown, ChevronRight, Loader2, RotateCcw, Sparkles,
  Users2, X,
} from 'lucide-react'
import type { Reference, ReferenceAnalysisRun, ReferenceChunkAnalysis, AnalysisDimension } from '../../lib/types'
import { DIMENSION_LABELS } from '../../lib/types/reference'
import {
  mergeAnalysisResults,
  collectCharacterCraftTexts,
  type MergedAnalysisResult, type MergedDimension, type AIMergedCharacter,
} from '../../lib/reference-analysis/merge-analysis'
import { useAIConfigStore } from '../../stores/ai-config'
import { useToast } from '../shared/Toast'
import type { ReferenceDerivedModeV1 } from '../../lib/reference-analysis/derived-agent-baseline'
import { useReferenceDerivedAI, type ReferenceDerivedLaneState } from './useReferenceDerivedAI'

const DIM_COLORS: Partial<Record<AnalysisDimension, string>> = {
  narrativeStyle:     'text-blue-400',
  openingTechnique:   'text-amber-400',
  plotStructure:      'text-green-400',
  pacingControl:      'text-lime-400',
  climaxDesign:       'text-orange-400',
  conflictEscalation: 'text-red-400',
  characterCraft:     'text-purple-400',
  dialogueTechnique:  'text-fuchsia-400',
  proseStyle:         'text-pink-400',
  emotionalBeats:     'text-rose-400',
  foreshadowing:      'text-cyan-400',
  worldBuilding:      'text-teal-400',
  otherTechniques:    'text-slate-400',
  historicalContext:   'text-[#C17D5E]',
  socialInstitutions: 'text-[#B06B7B]',
  dailyLife:          'text-[#7BA08A]',
  materialCulture:    'text-[#B08B6B]',
  languageCustoms:    'text-[#8B7BB0]',
}

interface Props {
  reference: Reference
  run: ReferenceAnalysisRun
  chunks: ReferenceChunkAnalysis[]
  isHistorical: boolean
}

export default function AnalysisReportViewer({ reference, run, chunks, isHistorical }: Props) {
  const toast = useToast()
  const aiConfig = useAIConfigStore(state => state.config)
  const { lang } = useSfHelperLocale()
  const [view, setView] = useState<'merged' | 'chunks'>('merged')
  const [activeDim, setActiveDim] = useState<string | null>(null)
  const [summaryJSON, setSummaryJSON] = useState(run.analysisSummary)
  const [charactersJSON, setCharactersJSON] = useState(run.mergedCharacters)
  const contentRef = useRef<HTMLDivElement>(null)

  const handleCommitted = useCallback((mode: ReferenceDerivedModeV1, resultJson: string) => {
    if (mode === 'summary') setSummaryJSON(resultJson)
    else setCharactersJSON(resultJson)
  }, [])
  const derivedAI = useReferenceDerivedAI({
    projectId: reference.projectId,
    analysisRunId: run.id!,
    aiConfig,
    onCommitted: handleCommitted,
    onError: message => toast.error({ render: renderProjectUiMessage(message) }),
  })

  useEffect(() => {
    setSummaryJSON(run.analysisSummary)
    setCharactersJSON(run.mergedCharacters)
  }, [run.id, run.analysisSummary, run.mergedCharacters])

  // 合并分析结果（维度部分本地去重；角色部分由 AI 聚合，见下）
  const merged = useMemo(
    () => mergeAnalysisResults(chunks, isHistorical, lang),
    [chunks, isHistorical, lang],
  )

  // 解析已有的 AI 角色聚合结果
  const aiCharacters = useMemo<AIMergedCharacter[]>(() => {
    if (!charactersJSON) return []
    try {
      const arr = JSON.parse(charactersJSON)
      return Array.isArray(arr) ? arr : []
    } catch { return [] }
  }, [charactersJSON])

  // 是否存在可供 AI 聚合的人物塑造分析
  const hasCharacterCraft = useMemo(
    () => collectCharacterCraftTexts(chunks).length > 0,
    [chunks],
  )

  // 解析已有的 AI 总结
  const summaryMap = useMemo<Record<string, string>>(() => {
    if (!summaryJSON) return {}
    try { return JSON.parse(summaryJSON) } catch { return {} }
  }, [summaryJSON])

  // 滚动到维度锚点
  const scrollToDim = useCallback((dimId: string) => {
    setActiveDim(dimId)
    const el = document.getElementById(`dim-${dimId}`)
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])

  const handleGenerateSummary = () => derivedAI.run('summary')

  // AI 角色卡聚合（替代正则抠名，彻底去重）
  const handleAggregateCharacters = () => derivedAI.run('characters')

  // 非空维度
  const nonEmptyDims = merged.dimensions.filter(d => d.items.length > 0)

  return (
    <div className="space-y-4" ref={contentRef}>
      {/* 顶部横向目录导航（原左侧竖栏移到上方，释放横向空间，便于阅读长分析内容） */}
      <div className="sticky top-0 z-10 -mx-0.5 px-0.5 py-2 bg-bg-base/85 backdrop-blur-sm border-b border-border flex flex-wrap items-center gap-1.5">
        <span className="text-[10px] text-text-muted uppercase tracking-wider mr-0.5"><SfProjectMessage3 id="/source_08dea40a54448a38774aa75c" /></span>

        {/* 总结区 */}
        {Object.keys(summaryMap).length > 0 && (
          <button
            onClick={() => {
              setView('merged')
              const el = document.getElementById('section-summary')
              el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }}
            className="px-2 py-1 text-xs rounded-md border border-accent/30 hover:bg-accent/10 text-accent transition-colors whitespace-nowrap"
          >
            <SfProjectMessage id="/source_ce0f89e1da3e12b4c7320ab4" /></button>
        )}

        {/* 角色区 */}
        {(aiCharacters.length > 0 || hasCharacterCraft) && (
          <button
            onClick={() => {
              setView('merged')
              const el = document.getElementById('section-characters')
              el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }}
            className="px-2 py-1 text-xs rounded-md border border-purple-400/30 hover:bg-purple-500/10 text-purple-400 transition-colors whitespace-nowrap"
          ><SfProjectMessage id="/source_e7716bd6926e0acb8ac879e4" params={{p0: (aiCharacters.length > 0 ? ` (${aiCharacters.length})` : '')}} /></button>
        )}

        {/* 维度列表 */}
        {nonEmptyDims.map(d => (
          <button
            key={d.dimension}
            onClick={() => { setView('merged'); scrollToDim(d.dimension) }}
            className={`px-2 py-1 text-xs rounded-md border transition-colors whitespace-nowrap ${
              activeDim === d.dimension
                ? 'bg-accent/10 text-accent border-accent/40'
                : 'border-border/60 hover:bg-bg-hover text-text-muted'
            }`}
          >
            <span className={DIM_COLORS[d.dimension] || ''}>●</span>{' '}
            {d.label}
            <span className="text-text-muted/50 ml-1">({d.items.length})</span>
          </button>
        ))}

        {/* 分块视图入口 */}
        <button
          onClick={() => setView('chunks')}
          className={`px-2 py-1 text-xs rounded-md border transition-colors whitespace-nowrap ${
            view === 'chunks' ? 'bg-accent/10 text-accent border-accent/40' : 'border-border/60 hover:bg-bg-hover text-text-muted'
          }`}
        ><SfProjectMessage id="/source_2fe8104cb3ef6012d283bc6e" params={{p0: (merged.totalChunks)}} /></button>
      </div>

      {/* 内容区（全宽） */}
      <div className="space-y-4">
        <p className="text-xs text-text-muted">
          <SfProjectMessage id="/source_6128e9f478cc87c0bfa97797" /></p>
        {/* 视图切换 + 总结按钮 */}
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex bg-bg-elevated rounded-lg p-0.5">
            <button
              onClick={() => setView('merged')}
              className={`px-3 py-1.5 text-xs rounded-md transition-colors ${
                view === 'merged' ? 'bg-accent text-white' : 'text-text-muted hover:text-text-primary'
              }`}
            >
              <SfProjectMessage id="/source_bf76bc4d4b04b8530af840e3" /></button>
            <button
              onClick={() => setView('chunks')}
              className={`px-3 py-1.5 text-xs rounded-md transition-colors ${
                view === 'chunks' ? 'bg-accent text-white' : 'text-text-muted hover:text-text-primary'
              }`}
            >
              <SfProjectMessage id="/source_a3a8cfc973c1cccba761ea05" /></button>
          </div>

          {view === 'merged' && (
            <button
              onClick={handleGenerateSummary}
              disabled={derivedAI.summary.busy || derivedAI.summary.candidate != null || nonEmptyDims.length === 0}
              className="flex items-center gap-1 px-3 py-1.5 text-xs bg-accent text-white rounded-lg hover:bg-accent-hover disabled:opacity-50 transition-colors"
            >
              {derivedAI.summary.busy
                ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                : <Sparkles className="w-3.5 h-3.5" />}
              {derivedAI.summary.busy ? <SfProjectMessage3 id="/source_af40633a3e415f3494abef31" /> : summaryJSON ? <SfProjectMessage2 id="/source_6f109675b86730968f126033" /> : <SfProjectMessage2 id="/source_4d6e57ce80a126a4588b475a" />}
            </button>
          )}
        </div>

        <ReferenceDerivedCandidatePanel
          mode="summary"
          lane={derivedAI.summary}
          onAccept={() => derivedAI.accept('summary')}
          onReject={() => derivedAI.reject('summary')}
          onRetry={() => derivedAI.retry('summary')}
          onAbandon={() => derivedAI.abandonUnsafe('summary')}
        />
        <ReferenceDerivedCandidatePanel
          mode="characters"
          lane={derivedAI.characters}
          onAccept={() => derivedAI.accept('characters')}
          onReject={() => derivedAI.reject('characters')}
          onRetry={() => derivedAI.retry('characters')}
          onAbandon={() => derivedAI.abandonUnsafe('characters')}
        />

        {view === 'merged' ? (
          <MergedView
            merged={merged}
            summaryMap={summaryMap}
            aiCharacters={aiCharacters}
            hasCharacterCraft={hasCharacterCraft}
            onAggregate={handleAggregateCharacters}
            aggregating={derivedAI.characters.busy}
            aggregatePending={derivedAI.characters.candidate != null}
          />
        ) : (
          <ChunkListView chunks={chunks} isHistorical={isHistorical} />
        )}
      </div>
    </div>
  )
}

function ReferenceDerivedCandidatePanel({
  mode,
  lane,
  onAccept,
  onReject,
  onRetry,
  onAbandon,
}: {
  mode: ReferenceDerivedModeV1
  lane: ReferenceDerivedLaneState
  onAccept: () => void
  onReject: () => void
  onRetry: () => void
  onAbandon: () => void
}) {
  const { lang } = useSfHelperLocale()

  if (!lane.candidate && lane.unsafeRunId == null && !lane.message) return null
  const label = mode === 'summary' ? getSfHelperCopy().text("/source_6dc3f863ceff95f51ea09dab") : getSfHelperCopy().text("/source_614bec60246ddf93314a2c7b")
  let preview: unknown = null
  try { preview = lane.candidate ? JSON.parse(lane.candidate.resultJson) : null } catch { /* verified runner owns parsing */ }

  return (
    <div
      className="rounded-xl border border-amber-400/30 bg-amber-500/5 p-3 space-y-3"
      data-testid={`reference-derived-${mode}-candidate`}
    >
      <div className="flex items-center gap-2">
        <Sparkles className="w-4 h-4 text-amber-400" />
        <h3 className="text-sm font-medium text-text-primary"><SfProjectMessage id="/source_810443fd8e793382ec2f704b" params={{p0: (label)}} /></h3>
        {lane.candidate && <span className="text-[10px] text-text-muted"><SfProjectMessage id="/source_232a9db3b39e2de488ccfa77" params={{p0: (lane.runId)}} /></span>}
      </div>
      {lane.message && <p className="text-xs text-text-muted">{lane.message}</p>}
      {lane.unsafeRunId != null && (
        <div className="flex items-start gap-2 text-xs text-amber-300">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span><SfProjectMessage id="/source_d2429ae7ebf30d81e9129c63" /></span>
        </div>
      )}
      {lane.candidate && mode === 'summary' && Boolean(preview) && typeof preview === 'object' && !Array.isArray(preview) && (
        <div className="space-y-2 max-h-72 overflow-y-auto">
          {Object.entries(preview as Record<string, unknown>).map(([key, value]) => (
            <div key={key} className="rounded-lg border border-border/40 bg-bg-surface p-2">
              <div className="text-[10px] text-amber-400 mb-1">{Object.prototype.hasOwnProperty.call(DIMENSION_LABELS, key) ? referenceDimensionLabel(lang, key as AnalysisDimension) : key}</div>
              <p className="text-xs text-text-primary whitespace-pre-wrap">{String(value)}</p>
            </div>
          ))}
        </div>
      )}
      {lane.candidate && mode === 'characters' && Array.isArray(preview) && (
        <div className="space-y-2 max-h-72 overflow-y-auto">
          {(preview as AIMergedCharacter[]).map(card => <AICharacterCard key={card.name} card={card} />)}
        </div>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        {lane.unsafeRunId != null && (
          <button
            type="button"
            onClick={onAbandon}
            disabled={lane.busy}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded border border-amber-400/40 text-amber-300 disabled:opacity-50"
          ><SfProjectMessage id="/source_d85193f72c573a6518d99cb7" params={{p0: (<X className="w-3.5 h-3.5" />)}} /></button>
        )}
        {lane.candidate && !lane.adoptionPending && (
          <>
            <button
              type="button"
              onClick={onReject}
              disabled={lane.busy}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded border border-border text-text-muted disabled:opacity-50"
            ><SfProjectMessage id="/source_d8a2f54e2b38325e80e91713" params={{p0: (<X className="w-3.5 h-3.5" />)}} /></button>
            <button
              type="button"
              onClick={onRetry}
              disabled={lane.busy}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded border border-border text-text-secondary disabled:opacity-50"
            ><SfProjectMessage id="/source_2e1d0930bcfbbafbb327df4a" params={{p0: (<RotateCcw className="w-3.5 h-3.5" />)}} /></button>
          </>
        )}
        {lane.candidate && (
          <button
            type="button"
            onClick={onAccept}
            disabled={lane.busy}
            className="inline-flex items-center gap-1 px-3 py-1 text-xs rounded bg-accent text-white disabled:opacity-50"
          >
            {lane.busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
            {lane.adoptionPending ? <SfProjectMessage2 id="/source_9907489e098322f3404215b5" /> : <SfProjectMessage4 id="/source_f5b25a2f1e5d6ea20ea51453" />}
          </button>
        )}
      </div>
    </div>
  )
}

// ── 合并视图 ─────────────────────────────────────────────────

function MergedView({
  merged, summaryMap, aiCharacters, hasCharacterCraft, onAggregate, aggregating, aggregatePending,
}: {
  merged: MergedAnalysisResult
  summaryMap: Record<string, string>
  aiCharacters: AIMergedCharacter[]
  hasCharacterCraft: boolean
  onAggregate: () => void
  aggregating: boolean
  aggregatePending: boolean
}) {
  const hasSummary = Object.keys(summaryMap).length > 0

  return (
    <div className="space-y-4">
      {/* AI 已读范围综合 */}
      {hasSummary && (
        <div id="section-summary" className="rounded-xl border border-accent/30 bg-accent/5 p-4 space-y-3">
          <h3 className="text-sm font-semibold text-accent flex items-center gap-1.5"><SfProjectMessage id="/source_d4b4c41d3a8c92a3aa519713" params={{p0: (<Sparkles className="w-4 h-4" />)}} /></h3>
          <div className="space-y-2">
            {merged.dimensions
              .filter(d => summaryMap[d.dimension])
              .map(d => (
                <div key={d.dimension} className="rounded-lg bg-bg-surface border border-border/40 p-3">
                  <div className={`text-xs font-medium mb-1 ${DIM_COLORS[d.dimension] || 'text-text-muted'}`}>
                    {d.label}
                  </div>
                  <p className="text-sm text-text-primary leading-relaxed whitespace-pre-wrap">
                    {summaryMap[d.dimension]}
                  </p>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* 角色合并卡片（AI 聚合去重） */}
      {(aiCharacters.length > 0 || hasCharacterCraft) && (
        <div id="section-characters" className="space-y-2">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm font-semibold text-purple-400 flex items-center gap-1.5"><SfProjectMessage id="/source_9624494fdfcfeea61c8c500d" params={{p0: (<Users2 className="w-4 h-4" />)}} /></h3>
            {hasCharacterCraft && (
              <button
                onClick={onAggregate}
                disabled={aggregating || aggregatePending}
                className="ml-auto inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg border border-purple-400/30 text-purple-400 hover:bg-purple-500/10 transition disabled:opacity-50"
              >
                {aggregating
                  ? <><SfProjectMessage id="/source_e510aca2af6b6f28eac2b2fc" params={{p0: (<Loader2 className="w-3.5 h-3.5 animate-spin" />)}} /></>
                  : aggregatePending
                    ? <><SfProjectMessage id="/source_53b58d61dfed90c988e04999" params={{p0: (<Sparkles className="w-3.5 h-3.5" />)}} /></>
                  : <><Sparkles className="w-3.5 h-3.5" /> {aiCharacters.length > 0 ? <SfProjectMessage2 id="/source_2951c88f7a76215c1c73a221" /> : <SfProjectMessage2 id="/source_5e9b1f4c50842e143e6a685b" />}</>}
              </button>
            )}
          </div>
          {aiCharacters.length > 0 ? (
            <div className="grid gap-2">
              {aiCharacters.map(card => (
                <AICharacterCard key={card.name} card={card} />
              ))}
            </div>
          ) : (
            <p className="text-xs text-text-muted leading-relaxed rounded-lg border border-dashed border-purple-400/20 bg-bg-surface px-3 py-2.5">
              <SfProjectMessage id="/source_8d4f0f71791069171010f220" /></p>
          )}
        </div>
      )}

      {/* 各维度 */}
      {merged.dimensions
        .filter(d => d.items.length > 0)
        .map(d => (
          <DimensionSection key={d.dimension} dim={d} />
        ))}
    </div>
  )
}

function DimensionSection({ dim }: { dim: MergedDimension }) {
  const { lang } = useSfHelperLocale()
  const [expanded, setExpanded] = useState(true)
  const [showAll, setShowAll] = useState(false)
  const displayItems = showAll ? dim.items : dim.items.slice(0, 5)
  const hasMore = dim.items.length > 5

  return (
    <div id={`dim-${dim.dimension}`} className="rounded-xl border border-border bg-bg-surface overflow-hidden">
      <button
        onClick={() => setExpanded(v => !v)}
        className="w-full flex items-center gap-2 px-4 py-3 hover:bg-bg-hover transition text-left"
      >
        {expanded ? <ChevronDown className="w-4 h-4 text-text-muted" /> : <ChevronRight className="w-4 h-4 text-text-muted" />}
        <span className={`text-sm font-semibold ${DIM_COLORS[dim.dimension] || 'text-text-primary'}`}>
          {referenceDimensionLabel(lang, dim.dimension)}
        </span>
        <span className="text-xs text-text-muted ml-auto"><SfProjectMessage id="/source_9c36867c2b56304c7c69aa03" params={{p0: (dim.items.length)}} /></span>
      </button>

      {expanded && (
        <div className="px-4 pb-4 space-y-2">
          {displayItems.map((item, i) => (
            <div key={i} className="rounded-lg border border-border/40 bg-bg-base px-3 py-2">
              <div className="flex items-center gap-1.5 text-[10px] text-text-muted mb-1">
                <span className="px-1.5 py-0.5 rounded bg-bg-elevated">{item.sourceLabel}</span>
              </div>
              <p className="text-sm text-text-primary leading-relaxed whitespace-pre-wrap">{item.text}</p>
            </div>
          ))}
          {hasMore && !showAll && (
            <button
              onClick={() => setShowAll(true)}
              className="text-xs text-accent hover:underline"
            ><SfProjectMessage id="/source_0d9127132f4fb86c8b7d87db" params={{p0: (dim.items.length - 5)}} /></button>
          )}
          {showAll && hasMore && (
            <button
              onClick={() => setShowAll(false)}
              className="text-xs text-text-muted hover:text-text-primary"
            >
              <SfProjectMessage3 id="/source_7f524904aed1e1dcd37a819a" /></button>
          )}
        </div>
      )}
    </div>
  )
}

function AICharacterCard({ card }: { card: AIMergedCharacter }) {
  const [expanded, setExpanded] = useState(false)

  return (
    <div className="rounded-lg border border-purple-400/20 bg-bg-surface overflow-hidden">
      <button
        onClick={() => setExpanded(v => !v)}
        className="w-full flex items-center gap-2 px-3 py-2 hover:bg-bg-hover transition text-left"
      >
        {expanded ? <ChevronDown className="w-3.5 h-3.5 text-text-muted shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 text-text-muted shrink-0" />}
        <span className="w-7 h-7 rounded-full bg-purple-500/15 text-purple-400 flex items-center justify-center text-xs font-bold shrink-0">
          {card.name.charAt(0)}
        </span>
        <span className="text-sm font-medium text-text-primary shrink-0">{card.name}</span>
        {card.role && (
          <span className="text-[10px] text-purple-400 bg-purple-500/10 px-1.5 py-0.5 rounded shrink-0">{card.role}</span>
        )}
        {card.summary && (
          <span className="text-[11px] text-text-muted truncate">{card.summary}</span>
        )}
      </button>
      {expanded && card.analysis && (
        <div className="px-3 pb-3">
          <div className="rounded bg-bg-base border border-border/30 px-2.5 py-2">
            <p className="text-xs text-text-primary leading-relaxed whitespace-pre-wrap">{card.analysis}</p>
          </div>
        </div>
      )}
    </div>
  )
}

// ── 分块视图 ─────────────────────────────────────────────────

function ChunkListView({ chunks, isHistorical }: { chunks: ReferenceChunkAnalysis[]; isHistorical: boolean }) {
  const { lang } = useSfHelperLocale()
  const sorted = useMemo(() => [...chunks].sort((a, b) => a.chunkIndex - b.chunkIndex), [chunks])
  const [selectedChunk, setSelectedChunk] = useState(0)

  const chunk = sorted[selectedChunk]
  if (!chunk) return null

  const histDims = new Set(['historicalContext', 'socialInstitutions', 'dailyLife', 'materialCulture', 'languageCustoms'])

  const visibleDimensions = (Object.keys(DIMENSION_LABELS) as AnalysisDimension[]).filter(dim => {
    if (isHistorical) return true
    return !histDims.has(dim)
  })

  return (
    <div className="space-y-3">
      {/* 块选择器 */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs text-text-muted"><SfProjectMessage id="/source_6841927d520fef3323bb6dc0" /></span>
        <div className="flex flex-wrap gap-1">
          {sorted.map((c, i) => (
            <button
              key={c.id}
              onClick={() => setSelectedChunk(i)}
              className={`px-2 py-0.5 text-xs rounded transition-colors ${
                i === selectedChunk
                  ? 'bg-accent text-white'
                  : 'bg-bg-elevated text-text-muted hover:text-text-secondary'
              }`}
            >
              {c.label || <SfProjectMessage2 id="/source_6fb0b768c3ca4e8e8b63ccc4" params={{p0: (`${(i + 1)}`)}} />}
            </button>
          ))}
        </div>
      </div>

      {/* 维度内容 */}
      <div className="space-y-1">
        {visibleDimensions.map(dim => {
          const content = chunk[dim]
          if (!content || content === '本块未涉及') return null

          return (
            <div key={dim} className="border border-border/40 rounded-lg overflow-hidden">
              <div className="px-3 py-2">
                <span className={`text-xs font-medium ${DIM_COLORS[dim] || 'text-text-muted'}`}>
                  {referenceDimensionLabel(lang, dim)}
                </span>
              </div>
              <div className="px-3 pb-3 text-sm text-text-primary leading-relaxed whitespace-pre-wrap">
                {content}
              </div>
            </div>
          )
        })}
      </div>

      {/* 精彩片段 */}
      {chunk.rawExcerpt && (
        <div className="border border-border/40 rounded-lg p-3">
          <h4 className="text-xs font-medium text-text-muted mb-1.5"><SfProjectMessage id="/source_449e2571ac54bba9b071ef46" /></h4>
          <div className="text-sm text-text-secondary italic leading-relaxed whitespace-pre-wrap">
            {chunk.rawExcerpt}
          </div>
        </div>
      )}
    </div>
  )
}
