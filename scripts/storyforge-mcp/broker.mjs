import { randomBytes } from 'node:crypto'
import { isMcpProjectProduct, MCP_GRANT_SCOPES } from './catalog.mjs'
import { allowsMcpWorkshopTools, parseMcpWorkshopToolChunk, WORKSHOP_TOOL_CHUNK_SIZE } from './workshop-tools.mjs'

export const MCP_GRANT_DURATION_MS = 60 * 60 * 1000
const POLL_WAIT_MS = 15_000
const PRESENCE_MS = 45_000
const MAX_SESSIONS = 16
const MAX_PENDING_CALLS = 16
const MAX_WORKSHOP_WATCHERS = 16
const newToken = () => randomBytes(32).toString('base64url')
const unavailable = () => ({ state: 'application_unavailable', message: 'The authorized StoryForge window is unavailable.' })

/** @typedef {import('./catalog.mjs').McpGrantScope} McpGrantScope */
/** @typedef {string | object | symbol} WindowOwner */
/** @typedef {{deliveryId: string, name: string, args: object}} Delivery */
/** @typedef {{request: Delivery, claimed: boolean, finish: (result: object) => void}} Call */
/** @typedef {import('./workshop-tools.mjs').WorkshopTool} WorkshopTool */
/** @typedef {{sequence: number, tools: WorkshopTool[]}} CatalogDraft */
/** @typedef {{workshopRevision: number} | {state: 'not_available'}} WorkshopUpdate */
/** @typedef {{owner: WindowOwner, scope: McpGrantScope, product?: string, narrativePreview?: true, browserToken: string, accessToken: string,
 * expiresAt: number, lastSeen: number, calls: Map<string, Call>, poll: ((request: Delivery | null) => void) | null,
 * workshopTools: WorkshopTool[], workshopRevision: number, catalogSequence: number, catalogDraft?: CatalogDraft,
 * workshopWatchers: Set<(value: WorkshopUpdate) => void>}} Session */

export class McpHostError extends Error {
  /** @param {number} status @param {string} message */
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

/**
 * The broker carries messages. Workspace identity, approvals, native results
 * and all persistent operation state belong to the authenticated application.
 */
export function createStoryForgeMcpBroker({ now = Date.now } = {}) {
  /** @type {Map<string, Session>} */
  const sessions = new Map()
  /** @type {Map<string, Session>} */
  const access = new Map()
  let invocationsPaused = false

  /** @param {Session} session */
  function end(session) {
    sessions.delete(session.browserToken)
    access.delete(session.accessToken)
    session.poll?.(null)
    for (const notify of session.workshopWatchers) notify({ state: 'not_available' })
    for (const call of session.calls.values()) call.finish(unavailable())
  }

  function prune() {
    for (const session of sessions.values()) {
      if (session.expiresAt <= now() || session.lastSeen + PRESENCE_MS < now()) end(session)
    }
  }

  /** @param {string | undefined} token @param {WindowOwner} owner */
  function browser(token, owner) {
    prune()
    const session = token && sessions.get(token)
    if (!session || session.owner !== owner) throw new McpHostError(403, 'StoryForge window authorization is unavailable.')
    session.lastSeen = now()
    return session
  }

  /** @param {string} token */
  function client(token) {
    prune()
    const session = access.get(token)
    if (!session) throw new McpHostError(403, 'StoryForge connection is unavailable. Check authorization in StoryForge.')
    return session
  }

  /** @param {Session} session */
  function claim(session) {
    for (const call of session.calls.values()) {
      if (call.claimed) continue
      call.claimed = true
      return call.request
    }
    return null
  }

  return {
    /** @param {string | undefined} token @param {WindowOwner} owner @param {McpGrantScope} scope */
    assertBrowserScope(token, owner, scope) {
      if (browser(token, owner).scope !== scope) throw new McpHostError(403, 'The current StoryForge authorization does not include this operation.')
    },
    /** @param {WindowOwner} owner @param {unknown} scope @param {unknown} [product] @param {unknown} [narrativePreview] */
    open(owner, scope, product, narrativePreview) {
      prune()
      if (invocationsPaused) throw new McpHostError(503, 'StoryForge is preparing to restart.')
      const selected = MCP_GRANT_SCOPES.find(candidate => candidate === scope)
      if (!selected) throw new McpHostError(400, 'Invalid authorization scope.')
      const workspaceScope = selected === 'workspace-author' || selected === 'workspace-read' || selected === 'workspace-lifecycle'
      const marketplace = selected === 'community-creator' || selected === 'community-lfg-discovery' || selected === 'community-lfg-account'
      const tabletop = selected === 'workspace-ttrpg-online' || selected === 'community-lfg-account'
      const validProduct = workspaceScope ? isMcpProjectProduct(product)
        : marketplace && product === 'platform.marketplace' || tabletop && product === 'upper.ttrpg'
          || !marketplace && !tabletop && product === undefined
      if (!validProduct) {
        throw new McpHostError(400, 'Invalid authorization product scope.')
      }
      if (narrativePreview !== undefined && (typeof narrativePreview !== 'boolean'
        || narrativePreview && ((product !== 'world-engine' && product !== 'independent.longform') || selected !== 'workspace-author' && selected !== 'workspace-read'))) {
        throw new McpHostError(400, 'Invalid narrative preview authorization.')
      }
      if (sessions.size >= MAX_SESSIONS) throw new McpHostError(429, 'Too many active StoryForge connections.')
      /** @type {Session} */
      const session = {
        owner,
        scope: selected,
        product: typeof product === 'string' ? product : undefined,
        ...(narrativePreview === true && { narrativePreview: /** @type {const} */ (true) }),
        browserToken: newToken(),
        accessToken: newToken(),
        expiresAt: now() + MCP_GRANT_DURATION_MS,
        lastSeen: now(),
        calls: new Map(),
        poll: null,
        workshopTools: [],
        workshopRevision: 0,
        workshopWatchers: new Set(),
        catalogSequence: 0,
      }
      sessions.set(session.browserToken, session)
      access.set(session.accessToken, session)
      const { browserToken, accessToken, expiresAt } = session
      return { browserToken, accessToken, expiresAt }
    },
    /** @param {string | undefined} token @param {WindowOwner} owner @param {AbortSignal} [signal] */
    receive(token, owner, signal) {
      const session = browser(token, owner)
      const ready = claim(session)
      if (ready || signal?.aborted) return ready
      if (session.poll) throw new McpHostError(409, 'This StoryForge window already has a receiver.')
      return new Promise(/** @param {(value: Delivery | null) => void} resolve */ resolve => {
        /** @param {Delivery | null} value */
        const finish = value => {
          clearTimeout(timer)
          signal?.removeEventListener('abort', abort)
          session.poll = null
          resolve(value)
        }
        const abort = () => finish(null)
        const timer = setTimeout(abort, POLL_WAIT_MS)
        session.poll = finish
        signal?.addEventListener('abort', abort, { once: true })
      })
    },
    /** @param {string | undefined} token @param {WindowOwner} owner
     * @param {{deliveryId: string, result: object}} response */
    reply(token, owner, { deliveryId, result }) {
      const call = browser(token, owner).calls.get(deliveryId)
      if (!call?.claimed) return false
      call.finish(result)
      return true
    },
    /** @param {string} token @param {WindowOwner} owner @param {Record<string, unknown>} input */
    publishWorkshopTools(token, owner, input) {
      const session = browser(token, owner)
      if (!allowsMcpWorkshopTools(session.scope, session.product)) {
        throw new McpHostError(403, 'Workshop discovery requires a granted authoring scope.')
      }
      const { sequence, offset, done } = input
      const tools = parseMcpWorkshopToolChunk(input.tools)
      if (typeof sequence !== 'number' || !Number.isSafeInteger(sequence) || sequence < 1
        || typeof offset !== 'number' || !Number.isSafeInteger(offset) || offset < 0 || offset % WORKSHOP_TOOL_CHUNK_SIZE !== 0
        || typeof done !== 'boolean' || !tools || (!done && tools.length !== WORKSHOP_TOOL_CHUNK_SIZE)) {
        throw new McpHostError(400, 'Invalid StoryForge Workshop catalog update.')
      }
      if (sequence <= session.catalogSequence || (session.catalogDraft && sequence < session.catalogDraft.sequence)) return false
      if (offset === 0) session.catalogDraft = { sequence, tools: [] }
      const draft = session.catalogDraft
      if (!draft || draft.sequence !== sequence || draft.tools.length !== offset) return false
      draft.tools.push(...tools)
      if (!done) return true
      session.catalogSequence = sequence
      session.catalogDraft = undefined
      if (new Set(draft.tools.map(tool => tool.name)).size !== draft.tools.length) {
        throw new McpHostError(400, 'Duplicate StoryForge Workshop contribution.')
      }
      const ordered = draft.tools.sort((left, right) => left.name.localeCompare(right.name))
      if (JSON.stringify(ordered) !== JSON.stringify(session.workshopTools)) {
        session.workshopRevision++
        session.workshopTools = ordered
        for (const notify of session.workshopWatchers) notify({ workshopRevision: session.workshopRevision })
      }
      return true
    },
    /** @param {string | undefined} token @param {WindowOwner} owner */
    revoke(token, owner) {
      end(browser(token, owner))
    },
    /** @param {WindowOwner} owner */
    revokeOwner(owner) {
      for (const session of sessions.values()) {
        if (session.owner === owner) end(session)
      }
    },
    close() {
      for (const session of sessions.values()) end(session)
    },
    /** @param {boolean} paused */
    setInvocationsPaused(paused) {
      invocationsPaused = paused
      if (!paused) return
      for (const session of sessions.values()) {
        for (const call of session.calls.values()) if (!call.claimed) call.finish(unavailable())
      }
    },
    /** @param {string} token */
    getScope(token) {
      return client(token).scope
    },
    /** @param {string} token */
    discover(token) {
      const { scope, product, narrativePreview, workshopRevision, workshopTools } = client(token)
      return { scope, product, ...(narrativePreview && { narrativePreview }), ...(workshopRevision > 0 && { workshopRevision, workshopTools }) }
    },
    /** @param {string} token @param {unknown} afterRevision @param {AbortSignal} [signal] */
    watchWorkshop(token, afterRevision, signal) {
      const session = client(token)
      if (!allowsMcpWorkshopTools(session.scope, session.product)) {
        throw new McpHostError(403, 'Workshop discovery requires a granted authoring scope.')
      }
      if (typeof afterRevision !== 'number' || !Number.isSafeInteger(afterRevision) || afterRevision < 0) {
        throw new McpHostError(400, 'Invalid StoryForge Workshop revision.')
      }
      if (signal?.aborted) return { state: 'not_available' }
      if (session.workshopRevision !== afterRevision) return { workshopRevision: session.workshopRevision }
      if (session.workshopWatchers.size >= MAX_WORKSHOP_WATCHERS) throw new McpHostError(429, 'Too many StoryForge Workshop listeners.')
      return new Promise(/** @param {(value: WorkshopUpdate) => void} resolve */ resolve => {
        /** @param {WorkshopUpdate} value */
        const finish = value => {
          clearTimeout(timer)
          signal?.removeEventListener('abort', abort)
          session.workshopWatchers.delete(finish)
          resolve(value)
        }
        const abort = () => finish({ state: 'not_available' })
        const timeout = Math.max(0, Math.min(POLL_WAIT_MS, session.expiresAt - now(), session.lastSeen + PRESENCE_MS + 1 - now()))
        const timer = setTimeout(() => {
          prune()
          if (session.workshopWatchers.has(finish)) finish({ workshopRevision: session.workshopRevision })
        }, timeout)
        session.workshopWatchers.add(finish)
        signal?.addEventListener('abort', abort, { once: true })
      })
    },
    /** @param {string} token @param {string} name @param {object} args @param {AbortSignal} [signal] */
    invoke(token, name, args, signal) {
      const session = client(token)
      if (invocationsPaused || signal?.aborted) return unavailable()
      if (session.calls.size >= MAX_PENDING_CALLS) throw new McpHostError(429, 'Too many pending StoryForge requests.')
      const deliveryId = newToken()
      return new Promise(resolve => {
        const finish = (/** @type {object} */ result) => {
          clearTimeout(timer)
          signal?.removeEventListener('abort', abort)
          session.calls.delete(deliveryId)
          resolve(result)
        }
        const abort = () => finish({
          state: 'delivery_unverified',
          message: 'The window did not return a result. Query its operation, or retry only with the original request key.',
        })
        const timer = setTimeout(abort, 25_000)
        session.calls.set(deliveryId, { request: { deliveryId, name, args }, claimed: false, finish })
        if (session.poll) session.poll(claim(session))
        signal?.addEventListener('abort', abort, { once: true })
      })
    },
  }
}
