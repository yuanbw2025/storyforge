/** Closed set of standalone packages. The reader and table travel together. */
export const hostCallers = new Map([
  ['services/feedback', ['services/feedback/server.mjs', 'services/feedback/start.mjs']],
  ['scripts/distribution', ['scripts/distribution/portable-readme.mjs', 'scripts/distribution/server.mjs', 'scripts/distribution/notices.mjs', 'scripts/adventure-player-template.mjs']],
  ['tools/plugin-sdk', ['tools/plugin-sdk/cli.mjs']],
  ['tools/mcp-bridge', ['tools/mcp-bridge/bridge.mjs', 'tools/mcp-bridge/cli.mjs']],
])

export const hostReaders = new Map([...hostCallers].flatMap(([folder, files]) =>
  files.map(file => /** @type {const} */ ([file, folder + '/project-copy.mjs']))))

export const hostCatalogs = new Set([...hostCallers.keys()].map(folder => folder + '/project-copy.json'))
