import type { ParsedMcpTool } from '../../../../scripts/storyforge-mcp/catalog.mjs'
import type { McpModelConnectionDraft } from '../model-settings'
import type { McpGitHubConnectionDraft } from '../device-cloud-backup'
import { mcpUnavailable, readAuthorizedWorkspace } from '../authorization'
import type { McpReceipt, McpResult } from '../receipts'
import type { McpWorkshopWorkflowCommand } from '../workshop-workflows'
import type { RequestedCommand } from './commands'
import type { OpenWorldCreatorAcknowledgements, PendingRequest } from './requests'
import type { McpSession } from './session'

type Command = ParsedMcpTool | McpWorkshopWorkflowCommand
type ByName = { [T in Command as T['name']]: T }
export type ImmediateCommand = ByName[Exclude<ParsedMcpTool['name'], RequestedCommand['name'] | 'storyforge_operation_find'>]
type Workspace = Awaited<ReturnType<typeof readAuthorizedWorkspace>>

export interface QueryContext {
  readonly app: Pick<McpSession,
    'auth' | 'attachments' | 'accountWindow' | 'communityGallery' | 'updateBrowserToken' |
    'approvedCreatorPreflight' | 'atlasPaintSession' | 'getOperation' | 'cancel' | 'stopExtensionToolWait'>
  readonly owner?: Workspace
}

export interface ApprovedContext {
  readonly app: Pick<McpSession,
    'auth' | 'attachments' | 'accountWindow' | 'updateBrowserToken' | 'approvedCreatorPreflight' |
    'atlasPaintSession' | 'calibrationSession' | 'cancellableRequests' | 'chapterAfterActive' |
    'coverImageRequests' | 'creatorCalibrationFailures' | 'creatorPreflights' | 'isNativeViewOpen' |
    'navigateToNativeView' | 'proseStream' | 'readCreatorCalibrationFailure' | 'withExtensionToolWait' |
    'withProductMediaScan' | 'withProductPerformanceLab' | 'withProseStream'>
  readonly pending: PendingRequest
  readonly row: McpReceipt
  readonly visualInspectionConfirmed: boolean
  readonly creatorAcknowledgements?: OpenWorldCreatorAcknowledgements
  readonly modelConnectionDraft?: McpModelConnectionDraft
  readonly extensionToolToken?: string
  readonly githubConnectionDraft?: McpGitHubConnectionDraft
}

type ActionContext = ApprovedContext & Pick<PendingRequest, 'file'>
type Handler<C, N extends keyof ByName, R = McpResult> = (context: C, command: ByName[N]) => Promise<R>

export interface Route<C, T extends Command, R = McpResult> {
  readonly names: readonly T['name'][]
  readonly run: (context: C, command: T) => Promise<R>
}
export type QueryRoute = Route<QueryContext, ImmediateCommand>
export type ActionRoute = Route<ActionContext, RequestedCommand>

// The name and arguments are one discriminated union. Keep the check here so a
// handler cannot ever be called with another route's input, even via a bad index.
export function defineRoute<C, T extends Command, R = McpResult>() {
  return function route<N extends T['name']>(keys: N | readonly N[], handle: Handler<C, N, R>): Route<C, T, R> {
    const names: readonly N[] = typeof keys === 'string' ? [keys] : keys
    function matches(command: T): command is T & ByName[N] {
      return names.some(name => command.name === name)
    }
    return {
      names,
      run(context, command) {
        if (!matches(command)) throw mcpUnavailable()
        return handle(context, command)
      },
    }
  }
}

export const query = defineRoute<QueryContext, ImmediateCommand>()
export const action = defineRoute<ActionContext, RequestedCommand>()

// Resolve the live workspace at execution, after approval. Connection-level
// actions (including project import) deliberately do not require a mounted work.
export function workspaceAction<N extends RequestedCommand['name']>(
  keys: N | readonly N[], handle: Handler<ActionContext & { owner: Workspace }, N>,
): ActionRoute {
  return action(keys, async (context, command) => {
    const owner = await readAuthorizedWorkspace(context.app.auth)
    return handle({ ...context, owner }, command)
  })
}
