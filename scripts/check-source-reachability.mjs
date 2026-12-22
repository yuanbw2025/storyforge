import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'

const root = process.cwd()
const configPath = path.join(root, 'tsconfig.json')
const configFile = ts.readConfigFile(configPath, ts.sys.readFile)

if (configFile.error) {
  throw new Error(ts.flattenDiagnosticMessageText(configFile.error.messageText, '\n'))
}

const config = ts.parseJsonConfigFileContent(configFile.config, ts.sys, root)
const sourceFiles = new Set(
  config.fileNames
    .filter(file => /\.(ts|tsx)$/.test(file) && !file.endsWith('.d.ts'))
    .map(file => path.resolve(file)),
)

const entrypoints = [
  'src/main.tsx',
  // Showcase HTML alone selects this entry to isolate stores before loading the app.
  'src/entry.ts',
  // Inlined into the app HTML before the external module can fail.
  'src/entry-fallback.ts',
  // Independent static game entry loads only its frozen package and canonical player.
  'src/adventure-web-entry.ts',
  // Product-approved i18n scaffold: retained until the English milestone is decided.
  'src/i18n/index.ts',
  // The independent player's Vite alias selects its host instead of the application host.
  'src/i18n/project-copy-player-host.ts',
  // Locale and language-quality compatibility exports are consumed independently of the application router.
  'src/i18n/locales/en.ts',
  'src/i18n/locales/zh-CN.ts',
  'src/lib/adventure/language-quality.ts',
  // AGENT-1 Phase 27.1-a/b is a headless public boundary for tools and the read-only AgentRunner.
  // Keep it independently testable without eagerly bundling the future copilot into the current UI.
  'src/lib/agent/index.ts',
  // 064 F0 is a headless target-conflict contract; durable/UI admission joins in a later slice.
  'src/lib/agent/candidate-target-scope.ts',
  // 037-PROTO retains this independently tested HTML editing boundary for the
  // private editor preview. It has no production mount or persistence authority.
  'src/lib/editor/authoring-rich-text-session.ts',
  // 061-A0 exposes pure portable-root/review parsing for backup tooling. Restore
  // and UI integration remain gated; declaring this API does not enable either.
  'src/lib/export/workspace-backup-root.ts',
  // 035 independently reviewed Work-cover foundation: upload decoding, atomic
  // Blob/Asset persistence and Draft CAS. Remove after the card input is wired.
  'src/lib/work-cover/assets.ts',
  // CTXG Phase 1A is a headless public Context Gateway/evidence boundary until formal Skills switch in CTXG-7.
  'src/lib/context-gateway/index.ts',
  // Neutral world-to-product source contracts are a headless architecture API.
  'src/lib/product/source.ts',
  // AVG-04B exposes pure sound preparation for headless creator tooling.
  // Real provider/Harness/adoption remains gated until the product slice joins.
  'src/lib/avg/sound-production.ts',
  // Fixed dedicated PCM Worker bootstrap, never imported into the main window.
  'src/lib/avg/audio-gain.worker.ts',
  'src/lib/avg/audio-dsp-compute-v2.worker.ts',
  'src/lib/avg/audio-dsp-verify-v2.worker.ts',
  // NW-1A is a headless identity/time/codec contract. Domain projection and
  // release/Gateway activation follow in NW-1B/2A/2B; no author UI is exposed.
  'src/lib/world-engine/narrative-ir.ts',
  // NW-1B: reviewed domain projection/confirmation are headless, with author UI
  // and durable candidate integration reserved for NW-1C.
  'src/lib/world-engine/narrative-domain-authoring.ts',
  'src/lib/world-engine/narrative-domain-projection.ts',
  // NW-2A: versioned offline content/index codec. Persistence and author UI
  // remain gated until the complete revision/package lifecycle is integrated.
  'src/lib/world-engine/narrative-release-v4.ts',
  // Vite loads this dedicated compiler through new Worker(new URL(...)); it is
  // a separate module graph, not a main-thread TypeScript import.
  'src/lib/world-engine/narrative-release.worker.ts',
  // Text-open-world owns this headless durable expression Harness. It is an
  // internal capability boundary, never a product route or session identity.
  'src/lib/open-world/evolution-harness.ts',
  // TTRPG's durable host loop is a headless product API; its independent foundation
  // is validated before the playing table is integrated and can be driven by replay tooling.
  'src/lib/ttrpg/kp-coordinator.ts',
  // Handoff pure kernels are retained as an offline evaluation API, not a
  // player route or formal runtime/AI writer. P2c-P10 integration remains gated.
  'src/lib/ttrpg/open-prototypes.ts',
  // G3 content production is a headless contract boundary until all product
  // Skills/executors are registered and the creator route activates it.
  'src/lib/open-world/production-contract.ts',
  // P0 dual-source freezing is independently testable authoring code. Runtime
  // must not import mutable novel or WorldRelease source readers.
  'src/lib/open-world/source-pin.ts',
  // FLOW-3 public domain-node boundary is exercised by regression tests and external tooling.
  'src/lib/node-authoring/index.ts',
  // HARNESS-26 is a headless offline release-evaluation boundary; production routing must not import it.
  'src/lib/evals/agent-harness/paired-workflow.ts',
  // HARNESS-28 is the headless long-consistency fixture/verifier/artifact boundary; it remains report-only.
  'src/lib/evals/long-consistency/index.ts',
  // PHASE4 is a headless engineering-scale gate; it remains report-only and never writes author Canon.
  'src/lib/evals/index.ts',
  // Server-only commercial/community/online adapters and external creator tooling live behind a
  // headless boundary. It must stay independently reachable without entering the pure browser bundle.
  'src/lib/product-platform/headless-platform.ts',
  // Scope conversion is a headless ownership-administration service. It remains independently tested
  // while no author UI exposes arbitrary record-owner conversion.
  'src/lib/registry/ownership-scope-conversion.ts',
  // Text Open World vNext release authoring exposes the player compiler/installer as a headless boundary.
  // The player UI consumes its frozen Release result; importing the compiler into that runtime bundle
  // would couple authoring-only WorldRelease reads to play. This entry also owns source-gateway reachability.
  'src/lib/open-world/player-definition.ts',
  // G6-01 exposes the governed vNext runtime AI provider gateway as a headless
  // product-runtime API. Player routes adopt its candidates only in later G6 slices.
  'src/lib/open-world/runtime-ai-execution.ts',
  // AVG deterministic Build assembly consumes confirmed author revisions;
  // the production planner/workbench connects this API in its own increment.
  'src/lib/avg/executable-compiler.ts',
  // AVG R4b1 is the independently testable, headless versioned intent/compiler/request API.
  // It has no dispatch/adoption authority; the future formal Brief/producer/UI must register first.
  'src/lib/avg/media-production-v2.ts',
  // AVG-04A.27a.1 is an experimental headless pixel/straight-PNG foundation.
  // No formal Plan, producer/adoption or UI admission is enabled by this API.
  'src/lib/avg/image-region-composite.ts',
  // Fixed dedicated compute/verification bootstrap, loaded through new Worker.
  'src/lib/avg/image-region-composite.worker.ts',
  // AVG foreground processing starts this dedicated Worker through a fixed
  // new URL(..., import.meta.url), not a main-window module import.
  'src/lib/avg/image-foreground.worker.ts',
].map(file => path.resolve(root, file))

// The atlas demo has its own Vite HTML entry outside tsconfig's src tree.
// Follow its imports so removing the launcher dependency still exposes orphaned copy.
const atlasDemo = path.resolve(root, 'examples/world-map-atlas/demo/open.ts')
sourceFiles.add(atlasDemo)
entrypoints.push(atlasDemo)

const graph = new Map()
for (const file of sourceFiles) {
  const imports = ts.preProcessFile(fs.readFileSync(file, 'utf8'), true, true).importedFiles
  const dependencies = new Set()
  for (const imported of imports) {
    const resolved = ts.resolveModuleName(imported.fileName, file, config.options, ts.sys)
      .resolvedModule?.resolvedFileName
    if (resolved && sourceFiles.has(path.resolve(resolved))) {
      dependencies.add(path.resolve(resolved))
    }
  }
  graph.set(file, dependencies)
}

const reachable = new Set()
const pending = [...entrypoints]
while (pending.length > 0) {
  const file = pending.pop()
  if (!file || reachable.has(file)) continue
  reachable.add(file)
  for (const dependency of graph.get(file) ?? []) pending.push(dependency)
}

const unreachable = [...sourceFiles]
  .filter(file => !reachable.has(file))
  .map(file => path.relative(root, file))
  .sort()

if (unreachable.length > 0) {
  console.error('[source-reachability] unreachable source files:')
  unreachable.forEach(file => console.error(`  - ${file}`))
  console.error('Delete confirmed dead code or add an intentional entrypoint with a reason.')
  process.exit(1)
}

console.log(`[source-reachability] ok: ${sourceFiles.size} source files reachable from declared entrypoints`)
