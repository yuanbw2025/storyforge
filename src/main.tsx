import ClientAccountGate from './components/account/ClientAccountGate'
import FeedbackInbox from './components/shared/FeedbackInbox'
import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import App from './App'
import ClientUpdatePanel from './components/settings/ClientUpdatePanel'
import { collectNativeDiagnostics, nativeTelemetryAllowed } from './lib/platform/native-diagnostics'
import { installClientTelemetry } from './lib/feedback/client-telemetry'
import { IS_SHOWCASE } from './lib/showcase/policy'
import ShowcaseShell from './components/showcase/ShowcaseShell'
import ErrorBoundary from './components/shared/ErrorBoundary'
import { DialogProvider } from './components/shared/Dialog'
import { ToastProvider } from './components/shared/Toast'
import { usePromptStore } from './stores/prompt'
import { useWorkflowStore } from './stores/workflow'
import { openCurrentSchema, SchemaVersionMismatchError } from './lib/db/ensure-schema'
import { validateRegistry } from './lib/registry/validate'
import { applyStoryForgeTheme, resolveStoryForgeTheme } from './lib/theme-bootstrap'
import { registerStoryForgeServiceWorker } from './lib/pwa/register-service-worker'
import { installRuntimeDiagnostics, recordRuntimeDiagnosticError } from './lib/diagnostics/runtime-errors'
import FailureFeedbackPanel from './components/shared/FailureFeedbackPanel'
import StartupFailure from './components/system/StartupFailure'
import { getLang, initializeLanguage } from './i18n'
import { syncClientLanguage } from './lib/platform/client-language'
import { canConnectStoryForgeMcp, canPairRemoteStoryForgeMcp } from './lib/storyforge-mcp/channel'
import StoryForgeRemoteMcpHost from './components/settings/StoryForgeRemoteMcpHost'
import './index.css'

const StoryForgeMcpProvider = React.lazy(() => import('./components/settings/StoryForgeMcp'))

initializeLanguage()
// Restore preferences without making restricted browser storage a startup failure.
let savedTheme: string | null = null
try { savedTheme = localStorage.getItem('storyforge-theme') } catch { /* Use the default theme. */ }
applyStoryForgeTheme(resolveStoryForgeTheme(savedTheme))
if (!IS_SHOWCASE) registerStoryForgeServiceWorker()
if (!IS_SHOWCASE) installRuntimeDiagnostics()

/**
 * FB-11 数据持久 · 启动期申请「持久化存储」。
 * 不申请时浏览器把 IndexedDB 当 best-effort,可在磁盘压力/关闭清理/隐私插件下
 * 直接驱逐整库 → 用户表现为"数据被重置"。persist() 在 Chrome 是静默授予(按使用度
 * 启发式,不弹窗),被拒或不支持都不影响主流程,故 fire-and-forget。
 */
async function requestPersistentStorage() {
  try {
    if (navigator.storage?.persist) {
      const already = await navigator.storage.persisted()
      if (!already) {
        const granted = await navigator.storage.persist()
        console.info(`[bootstrap] persistent storage ${granted ? '已授予' : '未授予(浏览器启发式未满足,可稍后再试)'}`)
      }
    }
  } catch (e) {
    console.warn('[bootstrap] persist storage 申请失败(不影响运行):', e)
  }
}

async function bootstrap() {
  if (window.storyforgeClient?.onRestartPreparation) {
    const { McpAuthorWindow } = await import('./lib/storyforge-mcp/author-window')
    const restartWindow = new McpAuthorWindow()
    const unsubscribe = restartWindow.listenForDesktopRestart()
    import.meta.hot?.dispose(() => { unsubscribe(); restartWindow.close() })
  }
  if (window.storyforgeClient?.http) {
    const { installDesktopFetch } = await import('./lib/platform/desktop-fetch')
    installDesktopFetch()
  }
  if (import.meta.env.MODE === 'android') {
    const { installAndroidFetch } = await import('./lib/platform/android-fetch')
    await installAndroidFetch()
    await import('./styles/android-novel.css')
  }
  if (!IS_SHOWCASE) await syncClientLanguage(getLang())
  if (!IS_SHOWCASE) {
    // Optional diagnostics must not delay database startup or block an offline editor.
    void nativeTelemetryAllowed().then(allowed => {
      installClientTelemetry(allowed)
      return collectNativeDiagnostics()
    }).catch(() => {})
  }
  // 0. FB-11: 尽早申请持久化存储,降低 IndexedDB 被浏览器驱逐("重置")的概率。
  if (!IS_SHOWCASE) void requestPersistentStorage()

  // 0. 三注册表是启动硬门；不完整的读写与生命周期定义不得进入 UI。
  validateRegistry()

  // 1. 当前 schema 是应用启动硬门。任何其它数据库版本都必须停止启动，
  // 不能在打开失败后继续执行 Store 初始化并造成半可用界面。
  await openCurrentSchema()

  // Remove only the exact retired history definitions before search/context
  // can observe them. Reused categories and frozen releases are preserved.
  const retiredHistory = await (await import('./stores/retired-history-cleanup')).retireKnownHistoryDataV1()
  if (retiredHistory.unresolved.length) console.warn('[history-retirement] 保留无法确认归属的旧分类：', retiredHistory.unresolved)

  // 2. 初始化提示词模板（必要时 seed 系统模板）。
  try {
    await usePromptStore.getState().init()
  } catch (e) {
    console.error('[bootstrap] prompt store init failed:', e)
  }

  // 3. 初始化工作流（必要时 seed 系统工作流）。
  try {
    await useWorkflowStore.getState().init()
  } catch (e) {
    console.error('[bootstrap] workflow store init failed:', e)
  }

  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <DialogProvider>
        <ErrorBoundary>
          <BrowserRouter basename="/storyforge/">
            <ToastProvider>
              {IS_SHOWCASE ? <ShowcaseShell><App /></ShowcaseShell> : <ClientAccountGate mcpLogin={canConnectStoryForgeMcp()} mcpRemoteLogin={canPairRemoteStoryForgeMcp()}>
                {/* A failed lazy import must not unmount the open feedback inbox during reconnect. */}
                <ErrorBoundary>
                  {canConnectStoryForgeMcp()
                    ? <React.Suspense fallback={null}><StoryForgeMcpProvider><App /></StoryForgeMcpProvider></React.Suspense>
                    : canPairRemoteStoryForgeMcp() ? <StoryForgeRemoteMcpHost><App /></StoryForgeRemoteMcpHost> : <App />}
                </ErrorBoundary>
                <ClientUpdatePanel notice /><FeedbackInbox monitor />
              </ClientAccountGate>}
            </ToastProvider>
          </BrowserRouter>
        </ErrorBoundary>
      </DialogProvider>
    </React.StrictMode>,
  )
}

void bootstrap().catch((error: unknown) => {
  if (!IS_SHOWCASE) recordRuntimeDiagnosticError(error, 'bootstrap')
  console.error('[bootstrap] application startup blocked:', error)
  const message = error instanceof Error ? error.message : String(error)
  const root = document.getElementById('root')
  if (!root) return
  ReactDOM.createRoot(root).render(
    <StartupFailure
      message={message}
      versionMismatch={error instanceof SchemaVersionMismatchError}
      onRetry={() => window.location.reload()}
    >
      {!IS_SHOWCASE && <FailureFeedbackPanel />}
    </StartupFailure>,
  )
})
