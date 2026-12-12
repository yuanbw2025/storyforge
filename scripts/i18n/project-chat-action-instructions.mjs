import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { build } from 'esbuild'
import { projectResourceRows } from './registered-project-copy.mjs'
import { formatMessage, messageParameters } from '../../src/i18n/message-contract.mjs'
import { messageCatalogSourceHash } from '../../src/i18n/catalog-source-contract.mjs'
import { LOCALES } from './translation-table.mjs'

export const CHAT_AUDIENCE_TOKEN = '__SF_I18N_AUDIENCE_29843__'
export const CHAT_WIRE_TOKEN = '__SF_I18N_WIRE_29748__'
export const CHAT_CONSOLIDATED_VERSIONS = ['68', '69', '70', '71', '72'].map(v => 'chat-narrative-action-v' + v)
const sha = value => createHash('sha256').update(value).digest('hex')
const defaultRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const outputFile = 'src/i18n/chat-action-instructions.generated.ts'
const manifestFile = 'docs/roadmap/internationalization-chat-action-instructions.json'

/** Project policy branch inputs only: no database, author text or model calls. */
export function* chatInstructionViews() {
  const masks = [0, 1023, ...Array.from({ length: 10 }, (_, i) => 1 << i),
    ...Array.from({ length: 10 }, (_, i) => 1023 ^ (1 << i)), 927]
  for (const mask of masks) for (const count of [0, 1, 2]) for (const kind of ['player-response', 'continue', 'return']) for (const edit of [null, 'single', 'option']) {
    const bit = i => Boolean(mask & (1 << i))
    yield { participantKey: 'actor', relationships: bit(0) ? [{ toParticipantKey: 'player' }] : [], chatNarrative: {
      goals: Array.from({ length: count }, (_, i) => ({ goalKey: 'goal' + i, status: 'active' })),
      permissions: { allowActorThreadFollowups: bit(1), allowActorSituationExpansion: bit(2), allowPlayerFollowupSituations: bit(3), maxDiscoveriesPerSituation: bit(4) ? 1 : 0 },
      pendingEdit: edit ? { mode: edit } : null, pendingSituation: bit(5) ? {} : null,
      trigger: { kind, actionSequences: bit(6) ? [1] : [], direction: bit(7) ? { scheduling: {} } : null },
      threads: bit(8) ? [{ status: 'open', participantKeys: ['actor'] }] : [], beliefs: bit(9) ? [{}] : [], possibilities: [],
    } }
  }
}

export async function projectChatActionInstructions(root, table) {
  const entry = 'src/lib/character-interaction/action-instructions.ts'
  const compiled = await build({ absWorkingDir: root, entryPoints: [entry], bundle: true, platform: 'node', format: 'esm', write: false, metafile: true, logLevel: 'silent' })
  const factory = await import('data:text/javascript;base64,' + Buffer.from(compiled.outputFiles[0].contents).toString('base64'))
  const resources = projectResourceRows(table), byKey = new Map(resources.map(row => [row.key, row])), byText = new Map()
  for (const row of resources) {
    const slots = Object.fromEntries(messageParameters(row.source).map(p => [p, '{' + p + '}']))
    const text = formatMessage('zh-CN', row.key, row.source, slots)
    if (!byText.has(text)) byText.set(text, row)
  }
  const paragraphs = new Map()
  let scenarios = 0
  for (const view of chatInstructionViews()) {
    // Include the formerly missed existing-thread path (mask 927), alongside
    // empty/active goals, player/continue/return triggers and both edit modes.
    for (const version of CHAT_CONSOLIDATED_VERSIONS) {
      scenarios++
      const instruction = factory.chatRuntimeConsolidatedActionPromptV1(view, [CHAT_AUDIENCE_TOKEN], CHAT_WIRE_TOKEN, version)
      for (const line of instruction.split('\n')) {
        const sourceHash = messageCatalogSourceHash(line)
        if (paragraphs.has(sourceHash)) continue
        const parameter = line.includes(CHAT_AUDIENCE_TOKEN) ? 'audience' : line.includes(CHAT_WIRE_TOKEN) ? 'wire' : null
        const text = line.replace(JSON.stringify([CHAT_AUDIENCE_TOKEN]), '{p0}').replace(CHAT_WIRE_TOKEN, '{p0}')
        const encoded = parameter ? text.split('{p0}').map(s => s.replaceAll('{', '{{').replaceAll('}', '}}')).join('{p0}')
          : text.replaceAll('{', '{{').replaceAll('}', '}}')
        const row = byKey.get('/source_' + sha(encoded).slice(0, 24)) ?? byText.get(text)
        if (!row || row.row.slice(2).some(cell => typeof cell !== 'string' || !cell.trim())) throw Error('I18N_CHAT_INSTRUCTION_MISSING: ' + sha(encoded))
        const expected = parameter ? ['p0'] : []
        for (const [i, locale] of LOCALES.entries()) {
          if (JSON.stringify(messageParameters(row.row[i + 2])) !== JSON.stringify(expected)) throw Error('I18N_CHAT_INSTRUCTION_PARAMETERS')
          const value = formatMessage(locale, row.key, row.row[i + 2], parameter ? { p0: '' } : {})
          if (locale !== 'zh-CN' && /\p{Script=Han}/u.test(value)) throw Error('I18N_CHAT_INSTRUCTION_HAN')
        }
        paragraphs.set(sourceHash, { key: row.key, parameter })
      }
    }
  }
  const entries = [...paragraphs].sort(([a], [b]) => a.localeCompare(b))
  const objectiveFrame = byText.get('【目标】{p0}\n\n{p1}')
  if (!objectiveFrame || objectiveFrame.row.slice(2).some(cell => typeof cell !== 'string')) throw Error('I18N_CHAT_OBJECTIVE_FRAME_MISSING')
  const code = `// Generated from canonical policy factories and i18n/translations.json. Do not edit.\n`
    + `import type { ProjectCopyKey } from './project-copy-core.mjs'\n`
    + `import type { LangCode } from './catalog'\n`
    + `import { readPreparedProjectCopy } from './project-copy-value'\n`
    + `import objectiveFrames from './chat-runtime-objective-frames.json'\n`
    + `export const CHAT_INSTRUCTION_AUDIENCE_TOKEN = ${JSON.stringify(CHAT_AUDIENCE_TOKEN)}\n`
    + `export const CHAT_INSTRUCTION_WIRE_TOKEN = ${JSON.stringify(CHAT_WIRE_TOKEN)}\n`
    + `export const CHAT_ACTION_INSTRUCTION_KEYS = new Map<string, { key: ProjectCopyKey; parameter: 'audience' | 'wire' | null; read: (locale: LangCode, p0: string) => string }>([\n`
    + entries.map(([hash, entry]) => `  [${JSON.stringify(hash)}, { key: ${JSON.stringify(entry.key)}, parameter: ${JSON.stringify(entry.parameter)}, read: ${entry.parameter ? '(locale, p0)' : 'locale'} => readPreparedProjectCopy(locale).text(${JSON.stringify(entry.key)}${entry.parameter ? ', { p0 }' : ''}) }],`).join('\n') + '\n])\n'
    + `export const CHAT_RUNTIME_OBJECTIVE_CONTEXT_FRAMES: Readonly<Record<LangCode, string>> = objectiveFrames\n`
  const dependencies = Object.keys(compiled.metafile.inputs).filter(file => file.startsWith('src/')).sort()
    .map(file => ({ path: file, sha256: sha(fs.readFileSync(path.join(root, file))) }))
  const manifest = { schema: 'storyforge.i18n.chat-action-instructions.v1', entry, versions: CHAT_CONSOLIDATED_VERSIONS,
    scenarios, paragraphs: entries.length, resourceKeys: [...new Set(entries.map(([, entry]) => entry.key))].sort(),
    cells: entries.length * LOCALES.length, locales: LOCALES, dependencies, objectiveFrameKey: objectiveFrame.key,
    parameterBoundary: 'Only canonical policy is hashed; author audience and wire parameters enter after resource lookup.', wholeProjectAccepted: false }
  return { files: { [outputFile]: code, 'src/i18n/chat-runtime-objective-frames.json': JSON.stringify(Object.fromEntries(LOCALES.map((locale, i) => [locale, objectiveFrame.row[i + 2]])), null, 2) + '\n', [manifestFile]: JSON.stringify(manifest, null, 2) + '\n' }, manifest }
}

async function main() {
  const mode = process.argv[2]
  if (!['--write', '--check'].includes(mode)) throw Error('Use --write or --check')
  const table = JSON.parse(fs.readFileSync(path.join(defaultRoot, 'i18n/translations.json'), 'utf8'))
  const result = await projectChatActionInstructions(defaultRoot, table), differences = []
  for (const [file, expected] of Object.entries(result.files)) {
    const absolute = path.join(defaultRoot, file)
    if (!fs.existsSync(absolute) || fs.readFileSync(absolute, 'utf8') !== expected) {
      differences.push(file)
      if (mode === '--write') fs.writeFileSync(absolute, expected)
    }
  }
  console.log(JSON.stringify({ paragraphs: result.manifest.paragraphs, cells: result.manifest.cells, scenarios: result.manifest.scenarios, differences }))
  if (mode === '--check' && differences.length) process.exitCode = 1
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main()
