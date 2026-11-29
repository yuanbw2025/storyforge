import { useTranslation } from '../../i18n'
import { worldFieldUiTranslator } from '../../i18n/world-field-ui'
import { worldOriginPanelFields, type WorldviewOriginFieldKey } from '../../i18n/world-panel-presentation'
export type { WorldviewOriginFieldKey } from '../../i18n/world-panel-presentation'

// Preserve the original Chinese export for existing non-reactive consumers.
export const WORLDVIEW_ORIGIN_FIELDS = worldOriginPanelFields('zh-CN')

interface Props {
  active: WorldviewOriginFieldKey
  streamingKeys: ReadonlySet<string>
  pendingKeys?: ReadonlySet<string>
  onSelect: (key: WorldviewOriginFieldKey) => void
}

export default function WorldviewOriginSidebar({ active, streamingKeys, pendingKeys, onSelect }: Props) {
  const { lang } = useTranslation(), t=worldFieldUiTranslator(lang)
  const fields=worldOriginPanelFields(lang)
  return (
    <div className="worldview-origin-nav w-32 min-w-0 max-w-32 shrink-0 space-y-0.5 pt-1">
      {fields.map(field => {
        const isActive = active === field.key
        const isFieldStreaming = streamingKeys.has(field.key)
        const hasPendingCandidate = pendingKeys?.has(field.key) === true
        return (
          <button
            key={field.key}
            onClick={() => onSelect(field.key)}
            aria-label={field.label}
            aria-pressed={isActive}
            className={`w-full flex items-center gap-2.5 px-2 py-2.5 rounded-lg text-left transition-all ${
              isActive
                ? 'bg-accent/8 border-l-2 border-accent'
                : 'hover:bg-bg-hover border-l-2 border-transparent'
            }`}>
            <span className="text-base shrink-0">{field.icon}</span>
            <span className={`text-sm font-medium truncate flex-1 ${isActive ? 'text-accent' : 'text-text-primary'}`}>{field.label}</span>
            {isFieldStreaming && !isActive && (
              <span aria-label={t('streamingField',{label:field.label})} className="w-2 h-2 rounded-full bg-accent animate-pulse shrink-0" />
            )}
            {hasPendingCandidate && !isFieldStreaming && (
              <span
                aria-label={t('pendingField',{label:field.label})}
                title={t('pendingIndicator')}
                className="w-2 h-2 rounded-full bg-warning shrink-0"
              />
            )}
          </button>
        )
      })}
    </div>
  )
}
