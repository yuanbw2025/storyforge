import { useEffect } from 'react'
import { useTranslation } from '../i18n'
import { displayBackupSafety } from '../i18n/backup-safety'

const activeUnloadWarnings = new Set<(event: BeforeUnloadEvent) => string>()

export function hasActiveBeforeUnloadWarning() {
  return activeUnloadWarnings.size > 0
}

/**
 * 在页面即将关闭/刷新时弹出浏览器确认对话框
 * @param enabled 是否启用（有未保存内容时为 true）
 * @param message 提示文字（部分浏览器会忽略自定义文字，显示默认提示）
 */
export function useBeforeUnload(enabled: boolean, message?: string) {
  const { lang } = useTranslation()
  const displayMessage = message === undefined ? displayBackupSafety(lang, 'unloadDefault') : message
  useEffect(() => {
    if (!enabled) return

    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      // Chrome 需要设置 returnValue
      e.returnValue = displayMessage
      return displayMessage
    }

    activeUnloadWarnings.add(handler)
    window.addEventListener('beforeunload', handler)
    return () => {
      activeUnloadWarnings.delete(handler)
      window.removeEventListener('beforeunload', handler)
    }
  }, [enabled, displayMessage])
}
