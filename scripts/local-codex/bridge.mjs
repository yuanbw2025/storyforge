import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync, renameSync, openSync, closeSync, unlinkSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { CodexRuntime, CodexTurnError, supportsInstructionLocale } from './runtime.mjs'

export const PREFIX = '/storyforge/local-codex/v1'
const UUID = /^[a-f0-9-]{36}$/i
const TERMINAL = new Set(['completed', 'failed', 'cancelled', 'unknown'])
const DURABLE_RETENTION = 'until-owner-ack-v1'
const pinned = record => record.receiptRetention === DURABLE_RETENTION && record.ownerAcknowledgedAt == null
const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])
export function allowedRequest(req) {
  try {
    const url = new URL(`http://${req.headers.host}`)
    return LOOPBACK.has(req.socket.remoteAddress)
      && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
      && req.headers['x-storyforge-codex'] === '1'
      && (!req.headers.origin || req.headers.origin === `${req.socket.encrypted ? 'https' : 'http'}://${url.host}`)
      && (!req.headers['sec-fetch-site'] || req.headers['sec-fetch-site'] === 'same-origin')
  } catch { return false }
}
function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
  res.end(JSON.stringify(body))
}
function publicReceipt({ hash, ...record }) {
  return { ...record, ...(/^[a-f0-9]{64}$/.test(hash ?? '')
    ? { requestHash: hash, requestHashAlgorithm: 'sha256-json-request-v1' } : {}) }
}
async function readBody(req) {
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) throw new Error('仅接受 JSON 请求。')
  const chunks = []
  for await (const chunk of req) {
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}
export function validateInput(input) {
  if (!input || !UUID.test(input.id) || typeof input.model !== 'string' || !input.model.trim() || (input.capacityPolicy !== 'reference-service' && input.model.length > 200)
    || !Array.isArray(input.messages) || !input.messages.length || (input.capacityPolicy !== 'reference-service' && input.messages.length > 500)
    || input.messages.some(m => !m || !['system', 'user', 'assistant'].includes(m.role) || typeof m.content !== 'string')
    || (input.outputSchema != null && (typeof input.outputSchema !== 'object' || Array.isArray(input.outputSchema)))
    || (input.responseFormat != null && input.responseFormat !== 'json_object')
    || (input.capacityPolicy !== undefined && input.capacityPolicy !== 'reference-service')
    || (input.instructionLocale !== undefined && !supportsInstructionLocale(input.instructionLocale))
    || (input.receiptRetention !== undefined && input.receiptRetention !== DURABLE_RETENTION)
    || Object.keys(input).some(k => !['id', 'model', 'messages', 'outputSchema', 'responseFormat', 'receiptRetention', 'capacityPolicy', 'instructionLocale'].includes(k))) throw new Error('无效的 Codex 文本请求。')
  return input
}

/** Private transport receipts only; never a second Work/Canon database.
 * @param {{runtime?: Pick<CodexRuntime, 'account'|'models'|'generate'|'close'|'login'> & {version?: string}, journalDir?: string}} [options]
 */
export function createBridge({ runtime = new CodexRuntime(), journalDir = join(homedir(), '.storyforge', 'codex', createHash('sha256').update(resolve('.')).digest('hex').slice(0, 16)) } = {}) {
  let records = new Map(); const active = new Map(); const queue = []; let working = false; let storageFailed = false
  mkdirSync(journalDir, { recursive: true, mode: 0o700 })
  let closed = false
  const lockFile = join(journalDir, 'owner.pid')
  try {
    const pid = Number(readFileSync(lockFile, 'utf8'))
    if (!Number.isInteger(pid) || pid < 1) throw new Error('Codex 记录锁无法识别。')
    try { process.kill(pid, 0); throw new Error('已有 StoryForge 服务使用此 Codex 记录目录。请停止另一服务。') }
    catch (error) { if (error.code === 'ESRCH') unlinkSync(lockFile); else throw error }
  } catch (error) { if (error.code !== 'ENOENT') throw error }
  const lock = openSync(lockFile, 'wx', 0o600); writeFileSync(lock, String(process.pid)); closeSync(lock)
  const file = join(journalDir, 'receipts.json')
  try {
    const saved = JSON.parse(readFileSync(file, 'utf8'))
    if (!Array.isArray(saved) || saved.some(r => !r || !UUID.test(r.id) || !Number.isFinite(r.createdAt) || typeof r.text !== 'string'
      || (r.receiptRetention !== undefined && r.receiptRetention !== DURABLE_RETENTION)
      || (r.capacityPolicy !== undefined && r.capacityPolicy !== 'reference-service')
      || (r.ownerAcknowledgedAt != null && !Number.isFinite(r.ownerAcknowledgedAt))) || new Set(saved.map(r => r.id)).size !== saved.length) throw new Error('Invalid receipt journal')
    records = new Map(saved.map(r => [r.id, {
      ...r, ...(!TERMINAL.has(r.status) ? { status: 'unknown', error: '服务重启，先前请求结果未知；不会自动重发。' } : {}),
    }]))
  } catch (error) { if (error.code !== 'ENOENT') { unlinkSync(lockFile); throw new Error('Codex 恢复记录无法读取；请保留文件并检查，避免重复生成。') } }
  function persist() {
    if (closed) return
    for (const [id, record] of records) if (TERMINAL.has(record.status) && !pinned(record) && Date.now() - record.createdAt > 24 * 3600_000) records.delete(id)
    while (records.size > 100) {
      const oldest = [...records.values()].find(r => TERMINAL.has(r.status) && !pinned(r))
      if (!oldest) break
      records.delete(oldest.id)
    }
    writeFileSync(`${file}.tmp`, JSON.stringify([...records.values()]), { mode: 0o600 })
    renameSync(`${file}.tmp`, file)
  }
  try { persist() } catch (error) { unlinkSync(lockFile); throw error }
  function pump() {
    if (closed || storageFailed || working || !queue.length) return
    const job = queue.shift()
    if (job.controller.signal.aborted) { active.delete(job.input.id); pump(); return }
    working = true
    void run(job.input, job.record, job.controller).finally(() => { working = false; pump() }).catch(() => {})
  }
  async function run(input, record, controller) {
    let savedAt = 0
    try {
      await runtime.generate(input, update => {
        if (TERMINAL.has(record.status)) return
        Object.assign(record, update)
        if (update.dispatched) record.status = 'running'
        // Persist the dispatch boundary and final items, never prompts or credentials.
        if (update.dispatched || update.usage || Date.now() - savedAt >= 250) { persist(); savedAt = Date.now() }
      }, controller.signal)
      if (!record.text.trim()) throw new Error('Codex 返回空结果，未接受为成功生成。')
      if (!TERMINAL.has(record.status)) record.status = 'completed'
    } catch (error) {
      if (!TERMINAL.has(record.status)) {
        if (error instanceof CodexTurnError) {
          record.providerTurn = error.providerTurn
          record.status = error.providerTurn.status === 'interrupted' ? 'cancelled' : 'failed'
        } else record.status = controller.signal.aborted ? 'cancelled' : record.dispatched ? 'unknown' : 'failed'
        record.error = error.message || 'Codex 请求失败。'
      }
    } finally {
      active.delete(input.id)
      try { persist() } catch { storageFailed = true; record.status = 'unknown'; record.error = '恢复记录保存失败；已阻止新请求，请检查本机磁盘。' }
    }
  }
  function connectionHead() {
    const requests = [...active.keys()].sort().map(id => [id, records.get(id)?.status, records.get(id)?.dispatched])
    return { activeRequestCount: requests.length, revision: createHash('sha256').update(JSON.stringify(requests)).digest('hex') }
  }
  const middleware = async (req, res, next) => {
    const path = req.url?.split('?')[0]
    if (!path?.startsWith(PREFIX)) return next()
    if (!allowedRequest(req)) return send(res, 403, { error: 'Codex 仅允许本机同源页面访问。' })
    const route = path.slice(PREFIX.length)
    try {
      if (req.method === 'GET' && route === '/status') return send(res, 200, { ...await runtime.account(), version: runtime.version })
      if (req.method === 'GET' && route === '/connection') return send(res, 200, connectionHead())
      if (req.method === 'GET' && route === '/models') return send(res, 200, { models: await runtime.models() })
      if (req.method === 'GET' && route === '/requests') { persist(); return send(res, 200, { records: [...records.values()].reverse().map(publicReceipt) }) }
      if (req.method === 'POST' && route === '/login') { await readBody(req); if (active.size) return send(res, 409, { error: '请先停止或完成现有请求，再切换 Codex 登录。' }); return send(res, 200, await runtime.login()) }
      if (req.method === 'POST' && route === '/disconnect') {
        const body = await readBody(req)
        if (body?.expectedRevision !== undefined && body.expectedRevision !== connectionHead().revision) {
          return send(res, 409, { error: 'Codex 请求已变化，请重新检查要断开的连接。' })
        }
        for (const [id, controller] of active) { const r = records.get(id); if (!TERMINAL.has(r.status)) { r.status = 'unknown'; r.error = '连接已断开；请检查记录后再决定是否重试。' }; controller.abort() }
        runtime.close(); persist(); return send(res, 200, { disconnected: true })
      }
      if (req.method === 'POST' && route === '/requests') {
        if (storageFailed) return send(res, 503, { error: '恢复记录保存失败，已停止接收请求。请检查磁盘并重启本地服务。' })
        const input = validateInput(await readBody(req))
        const hash = createHash('sha256').update(JSON.stringify(input)).digest('hex')
        const existing = records.get(input.id)
        if (existing) return send(res, existing.hash === hash ? 200 : 409, existing.hash === hash ? { id: input.id } : { error: '请求编号已用于不同内容。' })
        if (input.capacityPolicy !== 'reference-service' && input.receiptRetention === DURABLE_RETENTION && [...records.values()].filter(record => pinned(record) && record.capacityPolicy !== 'reference-service').length >= 32) {
          return send(res, 409, { error: '已有 32 条待原作品回收的 Codex 回执；请核对原记录后继续，不会删除旧答复或自动重发。' })
        }
        if (input.capacityPolicy !== 'reference-service' && [...active.keys()].filter(id => records.get(id)?.capacityPolicy !== 'reference-service').length >= 32) return send(res, 409, { error: 'Codex 待处理请求已达 32 条。请等待或取消已有请求；不会自动重试。' })
        const record = { id: input.id, hash, model: input.model, createdAt: Date.now(), status: 'accepted', text: '', dispatched: false,
          ...(input.receiptRetention === DURABLE_RETENTION ? { receiptRetention: DURABLE_RETENTION } : {}),
          ...(input.capacityPolicy ? { capacityPolicy: input.capacityPolicy } : {}) }
        records.set(input.id, record)
        try { persist() } catch { records.delete(input.id); storageFailed = true; throw new Error('无法保存请求记录，未发送模型请求。') }
        const controller = new AbortController(); active.set(input.id, controller)
        send(res, 202, { id: input.id })
        queue.push({ input, record, controller }); pump()
        return
      }
      const match = /^\/requests\/([a-f0-9-]{36})(\/cancel|\/acknowledge)?$/i.exec(route)
      if (match) {
        const record = records.get(match[1])
        if (!record) return send(res, 404, { error: '请求记录不存在或已超过保留期限。' })
        if (req.method === 'GET' && !match[2]) return send(res, 200, publicReceipt(record))
        if (req.method === 'POST' && match[2] === '/acknowledge') {
          const body = await readBody(req)
          if (!body || Object.keys(body).length !== 4 || Object.keys(body).some(k => !['decision', 'model', 'requestHash', 'rawResponseHash'].includes(k))
            || body.decision !== 'owner-record-saved-v1') throw new Error('需要原作品明确确认已保存这条回执。')
          if (record.receiptRetention !== DURABLE_RETENTION || !TERMINAL.has(record.status) || active.has(record.id)) {
            return send(res, 409, { error: '原回执尚未形成可交接终态或未登记持有，请保留原记录。' })
          }
          if (body.model !== record.model || body.requestHash !== record.hash
            || body.rawResponseHash !== createHash('sha256').update(record.text).digest('hex')) {
            return send(res, 409, { error: '原模型、请求摘要或原文摘要不一致；回执继续保留。' })
          }
          record.ownerAcknowledgedAt ??= Date.now()
          persist()
          return send(res, 200, { id: record.id, acknowledged: true, acknowledgedAt: record.ownerAcknowledgedAt, status: record.status })
        }
        if (req.method === 'POST' && match[2] === '/cancel') {
          await readBody(req)
          active.get(record.id)?.abort()
          if (record.status === 'accepted') { record.status = 'cancelled'; record.error = '请求已取消。'; persist() }
          return send(res, 200, { requested: true })
        }
      }
      return send(res, 404, { error: '不支持的 Codex 操作。' })
    } catch (error) { if (!res.headersSent) send(res, 400, { error: error instanceof SyntaxError ? '无效的 JSON。' : error.message }) }
  }
  return { middleware, close() {
    if (closed) return
    for (const [id, c] of active) { const r = records.get(id); if (!TERMINAL.has(r.status)) { r.status = 'unknown'; r.error = '服务停止，未完成请求不会自动重发。' }; c.abort() }
    runtime.close(); persist(); closed = true; unlinkSync(lockFile)
  } }
}

export function localCodexPlugin() {
  const install = server => {
    // Lazy: API-only users and static builds never start Codex or create receipts.
    let bridge
    server.middlewares.use((req, res, next) => {
      if (!req.url?.startsWith(PREFIX)) return next()
      if (!allowedRequest(req)) return send(res, 403, { error: 'Codex 仅允许本机同源页面访问。' })
      try { bridge ||= createBridge(); void bridge.middleware(req, res, next) }
      catch { send(res, 503, { error: '无法启动 Codex 连接服务，请检查本机恢复记录目录的权限。' }) }
    })
    server.httpServer?.once('close', () => bridge?.close())
  }
  return { name: 'storyforge-local-codex', configureServer: install, configurePreviewServer: install }
}
