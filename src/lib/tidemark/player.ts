import { getProjectCopy } from '../../i18n/project-copy-browser'
import { builtinAdventureSessions, openBuiltinAdventurePlayer } from '../builtin-adventure/player'
import type { WorkspaceScope } from '../types'
export const tidemarkSessions = builtinAdventureSessions
export const openTidemarkPlayer = (installed: { scope: WorkspaceScope; releaseId: number }, fresh: boolean) => openBuiltinAdventurePlayer(installed, fresh, getProjectCopy().text("/source_61f94358dae2183069484dec"))
