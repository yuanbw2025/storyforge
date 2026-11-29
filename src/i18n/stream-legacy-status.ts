import type { StreamUIKey } from './stream-ui'

/** Compatibility classification of old diagnostic text, for presentation only.
 * These markers never grant a retry, adoption, or model-call permission. */
export function legacyStreamHeadlineV1(error: string): Extract<StreamUIKey, 'stopped' | 'unconfirmed' | 'failed'> {
  if (error.includes('生成已停止')) return 'stopped'
  if (error.includes('未收到模型完成确认')) return 'unconfirmed'
  return 'failed'
}
