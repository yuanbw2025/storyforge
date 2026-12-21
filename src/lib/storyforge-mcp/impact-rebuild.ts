import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import Dexie from 'dexie'
import { hashCanonicalValue } from '../agent/run/hash'
import { executeImpactRemediationV1, readImpactRemediationRunV1 } from '../agent/run/impact-remediation-durable'
import { readNarrativeIndexInputsV1 } from '../retrieval/retrieval'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { readMcpChapterImpact } from './chapter-impact'
import { chapterFor } from './prose'

type Owner = WorkspaceOwnershipResolution
type Start = McpToolArguments['storyforge_work_impact_rebuild_start']
type Resume = McpToolArguments['storyforge_work_impact_rebuild_resume']
type Status = McpToolArguments['storyforge_work_impact_rebuild_status']
type Run = NonNullable<Awaited<ReturnType<typeof readImpactRemediationRunV1>>>
export type ImpactRebuildConsent = { title: string; chapterRetrieval: boolean; bookSummaries: boolean; resume: boolean }

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_7b507d278f93e5c7066a58e5', 'The chapter impact plan or original rebuild inputs changed. Read their current revision.'))

async function nativeInputHash(owner: Owner) {
  const rows = await readNarrativeIndexInputsV1(owner.scope)
  return Dexie.waitFor(hashCanonicalValue({ scope: owner.scope, rows }))
}

function cacheChoices(plan: NonNullable<Run['baseline']>['plan']) {
  const items = plan.items.filter(item => item.mode === 'deterministic')
  return { chapterRetrieval: items.some(item => item.action === 'rebuild-retrieval'), bookSummaries: items.some(item => item.action === 'rebuild-summary') }
}

export async function readMcpImpactRebuildSource(owner: Owner, chapterId: number) {
  const state = await readMcpChapterImpact(owner, chapterId)
  const sourcesHash = await nativeInputHash(owner)
  const expectedRevision = await hashCanonicalValue({ planHash: state.plan.planHash, group: state.summary.worldGroupId, sourcesHash })
  const summary = { ...state.summary, ...cacheChoices(state.plan), expectedRevision }
  return { ...state, sourcesHash, summary }
}

export async function previewMcpImpactRebuild(owner: Owner, args: Start) {
  const source = await readMcpImpactRebuildSource(owner, args.chapterId)
  if (source.summary.expectedRevision !== args.expectedRevision || !source.plan.counts.deterministic) throw changed()
  const review: ImpactRebuildConsent = { title: source.summary.title, ...cacheChoices(source.plan), resume: false }
  return { ...source, review }
}

export async function readMcpImpactRebuildRun(owner: Owner, args: Status) {
  const chapter = await chapterFor(owner, args.chapterId)
  const run = await readImpactRemediationRunV1(owner.scope, args.runId, args.chapterId).catch(() => { throw mcpUnavailable() })
  if (!run) throw mcpUnavailable()
  const { snapshot, baseline, output, receiptHash } = run
  const sourceMatches = Boolean(baseline?.sourcesHash && baseline.sourcesHash === await nativeInputHash(owner))
  const runState = snapshot.projection.state
  const summary = { chapterId: args.chapterId, title: chapter.title, runId: args.runId, runState, receiptHash, sourceMatches,
    lastSequence: snapshot.projection.lastSequence, planHash: baseline?.plan.planHash ?? null,
    resumable: !receiptHash && Boolean(baseline?.sourcesHash) && sourceMatches && (runState === 'running' || runState === 'verifying'),
    output: receiptHash ? output : undefined }
  return { ...run, summary }
}

export async function previewMcpImpactRebuildResume(owner: Owner, args: Resume) {
  const state = await readMcpImpactRebuildRun(owner, args)
  if (!state.summary.resumable || state.summary.lastSequence !== args.expectedLastSequence || !state.baseline?.sourcesHash) throw changed()
  const review: ImpactRebuildConsent = { title: state.summary.title, ...cacheChoices(state.baseline.plan), resume: true }
  return { ...state, baseline: state.baseline, sourcesHash: state.baseline.sourcesHash, review }
}

export async function recoverMcpImpactRebuild(owner: Owner, args: Status) {
  const { summary } = await readMcpImpactRebuildRun(owner, args)
  return { state: summary.receiptHash ? 'committed' as const : 'needs_verification' as const, result: summary }
}

export async function executeMcpImpactRebuild(owner: Owner, auth: McpAuthorization, args: Start | Resume, onRunPrepared: (runId: number) => Promise<void>) {
  return navigator.locks.request(`storyforge:mcp:impact-rebuild:${owner.scope.projectId}:${owner.scope.workId}`, { ifAvailable: true }, async lock => {
    if (!lock) throw new McpActionError('conflict', new ProjectCopyText('/source_8820b6d8a1e7936a8f92c7a3', 'The active Work already has a pending impact rebuild.'))
    const resumed = 'runId' in args ? await previewMcpImpactRebuildResume(owner, args) : undefined
    const started = 'expectedRevision' in args ? await previewMcpImpactRebuild(owner, args) : undefined
    const plan = resumed?.baseline.plan ?? started?.plan
    const sourcesHash = resumed?.sourcesHash ?? started?.sourcesHash
    if (!plan || !sourcesHash) throw changed()
    const worldGroupId = resumed ? resumed.snapshot.contract.scope.worldGroupId ?? null : started?.summary.worldGroupId ?? null
    const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
    if (resumed) await onRunPrepared(resumed.snapshot.run.id)
    const result = await executeImpactRemediationV1({ scope: owner.scope, worldGroupId, plan, resumeRunId: resumed?.snapshot.run.id,
      onDurableBoundary: async (boundary, snapshot) => { if (boundary === 'run.created') await onRunPrepared(snapshot.run.id) },
      authority: { sourcesHash, assertCommitAuthority, assertSources: async () => {
        await assertCommitAuthority()
        if (await nativeInputHash(owner) !== sourcesHash) throw changed()
        await assertCommitAuthority()
      } },
    })
    if (result.reused) await onRunPrepared(result.snapshot.run.id)
    return recoverMcpImpactRebuild(await readAuthorizedWorkspace(auth), { chapterId: args.chapterId, runId: result.snapshot.run.id })
  })
}
