import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { mkdtempSync, openSync, closeSync, fstatSync, lstatSync, readFileSync, constants } from 'node:fs'
import { rm } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { tmpdir, homedir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { join, resolve, isAbsolute, dirname } from 'node:path'

// A request may select a shipped locale, never supply provider instructions.
const instructions = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'instructions.json'), 'utf8'))
/** @param {unknown} value */
export function supportsInstructionLocale(value) {
  return typeof value === 'string' && Object.hasOwn(instructions, value)
}

// Reuse Codex's credential store; never read/copy its tokens or modify its config.
export const ISOLATION = {
  model_provider: 'storyforge-subscription', approval_policy: 'never', sandbox_mode: 'read-only',
  web_search: 'disabled', project_doc_max_bytes: 0,
  developer_instructions: '', mcp_servers: {}, plugins: {}, hooks: {},
  model_providers: { 'storyforge-subscription': { name: 'OpenAI', requires_openai_auth: true, wire_api: 'responses', request_max_retries: 0, stream_max_retries: 0 } },
  features: Object.fromEntries([
    'shell_tool', 'unified_exec', 'apps', 'plugins', 'remote_plugin', 'hooks', 'memories',
    'multi_agent', 'multi_agent_v2', 'code_mode', 'code_mode_host', 'browser_use',
    'browser_use_external', 'computer_use', 'image_generation', 'in_app_browser',
    'in_app_local_automation', 'workspace_dependencies', 'goals',
    'in_app_chat', 'in_app_voice', 'in_app_dictation', 'in_app_updates', 'realtime_conversation',
    'tool_suggest', 'sleep_tool', 'skill_search', 'skill_mcp_dependency_install', 'view_image',
    'daemon_auto_start', 'unbounded_connection_retries', 'worktrees', 'auth_elicitation',
    'enable_mcp_apps', 'request_permissions_tool', 'shell_snapshot', 'unified_exec_tty',
    'browser_use_full_cdp_access', 'browser_annotation_api', 'multi_agent_v2_dynamic_tools',
    'external_agent_memory_import', 'guardian_conversation_history_tools', 'tool_call_mcp_elicitation',
  ].map(key => [key, false])),
}
function toml(value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return `{${Object.entries(value).map(([k, v]) => `${JSON.stringify(k)}=${toml(v)}`).join(',')}}`
  }
  return JSON.stringify(value)
}
const PUBLIC_TURN_ERRORS = new Set([
  'contextWindowExceeded', 'sessionBudgetExceeded', 'usageLimitExceeded', 'rateLimitExceeded',
  'flexUnavailable', 'serverOverloaded', 'cyberPolicy', 'misalignmentPolicyViolation', 'tooManyDenials',
  'internalServerError', 'unauthorized', 'badRequest', 'threadRollbackFailed', 'sandboxError', 'other',
])
const HTTP_TURN_ERRORS = new Set([
  'httpConnectionFailed', 'responseStreamConnectionFailed', 'responseStreamDisconnected', 'responseTooManyFailedAttempts',
])
// Only documented public identifiers and a valid HTTP status may leave the
// bridge. Free-form messages/details can include prompts, paths or secrets.
function publicTurnError(error) {
  const info = error?.codexErrorInfo
  if (typeof info === 'string' && PUBLIC_TURN_ERRORS.has(info)) return { code: info, httpStatusCode: null }
  if (info && typeof info === 'object' && !Array.isArray(info)) {
    const keys = Object.keys(info), code = keys[0]
    if (keys.length === 1 && HTTP_TURN_ERRORS.has(code)) {
      const status = info[code]?.httpStatusCode
      return { code, httpStatusCode: Number.isInteger(status) && status >= 100 && status <= 599 ? status : null }
    }
  }
  return { code: 'unclassified', httpStatusCode: null }
}
// Only public protocol variants may enter a receipt. Never retain arbitrary
// messages, additionalDetails, unknown variant strings, paths or credentials.
const TURN_FAILURE_LABELS = {
  contextWindowExceeded: '上下文长度超限', sessionBudgetExceeded: '单次会话预算超限',
  usageLimitExceeded: '使用额度已达上限', rateLimitExceeded: '请求频率受限',
  flexUnavailable: '弹性处理暂不可用', serverOverloaded: '服务暂时过载',
  cyberPolicy: '请求受提供商策略限制', misalignmentPolicyViolation: '请求受提供商策略限制',
  tooManyDenials: '请求被提供商停止', internalServerError: '提供商内部错误',
  unauthorized: '提供商未授权本次请求', badRequest: '请求参数未被提供商接受',
  threadRollbackFailed: '提供商无法回退会话', sandboxError: '提供商隔离环境错误',
  other: '提供商未给出可识别原因',
  httpConnectionFailed: '上游连接失败', responseStreamConnectionFailed: '回复流连接失败',
  responseStreamDisconnected: '回复流已断开', responseTooManyFailedAttempts: '提供商已停止失败尝试',
}
const HTTP_FAILURE_VARIANTS = new Set(['httpConnectionFailed', 'responseStreamConnectionFailed', 'responseStreamDisconnected', 'responseTooManyFailedAttempts'])
function turnFailureDetail(info) {
  const keys = info && typeof info === 'object' && !Array.isArray(info) ? Object.keys(info) : []
  const code = typeof info === 'string' && !HTTP_FAILURE_VARIANTS.has(info) ? info : keys.length === 1 && HTTP_FAILURE_VARIANTS.has(keys[0]) ? keys[0] : null
  if (!code || !Object.hasOwn(TURN_FAILURE_LABELS, code)) return ''
  const http = typeof info === 'object' && HTTP_FAILURE_VARIANTS.has(code) ? info[code]?.httpStatusCode : null
  const status = Number.isInteger(http) && http >= 400 && http <= 599 ? `，HTTP ${http}` : ''
  return `（提供商报告：${TURN_FAILURE_LABELS[code]}；${code}${status}）`
}
// Only a matching turn/completed notification establishes a provider terminal state.
// Never persist provider error text: it can contain input, paths or credentials.
export class CodexTurnError extends Error {
  constructor(providerTurn, error, priorDiagnostic) {
    const diagnostic = error == null ? priorDiagnostic ?? publicTurnError(null) : publicTurnError(error)
    const codexErrorInfo = HTTP_TURN_ERRORS.has(diagnostic.code) ? {[diagnostic.code]: {httpStatusCode: diagnostic.httpStatusCode}} : diagnostic.code
    super(providerTurn.status === 'interrupted'
      ? 'Codex 已确认本次生成被中断；未完成内容不会成为正式候选，不会自动重发。'
      : `Codex 已确认本次生成失败${turnFailureDetail(codexErrorInfo)}；未完成内容不会成为正式候选，不会自动重发。`)
    this.providerTurn = providerTurn
    this.codexDiagnostic = diagnostic
  }
}

// Opt-in provenance for one global instruction file already supplied by the
// caller's authorizing user. Ordinary product sessions keep the zero-source rule.
/** @typedef {{readonly path: string; readonly sha256: string}} DeclaredInstructionSource */

/** @param {unknown} value @returns {readonly DeclaredInstructionSource[]} */
function declaredInstructions(value) {
  if (!Array.isArray(value) || value.length > 1) throw new Error('CODEX_DECLARED_INSTRUCTIONS_INVALID')
  const globalPath = join(resolve(process.env.CODEX_HOME || join(homedir(), '.codex')), 'AGENTS.md')
  return Object.freeze(value.map((/** @type {unknown} */ entry) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)
      || JSON.stringify(Object.keys(entry).sort()) !== JSON.stringify(['path', 'sha256'])
      || !('path' in entry) || typeof entry.path !== 'string' || !isAbsolute(entry.path) || entry.path !== globalPath
      || !('sha256' in entry) || typeof entry.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(entry.sha256)) throw new Error('CODEX_DECLARED_INSTRUCTIONS_INVALID')
    return Object.freeze({ path: entry.path, sha256: entry.sha256 })
  }))
}

/** @param {string} path */
function instructionFileHash(path) {
  let descriptor
  try {
    if (lstatSync(path).isSymbolicLink()) throw new Error('CODEX_INSTRUCTION_FILE_INVALID')
    descriptor = openSync(path, constants.O_RDONLY | (constants.O_NOFOLLOW || 0))
    if (!fstatSync(descriptor).isFile()) throw new Error('CODEX_INSTRUCTION_FILE_INVALID')
    return createHash('sha256').update(readFileSync(descriptor)).digest('hex')
  } catch { throw new Error('CODEX_INSTRUCTION_FILE_UNAVAILABLE') }
  finally { if (descriptor !== undefined) closeSync(descriptor) }
}

/** @param {string} cwd */
function removeWorkingDirectory(cwd) {
  void rm(cwd, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
    .catch(() => { console.warn('CODEX_TEMP_CLEANUP_FAILED') })
}

/** @typedef {{cwd: string, env: NodeJS.ProcessEnv, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: boolean}} RuntimeSpawnOptions */
/** @typedef {Pick<import('node:child_process').ChildProcessWithoutNullStreams, 'stdin'|'stdout'|'stderr'> & {kill: () => unknown, on: (event: 'error'|'exit'|'close', listener: () => void) => unknown}} RuntimeProcess */
export class CodexRuntime {
  /** @param {{executable?: string, spawnProcess?: (executable: string, args: string[], options: RuntimeSpawnOptions) => RuntimeProcess,
   * useGlobalInstructions?: boolean, declaredInstructionSources?: readonly DeclaredInstructionSource[]}} [options] */
  constructor({
    executable = process.env.STORYFORGE_CODEX_BIN || 'codex',
    spawnProcess = spawn,
    useGlobalInstructions = process.env.STORYFORGE_CODEX_USE_GLOBAL_INSTRUCTIONS === '1',
    declaredInstructionSources = [],
  } = {}) {
    this.executable = executable; this.spawnProcess = spawnProcess
    this.useGlobalInstructions = useGlobalInstructions === true
    /** @readonly */
    this.declaredInstructionSources = declaredInstructions(declaredInstructionSources)
    Object.defineProperty(this, 'declaredInstructionSources', { writable: false, enumerable: false, configurable: false })
    this.pending = new Map(); this.listeners = new Set(); this.sequence = 0
  }
  verifyDeclaredInstructionFiles() {
    for (const entry of this.declaredInstructionSources) {
      if (instructionFileHash(entry.path) !== entry.sha256) throw new Error('CODEX_INSTRUCTION_SOURCE_DRIFT')
    }
  }
  /** @param {unknown} actual @returns {readonly DeclaredInstructionSource[]} */
  verifyInstructionSources(actual) {
    if (!this.declaredInstructionSources.length && this.useGlobalInstructions) {
      if (!Array.isArray(actual)) throw new Error('Codex 未返回可核验的指令来源列表；未发送生成请求。')
      if (!actual.length) return Object.freeze([])
      if (actual.length !== 1 || typeof actual[0] !== 'string' || !isAbsolute(actual[0]) || !this.globalInstructionSources?.has(actual[0])) {
        throw new Error('Codex 会话含有未预期的指令来源；未发送生成请求。')
      }
      return Object.freeze([])
    }
    if (!Array.isArray(actual) || actual.some(path => typeof path !== 'string')
      || actual.length !== this.declaredInstructionSources.length || new Set(actual).size !== actual.length
      || actual.some(path => !this.declaredInstructionSources.some(entry => entry.path === path))) {
      const code = 'CODEX_INSTRUCTION_SOURCES_MISMATCH'
      throw Object.assign(new Error(this.declaredInstructionSources.length ? code : 'Codex 模型或上下文隔离检查失败；已停止生成。'), { code })
    }
    return Object.freeze(actual.map(path => {
      const declared = this.declaredInstructionSources.find(entry => entry.path === path)
      const sha256 = instructionFileHash(path)
      if (!declared || sha256 !== declared.sha256) throw new Error('CODEX_INSTRUCTION_SOURCE_DRIFT')
      return Object.freeze({ path, sha256 })
    }))
  }
  async start() {
    if (this.starting) return this.starting
    this.starting = this.initialize().catch(error => { this.close(); throw error })
    return this.starting
  }
  async initialize(disabledServers = {}) {
    const overrides = Object.entries({ ...ISOLATION, ...disabledServers }).flatMap(([k, v]) => ['-c', `${k}=${toml(v)}`])
    const env = { ...process.env }
    const cwd = mkdtempSync(join(tmpdir(), 'storyforge-codex-'))
    // Check the global sources for the same Codex home the child inherits.
    const codexHome = env.CODEX_HOME ? resolve(cwd, env.CODEX_HOME) : join(homedir(), '.codex')
    this.globalInstructionSources = new Set([
      join(codexHome, 'AGENTS.md'),
      join(codexHome, 'AGENTS.override.md'),
    ])
    // Do not inherit a paid API override or a parent chat's execution identity.
    for (const key of ['OPENAI_API_KEY', 'CODEX_API_KEY', 'CODEX_ACCESS_TOKEN', 'CODEX_THREAD_ID', 'CODEX_INTERNAL_ORIGINATOR_OVERRIDE', 'OPENAI_BASE_URL']) delete env[key]
    try {
      this.child = this.spawnProcess(this.executable, ['app-server', '--listen', 'stdio://', ...overrides], {
        cwd, env, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true,
      })
    } catch (error) {
      removeWorkingDirectory(cwd)
      throw error
    }
    this.cwd = cwd
    const child = this.child
    // Windows can keep cwd locked after kill(). A replacement may already own a different cwd.
    child.on('close', () => removeWorkingDirectory(cwd))
    child.stdin.on('error', () => {})
    child.stderr.on('data', () => {}) // Codex diagnostics can contain local paths or secrets.
    this.child.on('error', () => child === this.child && this.fail(new Error('未能启动 Codex。请安装 Codex CLI，或设置 STORYFORGE_CODEX_BIN 为可执行文件路径。')))
    this.child.on('exit', () => child === this.child && this.fail(new Error('Codex 服务已退出；在途请求结果未知，请检查记录后再重试。')))
    this.lines = createInterface({ input: this.child.stdout })
    this.lines.on('line', line => {
      let message
      try { message = JSON.parse(line) } catch { return }
      if (message.id != null && !message.method) {
        const pending = this.pending.get(message.id)
        if (!pending) return
        clearTimeout(pending.timer); this.pending.delete(message.id)
        if (message.error) pending.reject(new Error('Codex 协议请求失败，请检查版本、登录或模型权限。'))
        else pending.resolve(message.result)
      } else if (message.id != null) {
        // No tool/approval or filesystem RPC is ever granted by the bridge.
        this.child.stdin.write(JSON.stringify({ id: message.id, error: { code: -32601, message: 'StoryForge text provider forbids tool execution' } }) + '\n')
        for (const listener of this.listeners) listener({ method: 'bridge/forbiddenTool', params: message.params })
      } else {
        for (const listener of this.listeners) listener(message)
      }
    })
    const initialized = await this.rpc('initialize', { clientInfo: { name: 'storyforge', title: 'StoryForge', version: '1.0.0' }, capabilities: { experimentalApi: true } })
    const version = /^storyforge\/(\d+)\.(\d+)\.(\d+)([^ ]*)/.exec(initialized.userAgent || '')
    if (!version || (Number(version[1]) === 0 && Number(version[2]) < 162)) throw new Error('Codex CLI 版本不支持已验证的隔离协议；请升级到 0.162.0 或更高版本。')
    this.version = `Codex ${version[1]}.${version[2]}.${version[3]}${version[4]}`
    this.child.stdin.write(JSON.stringify({ method: 'initialized', params: {} }) + '\n')
    const { config } = await this.rpc('config/read', { includeLayers: false })
    const activeServers = Object.entries(config.mcp_servers || {}).filter(([, server]) => server.enabled !== false)
    if (activeServers.some(([name]) => !/^[a-zA-Z0-9_-]+$/.test(name))) throw new Error('Codex MCP 配置名称无法安全隔离。')
    if (activeServers.length && !Object.keys(disabledServers).length) {
      this.child = null; this.cwd = null; this.lines.close(); child.kill()
      return this.initialize(Object.fromEntries(activeServers.map(([name]) => [`mcp_servers.${name}.enabled`, false])))
    }
    // Overrides must take effect before any model request. Never weaken admin policy.
    if (config.model_provider !== 'storyforge-subscription' || config.web_search !== 'disabled'
      || activeServers.length
      || ['base_url', 'env_key', 'experimental_bearer_token', 'http_headers', 'env_http_headers', 'query_params', 'auth'].some(key => config.model_providers?.['storyforge-subscription']?.[key] != null)
      || config.model_providers?.['storyforge-subscription']?.request_max_retries !== 0 || config.model_providers?.['storyforge-subscription']?.stream_max_retries !== 0
      || Object.entries(ISOLATION.features).some(([key]) => config.features?.[key] !== false)) {
      throw new Error('当前 Codex 配置无法隔离为文本提供商；已阻止生成。请检查版本与受管理配置。')
    }
    const skills = await this.rpc('skills/list', { cwds: [this.cwd] })
    this.disabledSkills = (skills.data || []).flatMap(entry => (entry.skills || []).map(skill => ({ path: skill.path, enabled: false })))
  }
  rpc(method, params, timeout = 30_000) {
    if (!this.child?.stdin?.writable) return Promise.reject(new Error('Codex 连接已停止。'))
    return new Promise((resolve, reject) => {
      const id = ++this.sequence
      const timer = setTimeout(() => { this.pending.delete(id); reject(new Error('Codex 请求超时；请检查服务状态。')) }, timeout)
      this.pending.set(id, { resolve, reject, timer })
      this.child.stdin.write(JSON.stringify({ id, method, params }) + '\n', error => {
        if (error) { clearTimeout(timer); this.pending.delete(id); reject(new Error('Codex 连接已断开。')) }
      })
    })
  }
  onEvent(listener) { this.listeners.add(listener); return () => this.listeners.delete(listener) }
  fail(error) {
    for (const { reject, timer } of this.pending.values()) { clearTimeout(timer); reject(error) }
    this.pending.clear()
    for (const listener of this.listeners) listener({ method: 'bridge/disconnected', params: {} })
    this.starting = null
  }
  async account() {
    await this.start()
    const { account } = await this.rpc('account/read', { refreshToken: false })
    if (!account) return { state: 'login-required' }
    if (account.type !== 'chatgpt') return { state: 'wrong-auth', message: '当前 Codex 未使用 ChatGPT 登录；不会使用 API Key 或其他提供商代替。' }
    return { state: 'ready', label: account.email ? account.email.replace(/^(.{1,2}).*(@.*)$/, '$1***$2') : 'ChatGPT 账号', plan: account.planType }
  }
  async models() {
    if ((await this.account()).state !== 'ready') throw new Error('请先在本机 Codex 中使用 ChatGPT 登录。')
    const models = []; let cursor = null
    for (let page = 0; page < 10; page++) {
      const result = await this.rpc('model/list', { limit: 100, cursor, includeHidden: false })
      models.push(...result.data.filter(model => !model.hidden).map(model => ({ id: model.model, label: model.displayName, isDefault: model.isDefault })))
      cursor = result.nextCursor
      if (!cursor) return models
    }
    throw new Error('Codex 模型目录过大，请升级连接服务。')
  }
  async login() {
    await this.start()
    const result = await this.rpc('account/login/start', { type: 'chatgpt' })
    const url = new URL(result.authUrl)
    if (url.protocol !== 'https:' || !['auth.openai.com', 'auth0.openai.com', 'chatgpt.com'].includes(url.hostname)) throw new Error('Codex 返回了不受支持的登录地址。')
    return { url: url.href }
  }
  async generate(input, notify, signal) {
    if ((await this.account()).state !== 'ready') throw new Error('Codex 登录不可用。请检查本机 ChatGPT 登录；不会切换付费 API。')
    if (!(await this.models()).some(model => model.id === input.model)) throw new Error('当前 Codex 模型目录没有所选模型，请刷新模型并重新选择。')
    let threadId; let turnId; let unsubscribe = () => {}; let timer; let turnDiagnostic
    try {
      this.verifyDeclaredInstructionFiles()
      const policy = instructions[supportsInstructionLocale(input.instructionLocale) ? input.instructionLocale : 'en']
      const started = await this.rpc('thread/start', {
        model: input.model, modelProvider: 'storyforge-subscription', allowProviderModelFallback: false,
        cwd: this.cwd, sandbox: 'read-only', approvalPolicy: 'never', ephemeral: true,
        environments: [], selectedCapabilityRoots: [], dynamicTools: [],
        config: { ...ISOLATION, 'skills.config': this.disabledSkills },
        baseInstructions: policy.base,
        developerInstructions: [
          ...input.messages.filter(m => m.role === 'system').map(m => m.content),
          ...(input.responseFormat === 'json_object' ? [policy.json] : []),
        ].join('\n\n'),
      })
      threadId = started.thread.id
      if (started.model !== input.model || started.modelProvider !== 'storyforge-subscription') {
        throw new Error('Codex 实际模型或提供商与 StoryForge 的请求不一致；未发送生成请求。')
      }
      this.verifyInstructionSources(started.instructionSources)
      if (signal.aborted) throw new Error('请求已取消。')
      const completion = new Promise((resolve, reject) => {
        const abort = (reason = '请求已取消；未完成内容不会成为正式候选。') => {
          if (turnId) void this.rpc('turn/interrupt', { threadId, turnId }).catch(() => {})
          reject(new Error(typeof reason === 'string' ? reason : '请求已取消；未完成内容不会成为正式候选。'))
        }
        signal.addEventListener('abort', abort, { once: true })
        if (input.capacityPolicy !== 'reference-service') timer = setTimeout(() => abort('Codex 生成超过 20 分钟，已停止。'), 20 * 60_000)
        const messages = new Map()
        const finalItems = new Set()
        const off = this.onEvent(({ method, params: p }) => {
          try {
            if (method === 'bridge/disconnected') return reject(new Error('Codex 已断开，在途请求结果未知。'))
            if (method === 'bridge/forbiddenTool') return abort('Codex 请求了不允许的工具；本次结果已被阻止。')
            if (p?.threadId !== threadId) return
            if (method === 'turn/started' && !turnId) turnId = p.turn.id
            if (p.turnId && turnId && p.turnId !== turnId) return
            if (method === 'error' && p.turnId === turnId && typeof turnId === 'string') {
              turnDiagnostic = publicTurnError(p.error)
            }
            if (method === 'item/started' && !['userMessage', 'agentMessage', 'reasoning'].includes(p.item.type)) {
              return abort('Codex 尝试执行文本生成范围外的工具；已阻止本次结果。')
            }
            if (method === 'item/started' && p.item.type === 'agentMessage' && p.item.phase === 'final_answer') { finalItems.add(p.item.id); messages.set(p.item.id, '') }
            if (method === 'item/agentMessage/delta' && finalItems.has(p.itemId)) {
              messages.set(p.itemId, (messages.get(p.itemId) || '') + p.delta)
              notify({ text: [...messages.values()].join('\n') })
            }
            if (method === 'item/completed' && p.item.type === 'agentMessage' && p.item.phase !== 'commentary') {
              messages.set(p.item.id, p.item.text)
              notify({ text: [...messages.values()].join('\n') })
            }
            if (method === 'thread/tokenUsage/updated') notify({ usage: p.tokenUsage.last })
            if (method === 'turn/completed') {
              if (turnId && typeof p.turn?.id === 'string' && p.turn.id !== turnId) return
              resolve(p.turn)
            }
          } catch { abort('Codex 返回或恢复记录处理失败，已停止本次请求。') }
        })
        unsubscribe = () => { off(); signal.removeEventListener('abort', abort) }
      })
      // Attach a rejection handler before awaiting turn/start to avoid an abort race.
      completion.catch(() => {})
      if ((await this.account()).state !== 'ready') throw new Error('Codex 登录状态已改变，已阻止发送。')
      if (signal.aborted) throw new Error('请求已取消。')
      const instructionSources = this.verifyInstructionSources(started.instructionSources)
      if (this.declaredInstructionSources.length) notify({ instructionSources })
      notify({ dispatched: true })
      const turn = await this.rpc('turn/start', {
        threadId, input: [{ type: 'text', text: JSON.stringify(input.messages.filter(m => m.role !== 'system')), text_elements: [] }],
        model: input.model, effort: 'medium', environments: [],
        ...(input.outputSchema ? { outputSchema: input.outputSchema } : {}),
      })
      turnId = turn.turn.id
      if (signal.aborted) { void this.rpc('turn/interrupt', { threadId, turnId }).catch(() => {}); throw new Error('请求已取消。') }
      const completed = await completion
      if (!completed || completed.id !== turnId || typeof turnId !== 'string' || !turnId
        || !['completed', 'failed', 'interrupted'].includes(completed.status)) {
        throw new Error('Codex 结束通知无法核验，本次结果未知；不会自动重发。')
      }
      const providerTurn = { threadId, turnId, status: completed.status }
      if (completed.status !== 'completed') throw new CodexTurnError(providerTurn, completed.error, turnDiagnostic)
      notify({ providerTurn })
    } finally {
      clearTimeout(timer); unsubscribe()
      if (threadId) void this.rpc('thread/unsubscribe', { threadId }).catch(() => {})
    }
  }
  close() {
    const child = this.child; this.child = null; this.cwd = null
    this.lines?.close(); child?.kill(); this.fail(new Error('Codex 连接已停止。'))
  }
}
