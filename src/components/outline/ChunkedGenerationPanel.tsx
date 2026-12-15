import { renderProjectUiMessage } from "../../i18n/project-message-state"
import { getBlockLabels } from "../../lib/outline/generation-modes"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import {useTranslation as useSfHelperLocale} from "../../i18n"
import { ProjectCopyMessage as SfProjectMessage4, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useState, useEffect } from 'react'
import { Loader2, Sparkles, Check, ChevronRight, Layers, RotateCw, Star, StarOff, GitBranch, AlertCircle, CheckCircle } from 'lucide-react'
import type { ChunkedGenerationProgress, ChunkedGenerationResult, StoryArcCompliance } from '../../lib/outline/chunked-generator'
import type { DirectionTemplate } from '../../lib/outline/direction-template'
import { translateTrackName } from '../../lib/outline/direction-template'

// 故事线符合度显示组件
function StoryArcComplianceDisplay({ compliance }: { compliance?: StoryArcCompliance }) {
  if (!compliance) return null

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-success'
    if (score >= 60) return 'text-warning'
    return 'text-error'
  }

  const getScoreBg = (score: number) => {
    if (score >= 80) return 'bg-success/10'
    if (score >= 60) return 'bg-warning/10'
    return 'bg-error/10'
  }

  return (
    <div className="mt-2 pt-2 border-t border-border">
      <div className="flex items-center gap-1 text-[10px] text-accent mb-1">
        <GitBranch className="w-3 h-3" />
        <span className="font-medium"><SfProjectMessage id="/source_4b4811f87c8781ffc0363f3f" /></span>
        {compliance.storyArcStage && (
          <span className="text-text-muted">({compliance.storyArcStage})</span>
        )}
      </div>

      <div className="flex items-center gap-2">
        <div className={`px-2 py-0.5 rounded text-[10px] font-medium ${getScoreBg(compliance.score ?? 0)} ${getScoreColor(compliance.score ?? 0)}`}>
          {compliance.score == null ? <SfProjectMessage2 id="/source_151fe3822355cf3430194c80" /> : `${compliance.score}%`}
        </div>

        {compliance.coveredEvents.length > 0 && (
          <div className="flex items-center gap-1 text-[10px] text-success">
            <CheckCircle className="w-3 h-3" />
            <span><SfProjectMessage id="/source_404dc6f28c1c46159959ff7c" params={{p0: (compliance.coveredEvents.length)}} /></span>
          </div>
        )}

        {compliance.missingEvents.length > 0 && (
          <div className="flex items-center gap-1 text-[10px] text-warning">
            <AlertCircle className="w-3 h-3" />
            <span><SfProjectMessage id="/source_ca1820dcbbf69c3145ff5d97" params={{p0: (compliance.missingEvents.length)}} /></span>
          </div>
        )}
      </div>

      {compliance.missingEvents.length > 0 && (
        <div className="mt-1 text-[10px] text-warning"><SfProjectMessage id="/source_6c3592f2455f754941d7b819" params={{p0: (compliance.missingEvents.slice(0, 2).join('、')), p1: (compliance.missingEvents.length > 2 && '...')}} /></div>
      )}
    </div>
  )
}

interface Props {
  progress: ChunkedGenerationProgress | null
  result: ChunkedGenerationResult | null
  onSelectChoice: (choiceId: string) => void
  onCancel: () => void
  onApplyResult: () => void
  onRegenerate: () => void
  onToggleFavorite: (choiceId: string) => void
  favorites: Set<string>
  isRunning: boolean
  isRegenerating: boolean
}

export default function ChunkedGenerationPanel({
  progress,
  result,
  onSelectChoice,
  onCancel,
  onApplyResult,
  onRegenerate,
  onToggleFavorite,
  favorites,
  isRunning,
  isRegenerating,
}: Props) {
  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const [expandedBlocks, setExpandedBlocks] = useState<Set<number>>(new Set())

  useEffect(() => {
    if (progress?.waitingForChoice && progress.currentBlockIndex !== undefined) {
      setExpandedBlocks(prev => new Set([...prev, progress.currentBlockIndex]))
    }
  }, [progress?.waitingForChoice, progress?.currentBlockIndex])

  if (!progress && !result) return null

  if (result) {
    const totalChapters = result.totalChapters
    const completedBlocks = result.blocks.length

    return (
      <div className="space-y-3 rounded-lg border border-accent/30 bg-accent/5 px-3 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 text-success" />
            <span className="text-sm font-medium text-text-primary">{result.cancelled ? <SfProjectMessage2 id="/source_f82d45f675d8a200f7fcc4e0" /> : <SfProjectMessage2 id="/source_5a33041e3db0d6fdec9d6913" />}</span>
          </div>
          <div className="flex gap-2">
            <button
              onClick={onCancel}
              className="px-3 py-1.5 text-xs text-text-muted border border-border rounded hover:text-text-primary"
            >
              <SfProjectMessage3 id="/source_215e853d69bb5f2b982b1335" /></button>
            <button
              onClick={onApplyResult}
              disabled={isRunning}
              className="px-3 py-1.5 text-xs text-white bg-accent rounded hover:bg-accent-hover"
            >
              {isRunning ? <SfProjectMessage2 id="/source_d3b53e0e61b66cb8ae299cb4" /> : <SfProjectMessage2 id="/source_d9290e7baf98d5147ddf4925" />}
            </button>
          </div>
        </div>

        <div className="text-xs text-text-secondary"><SfProjectMessage id="/source_5557611e57cbf27c64e60d04" params={{p0: (completedBlocks), p1: (totalChapters)}} /></div>

        <div className="space-y-2">
          {result.blocks.map((block) => {
            const expectedCount = block.chapterRange[1] - block.chapterRange[0] + 1
            const actualCount = block.chapters.length
            const countDiff = actualCount - expectedCount
            const hasDiff = countDiff !== 0

            return (
              <div key={block.blockIndex} className="border border-border rounded-md overflow-hidden">
                <button
                  onClick={() => {
                    const next = new Set(expandedBlocks)
                    if (next.has(block.blockIndex)) next.delete(block.blockIndex)
                    else next.add(block.blockIndex)
                    setExpandedBlocks(next)
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 bg-bg-surface hover:bg-bg-hover transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <Layers className="w-3.5 h-3.5 text-accent" />
                    <span className="text-xs font-medium text-text-primary"><SfProjectMessage id="/source_7a4dad25c80a53c6691115ef" params={{p0: (block.blockIndex + 1), p1: (result.blockCount ? getBlockLabels(result.blockCount)[block.blockIndex] : block.blockLabel)}} /></span>
                    <span className="text-[10px] text-text-muted"><SfProjectMessage id="/source_050f8585195d0eb295b70f24" params={{p0: (block.chapterRange[0] + 1), p1: (block.chapterRange[1] + 1)}} /></span>
                    {hasDiff ? (
                      <span className={`text-[10px] px-1.5 py-0.5 rounded ${countDiff > 0 ? 'bg-warning/10 text-warning' : 'bg-info/10 text-info'}`}><SfProjectMessage id="/source_c65f498e8f27daac87003c88" params={{p0: (expectedCount), p1: (actualCount), p2: (countDiff > 0 ? `(+${countDiff})` : `(${countDiff})`)}} /></span>
                    ) : (
                      <span className="text-[10px] text-text-muted"><SfProjectMessage id="/source_0e89a500fe88df760a2ab53b" params={{p0: (actualCount)}} /></span>
                    )}
                  </div>
                  <ChevronRight
                    className={`w-3.5 h-3.5 text-text-muted transition-transform ${
                      expandedBlocks.has(block.blockIndex) ? 'rotate-90' : ''
                    }`}
                  />
                </button>
                {expandedBlocks.has(block.blockIndex) && (
                  <div className="px-3 py-2 bg-bg-elevated border-t border-border space-y-3">
                    {block.selectedChoice && (
                      <div>
                        <div className="text-[10px] text-text-muted mb-1"><SfProjectMessage id="/source_22ffd4b9f41006f1acb5d28b" /></div>
                        <div className="border border-accent/30 rounded-md p-2 bg-bg-surface">
                          <div className="text-xs font-medium text-text-primary mb-1">
                            《{block.selectedChoice.title}》
                          </div>
                          <DirectionTemplateDisplay template={block.selectedChoice.template} />
                          <div className="mt-2 pt-1 border-t border-border flex items-center justify-between text-[10px]">
                            <div className="text-text-muted"><SfProjectMessage id="/source_f00e736cd5996b060a521e4c" params={{p0: (<span className="text-accent">{translateTrackName(block.selectedChoice.focus.mainTrack)}</span>)}} /></div>
                            <TensionDisplay value={block.selectedChoice.focus.targetTension} compact />
                          </div>
                        </div>
                      </div>
                    )}
                    {block.chapters.length > 0 && (
                      <div>
                        <div className="text-[10px] text-text-muted mb-1"><SfProjectMessage id="/source_37f412171f684010df906925" params={{p0: (block.chapters.length)}} /></div>
                        <div className="space-y-1 max-h-60 overflow-y-auto">
                          {block.chapters.map((ch, idx) => (
                            <div key={idx} className="border border-border rounded px-2 py-1.5 bg-bg-surface">
                              <div className="text-xs text-text-primary font-medium">
                                {ch.title}
                              </div>
                              {ch.summary && (
                                <div className="text-[10px] text-text-secondary mt-0.5 line-clamp-2">
                                  {ch.summary}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  if (progress) {
    const { currentBlockIndex, totalBlocks, currentBlockLabel, stage, waitingForChoice, choices } = progress

    const currentChoice = choices?.[0]
    const favoriteChoices = choices?.filter(c => favorites.has(c.id)) ?? []

    return (
      <div className="space-y-3 rounded-lg border border-accent/30 bg-accent/5 px-3 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {isRunning && !isRegenerating && <Loader2 className="w-4 h-4 text-accent animate-spin" />}
            {isRegenerating && <Loader2 className="w-4 h-4 text-accent animate-spin" />}
            <span className="text-sm font-medium text-text-primary">
              {waitingForChoice ? <SfProjectMessage2 id="/source_ee9ac7e3bffddb562644143c" /> : <SfProjectMessage2 id="/source_307dc5474707c51ceb49cf0e" />}
            </span>
          </div>
          {!waitingForChoice && isRunning && (
            <button
              onClick={onCancel}
              className="px-2.5 py-1 text-xs text-text-muted border border-border rounded hover:text-text-primary"
            >
              <SfProjectMessage3 id="/source_215e853d69bb5f2b982b1335" /></button>
          )}
        </div>

        <div className="w-full bg-border rounded-full h-2">
          <div
            className="bg-accent h-2 rounded-full transition-all"
            style={{ width: `${((currentBlockIndex + (waitingForChoice ? 0.5 : 1)) / totalBlocks) * 100}%` }}
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-text-muted"><SfProjectMessage id="/source_410e0558d5c996563fd9dfe3" /></span>
            <span className="text-accent font-medium">
              {currentBlockIndex + 1} / {totalBlocks}
            </span>
            <span className="text-text-muted">·</span>
            <span className="text-text-primary">{getBlockLabels(totalBlocks)[currentBlockIndex] ?? currentBlockLabel}</span>
          </div>
          <div className="text-xs text-text-secondary">{renderProjectUiMessage(stage)()}</div>
        </div>

        {waitingForChoice && currentChoice && (
          <div className="space-y-3 border-t border-accent/20 pt-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-accent" />
                <span className="text-xs font-medium text-text-primary"><SfProjectMessage id="/source_4bd62c41f7b7497f3e15e67a" /></span>
              </div>
              <div className="text-[10px] text-text-muted"><SfProjectMessage id="/source_e31f0340ca1f4761d544e99b" params={{p0: (favoriteChoices.length)}} /></div>
            </div>

            <div className="border border-accent/30 rounded-md overflow-hidden bg-bg-surface">
              <div className="p-3">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="text-sm font-medium text-text-primary flex-1">
                    《{currentChoice.title}》
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button
                      onClick={() => onToggleFavorite(currentChoice.id)}
                      className={`p-1 rounded transition-colors ${
                        favorites.has(currentChoice.id)
                          ? 'text-yellow-500'
                          : 'text-text-muted hover:text-yellow-500'
                      }`}
                      title={favorites.has(currentChoice.id) ? sfProjectCopy2.text("/source_dca60869e7d26839d6bb6310") : sfProjectCopy2.text("/source_c4fc79ee920879f57dbd65aa")}
                    >
                      {favorites.has(currentChoice.id) ? <Star className="w-4 h-4 fill-current" /> : <StarOff className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <DirectionTemplateDisplay template={currentChoice.template} />

                <div className="mt-2 pt-2 border-t border-border flex items-center justify-between text-[10px]">
                  <div className="text-text-muted"><SfProjectMessage id="/source_f00e736cd5996b060a521e4c" params={{p0: (<span className="text-accent">{translateTrackName(currentChoice.focus.mainTrack)}</span>)}} /></div>
                  <TensionDisplay value={currentChoice.focus.targetTension} />
                </div>

                {/* 故事线符合度 */}
                <StoryArcComplianceDisplay compliance={currentChoice.storyArcCompliance} />
              </div>

              <div className="border-t border-border flex">
                <button
                  onClick={onRegenerate}
                  disabled={isRegenerating}
                  className="flex-1 py-2 text-xs text-text-muted hover:text-accent hover:bg-accent/10 transition-colors flex items-center justify-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed border-r border-border"
                  title={sfProjectCopy.text("/source_9a55fcf45562fd867206cb41")}
                >
                  <RotateCw className={`w-3 h-3 ${isRegenerating ? 'animate-spin' : ''}`} />
                  {isRegenerating ? <SfProjectMessage4 id="/source_c555c221bf2192cd1f035bb8" /> : <SfProjectMessage3 id="/source_3ea55e4e66ad255c9646a1ab" />}
                </button>
                <button
                  onClick={() => onSelectChoice(currentChoice.id)}
                  className="flex-1 py-2 text-xs text-accent hover:bg-accent/10 transition-colors flex items-center justify-center gap-1"
                  title={sfProjectCopy.text("/source_13dc9109ba984f783fadb5e9")}
                ><SfProjectMessage id="/source_9758155101c47f34223365e7" params={{p0: (<Check className="w-3 h-3" />)}} /></button>
              </div>
            </div>

            {favoriteChoices.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-medium text-text-muted flex items-center gap-1"><SfProjectMessage id="/source_4c2dbe4ba210e5a4b02ed372" params={{p0: (<Star className="w-3 h-3 text-yellow-500 fill-current" />)}} /></div>
                <div className="space-y-1.5">
                  {favoriteChoices.map((choice) => (
                    <div key={choice.id} className="border border-border rounded-md overflow-hidden bg-bg-elevated">
                      <div className="p-2">
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <div className="text-xs font-medium text-text-primary">
                            《{choice.title}》
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => onToggleFavorite(choice.id)}
                              className="p-0.5 rounded text-yellow-500 hover:bg-yellow-500/10"
                              title={sfProjectCopy.text("/source_dca60869e7d26839d6bb6310")}
                            >
                              <Star className="w-3 h-3 fill-current" />
                            </button>
                          </div>
                        </div>
                        <div className="text-[10px] text-text-secondary line-clamp-2">
                          {choice.template.coreConflict || choice.description}
                        </div>
                        <div className="mt-1.5 flex items-center justify-between">
                          <div className="text-[10px] text-text-muted flex items-center gap-1">
                            {translateTrackName(choice.focus.mainTrack)}
                            <span className="text-text-muted">·</span>
                            <TensionDisplay value={choice.focus.targetTension} compact />
                          </div>
                          <button
                            onClick={() => onSelectChoice(choice.id)}
                            className="text-[10px] text-accent hover:underline"
                          >
                            <SfProjectMessage id="/source_ea18760322ebd3f0fbe75ec6" /></button>
                        </div>

                        {/* 收藏方案的故事线符合度 */}
                        <StoryArcComplianceDisplay compliance={choice.storyArcCompliance} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="text-[10px] text-text-muted text-center">
              <SfProjectMessage id="/source_8a1f0f515a135085c84c928b" /></div>
          </div>
        )}

        {!waitingForChoice && !isRunning && (
          <div className="text-xs text-accent"><SfProjectMessage id="/source_f22f1a5f123e27c28d4b33e3" /></div>
        )}
      </div>
    )
  }

  return null
}

function TensionDisplay({ value, compact }: { value: number; compact?: boolean }) {
  useSfHelperLocale()

  const tooltip = getSfHelperCopy().text("/source_a31e815954be4973c88b014b",{p0:(`${(value)}`)})

  return (
    <span
      className={`text-accent font-medium cursor-help ${compact ? '' : ''}`}
      title={tooltip}
    ><SfProjectMessage id="/source_f89c6e1083a1e4845e62f0ac" params={{p0: (value)}} /></span>
  )
}

function DirectionTemplateDisplay({
  template,
}: {
  template: DirectionTemplate
}) {
  const [expanded, setExpanded] = useState(false)
  const hasContent = template.coreConflict || template.characterChange || template.keyEvents.length > 0

  if (!hasContent) {
    return (
      <div className="text-xs text-text-secondary line-clamp-3">
        {template.title || <SfProjectMessage2 id="/source_276a8b4dd30c351796739e7c" />}
      </div>
    )
  }

  return (
    <div className="text-xs text-text-secondary space-y-1">
      {template.coreConflict && (
        <div className="flex gap-1">
          <span className="text-text-muted flex-shrink-0 w-12"><SfProjectMessage id="/source_402d9dea1d5291cc707c5d54" /></span>
          <span className={expanded ? '' : 'line-clamp-2'}>{template.coreConflict}</span>
        </div>
      )}
      {template.characterChange && (
        <div className="flex gap-1">
          <span className="text-text-muted flex-shrink-0 w-12"><SfProjectMessage3 id="/source_fde9eaecb1fb6f56f1d845e3" /></span>
          <span className={expanded ? '' : 'line-clamp-2'}>{template.characterChange}</span>
        </div>
      )}
      {template.keyEvents.length > 0 && (
        <div>
          <div className="flex items-center justify-between">
            <span className="text-text-muted"><SfProjectMessage id="/source_0c2a0e2ea928061c371d2d0c" /></span>
            {template.keyEvents.length > 3 && (
              <button
                onClick={() => setExpanded(!expanded)}
                className="text-[10px] text-accent hover:underline"
              >
                {expanded ? <SfProjectMessage3 id="/source_7f524904aed1e1dcd37a819a" /> : <SfProjectMessage2 id="/source_d64fddca081eac6fa8baa9a0" params={{p0: (`${(template.keyEvents.length)}`)}} />}
              </button>
            )}
          </div>
          <div className="pl-4 space-y-0.5 mt-0.5">
            {(expanded ? template.keyEvents : template.keyEvents.slice(0, 3)).map((event, i) => (
              <div key={i} className={expanded ? 'text-text-secondary' : 'text-text-secondary line-clamp-1'}>• {event}</div>
            ))}
            {!expanded && template.keyEvents.length > 3 && (
              <button
                onClick={() => setExpanded(true)}
                className="text-[10px] text-accent hover:underline mt-0.5"
              ><SfProjectMessage id="/source_0914fcc7704dabf338dbed9f" params={{p0: (template.keyEvents.length - 3)}} /></button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
