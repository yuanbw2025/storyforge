import {ProjectCopyText as SfFeedbackText, captureProjectCopyParameter as captureSfFeedbackParameter} from "../../i18n/project-copy-value"
import {projectUiMessageParameter as nativeSfFeedbackParameter} from "../../i18n/project-message-state"
import { useProjectMessageState as useSfProjectMessageState } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { useState } from 'react'
import { FolderOpen, Loader2 } from 'lucide-react'
import {
  ensureFolderPermission,
  isFSASupported,
  pickFolder,
} from '../../lib/storage/folder-backup'

interface Props {
  value: FileSystemDirectoryHandle | null
  onChange: (handle: FileSystemDirectoryHandle) => void
  disabled?: boolean
}

/** Optional project-location field shared by every project creation entry. */
export default function ProjectStorageFolderField({ value, onChange, disabled = false }: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useSfProjectMessageState('')
  const supported = isFSASupported()

  const choose = async () => {
    setBusy(true)
    setError('')
    try {
      const handle = await pickFolder({
        id: 'storyforge-project-location',
        startIn: value ?? undefined,
      })
      if (!handle) return
      if (!(await ensureFolderPermission(handle))) {
        setError(new SfProjectCopyText("/source_f1801254ce830a40d814456d", '没有获得该文件夹的读写权限'))
        return
      }
      onChange(handle)
    } catch (cause) {
      setError(((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_76d97781f694bb47b31c28d1", `选择文件夹失败：${sfFeedbackP0}`, {p0: sfFeedbackP0}))(captureSfFeedbackParameter((cause instanceof Error ? nativeSfFeedbackParameter(cause, `${(cause.message)}`) : new SfFeedbackText("/source_eb35be330fe5f69830019c79", '请重试或检查系统权限。')))))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-1.5" data-testid="project-storage-folder-field">
      <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-bg-base px-3 py-2">
        <div className="min-w-0">
          <p className="text-xs text-text-secondary"><SfProjectMessage id="/source_4bb8d3e860c7b8950d59a3e0" /></p>
          <p className="truncate text-xs text-text-muted">
            {value ? <SfProjectMessage2 id="/source_1c55f8bb0a0666d6206a6f7d" params={{p0: (`${(value.name)}`)}} /> : supported ? <SfProjectMessage2 id="/source_472a4e77bc905af8ebf69b6f" /> : <SfProjectMessage2 id="/source_2152307c30a4e41403d9fca2" />}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void choose()}
          disabled={disabled || busy || !supported}
          className="flex shrink-0 items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs text-text-secondary transition-colors hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FolderOpen className="h-3.5 w-3.5" />}
          {value ? <SfProjectMessage2 id="/source_653965a8b861bc840d720423" /> : <SfProjectMessage2 id="/source_f914606683d320b0817aa50e" />}
        </button>
      </div>
      <p className="text-[11px] leading-relaxed text-text-muted">
        <SfProjectMessage id="/source_05fb4bb042944d9757843030" /></p>
      {error && <p role="alert" className="text-xs text-error">{error}</p>}
    </div>
  )
}
