export interface CommunityClientConfig {
  apiOrigin: string
  storageOrigin: string
  supabaseUrl: string
  publishableKey: string
}

export function resolveCommunityClientConfig(env: Record<string, unknown>): CommunityClientConfig | null
