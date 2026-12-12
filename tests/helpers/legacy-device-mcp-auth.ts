import type { McpGrantScope } from '../../scripts/storyforge-mcp/catalog.mjs'
import { readMcpAccount, type McpAuthorization } from '../../src/lib/storyforge-mcp/authorization'

export function legacyDeviceMcpAuth(capability: McpGrantScope, signal = new AbortController().signal): McpAuthorization {
  const account = readMcpAccount()
  return {
    capability, scopeKey: capability + ':' + account.id, accountSession: account.session,
    expiresAt: Date.now() + 60_000, signal,
  }
}
