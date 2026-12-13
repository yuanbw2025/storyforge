/** Shipped game originals remain immutable, but their visible text must also
 * enter the project's single translation table. These paths are application
 * examples, never author storage, imported Works, or arbitrary game packages. */
const literalOriginals = new Set([
  'src/content/mist-harbor/story.ts',
  'src/content/salt-ridge/showcase-package.ts',
  'public/games/catalog.json',
  'public/games/fog-harbor/game.json',
])

/** @param {string} file */
export function isBuiltinGameOriginal(file) {
  return literalOriginals.has(file) || isBuiltinGameScript(file)
}

/** @param {string} file */
export function isBuiltinGameScript(file) {
  return /^src\/lib\/(?:aphelion|tidemark)\/story\/[^/]+\.txt$/.test(file)
}

/** Match parseAuthoredScript's existing line grammar. Only the prose after
 * the first separator is copy; scene IDs, speakers and separators stay exact.
 * @param {string} file @param {string} source
 */
export function collectBuiltinGameScript(file, source) {
  if (!isBuiltinGameScript(file)) throw Error('I18N_NOT_BUILTIN_GAME_SCRIPT')
  const records = [], retained = []
  let offset = 0, nodeKey = '', order = 0, lineNumber = 0
  const seen = new Set()
  for (const raw of source.split('\n')) {
    lineNumber++
    const line = raw.trim(), start = offset + raw.indexOf(line)
    offset += raw.length + 1
    if (!line) continue
    if (line.startsWith('@@ ')) {
      nodeKey = line.slice(3); order = 0
      if (!/^[A-Za-z0-9_.-]+$/.test(nodeKey) || seen.has(nodeKey)) throw Error('I18N_BUILTIN_GAME_SCENE_INVALID')
      seen.add(nodeKey)
      retained.push({ start, end: start + line.length, line: lineNumber, kind: 'builtin-game-scene-identity' })
      continue
    }
    const divider = line.indexOf('|'), speaker = line.slice(0, divider)
    if (!nodeKey || divider < 1 || !/^(?:_|[A-Za-z][A-Za-z0-9_.-]*)$/.test(speaker)) throw Error('I18N_BUILTIN_GAME_LINE_INVALID')
    const tail = line.slice(divider + 1), text = tail.trim()
    if (!text) throw Error('I18N_BUILTIN_GAME_TEXT_EMPTY')
    const textStart = start + divider + 1 + tail.indexOf(text), beatKey = nodeKey + '.b' + order++
    retained.push({ start, end: textStart, line: lineNumber, kind: 'builtin-game-speaker-identity' })
    records.push({ start: textStart, end: textStart + text.length, line: lineNumber, kind: 'text-block', text,
      params: [], purpose: 'project-fixed-builtin-story', context: 'builtinStory.n_' + nodeKey.replaceAll('-', '_') + '.b' + (order - 1),
      binding: 'requires-table-lookup', builtinBeat: { beatKey, nodeKey, speakerKey: speaker === '_' ? null : speaker } })
  }
  return { records, retained, parseErrors: 0 }
}
