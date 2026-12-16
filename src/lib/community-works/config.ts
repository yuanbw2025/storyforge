/// <reference path="../../vite-env.d.ts" />

import { resolveCommunityClientConfig, type CommunityClientConfig } from './deployment-config.mjs'
export type { CommunityClientConfig } from './deployment-config.mjs'

/** No service-role key or private project settings may enter a client bundle. */
export function communityClientConfig(): CommunityClientConfig | null {
  return resolveCommunityClientConfig({
    VITE_STORYFORGE_COMMUNITY_SHARING: import.meta.env.VITE_STORYFORGE_COMMUNITY_SHARING,
    VITE_STORYFORGE_COMMUNITY_API_URL: import.meta.env.VITE_STORYFORGE_COMMUNITY_API_URL,
    VITE_STORYFORGE_COMMUNITY_SUPABASE_URL: import.meta.env.VITE_STORYFORGE_COMMUNITY_SUPABASE_URL,
    VITE_STORYFORGE_COMMUNITY_SUPABASE_PUBLISHABLE_KEY: import.meta.env.VITE_STORYFORGE_COMMUNITY_SUPABASE_PUBLISHABLE_KEY,
  })
}
