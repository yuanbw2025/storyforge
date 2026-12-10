import { useTranslation } from '../../i18n'
import { getModuleContentTypeDefinition } from '../../i18n/module-content-type'
import { BookOpenCheck, DatabaseZap, Gamepad2, PenLine, Settings2, WandSparkles } from 'lucide-react'
import {
  type ModuleContentType,
} from './sidebar-tree'

interface Props {
  contentType: ModuleContentType
  compact?: boolean
  showDescription?: boolean
  className?: string
}

const TYPE_STYLES: Record<ModuleContentType, string> = {
  upstream: 'border-info/25 bg-info/10 text-info',
  writing: 'border-accent/25 bg-accent/10 text-accent',
  downstream: 'border-success/25 bg-success/10 text-success',
  tool: 'border-warning/25 bg-warning/10 text-warning',
  experience: 'border-accent/25 bg-accent/10 text-accent',
  system: 'border-border bg-bg-elevated text-text-muted',
}

const TYPE_ICONS = {
  upstream: BookOpenCheck,
  writing: PenLine,
  downstream: DatabaseZap,
  tool: WandSparkles,
  experience: Gamepad2,
  system: Settings2,
} satisfies Record<ModuleContentType, typeof BookOpenCheck>

export default function ContentTypeBadge({
  contentType,
  compact = false,
  showDescription = false,
  className = '',
}: Props) {
  const { t } = useTranslation()
  const definition = getModuleContentTypeDefinition(contentType)
  const Icon = TYPE_ICONS[contentType]

  if (compact) {
    return (
      <span
        data-content-type={contentType}
        aria-hidden="true"
        title={t('common.labeledDescription', { label: definition.label, description: definition.description })}
        className={`ml-auto inline-flex shrink-0 items-center rounded-sm px-1 py-0.5 text-[9px] font-medium ${TYPE_STYLES[contentType]} ${className}`}
      >
        {definition.label}
      </span>
    )
  }

  return (
    <span
      data-content-type={contentType}
      title={t('common.labeledDescription', { label: definition.label, description: definition.description })}
      className={`inline-flex min-w-0 items-center gap-1.5 rounded border px-2 py-1 text-xs ${TYPE_STYLES[contentType]} ${className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span className="shrink-0 font-medium">{definition.label}</span>
      {showDescription && (
        <span className="hidden truncate text-text-muted xl:inline">{definition.description}</span>
      )}
    </span>
  )
}
