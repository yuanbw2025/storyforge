import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { build } from 'esbuild'
import ts from 'typescript'
import { projectResourceRows } from './registered-project-copy.mjs'
import { formatMessage, messageParameters } from '../../src/i18n/message-contract.mjs'
import { messageCatalogSourceHash } from '../../src/i18n/catalog-source-contract.mjs'
import { LOCALES } from './translation-table.mjs'

export const CHAT_AUDIENCE_TOKEN = '__SF_I18N_AUDIENCE_29843__'
export const CHAT_WIRE_TOKEN = '__SF_I18N_WIRE_29748__'
export const CHAT_CONSOLIDATED_VERSIONS = ['68', '69', '70', '71', '72'].map(v => 'chat-narrative-action-v' + v)
/** @typedef {import('./translation-table.mjs').TranslationTable} TranslationTable */
/** @typedef {import('./registered-project-copy.mjs').ProjectResourceRow} ProjectResourceRow */
/** @typedef {'audience' | 'wire' | 'disclosureChecklist' | null} InstructionParameter */
/** @typedef {{key: string; parameter: InstructionParameter}} InstructionEntry */
/** @typedef {{path: string; key: string; reference: [string, string]; policyHash: string;
 * origin: {start: number; end: number; textHash: string}}} InstructionOrigin */
/** @typedef {ReturnType<typeof chatInstructionViews> extends Generator<infer View> ? View : never} PolicyView */
/** @typedef {{
 * CHAT_REVIEW_DISCLOSURE_TOKEN: string;
 * chatRuntimeConsolidatedActionPromptV1: (view: PolicyView, audience: string[], wire: string, version: string) => string;
 * chatActionPromptFeaturesV1: (view: PolicyView) => Record<string, boolean | number | string>;
 * chatActionChoiceInstructionPartsV1: (version: string) => readonly string[];
 * chatActionChoiceExampleV1: (version: string) => {directions: {action: string; changes: string; evidenceFactKeys: string[]}[]; decisionSummary: string};
 * chatActionChoiceProposalInstructionPartsV1: (choice: {directions: {id: string; kind: string}[]; selectedId: string}, version: string) => readonly string[];
 * chatRuntimeReviewInstructionPartsV1: (request: {candidate: {kind: string} & Record<string, unknown>; promptVersion: string; roleContext?: PolicyView; disclosureChecklist?: string}) => readonly string[];
 * runtimeInstructionPartsV1: (request: {skillId: string; producerVersion: string; roleContext: PolicyView; audience: string[]; wireExample: string}) => readonly string[];
 * }} PolicyFactories */
/** @param {string | Buffer} value */
const sha = value => createHash('sha256').update(value).digest('hex')
const defaultRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const outputFile = 'src/i18n/chat-action-instructions.generated.ts'
const manifestFile = 'docs/roadmap/internationalization-chat-action-instructions.json'

/** @param {string} root */
function currentChatInstructionVersions(root) {
  const file = 'src/lib/agent/skill-registry.ts', source = fs.readFileSync(path.join(root, file), 'utf8')
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true)
  /** @type {Record<string, string>} */
  const versions = {}
  const ids = ['character.chat-narrative-action', 'character.chat-narrative-action-review', 'character.chat-narrative-options-review', 'character.chat-situation-review', 'character.interaction-reply', 'character.chat-action-revision', 'character.chat-narrative-options', 'character.chat-situation-construction', 'character.ai-town-reply', 'prose.interaction-scene-director', 'character.interaction-memory-curator']
  /** @param {ts.Node} node */
  function visit(node) {
    if (ts.isObjectLiteralExpression(node)) {
      const properties = node.properties.filter(ts.isPropertyAssignment)
      /** @param {string} name */
      const value = name => properties.find(p => p.name.getText(tree) === name)?.initializer
      const id = value('id'), version = value('promptVersion')
      if (id && ts.isStringLiteral(id) && ids.includes(id.text)) {
        if (!version || !ts.isStringLiteral(version) || versions[id.text]) throw Error('I18N_CHAT_SKILL_VERSION_AMBIGUOUS')
        versions[id.text] = version.text
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)
  if (Object.keys(versions).length !== ids.length || !CHAT_CONSOLIDATED_VERSIONS.includes(versions[ids[0]])) throw Error('I18N_CHAT_SKILL_VERSION_UNCOVERED')
  return {path: file, sha256: sha(source), versions}
}

/** Project policy branch inputs only: no database, author text or model calls. */
export function* chatInstructionViews({exhaustive = false} = {}) {
  const masks = exhaustive ? Array.from({length: 1024}, (_, i) => i) : [0, 1023, ...Array.from({ length: 10 }, (_, i) => 1 << i),
    ...Array.from({ length: 10 }, (_, i) => 1023 ^ (1 << i)), 927]
  for (const mask of masks) for (const count of [0, 1, 2]) for (const kind of ['player-response', 'continue', 'return']) for (const edit of [null, 'single', 'option']) {
    /** @param {number} i */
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

/** @param {string} root @param {TranslationTable} table @param {{collectMissing?: boolean}} [options] */
export async function projectChatActionInstructions(root, table, {collectMissing = false} = {}) {
  const currentSkills = currentChatInstructionVersions(root)
  /** @param {string} id @param {string} prefix */
  const versionNumber = (id, prefix) => {
    const version = currentSkills.versions[id]
    if (!version.startsWith(prefix) || !/^\d+$/.test(version.slice(prefix.length))) throw Error('I18N_CHAT_SKILL_VERSION_INVALID')
    return Number(version.slice(prefix.length))
  }
  const entry = 'src/lib/character-interaction/action-instructions.ts'
  const compiled = await build({ absWorkingDir: root, stdin: {contents: `export * from './src/lib/character-interaction/action-instructions.ts'; export {chatActionPromptFeaturesV1} from './src/lib/character-interaction/narrative-action-prompt.ts'; export {chatActionChoiceInstructionPartsV1, chatActionChoiceExampleV1, chatActionChoiceProposalInstructionPartsV1} from './src/lib/character-interaction/action-choice-contract.ts'; export {chatRuntimeReviewInstructionPartsV1, CHAT_REVIEW_DISCLOSURE_TOKEN} from './src/lib/character-interaction/review-instructions.ts'; export {runtimeInstructionPartsV1} from './src/lib/character-interaction/runtime-instructions.ts'`, resolveDir: root, sourcefile: 'storyforge-i18n-chat-entry.mjs'}, bundle: true, platform: 'node', format: 'esm', write: false, metafile: true, logLevel: 'silent' })
  /** @type {PolicyFactories} */
  const factory = await import('data:text/javascript;base64,' + Buffer.from(compiled.outputFiles[0].contents).toString('base64'))
  const resources = projectResourceRows(table), byKey = new Map(resources.map(row => [row.key, row]))
  /** @type {Map<string, ProjectResourceRow>} */
  const byText = new Map()
  for (const row of resources) {
    const slots = Object.fromEntries(messageParameters(row.source).map(p => [p, '{' + p + '}']))
    const text = formatMessage('zh-CN', row.key, row.source, slots)
    if (!byText.has(text)) byText.set(text, row)
  }
  /** @type {Map<string, InstructionEntry>} */
  const paragraphs = new Map()
  /** @type {Map<string, InstructionEntry & {source: string; original: string}>} */
  const missing = new Map()
  const seenParts = new Set()
  /** @param {string} line */
  function addPart(line) {
    if (!line.trim() || seenParts.has(line)) return
    seenParts.add(line)
    const sourceHash = messageCatalogSourceHash(line)
    if (paragraphs.has(sourceHash) || missing.has(sourceHash)) return
    const parameter = line.includes(CHAT_AUDIENCE_TOKEN) ? 'audience' : line.includes(CHAT_WIRE_TOKEN) ? 'wire' : line.includes(factory.CHAT_REVIEW_DISCLOSURE_TOKEN) ? 'disclosureChecklist' : null
    const text = line.replace(JSON.stringify([CHAT_AUDIENCE_TOKEN]), '{p0}').replace(CHAT_WIRE_TOKEN, '{p0}').replace(factory.CHAT_REVIEW_DISCLOSURE_TOKEN, '{p0}')
    const encoded = parameter ? text.split('{p0}').map(s => s.replaceAll('{', '{{').replaceAll('}', '}}')).join('{p0}')
      : text.replaceAll('{', '{{').replaceAll('}', '}}')
    const row = byKey.get('/source_' + sha(encoded).slice(0, 24)) ?? byText.get(text)
    const cells = row?.row.slice(2)
    if (!row || !cells || !cells.every(cell => typeof cell === 'string' && cell.trim().length > 0)) {
      if (!collectMissing) throw Error('I18N_CHAT_INSTRUCTION_MISSING: ' + sha(encoded))
      missing.set(sourceHash, {key: row?.key ?? '/source_' + sha(encoded).slice(0, 24), source: encoded, original: line, parameter})
      return
    }
    const expected = parameter ? ['p0'] : []
    for (const [i, locale] of LOCALES.entries()) {
      const cell = cells[i]
      if (typeof cell !== 'string' || JSON.stringify(messageParameters(cell)) !== JSON.stringify(expected)) throw Error('I18N_CHAT_INSTRUCTION_PARAMETERS')
      const value = formatMessage(locale, row.key, cell, parameter ? { p0: '' } : {})
      if (locale !== 'zh-CN' && /\p{Script=Han}/u.test(value)) throw Error('I18N_CHAT_INSTRUCTION_HAN')
    }
    paragraphs.set(sourceHash, { key: row.key, parameter })
  }
  let scenarios = 0
  for (const view of chatInstructionViews()) {
    // Include the formerly missed existing-thread path (mask 927), alongside
    // empty/active goals, player/continue/return triggers and both edit modes.
    for (const version of CHAT_CONSOLIDATED_VERSIONS) {
      scenarios++
      const instruction = factory.chatRuntimeConsolidatedActionPromptV1(view, [CHAT_AUDIENCE_TOKEN], CHAT_WIRE_TOKEN, version)
      for (const line of instruction.split('\n')) {
        addPart(line)
      }
    }
  }
  const selectorVersions = Array.from({length: versionNumber('character.chat-narrative-action', 'chat-narrative-action-v') - 44}, (_, i) => 'chat-narrative-action-v' + (i + 45))
  for (const version of selectorVersions) {
    for (const part of factory.chatActionChoiceInstructionPartsV1(version)) addPart(part)
    const example = factory.chatActionChoiceExampleV1(version)
    for (const direction of example.directions) {
      addPart(direction.action); addPart(direction.changes)
      for (const factKey of direction.evidenceFactKeys) addPart(factKey)
    }
    addPart(example.decisionSummary)
    for (const kind of ['wait', 'own-action']) {
      const choice = {directions: [{id: 'fixture', kind}], selectedId: 'fixture'}
      for (const part of factory.chatActionChoiceProposalInstructionPartsV1(choice, version)) addPart(part)
    }
  }
  const baseAction = {kind: 'speak', text: 'author-fixture', goalKey: 'goal', evidenceFactKeys: [], audienceKeys: [], waitingForPlayer: false,
    newFacts: [], disclosures: [], threadUpdates: [], goalStatus: null, goalUpdates: [], commitmentEffects: [], relationshipUpdates: [],
    nextPossibilities: null, beliefUpdates: [], situationRequest: null, followupGoal: null, threadFollowupGoal: null, resumeGoal: null,
    promiseRequest: null, pauseGoal: null, sceneTransition: null, turnCompletion: null}
  const changedFields = {newFacts: [{kind: 'observation'}], disclosures: [{wording: 'equivalent', factKey: 'author-fact-id'}], threadUpdates: [{}],
    goalUpdates: [{status: 'paused'}], commitmentEffects: [{}], relationshipUpdates: [{}], nextPossibilities: [{}], beliefUpdates: [{}],
    followupGoal: {}, threadFollowupGoal: {pauseRequest: {}}, resumeGoal: {}, promiseRequest: {}, pauseGoal: {}, sceneTransition: {}, turnCompletion: {}}
  const allFields = {...baseAction, ...changedFields, kind: 'pause', goalKey: null, goalStatus: 'paused'}
  const actions = [baseAction, {...baseAction, goalKey: null}, ...Object.entries(changedFields).map(([k, v]) => ({...baseAction, [k]: v})),
    ...[undefined, 'player-followup', 'observation-result', 'inquiry-result'].map(purpose => ({...allFields, situationRequest: {purpose}})),
    {...allFields, kind: 'complete', goalStatus: 'fulfilled'}]
  // Enumerate the finite policy booleans once, then retain one native view
  // per reachable feature vector. No author values or business calls.
  /** @type {Set<PolicyView>} */
  const selectedViews = new Set()
  /** @type {Set<PolicyView>} */
  const reviewViews = new Set()
  const featureVectors = new Set(), reviewEdges = new Set()
  for (const view of chatInstructionViews({exhaustive: true})) {
    const features = factory.chatActionPromptFeaturesV1(view), vector = JSON.stringify(features)
    for (const [name, value] of Object.entries(features)) {
      const edge = name + ':' + value
      if (!reviewEdges.has(edge)) {reviewEdges.add(edge); reviewViews.add(view)}
    }
    if (!featureVectors.has(vector)) {featureVectors.add(vector); selectedViews.add(view)}
  }
  const actionReviewVersions = Array.from({length: versionNumber('character.chat-narrative-action-review', 'chat-narrative-action-review-v')}, (_, i) => 'chat-narrative-action-review-v' + (i + 1))
  const reviewVersions = [...actionReviewVersions,
    ...Array.from({length: versionNumber('character.chat-narrative-options-review', 'chat-narrative-options-review-v')}, (_, i) => 'chat-narrative-options-review-v' + (i + 1))]
  const situationReviewVersions = Array.from({length: versionNumber('character.chat-situation-review', 'chat-situation-review-v')}, (_, i) => 'chat-situation-review-v' + (i + 1))
  let reviewScenarios = 0
  for (const version of reviewVersions) for (const view of reviewViews) for (const action of actions) {
    const candidate = version.startsWith('chat-narrative-options-') ? {kind: 'chat-narrative-options-candidate', options: [action, action]}
      : {kind: 'chat-narrative-action-candidate', action}
    for (const part of factory.chatRuntimeReviewInstructionPartsV1({candidate, promptVersion: version, roleContext: view, disclosureChecklist: factory.CHAT_REVIEW_DISCLOSURE_TOKEN})) addPart(part)
    reviewScenarios++
  }
  for (const version of situationReviewVersions) for (const inquiryResult of [undefined, {}]) {
    for (const part of factory.chatRuntimeReviewInstructionPartsV1({candidate: {kind: 'chat-situation-candidate', draft: {inquiryResult}}, promptVersion: version})) addPart(part)
  }
  for (const promptVersion of actionReviewVersions) for (let version = 1; version <= 4; version++) {
    for (const part of factory.chatRuntimeReviewInstructionPartsV1({candidate: {kind: 'chat-control-handoff-candidate', handoff: {version}}, promptVersion})) addPart(part)
  }
  const runtimeSkills = ['character.interaction-reply', 'character.chat-action-revision', 'character.chat-narrative-options', 'character.chat-situation-construction', 'character.ai-town-reply', 'prose.interaction-scene-director', 'character.interaction-memory-curator', 'character.chat-narrative-action']
  /** @type {Record<string, string[]>} */
  const runtimeVersions = {}
  const runtimeSeen = new Set()
  let runtimeScenarios = 0
  for (const skillId of runtimeSkills) {
    const current = currentSkills.versions[skillId], number = Number(current.match(/\d+$/)?.[0])
    if (!Number.isSafeInteger(number) || number < 1) throw Error('I18N_RUNTIME_VERSION_INVALID')
    const prefix = current.replace(/\d+$/, ''), last = skillId === 'character.chat-narrative-action' ? 67 : number
    const versions = Array.from({length: last}, (_, i) => prefix + (i + 1))
    runtimeVersions[skillId] = versions
    for (const producerVersion of versions) for (const roleContext of selectedViews) {
      const parts = factory.runtimeInstructionPartsV1({skillId, producerVersion, roleContext, audience: [CHAT_AUDIENCE_TOKEN], wireExample: CHAT_WIRE_TOKEN})
      for (const part of parts) if (!runtimeSeen.has(part)) {runtimeSeen.add(part); addPart(part)}
      runtimeScenarios++
    }
  }
  if (missing.size) return {missing: [...new Map([...missing.values()].map(row => [row.key, row])).values()], availableParts: paragraphs.size,
    scope: {expressionScenarios: scenarios, selectorVersions: selectorVersions.length, reviewVersions: reviewVersions.length, situationReviewVersions: situationReviewVersions.length, reviewScenarios}}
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
    + `export const CHAT_ACTION_INSTRUCTION_KEYS = new Map<string, { key: ProjectCopyKey; parameter: 'audience' | 'wire' | 'disclosureChecklist' | null; read: (locale: LangCode, p0: string) => string }>([\n`
    + entries.map(([hash, entry]) => `  [${JSON.stringify(hash)}, { key: ${JSON.stringify(entry.key)}, parameter: ${JSON.stringify(entry.parameter)}, read: ${entry.parameter ? '(locale, p0)' : 'locale'} => readPreparedProjectCopy(locale).text(${JSON.stringify(entry.key)}${entry.parameter ? ', { p0 }' : ''}) }],`).join('\n') + '\n])\n'
    + `export const CHAT_RUNTIME_OBJECTIVE_CONTEXT_FRAMES: Readonly<Record<LangCode, string>> = objectiveFrames\n`
  const dependencies = Object.keys(compiled.metafile.inputs).filter(file => file.startsWith('src/') && ![outputFile, 'src/i18n/chat-runtime-objective-frames.json'].includes(file)).sort()
    .map(file => ({ path: file, sha256: sha(fs.readFileSync(path.join(root, file))) }))
  // Exact canonical literals already emitted by the checked policy factories.
  // Partial fragments, author parameters and unrelated diagnostics stay open.
  /** @type {InstructionOrigin[]} */
  const origins = []
  for (const dependency of dependencies.filter(source => source.path.startsWith('src/lib/character-interaction/') && source.path.endsWith('.ts'))) {
    const source = fs.readFileSync(path.join(root, dependency.path), 'utf8')
    const tree = ts.createSourceFile(dependency.path, source, ts.ScriptTarget.Latest, true)
    /** @param {ts.Node} node */
    function visit(node) {
      if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) && /\p{Script=Han}/u.test(node.text)) {
        const policyHash = messageCatalogSourceHash(node.text), entry = paragraphs.get(policyHash)
        if (entry && entry.parameter === null) {
          const resource = byKey.get(entry.key)
          if (!resource) throw Error('I18N_CHAT_INSTRUCTION_RESOURCE_MISSING')
          origins.push({ path: dependency.path, key: entry.key,
            reference: resource.reference ?? ['domain:project-source', entry.key], policyHash,
            origin: { start: node.getStart(tree), end: node.end, textHash: sha(node.text) } })
        }
      }
      ts.forEachChild(node, visit)
    }
    visit(tree)
  }
  const sourcePaths = new Set(origins.map(origin => origin.path))
  const manifest = { schema: 'storyforge.i18n.chat-action-instructions.v1', entry, versions: CHAT_CONSOLIDATED_VERSIONS,
    scenarios, selectorVersions, reviewVersions, situationReviewVersions, currentSkills, reviewScenarios, runtimeVersions, runtimeScenarios, policyFeatureVectors: featureVectors.size, paragraphs: entries.length, resourceKeys: [...new Set(entries.map(([, entry]) => entry.key))].sort(),
    cells: entries.length * LOCALES.length, locales: LOCALES, dependencies, objectiveFrameKey: objectiveFrame.key,
    generatorHash: sha(fs.readFileSync(fileURLToPath(import.meta.url))), runtime: { path: outputFile, sha256: sha(code) },
    sources: dependencies.filter(source => sourcePaths.has(source.path)), entries: origins,
    parameterBoundary: 'Only canonical policy is hashed; author audience and wire parameters enter after resource lookup.', wholeProjectAccepted: false }
  return { files: { [outputFile]: code, 'src/i18n/chat-runtime-objective-frames.json': JSON.stringify(Object.fromEntries(LOCALES.map((locale, i) => [locale, objectiveFrame.row[i + 2]])), null, 2) + '\n', [manifestFile]: JSON.stringify(manifest, null, 2) + '\n' }, manifest }
}

async function main() {
  const mode = process.argv[2]
  if (!['--write', '--check'].includes(mode)) throw Error('Use --write or --check')
  const table = JSON.parse(fs.readFileSync(path.join(defaultRoot, 'i18n/translations.json'), 'utf8'))
  const result = await projectChatActionInstructions(defaultRoot, table), differences = []
  if (!result.files || !result.manifest) throw Error('I18N_CHAT_INSTRUCTIONS_MISSING')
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
