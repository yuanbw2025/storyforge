import type { ParsedMcpTool } from '../../../../scripts/storyforge-mcp/catalog.mjs'
import type { CandidateDraftSaveCommand, CandidateDraftSaveTool } from '../candidate-draft-save'
import { McpActionError } from '../authorization'
import type { McpResult } from '../receipts'
import type { McpWorkshopWorkflowCommand } from '../workshop-workflows'
import type { McpLongformDraftCommand } from '../longform-draft'
import type { McpLongformBookCommand } from '../longform-book'
import type { McpLongformConversationCommand } from '../longform-conversation'
import type { WorldOriginRunKind } from '../world-origin-runs'

export type RequestedCommand = Extract<ParsedMcpTool, { args: { requestKey: string } }> | McpWorkshopWorkflowCommand

export const liveEditorCommandNames = [
  'storyforge_work_editor_read_selection', 'storyforge_work_editor_history', 'storyforge_work_editor_replace_selection',
  'storyforge_work_editor_format', 'storyforge_work_editor_mode_change', 'storyforge_work_editor_insert_text',
  'storyforge_work_editor_position_change', 'storyforge_work_editor_context_read',
] as const satisfies readonly RequestedCommand['name'][]

export function isLiveEditorCommand(command: RequestedCommand): command is
  Extract<RequestedCommand, { name: typeof liveEditorCommandNames[number] }> {
  return liveEditorCommandNames.some(name => name === command.name)
}

export const candidateDraftSaveTools: readonly CandidateDraftSaveTool[] = [
  'storyforge_short_novel_candidate_draft_save', 'storyforge_screenplay_candidate_draft_save',
  'storyforge_comic_candidate_draft_save', 'storyforge_motion_candidate_draft_save',
]

export function isCandidateDraftSaveTool(name: string): name is CandidateDraftSaveTool {
  return candidateDraftSaveTools.some(tool => tool === name)
}

export function isCandidateDraftSaveCommand(command: RequestedCommand): command is CandidateDraftSaveCommand {
  return isCandidateDraftSaveTool(command.name)
}

type WorldOriginRunAction = 'start' | 'read' | 'change'
type WorldOriginRunName<Action extends WorldOriginRunAction | 'status'> =
  `storyforge_history_${Exclude<WorldOriginRunKind, 'power'>}_run_${Action}` | `storyforge_world_power_run_${Action}`
type WorldOriginRunCommand<Action extends WorldOriginRunAction = WorldOriginRunAction> =
  Extract<RequestedCommand, { name: WorldOriginRunName<Action> }>

export function worldOriginRunKind(name: WorldOriginRunName<WorldOriginRunAction | 'status'>): WorldOriginRunKind {
  if (name.startsWith('storyforge_world_power_')) return 'power'
  if (name.startsWith('storyforge_history_keyword_')) return 'keyword'
  if (name.startsWith('storyforge_history_event_')) return 'event'
  return 'text'
}

function originCommands<A extends WorldOriginRunAction>(action: A) {
  return [
    `storyforge_history_text_run_${action}`, `storyforge_history_event_run_${action}`,
    `storyforge_history_keyword_run_${action}`, `storyforge_world_power_run_${action}`,
  ] as const satisfies readonly WorldOriginRunName<A>[]
}

export const originRunCommands = {
  start: originCommands('start'), read: originCommands('read'), change: originCommands('change'),
}

export function isWorldOriginRunName<Action extends WorldOriginRunAction>(name: string, action: Action): name is WorldOriginRunCommand<Action>['name'] {
  return originRunCommands[action].some(key => key === name)
}

export function isWorldOriginRunCommand<Action extends WorldOriginRunAction>(command: RequestedCommand, action: Action): command is WorldOriginRunCommand<Action> {
  return isWorldOriginRunName(command.name, action)
}

export const longformDraftCommands = [
  'storyforge_longform_draft_start', 'storyforge_longform_draft_continue', 'storyforge_longform_draft_read',
  'storyforge_longform_draft_control', 'storyforge_longform_draft_adopt',
] as const satisfies readonly McpLongformDraftCommand['name'][]
export function isLongformDraftCommand(command: RequestedCommand): command is McpLongformDraftCommand {
  return longformDraftCommands.some(name => command.name === name)
}

export const longformBookCommands = [
  'storyforge_longform_book_start', 'storyforge_longform_book_continue', 'storyforge_longform_book_read',
  'storyforge_longform_book_control', 'storyforge_longform_book_adopt',
] as const satisfies readonly McpLongformBookCommand['name'][]
export function isLongformBookCommand(command: RequestedCommand): command is McpLongformBookCommand {
  return longformBookCommands.some(name => command.name === name)
}

export const longformConversationCommands = [
  'storyforge_longform_conversation_read', 'storyforge_longform_conversation_send', 'storyforge_longform_conversation_summary',
  'storyforge_longform_conversation_start', 'storyforge_longform_conversation_stop', 'storyforge_longform_conversation_resume',
] as const satisfies readonly McpLongformConversationCommand['name'][]
export function isLongformConversationCommand(command: RequestedCommand): command is McpLongformConversationCommand {
  return longformConversationCommands.some(name => command.name === name)
}

export const worldviewDecisions = {
  storyforge_worldview_candidate_revise: 'revise',
  storyforge_worldview_candidate_adopt: 'adopt',
  storyforge_worldview_candidate_reject: 'reject',
} as const

export const APPROVAL_TIME_MS = 5 * 60 * 1000
export const MAX_PENDING_APPROVALS = 8

export function requiresAuthorFile(command: RequestedCommand) {
  const { name } = command
  return name === 'storyforge_project_import_backup' || name === 'storyforge_project_import_original'
    || name === 'storyforge_work_append_original' || name === 'storyforge_project_import_world_package'
    || name === 'storyforge_world_source_attach' || name === 'storyforge_world_map_reference_import'
    || name === 'storyforge_document_import_prepare' || name === 'storyforge_document_import_original_restore'
    || name === 'storyforge_project_import_workspace_package'
    || name === 'storyforge_world_map_paint_import' || name === 'storyforge_comic_media_upload' || name === 'storyforge_motion_media_upload'
    || name === 'storyforge_adventure_package_import' || name === 'storyforge_avg_authoring_media_import' || name === 'storyforge_open_world_creator_media_stage'
    || name === 'storyforge_work_cover_upload'
    || name === 'storyforge_chat_authoring_card_import'
    || name === 'storyforge_chat_experience_import'
    || name === 'storyforge_workshop_install_file'
    || name === 'storyforge_document_reference_analysis_prepare'
    || name === 'storyforge_workspace_create_motion_drama_from_file'
    || (name === 'storyforge_adventure_author_content_revise' && !command.args.revisions)
    || (name === 'storyforge_adventure_author_media_revise' && command.args.change.kind === 'upload-replacement')
    || (name === 'storyforge_workspace_create_adaptation_from_original' && command.args.creation.source === 'file')
}

export function usesAuthorPastedText(command: RequestedCommand) {
  return (command.name === 'storyforge_document_import_prepare' || command.name === 'storyforge_document_import_original_restore'
    || command.name === 'storyforge_project_import_original'
    || command.name === 'storyforge_work_append_original') && command.args.source === 'paste'
}

export function issue(error: unknown): McpResult {
  return error instanceof McpActionError
    ? { state: error.state, message: error.message }
    : { state: 'failed', message: 'The native StoryForge action failed. Review the application for details.' }
}
