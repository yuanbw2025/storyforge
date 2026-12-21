import { ProjectCopyText } from '../../../../i18n/project-copy-value'
import { McpActionError, readAuthorizedWorkspace } from '../../authorization'
import { type QueryRoute, type ActionRoute, query, workspaceAction } from '../routing'

export const tabletopQueries: readonly QueryRoute[] = [
  query('storyforge_ttrpg_online_room_status', async ({ app }, command) => {
    const { readMcpOnlineRoom } = await import('../../online-room')
    return { state: 'available', result: await readMcpOnlineRoom(app.auth, command.args) }
  }),
  query('storyforge_ttrpg_online_room_events', async ({ app }, command) => {
    const { readMcpOnlineRoomEvents } = await import('../../online-room')
    return { state: 'available', result: await readMcpOnlineRoomEvents(app.auth, command.args) }
  }),
  query('storyforge_ttrpg_online_room_members', async ({ app }, command) => {
    const { readMcpOnlineMembers } = await import('../../online-room')
    return { state: 'available', result: await readMcpOnlineMembers(app.auth, command.args) }
  }),
]

export const tabletopActions: readonly ActionRoute[] = [
  workspaceAction('storyforge_ttrpg_player_open', async ({ app }, command) => {
    const { flushPendingEditsV1 } = await import('../../../authoring/pending-edit-coordinator')
    const { hasActiveBeforeUnloadWarning } = await import('../../../../hooks/useBeforeUnload')
    const { prepareMcpTtrpgPlayerOpen, readMcpOpenedTtrpgPlayer } = await import('../../ttrpg-player-open')
    await flushPendingEditsV1()
    const reviewedOwner = await readAuthorizedWorkspace(app.auth)
    const approved = await prepareMcpTtrpgPlayerOpen(reviewedOwner, command.args)
    if (hasActiveBeforeUnloadWarning()) throw new McpActionError('conflict', new ProjectCopyText('/source_aaedca31617fdfbb85c8bb7f', 'Save the pending edits in this StoryForge window before opening the tabletop.'))
    await app.navigateToNativeView(approved.path)
    const result = await readMcpOpenedTtrpgPlayer(reviewedOwner, approved,
      () => !app.auth.signal.aborted && app.isNativeViewOpen(approved.path))
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result }
  }),
]
