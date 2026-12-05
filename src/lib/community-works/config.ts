import publicDeployment from './public-deployment.json'

export interface CommunityClientConfig {
  apiOrigin: string
  storageOrigin: string
  supabaseUrl: string
  publishableKey: string
}

/** No service-role key or private project settings may enter a client bundle. */
export function communityClientConfig(): CommunityClientConfig | null {
  const flag = import.meta.env.VITE_STORYFORGE_COMMUNITY_SHARING
  if (flag && flag !== '1') return null
  const overrides = [import.meta.env.VITE_STORYFORGE_COMMUNITY_API_URL,
    import.meta.env.VITE_STORYFORGE_COMMUNITY_SUPABASE_URL,
    import.meta.env.VITE_STORYFORGE_COMMUNITY_SUPABASE_PUBLISHABLE_KEY]
  // An alternate deployment must replace the whole tuple; never mix production
  // identity with a preview server. Normal source and packaged builds share the
  // checked-in public connection information and require no private build key.
  const custom = overrides.some(Boolean)
  if (custom && (flag !== '1' || !overrides.every(Boolean))) return null
  const [api, storage, key] = custom ? overrides : [publicDeployment.apiOrigin,
    publicDeployment.supabaseUrl, publicDeployment.publishableKey]
  if (!api || !storage || !key?.startsWith('sb_publishable_')) return null
  try {
    const apiUrl = new URL(api)
    const storageUrl = new URL(storage)
    if ([apiUrl, storageUrl].some(url => url.protocol !== 'https:' || url.username || url.password ||
      url.pathname !== '/' || url.search || url.hash)) return null
    return { apiOrigin: apiUrl.origin, storageOrigin: storageUrl.origin,
      supabaseUrl: storageUrl.origin, publishableKey: key }
  } catch { return null }
}
