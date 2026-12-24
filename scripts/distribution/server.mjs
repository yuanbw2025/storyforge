import { hostCopy, commandLanguage } from './project-copy.mjs'
import { createServer } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { createReadStream, realpathSync } from 'node:fs'
import { stat, realpath, readFile } from 'node:fs/promises'
import { resolve, dirname, sep, extname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { spawn } from 'node:child_process'
import { goSessionHeaders, providerProxies } from './proxies.mjs'
import { localCodexPlugin } from '../local-codex/bridge.mjs'
import { createAccountMiddleware, wrapAccountEntry, PREFIX as ACCOUNT_PREFIX } from '../local-account/bridge.mjs'
import { readLauncherFailure, recordLauncherFailure, beginLauncherSession, monitorLauncherFailures } from './diagnostics.mjs'

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.woff': 'font/woff', '.pdf': 'application/pdf', '.mp4': 'video/mp4' }
const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])
function finish(res, status, text) {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
  res.end(text)
}
/** @param {{webRoot?: string, proxies?: typeof providerProxies, requestProvider?: typeof httpsRequest,
 * readDiagnostics?: typeof readLauncherFailure, localTtsRoot?: string, accountOptions?: Parameters<typeof createAccountMiddleware>[0],
 * browserMcp?: (server: import('node:http').Server) => import('../storyforge-mcp/http.mjs').HttpHandler}} [options] */
export function createPortableServer({ webRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../web'), proxies = providerProxies, requestProvider = httpsRequest, readDiagnostics = readLauncherFailure,
  localTtsRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..'), browserMcp, accountOptions = {} } = {}) {
  /** @type {import('../storyforge-mcp/http.mjs').HttpHandler[]} */
  const codexMiddleware = []
  const localAccount = createAccountMiddleware(accountOptions)
  const server = createServer((req, res) => {
    const next = () => { void handle(req, res).catch(() => { if (!res.headersSent) finish(res, 500, hostCopy(req.headers['accept-language'], 'en').text('/source_27ab4f9678f5c4d0d9705897')); else res.destroy() }) }
    if (mcpHandler) mcpHandler(req, res, next)
    else next()
  })
  const mcpHandler = browserMcp?.(server)
  // Reuse the governed, lazy Codex bridge; never create a second AI transport.
  localCodexPlugin().configureServer({ middlewares: { use: fn => codexMiddleware.push(fn) }, httpServer: server })
  // Desktop supplies its fixed, unpacked resource root. Python cannot execute
  // a worker inside app.asar. Browser requests never select modules or paths.
  const ttsModule = pathToFileURL(resolve(localTtsRoot, 'scripts/ttrpg-local-tts/product-bridge.mjs')).href
  let ttsReady, closed = false
  server.once('close', () => { closed = true })
  async function localTts(req, res) {
    const send = (code, error) => {
      if (res.destroyed || res.writableEnded) return
      res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
      res.end(JSON.stringify({ error, automaticRetryAllowed: false }))
    }
    if (req.headers['x-storyforge-tts'] !== '1' || req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin') return send(403, 'local-origin-required')
    if (closed || !process.env.STORYFORGE_TTRPG_LOCAL_TTS_RUNTIME_DIR) return send(503, 'selected-local-voice-unavailable')
    try {
      // Loading/checking the original bridge never starts inference. Its job
      // claims, explicit start, lease, cancellation and raw readers are shared
      // with development; failed initialization is not invisibly retried.
      ttsReady ??= import(ttsModule).then(({ localTtsPlugin }) => {
        if (closed) throw new Error(hostCopy(req.headers['accept-language'], 'en').text('/source_2778d691dda31a4bc729f453'))
        const middleware = []
        localTtsPlugin().configureServer({ middlewares: { use: fn => middleware.push(fn) }, httpServer: server })
        if (middleware.length !== 1) throw new Error(hostCopy(req.headers['accept-language'], 'en').text('/source_fe310503a46de025a28a93c5'))
        return middleware[0]
      })
      const middleware = await ttsReady
      if (closed || req.aborted || res.destroyed || res.writableEnded) return
      return await middleware(req, res, () => send(404, 'not-found'))
    } catch { return send(503, 'selected-local-voice-unavailable') }
  }
  const root = resolve(webRoot)
  async function handle(req, res) {
    let url
    try { url = new URL(req.url, `http://${req.headers.host}`) } catch { return finish(res, 400, hostCopy(req.headers['accept-language'], 'en').text('/source_dbdf18a99c91466b3f109e88')) }
    if (!LOOPBACK.has(req.socket.remoteAddress) || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) return finish(res, 403, hostCopy(req.headers['accept-language'], 'en').text('/source_765f585599e7f3c40b0d04eb'))
    if ((req.headers.origin && req.headers.origin !== `http://${req.headers.host}`) || ['cross-site', 'same-site'].includes(req.headers['sec-fetch-site'])) return finish(res, 403, hostCopy(req.headers['accept-language'], 'en').text('/source_7392baf8e88d044f8aed4322'))
    if (url.pathname.startsWith(ACCOUNT_PREFIX + '/')) return localAccount(req, res, () => finish(res, 404, hostCopy(req.headers['accept-language'], 'en').text('/source_0802559db1375af3ff5caabb')))
    if (url.pathname === '/storyforge/local-diagnostics/launcher') {
      if (req.method !== 'GET') return finish(res, 405, hostCopy(req.headers['accept-language'], 'en').text('/source_5765cf564d4dd7a202f70732'))
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
      res.end(JSON.stringify(readDiagnostics()))
      return
    }
    if (url.pathname.startsWith('/storyforge/local-codex/')) return codexMiddleware[0](req, res, () => finish(res, 404, hostCopy(req.headers['accept-language'], 'en').text('/source_1954d5c87eff8ef9761fba2e')))
    if (url.pathname === '/storyforge/local-tts' || url.pathname.startsWith('/storyforge/local-tts/')) return localTts(req, res)
    const route = Object.keys(proxies).find(prefix => url.pathname === prefix || url.pathname.startsWith(`${prefix}/`))
    if (route) {
      if (!['GET', 'POST', 'OPTIONS'].includes(req.method)) return finish(res, 405, hostCopy(req.headers['accept-language'], 'en').text('/source_5765cf564d4dd7a202f70732'))
      const proxy = proxies[route]
      const rewritten = proxy.rewrite(url.pathname + url.search)
      if (!rewritten.startsWith('/') || rewritten.startsWith('//')) return finish(res, 400, hostCopy(req.headers['accept-language'], 'en').text('/source_d68de7db0ad099c846be6a5c'))
      const target = new URL(proxy.target)
      /** @type {import('node:http').OutgoingHttpHeaders} */
      const headers = {}
      for (const key of ['authorization', 'content-type', 'accept', 'anthropic-version', 'anthropic-beta', 'x-api-key', 'x-goog-api-key']) if (req.headers[key]) headers[key] = req.headers[key]
      if (route === '/opencode-proxy') {
        Object.assign(headers, goSessionHeaders(req.method, target.origin + rewritten, req.headers['x-opencode-session']))
      }
      if (route === '/gemini-proxy' && req.method === 'POST' && rewritten === '/v1beta/interactions'
        && req.headers['api-revision'] === '2026-05-20') headers['api-revision'] = req.headers['api-revision']
      // Fixed upstream, verified TLS, streaming bodies; no arbitrary URL proxy or credential logging.
      const upstream = requestProvider({ hostname: target.hostname, port: 443, path: rewritten, method: req.method, headers }, response => {
        res.writeHead(response.statusCode || 502, { 'Content-Type': response.headers['content-type'] || 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
        response.pipe(res)
        response.on('error', () => res.destroy())
      })
      upstream.setTimeout(600_000, () => upstream.destroy())
      upstream.on('error', () => { if (!res.headersSent) finish(res, 502, hostCopy(req.headers['accept-language'], 'en').text('/source_afc14e2f00b8cfe8545ed966')); else res.destroy() })
      res.on('close', () => { if (!res.writableFinished) upstream.destroy() })
      req.pipe(upstream)
      return
    }
    if (!['GET', 'HEAD'].includes(req.method)) return finish(res, 405, hostCopy(req.headers['accept-language'], 'en').text('/source_5765cf564d4dd7a202f70732'))
    if (url.pathname === '/' || url.pathname === '/storyforge') { res.writeHead(302, { Location: '/storyforge/' }); res.end(); return }
    if (!url.pathname.startsWith('/storyforge/')) return finish(res, 404, hostCopy(req.headers['accept-language'], 'en').text('/source_0802559db1375af3ff5caabb'))
    let relative
    try { relative = decodeURIComponent(url.pathname.slice('/storyforge/'.length)) } catch { return finish(res, 400, hostCopy(req.headers['accept-language'], 'en').text('/source_283ed38465f5a7d1c5f50740')) }
    if (relative.includes('\\') || relative.includes('\0')) return finish(res, 400, hostCopy(req.headers['accept-language'], 'en').text('/source_283ed38465f5a7d1c5f50740'))
    let file = resolve(root, relative || 'index.html')
    if (!file.startsWith(root + sep)) return finish(res, 403, hostCopy(req.headers['accept-language'], 'en').text('/source_283ed38465f5a7d1c5f50740'))
    let info
    try { info = await stat(file); if (!info.isFile()) throw new Error() } catch {
      if (extname(relative)) return finish(res, 404, hostCopy(req.headers['accept-language'], 'en').text('/source_0802559db1375af3ff5caabb'))
      file = resolve(root, 'index.html'); info = await stat(file)
    }
    if (!(await realpath(file)).startsWith((await realpath(root)) + sep)) return finish(res, 403, hostCopy(req.headers['accept-language'], 'en').text('/source_283ed38465f5a7d1c5f50740'))
    if (file === resolve(root, 'index.html')) {
      const html = wrapAccountEntry(await readFile(file, 'utf8'))
      res.writeHead(200, { 'Content-Type': MIME['.html'], 'Content-Length': Buffer.byteLength(html), 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
      res.end(req.method === 'HEAD' ? undefined : html)
      return
    }
    res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream', 'Content-Length': info.size, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' })
    if (req.method === 'HEAD') { res.end(); return }
    const stream = createReadStream(file); stream.on('error', () => res.destroy()); stream.pipe(res)
  }
  return server
}

// Packaged Electron puts launch/update flags in argv[1], not a script filename.
// Importing this server must never try to resolve such flags as real files.
function isDirectEntrypoint() {
  if (!process.argv[1]) return false
  try { return realpathSync(process.argv[1]) === fileURLToPath(import.meta.url) }
  catch { return false }
}
if (isDirectEntrypoint()) {
  monitorLauncherFailures()
  const { installStoryForgeBrowserMcp, readStoryForgeGalleryOrigin } = await import('../storyforge-mcp/browser-host.mjs')
  const launch = { command: process.execPath, args: [fileURLToPath(new URL('../storyforge-mcp/stdio.mjs', import.meta.url))], env: {} }
  const webRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../web')
  const galleryOrigin = await readStoryForgeGalleryOrigin(webRoot)
  const server = createPortableServer({ webRoot, browserMcp: httpServer => installStoryForgeBrowserMcp(httpServer, launch, galleryOrigin) })
  server.on('error', error => { recordLauncherFailure(error); console.error('code' in error && error.code === 'EADDRINUSE' ? hostCopy(commandLanguage(), 'en').text('/source_84c3a9d6049317395647a7cf') : hostCopy(commandLanguage(), 'en').text('/source_0431baaff52c80178efbaa92')); process.exitCode = 1 })
  let endSession = () => {}
  server.listen(1111, '127.0.0.1', () => {
    endSession = beginLauncherSession()
    const url = 'http://localhost:1111/storyforge/'
    console.log(`StoryForge: ${url}\nKeep this window open. Press Ctrl+C to stop.\nYour works remain in this browser; export a backup before switching browser or address.`)
    if (!process.argv.includes('--no-open')) {
      const command = process.platform === 'win32' ? 'rundll32' : process.platform === 'darwin' ? 'open' : 'xdg-open'
      const args = process.platform === 'win32' ? ['url.dll,FileProtocolHandler', url] : [url]
      const child = spawn(command, args, { stdio: 'ignore', detached: true }); child.on('error', () => console.log('Open the address above in your browser.')); child.unref()
    }
  })
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => {
    endSession()
    server.close()
    server.closeAllConnections() // Closing an active stream must also cancel its provider request.
  })
  process.on('exit', () => { if (!process.exitCode) endSession() })
}
