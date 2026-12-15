import type { ParsedMcpTool } from '../../../../scripts/storyforge-mcp/catalog.mjs'
import { assertMcpAuthorization, mcpUnavailable } from '../authorization'
import type { RequestedCommand } from './commands'
import type { ImmediateCommand, QueryContext, ApprovedContext, QueryRoute, ActionRoute } from './routing'
import { adaptationQueries, adaptationActions } from './routes/adaptation'
import { adventureQueries, adventureActions } from './routes/adventure'
import { authoringQueries, authoringActions } from './routes/authoring'
import { avgQueries, avgActions } from './routes/avg'
import { chatQueries, chatActions } from './routes/chat'
import { chatAuthoringQueries, chatAuthoringActions } from './routes/chat-authoring'
import { connectionQueries, connectionActions } from './routes/connection'
import { continuityQueries, continuityActions } from './routes/continuity'
import { documentQueries, documentActions } from './routes/document'
import { manuscriptQueries, manuscriptActions } from './routes/manuscript'
import { mapsQueries, mapsActions } from './routes/maps'
import { openWorldQueries, openWorldActions } from './routes/open-world'
import { openWorldCreatorQueries, openWorldCreatorActions } from './routes/open-world-creator'
import { productQueries, productActions } from './routes/product'
import { projectsQueries, projectsActions } from './routes/projects'
import { tabletopQueries, tabletopActions } from './routes/tabletop'
import { tabletopAuthoringQueries, tabletopAuthoringActions } from './routes/tabletop-authoring'
import { townQueries, townActions } from './routes/town'
import { worldQueries, worldActions } from './routes/world'
import { liveActions } from './routes/live'

// One index per phase. Build once when the author requests a connection.
// Only the catalog parser in McpApplication grants access to a named command.
function indexRoutes<T extends { names: readonly string[] }>(groups: readonly (readonly T[])[]) {
  const routes = new Map<string, T>()
  for (const group of groups) {
    for (const route of group) {
      for (const name of route.names) {
        if (routes.has(name)) throw new Error('Duplicate StoryForge MCP route: ' + name)
        routes.set(name, route)
      }
    }
  }
  return routes
}

export function createRouteIndex() {
  const queries = indexRoutes<QueryRoute>([
    adaptationQueries,
    adventureQueries,
    authoringQueries,
    avgQueries,
    chatQueries,
    chatAuthoringQueries,
    connectionQueries,
    continuityQueries,
    documentQueries,
    manuscriptQueries,
    mapsQueries,
    openWorldQueries,
    openWorldCreatorQueries,
    productQueries,
    projectsQueries,
    tabletopQueries,
    tabletopAuthoringQueries,
    townQueries,
    worldQueries,
  ])
  const actions = indexRoutes<ActionRoute>([
    adaptationActions,
    adventureActions,
    authoringActions,
    avgActions,
    chatActions,
    chatAuthoringActions,
    connectionActions,
    continuityActions,
    documentActions,
    manuscriptActions,
    mapsActions,
    openWorldActions,
    openWorldCreatorActions,
    productActions,
    projectsActions,
    tabletopActions,
    tabletopAuthoringActions,
    townActions,
    worldActions,
  ])
  const live = indexRoutes([liveActions])
  for (const name of [...actions.keys(), ...live.keys()]) {
    if (queries.has(name) || (actions.has(name) && live.has(name))) {
      throw new Error('Ambiguous StoryForge MCP command route: ' + name)
    }
  }
  return { queries, actions, live }
}

const { queries, actions, live } = createRouteIndex()

export function liveRoute(name: RequestedCommand['name']) {
  return live.get(name)
}

export function isImmediateCommand(command: ParsedMcpTool): command is ImmediateCommand {
  if (queries.has(command.name)) return true
  if (!actions.has(command.name) && !live.has(command.name)) throw mcpUnavailable()
  return false
}

export function runQuery(context: QueryContext, command: ImmediateCommand) {
  const route = queries.get(command.name)
  if (!route) throw mcpUnavailable()
  return route.run(context, command)
}

export function executeApproved(context: ApprovedContext) {
  assertMcpAuthorization(context.app.auth)
  const { command, file } = context.pending
  const route = actions.get(command.name)
  if (!route) throw mcpUnavailable()
  return route.run({ ...context, file }, command)
}
