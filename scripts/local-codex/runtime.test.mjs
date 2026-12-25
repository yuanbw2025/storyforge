import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { homedir, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { PassThrough, Writable } from 'node:stream'
import { existsSync, mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { CodexRuntime, ISOLATION } from './runtime.mjs'

/** @typedef {import('./runtime.mjs').RuntimeSpawnOptions} RuntimeSpawnOptions */
/** @typedef {{ephemeral?: boolean; allowProviderModelFallback?: boolean; environments?: unknown[];
 * config?: typeof ISOLATION; baseInstructions?: string; developerInstructions?: string; outputSchema?: unknown}} FixtureParams */
/** @typedef {{id?: number; method?: string; params?: FixtureParams; error?: {code?: number}}} FixtureRpc */
/** @typedef {{account?: {type: string, email?: string}|null, config?: typeof ISOLATION, instructions?: unknown[]|((options: RuntimeSpawnOptions) => string[])|null, useGlobalInstructions?: boolean, model?: string, tool?: boolean, version?: string, terminal?: string, foreignTerminal?: boolean, disconnected?: boolean, codexErrorInfo?: unknown, events?: unknown[], completion?: Record<string, unknown>, declaredInstructionSources?: Array<{path:string,sha256:string}>, beforeReply?: (message: FixtureRpc, calls: readonly FixtureRpc[]) => void}} FixtureOptions */
/** @param {import('node:test').TestContext} t @param {FixtureOptions} [options]
 * @param {(finish: () => void) => void} [onStop] */
function fixture(t, { account = { type: 'chatgpt', email: 'test@example.com' }, config = ISOLATION, instructions = [], model = 'test', tool = false, version = '0.162.0', terminal = 'completed', foreignTerminal = false, disconnected = false, codexErrorInfo, events = [], completion, useGlobalInstructions = false, declaredInstructionSources = [], beforeReply } = {}, onStop = finish => finish()) {
  /** @type {FixtureRpc[]} */
  const calls = []
  /** @type {{executable: string; args: string[]; options: RuntimeSpawnOptions}[]} */
  const spawned = []
  const runtime = new CodexRuntime({ useGlobalInstructions, declaredInstructionSources, spawnProcess: (executable, args, options) => {
    spawned.push({ executable, args, options })
    const stdout = new PassThrough()
    /** @param {unknown} message */
    const emit = message => stdout.write(JSON.stringify(message) + '\n')
    const eventsForChild = new EventEmitter()
    const child = Object.assign(eventsForChild, { stdout, stderr: new PassThrough(), kill() {
      onStop(() => { eventsForChild.emit('exit'); stdout.end(); eventsForChild.emit('close') })
    }, stdin: new Writable({ write(chunk, _encoding, done) {
      /** @type {FixtureRpc} */
      const m = JSON.parse(chunk.toString())
      calls.push(m)
      if (!m.id || !m.method) { done(); return }
      /** @type {Record<string, unknown>} */
      const replies = {
        initialize: { userAgent: `storyforge/${version} (test)` }, 'config/read': { config }, 'skills/list': { data: [] },
        'account/read': { account }, 'model/list': { data: [{ model: 'test', displayName: 'Test', isDefault: true }] },
        'thread/start': {
          thread: { id: 'thread' }, model, modelProvider: 'storyforge-subscription',
          instructionSources: typeof instructions === 'function' ? instructions(options) : instructions,
        },
        'turn/start': { turn: { id: 'turn' } },
      }
      beforeReply?.(m, calls)
      emit({ id: m.id, result: replies[m.method] ?? {} }); done()
      if (m.method === 'turn/start') queueMicrotask(() => {
        emit({ method: 'turn/started', params: { threadId: 'thread', turn: { id: 'turn' } } })
        if (foreignTerminal) {
          emit({ method: 'turn/completed', params: { threadId: 'other-thread', turn: { id: 'turn', status: 'failed' } } })
          emit({ method: 'turn/completed', params: { threadId: 'thread', turn: { id: 'other-turn', status: 'failed' } } })
        }
        if (disconnected) { child.emit('exit'); return }
        for (const event of events) emit(event)
        if (tool) emit({ id: 900, method: 'item/commandExecution/requestApproval', params: { threadId: 'thread' } })
        emit({ method: 'item/completed', params: { threadId: 'thread', item: { type: 'agentMessage', id: 'comment', phase: 'commentary', text: 'not author content' } } })
        emit({ method: 'item/completed', params: { threadId: 'thread', item: { type: 'agentMessage', id: 'answer', phase: 'final_answer', text: '{"title":"候选"}' } } })
        emit({ method: 'thread/tokenUsage/updated', params: { threadId: 'thread', tokenUsage: { last: { inputTokens: 10, outputTokens: 5, totalTokens: 15 } } } })
        emit({ method: 'turn/completed', params: { threadId: 'thread', turn: { id: 'turn', ...(completion ?? { status: terminal, error: { message: 'private provider diagnostic', additionalDetails: 'private input', codexErrorInfo } }) } } })
      })
    } }) })
    return child
  } })
  t.after(() => runtime.close())
  return { runtime, calls, spawned }
}
const input = { model: 'test', messages: [{ role: 'system', content: 'StoryForge context' }, { role: 'user', content: 'write' }], outputSchema: { type: 'object' } }

test('isolated restart and shutdown release only the stopped process directory after close', async t => {
  const config = { ...ISOLATION, mcp_servers: { example: { enabled: true } } }
  /** @type {Array<() => void>} */
  const stops = []
  const { runtime, calls, spawned } = fixture(t, {
    config,
    beforeReply(message, recorded) {
      if (message.method === 'initialize' && recorded.length > 1) config.mcp_servers.example.enabled = false
    },
  }, finish => stops.push(finish))
  await runtime.start()
  assert.equal(spawned.length, 2)
  assert.ok(spawned[1].args.includes('mcp_servers.example.enabled=false'))
  assert.equal(calls.filter(x => x.method === 'config/read').length, 2)
  assert.equal(calls.some(x => x.method === 'turn/start'), false)
  const [first, second] = spawned.map(x => x.options.cwd)
  assert.notEqual(first, second)
  assert.equal(stops.length, 1)
  assert.ok(existsSync(first))
  stops[0]()
  await t.waitFor(() => assert.equal(existsSync(first), false))
  assert.ok(existsSync(second))
  runtime.close()
  runtime.close()
  assert.equal(stops.length, 2)
  assert.ok(existsSync(second))
  stops[1]()
  await t.waitFor(() => assert.equal(existsSync(second), false))
})

test('a failed isolation restart preserves the original error and both directories until close', async t => {
  /** @type {Array<() => void>} */
  const stops = []
  const { runtime, calls, spawned } = fixture(t, {
    config: { ...ISOLATION, mcp_servers: { example: { enabled: true } } },
  }, finish => stops.push(finish))
  await assert.rejects(runtime.start(), /无法隔离/)
  assert.equal(spawned.length, 2)
  assert.equal(stops.length, 2)
  assert.equal(calls.some(x => x.method === 'skills/list' || x.method === 'turn/start'), false)
  const [first, second] = spawned.map(x => x.options.cwd)
  assert.ok(existsSync(first) && existsSync(second))
  stops[1]()
  await t.waitFor(() => assert.equal(existsSync(second), false))
  assert.ok(existsSync(first))
  stops[0]()
  await t.waitFor(() => assert.equal(existsSync(first), false))
})

test('a synchronous spawn failure cleans up without replacing the startup error', async t => {
  const failure = new Error('SPAWN_FAILED')
  let cwd = ''
  const runtime = new CodexRuntime({ spawnProcess(_bin, _args, options) { cwd = options.cwd; throw failure } })
  await assert.rejects(runtime.start(), error => error === failure)
  assert.ok(cwd)
  await t.waitFor(() => assert.equal(existsSync(cwd), false))
})

test('reuses native auth, isolates thread, disables tools/retries, preserves schema and final answer', async t => {
  const { runtime, calls, spawned } = fixture(t); const updates = []
  await runtime.generate(input, v => updates.push(v), new AbortController().signal)
  assert.equal(updates.find(v => v.text)?.text, '{"title":"候选"}')
  assert.equal(updates.find(v => v.usage)?.usage.totalTokens, 15)
  assert.deepEqual(updates.find(v => v.providerTurn)?.providerTurn, { threadId: 'thread', turnId: 'turn', status: 'completed' })
  assert.equal(calls.some(v => v.method === 'account/login/start'), false)
  const thread = calls.find(v => v.method === 'thread/start')?.params
  assert.ok(thread?.config)
  assert.equal(thread.ephemeral, true); assert.equal(thread.allowProviderModelFallback, false)
  assert.deepEqual(thread.environments, []); assert.equal(thread.config.web_search, 'disabled')
  assert.equal(thread.developerInstructions, 'StoryForge context')
  assert.deepEqual(calls.find(v => v.method === 'turn/start')?.params?.outputSchema, input.outputSchema)
  assert.equal(spawned[0].options.env.OPENAI_API_KEY, undefined)
  assert.equal(thread.config.model_providers['storyforge-subscription'].stream_max_retries, 0)
  for (const key of ['skill_search', 'view_image', 'sleep_tool', 'unbounded_connection_retries', 'daemon_auto_start']) assert.equal(thread.config.features[key], false)
})
test('API-key or absent login cannot dispatch or fall back', async t => {
  for (const account of [null, { type: 'apiKey' }]) {
    const { runtime, calls } = fixture(t, { account })
    await assert.rejects(runtime.generate(input, () => {}, new AbortController().signal), /登录不可用/)
    assert.equal(calls.some(v => v.method === 'turn/start'), false)
  }
})
test('unknown model, inherited instructions and too-old protocol fail before generation', async t => {
  for (const options of [{ model: 'substituted' }, { instructions: [{ path: '/AGENTS.md' }] }, { version: '0.100.0' }]) {
    const { runtime, calls } = fixture(t, options)
    await assert.rejects(runtime.generate(input, () => {}, new AbortController().signal))
    assert.equal(calls.some(v => v.method === 'turn/start'), false)
  }
})

/** @param {import('node:test').TestContext} t */
function providedInstructions(t) {
  const directory = mkdtempSync(join(tmpdir(), 'storyforge-known-instructions-')), prior = process.env.CODEX_HOME
  process.env.CODEX_HOME = directory
  t.after(() => {
    if (prior === undefined) delete process.env.CODEX_HOME
    else process.env.CODEX_HOME = prior
    rmSync(directory, { recursive: true, force: true })
  })
  const path = join(directory, 'AGENTS.md'), content = 'Instruction text already provided by the authorizing user.\n'
  writeFileSync(path, content)
  return { path, sha256: createHash('sha256').update(content).digest('hex') }
}

test('default instruction policy still rejects an undeclared global AGENTS source', async t => {
  const source = providedInstructions(t), { runtime, calls } = fixture(t, { instructions: [source.path] })
  await assert.rejects(runtime.generate(input, () => {}, new AbortController().signal), error => {
    assert.ok(error instanceof Error && 'code' in error)
    assert.equal(error.message, 'Codex 模型或上下文隔离检查失败；已停止生成。')
    assert.equal(error.code, 'CODEX_INSTRUCTION_SOURCES_MISMATCH')
    return true
  })
  assert.equal(calls.some(call => call.method === 'turn/start'), false)
})

test('exact declared user-provided global instructions are verified and retained before dispatch', async t => {
  const source = providedInstructions(t), declaration = [{ ...source }]
  const { runtime, calls } = fixture(t, { instructions: [source.path], declaredInstructionSources: declaration })
  /** @typedef {{instructionSources?: readonly import('./runtime.mjs').DeclaredInstructionSource[]; dispatched?: boolean}} InstructionUpdate */
  /** @type {InstructionUpdate[]} */
  const updates = []
  declaration[0].sha256 = '0'.repeat(64)
  await runtime.generate(input, (/** @type {InstructionUpdate} */ update) => updates.push(update), new AbortController().signal)
  assert.deepEqual(updates.find(update => update.instructionSources)?.instructionSources, [source])
  assert.ok(updates.findIndex(update => update.instructionSources) < updates.findIndex(update => update.dispatched))
  assert.equal(calls.filter(call => call.method === 'turn/start').length, 1)
  assert.equal(calls.find(call => call.method === 'thread/start')?.params?.allowProviderModelFallback, false)
  assert.ok(Object.isFrozen(runtime.declaredInstructionSources[0]))
  assert.deepEqual(Object.getOwnPropertyDescriptor(runtime, 'declaredInstructionSources'), {
    value: [source], writable: false, enumerable: false, configurable: false,
  })
})

test('extra sources and instruction hash drift cannot dispatch even with a declaration', async t => {
  const source = providedInstructions(t)
  for (const instructions of [[source.path, join(source.path, 'extra')], [source.path, source.path], [{ path: source.path }], []]) {
    const { runtime, calls } = fixture(t, { instructions, declaredInstructionSources: [source] })
    await assert.rejects(runtime.generate(input, () => {}, new AbortController().signal), /CODEX_INSTRUCTION_SOURCES_MISMATCH/)
    assert.equal(calls.some(call => call.method === 'turn/start'), false)
  }
  const { runtime, calls } = fixture(t, { instructions: [source.path], declaredInstructionSources: [source], beforeReply: (message, recorded) => {
    if (message.method === 'account/read' && recorded.some(call => call.method === 'thread/start')) writeFileSync(source.path, 'Changed after thread preparation')
  } })
  await assert.rejects(runtime.generate(input, () => {}, new AbortController().signal), /CODEX_INSTRUCTION_SOURCE_DRIFT/)
  assert.equal(calls.some(call => call.method === 'turn/start'), false)
  for (const declaration of [[source, source], [{ ...source, path: join(source.path, 'other.md') }], [{ ...source, sha256: 'invalid' }]]) assert.throws(() => new CodexRuntime({ declaredInstructionSources: declaration }), /CODEX_DECLARED_INSTRUCTIONS_INVALID/)
})
test('an explicit local configuration accepts only the inherited Codex global instructions', async t => {
  /** @param {RuntimeSpawnOptions} options @param {string} [filename] */
  const globalPath = (options, filename = 'AGENTS.md') => {
    const home = options.env.CODEX_HOME ? resolve(options.cwd, options.env.CODEX_HOME) : join(homedir(), '.codex')
    return join(home, filename)
  }
  const compatible = fixture(t, { useGlobalInstructions: true, instructions: options => [globalPath(options)] })
  await compatible.runtime.generate(input, () => {}, new AbortController().signal)
  assert.equal(compatible.calls.filter(call => call.method === 'turn/start').length, 1)
  const thread = compatible.calls.find(call => call.method === 'thread/start')?.params
  assert.ok(thread?.config)
  assert.equal(thread.config.project_doc_max_bytes, 0)
  assert.equal(thread.config.features.shell_tool, false)
  assert.deepEqual(thread.environments, [])

  /** @type {FixtureOptions[]} */
  const disallowed = [
    { instructions: options => [globalPath(options)] },
    { useGlobalInstructions: true, instructions: options => [join(options.cwd, 'AGENTS.md')] },
    { useGlobalInstructions: true, instructions: options => [globalPath(options), globalPath(options, 'AGENTS.override.md')] },
    { useGlobalInstructions: true, instructions: null },
  ]
  for (const options of disallowed) {
    const { runtime, calls } = fixture(t, options)
    await assert.rejects(runtime.generate(input, () => {}, new AbortController().signal), /指令来源|全局指令|上下文隔离/)
    assert.equal(calls.some(call => call.method === 'turn/start'), false)
  }
})
test('unexpected approval/tool RPC is denied and cannot become successful output', async t => {
  const { runtime, calls } = fixture(t, { tool: true })
  await assert.rejects(runtime.generate(input, () => {}, new AbortController().signal), /工具/)
  assert.ok(calls.some(v => v.id === 900 && v.error?.code === -32601))
})
test('managed policy that keeps tools enabled blocks inference', async t => {
  const { runtime, calls } = fixture(t, { config: { ...ISOLATION, features: { ...ISOLATION.features, shell_tool: true } } })
  await assert.rejects(runtime.generate(input, () => {}, new AbortController().signal), /隔离/)
  assert.equal(calls.some(v => v.method === 'turn/start'), false)
})
test('failed and interrupted turns carry only verified terminal identity, never raw diagnostics', async t => {
  for (const terminal of ['failed', 'interrupted']) {
    const { runtime, calls } = fixture(t, { terminal }); const updates = []
    const error = await runtime.generate(input, v => updates.push(v), new AbortController().signal).catch(e => e)
    assert.deepEqual(error.providerTurn, { threadId: 'thread', turnId: 'turn', status: terminal })
    assert.equal(`${error.message}${JSON.stringify(error)}${JSON.stringify(updates)}`.includes('private'), false)
    assert.equal(calls.filter(v => v.method === 'turn/start').length, 1)
  }
})
test('other thread/turn completion cannot terminate the active request', async t => {
  const { runtime } = fixture(t, { foreignTerminal: true }); const updates = []
  await runtime.generate(input, v => updates.push(v), new AbortController().signal)
  assert.equal(updates.find(v => v.providerTurn)?.providerTurn.status, 'completed')
})
test('disconnect and unrecognized completion remain unknown without terminal proof or replay', async t => {
  for (const options of [{ disconnected: true }, { terminal: 'unexpected' }]) {
    const { runtime, calls } = fixture(t, options)
    const error = await runtime.generate(input, () => {}, new AbortController().signal).catch(e => e)
    assert.equal(error.providerTurn, undefined)
    assert.match(error.message, /未知/)
    assert.equal(calls.filter(v => v.method === 'turn/start').length, 1)
  }
})

test('matched terminal failure exposes only allowlisted protocol types and bounded HTTP status', async t => {
  for (const [codexErrorInfo, expected] of [
    ['usageLimitExceeded', '使用额度已达上限；usageLimitExceeded'],
    ['badRequest', '请求参数未被提供商接受；badRequest'],
    [{httpConnectionFailed: {httpStatusCode: 429, private: 'private token'}}, '上游连接失败；httpConnectionFailed，HTTP 429'],
    [{responseStreamDisconnected: {httpStatusCode: 503}}, '回复流已断开；responseStreamDisconnected，HTTP 503'],
    [{responseStreamDisconnected: {httpStatusCode: 'private token'}}, '回复流已断开；responseStreamDisconnected'],
    [{httpConnectionFailed: {httpStatusCode: 700}}, '上游连接失败；httpConnectionFailed'],
  ]) {
    const {runtime, calls} = fixture(t, {terminal: 'failed', codexErrorInfo})
    const error = await runtime.generate(input, () => {}, new AbortController().signal).catch(e => e)
    assert.ok(error.message.includes(expected))
    assert.equal(JSON.stringify(error).includes('private'), false)
    assert.equal(error.message.includes('private'), false)
    assert.equal(calls.filter(v => v.method === 'turn/start').length, 1)
    assert.deepEqual(error.providerTurn, {threadId: 'thread', turnId: 'turn', status: 'failed'})
  }
})
test('missing, unknown or malformed error variants do not leak or invent a diagnosis', async t => {
  for (const codexErrorInfo of [null, 'private-token-variant', '__proto__', 'httpConnectionFailed', ['unauthorized'],
    {private: 'private input'}, {unauthorized: {private: 'private input'}},
    {httpConnectionFailed: {httpStatusCode: 401}, private: 'private input'},
  ]) {
    const {runtime} = fixture(t, {terminal: 'failed', codexErrorInfo})
    const error = await runtime.generate(input, () => {}, new AbortController().signal).catch(e => e)
    assert.equal(error.message, 'Codex 已确认本次生成失败；未完成内容不会成为正式候选，不会自动重发。')
    assert.equal(JSON.stringify(error).includes('private'), false)
  }
})

test('failed turns retain only allowlisted codes and numeric HTTP status, without a resend', async t => {
  const cases = [
    ['usageLimitExceeded', { code: 'usageLimitExceeded', httpStatusCode: null }],
    ['unauthorized', { code: 'unauthorized', httpStatusCode: null }],
    [{ responseStreamDisconnected: { httpStatusCode: 503, secret: 'POISON' } }, { code: 'responseStreamDisconnected', httpStatusCode: 503 }],
    [{ httpConnectionFailed: { httpStatusCode: '401 POISON' } }, { code: 'httpConnectionFailed', httpStatusCode: null }],
    [{ responseTooManyFailedAttempts: { httpStatusCode: 1000 } }, { code: 'responseTooManyFailedAttempts', httpStatusCode: null }],
    ['future-POISON-variant', { code: 'unclassified', httpStatusCode: null }],
    [{ httpConnectionFailed: { httpStatusCode: 429 }, extra: 'POISON' }, { code: 'unclassified', httpStatusCode: null }],
  ]
  for (const [codexErrorInfo, expected] of cases) {
    const { runtime, calls } = fixture(t, { completion: { status: 'failed', error: { codexErrorInfo,
      message: 'POISON prompt or credential', additionalDetails: '/POISON/private', misalignment: { explanation: 'POISON' } } } })
    await assert.rejects(runtime.generate(input, () => {}, new AbortController().signal), error => {
      assert.deepEqual(error.codexDiagnostic, expected)
      assert.doesNotMatch(String(error) + JSON.stringify(error), /POISON/)
      return true
    })
    assert.equal(calls.filter(value => value.method === 'turn/start').length, 1)
    assert.equal(calls.filter(value => value.method === 'thread/start').length, 1)
  }
})
test('matching error notification fills only an absent terminal error, never overrides it', async t => {
  const events = [{ method: 'error', params: { threadId: 'thread', turnId: 'turn', willRetry: false,
    error: { codexErrorInfo: 'rateLimitExceeded', message: 'POISON' } } }]
  for (const [error, code] of [[null, 'rateLimitExceeded'], [{ codexErrorInfo: 'badRequest' }, 'badRequest'],
    [{ codexErrorInfo: 'future-POISON' }, 'unclassified']]) {
    const { runtime } = fixture(t, { events, completion: { status: 'failed', error } })
    await assert.rejects(runtime.generate(input, () => {}, new AbortController().signal), failure => {
      assert.equal(failure.codexDiagnostic.code, code)
      assert.doesNotMatch(String(failure), /POISON/)
      return true
    })
  }
})
test('another thread or turn cannot supply the failure diagnosis or complete this request', async t => {
  const error = { codexErrorInfo: 'unauthorized', message: 'POISON' }
  const events = [
    { method: 'error', params: { threadId: 'other', turnId: 'turn', error } },
    { method: 'error', params: { threadId: 'thread', turnId: 'other', error } },
    { method: 'turn/completed', params: { threadId: 'thread', turn: { id: 'other', status: 'completed' } } },
  ]
  const { runtime } = fixture(t, { events, completion: { status: 'failed', error: null } })
  await assert.rejects(runtime.generate(input, () => {}, new AbortController().signal), failure => {
    assert.deepEqual(failure.codexDiagnostic, { code: 'unclassified', httpStatusCode: null })
    return true
  })
})
test('completed output stays successful after an error notification and no retry is dispatched', async t => {
  const { runtime, calls } = fixture(t, { events: [{ method: 'error', params: { threadId: 'thread', turnId: 'turn',
    willRetry: false, error: { codexErrorInfo: 'other', message: 'POISON' } } }] })
  const updates = []
  await runtime.generate(input, update => updates.push(update), new AbortController().signal)
  assert.equal(updates.find(update => update.text)?.text, '{"title":"候选"}')
  assert.doesNotMatch(JSON.stringify(updates), /POISON/)
  assert.equal(calls.filter(value => value.method === 'turn/start').length, 1)
})

test('selects only the shipped policy and JSON contract without altering system content or isolation', async t => {
  const rows = JSON.parse(readFileSync(new URL('../../i18n/translations.json', import.meta.url), 'utf8')).rows
  const instruction = /** @param {string} key */ key => rows.find((/** @type {string[]} */ row) => row[0] === 'domain:project-source' && row[1] === key)
  const locales = ['zh-CN', 'en', 'fr', 'de', 'it', 'es']
  assert.deepEqual(Object.keys(JSON.parse(readFileSync(new URL('./instructions.json', import.meta.url), 'utf8'))), locales)
  for (const [i, instructionLocale] of locales.entries()) {
    const { runtime, calls } = fixture(t)
    const author = '作者原文 {p0} / writer text'
    await runtime.generate({ instructionLocale, model: 'test', responseFormat: 'json_object',
      messages: [{ role: 'system', content: author }, { role: 'user', content: 'draft' }] }, () => {}, new AbortController().signal)
    const thread = calls.find(call => call.method === 'thread/start')?.params
    assert.equal(thread?.baseInstructions, instruction('/source_f0bc6c4628f0c01e94b580e4')[i + 2])
    assert.equal(thread?.developerInstructions, author + '\n\n' + instruction('/source_a75395e07cafb32de43fd3dc')[i + 2])
    assert.equal(thread?.allowProviderModelFallback, false)
    assert.deepEqual(thread?.environments, [])
    assert.equal(thread?.config?.web_search, 'disabled')
  }
})
