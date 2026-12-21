import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { buildSync } from 'esbuild'
import ts from 'typescript'

const manifest = 'scripts/i18n/project-workflow-origins.mjs'
const runtime = 'src/i18n/builtin-workflows.ts'
const file = 'src/lib/ai/workflow-seeds.ts'
const locales = ['zh-CN', 'en', 'fr', 'de', 'it', 'es']
/** @param {string} value */
const hash = value => createHash('sha256').update(value).digest('hex')
/** @returns {never} */
function fail() { throw Error('I18N_WORKFLOW_SOURCE_MISMATCH') }

// Check actual consumers and source inputs independently of the generated table.
// A new reading path or a changed seed requires reviewing these pins again.
const pins = {
  "src/lib/ai/workflow-seeds.ts": "ddea9a0281bf8766c36617b9cb02a84200f6cea3ef34b32daa7c1b9e837b4a16",
  "src/i18n/builtin-workflows.ts": "abbb2493313274960d969afc542a1716e908ac0f569a476b85e5f2910c336c72",
  "src/lib/ai/builtin-workflow-content.ts": "369634550c871092bde4762473a855388ac1ff434ddd96c6240703110154e0d5",
  "src/lib/ai/builtin-workflow-signature.ts": "bf213b076cf8d65e1a1a6dd0ea86b33db729768e0428dc9a57bbf5715e44d09c",
  "src/i18n/workflow-contract.mjs": "56e3fec8f6ce189eaad122033ba8824934bbb3f87420bca6e12adffe8378257f",
  "src/stores/workflow.ts": "84a5efb4f81c633b9486469d9f444aa007ef0e67208d9d3d415b4d80ca284d53",
  "src/components/settings/prompt/WorkflowRunner.tsx": "3f65cf7dc1caafc378c94beb2d060004d685fd7ec4dcdbb89e7a4e2e167efcd2",
  "src/components/settings/prompt/PromptWorkflowsPanel.tsx": "8c7c806d95210369916932fc1120aeb09d53c8bba57bd7209ecb31af20df36c2",
  "src/lib/storyforge-mcp/prompt-workflows.ts": "d269df479021923203e52e4ba5e9fc6a7dbe515fa1b1e308ec8b3ba8cb818af4",
  "src/lib/storyforge-mcp/node-flows.ts": "fb83f8a7d9b06edfc349134f4420e12eeedf6da0670c6ce43cb3ac79bde334ea"
}

/** @typedef {{label: string; userHint?: string; stepId?: string; sourceStepId?: string}} Step */
/** @typedef {{name: string; description: string; steps: Step[]}} Text */
/** @typedef {Text & {assetId: string}} Seed */
/** @param {string} root @returns {Seed[][]} */
function render(root) {
  const bundle = buildSync({ absWorkingDir: root, bundle: true, write: false, platform: 'node', format: 'esm',
    logLevel: 'silent', stdin: { resolveDir: root, contents: `
      import { SYSTEM_WORKFLOW_SEEDS as seeds } from './src/lib/ai/workflow-seeds'
      import { prepareBuiltinWorkflowLocale, resolveBuiltinWorkflow } from './src/i18n/builtin-workflows'
      const views = []
      for (const locale of ${JSON.stringify(locales)}) {
        await prepareBuiltinWorkflowLocale(locale)
        views.push(seeds.map(seed => {
          const original = { ...seed, id: 1, createdAt: 0, updatedAt: 0 }
          const edited = { ...original, description: original.description + '!' }
          const custom = { ...original, scope: 'user' }
          if (resolveBuiltinWorkflow(custom, locale) !== custom || resolveBuiltinWorkflow(edited, locale) !== edited)
            throw Error('I18N_WORKFLOW_AUTHOR_OVERWRITE')
          return resolveBuiltinWorkflow(original, locale)
        }))
      }
      process.stdout.write(JSON.stringify(views))
    ` } })
  return JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-'], {
    cwd: root, input: bundle.outputFiles[0].text, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'],
  }))
}

/** @param {string} root
 * @param {readonly import('./project-canonical-source-bindings.mjs').CanonicalSourceFile[]} indexed */
export function reconcileWorkflowOrigins(root, indexed) {
  const selected = indexed.filter(row => row.path === file)
  /** @param {string} name */
  const read = name => fs.readFileSync(path.join(root, name), 'utf8')
  const manifestHash = hash(read(manifest))
  const reviewedConsumers = Object.entries(pins).map(([name, sha256]) => {
    if (hash(read(name)) !== sha256) fail()
    return { path: name, sha256 }
  })
  const proof = { manifest, manifestHash, reviewedConsumers, verifiedOrigins: 0, canonicalBindings: 0 }
  if (!selected.length) return proof
  if (selected.length !== 1 || selected[0].sha256 !== pins[file]) fail()
  /** @type {{ rows: import('./translation-table.mjs').TranslationRow[] }} */
  const table = JSON.parse(read('i18n/translations.json'))
  const rows = new Map(table.rows.filter(row => row[0] === 'workflows').map(row => [row[1], row]))
  const views = render(root)
  const tree = ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest, true)
  const roots = tree.statements.filter(ts.isVariableStatement).flatMap(s => [...s.declarationList.declarations])
    .filter(d => d.name.getText(tree) === 'SYSTEM_WORKFLOW_DRAFTS')
  const list = roots[0]?.initializer
  if (roots.length !== 1 || !list || !ts.isArrayLiteralExpression(list) || list.elements.length !== rows.size
      || views.length !== locales.length || views.some(v => v.length !== rows.size)) fail()
  /** @param {ts.Node} node @param {string} name */
  function field(node, name) {
    if (!ts.isObjectLiteralExpression(node)) fail()
    const matches = node.properties.filter(ts.isPropertyAssignment).filter(p => p.name.getText(tree) === name)
    if (matches.length > 1) fail()
    return matches[0]?.initializer
  }
  const consumed = new Set()
  const identities = new Set()
  list.elements.forEach((node, index) => {
    const id = field(node, 'assetId')
    if (!id || !ts.isStringLiteral(id) || identities.has(id.text)) fail()
    identities.add(id.text)
    const ref = '/' + id.text
    const row = rows.get(ref)
    const steps = field(node, 'steps')
    if (!row || !steps || !ts.isArrayLiteralExpression(steps)) fail()
    const resources = /** @type {Text[]} */ (row.slice(2))
    for (const [i, lang] of locales.entries()) {
      const view = views[i][index], expected = resources[i]
      if (view.assetId !== id.text || view.name !== expected.name || view.description !== expected.description
        || view.steps.length !== steps.elements.length || view.steps.length !== expected.steps.length) fail()
      for (const [j, step] of view.steps.entries()) {
        const target = expected.steps[j]
        if (step.label !== target.label || step.userHint !== target.userHint
          || step.stepId !== views[0][index].steps[j].stepId || lang !== 'zh-CN' && step.stepId !== target.sourceStepId) fail()
      }
    }
    /** @param {ts.Node | undefined} literal @param {(string | undefined)[]} values */
    function bind(literal, values) {
      if (!literal && values.every(v => v === undefined)) return
      if (!literal || !ts.isStringLiteralLike(literal) || literal.text !== values[0]
        || values.some(v => typeof v !== 'string' || !v.trim())) fail()
      const found = selected[0].occurrences?.filter(o => o.start === literal.getStart(tree) && o.end === literal.end)
      if (found?.length !== 1) fail()
      const o = found[0]
      const existing = o.canonicalProjection
      if (o.textHash !== hash(literal.text) || !o.references?.some(([catalog, key]) => catalog === 'workflows' && key === ref)
        || consumed.has(o) || !(o.binding === 'requires-review' && !existing
        || o.binding === 'bound-native-metadata-projection' && existing?.manifest === manifest && existing.manifestHash === manifestHash
          && existing.runtime === runtime && existing.profile === 'workflowOrigins'
          && JSON.stringify(o.references) === JSON.stringify([['workflows', ref]]))) fail()
      consumed.add(o)
      const flat = o.references?.find(([catalog]) => catalog === 'domain:project-source')
      if (flat && !o.lookupKey) o.lookupKey = flat[1]
      o.binding = 'bound-native-metadata-projection'
      o.references = [['workflows', ref]]
      o.canonicalProjection = { manifest, manifestHash, runtime, profile: 'workflowOrigins', role: 'canonical-native-presentation' }
    }
    bind(field(node, 'name'), resources.map(r => r.name))
    bind(field(node, 'description'), resources.map(r => r.description))
    steps.elements.forEach((step, j) => {
      bind(field(step, 'label'), resources.map(r => r.steps[j].label))
      bind(field(step, 'userHint'), resources.map(r => r.steps[j].userHint))
    })
  })
  if (consumed.size !== 26) fail()
  return { ...proof, verifiedOrigins: consumed.size, canonicalBindings: consumed.size }
}
