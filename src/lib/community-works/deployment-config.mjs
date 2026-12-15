import publicDeployment from './public-deployment.json' with { type: 'json' }

/** @param {Record<string, unknown>} env */
export function resolveCommunityClientConfig(env) {
  const flag = env.VITE_STORYFORGE_COMMUNITY_SHARING
  if (flag && flag !== '1') return null
  const overrides = [env.VITE_STORYFORGE_COMMUNITY_API_URL, env.VITE_STORYFORGE_COMMUNITY_SUPABASE_URL,
    env.VITE_STORYFORGE_COMMUNITY_SUPABASE_PUBLISHABLE_KEY]
  // Source and installed clients use the same complete public deployment. An
  // alternate API must carry its own public identity and storage configuration.
  const custom = overrides.some(Boolean)
  if (custom && (flag !== '1' || !overrides.every(Boolean))) return null
  const [api, storage, key] = custom ? overrides : [publicDeployment.apiOrigin, publicDeployment.supabaseUrl, publicDeployment.publishableKey]
  if (typeof api !== 'string' || typeof storage !== 'string' || typeof key !== 'string' || !key.startsWith('sb_publishable_')) return null
  try {
    const apiUrl = new globalThis.URL(api)
    const storageUrl = new globalThis.URL(storage)
    if ([apiUrl, storageUrl].some(url => url.protocol !== 'https:' || url.username || url.password ||
      url.pathname !== '/' || url.search || url.hash)) return null
    return { apiOrigin: apiUrl.origin, storageOrigin: storageUrl.origin, supabaseUrl: storageUrl.origin, publishableKey: key }
  } catch { return null }
}
