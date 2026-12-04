/**
 * 高危操作前强制备份(数据安全红线)
 *
 * 设计原则:任何可能丢用户数据的操作都必须经此入口,要么强制备份要么二次确认。
 *
 * 适用场景:
 *   - 删项目(deleteProject)
 *   - 删世界组(deleteGroup)
 *   - 启用多世界(enableMultiWorld，因为它会重分配当前记录的世界归属)
 *   - 覆盖式导入(importProjectJSON 时若目标项目已存在)
 *   - 还原快照(restoreSnapshot)
 *   - 其它任何"不可逆"操作
 *
 * 用法:
 *   const proceed = await requireBackupBefore({
 *     operation: '删除项目',
 *     projectId: 123,
 *     details: '删除后所有数据不可恢复',
 *   })
 *   if (!proceed) return  // 用户取消,不执行
 *   await deleteProject(123)  // 用户已备份或显式跳过备份
 */

export interface RequireBackupOptions {
  /** 操作名称(显示给用户) */
  operation: string
  /** 项目 ID(为 null/undefined 时不做"立即备份本项目",仅二次确认) */
  projectId?: number | null
  /** 详细说明(显示在弹窗) */
  details?: string
  /** 自定义确认按钮文案(默认"我已备份,继续") */
  confirmLabel?: string
  /** 自定义取消按钮文案(默认"取消") */
  cancelLabel?: string
  /** For native operations whose author confirmation only recommends a backup. */
  allowWithoutBackup?: boolean
}

export type BackupChoice =
  | 'proceed-already-backed-up'  // 用户声明已备份,继续
  | 'proceed-backup-now'          // 用户选择立即备份后继续(已下载 JSON)
  | 'proceed-without-backup'
  | 'cancel'                       // 用户取消

export type BackupDecision = 'cancel' | 'downloaded' | 'already-backed-up' | 'confirmed-without-backup' | 'continued-after-download-failed'

interface SafetyConfirmOptions {
  title: string
  message?: string
  confirmText?: string
  tone?: 'info' | 'danger'
}

interface BackupDialogAdapter {
  chooseBackup: (options: RequireBackupOptions) => Promise<BackupChoice>
  confirm: (options: SafetyConfirmOptions) => Promise<boolean>
}

let dialogAdapter: BackupDialogAdapter | null = null
const dialogAdapterRegistrations: BackupDialogAdapter[] = []

/**
 * Register an application dialog adapter and return its owner-scoped cleanup.
 *
 * Providers may be nested by isolated tools or tests. Removing one provider
 * must reveal the previous live adapter instead of clearing the root adapter.
 */
export function setBackupDialogAdapter(adapter: BackupDialogAdapter | null): () => void {
  if (!adapter) {
    dialogAdapterRegistrations.length = 0
    dialogAdapter = null
    return () => {}
  }

  dialogAdapterRegistrations.push(adapter)
  dialogAdapter = adapter
  let registered = true
  return () => {
    if (!registered) return
    registered = false
    const index = dialogAdapterRegistrations.lastIndexOf(adapter)
    if (index >= 0) dialogAdapterRegistrations.splice(index, 1)
    dialogAdapter = dialogAdapterRegistrations[dialogAdapterRegistrations.length - 1] ?? null
  }
}

/**
 * 显示弹窗并返回用户选择。
 *
 * React 根节点会注册应用内 Dialog；Provider 尚未挂载时才回退到浏览器确认。
 */
export async function requireBackupBefore(
  options: RequireBackupOptions,
): Promise<boolean> {
  return await decideBackupBefore(options) !== 'cancel'
}

/** The application's backup dialog also reports the author's actual choice to guarded callers. */
export async function decideBackupBefore(
  options: RequireBackupOptions,
  inspectDownload?: (blob: Blob) => Promise<void>,
): Promise<BackupDecision> {
  // 测试环境:自动放行(不阻塞反例测试)
  if (isTestEnv()) {
    return 'already-backed-up'
  }
  const choice = await (dialogAdapter?.chooseBackup(options) ?? promptUserChoiceFallback(options))

  switch (choice) {
    case 'cancel':
      console.info(`[Safety] 用户取消高危操作: ${options.operation}`)
      return 'cancel'

    case 'proceed-backup-now':
      if (options.projectId != null) {
        try {
          await downloadProjectBackup(options.projectId, options.operation, inspectDownload)
          console.info(`[Safety] 已下载备份,继续高危操作: ${options.operation}`)
        } catch (err) {
          console.error('[Safety] 备份下载失败,中止操作', err)
          // 备份失败时拒绝操作,保护用户数据
          const proceedAnyway = await confirmFallback({
            title: `备份下载失败，仍要继续「${options.operation}」？`,
            message: `${(err as Error).message}\n\n强烈不建议在备份失败时继续高危操作。`,
            confirmText: '仍要继续',
            tone: 'danger',
          })
          return proceedAnyway ? 'continued-after-download-failed' : 'cancel'
        }
        return 'downloaded'
      }
      return 'already-backed-up'

    case 'proceed-already-backed-up':
      console.info(`[Safety] 用户声明已备份,继续高危操作: ${options.operation}`)
      return 'already-backed-up'

    case 'proceed-without-backup':
      return options.allowWithoutBackup ? 'confirmed-without-backup' : 'cancel'
  }
}

/**
 * 弹窗交互(三选项)。
 *
 * 浏览器原生 confirm 只支持两选项,所以拆成两步:
 *   第一步:显示"是否已备份?"(确认 / 取消)
 *     取消 → cancel
 *     确认 → 第二步
 *   第二步:显示"是否立即下载备份?"(确认 / 取消)
 *     确认 → proceed-backup-now
 *     取消 → 第三步，明确确认已经自行备份；关闭原生窗口也会返回取消。
 *   第三步:只有明确确认已备份才继续，否则 cancel。
 *
 * 这是无定制对话框时的当前降级交互。
 */
async function promptUserChoiceFallback(options: RequireBackupOptions): Promise<BackupChoice> {
  const banner = `⚠️ 危险操作:${options.operation}`
  const detail = options.details ? `\n\n${options.details}` : ''

  const proceed = await confirmFallback({
    title: banner,
    message: `${detail.trim() ? `${detail.trim()}\n\n` : ''}此操作不可恢复。是否继续？下一步会询问是否立即备份。`,
    confirmText: '继续',
    tone: 'danger',
  })
  if (!proceed) return 'cancel'

  if (options.projectId == null) {
    // 不绑项目的高危操作(如全局清理),只做二次确认
    return 'proceed-already-backed-up'
  }

  const wantBackup = await confirmFallback({
    title: '是否立即下载备份(JSON 文件到本地)?',
    message: '确认后会立即下载备份，然后继续；取消后仍需明确确认已自行备份，才会继续。',
    confirmText: '立即备份',
  })

  if (wantBackup) return 'proceed-backup-now'
  const alreadyBackedUp = await confirmFallback({
    title: options.allowWithoutBackup ? `不备份，继续「${options.operation}」？` : `已自行备份，仍要继续「${options.operation}」？`,
    message: options.allowWithoutBackup ? '确认后将继续此操作。取消或关闭此窗口将中止操作。' : '只有你已保存可恢复的备份，才能确认继续。取消或关闭此窗口将中止当前操作。',
    confirmText: options.allowWithoutBackup ? '不备份，继续' : options.confirmLabel ?? '已备份，继续',
    tone: 'danger',
  })
  if (!alreadyBackedUp) return 'cancel'
  return options.allowWithoutBackup ? 'proceed-without-backup' : 'proceed-already-backed-up'
}

/**
 * 导出项目 JSON 并触发浏览器下载。
 */
async function downloadProjectBackup(projectId: number, operation: string, inspectDownload?: (blob: Blob) => Promise<void>): Promise<void> {
  // 备份导出会装入完整 PROJECT_TABLES、Harness ledger 与所有产品运行合同。
  // 只有用户真正选择“立即备份”时才需要这条闭包；DialogProvider 的全局
  // 安全确认入口不得因此把所有游戏引擎静态回灌到首屏。
  const { exportProjectJSON } = await import('../export/json-export')
  const data = await exportProjectJSON(projectId)
  const { downloadJSON } = await import('../export/json-export')
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
  const safeOp = operation.replace(/[^\w一-龥-]/g, '_')
  await downloadJSON(data, `storyforge-backup-before-${safeOp}-${timestamp}.json`, inspectDownload)
}

/**
 * 简化辅助:仅做"是否继续"二次确认(不强制备份)。
 *
 * 适用于"风险较低但不可逆"的操作。
 */
export async function requireConfirmation(message: string): Promise<boolean> {
  if (isTestEnv()) return true
  return confirmFallback({
    title: '确认继续？',
    message,
    confirmText: '继续',
    tone: 'danger',
  })
}

function confirmFallback(options: SafetyConfirmOptions): Promise<boolean> {
  if (dialogAdapter) return dialogAdapter.confirm(options)
  const lines = [options.title, options.message].filter(Boolean).join('\n\n')
  return Promise.resolve(globalThis.confirm(lines))
}

export type TestEnvSignals = {
  /** Vitest 注入的 import.meta.env.VITEST；`vite --mode test` 不会设置 */
  vitestFlag?: boolean
  /** Node/happy-dom 的 process.env（经 globalThis 读取，不引入 @types/node） */
  processEnv?: Record<string, string | undefined>
}

/**
 * 纯判定：是否处于自动化测试运行时。
 *
 * 不能只靠 import.meta.env.MODE === 'test'：真实浏览器跑 `vite --mode test`
 * 也会把 MODE 设为 test，从而误跳过高危操作的备份/二次确认。
 */
export function detectTestEnv(signals: TestEnvSignals): boolean {
  if (signals.vitestFlag) return true
  if (signals.processEnv?.VITEST) return true
  return signals.processEnv?.NODE_ENV === 'test'
}

function isTestEnv(): boolean {
  const processLike = (globalThis as {
    process?: { env?: Record<string, string | undefined> }
  }).process

  return detectTestEnv({
    vitestFlag: Boolean(import.meta.env.VITEST),
    processEnv: processLike?.env,
  })
}
