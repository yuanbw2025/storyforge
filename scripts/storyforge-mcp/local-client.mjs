import { DESKTOP_MCP_PATH, SOURCE_MCP_PATH } from './http.mjs'

/** @param {string} address @param {string | undefined} token */
export function createStoryForgeLocalClient(address, token) {
  const endpoint = new URL(address)
  if (endpoint.protocol !== 'http:' || !['localhost', '127.0.0.1', '[::1]'].includes(endpoint.hostname)
    || ![DESKTOP_MCP_PATH, SOURCE_MCP_PATH].includes(endpoint.pathname)
    || endpoint.search || endpoint.hash || endpoint.username || endpoint.password
    || !token || !/^[A-Za-z0-9_-]{43}$/.test(token)) throw new Error('Invalid StoryForge local connection.')

  /** @type {import('./server.mjs').Gateway} */
  return async function request(operation, args, signal) {
    let response
    try {
      response = await fetch(endpoint.href + '/client/' + operation, {
        method: 'POST', redirect: 'error',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify(args),
        signal: AbortSignal.any([...(signal ? [signal] : []), AbortSignal.timeout(operation === 'scope' ? 4_000 : 28_000)]),
      })
    } catch {
      return { state: 'application_unavailable', message: 'Open the authorized StoryForge application and check the local connection.' }
    }
    const value = await response.json().catch(() => null)
    if (response.ok && value && typeof value === 'object' && !Array.isArray(value)) return value
    if (operation === 'workshop-revision' && response.status === 403) return { state: 'not_available' }
    return {
      state: 'application_unavailable',
      message: typeof value?.message === 'string' ? value.message : 'StoryForge MCP could not read the application response.',
    }
  }
}
