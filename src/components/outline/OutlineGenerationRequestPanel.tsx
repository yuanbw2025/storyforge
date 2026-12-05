import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import {useTranslation as useSfHelperLocale} from "../../i18n"
import { ProjectCopyMessage as SfProjectMessage4 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { useState, useEffect } from 'react'
import { Settings2 } from 'lucide-react'
import type { PreparedGenerationContext, OutlineGenerationRequest } from '../../lib/outline/generation-request'
import type { GenerationMode, ChunkedGenerationConfig } from '../../lib/outline/generation-modes'
import { DEFAULT_CHUNKED_CONFIG } from '../../lib/outline/generation-modes'
import type { ChatMessage } from '../../lib/types'
import PromptPreviewGate from '../shared/PromptPreviewGate'
import OutlineGenerationBasis from './OutlineGenerationBasis'

interface Props {
  request: OutlineGenerationRequest
  preparedContext: PreparedGenerationContext | null
  loading: boolean
  error: string
  onRetry: () => void
  onCancel: () => void
  onConfirm: (mode?: GenerationMode, chunkedConfig?: ChunkedGenerationConfig) => void
  messages?: ChatMessage[] | null
  transparentMode?: boolean
  promptReviewOpen?: boolean
  onTransparentModeChange?: (enabled: boolean) => void
  onClosePromptReview?: () => void
  onConfirmMessages?: (messages: ChatMessage[]) => void
}

function requestTitle(request: OutlineGenerationRequest): string {
  if (request.kind === 'volumes') return getSfHelperCopy().text("/source_802069e3c9f47cdf9024f94e")
  if (request.kind === 'chapters') return getSfHelperCopy().text("/source_7d1be54bb071f04abdfa77dc")
  if (request.kind === 'single-volume') return getSfHelperCopy().text("/source_273a4b44ec5df101f1289bd7")
  return getSfHelperCopy().text("/source_d072718d443ff36d78baa06a")
}

export default function OutlineGenerationRequestPanel({
  request,
  preparedContext,
  loading,
  error,
  onRetry,
  onCancel,
  onConfirm,
  messages = null,
  transparentMode = false,
  promptReviewOpen = false,
  onTransparentModeChange,
  onClosePromptReview,
  onConfirmMessages,
}: Props) {
  useSfHelperLocale()
  const GENERATION_MODE_LABELS: Record<GenerationMode, { label: string; description: string }> = {
  quick: {
    label: getSfHelperCopy().text("/source_893819bb34b0ed4f90fecfaa"),
    description: getSfHelperCopy().text("/source_bf005744ae6f8d0d13e92260"),
  },
  chunked: {
    label: getSfHelperCopy().text("/source_bbe5ea8e6d117e790f0224e2"),
    description: getSfHelperCopy().text("/source_24d017cdd67452fb476d85a4"),
  },
}


  const isChapterBatch = request.kind === 'chapters'
  const chapterRequest = isChapterBatch ? request : null
  const [mode, setMode] = useState<GenerationMode>(chapterRequest?.mode ?? 'quick')
  const [chunkedConfig, setChunkedConfig] = useState<ChunkedGenerationConfig>(
    chapterRequest?.chunkedConfig ?? DEFAULT_CHUNKED_CONFIG
  )

  useEffect(() => {
    const isChapter = request.kind === 'chapters'
    setMode(isChapter ? request.mode ?? 'quick' : 'quick')
    setChunkedConfig(isChapter ? request.chunkedConfig ?? DEFAULT_CHUNKED_CONFIG : DEFAULT_CHUNKED_CONFIG)
  }, [request])

  if (promptReviewOpen && messages && onClosePromptReview && onConfirmMessages) {
    return (
      <div className="rounded-lg border border-accent/30 bg-accent/5 px-3 py-3">
        <PromptPreviewGate
          messages={messages}
          onBack={onClosePromptReview}
          onConfirm={onConfirmMessages}
        />
      </div>
    )
  }

  const handleConfirm = () => {
    if (isChapterBatch) {
      onConfirm(mode, chunkedConfig)
    } else {
      onConfirm()
    }
  }

  return (
    <div className="space-y-3 rounded-lg border border-accent/30 bg-accent/5 px-3 py-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="text-xs leading-5 text-text-secondary">
          <span className="font-medium text-text-primary">{requestTitle(request)}</span>
          <span className="ml-2">
            {request.kind === 'single-chapter'
              ? <SfProjectMessage2 id="/source_72e7e16aa99b735d16046044" />
              : <SfProjectMessage2 id="/source_e3758b97408ddff294a3d7ec" />}
          </span>
        </div>
        <div className="flex shrink-0 flex-wrap justify-end gap-2">
          {error && (
            <button
              onClick={onRetry}
              className="px-2.5 py-1 text-xs text-accent border border-accent/30 rounded hover:bg-accent/10"
            >
              <SfProjectMessage4 id="/source_a6b84755c94917ad232aae7b" /></button>
          )}
          <button
            onClick={onCancel}
            className="px-2.5 py-1 text-xs text-text-muted border border-border rounded hover:text-text-primary"
          >
            <SfProjectMessage3 id="/source_215e853d69bb5f2b982b1335" /></button>
          <button
            onClick={handleConfirm}
            disabled={loading || Boolean(error) || !preparedContext}
            className="px-2.5 py-1 text-xs text-white bg-accent rounded hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
          >
            {transparentMode && mode !== 'chunked' ? <SfProjectMessage2 id="/source_f1447eabaa3e6afccd54ca28" /> : <SfProjectMessage2 id="/source_a83a7f718ea725ddd9d67eca" />}
          </button>
        </div>
      </div>

      {isChapterBatch && (
        <div className="border-t border-accent/20 pt-3 space-y-3">
          <div>
            <div className="flex items-center gap-1.5 mb-2">
              <Settings2 className="w-3.5 h-3.5 text-accent" />
              <span className="text-xs font-medium text-text-primary"><SfProjectMessage id="/source_29ccb41251806b08c068a25a" /></span>
            </div>
            <div className="flex gap-2">
              {(Object.keys(GENERATION_MODE_LABELS) as GenerationMode[]).map(m => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  className={`flex-1 px-3 py-2 rounded-md border text-left transition-colors ${
                    mode === m
                      ? 'border-accent bg-accent/10 text-accent'
                      : 'border-border bg-bg-surface text-text-secondary hover:border-accent/50'
                  }`}
                >
                  <div className="text-xs font-medium">{GENERATION_MODE_LABELS[m].label}</div>
                  <div className="text-[10px] text-text-muted mt-0.5">{GENERATION_MODE_LABELS[m].description}</div>
                </button>
              ))}
            </div>
          </div>

          {mode === 'chunked' && (
            <div className="bg-bg-surface border border-border rounded-md p-3 space-y-3">
              <div className="text-xs font-medium text-text-primary"><SfProjectMessage id="/source_3891940fd8122f34b2cad343" /></div>
              <div className="space-y-2">
                <label className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-text-muted"><SfProjectMessage id="/source_3a0fb74abe2460b648d79ef0" /></span>
                    <span className="text-[10px] text-accent font-medium"><SfProjectMessage id="/source_e9501e7e2490c2c742a8af34" params={{p0: (chunkedConfig.blockCount)}} /></span>
                  </div>
                  <input
                    type="range"
                    min={3}
                    max={7}
                    step={1}
                    value={chunkedConfig.blockCount}
                    onChange={e => setChunkedConfig(prev => ({ ...prev, blockCount: Number(e.target.value) }))}
                    className="w-full h-1.5 bg-border rounded-lg appearance-none cursor-pointer accent-accent"
                  />
                  <div className="flex justify-between text-[10px] text-text-muted">
                    <span><SfProjectMessage id="/source_13f0ff08284f365a506db048" /></span>
                    <span><SfProjectMessage id="/source_88fc963a363edb88e7d194a9" /></span>
                    <span><SfProjectMessage id="/source_bf46d5b292aed9f5e67a1a28" /></span>
                  </div>
                </label>
                <label className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-text-muted"><SfProjectMessage id="/source_29ccb41251806b08c068a25a" /></span>
                    <span className="text-[10px] text-accent font-medium"><SfProjectMessage id="/source_d74cb48e0e152d8f7575b0b2" /></span>
                  </div>
                  <div className="text-[10px] text-text-muted leading-tight">
                    <SfProjectMessage id="/source_aeb77af1a15910223bf636c8" /></div>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={chunkedConfig.enableNarrativeEngine}
                    onChange={e => setChunkedConfig(prev => ({ ...prev, enableNarrativeEngine: e.target.checked }))}
                    className="w-3.5 h-3.5 rounded border-border text-accent focus:ring-accent"
                  />
                  <div className="flex flex-col">
                    <span className="text-[10px] text-text-muted whitespace-nowrap"><SfProjectMessage id="/source_3918dbc1fd6ca79fd4101689" /></span>
                    <span className="text-[9px] text-text-muted/70 leading-tight"><SfProjectMessage id="/source_f004bc51e29146b07c5f9411" /></span>
                  </div>
                </label>
              </div>
              <div className="text-[10px] text-text-muted"><SfProjectMessage id="/source_af2b47be6c8a8789ccd9993b" /></div>
            </div>
          )}
        </div>
      )}

      {mode !== 'chunked' && <label className="flex cursor-pointer items-start gap-2 rounded border border-border/70 bg-bg-base/60 px-2.5 py-2 text-xs">
        <input
          type="checkbox"
          checked={transparentMode}
          onChange={event => onTransparentModeChange?.(event.target.checked)}
          className="mt-0.5 accent-accent"
        />
        <span>
          <span className="font-medium text-text-secondary"><SfProjectMessage id="/source_7f19bb547b01b70e6213880a" /></span>
          <span className="ml-2 text-[10px] text-text-muted">
            <SfProjectMessage id="/source_b90fe870dee4f7121b310b5e" /></span>
        </span>
      </label>}
      {mode === 'chunked' && <p className="text-xs text-text-muted"><SfProjectMessage id="/source_c62073fc29087c877a6e3ebd" /></p>}
      <div className="border-t border-accent/20 pt-3">
        <OutlineGenerationBasis
          context={preparedContext?.assembled ?? null}
          loading={loading}
          error={error}
        />
      </div>
    </div>
  )
}
