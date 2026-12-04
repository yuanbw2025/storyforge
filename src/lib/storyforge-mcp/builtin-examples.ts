import type { McpBuiltinExampleId, McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { db } from '../db/schema'
import { createProductRuntimeInstanceFromSource } from '../product/runtime-instances'
import type { ProductRuntimeSession, WorkspaceScope } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { resolveScope } from '../workspace/scope'
import { assertMcpAuthorization, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'

type Start = McpToolArguments['storyforge_device_example_start']
type View = McpToolArguments['storyforge_device_example_state']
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
  if (input.view && input.view !== 'scene' && session.kind !== 'text-open-world') throw mcpUnavailable()
  let state: object
  if (session.kind === 'avg') state = await (await import('./avg-player')).readMcpAvgPlayback(owner, input.sessionId)
  else if (session.kind === 'text-adventure') state = await (await import('./adventure-player')).getMcpAdventurePlayer(owner, input.sessionId)
  else state = await (await import('./open-world-player')).readMcpOpenWorldPlayer(owner, input)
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
