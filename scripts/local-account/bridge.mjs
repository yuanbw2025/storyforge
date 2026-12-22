import { readFileSync } from 'node:fs'
import { createAccountStore, validAccount, validDevice } from './store.mjs'

export const PREFIX = '/storyforge/local-account/v1'
const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])
/** @param {import('node:http').IncomingMessage} req */
export function allowedRequest(req) {
  try {
    const url = new URL(`http://${req.headers.host}`)
    return !!req.socket.remoteAddress && LOOPBACK.has(req.socket.remoteAddress) && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)
      && (!req.headers.origin || req.headers.origin === `${'encrypted' in req.socket && req.socket.encrypted ? 'https' : 'http'}://${url.host}`)
      && (!req.headers['sec-fetch-site'] || req.headers['sec-fetch-site'] === 'same-origin')
  } catch { return false }
}
/** @param {import('node:http').ServerResponse} res @param {number} status @param {unknown} data @param {boolean} [js] */
function send(res, status, data, js = false) {
  res.writeHead(status, { 'Content-Type': js ? 'text/javascript; charset=utf-8' : 'application/json; charset=utf-8',
    'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'same-origin' })
  res.end(js ? String(data) : JSON.stringify(data))
}
/** @param {import('./store.mjs').AccountOptions} [options] @returns {import('vite').Connect.NextHandleFunction} */
export function createAccountMiddleware(options = {}) {
  const store = createAccountStore(options)
  return async (req, res, next) => {
    const path = req.url?.split('?')[0]
    if (!path?.startsWith(PREFIX + '/')) return next()
    if (!allowedRequest(req)) return send(res, 403, { error: 'LOCAL_ORIGIN_REQUIRED' })
    if (path === PREFIX + '/bootstrap.js' && req.method === 'GET') {
      return send(res, 200, readFileSync(new URL('./browser.mjs', import.meta.url), 'utf8'), true)
    }
    if (path !== PREFIX + '/session') return send(res, 404, { error: 'NOT_FOUND' })
    if (req.method !== 'POST' || req.headers['x-storyforge-account'] !== '1'
      || !/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) return send(res, 403, { error: 'JSON_PROOF_REQUIRED' })
    try {
      const chunks = []; let bytes = 0
      for await (const chunk of req) { bytes += chunk.length; if (bytes > 4096) return send(res, 413, { error: 'TOO_LARGE' }); chunks.push(chunk) }
      let body
      try { body = JSON.parse(Buffer.concat(chunks).toString()) } catch { return send(res, 400, { error: 'INVALID_REQUEST' }) }
      if (!body || typeof body !== 'object' || Array.isArray(body)) return send(res, 400, { error: 'INVALID_REQUEST' })
      if (body.op === 'read' && Object.keys(body).length === 1) {
        const state = store.read() || store.change(null, null).state
        return send(res, 200, { state, serviceOrigin: store.serviceOrigin })
      }
      if (!['write', 'adopt'].includes(body.op) || !validDevice(body.revision) || !validAccount(body.account)
        || (body.deviceId !== undefined && !validDevice(body.deviceId))
        || Object.keys(body).some(k => !['op', 'revision', 'account', 'deviceId'].includes(k))) return send(res, 400, { error: 'INVALID_REQUEST' })
      const result = store.change(body.revision, body.account, body.op === 'adopt' ? body.deviceId : undefined, body.op === 'adopt')
      return send(res, result.conflict ? 409 : 200, { ...result, serviceOrigin: store.serviceOrigin })
    } catch { return send(res, 503, { error: 'LOCAL_ACCOUNT_STORAGE_UNAVAILABLE' }) }
  }
}
/** Await identity restoration before the application reads localStorage, including
 * older worktrees launched with the local helper. No work/store imports run early.
 * @param {string} html
 */
export function wrapAccountEntry(html) {
  if (html.includes('data-storyforge-local-account')) return html
  return html.replace(/<script\b([^>]*\btype=["']module["'][^>]*)\bsrc=["']([^"']+)["']([^>]*)><\/script>/g,
    /** @param {string} tag @param {string} _before @param {string} source */
    (tag, _before, source) => {
      if (!(source.startsWith('/storyforge/assets/') || /^\/(?:storyforge\/)?src\/(entry\.ts|main\.tsx)$/.test(source))) return tag
      return `<script type="module" data-storyforge-local-account>void (async()=>{await import('${PREFIX}/bootstrap.js').then(m=>m.initializeLocalAccount()).catch(()=>{});try{await import(${JSON.stringify(source).replaceAll('<', '\\u003c')})}catch(error){
        if(window.dispatchEvent(new Event('storyforge:entry-load-failed',{cancelable:true})))throw error
      }})();</script>`
    })
}
/** @param {import('./store.mjs').AccountOptions} [options] @returns {import('vite').Plugin} */
export function localAccountPlugin(options = {}) {
  let enabled = false
  return {
    name: 'storyforge-local-account', apply: 'serve',
    configResolved(config) {
      enabled = config.mode !== 'showcase' && config.mode !== 'test'
        && process.env.STORYFORGE_LOCAL_ACCOUNT_DISABLED !== '1' && !process.env.CI
      if (enabled && config.env.VITE_STORYFORGE_ACCOUNTS_URL) options = { ...options, serviceOrigin: config.env.VITE_STORYFORGE_ACCOUNTS_URL }
    },
    configureServer(server) { if (enabled) server.middlewares.use(createAccountMiddleware(options)) },
    configurePreviewServer(server) { if (enabled) server.middlewares.use(createAccountMiddleware(options)) },
    transformIndexHtml: { order: 'post', handler: html => enabled ? wrapAccountEntry(html) : html },
  }
}
