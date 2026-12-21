import path from 'node:path'

/** @returns {import('vite').Plugin} */
export function adventurePlayerTemplateDevPlugin() {
  return {
    name: 'storyforge-adventure-player-template',
    apply: 'serve',
    configureServer(server) {
      const base = server.config.base
      const root = server.config.root
      const route = `${base}player/adventure-player-template.zip`
      /** @type {ReturnType<typeof import('./adventure-player-template.mjs').buildAdventurePlayerTemplate> | undefined} */
      let template
      server.watcher.on('all', (_event, filename) => {
        const relative = path.relative(root, filename).split(path.sep).join('/')
        if (relative.startsWith('src/') || ['adventure-web.html', 'vite.adventure-player.config.ts', 'LICENSE', 'package-lock.json', 'package.json'].includes(relative)) {
          template = undefined
        }
      })
      server.middlewares.use((request, response, next) => {
        if (request.url?.split('?')[0] !== route || !['GET', 'HEAD'].includes(request.method ?? '')) return next()
        if (!template) {
          const pending = import('./adventure-player-template.mjs').then(api => api.buildAdventurePlayerTemplate({ root }))
          template = pending
          void pending.catch(() => { if (template === pending) template = undefined })
        }
        void template.then(archive => {
          response.writeHead(200, { 'Content-Type': 'application/zip', 'Content-Length': archive.byteLength, 'Cache-Control': 'no-store' })
          response.end(request.method === 'HEAD' ? undefined : archive)
        }, error => {
          const code = 'STORYFORGE_ADVENTURE_TEMPLATE_BUILD_FAILED'
          server.config.logger.error(code, { error: error instanceof Error ? error : new Error(String(error)) })
          response.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' })
          response.end(request.method === 'HEAD' ? undefined : code)
        })
      })
    },
  }
}
