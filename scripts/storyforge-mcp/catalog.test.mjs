import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { isProjectMcpTool, listMcpTools, MCP_GRANT_SCOPES, parseMcpTool } from './catalog.mjs'

/** @param {string} relativePath */
function parseSource(relativePath) {
  const path = fileURLToPath(new URL(relativePath, import.meta.url))
  return ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest)
}

function executableToolNames() {
  const source = parseSource('../../src/lib/storyforge-mcp/application.ts')
  const app = source.statements.filter(ts.isClassDeclaration).find(node => node.name?.text === 'McpApplication')
  assert.ok(app)
  /** @type {Map<string, ts.Node>} */
  const helpers = new Map()
  for (const node of source.statements) {
    if (ts.isFunctionDeclaration(node) && node.name && node.body) helpers.set(node.name.text, node.body)
    if (!ts.isVariableStatement(node)) continue
    for (const declaration of node.declarationList.declarations) {
      if (ts.isIdentifier(declaration.name) && declaration.initializer) {
        helpers.set(declaration.name.text, declaration.initializer)
      }
    }
  }

  /** @type {Set<string>} */
  const names = new Set()
  /** @type {Set<ts.Node>} */
  const visited = new Set()
  /** @type {Set<string>} */
  const runActions = new Set()
  /** @type {Map<string, string>} */
  const runTemplates = new Map()

  /** @param {ts.Node} node */
  function visit(node) {
    if (visited.has(node) || ts.isTypeNode(node)) return
    visited.add(node)
    if (ts.isStringLiteral(node) && node.text.startsWith('storyforge_')) names.add(node.text)
    if (ts.isIdentifier(node)) {
      const helper = helpers.get(node.text)
      if (helper) visit(helper)
    }
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'isWorldOriginRunCommand') {
      const action = node.arguments[1]
      if (action && ts.isStringLiteral(action)) runActions.add(action.text)
    }
    if (ts.isTemplateExpression(node) && node.head.text.startsWith('storyforge_') && node.templateSpans.length === 1) {
      const span = node.templateSpans[0]
      if (ts.isIdentifier(span.expression) && span.expression.text === 'action') runTemplates.set(node.head.text, span.literal.text)
    }
    node.forEachChild(visit)
  }

  const routes = app.members.filter(ts.isMethodDeclaration)
  for (const entry of ['dispatch', 'approve', 'execute']) {
    const method = routes.find(({ name }) => ts.isIdentifier(name) && name.text === entry)
    assert.ok(method?.body, `Missing MCP application entry: ${entry}`)
    visit(method.body)
  }
  // History and power share native handlers with exact, templated tool names.
  for (const [prefix, suffix] of runTemplates) {
    for (const action of runActions) names.add(prefix + action + suffix)
  }
  return names
}

test('each discoverable fixed tool has an argument type and an application command route', () => {
  // A tool offered only without a product on a mandatory workspace grant is unreachable.
  const projects = ['independent.longform', 'independent.shortform', 'independent.screenplay', 'independent.comic',
    'independent.motion-drama', 'world-engine', 'upper.ttrpg', 'upper.character-interaction', 'upper.ai-town', 'upper.avg']
  const names = new Set(MCP_GRANT_SCOPES.flatMap(scope => {
    const products = scope === 'workspace-ttrpg-online' ? ['upper.ttrpg'] : scope.startsWith('workspace-') ? projects
      : scope === 'community-lfg-account' ? ['platform.marketplace', 'upper.ttrpg']
        : scope === 'community-lfg-discovery' || scope === 'community-creator' ? ['platform.marketplace'] : [undefined]
    return products.flatMap(product => {
      const preview = (product === 'world-engine' || product === 'independent.longform') && (scope === 'workspace-read' || scope === 'workspace-author')
      const visible = listMcpTools(scope, product, preview).map(tool => tool.name)
      assert.ok(!visible.some(name => name.startsWith('storyforge_device_example_')))
      assert.equal(new Set(visible.map(name => ('storyforge__' + name).slice(0, 64))).size, visible.length)
      return visible
    })
  }))
  const declaration = parseSource('./catalog.mjs').statements.filter(ts.isVariableStatement)
    .flatMap(statement => [...statement.declarationList.declarations])
    .find(({ name }) => ts.isIdentifier(name) && name.text === 'registry')
  assert.ok(declaration?.initializer && ts.isCallExpression(declaration.initializer))
  const registry = declaration.initializer.arguments[0]
  assert.ok(ts.isObjectLiteralExpression(registry))
  const registered = registry.properties.filter(ts.isPropertyAssignment)
    .map(({ name }) => ts.isIdentifier(name) || ts.isStringLiteral(name) ? name.text : '')
  assert.deepEqual([...names].sort(), registered.slice().sort(), 'Registered tools and discovery differ')
  assert.ok(registered.every(isProjectMcpTool))

  const types = parseSource('./catalog.d.mts').statements.filter(ts.isInterfaceDeclaration)
    .find(node => node.name.text === 'McpToolArguments')
  assert.ok(types)
  const typed = types.members.filter(ts.isPropertySignature)
    .map(({ name }) => ts.isIdentifier(name) || ts.isStringLiteral(name) ? name.text : '')
  assert.deepEqual(registered.sort(), typed.sort(), 'Fixed registry and McpToolArguments differ')

  // A command reference does not certify native behavior or every permission and lifecycle branch.
  const handled = executableToolNames()
  assert.deepEqual([...names].filter(name => !handled.has(name)), [], 'Fixed tools lack a command route')
})

test('project MCP scenarios use authored data and keep bundled packages out of the acceptance path', () => {
  const scenarios = readFileSync(new URL('../../tests/e2e/storyforge-mcp.spec.ts', import.meta.url), 'utf8')
  // A fresh project ID alone does not make an installed showcase an author fixture.
  assert.doesNotMatch(scenarios, /(?:src\/content\/|helpers\/(?:text-open-world-vnext-fixture|text-open-world-creator-release|sfqa105-creator-source-refs)\b)/)
  const names = listMcpTools('workspace-author', 'world-engine').map(tool => tool.name)
  for (const suffix of ['creator_quality', 'creator_media_stage', 'creator_publish', 'creator_edit_target', 'player_saves', 'player_migration_preview']) {
    assert.ok(names.includes('storyforge_open_world_' + suffix), suffix)
  }
})

test('chat history edits require the author grant and disallow replacement text on a continuation', () => {
  const read = ['message_plan', 'edit_run_get', 'edit_run_read']
  const write = ['message_change', 'edit_apply', 'edit_run_decide']
  for (const product of ['upper.character-interaction', 'world-engine', 'upper.ai-town', 'independent.longform']) {
    const supported = product === 'upper.character-interaction' || product === 'world-engine'
    for (const grant of ['workspace-author', 'workspace-read']) {
      const names = new Set(listMcpTools(grant, product).map(t => t.name))
      for (const key of [...read, ...write]) {
        assert.equal(names.has('storyforge_chat_player_' + key), supported && (read.includes(key) || grant === 'workspace-author'))
      }
    }
  }
  const parse = action => parseMcpTool('workspace-author', 'storyforge_chat_player_message_change', { requestKey: 'protected-continuation',
    sessionId: 1, baseSequence: 2, baseStateHash: 'a'.repeat(64), planHash: 'b'.repeat(64), action }, 'upper.character-interaction')
  const action = { kind: 'continue', messageId: 'message:original' }
  assert.equal(parse(action).ok, true)
  assert.equal(parse({ ...action, text: 'override' }).state, 'invalid_input')
})

test('native visual revision, evidence and chat inspection keep their exact grants', () => {
  const reads = ['avg_revision_read', 'avg_revision_get', 'avg_authoring_reference_read', 'avg_authoring_reference_list', 'avg_authoring_visual_history_read',
    'chat_player_run_progress', 'chat_player_narrative_context_read', 'chat_player_narrative_context_list', 'open_world_creator_tracks', 'open_world_creator_tracks_read']
  for (const product of ['upper.avg', 'world-engine', 'independent.longform', 'independent.shortform', 'upper.character-interaction', 'upper.ai-town']) {
    const reader = new Set(listMcpTools('workspace-read', product).map(t => t.name))
    const author = new Set(listMcpTools('workspace-author', product).map(t => t.name))
    const legacy = ['upper.avg', 'world-engine', 'independent.longform', 'independent.shortform'].includes(product)
    for (const name of reads) {
      const present = name.startsWith('avg_revision_') ? legacy : name.startsWith('avg_') ? product === 'upper.avg'
        : name.startsWith('chat_') ? ['world-engine', 'upper.character-interaction'].includes(product) : reader.has('storyforge_open_world_creator_build_evidence')
      assert.equal(reader.has('storyforge_' + name), present, product + ' ' + name)
      assert.equal(author.has('storyforge_' + name), present)
    }
    for (const name of ['avg_revision_save', 'avg_revision_prepare', 'avg_authoring_visual_plan_change']) {
      assert.equal(reader.has('storyforge_' + name), false)
      assert.equal(author.has('storyforge_' + name), name.startsWith('avg_revision') ? legacy : product === 'upper.avg')
    }
  }
  const save = change => parseMcpTool('workspace-author', 'storyforge_avg_revision_save',
    { requestKey: 'check-avg-untrusted-editor', expectedRevision: 'a'.repeat(64), productionId: 1, change }, 'upper.avg')
  assert.equal(save({ beats: [] }).ok, true)
  assert.equal(save({ sourceWorld: {}, beats: [] }).ok, false)
  assert.equal(save({ assets: [{ assetKey: 'abc', assetHash: 'b'.repeat(64), altText: '', characterTag: '', license: 'forged' }] }).ok, false)
})

test('a historical novel can inspect its own open world records without a production or gameplay grant', () => {
  for (const product of ['independent.longform', 'independent.shortform']) {
    const author = listMcpTools('workspace-author', product).filter(t => t.name.startsWith('storyforge_open_world_'))
    const viewer = listMcpTools('workspace-read', product).filter(t => t.name.startsWith('storyforge_open_world_'))
    assert.deepEqual(author, viewer)
    assert.ok(author.every(t => t.annotations.readOnlyHint))
    for (const suffix of ['creator_build_evidence', 'creator_task_evidence_read', 'creator_tracks', 'creator_edit_state', 'player_archive_read']) {
      assert.ok(author.some(t => t.name === 'storyforge_open_world_' + suffix), suffix)
    }
    for (const suffix of ['creator_start', 'creator_run', 'creator_edit_control', 'creator_edit_generate', 'creator_quality_change',
      'creator_publish', 'creator_visual_confirm', 'player_fork', 'player_action', 'player_model_start']) {
      assert.equal(parseMcpTool('workspace-author', 'storyforge_open_world_' + suffix, {}, product).state, 'not_available')
    }
  }
})

test('existing tabletop productions can recover originals and edit drafts in the owning World or tabletop workspace', () => {
  const reads = ['original_options', 'original_query', 'original_read', 'revision_options', 'revision_source', 'revision_preview']
  const writes = ['original_retain', 'original_book', 'revision_apply']
  for (const product of ['world-engine', 'upper.ttrpg', 'independent.longform', 'upper.avg', 'upper.character-interaction']) {
    for (const grant of ['workspace-read', 'workspace-author', 'workspace-lifecycle']) {
      const names = new Set(listMcpTools(grant, product).map(tool => tool.name))
      for (const action of [...reads, ...writes]) {
        const allowed = ['world-engine', 'upper.ttrpg'].includes(product)
          && (grant === 'workspace-author' || (grant === 'workspace-read' && reads.includes(action)))
        assert.equal(names.has('storyforge_ttrpg_production_' + action), allowed, [product, grant, action].join(' '))
      }
      if (product === 'world-engine') assert.ok(!names.has('storyforge_ttrpg_authoring_save'))
    }
  }
})

test('review, planning and diagnostics keep the native author and project boundaries', () => {
  const chapterTools = ['work_outline_review', 'work_chapter_organization_selection_save']
  const avgRead = ['avg_authoring_consult_get', 'avg_authoring_consult_read']
  const avgWrite = ['avg_authoring_consult_generate', 'avg_authoring_consult_adopt', 'avg_authoring_consult_archive', 'avg_authoring_image_draft']
  for (const product of ['independent.longform', 'world-engine', 'independent.shortform', 'upper.avg', 'upper.ttrpg', 'upper.ai-town']) {
    for (const grant of ['workspace-read', 'workspace-author', 'workspace-lifecycle']) {
      const names = new Set(listMcpTools(grant, product).map(tool => tool.name))
      const canWrite = grant === 'workspace-author'
      const canRead = canWrite || grant === 'workspace-read'
      for (const name of chapterTools) assert.equal(names.has('storyforge_' + name), canWrite && ['independent.longform', 'world-engine'].includes(product))
      for (const name of avgRead) assert.equal(names.has('storyforge_' + name), canRead && product === 'upper.avg')
      for (const name of avgWrite) assert.equal(names.has('storyforge_' + name), canWrite && product === 'upper.avg')
      for (const name of ['ttrpg_production_diagnostics', 'ttrpg_production_diagnostics_read']) {
        assert.equal(names.has('storyforge_' + name), canRead && ['upper.ttrpg', 'world-engine'].includes(product))
      }
    }
  }
  const request = { requestKey: 'author-image-draft', expectedRevision: 'a'.repeat(64), change: { kind: 'family', plan: {} } }
  assert.equal(parseMcpTool('workspace-author', 'storyforge_avg_authoring_image_draft', request, 'upper.avg').ok, true)
  const forged = { ...request, change: { ...request.change, approval: { providerInputAllowed: true, derivativeUseAllowed: true } } }
  assert.equal(parseMcpTool('workspace-author', 'storyforge_avg_authoring_image_draft', forged, 'upper.avg').ok, false)
})

test('saved chat evidence requires exact production and plan identities in the author Work', () => {
  const name = 'storyforge_chat_author_consultation_evidence_read'
  const args = { requestKey: 'chat-evidence', productionId: 7, expectedStateRevision: 0, briefRevision: 1,
    briefHash: 'a'.repeat(64), sourcePlanHash: 'b'.repeat(64) }
  for (const grant of MCP_GRANT_SCOPES) {
    const allowed = ['workspace-read', 'workspace-author'].includes(grant)
    assert.equal(parseMcpTool(grant, name, args, 'upper.character-interaction').ok, allowed)
    assert.equal(parseMcpTool(grant, name, args, 'world-engine').ok, false)
    assert.equal(parseMcpTool(grant, name, args, 'upper.ai-town').ok, false)
  }
  for (const key of Object.keys(args)) {
    assert.equal(parseMcpTool('workspace-read', name, { ...args, [key]: undefined }, 'upper.character-interaction').ok, false)
  }
  assert.equal(parseMcpTool('workspace-author', name, { ...args, runId: 123 }, 'upper.character-interaction').ok, false)
})

test('version actions are offered only in their native project types', () => {
  const independent = ['independent.longform', 'independent.shortform', 'independent.screenplay',
    'independent.comic', 'independent.motion-drama']
  /** @param {string} name */
  const worldVersion = name => name.startsWith('storyforge_world_release_') || name.startsWith('storyforge_world_source_')
  /** @param {string} name */
  const workVersion = name => name.startsWith('storyforge_work_release_')
  for (const scope of ['workspace-read', 'workspace-author']) {
    const full = listMcpTools(scope).map(tool => tool.name)
    const world = listMcpTools(scope, 'world-engine').map(tool => tool.name)
    assert.deepEqual(world.filter(worldVersion), full.filter(worldVersion))
    assert.ok(world.some(worldVersion))
    assert.ok(!world.some(workVersion))
    assert.equal(parseMcpTool(scope, 'storyforge_work_release_list', {}, 'world-engine').ok, false)
    for (const product of independent) {
      const works = listMcpTools(scope, product).map(tool => tool.name)
      assert.deepEqual(works.filter(workVersion), full.filter(workVersion), product)
      assert.ok(works.some(workVersion))
      assert.ok(!works.some(worldVersion), product)
      assert.equal(parseMcpTool(scope, 'storyforge_world_release_list', {}, product).ok, false, product)
      assert.equal(parseMcpTool(scope, 'storyforge_world_source_list', {}, product).ok, false, product)
    }
  }
  assert.equal(parseMcpTool('workspace-read', 'storyforge_world_release_list', {}, 'world-engine').ok, true)
  assert.equal(parseMcpTool('workspace-read', 'storyforge_work_release_list', {}, 'independent.longform').ok, true)
})

test('work annotations require the native preview and a compatible project grant', () => {
  const name = 'storyforge_work_annotation_generate'
  const args = { requestKey: 'native-annotation', targetKey: 'a', entryKeys: ['a'], instruction: '核对' }
  for (const product of ['independent.longform', 'independent.shortform', 'world-engine', undefined]) {
    for (const preview of [false, true]) {
      const allowed = preview && (product === 'independent.longform' || product === 'world-engine')
      assert.equal(parseMcpTool('workspace-author', name, args, product, preview).ok, allowed)
      assert.equal(parseMcpTool('workspace-read', name, args, product, preview).ok, false)
      assert.equal(listMcpTools('workspace-read', product, preview).some(row => row.name === 'storyforge_work_annotation_get'), allowed)
    }
  }
})

test('narrative compilation requires an independent World preview grant', () => {
  const prefix = 'storyforge_world_narrative_compile_'
  const actions = { preview: {}, list: {}, get: { runId: 1 }, read: { requestKey: 'compilation-read', runId: 1,
    part: { kind: 'update', hash: 'a'.repeat(64) } }, start: { requestKey: 'start-compilation', expectedInputHash: 'b'.repeat(64) },
  control: { requestKey: 'resume-compilation', runId: 1, expectedLastSequence: 5, expectedInputHash: 'c'.repeat(64), action: 'resume' },
  seal: { requestKey: 'seal-compilation', runId: 1, expectedLastSequence: 11, expectedReceiptHash: 'd'.repeat(64), label: '本机修订' } }
  for (const product of ['world-engine', 'independent.longform', 'independent.shortform', undefined]) {
    for (const scope of MCP_GRANT_SCOPES) {
      for (const preview of [false, true]) {
        const names = listMcpTools(scope, product, preview).map(item => item.name)
        for (const [name, args] of Object.entries(actions)) {
          const allowed = preview && product === 'world-engine' && (scope === 'workspace-author'
            || scope === 'workspace-read' && ['preview', 'list', 'get', 'read'].includes(name))
          assert.equal(names.includes(prefix + name), allowed)
          assert.equal(parseMcpTool(scope, prefix + name, args, product, preview).ok, allowed)
        }
      }
    }
  }
})

test('narrative World projection tools are only available with an independent World preview grant', () => {
  const input = { requestKey: 'query-frozen-world', releaseId: 2, releaseHash: 'a'.repeat(64), projection: { kind: 'canon' } }
  const tools = {
    storyforge_world_narrative_query_options: input,
    storyforge_world_narrative_query: { ...input, filters: { time: { axis: 'valid', timelineKey: 'postal-days', tick: '0' } } },
    storyforge_world_narrative_query_read: { ...input, scopeFingerprint: 'b'.repeat(64), semanticId: 'entity:origin', revisionHash: 'c'.repeat(64) },
  }
  for (const product of ['world-engine', 'independent.longform', 'independent.shortform', 'upper.character-interaction', undefined]) {
    for (const scope of MCP_GRANT_SCOPES) {
      for (const preview of [false, true]) {
        const names = listMcpTools(scope, product, preview).map(item => item.name)
        const allowed = preview && product === 'world-engine' && (scope === 'workspace-author' || scope === 'workspace-read')
        for (const [name, args] of Object.entries(tools)) {
          assert.equal(names.includes(name), allowed)
          assert.equal(parseMcpTool(scope, name, args, product, preview).ok, allowed)
        }
      }
    }
  }
  const options = 'storyforge_world_narrative_query_options'
  assert.equal(parseMcpTool('workspace-read', options, { ...input, projection: { kind: 'character', characterKey: 'actor' } }, 'world-engine', true).ok, false)
  assert.equal(parseMcpTool('workspace-read', options, { ...input, projection: { kind: 'character', characterKey: 'actor',
    timelineKey: 'postal-days', tick: '-0' } }, 'world-engine', true).ok, false)
})

test('chapter editor mode and position operations follow the native author scopes', () => {
  const modeChange = 'storyforge_work_editor_mode_change'
  const insertText = 'storyforge_work_editor_insert_text'
  const positionChange = 'storyforge_work_editor_position_change'
  const contextRead = 'storyforge_work_editor_context_read'
  const perspectiveGet = 'storyforge_work_chapter_perspective_get'
  const perspectiveChange = 'storyforge_work_chapter_perspective_change'
  const target = { requestKey: 'editor-test', chapterId: 1, expectedEditorRevision: 'a'.repeat(64) }
  const novelEditors = ['independent.longform', 'independent.shortform', 'world-engine']
  const projectTypes = [...novelEditors,
    'independent.screenplay', 'independent.comic', 'independent.motion-drama']
  for (const product of projectTypes) {
    for (const scope of MCP_GRANT_SCOPES) {
      const author = scope === 'workspace-author'
      const tools = listMcpTools(scope, product)
      const modeAllowed = author && product === 'independent.longform'
      const insertionAllowed = author && novelEditors.includes(product)
      const contextAllowed = ['workspace-read', 'workspace-author'].includes(scope) && novelEditors.includes(product)
      const nativePerspective = product === 'independent.longform' || product === 'world-engine'
      const perspectiveReadAllowed = nativePerspective && ['workspace-read', 'workspace-author'].includes(scope)
      const perspectiveWriteAllowed = nativePerspective && author
      assert.equal(tools.some(tool => tool.name === modeChange), modeAllowed, product + ' ' + scope)
      assert.equal(tools.some(tool => tool.name === insertText), insertionAllowed, product + ' ' + scope)
      assert.equal(tools.some(tool => tool.name === positionChange), insertionAllowed, product + ' ' + scope)
      assert.equal(tools.some(tool => tool.name === contextRead), contextAllowed, product + ' ' + scope)
      assert.equal(tools.some(tool => tool.name === perspectiveGet), perspectiveReadAllowed, product + ' ' + scope)
      assert.equal(tools.some(tool => tool.name === perspectiveChange), perspectiveWriteAllowed, product + ' ' + scope)
      assert.equal(parseMcpTool(scope, modeChange, { ...target, mode: 'source' }, product).ok, modeAllowed)
      assert.equal(parseMcpTool(scope, insertText, { ...target, text: '正文' }, product).ok, insertionAllowed)
      assert.equal(parseMcpTool(scope, positionChange, { ...target, target: {
        kind: 'quote', text: '正文', occurrence: 2, placement: 'after',
      } }, product).ok, insertionAllowed)
      assert.equal(parseMcpTool(scope, contextRead, { ...target, operation: 'review' }, product).ok, contextAllowed)
      assert.equal(parseMcpTool(scope, perspectiveGet, { chapterId: 1 }, product).ok, perspectiveReadAllowed)
      assert.equal(parseMcpTool(scope, perspectiveChange, { requestKey: target.requestKey, chapterId: 1,
        expectedRevision: target.expectedEditorRevision, characterId: null }, product).ok, perspectiveWriteAllowed)
    }
  }
  assert.equal(parseMcpTool('workspace-author', positionChange,
    { ...target, target: { kind: 'quote', text: '正文', occurrence: 0, placement: 'select' } }, 'independent.longform').ok, false)
  assert.equal(parseMcpTool('workspace-read', contextRead,
    { ...target, operation: 'revise' }, 'independent.longform').ok, false)
})

test('the five-stage outline workshop follows the mounted narrative project grants', () => {
  const prefix = 'storyforge_work_scene_outline_workshop_'
  const native = ['independent.longform', 'world-engine']
  const target = { requestKey: 'workshop-test', nodeId: 1, expectedRevision: 'a'.repeat(64) }
  for (const product of [...native, 'independent.shortform', 'independent.screenplay', 'independent.comic', 'independent.motion-drama']) {
    for (const scope of MCP_GRANT_SCOPES) {
      const read = native.includes(product) && ['workspace-read', 'workspace-author'].includes(scope)
      const write = native.includes(product) && scope === 'workspace-author'
      assert.equal(parseMcpTool(scope, prefix + 'get', { nodeId: 1 }, product).ok, read)
      assert.equal(parseMcpTool(scope, prefix + 'read', { ...target, part: { kind: 'attempt', hash: 'b'.repeat(64) } }, product).ok, read)
      assert.equal(parseMcpTool(scope, prefix + 'generate', target, product).ok, write)
      assert.equal(parseMcpTool(scope, prefix + 'change', { ...target, change: { kind: 'confirm-step' } }, product).ok, write)
    }
  }
})

test('chapter storyline mapping follows only the native narrative project grants', () => {
  const prefix = 'storyforge_work_storyline_progress_'
  const products = ['independent.longform', 'world-engine', 'independent.shortform', 'independent.screenplay',
    'independent.comic', 'independent.motion-drama', 'upper.ttrpg', 'upper.character-chat', 'upper.ai-town',
    'upper.text-adventure', 'upper.avg', 'upper.text-open-world']
  const hash = 'a'.repeat(64)
  for (const product of products) {
    for (const scope of MCP_GRANT_SCOPES) {
      const native = product === 'independent.longform' || product === 'world-engine'
      const author = native && scope === 'workspace-author'
      const read = author || native && scope === 'workspace-read'
      const names = listMcpTools(scope, product).filter(tool => tool.name.startsWith(prefix))
      assert.equal(names.length, author ? 5 : read ? 3 : 0, product + ' ' + scope)
      assert.equal(parseMcpTool(scope, prefix + 'source', { chapterId: 1 }, product).ok, read)
      assert.equal(parseMcpTool(scope, prefix + 'start', { requestKey: 'storyline-scope-test',
        chapterId: 1, expectedRevision: hash }, product).ok, author)
      assert.equal(parseMcpTool(scope, prefix + 'change', { requestKey: 'storyline-scope-test',
        runId: 1, expectedLastSequence: 1, candidateHash: hash, change: { kind: 'adopt' } }, product).ok, author)
    }
  }
})

test('after-chapter settings and author skips are scoped to the native narrative projects', () => {
  const get = 'storyforge_work_chapter_after_settings_get'
  const change = 'storyforge_work_chapter_after_settings_change'
  const skip = 'storyforge_work_chapter_after_skip'
  const adopt = 'storyforge_work_chapter_organization_adopt'
  const focusGet = 'storyforge_work_chapter_organization_focus_get'
  const focusChange = 'storyforge_work_chapter_organization_focus_change'
  const request = {
    requestKey: 'after-settings-test', expectedRevision: 'a'.repeat(64),
    settings: { version: 1, policy: 'auto-with-budget', taskTypes: ['consistency'],
      budget: { maxModelCalls: 2, maxInputTokens: 48_000, maxOutputTokens: 16_000, maxCostUsd: 0, allowUnknownCost: false } },
  }
  const nativeProjects = ['independent.longform', 'world-engine']
  const skipRequest = { requestKey: 'after-skip-test', chapterId: 1, parentRunId: 2, childRunId: 3,
    expectedLastSequence: 5, parentReceiptHash: 'a'.repeat(64) }
  for (const product of [...nativeProjects, 'independent.shortform', 'independent.screenplay', 'independent.comic', 'independent.motion-drama']) {
    for (const grant of MCP_GRANT_SCOPES) {
      const readAllowed = nativeProjects.includes(product) && ['workspace-read', 'workspace-author'].includes(grant)
      const writeAllowed = nativeProjects.includes(product) && grant === 'workspace-author'
      const names = listMcpTools(grant, product).map(tool => tool.name)
      assert.equal(names.includes(get), readAllowed)
      assert.equal(names.includes(change), writeAllowed)
      assert.equal(names.includes(skip), writeAllowed)
      assert.equal(names.includes('storyforge_work_chapter_organization_status'), readAllowed)
      assert.equal(names.includes('storyforge_work_chapter_organization_read'), readAllowed)
      assert.equal(names.includes('storyforge_work_chapter_organization_start'), writeAllowed)
      assert.equal(names.includes(adopt), writeAllowed)
      assert.equal(names.includes(focusGet), readAllowed)
      assert.equal(names.includes(focusChange), writeAllowed)
      assert.equal(parseMcpTool(grant, focusGet, { chapterId: 1 }, product).ok, readAllowed)
      assert.equal(parseMcpTool(grant, focusChange, { requestKey: 'chapter-focus-test', chapterId: 1, cardId: 2,
        expectedRevision: 'a'.repeat(64), selected: true }, product).ok, writeAllowed)
      assert.equal(parseMcpTool(grant, adopt, {
        requestKey: 'native-organization-adopt', chapterId: 1, runId: 2, expectedLastSequence: 3,
        candidateHash: 'a'.repeat(64), decision: { kind: 'adopt', selection: { storyEvents: [0] } },
      }, product).ok, writeAllowed)
      assert.equal(parseMcpTool(grant, get, {}, product).ok, readAllowed)
      assert.equal(parseMcpTool(grant, change, request, product).ok, writeAllowed)
      assert.equal(parseMcpTool(grant, skip, skipRequest, product).ok, writeAllowed)
      assert.equal(parseMcpTool(grant, 'storyforge_work_chapter_organization_start', {
        requestKey: 'native-organization-test', chapterId: 1, expectedRevision: 'a'.repeat(64), mode: 'run',
      }, product).ok, writeAllowed)
    }
  }
  assert.equal(parseMcpTool('workspace-author', change, { ...request, workId: 7 }, 'world-engine').ok, false)
  assert.equal(parseMcpTool('workspace-author', change, { ...request,
    settings: { ...request.settings, budget: { ...request.settings.budget, maxCostUsd: -1 } },
  }, 'world-engine').ok, false)
})

test('world group suggestions and expansion follow the native project author scopes', () => {
  const nativeProjects = ['independent.longform', 'world-engine']
  const readTools = ['source', 'status', 'read'].map(action => 'storyforge_world_structure_generation_' + action)
  const writeTools = ['start', 'change'].map(action => 'storyforge_world_structure_generation_' + action)
  for (const product of [...nativeProjects, 'independent.shortform', 'independent.screenplay', 'independent.comic', 'independent.motion-drama']) {
    for (const grant of MCP_GRANT_SCOPES) {
      const readAllowed = nativeProjects.includes(product) && ['workspace-read', 'workspace-author'].includes(grant)
      const writeAllowed = nativeProjects.includes(product) && grant === 'workspace-author'
      const names = new Set(listMcpTools(grant, product).map(tool => tool.name))
      for (const name of readTools) assert.equal(names.has(name), readAllowed, name)
      for (const name of writeTools) assert.equal(names.has(name), writeAllowed, name)
      assert.equal(parseMcpTool(grant, readTools[1], { target: { kind: 'expand', worldGroupId: 2 } }, product).ok, readAllowed)
      assert.equal(parseMcpTool(grant, writeTools[1], { requestKey: 'world-suggestions-review', runId: 2, expectedLastSequence: 7,
        change: { kind: 'resume-adoption', candidateHash: 'a'.repeat(64) } }, product).ok, writeAllowed)
    }
  }
})

test('the mounted map can be inspected and exported by its two project scopes, with changes reserved for authors', () => {
  const status = 'storyforge_world_map_view_status'
  const change = 'storyforge_world_map_view_change'
  const exportPng = 'storyforge_world_map_view_export_png'
  const version = { requestKey: 'map-view-test', worldNodeId: 1, expectedViewRevision: 'a'.repeat(64) }
  for (const product of ['independent.longform', 'world-engine', 'independent.shortform', 'independent.screenplay', 'independent.comic', 'independent.motion-drama']) {
    const hasMap = product === 'independent.longform' || product === 'world-engine'
    for (const grant of MCP_GRANT_SCOPES) {
      const canRead = hasMap && (grant === 'workspace-read' || grant === 'workspace-author')
      const canChange = hasMap && grant === 'workspace-author'
      const tools = listMcpTools(grant, product).map(tool => tool.name)
      assert.equal(tools.includes(status), canRead, product + ' ' + grant)
      assert.equal(tools.includes(exportPng), canRead, product + ' ' + grant)
      assert.equal(tools.includes('storyforge_world_map_view_offshore_read'), canRead, product + ' ' + grant)
      assert.equal(tools.includes(change), canChange, product + ' ' + grant)
      assert.equal(parseMcpTool(grant, change, { ...version, change: { action: 'atlas-text-scale', scale: 1.3 } }, product).ok, canChange)
      assert.equal(parseMcpTool(grant, change, { ...version,
        change: { action: 'zoom-at', direction: 'in', anchorX: 1, anchorY: 0 },
      }, product).ok, canChange)
      assert.equal(parseMcpTool(grant, exportPng, { requestKey: version.requestKey, worldNodeId: version.worldNodeId,
        expectedExportRevision: version.expectedViewRevision }, product).ok, canRead)
      assert.equal(parseMcpTool(grant, 'storyforge_world_map_view_offshore_read', {
        requestKey: version.requestKey, worldNodeId: version.worldNodeId, expectedOffshoreRevision: version.expectedViewRevision,
      }, product).ok, canRead)
    }
  }
  assert.equal(parseMcpTool('workspace-author', change,
    { ...version, change: { action: 'atlas-text-scale', scale: 1.35 } }, 'world-engine').ok, false)
  assert.equal(parseMcpTool('workspace-author', change, { ...version,
    change: { action: 'zoom-at', direction: 'out', anchorX: 0.5, anchorY: 1.01 },
  }, 'world-engine').ok, false)
})
