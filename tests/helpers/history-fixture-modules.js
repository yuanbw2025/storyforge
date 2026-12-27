/* global self */
// Only isolated test fixtures register this worker. Routing disables
// Chromium's HTTP cache, otherwise reloading re-fetches the frozen Vite graph
// for each recovery. Never cache locale data, model calls, HTML or app state.
const modules = new Map()
// Keep worker-only event types local to this classic script. The rest of
// the browser fixtures share the DOM library, including Window.self.
const worker = /** @type {typeof self & { clients: { claim(): Promise<void> } }} */ (self)
self.addEventListener('activate', event => {
  const activation = /** @type {Event & { waitUntil(task: Promise<void>): void }} */ (event)
  activation.waitUntil(worker.clients.claim())
})
self.addEventListener('fetch', event => {
  const interception = /** @type {Event & { request: Request, respondWith(result: Promise<Response>): void }} */ (event)
  const request = interception.request
  const url = new self.URL(request.url)
  if (request.method !== 'GET' || request.destination !== 'script' || url.origin !== self.location.origin ||
      !url.pathname.startsWith('/storyforge/src/') || url.pathname.includes('/i18n/') ||
      !/\.[tj]sx?$/.test(url.pathname)) return
  interception.respondWith((async () => {
    const cached = modules.get(url.href)
    if (cached) return cached.clone()
    const response = await self.fetch(request, { redirect: 'error' })
    if (response.ok && response.headers.get('content-type')?.includes('javascript')) modules.set(url.href, response.clone())
    return response
  })())
})
