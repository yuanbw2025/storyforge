import type { McpBuiltinExampleId, McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { db } from '../db/schema'
import { createProductRuntimeInstanceFromSource } from '../product/runtime-instances'
import { matchesTidemarkCircuitNotes, TIDEMARK_CIRCUIT_ACTION, TIDEMARK_CIRCUIT_PROMPT } from '../tidemark/circuit'
import type { ProductRuntimeSession, WorkspaceScope } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { resolveScope } from '../workspace/scope'
import { assertMcpAuthorization, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'

type Start = McpToolArguments['storyforge_device_example_start']
type View = McpToolArguments['storyforge_device_example_state']
type Action = McpToolArguments['storyforge_device_example_action']
type BuiltinAdventureAction = Extract<Action['perform'], { kind: 'text-adventure' }>['action']
type AdventureAction = McpToolArguments['storyforge_adventure_player_action']['action']
type CheckpointList = McpToolArguments['storyforge_device_example_checkpoint_list']
type CheckpointSave = McpToolArguments['storyforge_device_example_checkpoint_save']
type Fork = McpToolArguments['storyforge_device_example_fork']
type SaveMutation = CheckpointSave | Fork
type History = McpToolArguments['storyforge_device_example_history']
type MediaList = McpToolArguments['storyforge_device_example_media_list']
type MediaRead = McpToolArguments['storyforge_device_example_media_read']
type Installed = { scope: WorkspaceScope; releaseId: number }
type PlayerKind = 'avg' | 'text-adventure' | 'text-open-world'
type Installer = {
  findInstalled(): Promise<Installed | null>
  install(): Promise<Installed>
  installedVersions?: () => Promise<Installed[]>
}

const examples: Record<McpBuiltinExampleId, { title: string; kind: PlayerKind; path: string; native: () => Promise<Installer> }> = {
  'mist-harbor-avg': {
    title: '雾港：失潮钟声 · 视觉小说', kind: 'avg', path: '/play/mist-harbor',
    native: async () => (await import('../mist-harbor/production')).mistHarborAvg,
  },
  'mist-harbor-adventure': {
    title: '雾港：失潮钟声 · 文字冒险', kind: 'text-adventure', path: '/play/mist-harbor',
    native: async () => (await import('../mist-harbor/production')).mistHarborAdventure,
  },
  'salt-ridge': {
    title: '盐脊：断流之夜', kind: 'text-open-world', path: '/play/salt-ridge',
    native: async () => {
      const native = (await import('../salt-ridge/production')).saltRidgeShowcase
      return {
        findInstalled: native.findInstalled, install: native.install,
        installedVersions: async () => {
          const ids = await native.listInstalledReleaseIds()
          return (await Promise.all(ids.map(id => native.findInstalled(id)))).filter((value): value is Installed => value !== null)
        },
      }
    },
  },
  'tidemark-echo': {
    title: '潮痕：两声之间', kind: 'text-adventure', path: '/play/tidemark-echo',
    native: async () => {
      const native = await import('../tidemark-echo/production')
      return { findInstalled: native.findInstalledEcho, install: native.installEcho }
    },
  },
  tidemark: {
    title: '潮痕：最后一盏灯', kind: 'text-adventure', path: '/play/tidemark',
    native: async () => {
      const native = await import('../tidemark/production')
      return { findInstalled: native.findInstalledTidemark, install: native.installTidemark }
    },
  },
  aphelion: {
    title: '远日点：第七码头', kind: 'text-adventure', path: '/play/aphelion',
    native: async () => {
      const native = await import('../aphelion/production')
      return { findInstalled: native.findInstalledAphelion, install: native.installAphelion }
    },
  },
}

function assertExampleAuthority(auth: McpAuthorization) {
  assertMcpAuthorization(auth)
  if (auth.capability !== 'device-example-play') throw mcpUnavailable()
}

function exampleInfo(exampleId: McpBuiltinExampleId) {
  const { title, kind, path } = examples[exampleId]
  return { exampleId, title, kind, path }
}

async function installedVersions(exampleId: McpBuiltinExampleId) {
  const { installedVersions, findInstalled } = await examples[exampleId].native()
  if (installedVersions) return installedVersions()
  const installed = await findInstalled()
  return installed ? [installed] : []
}

function matchesEdition(session: ProductRuntimeSession, installed: Installed, kind: PlayerKind) {
  const { projectId, worldId, workId } = installed.scope
  return session.kind === kind && session.productReleaseId === installed.releaseId && session.worldGroupId == null
    && session.projectId === projectId && session.worldId === worldId && session.workId === workId && session.status !== 'archived'
}

function saveSummary(session: ProductRuntimeSession) {
  return { sessionId: session.id!, title: session.title, status: session.status, releaseId: session.productReleaseId,
    runtimeSourceHash: session.runtimeSourceHash, parentSessionId: session.parentSessionId, updatedAt: session.updatedAt }
}

async function savesForEdition(exampleId: McpBuiltinExampleId) {
  const versions = await installedVersions(exampleId)
  if (!versions.length) return []
  const rows = await db.productRuntimeSessions.where('productReleaseId').anyOf(versions.map(version => version.releaseId)).toArray()
  return rows.filter(row => versions.some(version => matchesEdition(row, version, examples[exampleId].kind)))
    .sort((left, right) => right.updatedAt - left.updatedAt || right.id! - left.id!)
}

export async function listMcpBuiltinExamples(auth: McpAuthorization) {
  assertExampleAuthority(auth)
  const entries = await Promise.all((Object.keys(examples) as McpBuiltinExampleId[]).map(async exampleId => {
    const versions = await installedVersions(exampleId)
    return { ...exampleInfo(exampleId), installed: versions.length > 0 }
  }))
  assertExampleAuthority(auth)
  return { examples: entries }
}

export async function listMcpBuiltinExampleSaves(auth: McpAuthorization, exampleId: McpBuiltinExampleId) {
  assertExampleAuthority(auth)
  const rows = await savesForEdition(exampleId)
  assertExampleAuthority(auth)
  return { ...exampleInfo(exampleId), saves: rows.map(saveSummary) }
}

export async function readBuiltinExampleSession(auth: McpAuthorization, exampleId: McpBuiltinExampleId, sessionId: number) {
  assertExampleAuthority(auth)
  const session = await db.productRuntimeSessions.get(sessionId)
  if (!session) throw mcpUnavailable()
  const installed = (await installedVersions(exampleId)).find(version => matchesEdition(session, version, examples[exampleId].kind))
  if (!installed) throw mcpUnavailable()
  const scope = await resolveScope({ scope: installed.scope })
  const [project, world, work] = await Promise.all([db.projects.get(scope.projectId), db.worlds.get(scope.worldId), db.works.get(scope.workId)])
  if (!project || !world || !work) throw mcpUnavailable()
  assertExampleAuthority(auth)
  return { owner: { scope, project, world, work } satisfies WorkspaceOwnershipResolution, session, installed }
}

export async function readMcpBuiltinExampleState(auth: McpAuthorization, input: View) {
  const { owner, session } = await readBuiltinExampleSession(auth, input.exampleId, input.sessionId)
  const { view, sessionId } = input
  let state: object
  if (session.kind === 'avg') {
    if (view && view !== 'scene') throw mcpUnavailable()
    state = await (await import('./avg-player')).readMcpAvgPlayback(owner, sessionId)
  } else if (session.kind === 'text-adventure') {
    if (view && view !== 'scene' && view !== 'map') throw mcpUnavailable()
    if (view === 'map') {
      state = await (await import('./adventure-save-data')).getMcpAdventureMap(owner, sessionId)
    } else {
      const scene = await (await import('./adventure-player')).getMcpAdventurePlayer(owner, sessionId)
      const circuit = scene.actions.find(action => action.key === TIDEMARK_CIRCUIT_ACTION)
      state = input.exampleId === 'tidemark' && circuit ? {
        ...scene, actions: scene.actions.filter(action => action.key !== TIDEMARK_CIRCUIT_ACTION),
        ...(circuit.available ? { puzzle: { type: 'tidemark-circuit', ...TIDEMARK_CIRCUIT_PROMPT } } : {}),
      } : scene
    }
  } else {
    const visibleReleaseIds = view === 'versions'
      ? new Set((await installedVersions(input.exampleId)).map(version => version.releaseId)) : undefined
    state = await (await import('./open-world-player')).readMcpOpenWorldPlayer(owner, input, visibleReleaseIds)
  }
  assertExampleAuthority(auth)
  return { example: exampleInfo(input.exampleId), state }
}

export async function previewMcpBuiltinExampleStart(auth: McpAuthorization, input: Start) {
  assertExampleAuthority(auth)
  const info = exampleInfo(input.exampleId)
  const existing = input.journey.kind === 'existing' ? await readBuiltinExampleSession(auth, input.exampleId, input.journey.sessionId) : undefined
  const installed = existing?.installed ?? await (await examples[input.exampleId].native()).findInstalled()
  const release = installed && await db.productReleases.get(installed.releaseId)
  if (installed && !release) throw mcpUnavailable()
  const approvalHash = await sha256Text(JSON.stringify([info, installed, release?.contentHash, existing?.session.id, existing?.session.runtimeSourceHash]))
  assertExampleAuthority(auth)
  return { approvalHash, installed, review: { ...info, installationNeeded: !installed, existingTitle: existing?.session.title } }
}

const launchSeed = (operationId: string) => 'mcp.example.' + operationId

export async function recoverMcpBuiltinExampleStart(auth: McpAuthorization, exampleId: McpBuiltinExampleId, operationId: string) {
  assertExampleAuthority(auth)
  const rows = (await savesForEdition(exampleId)).filter(session => session.seed === launchSeed(operationId))
  if (rows.length === 1 && rows[0].id) return { example: exampleInfo(exampleId), save: saveSummary(rows[0]) }
}

export async function startMcpBuiltinExample(auth: McpAuthorization, input: Start, operationId: string, approvalHash: string) {
  const current = await previewMcpBuiltinExampleStart(auth, input)
  if (current.approvalHash !== approvalHash) throw new McpActionError('conflict', 'The built-in release or selected save changed. Review the game again.')
  if (input.journey.kind === 'existing') {
    const { session } = await readBuiltinExampleSession(auth, input.exampleId, input.journey.sessionId)
    return { example: exampleInfo(input.exampleId), save: saveSummary(session) }
  }
  const { install } = await examples[input.exampleId].native()
  assertExampleAuthority(auth)
  const installed = current.installed ?? await install()
  assertExampleAuthority(auth)
  const session = await createProductRuntimeInstanceFromSource({
    scope: installed.scope, source: { kind: 'release', productReleaseId: installed.releaseId },
    title: examples[input.exampleId].title, worldGroupId: null, seed: launchSeed(operationId),
  }, () => Promise.resolve(assertExampleAuthority(auth)))
  const saved = await recoverMcpBuiltinExampleStart(auth, input.exampleId, operationId)
  if (saved?.save.sessionId !== session.id) throw new Error('The native example save could not be read back.')
  return saved
}

export type McpBuiltinExampleReview = Awaited<ReturnType<typeof previewMcpBuiltinExampleStart>>['review']
  & { actionLabel?: string; actionDescription?: string; baseSequence?: number; location?: string;
    quantity?: number; price?: { amount: number; currency: string }; entryCount?: number }

function playerAuthority(auth: McpAuthorization, owner: WorkspaceOwnershipResolution, session: ProductRuntimeSession): McpAuthorization {
  if (session.id == null || session.productReleaseId == null) throw mcpUnavailable()
  return {
    ...auth,
    workspace: { ...owner.scope, workspaceUid: owner.project.workspaceUid, title: owner.work.title },
    builtinRuntime: { sessionId: session.id, productReleaseId: session.productReleaseId, runtimeSourceHash: session.runtimeSourceHash },
  }
}

async function exampleActionSession(auth: McpAuthorization, input: Action) {
  const bound = await readBuiltinExampleSession(auth, input.exampleId, input.sessionId)
  if (bound.session.kind !== input.perform.kind) throw mcpUnavailable()
  return bound
}

function nativeExampleAdventureAction(exampleId: McpBuiltinExampleId, action: BuiltinAdventureAction): AdventureAction {
  if (action.type === 'tidemark-circuit') {
    if (exampleId !== 'tidemark') throw mcpUnavailable()
    if (!matchesTidemarkCircuitNotes(action.notes)) {
      throw new McpActionError('invalid_input', '铜舌没有咬合。循着刻字的顺序，再试一次。')
    }
    return { type: 'act', actionKey: TIDEMARK_CIRCUIT_ACTION }
  }
  if (exampleId === 'tidemark' && action.type === 'act' && action.actionKey === TIDEMARK_CIRCUIT_ACTION) throw mcpUnavailable()
  return action
}

export async function previewMcpBuiltinExampleAction(auth: McpAuthorization, input: Action): Promise<McpBuiltinExampleReview> {
  const { owner, session } = await exampleActionSession(auth, input)
  const { perform, sessionId, baseSequence, baseStateHash, requestKey } = input
  const common = { sessionId, baseSequence, baseStateHash, requestKey }
  const review = { ...exampleInfo(input.exampleId), existingTitle: session.title, installationNeeded: false, baseSequence }
  if (perform.kind === 'avg') {
    const native = await (await import('./avg-player')).checkMcpAvgAction(owner, { ...common, action: perform.action })
    return { ...review, actionLabel: native.text }
  }
  if (perform.kind === 'text-adventure') {
    const action = nativeExampleAdventureAction(input.exampleId, perform.action)
    const native = await (await import('./adventure-player')).previewMcpAdventureAction(owner, { ...common, action })
    const actionLabel = perform.action.type === 'tidemark-circuit'
      ? [TIDEMARK_CIRCUIT_PROMPT.title, ...perform.action.notes.map(note =>
        TIDEMARK_CIRCUIT_PROMPT.notes.find(option => option.value === note)?.label)].join(' · ')
      : native.review.target
    return { ...review, actionLabel, location: native.review.location }
  }
  const native = await (await import('./open-world-player')).checkMcpOpenWorldAction(owner,
    { ...common, action: perform.action, runtimeSourceHash: perform.runtimeSourceHash })
  return { ...review, actionLabel: [native.review.label, native.review.subject].filter(Boolean).join(' · '),
    actionDescription: native.review.description, location: native.review.location,
    quantity: native.review.quantity, price: native.review.price }
}

export async function applyMcpBuiltinExampleAction(auth: McpAuthorization, input: Action, operationId: string) {
  const { owner, session } = await exampleActionSession(auth, input)
  const grant = playerAuthority(auth, owner, session)
  const { perform, sessionId, baseSequence, baseStateHash, requestKey } = input
  const common = { sessionId, baseSequence, baseStateHash, requestKey }
  if (perform.kind === 'avg') {
    const result = await (await import('./avg-player')).applyMcpAvgAction(owner, grant, { ...common, action: perform.action }, operationId)
    return { state: 'committed' as const, result }
  }
  if (perform.kind === 'text-adventure') {
    const action = nativeExampleAdventureAction(input.exampleId, perform.action)
    const result = await (await import('./adventure-player')).applyMcpAdventureAction(owner, grant, { ...common, action }, operationId)
    return { state: 'committed' as const, result }
  }
  return (await import('./open-world-player')).executeMcpOpenWorldAction(owner, grant,
    { ...common, action: perform.action, runtimeSourceHash: perform.runtimeSourceHash }, operationId)
}

export async function recoverMcpBuiltinExampleAction(auth: McpAuthorization, exampleId: McpBuiltinExampleId, sessionId: number, operationId: string) {
  const { owner, session } = await readBuiltinExampleSession(auth, exampleId, sessionId)
  if (session.kind === 'avg') {
    const result = await (await import('./avg-player')).recoverMcpAvgAction(owner, sessionId, operationId)
    if (result) return { state: 'committed' as const, result }
  } else if (session.kind === 'text-adventure') {
    const result = await (await import('./adventure-player')).recoverMcpAdventureAction(owner, sessionId, operationId)
    if (result) return { state: 'committed' as const, result }
  } else {
    const result = await (await import('./open-world-player')).recoverMcpOpenWorldAction(owner, sessionId, operationId)
    if (result) return { state: result.phase === 'terminal' ? 'committed' as const : 'needs_verification' as const, result }
  }
}

export async function listMcpBuiltinExampleCheckpoints(auth: McpAuthorization, input: CheckpointList) {
  const { owner, session } = await readBuiltinExampleSession(auth, input.exampleId, input.sessionId)
  const result = session.kind === 'avg' ? await (await import('./avg-save-data')).listMcpAvgCheckpoints(owner, input)
    : session.kind === 'text-adventure' ? await (await import('./adventure-save-data')).listMcpAdventureCheckpoints(owner, input)
      : await (await import('./open-world-saves')).listMcpOpenWorldCheckpoints(owner, input)
  assertExampleAuthority(auth)
  return result
}

export async function previewMcpBuiltinExampleSave(auth: McpAuthorization, input: SaveMutation): Promise<McpBuiltinExampleReview> {
  const { owner, session } = await readBuiltinExampleSession(auth, input.exampleId, input.sessionId)
  const review = { ...exampleInfo(input.exampleId), existingTitle: session.title, installationNeeded: false }
  if (session.kind === 'avg') {
    const native = await import('./avg-save-data')
    const selected = 'name' in input ? await native.previewMcpAvgCheckpoint(owner, input) : await native.previewMcpAvgFork(owner, input)
    return { ...review, actionLabel: selected.review.text, baseSequence: selected.review.baseSequence }
  }
  if (session.kind === 'text-adventure') {
    const native = await import('./adventure-save-data')
    const selected = 'name' in input ? await native.previewMcpAdventureCheckpoint(owner, input)
      : await native.previewMcpAdventureFork(owner, { ...input, source: {
        kind: 'checkpoint', checkpointId: input.checkpointId, checkpointHash: input.checkpointHash,
      } })
    return { ...review, actionLabel: selected.review.target, actionDescription: selected.review.detail, baseSequence: selected.review.baseSequence }
  }
  const native = await import('./open-world-saves')
  const selected = 'name' in input ? await native.previewMcpOpenWorldSave(owner, input) : await native.previewMcpOpenWorldFork(owner, input)
  return { ...review, actionLabel: selected.review.label, actionDescription: selected.review.description, baseSequence: selected.review.baseSequence }
}

export async function changeMcpBuiltinExampleSave(auth: McpAuthorization, input: SaveMutation, operationId: string) {
  const { owner, session } = await readBuiltinExampleSession(auth, input.exampleId, input.sessionId)
  const grant = playerAuthority(auth, owner, session)
  if (session.kind === 'avg') {
    const native = await import('./avg-save-data')
    return 'name' in input ? native.saveMcpAvgCheckpoint(owner, grant, input, operationId)
      : native.forkMcpAvgSave(owner, grant, input, operationId)
  }
  if (session.kind === 'text-adventure') {
    const native = await import('./adventure-save-data')
    return 'name' in input ? native.saveMcpAdventureCheckpoint(owner, grant, input, operationId)
      : native.forkMcpAdventureSave(owner, grant, { ...input, source: {
        kind: 'checkpoint', checkpointId: input.checkpointId, checkpointHash: input.checkpointHash,
      } }, operationId)
  }
  const native = await import('./open-world-saves')
  return 'name' in input ? native.saveMcpOpenWorldCheckpoint(owner, grant, input, operationId)
    : native.forkMcpOpenWorldSave(owner, grant, input, operationId)
}

export async function recoverMcpBuiltinExampleSave(auth: McpAuthorization, exampleId: McpBuiltinExampleId, sessionId: number, operationId: string, fork: boolean) {
  const { owner, session } = await readBuiltinExampleSession(auth, exampleId, sessionId)
  if (session.kind === 'avg') {
    const native = await import('./avg-save-data')
    return (fork ? native.recoverMcpAvgFork : native.recoverMcpAvgCheckpoint)(owner, sessionId, operationId)
  }
  if (session.kind === 'text-adventure') {
    const native = await import('./adventure-save-data')
    return (fork ? native.recoverMcpAdventureFork : native.recoverMcpAdventureCheckpoint)(owner, sessionId, operationId)
  }
  const native = await import('./open-world-saves')
  return (fork ? native.recoverMcpOpenWorldFork : native.recoverMcpOpenWorldCheckpoint)(owner, sessionId, operationId)
}

export async function readMcpBuiltinExampleHistory(auth: McpAuthorization, input: History) {
  const { owner, session } = await readBuiltinExampleSession(auth, input.exampleId, input.sessionId)
  const review = { ...exampleInfo(input.exampleId), existingTitle: session.title, installationNeeded: false }
  if (session.kind === 'avg' && input.beforeCommandId === undefined) {
    const { entries, throughSequence, nextBeforeIndex, view } = await (await import('./avg-player')).readMcpAvgHistory(owner, input)
    assertExampleAuthority(auth)
    return { entries, paging: { throughSequence, nextBeforeIndex }, review: { ...review,
      location: view.scene?.title, baseSequence: throughSequence, entryCount: entries.length } }
  }
  if (session.kind === 'text-adventure' && input.beforeIndex === undefined) {
    const { entries, throughSequence, nextBeforeCommandId, review: journal } =
      await (await import('./adventure-player')).readMcpAdventureHistory(owner, input)
    assertExampleAuthority(auth)
    return { entries, paging: { throughSequence, nextBeforeCommandId }, review: { ...review,
      location: journal.location, baseSequence: throughSequence, entryCount: entries.length } }
  }
  throw mcpUnavailable()
}

export async function listMcpBuiltinExampleMedia(auth: McpAuthorization, input: MediaList) {
  const { owner, session } = await readBuiltinExampleSession(auth, input.exampleId, input.sessionId)
  if (session.kind !== 'avg' && (session.kind !== 'text-adventure' || input.historyIndex !== undefined)) throw mcpUnavailable()
  const result = session.kind === 'avg' ? await (await import('./avg-media')).listMcpAvgMedia(owner, input)
    : await (await import('./adventure-save-data')).listMcpAdventureMedia(owner, input.sessionId)
  assertExampleAuthority(auth)
  return result
}

export async function previewMcpBuiltinExampleMedia(auth: McpAuthorization, input: MediaRead): Promise<McpBuiltinExampleReview> {
  const { owner, session } = await readBuiltinExampleSession(auth, input.exampleId, input.sessionId)
  const review = { ...exampleInfo(input.exampleId), existingTitle: session.title, installationNeeded: false, baseSequence: input.baseSequence }
  if (session.kind === 'avg') {
    const current = await (await import('./avg-media')).previewMcpAvgMedia(owner, input)
    return { ...review, actionLabel: current.asset.name, actionDescription: current.asset.mimeType, location: current.review.scene }
  }
  if (session.kind === 'text-adventure' && input.historyIndex === undefined) {
    const current = await (await import('./adventure-save-data')).previewMcpAdventureMedia(owner, input)
    return { ...review, actionLabel: current.asset.name, actionDescription: current.asset.mimeType, location: current.review.location }
  }
  throw mcpUnavailable()
}

export async function readMcpBuiltinExampleMedia(auth: McpAuthorization, input: MediaRead) {
  const { owner, session } = await readBuiltinExampleSession(auth, input.exampleId, input.sessionId)
  const grant = playerAuthority(auth, owner, session)
  if (session.kind === 'avg') return (await import('./avg-media')).readMcpAvgMedia(owner, grant, input)
  if (session.kind === 'text-adventure' && input.historyIndex === undefined) {
    return (await import('./adventure-save-data')).readMcpAdventureMedia(owner, grant, input)
  }
  throw mcpUnavailable()
}
