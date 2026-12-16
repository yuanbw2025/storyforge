import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import console from 'node:console'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { collectProjectCopyBindings } from './project-copy-bindings.mjs'
import { projectResourceRows } from './registered-project-copy.mjs'
import { messageParameters } from '../../src/i18n/message-contract.mjs'

/** @param {string} root */
export function storylineCopyResources(root) {
  const table = JSON.parse(fs.readFileSync(path.join(root, 'i18n/translations.json'), 'utf8'))
  const rows = new Map(projectResourceRows(table).map(row => [row.key, row])), entries = new Map()
  const scopes = {
    'src/lib/storyline/storyline-progress.ts': 'buildStorylineProgressPrompt',
    'src/lib/agent/storyline-progress-copilot.ts': ['buildMessages', 'candidateIssues'],
    'src/lib/agent/skill-registry.ts': 'buildAgentSkillInputGuidanceV1',
    'src/i18n/storyline-generation.ts': 'storylinePolicyInstructionV1',
  }
  for (const [file, scope] of Object.entries(scopes)) {
    const tree = ts.createSourceFile(file, fs.readFileSync(path.join(root, file), 'utf8'), ts.ScriptTarget.Latest, true)
    if (!('parseDiagnostics' in tree) || !Array.isArray(tree.parseDiagnostics) || tree.parseDiagnostics.length) throw Error('STORYLINE_SOURCE_SYNTAX:' + file)
    const names = Array.isArray(scope) ? scope : [scope]
    /** @type {ts.Block[]} */
    const bodies = []
    /** @param {ts.Node} node */
    function visit(node) {
      if (ts.isFunctionDeclaration(node) && node.name && names.includes(node.name.text) && node.body) bodies.push(node.body)
      ts.forEachChild(node, visit)
    }
    visit(tree)
    if (bodies.length !== names.length) throw Error('STORYLINE_SCOPE_MISSING:' + file)
    for (const binding of collectProjectCopyBindings(tree).filter(b => bodies.some(body => b.start >= body.pos && b.end <= body.end)
      && ['project-copy-format', 'project-copy-text'].includes(b.kind))) {
      const row = rows.get(binding.key)
      if (!row || row.row.slice(2).some(v => typeof v !== 'string' || !v.trim())
        || JSON.stringify(messageParameters(row.source).sort()) !== JSON.stringify(binding.parameterNames)) throw Error('STORYLINE_RESOURCE_INVALID:' + binding.key)
      const entry = { key: binding.key, parameters: binding.parameterNames,
        sourceHash: createHash('sha256').update(JSON.stringify(row.row[2])).digest('hex') }
      if (entries.has(entry.key) && JSON.stringify(entries.get(entry.key)) !== JSON.stringify(entry)) throw Error('STORYLINE_RESOURCE_CONFLICT')
      entries.set(entry.key, entry)
    }
  }
  return { scope: 'storyline-progress-instructions-v1', entries: [...entries.values()].sort((a, b) => a.key.localeCompare(b.key, 'en')) }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), target = path.join(root, 'src/i18n/storyline-copy-keys.json')
  const content = JSON.stringify(storylineCopyResources(root), null, 2) + '\n'
  if (process.argv[2] === '--write') fs.writeFileSync(target, content)
  else if (process.argv[2] !== '--check' || !fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== content) throw Error('STORYLINE_RESOURCE_SCOPE_OUTDATED')
  console.log('storyline instruction scope: ' + JSON.parse(content).entries.length + ' master-backed resources')
}
