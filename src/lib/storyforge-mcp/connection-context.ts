import { createContext } from 'react'
import type { McpGrantScope } from '../../../scripts/storyforge-mcp/catalog.mjs'
import type { McpApplication } from './application'
import type { McpRemotePairing, McpWindowConnection } from './channel'
import type { CommunityRecruitmentDraft } from './community-recruitment'

export interface McpConnection {
  app: McpApplication
  window: McpWindowConnection
  controller: AbortController
  workshopCatalogSequence: number
  workshopCatalogKey: string
}

export type McpAuthorizationRequest = [
  scope: McpGrantScope,
  projectId?: number,
  community?: CommunityRecruitmentDraft | import('./community-creator').CreatorPanel,
  onlineBindingKey?: string,
  pairing?: McpRemotePairing,
]

export interface McpSettingsContext {
  connection: McpConnection | null
  notice: string
  busy: boolean
  remote: boolean
  open: (...request: McpAuthorizationRequest) => Promise<void>
  disconnect: () => void
}

export const McpContext = createContext<McpSettingsContext | null>(null)
