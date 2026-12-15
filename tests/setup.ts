/**
 * Vitest 全局 setup
 *
 * - 加载 fake-indexeddb 让 Dexie 在 Node 测试环境中可用
 * - 任何依赖 IndexedDB 的测试(stores / lifecycle / 反例测试)直接 import db 即可
 */
import 'fake-indexeddb/auto'
import { vi } from 'vitest'
import { installFakeIdbTransactionLifecycleV1 } from './helpers/fake-idb-transaction-lifecycle'

installFakeIdbTransactionLifecycleV1(globalThis.indexedDB)

// The existing product fixtures use a Chinese device with no saved choice.
// Keep real preference resolution enabled. Locale tests can set other device
// languages or change the application language through the regular control.
if (typeof window !== 'undefined') {
  Object.defineProperties(window.navigator, {
    language: { configurable: true, get: () => 'zh-CN' },
    languages: { configurable: true, get: () => ['zh-CN', 'en-US'] },
  })
}

// Product imports in component tests bypass entry.ts. Reproduce its real
// resource preparation only when the reader is imported, retaining every
// implementation export. Pure tests that do not import it load no resources.
// Bootstrap failure tests keep their own explicit module factories.
vi.mock('../src/i18n/project-copy', async importOriginal => {
  const actual = await importOriginal<typeof import('../src/i18n/project-copy')>()
  await actual.prepareProjectCopyLocale('zh-CN')
  return actual
})
