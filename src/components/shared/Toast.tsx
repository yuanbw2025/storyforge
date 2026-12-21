import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { useState, useEffect, useCallback, createContext, useContext } from 'react'
import { CheckCircle, AlertCircle, Info, X } from 'lucide-react'
import { useTranslation } from '../../i18n'

/** Transient UI content only; callbacks and raw diagnostics never enter saved product data. */
export type ToastContent = string | { render: () => string; diagnostic?: string }

type ToastType = 'success' | 'error' | 'info'

interface ToastItem {
  id: number
  type: ToastType
  message: ToastContent
}

interface ToastContextValue {
  toast: (type: ToastType, message: ToastContent) => void
  success: (message: ToastContent) => void
  error: (message: ToastContent) => void
  info: (message: ToastContent) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

let nextId = 0

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])

  const removeToast = useCallback((id: number) => {
    setToasts(prev => prev.filter(t => t.id !== id))
  }, [])

  const toast = useCallback((type: ToastType, message: ToastContent) => {
    const id = ++nextId
    setToasts(prev => [...prev, { id, type, message }])
  }, [])

  const value: ToastContextValue = {
    toast,
    success: (msg) => toast('success', msg),
    error: (msg) => toast('error', msg),
    info: (msg) => toast('info', msg),
  }

  return (
    <ToastContext.Provider value={value}>
      {children}
      {/* Toast 容器 */}
      <div className="fixed bottom-4 right-4 z-[9999] flex flex-col gap-2 pointer-events-none">
        {toasts.map(t => (
          <ToastMessage key={t.id} item={t} onClose={removeToast} />
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new SfProjectCopyError("/source_61b7ca458ca45b23f09cb371", 'useToast must be used within ToastProvider')
  return ctx
}

// --- Toast 单条消息 ---

const ICONS: Record<ToastType, React.ComponentType<{ className?: string }>> = {
  success: CheckCircle,
  error: AlertCircle,
  info: Info,
}

const COLORS: Record<ToastType, string> = {
  success: 'bg-success/15 text-success border-success/30',
  error: 'bg-error/15 text-error border-error/30',
  info: 'bg-accent/15 text-accent border-accent/30',
}

function ToastMessage({ item, onClose }: { item: ToastItem; onClose: (id: number) => void }) {
  const { t } = useTranslation()
  const [show, setShow] = useState(false)
  const Icon = ICONS[item.type]

  useEffect(() => {
    const frame = requestAnimationFrame(() => setShow(true))
    return () => cancelAnimationFrame(frame)
  }, [])

  useEffect(() => {
    // Keep original diagnostics visible until the author dismisses them.
    if (typeof item.message !== 'string' && item.message.diagnostic) return
    const timer = setTimeout(() => onClose(item.id), 3500)
    return () => clearTimeout(timer)
  }, [item, onClose])

  return (
    <div
      className={`
        pointer-events-auto flex items-center gap-2 px-4 py-3 rounded-lg border text-sm
        shadow-lg backdrop-blur-sm min-w-[240px] max-w-[380px]
        transition-all duration-300 ease-out
        ${show ? 'translate-x-0 opacity-100' : 'translate-x-8 opacity-0'}
        ${COLORS[item.type]}
      `}
    >
      <Icon className="w-4 h-4 shrink-0" />
      <div className="flex-1 min-w-0">
        <span>{typeof item.message === 'string' ? item.message : item.message.render()}</span>
        {typeof item.message !== 'string' && item.message.diagnostic && <details className="mt-1 text-xs">
          <summary>{t('startup.diagnostics')}</summary>
          <pre data-i18n-original-diagnostic="toast" className="whitespace-pre-wrap break-words">{item.message.diagnostic}</pre>
        </details>}
      </div>
      <button onClick={() => onClose(item.id)} aria-label={t('common.close')} className="shrink-0 opacity-60 hover:opacity-100 transition-opacity">
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  )
}
