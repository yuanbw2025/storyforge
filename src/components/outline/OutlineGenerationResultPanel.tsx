import { getProjectCopy as getRemainingCopy } from "../../i18n/project-copy-browser"
import { useTranslation as useRemainingLocale } from "../../i18n/index"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { Loader2 } from 'lucide-react'
import type { ParsedChapter, ParsedVolume } from '../../lib/ai/parse-outline-output'
import type { TokenUsage } from '../../lib/ai/logger'
import AIStreamOutput from '../shared/AIStreamOutput'
import OutlinePreviewPanel from './OutlinePreviewPanel'

interface Props {
  output: string
  isStreaming: boolean
  isFinalizing?: boolean
  error: string | null
  tokenUsage?: TokenUsage | null
  moduleKey: 'outline.volume' | 'outline.chapter'
  restructuring: boolean
  previewVolumes: ParsedVolume[] | null
  previewChapters: ParsedChapter[] | null
  previewTargetId: number | null
  selectedVolumeTitle?: string
  onStop: () => void
  onAccept: (text: string) => void
  onRetry: () => void
  onDismiss: () => void
  onConfirmVolumes: () => void | Promise<void>
  onConfirmChapters: () => void | Promise<void>
  onCancelPreview: () => void
  canAdopt: boolean
  adoptionRecoveryRequired: boolean
}

export default function OutlineGenerationResultPanel({
  output,
  isStreaming,
  isFinalizing,
  error,
  tokenUsage,
  moduleKey,
  restructuring,
  previewVolumes,
  previewChapters,
  previewTargetId,
  selectedVolumeTitle,
  onStop,
  onAccept,
  onRetry,
  onDismiss,
  onConfirmVolumes,
  onConfirmChapters,
  onCancelPreview,
  canAdopt,
  adoptionRecoveryRequired,
}: Props) {
  useRemainingLocale()
  return (
    <>
      {(output || isStreaming || error) && (
        <AIStreamOutput
          output={output}
          isStreaming={isStreaming}
          isFinalizing={isFinalizing}
          error={error}
          tokenUsage={tokenUsage}
          onStop={onStop}
          onAccept={canAdopt ? onAccept : undefined}
          acceptMode="preview"
          onRetry={onRetry}
          onDismiss={onDismiss}
          moduleKey={moduleKey}
        />
      )}

      {restructuring && (
        <div className="flex items-center gap-2 text-xs text-accent"><SfProjectMessage id="/source_95cd3bf44dddfd0b5d67b530" params={{p0: (<Loader2 className="w-3.5 h-3.5 animate-spin" />)}} /></div>
      )}

      {previewVolumes && (
        <OutlinePreviewPanel
          label={previewTargetId != null ? getRemainingCopy().text("/source_6bb456d40a13c9828c8a7637") : getRemainingCopy().text("/source_60c962927946e828b199be7a", {p0: `${(previewVolumes.length)}`})}
          items={previewVolumes}
          onConfirm={onConfirmVolumes}
          onCancel={onCancelPreview}
          canConfirm={canAdopt}
          disabledReason={adoptionRecoveryRequired ? getRemainingCopy().text("/source_20f8e5ca6d57f7d517b99cef") : undefined}
        />
      )}

      {previewChapters && (
        <OutlinePreviewPanel
          label={previewTargetId != null
            ? getRemainingCopy().text("/source_55b0c91a8c67a4f4e57a6fb3")
            : getRemainingCopy().text("/source_e00543372a72dcd0268255bb", {p0: `${(selectedVolumeTitle)}`, p1: `${(previewChapters.length)}`})}
          items={previewChapters}
          onConfirm={onConfirmChapters}
          onCancel={onCancelPreview}
          canConfirm={canAdopt}
          disabledReason={adoptionRecoveryRequired ? getRemainingCopy().text("/source_20f8e5ca6d57f7d517b99cef") : undefined}
        />
      )}
    </>
  )
}
