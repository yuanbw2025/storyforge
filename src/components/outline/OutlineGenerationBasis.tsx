import { useTranslation } from '../../i18n'
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { AlertTriangle, BookOpenCheck, Loader2 } from 'lucide-react'
import { CONTEXT_SOURCE_BY_KEY } from '../../lib/registry/context-sources'
import type { AssembleContextResult } from '../../lib/registry/types'

function contextSourceLabel(key: string): string {
  return CONTEXT_SOURCE_BY_KEY.get(key)?.label ?? key
}

function contextExcerpt(assembled: AssembleContextResult, key: string, maxChars = 180): string {
  const index = assembled.included.indexOf(key)
  const content = index >= 0 ? assembled.segments[index]?.content ?? '' : ''
  const compact = content
    .replace(/^【[^】]+】\s*/, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (compact.length <= maxChars) return compact
  return `${compact.slice(0, maxChars)}...`
}

export default function OutlineGenerationBasis({
  context,
  loading,
  error,
}: {
  context: AssembleContextResult | null
  loading: boolean
  error: string
}) {
  const { lang } = useTranslation()
  const sfProjectCopy = useSfProjectCopy()

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-xs text-text-muted" data-testid="outline-basis-loading"><SfProjectMessage id="/source_27114244b245cd06f69d2524" params={{p0: (<Loader2 className="h-3.5 w-3.5 animate-spin" />)}} /></div>
    )
  }

  if (error) {
    return (
      <div className="flex items-start gap-2 text-xs text-error" role="alert">
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span><SfProjectMessage id="/source_cb9f82b32ed73b1e963ca9bd" params={{p0: (error)}} /></span>
      </div>
    )
  }

  if (!context) return null

  const storyCore = contextExcerpt(context, 'storyCore')
  const storyArcs = contextExcerpt(context, 'storyArcs')
  const existingVolumes = contextExcerpt(context, 'existingVolumeOutlines')
  const selectedFields = context.included.includes('ragSelection')

  return (
    <div className="space-y-2 text-xs" data-testid="outline-generation-basis">
      <div className="flex items-center gap-2 text-text-primary">
        <BookOpenCheck className="h-3.5 w-3.5 text-accent" />
        <span className="font-medium"><SfProjectMessage id="/source_0613e84cdbcf3a0179ff3eb3" /></span>
        <span className="text-[10px] text-text-muted"><SfProjectMessage id="/source_5014bfcb1e419236a9dbbf86" params={{p0: (context.totalInputTokens.toLocaleString(lang)), p1: (context.inputBudget.toLocaleString(lang))}} /></span>
      </div>

      <div className="flex flex-wrap gap-1.5" aria-label={sfProjectCopy.text("/source_f3cee42fb42af41ba03e3391")}>
        {context.included.map(key => (
          <span key={key} className="rounded bg-accent/10 px-1.5 py-0.5 text-accent">
            {contextSourceLabel(key)}
          </span>
        ))}
        {context.included.length === 0 && <span className="text-warning"><SfProjectMessage id="/source_c6a782edbb1745624bdc69d7" /></span>}
      </div>

      {storyCore ? (
        <p className="leading-5 text-text-secondary"><span className="text-text-muted"><SfProjectMessage id="/source_d5213561ae300c7360d3bbcd" /></span>{storyCore}</p>
      ) : storyArcs ? (
        <p className="leading-5 text-text-secondary"><span className="text-text-muted"><SfProjectMessage id="/source_7a6731da5c1a9e2cf592bff5" /></span>{storyArcs}</p>
      ) : selectedFields ? (
        <p className="leading-5 text-text-secondary"><SfProjectMessage id="/source_11636254e804f7d4655ae819" /></p>
      ) : (
        <p className="leading-5 text-warning"><SfProjectMessage id="/source_b215497a204b96e77f36f624" /></p>
      )}
      {selectedFields && <details className="rounded border border-border p-2">
        <summary className="cursor-pointer"><SfProjectMessage id="/source_7c6c226450192c5d85ebcf08" /></summary>
        <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words text-xs leading-5">{context.text}</pre>
      </details>}
      {existingVolumes && (
        <p className="leading-5 text-text-secondary"><span className="text-text-muted"><SfProjectMessage id="/source_fdbb923a9d19ec140f9549ab" /></span>{existingVolumes}</p>
      )}

      {context.omitted.length > 0 && (
        <p className="text-text-muted"><SfProjectMessage id="/source_ef417b82ec79710a18ca46f5" params={{p0: (context.omitted.map(contextSourceLabel).join('、'))}} /></p>
      )}
      {context.trimmed.length > 0 && (
        <p className="text-warning"><SfProjectMessage id="/source_5721ac08eb48ac4a66af10e0" params={{p0: (context.trimmed.map(contextSourceLabel).join('、'))}} /></p>
      )}
      <p className="text-text-muted"><SfProjectMessage id="/source_fa844ae775929851a17d9b43" /></p>
    </div>
  )
}
