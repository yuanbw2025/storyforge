/* global self, fetch, URL */
// Only the isolated history fixture registers this worker. Routing disables
// Chromium's HTTP cache, otherwise reloading re-fetches the frozen Vite graph
// for each recovery. Never cache locale data, model calls, HTML or app state.
const modules = new Map()
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))
self.addEventListener('fetch', event => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || request.destination !== 'script' || url.origin !== self.location.origin ||
      !url.pathname.startsWith('/storyforge/src/') || url.pathname.includes('/i18n/') ||
      !/\.[tj]sx?$/.test(url.pathname)) return
  event.respondWith((async () => {
    const cached = modules.get(url.href)
    if (cached) return cached.clone()
    const response = await fetch(request, { redirect: 'error' })
    if (response.ok && response.headers.get('content-type')?.includes('javascript')) modules.set(url.href, response.clone())
    return response
  })())
})
