import { useTranslation } from '../../i18n'
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { CheckCircle, Wifi, WifiOff } from 'lucide-react'
import { AI_PROXY_ENDPOINTS } from '../../lib/ai/proxy-endpoints'
import type { AIProvider } from '../../lib/types'
import type { TestResult } from '../../stores/ai-config'

interface Props {
  testing: boolean
  result: TestResult | null
  configReady: boolean
  provider: AIProvider
  isDevelopment: boolean
  onTest: () => void
}

export default function AIConnectionTestSection({
  testing,
  result,
  configReady,
  provider,
  isDevelopment,
  onTest,
}: Props) {
  const { lang } = useTranslation()
  const showCorsHint = result && !result.ok
    && (result.message.includes('CORS') || result.message.includes('网络错误'))

  return (
    <div className="pt-2 space-y-2">
      <div className="flex items-center gap-3">
        <button onClick={onTest} disabled={testing || !configReady}
          className="flex items-center gap-2 px-4 py-2 bg-accent/10 text-accent rounded-lg hover:bg-accent/20 disabled:opacity-40 transition-colors text-sm">
          {testing ? (
            <span className="animate-spin">⏳</span>
          ) : result?.ok ? (
            <CheckCircle className="w-4 h-4" />
          ) : result && !result.ok ? (
            <WifiOff className="w-4 h-4" />
          ) : (
            <Wifi className="w-4 h-4" />
          )}
          {testing ? <SfProjectMessage2 id="/source_7b6187c41e88b70cf8b14e49" /> : <SfProjectMessage2 id="/source_8784900f062c3017e6fbb4f3" />}
        </button>
      </div>
      {result && (
        <div className={`text-sm px-3 py-2 rounded-lg ${result.ok ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'}`}>
          <p>{result.detail?.formatNative(lang) ?? result.message}</p>
          {result.duration && <p className="text-xs mt-0.5 opacity-70"><SfProjectMessage id="/source_b3c33e21d47c9fe04fdda3ae" params={{p0: (result.duration)}} /></p>}
        </div>
      )}
      <p className="px-1 text-[10px] text-text-muted">
        {provider === 'codex' ? <SfProjectMessage2 id="/source_5f6beafabf2e04cd7bb1e8ea" /> : <SfProjectMessage2 id="/source_51eacd670354edfbd1407587" />}
      </p>
      {showCorsHint && (
        <p className="text-xs text-amber-400 px-1">
          {isDevelopment
            ? AI_PROXY_ENDPOINTS[provider]
              ? <SfProjectMessage2 id="/source_2ea2ac01c189e44525bbecd4" />
              : <SfProjectMessage2 id="/source_0dabf959f777493ab6ba2172" />
            : <SfProjectMessage2 id="/source_33d7e6823e0b55b6d13d08ec" />}
        </p>
      )}
    </div>
  )
}
