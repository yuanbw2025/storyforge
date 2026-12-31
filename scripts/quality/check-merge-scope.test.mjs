import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { directTests, partitionUnits, plan, readUnitShard, runnerBatches, runUnits } from './check-merge-scope.mjs'

const present = () => true

test('manual drift is checked for edits and deletions within the AI call scan', () => {
  for (const file of [
    'src/lib/ai/prompt-seeds-core.ts', 'src/lib/agent/orchestrator.ts', 'src/lib/node-authoring/domain-execution.ts',
    'src/hooks/use-chat.ts', 'src/components/longform/Draft.tsx', 'src/lib/registry/context-sources.ts',
    'scripts/ai-call-meta.mjs', 'scripts/ai-manual-context-sources.mjs', 'scripts/generate-ai-manual.mjs',
    'docs/AI-FUNCTIONS-MANUAL.generated.md',
  ]) {
    assert.ok(plan([file], present).scripts.includes('check:ai-manual'), file)
  }
  assert.ok(plan(['src/hooks/old.ts'], () => false).scripts.includes('check:ai-manual'))
  assert.ok(!plan(['website-docs/intro.md'], present).scripts.includes('check:ai-manual'))
})

test('prompt seed revisions check both ordered content and registered identities', () => {
  for (const path of ['src/lib/ai/prompt-seeds.ts', 'src/lib/ai/prompt-seeds-core.ts', 'src/lib/ai/prompt-seeds-genre-packs-extended.ts',
    'src/lib/ai/prompt-seed-params.ts', 'src/lib/ai/builtin-prompt-identities.json', 'tests/fixtures/i18n/longform-prompt-revision-v1.json']) {
    const { units } = plan([path], present)
    assert.ok(units.includes('tests/regression/R-AUDIT6-prompt-seed-integrity.test.ts'), path)
    assert.ok(units.includes('tests/regression/R-I18N-prompt-identities.test.ts'), path)
  }
  assert.ok(!plan(['src/lib/ai/client.ts'], present).units.includes('tests/regression/R-AUDIT6-prompt-seed-integrity.test.ts'))
})

test('registered narrative evidence inputs run the strict receipt even without a history edit', () => {
  const evidence = 'tests/regression/R-NW-0B-evidence.test.ts'
  for (const file of [
    'scripts/i18n/source-reviews.json', 'package-lock.json', 'scripts/quality/check-merge-scope.mjs',
    'tests/acceptance/narrative-world/manifest-v1.json', 'tests/acceptance/narrative-world/corpus-v1.json',
  ]) {
    assert.ok(plan([file], present).units.includes(evidence), file)
  }
  const both = plan(['scripts/i18n/source-reviews.json', 'src/i18n/catalog-source-hashes.json'], present)
  assert.deepEqual(both.units.filter(file => file === evidence), [evidence])
  assert.ok(!plan(['website-docs/intro.md'], present).units.includes(evidence))
})

test('fact caption, prompt, export and display changes retain source and language checks', () => {
  for (const file of ['src/i18n/fact-predicate-copy.ts', 'src/lib/registry/fact-predicate-registry.ts', 'src/lib/ai/adapters/fact-extract-adapter.ts', 'src/lib/node-authoring/chapter-source.ts', 'src/lib/fact-ledger/human-readable-io.ts', 'src/components/facts/FactLibraryPanel.tsx', 'src/components/facts/WorldConstitutionPanel.tsx']) {
    const checks = plan([file], present)
    assert.ok(checks.nodeTests.includes('scripts/i18n/project-fact-predicate-copy.test.mjs'), file)
    assert.ok(checks.units.includes('tests/regression/R-I18N-fact-project-copy.test.ts'), file)
  }
})

test('native navigation inputs and actual consumers select their source and six-column guards', () => {
  for (const file of ['src/components/world-engine/navigation.ts', 'src/components/longform/LongformLayout.tsx', 'src/components/short-novel/ShortNovelFields.tsx', 'src/pages/TtrpgPage.tsx', 'scripts/i18n/project-native-navigation.mjs', 'docs/roadmap/internationalization-native-navigation-manifest.json']) {
    const checks = plan([file], present).nodeTests
    assert.ok(checks.includes('scripts/i18n/project-native-navigation.test.mjs'), file)
    assert.ok(checks.includes('scripts/i18n/project-canonical-source-bindings.test.mjs'), file)
  }
})

test('runtime instruction sources and the standalone derived wrapper retain their source-aware generator gate', () => {
  for (const file of ['src/lib/character-interaction/action-instructions.ts', 'src/i18n/chat-runtime-objective-frames.json', 'scripts/i18n/project-chat-action-instructions.mjs']) {
    assert.ok(plan([file], present).scripts.includes('check:i18n:chat-action-instructions'), file)
  }
})

test('compiled chat policy sources and actual native consumers retain their exact-origin and dependency checks', () => {
  for (const file of ['src/lib/character-interaction/narrative-action-prompt.ts',
    'src/lib/character-interaction/harness.ts', 'src/i18n/chat-review-instructions.ts',
    'scripts/i18n/project-chat-action-instructions.mjs', 'docs/roadmap/internationalization-chat-action-instructions.json']) {
    const selected = plan([file], present)
    assert.ok(selected.scripts.includes('check:i18n:canonical-bindings'), file)
    assert.ok(selected.nodeTests.includes('scripts/i18n/project-canonical-source-bindings.test.mjs'), file)
  }
  assert.ok(!plan(['src/new-feature.ts'], present).scripts.includes('check:i18n:canonical-bindings'))
})

test('runtime instruction consumers run the shared English pipeline while unrelated source keeps only the projection check', () => {
  for (const file of ['src/lib/character-interaction/memory-review-harness.ts', 'src/lib/character-interaction/action-choice-input-budget.ts', 'src/lib/character-interaction/situation-harness.ts', 'src/i18n/chat-instruction-copy.ts', 'src/lib/character-interaction/runtime-instructions.ts', 'src/i18n/runtime-instructions.ts']) {
    assert.ok(plan([file], present).units.includes('tests/regression/R-I18N-chat-runtime-instructions.test.ts'), file)
  }
  const unrelated = plan(['src/new-feature.ts'], present)
  assert.ok(unrelated.scripts.includes('check:i18n:chat-action-instructions'))
  assert.ok(!unrelated.units.includes('tests/regression/R-I18N-chat-runtime-instructions.test.ts'))
})

test('chat context readers check native requests and original-packet inspection while table edits use the resource contract', () => {
  for (const name of ['context-format', 'context-selection', 'context-reader-version', 'context-inspector', 'coordinator-audience', 'coordinator-selection', 'coordinator-dialogue', 'history-selection', 'history-actor-context', 'history-coordinator-context', 'narrative-audience', 'narrative-situations', 'source-unit-runtime', 'runtime']) {
    const result = plan([`src/lib/character-interaction/${name}.ts`], present)
    assert.ok(result.units.includes('tests/regression/R-I18N-chat-runtime-instructions.test.ts'), name)
    assert.ok(result.units.includes('tests/regression/R-CHAT-03-context-inspector.test.ts'), name)
    assert.ok(result.nodeTests.includes('scripts/i18n/chat-context-resources.test.mjs'), name)
  }
  const table = plan(['i18n/translations.json'], present)
  assert.ok(table.nodeTests.includes('scripts/i18n/chat-context-resources.test.mjs'))
  assert.ok(!table.units.includes('tests/regression/R-I18N-chat-runtime-instructions.test.ts'))
})

test('map prompt and context status readers retain their affected copy checks', () => {
  for (const file of ['src/lib/world-map/atlas/paint-preview.ts', 'src/lib/world-map/atlas/image-connection.ts', 'src/components/geography/AtlasPaintControls.tsx']) {
    expectPlan(file, 'tests/regression/R-I18N-map-paint-copy.test.ts')
  }
  expectPlan('src/components/character-interaction/NarrativeContextInspector.tsx', 'tests/regression/R-CHAT-03-context-inspector.test.ts')
  /** @param {string} file @param {string} check */
  function expectPlan(file, check) { assert.ok(plan([file], present).units.includes(check), file) }
})

test('known project errors keep the shared native domain adapter regression', () => {
  for (const file of ['src/i18n/project-copy-value.ts', 'src/i18n/domain-error.ts', 'src/i18n/comic-generation.ts', 'src/i18n/screenplay-generation.ts', 'src/i18n/motion-generation.ts', 'src/i18n/product-production.ts', 'src/i18n/author-save.ts', 'src/i18n/context-preview.ts']) {
    assert.ok(plan([file], present).units.includes('tests/regression/R-I18N-project-error-domain.test.tsx'), file)
  }
  assert.ok(!plan(['i18n/translations.json'], present).units.includes('tests/regression/R-I18N-project-error-domain.test.tsx'))
})

test('chunked outline instruction and retained response consumers use one shared English path', () => {
  for (const file of ['src/lib/outline/chunked-generator.ts', 'src/lib/outline/chunked-session.ts', 'src/lib/outline/direction-template.ts', 'src/lib/outline/narrative-engine.ts', 'src/lib/outline/generation-modes.ts', 'src/components/outline/useChunkedGeneration.ts', 'src/components/outline/ChunkedGenerationPanel.tsx']) {
    assert.ok(plan([file], present).units.includes('tests/regression/R-I18N-chunked-outline.test.ts'), file)
  }
  assert.ok(!plan(['i18n/translations.json'], present).units.includes('tests/regression/R-I18N-chunked-outline.test.ts'))
})

test('outline parsing and retained locale changes run the shared English path without replaying it for unrelated translation cells', () => {
  for (const file of ['src/lib/ai/parse-outline-output.ts', 'src/lib/outline/candidate-lifecycle.ts', 'src/components/outline/useOutlineBatchGeneration.ts', 'src/i18n/outline-output-parser.ts']) {
    assert.ok(plan([file], present).units.includes('tests/regression/R-I18N-outline-output-parser.test.ts'), file)
  }
  assert.ok(!plan(['i18n/translations.json'], present).units.includes('tests/regression/R-I18N-outline-output-parser.test.ts'))
})

test('native bridge and launcher changes retain native resources and exact source binding checks', () => {
  for (const file of ['scripts/distribution/arch/storyforge.desktop', 'scripts/desktop/main.mjs', 'scripts/desktop/application-menu.mjs', 'scripts/desktop/updater.mjs', 'android/app/src/main/java/com/storyforge/client/ClientUpdatePlugin.java']) {
    const result = plan([file], present)
    assert.ok(result.nodeTests.includes('scripts/i18n/translation-table.test.mjs'), file)
    assert.ok(result.nodeTests.includes('scripts/i18n/project-copy-bindings.test.mjs'), file)
    assert.ok(result.nodeTests.includes('scripts/i18n/collect-native-text.test.mjs'), file)
    assert.ok(result.nodeTests.includes('scripts/desktop/language.test.mjs'), file)
    assert.ok(result.scripts.includes('check:i18n:native'), file)
  }
})

test('runtime module copy changes retain author and settlement checks without replaying production for translation-only edits', () => {
  for (const file of ['src/lib/product-production/product-module-compilers.ts', 'src/lib/ttrpg/production-compiler.ts', 'src/lib/product-production/production-executor.ts', 'src/lib/ttrpg/character-sheet.ts', 'src/lib/ttrpg/scenario-authoring.ts']) {
    assert.ok(plan([file], present).units.includes('tests/regression/R-I18N-runtime-module-copy.test.ts'), file)
  }
  assert.ok(!plan(['i18n/translations.json'], present).units.includes('tests/regression/R-I18N-runtime-module-copy.test.ts'))
})

test('production context and budget diagnostic changes retain typed native/error evidence checks without per-locale production', () => {
  for (const file of ['src/lib/product-production/context.ts', 'src/lib/product-production/scheduler.ts', 'src/i18n/project-copy-value.ts']) {
    assert.ok(plan([file], present).units.includes('tests/regression/R-I18N-production-context-diagnostics.test.ts'), file)
  }
  assert.ok(!plan(['i18n/translations.json'], present).units.includes('tests/regression/R-I18N-production-context-diagnostics.test.ts'))
})

test('adventure compiler copy changes retain native interaction and public-copy boundaries without replaying production for translation-only edits', () => {
  for (const file of ['src/lib/adventure/production-compiler.ts', 'src/lib/product-production/public-copy.ts', 'src/lib/product-production/context.ts']) {
    const result = plan([file], present)
    assert.ok(result.units.includes('tests/regression/R-TEXTADV-showcase-guidance.test.ts'), file)
    assert.ok(result.units.includes('tests/regression/R-PRODUCTPROD1J-public-copy.test.ts'), file)
  }
  assert.ok(!plan(['i18n/translations.json'], present).units.includes('tests/regression/R-TEXTADV-showcase-guidance.test.ts'))
})

test('scene revision locale handoff retains author-draft and stale-language UI checks', () => {
  for (const file of ['src/lib/open-world/catalog-author-repair.ts', 'src/lib/open-world/scene-scripts-production.ts', 'src/components/product/ProductProductionStudio.tsx']) {
    assert.ok(plan([file], present).units.includes('tests/regression/R-PRODUCTPROD1E-recovery-policy-ui.test.tsx'), file)
  }
  assert.ok(!plan(['i18n/translations.json'], present).units.includes('tests/regression/R-PRODUCTPROD1E-recovery-policy-ui.test.tsx'))
})

test('paid diagnostic forwarding retains native-message and usage protocol checks without repeating production for translation-only edits', () => {
  for (const file of ['src/lib/open-world/source-curation.ts', 'src/lib/open-world/production-model-protocol.ts',
    'src/lib/open-world/scene-scripts-production.ts', 'src/lib/product-production/production-executor.ts',
    'src/lib/product-production/scheduler.ts', 'src/lib/avg/visual-planning-executor.ts',
    'src/lib/avg/visual-image-processing-v5.ts', 'src/lib/avg/audio-processing-execution-kernel.ts']) {
    assert.ok(plan([file], present).units.includes('tests/regression/R-OPEN-WORLD3-production-model-protocol.test.ts'), file)
  }
  assert.ok(!plan(['i18n/translations.json'], present).units.includes('tests/regression/R-OPEN-WORLD3-production-model-protocol.test.ts'))
})

test('the separate preview entry keeps scoped language, cold recovery and shared projection checks', () => {
  const entry = plan(['ui-preview/src/main.tsx'], present)
  assert.ok(entry.typeConfigs.includes('ui-preview/tsconfig.json'))
  assert.ok(entry.units.includes('tests/regression/R-I18N-preview-bootstrap.test.tsx'))
  assert.ok(entry.units.includes('tests/regression/R-I18N-design-preview.test.tsx'))
  assert.ok(entry.nodeTests.includes('scripts/i18n/project-source-projection.test.mjs'))
  assert.ok(plan(['ui-preview/src/workspaces.tsx'], present).nodeTests.includes('scripts/i18n/translation-controls.test.mjs'))
  assert.ok(!entry.nodeTests.includes('scripts/i18n/translation-controls.test.mjs'))
  const copy = plan(['i18n/translations.json'], present)
  assert.ok(!copy.units.includes('tests/regression/R-I18N-design-preview.test.tsx'))
  assert.ok(copy.units.includes('tests/regression/R-I18N-preview-catalog.test.ts'))
  assert.ok(copy.nodeTests.includes('scripts/i18n/project-preview-catalog.test.mjs'))
  assert.ok(plan(['ui-preview/src/catalog-localized.ts'], present).units.includes('tests/regression/R-I18N-preview-catalog.test.ts'))
})

test('frozen player recovery label changes retain class-boundary switching and original recovery checks', () => {
  for (const file of ['src/components/text-game/TextOpenWorldPlayerErrorBoundary.tsx', 'src/components/text-game/TextOpenWorldPlayerStateNotice.tsx']) {
    const result = plan([file], present)
    assert.ok(result.units.includes('tests/regression/R-I18N-player-boundary-labels.test.tsx'))
    assert.ok(result.units.includes('tests/regression/R-OPEN-WORLD4-player-resilience-ui.test.tsx'))
  }
  assert.ok(!plan(['i18n/translations.json'], present).units.includes('tests/regression/R-I18N-player-boundary-labels.test.tsx'))
})

test('workshop frame and nested feedback changes retain their shared English checks', () => {
  for (const file of ['src/pages/WorkshopPage.tsx', 'src/i18n/project-message-state.ts']) {
    const result = plan([file], present)
    assert.ok(result.units.includes('tests/regression/R-I18N-workshop-page.test.tsx'))
    assert.ok(result.units.includes('tests/regression/R-I18N-project-message-state.test.tsx'))
  }
  assert.ok(!plan(['i18n/translations.json'], present).units.includes('tests/regression/R-I18N-workshop-page.test.tsx'))
})

test('native kit sources and help links retain shared contracts without repeating UI for translation-only edits', () => {
  const copy = plan(['i18n/translations.json'], present)
  assert.ok(copy.nodeTests.includes('tools/plugin-sdk/kit-localization.test.mjs'))
  assert.ok(!copy.units.includes('tests/regression/R-I18N-help.test.tsx'))
  assert.ok(plan(['src/components/extensions/WorkshopHelp.tsx'],present).units.includes('tests/regression/R-I18N-help.test.tsx'))
  assert.ok(plan(['src/i18n/document-links.ts'],present).units.includes('tests/regression/R-I18N-bootstrap.test.ts'))
})

test('master, help projection and native help controls retain the pure shared document contracts', () => {
  for (const file of ['i18n/translations.json', 'scripts/i18n/project-documents.mjs', 'website-docs/.vitepress/config.mts',
    'website-docs/.vitepress/project-doc-copy.mjs', 'website-docs/.vitepress/project-doc-markdown.mjs',
    'website-docs/.vitepress/project-doc-theme.mjs', 'website-docs/.vitepress/theme/components/FeedbackForm.vue']) {
    assert.ok(plan([file], present).nodeTests.includes('scripts/i18n/project-documents.test.mjs'), file)
  }
  assert.ok(!plan(['src/lib/diagnostics/runtime-errors.ts'], present).nodeTests.includes('scripts/i18n/project-documents.test.mjs'))
})

test('shared diagnostic values and their transformer retain the pure Node and non-escaping helper contracts', () => {
  for (const file of ['src/i18n/project-copy-value.ts', 'scripts/i18n/bind-project-error-details.mjs', 'scripts/i18n/bind-project-error-details.test.mjs',
    'scripts/i18n/typed-diagnostic-sinks.mjs', 'scripts/i18n/typed-diagnostic-sinks.test.mjs']) {
    const selected = plan([file], present)
    assert.ok(selected.nodeTests.includes('scripts/i18n/project-copy-error.test.mjs'), file)
    assert.ok(selected.nodeTests.includes('scripts/i18n/bind-project-error-details.test.mjs'), file)
    assert.ok(selected.nodeTests.includes('scripts/i18n/typed-diagnostic-sinks.test.mjs'), file)
  }
})

test('typed diagnostic consumers retain native rendering checks without adding business runs for translation-only edits', () => {
  for (const file of ['src/i18n/project-copy-value.ts', 'src/lib/context-gateway/resource-uid.ts',
    'src/lib/commercial/webhook.ts', 'src/lib/open-world/creator-brief-persistence.ts', 'src/lib/memory/evidence-policy.ts']) {
    assert.ok(plan([file], present).units.includes('tests/regression/R-I18N-typed-diagnostics.test.ts'), file)
  }
  assert.ok(!plan(['src/i18n/project-copy/fr/a.json'], present).units.includes('tests/regression/R-I18N-typed-diagnostics.test.ts'))
})

test('inline diagnostic labels retain shared runtime checks without per-language business replay', () => {
  for (const file of ['src/i18n/project-copy-value.ts', 'src/lib/character-interaction/runtime.ts',
    'src/lib/ttrpg/runtime-state.ts', 'src/lib/node-authoring/graph-codec.ts']) {
    assert.ok(plan([file], present).units.includes('tests/regression/R-I18N-inline-diagnostic-labels.test.ts'), file)
  }
  assert.ok(!plan(['src/i18n/project-copy/de/a.json'], present).units.includes('tests/regression/R-I18N-inline-diagnostic-labels.test.ts'))
})

test('production vision instructions retain pure six-locale resource checks without repeating provider workflows for table edits', () => {
  for (const file of ['src/lib/product-production/production-executor.ts', 'src/i18n/project-copy-value.ts',
    'i18n/translations.json', 'src/i18n/project-copy/fr/a.json']) {
    assert.ok(plan([file], present).units.includes('tests/regression/R-I18N-production-vision.test.ts'), file)
    assert.ok(plan([file], present).units.includes('tests/regression/R-I18N-image-instructions.test.ts'), file)
  }
  assert.ok(!plan(['src/i18n/project-copy/fr/a.json'], present).units.includes('tests/regression/R-PRODUCTPROD1F-production-executor.test.ts'))
})

test('AVG Start captures the chosen locale only when its actual authorization path changes', () => {
  for (const path of ['src/lib/avg/assembly-service.ts', 'src/components/avg/AssemblyWorkbench.tsx', 'src/lib/product-production/service.ts', 'src/lib/product-production/commands.ts']) {
    assert.ok(plan([path], present).units.includes('tests/regression/R-I18N-avg-start.test.ts'), path)
  }
  assert.ok(!plan(['src/i18n/domains/product-production/fr.json'], present).units.includes('tests/regression/R-I18N-avg-start.test.ts'))
})

test('AVG planning columns stay pure while execution changes retain shared English admission and reuse checks', () => {
  for (const path of ['src/lib/avg/visual-planning-roles.ts', 'src/lib/avg/sound-planning-admission.ts', 'src/lib/avg/visual-planning-executor-v5.ts']) {
    const selected = plan([path], present)
    assert.ok(selected.units.includes('tests/regression/R-I18N-avg-planning.test.ts'), path)
    assert.ok(selected.units.includes('tests/regression/R-I18N-avg-planning-wire.test.ts'), path)
  }
  assert.ok(plan(['src/lib/avg/visual-planning-reuse-v5.ts'], present).units.includes('tests/regression/R-AVG-04A26-reuse-history-method.test.ts'))
  for (const path of ['src/i18n/domains/product-production/fr.json', 'tests/fixtures/i18n/avg-planning-prompts-20261202.json']) {
    const selected = plan([path], present)
    assert.ok(selected.units.includes('tests/regression/R-I18N-avg-planning.test.ts'), path)
    assert.ok(!selected.units.includes('tests/regression/R-I18N-avg-planning-wire.test.ts'), path)
    assert.ok(!selected.units.includes('tests/regression/R-AVG-04A26-reuse-history-method.test.ts'), path)
  }
})

test('tabletop media and scenario resources retain pure column checks and source-owned integration coverage', () => {
  for (const path of ['src/lib/ttrpg/open-production-media.ts', 'src/lib/ttrpg/open-production-executor.ts', 'src/lib/ttrpg/scenario-prompt.ts']) {
    const selected = plan([path], present)
    assert.ok(selected.units.includes('tests/regression/R-I18N-ttrpg-media.test.ts'), path)
    assert.ok(selected.units.includes('tests/regression/R-TTRPGOPEN2-production-executor.test.ts'), path)
  }
  for (const path of ['src/i18n/domains/product-production/es.json', 'tests/fixtures/i18n/ttrpg-media-scenario-20261202.json']) {
    const selected = plan([path], present)
    assert.ok(selected.units.includes('tests/regression/R-I18N-ttrpg-media.test.ts'), path)
    assert.ok(!selected.units.includes('tests/regression/R-TTRPGOPEN2-production-executor.test.ts'), path)
  }
})

test('open tabletop prompt columns reuse the shared wire without repeating delivery for foreign copy', () => {
  for (const path of ['src/lib/ttrpg/open-production-prompts.ts',
    'tests/fixtures/i18n/ttrpg-open-production-prompts-20261202.json', 'src/i18n/domains/product-production/de.json']) {
    assert.ok(plan([path], present).units.includes('tests/regression/R-I18N-ttrpg-prompts.test.ts'), path)
  }
  assert.ok(plan(['src/lib/ttrpg/open-production-prompts.ts'], present).units.includes('tests/regression/R-TTRPGOPEN2-production-delivery-v2.test.ts'))
  assert.ok(!plan(['src/i18n/domains/product-production/de.json'], present).units.includes('tests/regression/R-TTRPGOPEN2-production-delivery-v2.test.ts'))
})

test('explicit language start retains frozen source authority without rerunning authorization for copy columns', () => {
  for (const path of ['src/lib/product-production/service.ts', 'src/lib/product-production/commands.ts',
    'src/lib/types/product-production.ts', 'src/i18n/product-production.ts', 'src/components/product/ProductProductionStudio.tsx']) {
    assert.ok(plan([path], present).units.includes('tests/regression/R-I18N-production-start.test.ts'), path)
  }
  assert.ok(!plan(['src/i18n/domains/product-production/fr.json'], present).units.includes('tests/regression/R-I18N-production-start.test.ts'))
  assert.ok(plan(['tests/fixtures/i18n/text-adventure-language-retry-20261202.json'], present).units.includes('tests/regression/R-I18N-text-adventure-prompts.test.ts'))
})

test('generic production instructions retain the shared English wire and legacy language-rule checks', () => {
  for (const path of ['tests/fixtures/i18n/text-adventure-prompts-20261202.json',
    'tests/fixtures/i18n/text-adventure-execution-prompts-20261202.json',
    'tests/fixtures/i18n/text-adventure-retry-instructions-20261202.json']) {
    const selected = plan([path], present)
    assert.ok(selected.units.includes('tests/regression/R-I18N-text-adventure-prompts.test.ts'))
    assert.ok(!selected.units.includes('tests/regression/R-I18N-product-executor.test.ts'))
  }
  for (const path of ['src/i18n/domains/product-production/it.json', 'src/i18n/product-production.ts',
    'src/i18n/domains/registered-context/es.json', 'src/i18n/registered-context.ts',
    'src/lib/product-production/production-executor.ts', 'src/lib/product-production/scheduler.ts',
    'src/lib/product-production/source-contracts.ts',
    'src/lib/adventure/language-quality.ts', 'tests/fixtures/i18n/product-executor-legacy-20261202.json']) {
    const selected = plan([path], present)
    assert.ok(selected.units.includes('tests/regression/R-I18N-product-executor.test.ts'), path)
    assert.ok(selected.units.includes('tests/regression/R-I18N-text-adventure-prompts.test.ts'), path)
  }
})

test('product direction resources retain the shared English consultation and brief lifecycle', () => {
  for (const path of ['src/i18n/domains/product-production/es.json', 'src/i18n/domains/registered-context/fr.json',
    'src/lib/product-production/contracts.ts', 'src/lib/product-production/authoring-consultation.ts',
    'src/lib/product-production/consultation.ts', 'src/lib/types/product-production.ts',
    'src/lib/avg/consultation.ts', 'src/components/avg/Consultation.tsx']) {
    const selected = plan([path], present)
    assert.ok(selected.units.includes('tests/regression/R-I18N-product-direction.test.ts'), path)
    assert.ok(selected.units.includes('tests/regression/R-AVG4-consultation.test.ts'), path)
  }
})

test('prose changes retain native full requests, legacy protocols, paid correction, cold adoption and original data boundaries', () => {
  for (const path of ['src/i18n/prose-authoring.ts', 'src/i18n/prose-authoring-source.ts', 'src/i18n/domains/prose-authoring/it.json',
    'src/i18n/domains/prose-generation/fr.json', 'src/i18n/domains/node-context/de.json', 'src/i18n/prompts/en.json',
    'src/lib/agent/prose-copilot.ts', 'src/lib/agent/information-boundary-language.ts', 'src/lib/agent/prose-author-intent.ts',
    'src/lib/agent/run/prose-length-task-v2.ts', 'src/lib/agent/run/prose-generation-durable.ts',
    'src/components/editor/ChapterEditor.tsx', 'src/components/agent/useMasterCopilot.ts', 'src/lib/node-authoring/contracts.ts',
    'src/lib/agent/run/master-durable.ts', 'src/lib/node-authoring/executor.ts', 'src/lib/ai/adapters/chapter-adapter.ts',
    'tests/fixtures/i18n/prose-copilot-legacy-v1.json']) {
    const selected = plan([path], present)
    for (const suite of ['R-I18N-prose-boundary.test.ts', 'R-I18N-prose-instructions.test.ts', 'R-I18N-prose-copilot.test.ts',
      'R-I18N-prose-runs.test.ts', 'R-I18N-prose-length-task.test.ts', 'R-PROSE-LENGTH-V2-durable.test.ts',
      'R-PROSE-LENGTH-V2-wire.test.ts', 'R-HARNESS9-information-boundary.test.ts', 'R-HARNESS7-prose-generation-durable.test.ts',
      'R-I18N-context-preview-ui.test.tsx', 'R-I18N-master-error-cause.test.tsx']) {
      assert.ok(selected.units.includes('tests/regression/' + suite), path + ': ' + suite)
    }
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), path)
  }
})

test('native Node context changes retain real Canon inputs, field witnesses, cold adoption and legacy fingerprints', () => {
  for (const file of ['src/i18n/node-context.ts', 'src/i18n/node-context-source.ts', 'src/i18n/domains/node-context/es.json',
    'src/i18n/canon-context.ts', 'src/i18n/canon-context-catalogs.ts', 'src/i18n/domains/canon-context/fr.json',
    'src/i18n/registered-context.ts', 'src/i18n/domains/registered-context/de.json', 'src/i18n/work-intent-catalogs.ts',
    'src/i18n/codex-fields.ts', 'src/i18n/domains/codex-ui/it.json', 'src/i18n/catalog-source-hashes.json',
    'src/lib/retrieval/rag-library.ts', 'src/lib/types/rag-library.ts', 'src/lib/node-authoring/bindings.ts',
    'src/lib/node-authoring/freshness.ts', 'src/lib/node-authoring/field-producer.ts', 'src/lib/node-authoring/field-adoption.ts',
    'src/lib/node-authoring/executor.ts', 'src/lib/node-authoring/domain-execution.ts', 'src/lib/node-authoring/quality-execution.ts',
    'src/lib/node-authoring/chapter-source.ts', 'src/lib/registry/context-sources.ts', 'src/lib/registry/assemble-context.ts',
    'src/lib/registry/project-tables.ts', 'src/lib/registry/field-registry.ts', 'src/lib/context-gateway/canon-provider.ts',
    'src/lib/context-gateway/resource-presentation.ts', 'src/lib/workspace/scope.ts', 'tests/fixtures/i18n/node-context-legacy-v1.json']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-node-context.test.ts', 'R-I18N-node-context-runs.test.ts', 'R-I18N-node-execution-requests.test.ts',
      'R-I18N-story-arc-runs.test.ts', 'R-CTXG2-resource-identity-exact-artifact.test.ts', 'R-CTXG3-canon-resource-provider.test.ts',
      'R-SFQA087-author-context-policy.test.ts', 'R-WORLD2C-cross-work-boundaries.test.ts', 'R-SFQA002-node-field-adoption-lifecycle.test.ts',
      'R-SFQA002-node-field-adoption-atomic.test.ts', 'R-SFQA002-node-field-prefix-recovery.test.ts', 'R-SFQA051-node-resume-freshness.test.ts',
      'R-SFQA052-canonical-source-fingerprint.test.ts', 'R-NODE2-candidate-recovery.test.ts']) {
      assert.ok(selected.units.includes('tests/regression/' + suite), file + ': ' + suite)
    }
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('story arc resources retain full native requests, bounded repair, cold resumes and original author adoption', () => {
  for (const file of ['src/i18n/story-arc-generation.ts', 'src/i18n/story-arc-generation-source.ts',
    'src/i18n/domains/story-arc-generation/de.json', 'src/lib/agent/story-arc-copilot.ts',
    'src/lib/agent/story-arc-stage-events.ts', 'src/lib/agent/orchestrator.ts', 'src/lib/agent/run/master-durable.ts',
    'src/lib/node-authoring/executor.ts', 'src/lib/node-authoring/domain-execution.ts',
    'src/i18n/master-candidate-label.ts', 'tests/fixtures/i18n/story-arc-legacy-v1.json',
    'src/lib/agent/skill-registry.ts', 'src/i18n/catalog-source-hashes.json', 'src/i18n/domains/narrative-brief/en.json',
    'src/i18n/domains/registered-context/fr.json', 'src/i18n/domains/master-generation/it.json',
    'src/i18n/domains/history-generation/de.json', 'src/i18n/domains/work-intent/es.json',
    'src/i18n/narrative-brief.ts', 'src/i18n/narrative-brief-source.ts', 'src/i18n/registered-context.ts', 'src/i18n/registered-context-catalogs.ts',
    'src/i18n/master-generation.ts', 'src/i18n/master-generation-catalogs.ts', 'src/i18n/history-generation.ts', 'src/i18n/history-generation-catalogs.ts',
    'src/i18n/work-intent.ts', 'src/i18n/work-intent-catalogs.ts', 'src/i18n/registered-context-source.ts']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-story-arc-requests.test.ts', 'R-I18N-story-arc-runs.test.ts',
      'R-I18N-master-shell-source-contract.test.ts', 'R-HARNESS30-story-arc-agent.test.ts',
      'R-HARNESS30-story-arc-panel-ui.test.tsx', 'R-HARNESS86-story-arc-main-path-eval.test.ts',
      'R-STAB-story-arc-rich-transform.test.ts', 'R-STAB-story-arc-stage-events.test.ts',
      'R-STAB-story-arc-author-save.test.ts', 'R-FLOW3B-domain-node-execution.test.ts',
      'R-SFQA051-node-resume-freshness.test.ts', 'R-NODE2-candidate-recovery.test.ts']) {
      assert.ok(selected.units.includes('tests/regression/' + suite), file + ': ' + suite)
    }
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('node execution wrapper resources retain full request, domain, cold resume and candidate authority checks', () => {
  for (const file of ['src/i18n/node-execution.ts', 'src/i18n/domains/node-execution/fr.json',
    'src/lib/node-authoring/executor.ts', 'src/lib/node-authoring/domain-execution.ts',
    'src/lib/node-authoring/prompt-control.ts', 'src/lib/node-authoring/quality-execution.ts']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-node-execution-requests.test.ts', 'R-I18N-node-default-requests.test.ts',
      'R-FLOW3B-domain-node-execution.test.ts', 'R-I18N-quality-requests.test.ts',
      'R-I18N-character-generation.test.ts', 'R-I18N-outline-copilot.test.ts',
      'R-SFQA051-node-resume-freshness.test.ts', 'R-NODE2-candidate-recovery.test.ts', 'R-LFQ9-node-quality.test.ts']) assert.ok(selected.units.includes('tests/regression/' + suite), file + ': ' + suite)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'))
  }
})

test('passive candidate label dependencies retain cold language display and the strict generation path', () => {
  for (const file of ['src/i18n/character-authoring-source.ts', 'src/i18n/world-field-labels.ts', 'src/i18n/master-candidate-label.ts']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-master-shell-source-contract.test.ts', 'R-I18N-master-details.test.tsx', 'R-I18N-world-field-ui-cold.test.ts', 'R-I18N-world-field-instructions.test.ts']) assert.ok(selected.units.includes('tests/regression/' + suite), file + ': ' + suite)
  }
})

test('flow header origins retain native creation, switching, composition, portable owners and the original formal Node paths', () => {
  for (const file of ['src/i18n/node-flow-text.ts', 'src/i18n/node-workspace-source.ts', 'src/i18n/node-workspace.ts',
    'src/i18n/domains/node-workspace/fr.json', 'src/lib/node-authoring/flow-text-contract.ts', 'src/lib/types/node-flow.ts',
    'src/stores/node-flow.ts', 'src/lib/registry/project-tables.ts', 'tests/fixtures/i18n/node-flow-text-source-v1.json']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-node-flow-text.test.ts', 'R-I18N-node-flow-text-ui.test.tsx', 'R-I18N-node-flow-text-lifecycle.test.ts',
      'R-I18N-node-workspace.test.tsx', 'R-I18N-node-defaults-ui.test.tsx', 'R-I18N-node-defaults-lifecycle.test.ts',
      'R-FLOW3B-domain-node-execution.test.ts', 'R-FLOW3E-productivity.test.ts']) assert.ok(selected.units.includes('tests/regression/' + suite), file + ': ' + suite)
    assert.ok(selected.units.includes('tests/registry/project-tables.test.ts'), file)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('exact source-copy reviews retain every declared native verifier rather than accepting proof hashes alone', () => {
  const proof = JSON.parse(readFileSync('tests/fixtures/i18n/source-copy-dispositions-v1.json', 'utf8'))
  for (const path of ['scripts/i18n/source-reviews.json', 'tests/fixtures/i18n/source-copy-dispositions-v1.json']) {
    const selected = plan([path], present)
    for (const row of proof.records) for (const verifier of row.verification) assert.ok(selected.units.includes(verifier), `${path}: ${verifier}`)
  }
})

test('theme resources, controls, backgrounds and fonts retain native language switching and device preferences in scope', () => {
  for (const file of ['src/i18n/domains/theme-ui/fr.json', 'src/i18n/theme-ui.ts', 'src/lib/theme.ts',
    'src/components/settings/ThemeSelector.tsx', 'src/styles/theme-fonts.css', 'src/styles/ink-themes.css',
    'src/assets/themes/rain-study.jpg', 'src/assets/fonts/ma-shan-zheng-regular.woff2',
    'scripts/i18n/source-reviews.json', 'tests/fixtures/i18n/theme-assets-review-v1.json']) {
    const selected = plan([file], present)
    assert.ok(selected.units.includes('tests/regression/R-I18N-theme-ui.test.tsx'), file)
    assert.ok(selected.units.includes('tests/regression/R-THEME-workspace-opacity.test.tsx'), file)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('node system defaults keep native graph creation, author provenance, frozen requests and original lifecycle callers in scope', () => {
  for (const file of ['src/i18n/domains/node-defaults/fr.json', 'src/i18n/node-defaults.ts',
    'src/lib/node-authoring/system-text-contract.ts', 'src/lib/node-authoring/contracts.ts', 'src/lib/node-authoring/graph-codec.ts',
    'src/lib/node-authoring/templates.ts', 'src/lib/node-authoring/creation-chain.ts', 'src/lib/node-authoring/productivity.ts',
    'src/lib/node-authoring/executor.ts', 'src/lib/node-authoring/domain-execution.ts', 'src/lib/node-authoring/field-producer.ts',
    'src/lib/node-authoring/freshness.ts', 'src/components/node-authoring/NodeAuthoringWorkspace.tsx',
    'tests/fixtures/i18n/node-defaults-legacy-v1.json']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-node-defaults.test.ts', 'R-I18N-node-default-requests.test.ts', 'R-I18N-node-defaults-ui.test.tsx', 'R-I18N-node-defaults-lifecycle.test.ts',
      'R-FLOW3C-creation-chain.test.ts', 'R-FLOW3E-productivity.test.ts', 'R-ARCH06-node-same-source.test.ts',
      'R-SHORT1-workflow-prompt-template.test.ts', 'R-SFQA002-node-field-adoption-lifecycle.test.ts',
      'R-SFQA051-node-resume-freshness.test.ts', 'R-NODE2-candidate-recovery.test.ts']) assert.ok(selected.units.includes('tests/regression/' + suite), file + ': ' + suite)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('node workspace localization retains actual selectors, save failures, pending-click language and original adoption lifecycle', () => {
  for (const file of ['src/i18n/domains/node-workspace/es.json', 'src/i18n/node-workspace.ts',
    'src/components/node-authoring/NodeAuthoringWorkspace.tsx', 'src/components/node-authoring/NodeWorkspaceFailureView.tsx',
    'src/components/node-authoring/QualityNodeActions.tsx', 'src/components/node-authoring/RevisionNodeSelection.tsx',
    'src/lib/node-authoring/executor.ts', 'src/lib/node-authoring/templates.ts', 'src/lib/registry/context-sources.ts']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-node-workspace.test.tsx', 'R-I18N-node-catalog-ui.test.tsx',
      'R-I18N-node-run-click-language.test.tsx', 'R-SFQA002-node-field-adoption-lifecycle.test.ts',
      'R-SFQA057-node-domain-adoption-ui.test.tsx']) assert.ok(selected.units.includes('tests/regression/' + suite), file + ': ' + suite)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('node catalogue views retain six-locale controls, real graph drafts and the original formal adoption paths', () => {
  for (const file of ['src/i18n/domains/node-catalog/de.json', 'src/i18n/node-catalog.ts', 'src/i18n/node-catalog-bindings.json',
    'src/lib/node-authoring/catalog.ts', 'src/lib/node-authoring/contracts.ts', 'src/lib/node-authoring/graph-codec.ts',
    'src/components/node-authoring/NodeAuthoringWorkspace.tsx', 'tests/fixtures/i18n/node-catalog-legacy-v1.json']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-node-catalog.test.ts', 'R-I18N-node-catalog-ui.test.tsx', 'R-I18N-node-run-click-language.test.tsx', 'R-FLOW3A-domain-node-contract.test.ts',
      'R-FLOW3B-domain-node-execution.test.ts', 'R-FLOW3C-domain-node-sync.test.ts', 'R-SFQA057-node-domain-adoption-ui.test.tsx']) assert.ok(selected.units.includes('tests/regression/' + suite), file + ': ' + suite)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('changed-source regression gate runs on every merge tree and its own contracts stay selected', () => {
  for (const file of ['src/App.tsx', 'docs/roadmap/internationalization-work-matrix.json',
    'scripts/i18n/check-changed-source.mjs', 'scripts/i18n/source-reviews.json', 'scripts/i18n/inventory.mjs']) {
    const selected = plan([file], present)
    assert.ok(selected.nodeTests.includes('scripts/i18n/check-changed-source.test.mjs'), file)
    assert.ok(selected.npm, file)
  }
  assert.ok(plan(['public/player/new.js'], present).npm)
  assert.ok(plan(['android/web/index.tsx'], present).npm)
  assert.equal(plan(['docs/guides/I18N.md'], present).npm, false)
  const main = readFileSync(new URL('./check-merge-scope.mjs', import.meta.url), 'utf8')
  assert.ok(main.includes("run('node', ['scripts/i18n/check-changed-source.mjs', sha])"))
  assert.ok(main.includes("run('node', ['scripts/i18n/translation-table.mjs', '--check-catalogs', '--base', sha])"))
  assert.ok(main.includes("run('node', ['scripts/i18n/project-source-projection.mjs', '--check'])"))
  assert.ok(main.indexOf("run('node', ['scripts/i18n/check-changed-source.mjs', sha])") < main.indexOf('for (const file of checks.js)'))
})

test('official detail node instructions retain captured language, cold resume, unsent guards and original caller adoption', () => {
  for (const path of ['src/i18n/domains/detail-generation/es.json', 'src/i18n/detail-generation.ts', 'src/i18n/detail-generation-source.ts',
    'src/i18n/catalog-source-hashes.json', 'src/lib/node-authoring/executor.ts', 'src/lib/node-authoring/domain-execution.ts',
    'src/lib/node-authoring/contracts.ts', 'src/lib/node-authoring/bindings.ts', 'src/lib/node-authoring/freshness.ts',
    'tests/fixtures/i18n/node-detail-legacy-v1.json']) {
    const selected = plan([path], present)
    for (const suite of ['R-I18N-node-detail-language.test.ts', 'R-I18N-node-run-click-language.test.tsx', 'R-SFQA051-node-resume-freshness.test.ts',
      'R-FLOW3A-domain-node-contract.test.ts', 'R-FLOW3B-domain-node-execution.test.ts', 'R-FLOW3C-domain-node-sync.test.ts',
      'R-SFQA057-node-domain-adoption-ui.test.tsx', 'R-I18N-master-detail-language.test.ts', 'R-I18N-detail-scene.test.tsx']) {
      assert.ok(selected.units.includes(`tests/regression/${suite}`), `${path}: ${suite}`)
    }
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), path)
  }
})

test('Master detail snapshots retain native requests, legacy restoration, adoption and bounded replan callers', () => {
  for (const path of ['src/i18n/domains/detail-generation/fr.json', 'src/i18n/detail-generation-source.ts',
    'src/i18n/detail-generation.ts', 'src/lib/agent/detailed-outline-authoring.ts', 'src/lib/agent/orchestrator.ts',
    'src/lib/agent/run/master-durable.ts', 'tests/fixtures/i18n/master-detail-authoring-legacy-v1.json']) {
    const selected = plan([path], present)
    for (const suite of ['R-I18N-master-detail-language.test.ts', 'R-LONGFORM-agent-details.test.ts',
      'R-I18N-detail-scene.test.tsx', 'R-HARNESS24-bounded-replan.test.ts', 'R-HARNESS1-master-durable-orchestrator.test.ts',
      'R-HARNESS18-execution-version-freshness.test.ts', 'R-HARNESS22-master-dependency-join.test.ts']) {
      assert.ok(selected.units.includes(`tests/regression/${suite}`), `${path}: ${suite}`)
    }
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), path)
  }
})

test('dedicated Canon resources retain full source projections, world-link grants and dossier evidence consumers', () => {
  for (const path of ['src/i18n/domains/canon-context/fr.json', 'src/i18n/domains/registered-context/de.json', 'src/i18n/canon-context.ts', 'src/lib/context-gateway/canon-aggregate-text.ts', 'src/lib/agent/world-link-context.ts', 'src/lib/reference-analysis/content-skill.ts', 'src/lib/registry/fact-predicate-registry.ts', 'src/lib/memory/consistency-dossier.ts', 'src/lib/db/transaction-integrity.ts']) {
    const selected = plan([path], present)
    for (const suite of ['R-I18N-canon-aggregates', 'R-MW1-world-link-governance', 'R-I18N-facts-dossier', 'R-PROSE1-gateway-prose']) assert.ok(selected.units.includes(`tests/regression/${suite}.test.ts`), `${path}: ${suite}`)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), path)
  }
})

test('Canon presentation changes retain canonical compatibility, native reads, evidence, scope and cache checks', () => {
  for (const path of ['src/i18n/domains/canon-context/fr.json', 'src/i18n/canon-context.ts', 'src/i18n/message-domain.ts', 'src/lib/context-gateway/resource-presentation.ts', 'src/lib/context-gateway/canon-provider.ts', 'src/lib/context-gateway/attempt-evidence.ts', 'src/lib/registry/field-registry.ts', 'src/lib/registry/project-tables.ts']) {
    const selected = plan([path], present)
    for (const suite of ['R-I18N-canon-presentation', 'R-CTXG3-canon-resource-provider', 'R-CTXG6-context-evidence', 'R-CTXG8-provider-cache-large-retrieval']) assert.ok(selected.units.includes(`tests/regression/${suite}.test.ts`), `${path}: ${suite}`)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), path)
  }
})

test('review panel resources keep captured languages, owned failure display, readonly reload and late-owner guards in scope', () => {
  for (const file of ['src/i18n/domains/quality-review/de.json', 'src/i18n/quality-review.ts', 'src/i18n/quality-review-error.ts', 'src/i18n/catalog-source-hashes.json', 'src/components/editor/ReviewPanel.tsx', 'src/components/editor/QualityReviewFailure.tsx', 'src/components/editor/QualityReviewViews.tsx', 'tests/fixtures/i18n/review-panel-fixture.ts']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-review-panel.test.tsx', 'R-BUG-review-recovery-owner.test.tsx', 'R-CONSISTENCY4-review-ui.test.tsx', 'R-I18N-quality-views.test.tsx']) assert.ok(selected.units.includes(`tests/regression/${suite}`), `${file}: ${suite}`)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('quality view resources keep selections, exact protection gates and recovery owner callers in scope', () => {
  for (const file of ['src/i18n/domains/quality-review/fr.json', 'src/i18n/quality-review.ts', 'src/i18n/catalog-source-hashes.json', 'src/components/editor/QualityReviewViews.tsx', 'src/lib/prose/quality-protection.ts', 'src/lib/prose/quality-revision.ts', 'tests/fixtures/i18n/quality-view-fixture.ts']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-quality-views.test.tsx', 'R-LFQ8-quality-revision-durable.test.ts', 'R-LFQ8-selected-revision-contract.test.ts', 'R-BUG-review-recovery-owner.test.tsx']) assert.ok(selected.units.includes(`tests/regression/${suite}`), `${file}: ${suite}`)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('quality request resources retain original contracts, one revision/recheck and both product callers', () => {
  for (const file of ['src/i18n/domains/prose-generation/es.json', 'src/i18n/prose-generation.ts', 'src/i18n/prose-generation-catalogs.ts', 'src/i18n/catalog-source-hashes.json', 'src/lib/prose/scene-craft.ts', 'src/lib/prose/quality-review.ts', 'src/lib/prose/quality-revision.ts', 'src/lib/prose/quality-recheck.ts', 'src/lib/agent/run/quality-review-durable.ts', 'src/lib/agent/run/quality-revision-durable.ts', 'src/lib/node-authoring/quality-execution.ts', 'src/components/editor/ReviewPanel.tsx', 'tests/fixtures/i18n/quality-request-legacy-v1.json']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-quality-requests.test.ts', 'R-LFQ7-whole-review-contract.test.ts', 'R-LFQ7-durable-review.test.ts', 'R-LFQ8-quality-revision-durable.test.ts', 'R-LFQ9-node-quality.test.ts']) assert.ok(selected.units.includes(`tests/regression/${suite}`), `${file}: ${suite}`)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('length resources and callers keep current controls, typed failures and original intent/revision contracts in scope', () => {
  for (const file of ['src/i18n/domains/author-length/it.json', 'src/i18n/author-length-error.ts', 'src/i18n/author-length.ts', 'src/i18n/domains/prose-generation/fr.json', 'src/i18n/prose-generation.ts', 'src/i18n/prose-generation-catalogs.ts', 'src/i18n/catalog-source-hashes.json', 'src/components/shared/AuthorLengthControl.tsx', 'src/components/editor/ChapterEditor.tsx', 'src/components/worldview/WorldviewAgentControls.tsx', 'src/lib/ai/author-length-intent.ts', 'src/lib/ai/author-length-description.ts']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-author-length-ui.test.tsx', 'R-AUTHOR-LENGTH-INTENT.test.ts', 'R-AUTHOR-LENGTH-REVISION.test.ts', 'R-I18N-chapter-request-v2.test.ts']) assert.ok(selected.units.includes(`tests/regression/${suite}`), `${file}: ${suite}`)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('chapter fixed instructions and resources exercise captured locale, original requests and frozen length lifecycle', () => {
  for (const file of ['src/i18n/domains/prose-generation/fr.json', 'src/i18n/prose-generation.ts', 'src/i18n/catalog-source-hashes.json', 'src/i18n/prompts/en.json', 'src/i18n/builtin-prompts.ts', 'src/i18n/prompt-contract.mjs', 'src/lib/ai/adapters/chapter-adapter.ts', 'src/lib/ai/adapters/prompt-guards.ts', 'src/lib/prose/scene-craft.ts', 'src/lib/ai/author-length-intent.ts', 'src/lib/ai/author-length-description.ts', 'src/components/editor/ChapterEditor.tsx', 'tests/fixtures/i18n/chapter-request-legacy-v2.json']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-chapter-request-v2.test.ts', 'R-PROSE-LENGTH-V2-request.test.ts', 'R-PROSE-LENGTH-V2-durable.test.ts', 'R-I18N-chapter-prompt-resources.test.ts']) assert.ok(selected.units.includes(`tests/regression/${suite}`), `${file}: ${suite}`)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('source version contracts and canonical bytes retain hash, resource and template/workflow consumers', () => {
  for (const file of ['src/i18n/catalog-source-hashes.json', 'src/i18n/catalog-source-contract.mjs', 'src/i18n/catalog-source-contract.d.mts', 'src/i18n/catalog-sha256.node.mjs', 'src/i18n/catalog-sha256.browser.mjs', 'package.json', 'package-lock.json', 'src/i18n/content-signature.ts', 'src/i18n/content-signature.mjs', 'src/i18n/content-signature.d.mts', 'scripts/i18n/check-resources.mjs']) {
    const selected = plan([file], present)
    assert.ok(selected.nodeTests.includes('scripts/i18n/catalog-source-contract.test.mjs'), file)
    assert.ok(selected.nodeTests.includes('scripts/i18n/check-resources.test.mjs'), file)
    if (file.includes('content-signature.')) {
      for (const suite of ['R-I18N-prompt-identities.test.ts', 'R-I18N-prompt-localization.test.ts', 'R-I18N-workflow-identities.test.ts', 'R-I18N-workflow-localization-ui.test.tsx']) assert.ok(selected.units.includes(`tests/regression/${suite}`), `${file}: ${suite}`)
      assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
    }
  }
})

test('selection language, errors and original checkpoints keep complete requests, current controls and exact adoption in scope', () => {
  for (const file of ['src/i18n/locales/fr.json', 'src/i18n/domains/selection-edit/de.json', 'src/i18n/selection-edit.ts', 'src/i18n/selection-edit-error.ts', 'src/i18n/prompts/fr.json', 'src/i18n/prompts/catalog.json', 'src/i18n/builtin-prompts.ts', 'src/i18n/prompt-contract.mjs', 'src/lib/ai/prompt-seeds.ts', 'src/lib/ai/prompt-seeds-core.ts', 'src/lib/ai/prompt-seeds-content-methods.ts', 'src/lib/ai/prompt-engine.ts', 'src/lib/agent/run/selection-edit-durable.ts', 'src/lib/ai/adapters/selection-edit-adapter.ts', 'src/lib/ai/adapters/chapter-adapter.ts', 'src/components/editor/FloatingToolbar.tsx', 'src/components/editor/SelectionEditFailure.tsx', 'src/components/editor/ChapterEditor.tsx', 'tests/fixtures/i18n/selection-edit-legacy-v1.json', 'tests/fixtures/i18n/selection-edit-foreign-legacy-v1.json']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-selection-edit-durable.test.ts', 'R-I18N-selection-edit-ui.test.tsx', 'R-HARNESS65-selection-edit-durable.test.ts', 'R-I18N-edit-prompt-resources.test.ts']) assert.ok(selected.units.includes(`tests/regression/${suite}`), `${file}: ${suite}`)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('editing template resources exercise actual stock options, complete messages and saved-version exchange', () => {
  for (const file of ['src/i18n/prompts/en.json', 'src/i18n/prompts/catalog.json', 'src/i18n/builtin-prompts.ts', 'src/i18n/prompt-contract.mjs', 'src/lib/ai/prompt-seeds-core.ts', 'src/lib/ai/prompt-seeds-content-methods.ts', 'src/lib/ai/prompt-engine.ts', 'src/lib/ai/prompt-template-exchange.ts', 'src/lib/agent/prompt-execution.ts']) {
    const selected = plan([file], present)
    assert.ok(selected.units.includes('tests/regression/R-I18N-edit-prompt-resources.test.ts'), file)
    assert.ok(selected.units.includes('tests/regression/R-I18N-chapter-prompt-resources.test.ts'), file)
    assert.ok(selected.units.includes('tests/regression/R-I18N-prompt-parameter-ui.test.tsx'), file)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('parameter UI and resource-only edits exercise canonical selections, saved drafts and Work owner fences', () => {
  for (const file of ['src/i18n/domains/prompt-library/fr.json', 'src/i18n/use-prompt-library.ts', 'src/i18n/prompt-failure.ts', 'src/i18n/prompt-ui-error.ts', 'src/components/shared/PromptRunPanel.tsx', 'src/components/shared/PromptFailure.tsx', 'src/components/settings/prompt/PromptParametersEditor.tsx', 'src/components/node-authoring/PromptControlEditor.tsx', 'src/hooks/useInspirationPromptConfig.ts', 'src/lib/inspiration/prompt-config.ts', 'src/lib/ai/prompt-parameter-labels.ts']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-prompt-parameter-ui.test.tsx', 'R-I18N-prompt-parameter-labels.test.ts', 'R-I18N-prompt-localization-ui.test.tsx', 'R-SFQA059-inspiration-prompt-config-ui.test.tsx', 'R-SFQA106108-prompt-library.test.tsx', 'R-CM1-inspiration-workspace.test.ts']) assert.ok(selected.units.includes(`tests/regression/${suite}`), `${file}: ${suite}`)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('parameter text maps retain canonical values, strict exchange and frozen request coverage', () => {
  for (const file of ['src/lib/ai/prompt-engine.ts', 'src/lib/ai/prompt-parameter-labels.ts', 'src/lib/ai/prompt-template-exchange.ts', 'src/lib/types/prompt.ts', 'src/lib/agent/prompt-execution.ts', 'src/i18n/prompt-contract.mjs', 'src/i18n/prompt-contract.d.mts']) {
    const selected = plan([file], () => true)
    assert.ok(selected.units.includes('tests/regression/R-I18N-prompt-parameter-labels.test.ts'), file)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('consistency resources include full instructions, actual citation positions and durable caller language capture', () => {
  for (const file of ['src/i18n/domains/prose-generation/fr.json', 'src/i18n/prose-generation-catalogs.ts', 'src/i18n/prose-generation.ts', 'src/i18n/catalog-source-hashes.json', 'src/lib/ai/adapters/consistency-audit-adapter.ts', 'src/lib/agent/consistency-agent.ts', 'src/lib/agent/run/consistency-audit-durable.ts', 'src/lib/knowledge-ledger/knowledge-ledger.ts', 'src/lib/consistency/lifecycle-boundary.ts', 'src/components/editor/ReviewPanel.tsx', 'tests/fixtures/i18n/consistency-request-legacy-v1.json']) {
    const selected = plan([file], present)
    for (const test of ['R-I18N-consistency-requests', 'R-NS3-consistency-audit', 'R-AGENT6-consistency-agent', 'R-MEMORY-CLOSE1-consistency-audit-durable', 'R-HARNESS41-consistency-post-adoption']) assert.ok(selected.units.includes(`tests/regression/${test}.test.ts`), `${file}: ${test}`)
    assert.ok(selected.units.includes('tests/regression/R-I18N-review-panel.test.tsx'), file)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('system finding resources preserve message leaves, original verdicts and registered backup/import authority', () => {
  for (const file of ['src/i18n/domains/consistency-findings/fr.json', 'src/i18n/consistency-findings.ts', 'src/i18n/message-contract.mjs', 'src/i18n/message-contract.d.mts', 'src/i18n/catalog-source-hashes.json', 'src/lib/consistency/finding-messages.ts', 'src/lib/consistency/held-items.ts', 'src/lib/knowledge-ledger/knowledge-ledger.ts', 'src/lib/consistency/lifecycle-boundary.ts', 'src/lib/ai/adapters/consistency-audit-adapter.ts', 'src/components/editor/ConsistencyFindingText.tsx', 'src/components/editor/ReviewPanel.tsx', 'tests/fixtures/i18n/consistency-finding-legacy-v1.json', 'tests/fixtures/i18n/consistency-finding-system-v1.json']) {
    const selected = plan([file], present)
    for (const test of ['R-I18N-consistency-findings', 'R-MEMORY-CLOSE1-consistency-audit-durable', 'R-EDITOR3-compare-polish', 'R-PIPELINE2-workshop']) assert.ok(selected.units.includes(`tests/regression/${test}.test.${test === 'R-I18N-consistency-findings' ? 'tsx' : 'ts'}`), `${file}: ${test}`)
    assert.ok(selected.units.includes('tests/registry/i18n.test.ts'), file)
    assert.ok(selected.nodeTests.includes('scripts/i18n/message-parts.test.mjs'), file)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('multilingual acquisition rules route native text, original Chinese snapshots and actual shared callers', () => {
  for (const file of ['src/lib/consistency/acquisition-text.ts', 'src/lib/consistency/held-items.ts', 'src/i18n/catalog.ts', 'src/i18n/catalog.json', 'tests/fixtures/i18n/acquisition-text-cases.ts', 'src/lib/agent/consistency-agent.ts', 'src/lib/agent/run/consistency-audit-durable.ts']) {
    const selected = plan([file], present)
    for (const test of ['R-I18N-acquisition-text', 'R-INV1-per-character-consistency', 'R-CONSISTENCY1-held-items', 'R-EDITOR3-compare-polish', 'R-PIPELINE2-workshop', 'R-MEMORY-CLOSE1-consistency-audit-durable', 'R-AGENT6-consistency-agent']) assert.ok(selected.units.includes(`tests/regression/${test}.test.ts`), `${file}: ${test}`)
    assert.ok(selected.units.includes('tests/regression/R-I18N-consistency-findings.test.tsx'), file)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('workflow text-only resources verify identities, graph persistence and actual task instructions', () => {
  for (const file of ['src/i18n/domains/workflow-ui/fr.json', 'src/i18n/workflow-ui.ts', 'src/i18n/use-workflow-ui.ts', 'src/components/settings/prompt/WorkflowEditor.tsx', 'src/components/settings/prompt/workflow-helpers.ts', 'src/lib/node-authoring/legacy-workflow-migration.ts', 'src/i18n/workflows/fr.json', 'src/i18n/workflows/catalog.json', 'src/i18n/builtin-workflows.ts', 'src/i18n/workflow-contract.mjs', 'src/i18n/content-signature.ts', 'src/lib/ai/workflow-seeds.ts', 'src/lib/ai/builtin-workflow-identities.json', 'src/lib/types/workflow.ts', 'src/lib/workflow/graph.ts', 'src/lib/workflow/import-export.ts']) {
    const selected = plan([file], present)
    assert.ok(selected.units.includes('tests/regression/R-I18N-workflow-ui.test.tsx'), file)
    assert.ok(selected.units.includes('tests/regression/R-I18N-workflow-identities.test.ts'), file)
    assert.ok(selected.units.includes('tests/regression/R-I18N-workflow-localization-ui.test.tsx'), file)
    assert.ok(selected.units.includes('tests/regression/R-FLOW1-workflow-persistence.test.ts'), file)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('product dictionary-only edits verify the consuming UI and draft boundaries', () => {
  for (const file of ['src/i18n/domains/prompt-library/fr.json', 'src/i18n/prompt-library.ts', 'src/i18n/use-prompt-library.ts', 'src/i18n/prompt-library-labels.ts', 'src/i18n/message-error.ts', 'src/components/settings/prompt/PromptTemplateList.tsx', 'src/components/settings/prompt/PromptParametersEditor.tsx']) {
    const selected = plan([file], present)
    assert.ok(selected.units.includes('tests/regression/R-I18N-prompt-library-ui.test.tsx'), file)
    assert.ok(selected.units.includes('tests/regression/R-HARNESS75-prompt-examples-authoring-draft.test.tsx'), file)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('prompt resources and lazy loader changes verify actual source-bound language contracts', () => {
  for (const file of ['src/i18n/prompts/fr.json', 'src/i18n/prompts/catalog.json', 'src/i18n/preview/fr.json', 'src/lib/ai/prompt-preview-vars.ts', 'src/i18n/prompt-contract.mjs', 'src/i18n/builtin-prompts.ts', 'src/i18n/content-signature.ts']) {
    const selected = plan([file], present)
    assert.ok(selected.units.includes('tests/regression/R-I18N-prompt-localization.test.ts'), file)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('checks fixed MCP discovery when the catalog, its argument types or application routes change', () => {
  for (const path of ['scripts/storyforge-mcp/catalog.mjs', 'scripts/storyforge-mcp/catalog.d.mts', 'src/lib/storyforge-mcp/application.ts',
    'src/lib/storyforge-mcp/application/registry.ts', 'src/lib/storyforge-mcp/application/routes/maps.ts',
    'src/lib/storyforge-mcp/application/review/world.ts', 'src/lib/storyforge-mcp/application/recovery/project-import.ts']) {
    const checks = plan([path], present)
    assert.ok(checks.nodeTests.includes('scripts/storyforge-mcp/catalog.test.mjs'), path)
    assert.ok(checks.units.includes('tests/regression/R-MCP-command-routes.test.ts'), path)
  }
  assert.ok(plan(['src/components/settings/mcp-approval/HeaderSection.tsx'], present)
    .units.includes('tests/regression/R-MCP-command-routes.test.ts'))
})

test('runs governed edit admission without a competing file and preserves every selected suite', () => {
  const admission = 'tests/regression/R-SFQA004-product-entry-admission.test.tsx'
  const first = 'tests/regression/R-04-import-atomic-fk.test.ts'
  const second = 'tests/registry/project-tables.test.ts'
  assert.deepEqual(runnerBatches([]), [])
  assert.deepEqual(runnerBatches([first, second]), [[first, second]])
  assert.deepEqual(runnerBatches([admission]), [[admission]])
  assert.deepEqual(runnerBatches([first, admission, second]), [[admission], [first, second]])
})

test('finishes the other selected files when isolated admission fails and keeps the gate red', () => {
  const admission = 'tests/regression/R-SFQA004-product-entry-admission.test.tsx'
  const other = 'tests/registry/project-tables.test.ts'
  /** @type {string[][]} */
  const invocations = []
  const original = new Error('admission timed out')
  assert.throws(() => runUnits([admission, other], ['--maxWorkers=2'], (command, args) => {
    assert.equal(command, 'node_modules/.bin/vitest')
    invocations.push(args)
    if (args.includes(admission)) throw original
  }), error => error instanceof AggregateError && error.errors[0] === original)
  assert.deepEqual(invocations, [admission, other].map(file => [
    'run', '--tagsFilter', '!manual-media', '--maxWorkers=2', file,
  ]))
})

test('isolates sound repair and admission in every selection order without losing a shard file', () => {
  const admission = 'tests/regression/R-SFQA004-product-entry-admission.test.tsx'
  const sound = 'tests/regression/R-AVG-04B-sound-local-repair-flow.test.ts'
  const first = 'tests/a.test.ts'
  const second = 'tests/b.test.ts'
  assert.deepEqual(runnerBatches([sound]), [[sound]])
  assert.deepEqual(runnerBatches([first, sound, second]), [[sound], [first, second]])
  assert.deepEqual(runnerBatches([sound, admission]), [[admission], [sound]])
  /** @param {string[]} files @returns {string[][]} */
  const permutations = files => files.length ? files.flatMap((file, i) =>
    permutations(files.filter((_, j) => i !== j)).map(rest => [file, ...rest])) : [[]]
  for (const files of permutations([admission, sound, first, second])) {
    const batches = runnerBatches(files)
    assert.deepEqual(batches, [[admission], [sound], files.filter(file => file === first || file === second)])
    assert.deepEqual(batches.flat().sort(), files.slice().sort())
    assert.equal(new Set(batches.flat()).size, files.length)
  }
  const selected = [admission, sound, ...Array.from({ length: 300 }, (_, i) => `tests/shard-${i}.test.ts`)]
  const groups = partitionUnits(selected)
  const executed = groups.flatMap(group => runnerBatches(group).flat())
  assert.deepEqual(executed.sort(), selected.slice().sort())
  assert.equal(new Set(executed).size, selected.length)
})

test('runs the multilingual Codex adoption suite alone without dropping failures or changing the selected tests', () => {
  const panel = 'tests/regression/R-I18N-codex-panel-ui.test.tsx'
  const admission = 'tests/regression/R-SFQA004-product-entry-admission.test.tsx'
  const sound = 'tests/regression/R-AVG-04B-sound-local-repair-flow.test.ts'
  const first = 'tests/regression/R-HARNESS32-worldview-field-agent.test.ts'
  const second = 'tests/regression/R-I18N-canon-presentation.test.ts'
  const selected = [first, panel, second, admission, sound]
  assert.deepEqual(runnerBatches(selected), [[admission], [sound], [panel], [first, second]])
  const groups = partitionUnits([...selected, ...Array.from({ length: 300 }, (_, i) => `tests/example-${i}.test.ts`)])
  const batches = groups.flatMap(group => runnerBatches(group))
  assert.deepEqual(batches.filter(batch => batch.includes(panel)), [[panel]])
  assert.deepEqual(batches.flat().sort(), groups.flat().sort())

  const failure = new Error('candidate save failed')
  /** @type {string[][]} */
  const calls = []
  assert.throws(() => runUnits([first, panel, second], [], (command, args) => {
    assert.equal(command, 'node_modules/.bin/vitest')
    calls.push(args)
    if (args.includes(panel)) throw failure
  }), error => error instanceof AggregateError && error.errors.length === 1 && error.errors[0] === failure)
  assert.deepEqual(calls, [[panel], [first, second]].map(files => ['run', '--tagsFilter', '!manual-media', ...files]))
})

test('aggregates both isolated failures, continues ordinary work and preserves every CLI option', () => {
  const admission = 'tests/regression/R-SFQA004-product-entry-admission.test.tsx'
  const sound = 'tests/regression/R-AVG-04B-sound-local-repair-flow.test.ts'
  const other = 'tests/registry/project-tables.test.ts'
  const errors = [new Error('admission failed'), new Error('sound repair failed')]
  /** @type {string[][]} */
  const calls = []
  assert.throws(() => runUnits([other, sound, admission], ['--maxWorkers=2'], (command, args) => {
    assert.equal(command, 'node_modules/.bin/vitest')
    calls.push(args)
    if (args.includes(admission)) throw errors[0]
    if (args.includes(sound)) throw errors[1]
  }), error => {
    assert.ok(error instanceof AggregateError)
    assert.deepEqual(error.errors, errors)
    return true
  })
  assert.deepEqual(calls, [admission, sound, other].map(file => [
    'run', '--tagsFilter', '!manual-media', '--maxWorkers=2', file,
  ]))
})

test('generated README editions retain their source checks while ordinary documents and workflows avoid dependency installation', () => {
  const readme = plan(['README.md'], present)
  assert.ok(readme.scripts.includes('check:i18n:readmes'))
  assert.ok(readme.nodeTests.includes('scripts/i18n/project-readmes.test.mjs'))
  assert.equal(plan(['docs/CONTEXT-ROUTING.md'], present).npm, false)
  const workflow = plan(['.github/workflows/ci.yml'], present)
  assert.equal(workflow.npm, false)
  assert.deepEqual(workflow.nodeTests, ['scripts/quality/check-merge-scope.test.mjs'])
  assert.equal(plan(['website-docs/en/index.md'], present).docs, true)
})

test('source coverage follows collection and master changes without selecting application business tests', () => {
  for (const file of ['i18n/translations.json', 'scripts/i18n/collect-source-text.mjs', 'scripts/i18n/source-coverage.mjs', 'scripts/i18n/translation-table.mjs']) {
    assert.ok(plan([file], present).nodeTests.includes('scripts/i18n/source-coverage.test.mjs'), file)
  }
  assert.equal(plan(['scripts/i18n/source-coverage.mjs'], present).units.length, 0)
})

test('shared message contracts in src ESM remain application dependencies for scoped consumer tests', () => {
  const file = 'src/i18n/message-contract.mjs'
  const checks = plan([file], present)
  assert.deepEqual(checks.related, [file])
  assert.equal(checks.npm, true)
})

test('resource-only changes typecheck consumers rather than accepting six equally removed keys', () => {
  const checks = plan(['src/i18n/locales/en.json'], present)
  assert.deepEqual(checks.typeConfigs, ['tsconfig.json'])
  assert.equal(checks.npm, true)
})

test('built-in identity JSON and indirect seed/binding changes always verify source hashes and legacy migration', () => {
  for (const file of ['src/lib/ai/builtin-prompt-identities.json', 'src/lib/ai/prompt-seeds-core.ts',
    'src/lib/ai/prompt-seed-bindings-novel.ts', 'src/lib/types/prompt.ts']) {
    const checks = plan([file], present)
    assert.ok(checks.units.includes('tests/regression/R-I18N-prompt-identities.test.ts'), file)
    assert.ok(checks.typeConfigs.includes('tsconfig.json'), file)
    assert.equal(checks.npm, true)
  }
})

test('changed tests, deleted modules and schema changes have scoped checks', () => {
  const deleted = 'src/lib/old.ts'
  const checks = plan([deleted, 'src/lib/db/schema.ts', 'tests/db/schema.test.ts'], path => path !== deleted)
  assert.deepEqual(checks.units, ['tests/db/schema.test.ts', 'tests/registry/project-tables.test.ts', 'tests/regression/R-NW-0B-evidence.test.ts'])
  assert.ok(checks.typeConfigs.includes('tsconfig.json'))
  assert.deepEqual(checks.scripts, ['check:required-tables', 'check:ai-manual', 'check:i18n:novel-projection', 'check:i18n:builtin-projection', 'check:i18n:shared-captions', 'check:i18n:chat-action-instructions'])
  assert.equal(checks.npm, true)
})

test('direct consumers use the module path, including aliases and directories', () => {
  const files = ['tests/a.test.ts', 'tests/b.test.ts', 'tests/c.test.ts']
  const imports = [['@/lib/project'], ['../src/lib/project/index.js'], ['@/other/project']]
  assert.deepEqual(directTests(['src/lib/project/index.ts'], files, file => imports[files.indexOf(file)]), files.slice(0, 2))
})

test('the manual AVG media workflow owns its production harnesses; ordinary product unit tests stay scoped', () => {
  const list = 'scripts/quality/avg-media-harnesses.txt'
  const suites = readFileSync(list, 'utf8').trim().split(/\r?\n/)
  const visual = 'tests/regression/R-AVG-04A5-visual-planning-harness.test.ts'
  const unit = 'tests/regression/R-AVG-05A-production-assembly.test.ts'
  assert.ok(suites.includes(visual))
  assert.ok(suites.includes('tests/regression/R-AVG-05A-combined-media-stage.test.ts'))
  assert.ok(suites.includes('tests/regression/R-AVG-04A15-v5-current-assembly.test.ts'))
  assert.ok(suites.includes('tests/regression/R-AVG-04B-processed-sound-flow.test.ts'))
  assert.equal(suites.length, new Set(suites).size)
  assert.ok(suites.every(file => /^tests\/regression\/R-AVG-[a-zA-Z0-9-]+\.test\.ts$/.test(file) && existsSync(file)))
  assert.deepEqual(plan([...suites, unit], present).units, [unit])
  assert.deepEqual(directTests(['src/lib/product-production/plan.ts'], [...suites, unit],
    () => ['../../src/lib/product-production/plan']), [unit])
  assert.ok(plan([list], present).nodeTests.includes('scripts/quality/check-merge-scope.test.mjs'))
  const manualWorkflow = readFileSync('.github/workflows/avg-media.yml', 'utf8')
  assert.ok(manualWorkflow.includes('vitest run < ' + list))
  const mixed = 'tests/regression/R-OPEN-WORLD3-experience-design.test.ts'
  assert.deepEqual(plan([mixed], present).units, [mixed])
  assert.ok(manualWorkflow.includes('vitest run --tagsFilter manual-media ' + mixed))
})

test('ordinary PRs only trigger the scoped check and releases retain their tagged entry', () => {
  // Ruby may decode the Actions key "on" as the YAML 1.1 boolean true.
  const data = JSON.parse(execFileSync('ruby', ['-ryaml', '-rjson', '-e', `
    workflows = Dir['.github/workflows/*.yml'].to_h { |file|
      doc = YAML.load_file(file)
      events = doc.fetch('on') { doc.fetch(true) }
      [File.basename(file), events]
    }
    puts JSON.generate(workflows)
  `], { encoding: 'utf8' }))
  /** @param {string | object} value */
  const events = value => typeof value === 'string' ? [value] : Object.keys(value)
  assert.deepEqual(Object.keys(data).filter(file => events(data[file]).some(e => e === 'pull_request' || e === 'pull_request_target')), ['ci.yml'])
  assert.deepEqual(events(data['ci.yml']), ['pull_request'])
  assert.deepEqual(events(data['ttrpg-open-preview.yml']), ['workflow_dispatch'])
  assert.deepEqual(events(data['avg-media.yml']), ['workflow_dispatch'])
  assert.deepEqual(data['release.yml'].push.tags, ['v*'])
  for (const file of ['clients.yml', 'client-release-upgrade.yml']) assert.ok(events(data[file]).includes('workflow_call'))
})


test('a small selection stays local and wider selections partition every file exactly once', () => {
  assert.deepEqual(partitionUnits([]), [[]])
  assert.deepEqual(partitionUnits(['tests/a.test.ts', 'tests/a.test.ts']), [['tests/a.test.ts']])
  for (const [size, expected] of [[96, 1], [97, 2], [193, 3], [289, 4], [1157, 4]]) {
    const files = Array.from({ length: size }, (_, i) => `tests/regression/case-${i}.test.ts`)
    const groups = partitionUnits([...files, files[0]])
    assert.equal(groups.length, expected)
    assert.deepEqual(groups.flat().sort(), files.slice().sort())
    assert.deepEqual(groups, partitionUnits(files.reverse()))
    assert.ok(Math.max(...groups.map(xs => xs.length)) - Math.min(...groups.map(xs => xs.length)) <= 1)
  }
})

test('a runner reads only its group for the exact checked-out revision and rejects invalid plans', t => {
  const dir = mkdtempSync(join(tmpdir(), 'sf-scope-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const file = join(dir, 'plan.json')
  const one = 'tests/registry/project-tables.test.ts'
  const second = 'tests/regression/R-04-import-atomic-fk.test.ts'
  const head = 'test-head'
  /** @param {string[][]} groups */
  const save = groups => writeFileSync(file, JSON.stringify({ head, groups }))
  save([[one], [second]])
  assert.deepEqual(readUnitShard(file, '0', head), [one])
  assert.deepEqual(readUnitShard(file, '1', head), [second])
  assert.throws(() => readUnitShard(file, '2', head))
  assert.throws(() => readUnitShard(file, '0', 'other'))
  for (const invalid of [[], [[one], []], [[one], [one]], [[one], ['tests/not-a-suite.md']],
    [[one], ['tests/regression/R-AVG-04A5-visual-planning-harness.test.ts']]]) {
    save(invalid)
    assert.throws(() => readUnitShard(file, '0', head))
  }
})

test('only the aggregate publishes Changed files and rejects failed, cancelled or missing work', () => {
  const jobs = JSON.parse(execFileSync('ruby', ['-ryaml', '-rjson', '-e',
    "puts JSON.generate(YAML.load_file('.github/workflows/ci.yml').fetch('jobs'))"], { encoding: 'utf8' }))
  assert.deepEqual(jobs['changed-files'].needs, ['scope', 'unit'])
  assert.match(jobs['changed-files'].if, /always\(\)/)
  assert.match(jobs['changed-files'].name, /Unrelated label.*Changed files/)
  assert.equal(jobs.unit.strategy['fail-fast'], false)
  assert.equal(jobs.unit.needs, 'scope')
  const gate = jobs['changed-files'].steps[0].run
  const steps = /** @type {{run?: string}[]} */ (jobs.unit.steps)
  assert.deepEqual(steps.map(step => step.run).filter(Boolean), ['npm ci --no-audit --no-fund',
    'node scripts/quality/check-merge-scope.mjs --run-shard "$RUNNER_TEMP/changed-files-plan.json" "$PART"'])
  for (const scope of ['success', 'failure', 'cancelled', 'skipped']) {
    for (const shards of ['', '[]', '[0,1]', '[0,1,2]', '[0,1,2,3]']) {
      for (const units of ['success', 'skipped', 'cancelled', 'failure']) {
        const cmd = spawnSync('bash', ['-c', gate], { env: { ...process.env, SCOPE: scope, SHARDS: shards, UNITS: units } })
        assert.equal(cmd.status === 0, scope === 'success' && Boolean(shards)
          && (shards === '[]' ? units === 'skipped' : units === 'success'))
      }
    }
  }
})


test('registered context translations retain actual source readers, original bytes and durable citation callers', () => {
  for (const file of ['src/i18n/domains/registered-context/de.json', 'src/i18n/registered-context.ts', 'src/i18n/registered-context-source.ts', 'src/i18n/registered-context-catalogs.ts', 'src/lib/registry/types.ts', 'src/lib/registry/assemble-context.ts', 'src/lib/registry/context-sources.ts', 'src/lib/consistency/held-items.ts', 'src/lib/knowledge-ledger/knowledge-ledger.ts', 'src/lib/agent/consistency-agent.ts', 'src/lib/agent/run/consistency-audit-durable.ts', 'src/i18n/catalog-source-hashes.json', 'tests/fixtures/i18n/registered-context-legacy-v1.json']) {
    const selected = plan([file], present)
    for (const suite of ['tests/regression/R-I18N-registered-context.test.ts', 'tests/registry/assemble-context.test.ts', 'tests/regression/R-CONSISTENCY1-held-items.test.ts', 'tests/regression/R-CONSISTENCY2-knowledge-ledger.test.ts', 'tests/regression/R-I18N-consistency-requests.test.ts', 'tests/regression/R-MEMORY-CLOSE1-consistency-audit-durable.test.ts', 'tests/regression/R-AGENT6-consistency-agent.test.ts']) assert.ok(selected.units.includes(suite), `${file}: ${suite}`)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})


test('canon wrapper resources verify all predicates, immutable narrative views, exact citations and authoring/backup consumers', () => {
  for (const file of ['src/i18n/domains/registered-context/fr.json', 'src/i18n/registered-context-source.ts', 'src/i18n/registered-context.ts', 'src/i18n/registered-context-catalogs.ts', 'src/i18n/catalog-source-hashes.json', 'src/lib/registry/context-sources.ts', 'src/lib/registry/fact-predicate-registry.ts', 'src/lib/fact-ledger/setting-assertions.ts', 'src/lib/world-engine/narrative-context-text.ts', 'src/lib/world-engine/narrative-domain-context.ts', 'tests/fixtures/i18n/canon-context-legacy-v1.json']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-canon-context', 'R-CONSISTENCY3-world-constitution', 'R-NW-1C-context', 'R-NW-1C-adoption', 'R-NW-1B-domain-contract', 'R-NW-1B-confirmed-roundtrip', 'R-SFQA077-consistency-evidence-identity', 'R-MEMORY-CLOSE1-consistency-audit-durable']) assert.ok(selected.units.includes(`tests/regression/${suite}.test.ts`), `${file}: ${suite}`)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})


test('planning resources retain frozen continuity, legacy hashes, scene admission and durable/post-adoption consumers', () => {
  for (const file of ['src/i18n/domains/registered-context/fr.json', 'src/i18n/registered-context-source.ts', 'src/i18n/registered-context-catalogs.ts', 'src/i18n/registered-context.ts', 'src/i18n/catalog-source-hashes.json', 'src/lib/registry/assemble-context.ts', 'src/lib/registry/context-sources.ts', 'src/lib/types/detailed-outline.ts', 'src/lib/outline/planning-context-text.ts', 'src/lib/ai/chapter-memory/continuity-context.ts', 'src/lib/ai/chapter-memory/continuity-text.ts', 'src/lib/ai/chapter-memory/handoff-format.ts', 'tests/fixtures/i18n/planning-context-legacy-v1.json', 'tests/fixtures/i18n/planning-continuity-fixture.ts']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-planning-context', 'R-NS1-T4-canonical-continuity', 'R-NS1-T6-T7-continuity-envelope', 'R-CREL11-long-form-bounded-context', 'R-CHAPTER-POST-ADOPTION-LONG-V2', 'R-LFQ4-scene-tasks', 'R-LFQ6-scene-feedback', 'R-PIPELINE2-workshop', 'R-MEMORY-CLOSE1-consistency-audit-durable']) assert.ok(selected.units.includes(`tests/regression/${suite}.test.ts`), `${file}: ${suite}`)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('written progress resources retain original caps, memory eligibility, ownership and actual outline/relationship callers', () => {
  for (const path of ['src/i18n/domains/registered-context/de.json', 'src/i18n/registered-context.ts', 'src/i18n/catalog-source-hashes.json', 'src/lib/registry/context-sources.ts', 'src/lib/outline/planning-context-text.ts', 'tests/fixtures/i18n/written-progress-fixture.ts', 'tests/fixtures/i18n/written-progress-legacy-v1.json']) {
    const checks = plan([path], () => true)
    for (const expected of ['tests/regression/R-I18N-written-progress.test.ts', 'tests/regression/R-JUN17-B-outline-flow.test.ts', 'tests/regression/R-HARNESS60-character-relationship-durable.test.ts', 'tests/regression/R-PIPELINE2-workshop.test.ts']) assert.ok(checks.units.includes(expected), `${path}: ${expected}`)
    assert.ok(checks.typeConfigs.includes('tsconfig.json'))
  }
})

test('fact/dossier resources retain canonical fingerprints, source policy, eligibility and actual durable/Gateway callers', () => {
  for (const path of ['src/i18n/domains/registered-context/de.json', 'src/i18n/registered-context-source.ts', 'src/i18n/catalog-source-hashes.json', 'src/lib/registry/context-sources.ts', 'src/lib/fact-ledger/facts-context-text.ts', 'src/lib/memory/consistency-dossier.ts', 'src/lib/memory/consistency-dossier-text.ts', 'tests/fixtures/i18n/facts-dossier-fixture.ts', 'tests/fixtures/i18n/facts-dossier-legacy-v1.json', 'tests/fixtures/i18n/facts-dossier-deterministic-legacy-v1.json']) {
    const checks = plan([path], () => true)
    for (const expected of ['R-I18N-facts-dossier', 'R-MEMORY-9-consistency-dossier', 'R-NS4-current-facts', 'R-NS4-fact-predicate-registry', 'R-SFQA124-dossier-canon-eligibility', 'R-SFQA124-fact-confirmation', 'R-PROSE1-gateway-prose', 'R-MEMORY-CLOSE1-consistency-audit-durable']) assert.ok(checks.units.includes(`tests/regression/${expected}.test.ts`), `${path}: ${expected}`)
    assert.ok(checks.typeConfigs.includes('tsconfig.json'))
  }
})


test('narrative resource and source edits verify legacy hashes, scope, retrieval, stage constraints and actual durable consumers', () => {
  for (const path of ['src/i18n/domains/registered-context/fr.json', 'src/i18n/registered-context.ts', 'src/i18n/registered-context-source.ts', 'src/i18n/registered-context-catalogs.ts', 'src/i18n/catalog-source-hashes.json', 'src/lib/registry/context-sources.ts', 'src/lib/retrieval/retrieval.ts', 'src/lib/retrieval/summary-context-text.ts', 'src/lib/retrieval/index-errors.ts', 'src/lib/narrative/context-text.ts', 'src/lib/foreshadow/context.ts', 'src/lib/storyline/storyline-progress.ts', 'src/lib/storyline/progress-context-text.ts', 'src/lib/types/story-arc.ts', 'tests/fixtures/i18n/narrative-sources-fixture.ts', 'tests/fixtures/i18n/narrative-sources-legacy-v1.json']) {
    const checks = plan([path], () => true)
    for (const suite of ['R-I18N-narrative-sources', 'R-NS5-retrieval', 'R-NS5-embedding', 'R-C2-character-evidence', 'R-foreshadow-context', 'R-STORY-ARC-malformed-stages', 'R-HARNESS40-storyline-progress-agent', 'R-STAB-storyline-evidence-anchors', 'R-STAB-storyline-progress-model-contract', 'R-MEMORY-CLOSE1-consistency-audit-durable']) assert.ok(checks.units.includes(`tests/regression/${suite}.test.ts`), `${path}: ${suite}`)
    assert.ok(checks.typeConfigs.includes('tsconfig.json'))
  }
})


test('Gateway language edits verify exact old packets, session authority, tool capabilities, original evidence and formal callers', () => {
  for (const path of ['src/i18n/domains/registered-context/es.json', 'src/i18n/registered-context.ts', 'src/i18n/catalog-source-hashes.json', 'src/lib/context-gateway/execution.ts', 'src/lib/context-gateway/tool-session.ts', 'src/lib/context-gateway/context-text.ts', 'src/lib/agent/run/read-only-durable.ts', 'src/lib/agent/protocol.ts', 'src/lib/agent/runner.ts', 'src/lib/agent/context-gateway-tools.ts', 'src/lib/agent/world-query-tool-schema.ts', 'src/lib/agent/context-gateway-input.ts', 'src/lib/registry/types.ts', 'src/lib/prose/gateway-context.ts', 'src/lib/outline/gateway-context.ts', 'src/lib/outline/detail-gateway-context.ts', 'src/lib/agent/run/quality-review-durable.ts', 'src/lib/agent/run/quality-revision-durable.ts', 'src/components/editor/ChapterEditor.tsx', 'tests/fixtures/i18n/gateway-language-fixture.ts', 'tests/fixtures/i18n/gateway-language-legacy-v1.json']) {
    const checks = plan([path], () => true)
    for (const suite of ['R-I18N-gateway-language', 'R-CTXG7-gateway-execution', 'R-CTXG4-context-gateway-tools', 'R-CTXG6-context-evidence', 'R-CTXG8-owner-read-session', 'R-AGENT1-readonly-runner', 'R-HARNESS29-native-tool-transport', 'R-HARNESS1-readonly-durable-runner', 'R-PROSE1-gateway-prose', 'R-OUTLINE1-gateway-governance', 'R-DETAIL1-gateway-scene-merge', 'R-I18N-quality-requests', 'R-LFQ8-quality-revision-durable']) assert.ok(checks.units.includes(`tests/regression/${suite}.test.ts`), `${path}: ${suite}`)
    assert.ok(checks.typeConfigs.includes('tsconfig.json'))
  }
})

test('frozen instruction envelope resources retain exact legacy requests, explicit languages and formal history/durable consumers', () => {
  for (const file of ['src/i18n/domains/prompt-execution/fr.json', 'src/i18n/prompt-execution-text.ts', 'src/i18n/catalog-source-hashes.json', 'src/lib/agent/prompt-execution.ts', 'tests/fixtures/i18n/frozen-envelope-legacy-v1.json']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-frozen-prompt-locale', 'R-I18N-history-generation-requests', 'R-I18N-frozen-prompt-envelope', 'R-WEH0F-prompt-execution', 'R-WEH0F-prompt-durable-plan', 'R-BUG061-history-text-copilot', 'R-BUG061-history-events-copilot', 'R-BUG061-history-event-refine-copilot', 'R-BUG061-history-keyword-suggestions-copilot', 'R-BUG061-history-keyword-content-copilot', 'R-BUG061-history-keyword-refine-copilot', 'R-BUG061-history-joint-text']) assert.ok(selected.units.includes(`tests/regression/${suite}.test.ts`), `${file}: ${suite}`)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('complete history instructions and resource-only language edits check legacy packets, native templates, Gateway and formal consumers', () => {
  for (const file of ['src/i18n/domains/history-generation/es.json', 'src/i18n/history-generation.ts', 'src/i18n/history-generation-catalogs.ts', 'src/lib/agent/history-input-guidance.ts', 'src/lib/agent/history-authoring-context.ts', 'src/lib/agent/history-keyword-refine-copilot.ts', 'src/i18n/catalog-source-hashes.json', 'tests/fixtures/i18n/history-generation-legacy-v1.json']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-history-generation-requests', 'R-NW-0B-evidence', 'R-I18N-history-template-resources', 'R-I18N-frozen-prompt-envelope', 'R-I18N-gateway-language', 'R-WEH0F-prompt-execution', 'R-WEH0F-prompt-durable-plan', 'R-BUG061-history-text-copilot', 'R-BUG061-history-events-copilot', 'R-BUG061-history-event-refine-copilot', 'R-BUG061-history-keyword-suggestions-copilot', 'R-BUG061-history-keyword-content-copilot', 'R-BUG061-history-keyword-refine-copilot', 'R-BUG061-history-joint-text']) assert.ok(selected.units.includes(`tests/regression/${suite}.test.ts`), `${file}: ${suite}`)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('World history language and shared owner/source changes retain native packets, no-Work admission and original lifecycle consumers', () => {
  for (const file of ['src/i18n/domains/registered-context/de.json', 'src/i18n/domains/history-generation/fr.json', 'src/i18n/domains/prompt-execution/es.json', 'src/lib/registry/assemble-context.ts', 'src/lib/registry/context-sources.ts', 'src/lib/registry/types.ts', 'src/lib/context-gateway/execution.ts', 'src/lib/agent/run/owner-scope.ts', 'src/lib/agent/history-authoring-context.ts', 'src/lib/agent/prompt-execution.ts', 'src/i18n/catalog-source-hashes.json']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-world-history-integration', 'R-I18N-history-generation-requests', 'R-I18N-frozen-prompt-locale', 'R-BUG061-world-history-analysis', 'R-BUG061-world-history-master', 'R-BUG061-world-run-owner']) assert.ok(selected.units.includes(`tests/regression/${suite}.test.ts`), `${file}: ${suite}`)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('history host language, resource-only edits and persisted contracts check actual generation, restore, author adoption and bounded replan', () => {
  for (const file of ['src/i18n/domains/history-generation/fr.json', 'src/i18n/catalog-source-hashes.json', 'src/components/agent/useMasterCopilot.ts', 'src/components/history/HistoryTextAuthoring.tsx', 'src/lib/agent/orchestrator.ts', 'src/lib/agent/prompt-execution.ts', 'src/lib/agent/history-events-copilot.ts', 'src/lib/agent/run/master-durable.ts', 'src/lib/agent/run/master-worldview-v2.ts', 'src/lib/agent/run/contract.ts', 'src/lib/agent/run/ledger-portability.ts', 'src/lib/export/json-export.ts']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-history-host-language', 'R-I18N-history-durable-language', 'R-HARNESS24-bounded-replan']) assert.ok(selected.units.includes(`tests/regression/${suite}.test.ts`), `${file}: ${suite}`)
    assert.ok(selected.units.includes('tests/regression/R-I18N-history-language-click.test.tsx'), file)
    assert.ok(selected.units.includes('tests/regression/R-I18N-history-text-buttons.test.tsx'), file)
    assert.ok(selected.units.includes('tests/regression/R-I18N-history-click-contract.test.ts'), file)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('exact text comparison resource and renderer edits retain native UI, original source, worker validation and existing review consumers', () => {
  for (const file of ['src/i18n/domains/text-diff/de.json', 'src/i18n/text-diff.ts', 'src/i18n/catalog-source-hashes.json', 'src/components/worldview/WorldviewTextDiff.tsx', 'src/components/worldview/worldview-diff.worker.ts', 'src/components/worldview/worldview-text-diff.css', 'src/lib/agent/worldview-text-diff-v2.ts']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-shared-review-contract.test.ts', 'R-I18N-text-diff-ui.test.tsx', 'R-WORLDVIEW-DIFF-review.test.tsx', 'R-WORLDVIEW-DIFF-V2-sync-compat.test.tsx', 'R-WORLDVIEW-DIFF-source.test.ts', 'R-WORLDVIEW-DIFF-V2.test.ts', 'R-WORLDVIEW-DIFF-performance.test.ts']) assert.ok(selected.units.includes(`tests/regression/${suite}`), `${file}: ${suite}`)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('save resources and shared save barriers keep native failure identities, IME, durable proof, original diagnostics and explicit recovery checked', () => {
  for (const file of ['src/i18n/domains/local-save/fr.json', 'src/i18n/domains/inline-editor/es.json', 'src/i18n/domains/input-area/de.json', 'src/i18n/inline-editor.ts', 'src/i18n/input-area.ts', 'src/i18n/local-save.ts', 'src/i18n/author-save.ts', 'src/i18n/catalog-source-hashes.json', 'src/components/agent/CandidateSaveFeedback.tsx', 'src/components/longform/WorldSettingsLayout.tsx', 'src/components/shared/InlineEdit.tsx', 'src/components/shared/ResizableInputArea.tsx', 'src/lib/authoring/pending-edit-coordinator.ts', 'src/lib/authoring/save-errors.ts']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-shared-review-contract.test.ts', 'R-I18N-author-save-ui.test.tsx', 'R-I18N-markdown-ui.test.tsx', 'R-LOCAL-SAVE-candidates.test.tsx', 'R-LOCAL-SAVE-components.test.tsx', 'R-WEH0C-authoring-barrier.test.ts', 'R-STAB-pending-command-recovery.test.ts', 'R-050-work-info-save-feedback.test.tsx']) assert.ok(selected.units.includes(`tests/regression/${suite}`), `${file}: ${suite}`)
    for (const suite of ['R-I18N-inline-editor-ui.test.tsx', 'R-INLINE-SAVE-RECOVERY.test.tsx', 'R-INLINE-READ-RECOVERY.test.tsx', 'R-INPUT-AREA-components.test.tsx']) assert.ok(selected.units.includes(`tests/regression/${suite}`), `${file}: ${suite}`)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('history UI resource-only edits and canonical era metadata retain actual editor buffers, IDs, native empty states and prior shared controls', () => {
  for (const file of ['src/i18n/domains/history-ui/es.json', 'src/i18n/history-ui.ts', 'src/i18n/history-ui-failure.ts', 'src/i18n/history-agent-ui.ts', 'src/lib/history/ui-errors.ts', 'src/components/history/HistoryFailure.tsx', 'src/components/history/HistoryEraInput.tsx', 'src/components/history/HistoryOverviewTab.tsx', 'src/components/history/HistoryPanel.tsx', 'src/lib/types/history.ts', 'src/i18n/catalog-source-hashes.json']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-history-ui.test.tsx', 'R-I18N-inline-editor-ui.test.tsx', 'R-I18N-shared-review-contract.test.ts', 'R-I18N-history-text-buttons.test.tsx', 'R-I18N-history-text-candidate-ui.test.tsx', 'R-I18N-history-event-candidate-ui.test.tsx', 'R-I18N-history-keyword-candidate-ui.test.tsx', 'R-I18N-history-drafts-ui.test.tsx', 'R-I18N-history-agent-ui.test.tsx', 'R-I18N-history-agent-state.test.tsx', 'R-I18N-history-cards-ui.test.tsx', 'R-I18N-history-panel-ui.test.tsx', 'R-AUDIT6-history-ai-controller.test.tsx', 'R-SFQA125-history-retry.test.tsx', 'R-I18N-history-product-buttons.test.tsx']) assert.ok(selected.units.includes(`tests/regression/${suite}`), `${file}: ${suite}`)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('history guard resources and shared scope changes retain native failure identities, explicit read recovery, original author guards and lifecycle consumers', () => {
  for (const file of ['src/i18n/domains/history-errors/es.json', 'src/i18n/history-errors.ts', 'src/i18n/author-save.ts', 'src/lib/history/guard-errors.ts', 'src/lib/types/history.ts', 'src/stores/historical.ts', 'src/stores/_factories.ts', 'src/lib/registry/adopt.ts', 'src/components/history/HistoryPanel.tsx', 'src/i18n/catalog-source-hashes.json', 'tests/fixtures/i18n/history-errors-legacy-v1.json']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-history-guard-errors.test.ts', 'R-I18N-history-read-recovery.test.ts', 'R-I18N-history-panel-ui.test.tsx', 'R-LOCAL-SAVE-history.test.ts', 'R-SFQA061-M1-history-author-singleton.test.ts', 'R-SFQA003-world-history-scope.test.ts', 'R-BUG061-relative-history-date.test.ts']) assert.ok(selected.units.includes(`tests/regression/${suite}`), `${file}: ${suite}`)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('candidate error dictionaries and helper-only edits retain actual parser failures, source boundaries and native candidate panels', () => {
  for (const file of ['src/i18n/domains/history-errors/es.json', 'src/lib/history/guard-errors.ts', 'src/lib/history/event-creation-adoption.ts', 'src/lib/history/keyword-content.ts', 'tests/helpers/history-candidate-error-cases.ts', 'tests/helpers/history-error-assertions.ts', 'tests/fixtures/i18n/history-candidate-errors-legacy-v1.json']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-history-candidate-errors.test.ts', 'R-I18N-history-candidate-transaction-errors.test.ts', 'R-I18N-history-candidate-source-contract.test.ts', 'R-I18N-history-event-candidate-ui.test.tsx', 'R-I18N-history-keyword-candidate-ui.test.tsx', 'R-I18N-history-text-candidate-ui.test.tsx', 'R-I18N-history-read-recovery.test.ts']) assert.ok(selected.units.includes(`tests/regression/${suite}`), `${file}: ${suite}`)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('history analysis resources and frozen request edits retain legacy packets, strict native titles, durable recovery and actual retry/save callers', () => {
  for (const file of ['src/i18n/domains/history-analysis/es.json', 'src/i18n/history-analysis-source.ts', 'src/i18n/history-analysis-catalogs.ts', 'src/i18n/history-analysis.ts', 'src/i18n/prompts/fr.json', 'src/i18n/domains/prompt-library/de.json', 'src/i18n/prompt-library-labels.ts', 'src/i18n/domains/registered-context/de.json', 'src/lib/history/agent-baseline.ts', 'src/lib/history/ai-plan.ts', 'src/lib/agent/run/history-agent-durable.ts', 'src/components/history/useHistoryAI.ts', 'src/lib/registry/context-sources.ts', 'src/i18n/catalog-source-hashes.json', 'tests/fixtures/i18n/history-analysis-legacy-v1.json']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-history-analysis-instructions.test.ts', 'R-I18N-history-analysis-durable.test.ts', 'R-I18N-history-analysis-template-ui.test.tsx', 'R-HARNESS73-history-agent-durable.test.ts', 'R-AUDIT6-history-ai-plan.test.ts', 'R-I18N-history-template-resources.test.ts', 'R-I18N-run-instruction-language.test.ts', 'R-I18N-history-agent-state.test.tsx', 'R-AUDIT6-history-ai-controller.test.tsx', 'R-SFQA125-history-retry.test.tsx']) assert.ok(selected.units.includes(`tests/regression/${suite}`), `${file}: ${suite}`)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('history Copilot source and helper-only edits retain actual native admission, stale text adoption, raw drafts and registered packet guards', () => {
  for (const file of ['src/i18n/domains/history-errors/de.json', 'src/lib/agent/history-text-copilot.ts', 'src/lib/agent/history-events-copilot.ts', 'src/lib/agent/history-keyword-content-copilot.ts', 'src/lib/agent/history-authoring-context.ts', 'src/lib/registry/adopt.ts', 'tests/helpers/history-copilot-error-cases.ts', 'tests/fixtures/i18n/history-copilot-errors-legacy-v1.json']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-history-copilot-errors.test.ts', 'R-I18N-history-text-transaction-errors.test.ts', 'R-I18N-history-candidate-source-contract.test.ts', 'R-I18N-history-text-candidate-ui.test.tsx']) assert.ok(selected.units.includes(`tests/regression/${suite}`), `${file}: ${suite}`)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('history runtime identities and protocol-only resource/helper changes retain native errors and durable recovery consumers', () => {
  for (const file of ['src/lib/history/analysis-errors.ts', 'src/i18n/history-analysis-errors.ts', 'src/i18n/domains/history-analysis/fr.json', 'src/lib/agent/run/history-agent-durable.ts', 'tests/helpers/history-protocol-error-cases.ts', 'tests/fixtures/i18n/history-protocol-errors-legacy-v1.json']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-history-runtime-errors.test.ts', 'R-I18N-history-guard-errors.test.ts', 'R-I18N-history-analysis-durable.test.ts', 'R-HARNESS73-history-agent-durable.test.ts', 'R-AUDIT6-history-ai-controller.test.tsx', 'R-SFQA125-history-retry.test.tsx']) assert.ok(selected.units.includes(`tests/regression/${suite}`), `${file}: ${suite}`)
  }
})

test('Master cause retention and history error resources retain language switching and original owner clearing checks', () => {
  for (const file of ['src/components/agent/useMasterCopilot.ts', 'src/i18n/domains/history-errors/it.json', 'src/lib/history/analysis-errors.ts']) {
    const selected = plan([file], present)
    assert.ok(selected.units.includes('tests/regression/R-I18N-master-error-cause.test.tsx'), file)
    assert.ok(selected.units.includes('tests/regression/R-I18N-history-text-candidate-ui.test.tsx'), file)
  }
})

test('Master shell and registry changes retain six-language candidate, progress, source and owner/error checks', () => {
  for (const file of ['src/i18n/domains/master-ui/fr.json', 'src/i18n/master-ui-errors.ts', 'src/i18n/master-candidate-fields.ts', 'src/i18n/domain-error.ts', 'src/components/agent/ChatCopilotPanel.tsx', 'src/components/agent/CompanionPortrait.tsx', 'src/lib/agent/longform-next-request.ts', 'src/lib/agent/legacy-setting-history.ts', 'src/lib/registry/field-registry.ts', 'src/lib/registry/project-tables.ts', 'tests/fixtures/i18n/master-detail-legacy-v1.json', 'vite.config.ts']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-master-details.test.tsx', 'R-I18N-master-shell-source-contract.test.ts', 'R-I18N-domain-error.test.ts', 'R-I18N-master-error-cause.test.tsx', 'R-INPUT-AREA-consumers.test.tsx', 'R-MDREADER-051-candidates.test.tsx', 'R-EDITOR7-save-and-history.test.tsx', 'R-LONGFORM-agent-experience.test.ts', 'R-LONGFORM-agent-post-adoption.test.ts']) assert.ok(selected.units.includes(`tests/regression/${suite}`), `${file}: ${suite}`)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('Voice dictionaries and settings retain six-language capture, cancellation, limited transport and browser-only acceptance checks', () => {
  for (const file of ['src/i18n/domains/voice-errors/es.json', 'src/i18n/domains/master-ui/de.json', 'src/i18n/voice-errors.ts', 'src/lib/longform-voice/session.ts', 'src/components/agent/useCompanionVoice.ts', 'src/components/agent/CompanionSettings.tsx', 'src/components/character-interaction/useChatVoice.ts', 'src/stores/companion.ts', 'src/i18n/catalog.json', 'vite.config.ts']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-voice-locale.test.tsx', 'R-I18N-companion-settings.test.tsx', 'R-I18N-master-shell-source-contract.test.ts', 'R-LONGFORM-voice-session.test.ts', 'R-LONGFORM-voice-contract.test.ts', 'R-CHAT-07-voice-player.test.tsx']) assert.ok(selected.units.includes(`tests/regression/${suite}`), `${file}: ${suite}`)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('parameterized runtime messages retain original leaves, typed guards, actual Hook refusals and registry roundtrips', () => {
  for (const file of ['src/i18n/master-message-presentation.ts', 'src/i18n/master-budget-messages.ts', 'src/i18n/master-ui-errors.ts', 'src/i18n/domains/master-ui/de.json', 'src/components/agent/MasterMessageText.tsx', 'src/components/agent/useMasterCopilot.ts', 'src/components/agent/ChatCopilotPanel.tsx', 'tests/helpers/master-message-cases.ts', 'tests/fixtures/i18n/master-runtime-guards-legacy-v1.json', 'src/i18n/catalog-source-hashes.json']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-master-runtime.test.tsx', 'R-I18N-master-runtime-hook.test.tsx', 'R-I18N-master-message-presentation.test.ts', 'R-I18N-master-message-roundtrip.test.ts', 'R-AGENT1-chat-copilot-ui.test.tsx']) assert.ok(selected.units.includes(`tests/regression/${suite}`), `${file}: ${suite}`)
  }
})

test('frozen evidence changes select read-only projection and legacy byte compatibility checks', () => {
  for (const file of ['src/i18n/master-evidence.ts', 'src/i18n/prompt-evidence.ts', 'src/i18n/prompt-library-labels.ts', 'src/i18n/domains/master-ui/fr.json', 'src/i18n/domains/prose-generation/es.json', 'src/i18n/domains/prompt-library/it.json', 'src/components/agent/HarnessEvidencePanel.tsx', 'src/components/shared/PromptInfluenceInfo.tsx', 'src/lib/agent/harness-evidence.ts', 'src/lib/agent/prompt-execution.ts', 'src/lib/ai/adapters/prompt-guards.ts', 'src/lib/ai/adapters/chapter-adapter.ts', 'src/i18n/catalog-source-hashes.json', 'tests/fixtures/i18n/master-harness-evidence-legacy-v1.json', 'vite.config.ts']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-master-evidence.test.tsx', 'R-I18N-master-shell-source-contract.test.ts', 'R-WEH0G-harness-evidence-ui.test.tsx']) assert.ok(selected.units.includes(`tests/regression/${suite}`), `${file}: ${suite}`)
  }
})

test('Owned Master message changes retain native projection, real persistence bounds and captured stop/timeout Hook paths', () => {
  for (const file of ['src/i18n/master-message-presentation.ts', 'src/i18n/domains/master-ui/it.json', 'src/components/agent/useMasterCopilot.ts', 'src/components/agent/ChatCopilotPanel.tsx', 'src/lib/registry/project-tables.ts', 'tests/fixtures/i18n/master-system-messages-legacy-v1.json', 'vite.config.ts']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-master-message-presentation.test.ts', 'R-I18N-master-message-roundtrip.test.ts', 'R-I18N-master-system-message-hook.test.tsx']) assert.ok(selected.units.includes(`tests/regression/${suite}`), `${file}: ${suite}`)
  }
})

test('planner and work-status resource changes retain complete six-language host requests and original dialogue bytes', () => {
  for (const file of ['src/i18n/domains/master-generation/fr.json', 'src/i18n/master-generation.ts', 'src/i18n/master-generation-catalogs.ts', 'src/i18n/master-planner-messages.ts', 'src/i18n/domains/registered-context/es.json', 'src/i18n/registered-context.ts', 'src/i18n/registered-context-source.ts', 'src/i18n/registered-context-catalogs.ts', 'src/lib/agent/orchestrator.ts', 'src/lib/agent/conversations.ts', 'src/lib/agent/read-sources.ts', 'src/lib/agent/tool-registry.ts', 'src/lib/agent/types.ts', 'src/i18n/catalog-source-hashes.json', 'tests/fixtures/i18n/master-planner-legacy-v1.json', 'tests/fixtures/i18n/master-planning-dialogue-legacy-v1.json', 'tests/fixtures/i18n/master-work-status-legacy-v1.json']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-master-planner-language.test.ts', 'R-I18N-master-planner-host.test.ts', 'R-I18N-master-work-status.test.ts']) assert.ok(selected.units.includes(`tests/regression/${suite}`), `${file}: ${suite}`)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('complete core assets retain source, protocol, option and authored-copy checks after resource-only changes', () => {
  for (const file of ['src/i18n/prompts/de.json', 'src/i18n/builtin-prompts.ts', 'src/i18n/prompt-contract.mjs', 'src/lib/ai/prompt-seeds.ts', 'src/lib/ai/prompt-seeds-core.ts', 'src/lib/ai/prompt-seeds-tools.ts', 'src/lib/ai/prompt-seeds-content-methods.ts', 'src/lib/ai/prompt-engine.ts', 'src/lib/ai/prompt-parameter-labels.ts', 'src/lib/ai/prompt-template-exchange.ts', 'src/lib/types/prompt.ts', 'src/lib/agent/prompt-execution.ts', 'tests/fixtures/i18n/master-core-template-resources-v1.json']) {
    assert.ok(plan([file], present).units.includes('tests/regression/R-I18N-master-core-templates.test.ts'), file)
  }
})

test('core generation and frozen language changes retain real six-language requests, old packets and durable candidates', () => {
  for (const file of ['src/i18n/domains/master-generation/de.json', 'src/i18n/master-generation.ts', 'src/i18n/master-generation-catalogs.ts', 'src/i18n/core-generation.ts', 'src/i18n/catalog-source-hashes.json', 'src/lib/agent/core-input-guidance.ts', 'src/lib/agent/character-copilot.ts', 'src/lib/agent/story-core-copilot.ts', 'src/lib/agent/orchestrator.ts', 'src/lib/agent/run/master-durable.ts', 'src/lib/agent/prompt-execution.ts', 'src/lib/agent/skill-registry.ts', 'src/lib/agent/context-policy.ts', 'src/lib/ai/adapters/character-adapter.ts', 'src/lib/character/character-dimensions.ts', 'src/lib/registry/field-registry.ts', 'tests/fixtures/i18n/core-runtime-legacy-v1.json', 'tests/fixtures/i18n/core-plan-legacy-v1.json']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-core-host-language.test.ts', 'R-I18N-core-plan-language.test.ts', 'R-I18N-core-durable-language.test.ts']) assert.ok(selected.units.includes(`tests/regression/${suite}`), `${file}: ${suite}`)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('story field presentation changes retain native clicks, stable targets, old formatter bytes and local-save behavior', () => {
  for (const file of ['src/i18n/domains/master-ui/fr.json', 'src/i18n/story-core-presentation.ts', 'src/i18n/master-candidate-label.ts', 'src/i18n/catalog-source-hashes.json', 'src/components/worldview/StoryCorePanel.tsx', 'src/components/worldview/WorldviewReadBoundary.tsx', 'src/components/shared/AIFieldModeTabs.tsx', 'src/components/agent/ChatCopilotPanel.tsx', 'src/lib/agent/story-core-copilot.ts', 'src/lib/agent/field-generation-request-mode.ts', 'tests/fixtures/i18n/story-core-presentation-legacy-v1.json']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-story-core-presentation.test.ts', 'R-I18N-story-core-ui.test.tsx', 'R-HARNESS31-story-core-panel-ui.test.tsx', 'R-HARNESS31-story-core-agent.test.ts', 'R-LOCAL-SAVE-story-core.test.ts']) assert.ok(selected.units.includes(`tests/regression/${suite}`), `${file}: ${suite}`)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('inspiration changes retain whole preparation assets,all seven captured requests and actual durable transport checks', () => {
  for (const file of ['src/i18n/prompts/fr.json', 'src/i18n/domains/master-generation/de.json', 'src/i18n/domains/registered-context/es.json', 'src/i18n/domains/master-ui/it.json', 'src/i18n/master-candidate-label.ts', 'src/i18n/registered-context.ts', 'src/lib/agent/inspiration-copilot.ts', 'src/lib/agent/skill-registry.ts', 'src/lib/agent/core-input-guidance.ts', 'src/lib/agent/orchestrator.ts', 'src/lib/agent/run/master-durable.ts', 'src/lib/inspiration/preparation.ts', 'src/lib/inspiration/workspace.ts', 'src/lib/registry/context-sources.ts', 'src/lib/ai/inspiration-reverse.ts', 'src/lib/ai/prompt-seeds-preparation.ts', 'src/i18n/catalog-source-hashes.json', 'tests/helpers/inspiration-i18n-fixture.ts', 'tests/fixtures/i18n/inspiration-preparation-resources-v1.json', 'tests/fixtures/i18n/inspiration-preparation-runtime-legacy-v1.json', 'tests/fixtures/i18n/inspiration-fusion-legacy-v1.json']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-inspiration-preparation-resources.test.ts', 'R-I18N-inspiration-generation.test.ts', 'R-I18N-inspiration-durable-language.test.ts']) assert.ok(selected.units.includes(`tests/regression/${suite}`), `${file}: ${suite}`)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('inspiration resources and saved-template changes retain native projection, untouched authored drafts, actual click barriers and owner guards', () => {
  for (const file of ['src/i18n/prompts/fr.json', 'src/i18n/domains/master-generation/de.json', 'src/i18n/inspiration-request.ts', 'src/i18n/builtin-prompts.ts', 'src/i18n/catalog-source-hashes.json', 'src/hooks/useInspirationPromptConfig.ts', 'src/hooks/useIncrementalInspiration.ts', 'src/lib/inspiration/prompt-selection-locale.ts', 'src/lib/agent/prompt-execution.ts', 'src/components/agent/useMasterCopilot.ts', 'src/components/project/InspirationPanel.tsx', 'tests/fixtures/i18n/inspiration-snapshot-legacy-v1.json', 'tests/fixtures/i18n/inspiration-ui-requests-legacy-v1.json']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-inspiration-request-snapshot.test.ts', 'R-I18N-inspiration-config-language.test.tsx', 'R-I18N-inspiration-click-language.test.tsx', 'R-I18N-history-language-click.test.tsx', 'R-SFQA059-inspiration-prompt-config-ui.test.tsx', 'R-SFQA059060-inspiration-hook.test.tsx', 'R-HARNESS34-inspiration-panel-ui.test.tsx']) assert.ok(selected.units.includes(`tests/regression/${suite}`), `${file}: ${suite}`)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})


test('inspiration UI changes retain native pages, legacy exports/errors and actual direction state with owner guards', () => {
  for (const file of ['src/i18n/domains/inspiration-ui/de.json', 'src/i18n/inspiration-errors.ts', 'src/i18n/inspiration-ui.ts', 'src/i18n/inspiration-export.ts', 'src/i18n/inspiration-presentation.ts', 'src/i18n/inspiration-request.ts', 'src/components/project/InspirationPanel.tsx', 'src/components/project/InspirationFailure.tsx', 'src/components/project/InspirationFusionReview.tsx', 'src/components/project/InspirationSingleResult.tsx', 'src/components/project/InspirationMultiWorldResult.tsx', 'src/hooks/useIncrementalInspiration.ts', 'src/lib/inspiration/direction-choice.ts', 'src/lib/inspiration/workspace.ts', 'src/stores/inspiration-workspace.ts', 'src/i18n/catalog-source-hashes.json', 'tests/fixtures/i18n/inspiration-direction-legacy-v1.json', 'tests/fixtures/i18n/inspiration-errors-legacy-v1.json', 'tests/fixtures/i18n/inspiration-export-legacy-v1.json']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-inspiration-presentation.test.ts', 'R-I18N-inspiration-ui.test.tsx', 'R-I18N-inspiration-ui-source-contract.test.ts', 'R-I18N-inspiration-click-language.test.tsx', 'R-HARNESS34-inspiration-panel-ui.test.tsx', 'R-CM1-inspiration-workspace.test.ts', 'R-CM1-inspiration-fusion-ui.test.tsx', 'R-SFQA059060-inspiration-writes.test.ts']) assert.ok(selected.units.includes(`tests/regression/${suite}`), `${file}: ${suite}`)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'))
  }
})

test('stream resources and built-in resolution retain raw example writes, native instructions and candidate finalization', () => {
  for (const file of ['src/i18n/domains/stream-ui/fr.json', 'src/i18n/stream-ui.ts', 'src/i18n/stream-legacy-status.ts', 'src/i18n/builtin-prompts.ts', 'src/lib/ai/builtin-prompt-signature.ts', 'src/stores/prompt.ts', 'src/i18n/catalog-source-hashes.json', 'src/components/shared/AIStreamOutput.tsx', 'src/components/scene/SceneVerifyPanel.tsx']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-stream-ui.test.tsx', 'R-I18N-inspiration-ui-source-contract.test.ts', 'R-I18N-prompt-localization.test.ts', 'R-AI-CANDIDATE-DRAFT-SAVE.test.tsx', 'R-AI-STREAM-CANDIDATE-FINALIZATION.test.tsx']) assert.ok(selected.units.includes(`tests/regression/${suite}`), `${file}: ${suite}`)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'))
  }
})


test('world-field resources retain six complete templates, all eighteen methods, stable choices and authored exchange', () => {
  for (const file of ['src/i18n/prompts/en.json', 'src/i18n/prompts/de.json', 'src/i18n/prompts/catalog.json', 'src/i18n/builtin-prompts.ts', 'src/i18n/prompt-contract.mjs', 'src/lib/ai/prompt-seeds.ts', 'src/lib/ai/prompt-seeds-core.ts', 'src/lib/ai/prompt-seeds-genre-packs.ts', 'src/lib/ai/prompt-seeds-content-methods.ts', 'src/lib/ai/prompt-engine.ts', 'src/lib/ai/prompt-parameter-labels.ts', 'src/lib/ai/prompt-template-exchange.ts', 'src/lib/creation/worldview-content-skill.ts', 'src/lib/types/prompt.ts', 'tests/fixtures/i18n/world-field-resources-v1.json']) {
    const selected = plan([file], present)
    assert.ok(selected.units.includes('tests/regression/R-I18N-world-field-resources.test.ts'), file)
    assert.ok(existsSync('tests/regression/R-I18N-world-field-resources.test.ts'))
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})


test('world field language changes retain complete old instructions, current/native V1/V2 transport, resource version and owner/recovery guards', () => {
  for (const file of ['src/i18n/domains/world-field-generation/fr.json', 'src/i18n/world-field-generation.ts', 'src/i18n/world-field-generation-catalogs.ts', 'src/i18n/index.ts', 'src/i18n/catalog-source-hashes.json', 'src/i18n/master-candidate-label.ts', 'src/lib/agent/core-input-guidance.ts', 'src/lib/agent/orchestrator.ts', 'src/lib/agent/skill-registry.ts', 'src/lib/agent/world-field-template.ts', 'src/lib/agent/worldview-field-copilot.ts', 'src/lib/agent/worldview-field-v2-contract.ts', 'src/lib/agent/worldview-expansion-runtime.ts', 'src/lib/agent/run/worldview-field-v2-durable.ts', 'src/lib/agent/run/master-worldview-v2.ts', 'src/components/worldview/WorldviewAgentControls.tsx', 'tests/fixtures/i18n/world-field-instructions-legacy-v1.json']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-world-field-instructions.test.ts', 'R-I18N-world-field-runtime.test.ts', 'R-HARNESS32-worldview-field-agent.test.ts', 'R-WORLDVIEW-FIELD-V2.test.ts', 'R-WORLDVIEW-FIELD-V2-ui.test.tsx']) {
      const path = 'tests/regression/' + suite
      assert.ok(selected.units.includes(path), file + ': ' + path)
      assert.ok(existsSync(path), path)
    }
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})

test('world field UI resources and renderers retain native switching, exact raw leaves, candidate ownership and real panel paths', () => {
  for (const path of ['src/i18n/domains/world-field-ui/fr.json', 'src/i18n/world-field-ui.ts', 'src/i18n/world-field-ui-catalogs.ts',
    'src/i18n/world-field-generation.ts','src/i18n/world-field-generation-catalogs.ts','src/i18n/domains/world-field-generation/de.json','src/i18n/world-field-reason-witnesses.json','src/lib/ai/author-length-revision.ts','src/i18n/index.ts', 'src/i18n/catalog-source-hashes.json', 'src/i18n/master-candidate-label.ts',
    'src/components/worldview/WorldviewAgentControls.tsx', 'src/components/worldview/WorldviewFieldCandidateReview.tsx',
    'src/components/worldview/WorldviewOriginPanel.tsx', 'src/components/worldview/WorldviewNaturalPanel.tsx']) {
    const selected=plan([path],existsSync)
    for(const suite of ['R-I18N-world-field-ui-cold.test.ts','R-I18N-world-field-ui-reasons.test.ts','R-I18N-world-field-ui-source-contract.test.ts','R-WORLDVIEW-FIELD-V2-ui.test.tsx',
      'R-RACE3-worldview-candidate-review.test.tsx','R-HARNESS32-worldview-panels-ui.test.tsx','R-I18N-language-state.test.ts'])
      assert.ok(selected.units.includes('tests/regression/'+suite),path+': '+suite)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'),path)
  }
})

test('world panel metadata and Codex labels keep native inputs, source-owned defaults, scopes and failed-save retries', () => {
  for(const path of ['src/i18n/domains/world-field-ui/es.json','src/i18n/domains/codex-ui/fr.json','src/i18n/world-panel-presentation.ts','src/i18n/codex-ui.ts',
    'src/i18n/catalog-source-hashes.json','src/i18n/world-field-generation.ts','src/components/worldview/WorldviewOriginPanel.tsx',
    'src/components/worldview/WorldviewOriginSidebar.tsx','src/components/worldview/WorldviewNaturalPanel.tsx','src/components/worldview/WorldviewHumanityPanel.tsx',
    'src/components/codex/CodexSearchBar.tsx','src/lib/types/codex.ts','src/lib/codex/search.ts','tests/fixtures/i18n/world-panel-presentation-legacy-v1.json']){
    const selected=plan([path],existsSync)
    for(const suite of ['R-I18N-world-panels-presentation.test.ts','R-I18N-world-panels-source-contract.test.ts',
      'R-I18N-world-panels-ui.test.tsx','R-I18N-codex-search-ui.test.tsx','R-HARNESS32-worldview-panels-ui.test.tsx','R-AUDIT6-worldview-origin-sidebar.test.tsx'])
      assert.ok(selected.units.includes('tests/regression/'+suite),path+': '+suite)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'),path)
  }
})

test('Codex field translation preserves canonical schemas, drafts, original values and owner writes', () => {
  for (const path of ['src/i18n/domains/codex-fields/es.json', 'src/i18n/domains/codex-ui/fr.json',
    'src/i18n/codex-fields.ts', 'src/i18n/codex-ui.ts', 'src/i18n/catalog-source-hashes.json',
    'src/lib/types/codex.ts', 'src/components/codex/CodexCategoryFieldsEditor.tsx',
    'src/components/codex/CodexEntryDetail.tsx', 'src/components/codex/useCodexEntryDraft.ts',
    'tests/fixtures/i18n/codex-builtins-legacy-v1.json']) {
    const selected = plan([path], existsSync)
    for (const suite of ['R-I18N-codex-fields.test.ts', 'R-I18N-codex-fields-source-contract.test.ts',
      'R-I18N-codex-fields-ui.test.tsx', 'R-AUDIT6-codex-views.test.tsx',
      'R-LOCAL-SAVE-codex.test.tsx', 'R-MDREADER-051-codex.test.tsx', 'R-CULTIVATION-775-read-failure.test.tsx',
      'R-HARNESS70-codex-panel-ui.test.tsx', 'R-CODEX-EXTRACTION-V2-panel.test.tsx'])
      assert.ok(selected.units.includes('tests/regression/' + suite), path + ': ' + suite)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), path)
  }
})

test('Codex instruction metadata retains legacy roots and strict immutable language identity', () => {
  for (const path of ['src/lib/agent/run/codex-instruction-language.ts',
    'src/lib/agent/run/codex-extraction-v2-contract.ts', 'tests/fixtures/i18n/codex-root-legacy-v1.json']) {
    const selected = plan([path], existsSync)
    for (const suite of ['R-I18N-codex-instruction-language.test.ts',
      'R-CODEX-EXTRACTION-V2-budget-plan.test.ts', 'R-CODEX-EXTRACTION-V2-compatibility.test.ts',
      'R-CODEX-EXTRACTION-V2-durable.test.ts'])
      assert.ok(selected.units.includes('tests/regression/' + suite), path + ': ' + suite)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), path)
  }
})

test('full Codex templates keep every category method, source control and author-original boundary', () => {
  for (const path of ['src/i18n/prompts/fr.json', 'src/i18n/prompts/catalog.json',
    'src/i18n/builtin-prompts.ts', 'src/i18n/prompt-contract.mjs', 'src/lib/ai/prompt-seeds-tools.ts',
    'src/lib/ai/prompt-seeds-content-methods.ts', 'src/lib/creation/world-entry-content-skill.ts',
    'tests/fixtures/i18n/codex-content-resources-v1.json']) {
    const selected = plan([path], existsSync)
    assert.ok(selected.units.includes('tests/regression/R-I18N-codex-content-resources.test.ts'), path)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), path)
  }
})

test('Codex panel and complete requests retain captured language, legacy checkpoints and canonical presentation', () => {
  for (const path of ['src/i18n/domains/codex-generation/de.json', 'src/i18n/domains/codex-ui/en.json',
    'src/i18n/codex-generation.ts', 'src/i18n/codex-panel-ui.ts', 'src/i18n/codex-fields.ts', 'src/i18n/canon-context.ts',
    'src/components/codex/CodexPanel.tsx', 'src/lib/codex/extraction.ts', 'src/lib/ai/codex-context.ts',
    'src/lib/ai/adapters/structured-extract-adapter.ts', 'src/lib/registry/context-sources.ts',
    'src/lib/context-gateway/canon-provider.ts', 'src/lib/agent/run/codex-instruction-language.ts',
    'src/lib/agent/run/codex-extraction-request.ts', 'src/lib/agent/run/codex-extraction-durable.ts',
    'src/lib/agent/run/codex-extraction-v2-runtime.ts', 'src/lib/agent/run/codex-extraction-v2-contract.ts',
    'tests/fixtures/i18n/codex-request-legacy-v1.json', 'tests/fixtures/i18n/codex-run-legacy-v1.json']) {
    const selected = plan([path], existsSync)
    for (const suite of ['R-I18N-codex-generation.test.ts', 'R-I18N-codex-panel-contract.test.ts',
      'R-I18N-codex-panel-ui.test.tsx', 'R-I18N-codex-canon-presentation.test.ts', 'R-I18N-canon-presentation.test.ts',
      'R-HARNESS70-codex-extraction-durable.test.ts', 'R-HARNESS70-codex-panel-ui.test.tsx',
      'R-CODEX-EXTRACTION-V2-panel.test.tsx', 'R-CODEX-EXTRACTION-V2-durable.test.ts'])
      assert.ok(selected.units.includes('tests/regression/' + suite), path + ': ' + suite)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), path)
  }
})

test('power editing and original durable tasks retain one captured language, stable stages, old evidence and author confirmation', () => {
  for (const path of ['src/i18n/domains/power-authoring/fr.json', 'src/i18n/power-authoring.ts',
    'src/lib/cultivation/power-instruction-language.ts', 'src/lib/cultivation/power-authoring-contract.ts',
    'src/lib/cultivation/power-authoring-adoption.ts', 'src/lib/agent/power-authoring-copilot.ts',
    'src/lib/agent/orchestrator.ts', 'src/lib/agent/run/master-durable.ts', 'src/stores/cultivation.ts',
    'src/components/worldview/PowerSystemDetails.tsx', 'src/components/worldview/CultivationSystemsPanel.tsx',
    'src/components/worldview/PowerAuthoringControls.tsx', 'tests/fixtures/i18n/power-language-fixture.ts',
    'tests/fixtures/i18n/power-request-legacy-v1.json']) {
    const selected = plan([path], existsSync)
    for (const suite of ['R-I18N-power-generation.test.ts', 'R-I18N-power-ui.test.tsx',
      'R-BUG048-power-authoring-copilot.test.ts', 'R-BUG048-power-authoring-contract.test.ts',
      'R-BUG048-power-authoring-adoption.test.ts', 'R-BUG048-power-record-authority.test.ts',
      'R-LOCAL-SAVE-cultivation-panel.test.tsx', 'R-LOCAL-SAVE-cultivation.test.ts',
      'R-LOCAL-SAVE-power.test.ts', 'R-POWER-unified-origin.test.ts'])
      assert.ok(selected.units.includes('tests/regression/' + suite), path + ': ' + suite)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), path)
  }
})


test('world-rule native taxonomy, preview, drafts and original CAS writer stay connected to source and language changes', () => {
  for (const path of ['src/i18n/domains/world-rules-ui/es.json', 'src/i18n/domains/registered-context/de.json',
    'src/i18n/world-rules-ui.ts', 'src/i18n/catalog-source-hashes.json', 'src/lib/types/world-rules.ts',
    'src/lib/ai/world-rules-context-text.ts', 'src/lib/ai/world-rules-manifest.ts', 'src/stores/world-rules.ts',
    'src/components/worldview/WorldRulesPanel.tsx', 'src/components/worldview/WorldRulesNavigation.tsx',
    'src/components/worldview/WorldRuleEntryEditor.tsx', 'tests/fixtures/i18n/world-rules-ui-source-v1.json',
    'tests/fixtures/i18n/world-rules-v1.json']) {
    const selected = plan([path], existsSync)
    for (const suite of ['R-I18N-world-rules-presentation.test.ts', 'R-I18N-world-rules-ui.test.tsx',
      'R-I18N-world-rules-context.test.ts', 'R-SFQA121-world-rule-persistence.test.tsx', 'R-AUDIT6-world-rules-views.test.tsx'])
      assert.ok(selected.units.includes('tests/regression/' + suite), path + ': ' + suite)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), path)
  }
})


test('character native full requests and existing candidates remain connected to resources, target metadata and durable owner checks', () => {
  for (const path of ['src/i18n/domains/character-authoring/fr.json', 'src/i18n/character-authoring.ts',
    'src/i18n/catalog-source-hashes.json', 'src/i18n/master-candidate-label.ts',
    'src/i18n/domains/prose-generation/en.json', 'src/i18n/domains/registered-context/de.json',
    'src/i18n/prose-generation.ts', 'src/i18n/registered-context.ts', 'src/i18n/registered-context-source.ts',
    'src/lib/agent/skill-registry.ts', 'src/lib/ai/adapters/prompt-guards.ts', 'src/lib/character/instruction-language.ts',
    'src/lib/character/character-dimensions.ts', 'src/lib/agent/character-supplement-copilot.ts',
    'src/lib/agent/character-lifecycle-copilot.ts', 'src/lib/agent/orchestrator.ts', 'src/lib/agent/run/master-durable.ts',
    'src/components/character/CharacterSupplementAction.tsx', 'src/components/character/CharacterLifecycleAction.tsx',
    'src/components/character/CharacterDimensionPicker.tsx', 'tests/fixtures/i18n/character-language-fixture.ts',
    'tests/fixtures/i18n/character-request-legacy-v1.json']) {
    const selected = plan([path], existsSync)
    for (const suite of ['R-I18N-character-generation.test.ts', 'R-I18N-character-ui.test.tsx',
      'R-HARNESS38-character-supplement-agent.test.ts', 'R-HARNESS38-character-supplement-ui.test.tsx',
      'R-CHAR1-character-gateway-contract.test.ts', 'R-CHAR1-character-lifecycle-ui.test.tsx',
      'R-C1-character-supplement.test.ts', 'R-CHARACTER-state-card-owner.test.ts', 'R-CHARACTER-author-save-boundary.test.ts'])
      assert.ok(selected.units.includes('tests/regression/' + suite), path + ': ' + suite)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), path)
  }
})
test('all character panels and acknowledged fields keep six-language drafts, native errors and the original save boundaries connected', () => {
  for (const path of ['src/i18n/domains/character-ui/it.json', 'src/i18n/domains/local-save/de.json',
    'src/i18n/character-ui.ts', 'src/i18n/acknowledged-field.ts', 'src/i18n/catalog-source-hashes.json',
    'src/components/shared/AcknowledgedTextField.tsx', 'src/stores/character.ts', 'src/lib/agent/character-copilot.ts',
    'src/lib/character/character-axes.ts', 'src/lib/character/character-dimensions.ts', 'src/i18n/character-authoring.ts',
    'src/lib/types/state-card.ts', 'src/i18n/state-card-source.ts',
    ...['AxesPicker', 'DetailCard', 'DimensionFields', 'ExtraPanel', 'MinorPanel', 'NPCPanel', 'Panel', 'ReadStatus', 'StatusPanel', 'WorldAffiliations'].map(name => 'src/components/character/Character' + name + '.tsx'),
    'tests/fixtures/i18n/character-panels-source-v1.json', 'tests/fixtures/i18n/character-panel-request-v1.json']) {
    const selected = plan([path], existsSync)
    for (const suite of ['R-I18N-character-panels-ui.test.tsx', 'R-I18N-character-create-ui.test.tsx', 'R-I18N-character-panels-source-contract.test.ts',
      'R-I18N-acknowledged-field-ui.test.tsx', 'R-I18N-core-durable-language.test.ts',
      'R-HARNESS33-character-panel-ui.test.tsx', 'R-AUDIT6-character-detail-card.test.tsx',
      'R-CF20260703-6-character-dimension-draft.test.tsx', 'R-R1-character-axes.test.ts',
      'R-CHARACTER-author-save-boundary.test.ts', 'R-CHARACTER-state-card-owner.test.ts',
      'R-MDREADER-051-acknowledged-descriptions.test.tsx', 'R-LOCAL-SAVE-record-text.test.ts'])
      assert.ok(selected.units.includes('tests/regression/' + suite), path + ': ' + suite)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), path)
  }
})
test('character plot/revision and creative-rule full resources remain connected to compiled methods, stable choices and original Skill contracts', () => {
  for (const file of ['src/i18n/prompts/catalog.json', ...['en', 'fr', 'de', 'it', 'es'].map(locale => 'src/i18n/prompts/' + locale + '.json'),
    'src/i18n/builtin-prompts.ts', 'src/i18n/prompt-contract.mjs', 'src/lib/ai/prompt-seeds.ts',
    'src/lib/ai/prompt-seeds-core.ts', 'src/lib/ai/prompt-seeds-tools.ts', 'src/lib/ai/prompt-seeds-content-methods.ts',
    'src/lib/ai/prompt-engine.ts', 'src/lib/ai/prompt-parameter-labels.ts', 'src/lib/ai/prompt-template-exchange.ts',
    'src/lib/creation/preparation-content-skill.ts', 'src/lib/types/prompt.ts',
    'tests/fixtures/i18n/outline-rules-resources-v1.json']) {
    const selected = plan([file], present)
    for (const suite of ['R-I18N-outline-rules-resources.test.ts', 'R-HARNESS35-character-driven-agent.test.ts',
      'R-HARNESS36-character-revision-agent.test.ts', 'R-HARNESS39-creative-rules-agent.test.ts']) {
      assert.ok(selected.units.includes('tests/regression/' + suite), file + ': ' + suite)
      assert.ok(existsSync('tests/regression/' + suite), suite)
    }
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), file)
  }
})
test('prompt resource growth keeps actual production data round-trips and original script size gates selected', () => {
  for (const file of ['src/i18n/prompts/fr.json', 'src/i18n/prompts/catalog.json', 'vite.config.ts', 'vite.adventure-player.config.ts',
    'scripts/i18n/prompt-resource-chunks.mjs', 'scripts/i18n/prompt-resource-chunks.d.mts', 'scripts/i18n/prompt-resource-chunks.test.mjs']) {
    assert.ok(plan([file], present).nodeTests.includes('scripts/i18n/prompt-resource-chunks.test.mjs'), file)
  }
})

test('outline/rules runtime resources retain actual native messages, old durable restoration, adoption and directly affected UI checks', () => {
  for (const path of ['src/i18n/domains/outline-rules-generation/fr.json','src/i18n/outline-rules-generation.ts','src/i18n/outline-rules-generation-source.ts',
    'src/lib/agent/outline-rules-prompt.ts','src/lib/agent/prompt-execution.ts','src/lib/agent/orchestrator.ts',
    'src/lib/agent/run/master-durable.ts','src/lib/registry/context-sources.ts','src/lib/ai/context-builder.ts',
    'src/lib/prose/system-fiction-contract.ts','src/lib/story-planning/character-revision.ts',
    'src/components/outline/CharacterDrivenPlotPanel.tsx','src/components/outline/CharacterRevisionPanel.tsx','src/components/rules/CreativeRulesPanel.tsx',
    'src/i18n/domains/character-authoring/en.json','src/i18n/domains/character-ui/de.json',
    'tests/fixtures/i18n/outline-rules-runtime-legacy-v1.json','tests/fixtures/i18n/outline-rules-context-legacy-v1.json']) {
    const selected = plan([path], existsSync)
    for (const suite of ['R-I18N-outline-rules-runtime.test.ts','R-I18N-outline-rules-context.test.ts',
      'R-HARNESS35-character-driven-agent.test.ts','R-HARNESS36-character-revision-agent.test.ts','R-HARNESS39-creative-rules-agent.test.ts',
      'R-HARNESS35-character-driven-panel-ui.test.tsx','R-HARNESS36-character-revision-panel-ui.test.tsx','R-HARNESS39-creative-rules-panel-ui.test.tsx',
      'R-CF12-character-revision.test.ts','R-SFQA064-character-revision-recovery.test.ts','R-WEH0F-prompt-execution.test.ts']) {
      assert.ok(selected.units.includes('tests/regression/' + suite), path + ': ' + suite)
      assert.ok(existsSync('tests/regression/' + suite), suite)
    }
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), path)
  }
})
test('native plot and creative-rule UI changes retain live language, IME, failure recovery and original plan persistence checks',()=>{
  for(const path of ['src/i18n/domains/outline-rules-ui/es.json','src/i18n/outline-rules-ui.ts','src/i18n/outline-rules-ui-source.ts',
    'src/i18n/domains/outline-rules-generation/en.json','src/stores/character-driven-plan.ts','src/lib/prose/system-fiction-contract.ts',
    'src/components/outline/CharacterDrivenPlotPanel.tsx','src/components/outline/CharacterRevisionPanel.tsx','src/components/outline/CharacterRevisionResult.tsx',
    'src/components/outline/useCharacterDrivenInputDraft.ts','src/components/rules/CreativeRulesPanel.tsx','src/components/rules/SystemFictionElementsEditor.tsx',
    'src/components/shared/MarkdownDraftField.tsx','tests/fixtures/i18n/outline-rules-ui-source-v1.json']){
    const selected=plan([path],existsSync)
    for(const suite of ['R-I18N-outline-rules-ui.test.tsx','R-HARNESS35-character-driven-panel-ui.test.tsx','R-HARNESS36-character-revision-panel-ui.test.tsx',
      'R-HARNESS39-creative-rules-panel-ui.test.tsx','R-LOCAL-SAVE-character-driven-inputs.test.ts','R-LOCAL-SAVE-creative-rules.test.ts','R-CF9C-character-driven-workspace.test.ts']){
      assert.ok(selected.units.includes('tests/regression/'+suite),path+': '+suite)
      assert.ok(existsSync('tests/regression/'+suite),suite)
    }
    assert.ok(selected.typeConfigs.includes('tsconfig.json'),path)
  }
})
test('outline/rules guard translations retain exact legacy diagnostics, live errors and actual save/Agent boundaries', () => {
  for (const path of ['src/i18n/domains/outline-rules-errors/fr.json', 'src/i18n/outline-rules-errors.ts', 'src/i18n/author-save.ts',
    'src/lib/authoring/outline-rules-errors.ts', 'src/lib/types/character-driven-plan.ts',
    'src/lib/authoring/character-driven-input-save.ts', 'src/lib/authoring/creative-rules-local-save-evidence.ts', 'src/lib/prose/system-fiction-contract.ts',
    'src/components/outline/CharacterDrivenPlotPanel.tsx', 'src/components/outline/useCharacterDrivenInputDraft.ts', 'src/components/rules/CreativeRulesPanel.tsx',
    'tests/helpers/outline-rules-guard-cases.ts', 'tests/fixtures/i18n/outline-rules-guards-legacy-v1.json']) {
    const selected = plan([path], existsSync)
    for (const suite of ['R-I18N-outline-rules-guards.test.ts', 'R-HARNESS35-character-driven-panel-ui.test.tsx',
      'R-HARNESS39-creative-rules-panel-ui.test.tsx', 'R-LOCAL-SAVE-character-driven-inputs.test.ts', 'R-LOCAL-SAVE-creative-rules.test.ts',
      'R-CF9C-character-driven-workspace.test.ts', 'R-I18N-outline-rules-runtime.test.ts', 'R-I18N-outline-rules-context.test.ts',
      'R-HARNESS35-character-driven-agent.test.ts', 'R-HARNESS36-character-revision-agent.test.ts', 'R-HARNESS39-creative-rules-agent.test.ts']) {
      assert.ok(selected.units.includes('tests/regression/' + suite), path + ': ' + suite)
      assert.ok(existsSync('tests/regression/' + suite), suite)
    }
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), path)
  }
})
test('all three Copilot error catalogs retain actual parser evidence, adoption recovery, frozen instructions and live failure UI', () => {
  for (const path of ['src/i18n/domains/outline-rules-copilot-errors/de.json', 'src/i18n/outline-rules-copilot-errors.ts', 'src/i18n/author-save.ts',
    'src/lib/agent/outline-rules-errors.ts', 'src/lib/agent/structured-output-pipeline.ts', 'src/lib/generation/generation-node.ts',
    'src/lib/agent/character-driven-copilot.ts', 'src/lib/agent/character-revision-copilot.ts', 'src/lib/agent/creative-rules-copilot.ts',
    'src/lib/agent/run/master-durable.ts', 'src/lib/agent/run/master-adoption.ts',
    'tests/helpers/outline-rules-copilot-error-cases.ts', 'tests/fixtures/i18n/outline-rules-copilot-errors-legacy-v1.json']) {
    const selected = plan([path], existsSync)
    for (const suite of ['R-I18N-outline-rules-copilot-errors.test.ts', 'R-I18N-outline-rules-error-recovery.test.ts',
      'R-I18N-outline-rules-runtime.test.ts', 'R-I18N-outline-rules-context.test.ts', 'R-HARNESS35-character-driven-agent.test.ts',
      'R-HARNESS36-character-revision-agent.test.ts', 'R-HARNESS39-creative-rules-agent.test.ts',
      'R-HARNESS35-character-driven-panel-ui.test.tsx', 'R-HARNESS36-character-revision-panel-ui.test.tsx', 'R-HARNESS39-creative-rules-panel-ui.test.tsx',
      'R-SFQA064-character-revision-recovery.test.ts', 'R-CF12-character-revision.test.ts', 'R-I18N-outline-rules-guards.test.ts']) {
      assert.ok(selected.units.includes('tests/regression/' + suite), path + ': ' + suite)
      assert.ok(existsSync('tests/regression/' + suite), suite)
    }
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), path)
  }
})
test('host defaults and POV resource edits retain captured language, old native runs, original outline adoption and UI boundaries', () => {
  for (const path of ['src/i18n/domains/outline-rules-content/es.json', 'src/i18n/domains/outline-rules-generation/en.json',
    'src/i18n/outline-rules-content.ts', 'src/i18n/outline-rules-content-source.ts', 'src/i18n/outline-rules-generation.ts', 'src/i18n/outline-rules-generation-source.ts',
    'src/lib/story-planning/character-revision.ts', 'src/lib/story-planning/character-driven-adoption.ts', 'src/lib/agent/character-revision-copilot.ts',
    'src/lib/agent/run/master-adoption.ts', 'src/lib/agent/run/master-durable.ts', 'src/lib/ai/context-builder.ts',
    'src/components/outline/CharacterDrivenPlotPanel.tsx', 'src/components/outline/CharacterRevisionPanel.tsx',
    'tests/helpers/outline-rules-content-cases.ts', 'tests/fixtures/i18n/outline-rules-content-legacy-v1.json']) {
    const selected = plan([path], existsSync)
    for (const suite of ['R-I18N-outline-rules-content.test.ts', 'R-I18N-outline-rules-runtime.test.ts', 'R-I18N-outline-rules-context.test.ts',
      'R-I18N-outline-rules-copilot-errors.test.ts', 'R-I18N-outline-rules-error-recovery.test.ts', 'R-HARNESS35-character-driven-panel-ui.test.tsx',
      'R-HARNESS36-character-revision-panel-ui.test.tsx', 'R-HARNESS39-creative-rules-panel-ui.test.tsx',
      'R-HARNESS35-character-driven-agent.test.ts', 'R-HARNESS36-character-revision-agent.test.ts', 'R-HARNESS39-creative-rules-agent.test.ts',
      'R-CF12-character-revision.test.ts', 'R-CF9C-character-driven-workspace.test.ts', 'R-SFQA064-character-revision-recovery.test.ts']) {
      assert.ok(selected.units.includes('tests/regression/' + suite), path + ': ' + suite)
      assert.ok(existsSync('tests/regression/' + suite), suite)
    }
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), path)
  }
})

test('repair instructions and diagnostics select native transport, frozen candidates and bounded retries', () => {
  for (const path of ['src/i18n/domains/structured-output-repair/fr.json', 'src/i18n/structured-output-repair-source.ts',
    'src/i18n/structured-output-repair.ts', 'src/i18n/outline-rules-repair.ts', 'src/lib/agent/structured-output-pipeline.ts',
    'src/lib/agent/team-execution.ts', 'src/lib/agent/orchestrator.ts', 'src/lib/agent/canon-validator.ts',
    'src/lib/agent/outline-rules-errors.ts', 'src/lib/agent/character-revision-copilot.ts',
    'src/i18n/domains/outline-rules-copilot-errors/de.json', 'src/i18n/domains/outline-rules-errors/en.json',
    'src/i18n/domains/consistency-findings/es.json', 'tests/fixtures/i18n/structured-repair-legacy-v1.json']) {
    const selected = plan([path], existsSync)
    for (const suite of ['R-I18N-structured-repair.test.ts', 'R-WEH0E-structured-output-pipeline.test.ts',
      'R-WEH0E-structured-output-execution.test.ts', 'R-AGENT4-team-budget-canon-retry.test.ts',
      'R-I18N-outline-rules-runtime.test.ts', 'R-I18N-outline-rules-content.test.ts',
      'R-I18N-outline-rules-copilot-errors.test.ts', 'R-I18N-outline-rules-error-recovery.test.ts']) {
      assert.ok(selected.units.includes('tests/regression/' + suite), path + ': ' + suite)
    }
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), path)
  }
})

test('native volume/chapter/scene/memory/foreshadow assets retain complete resource and downstream parser checks', () => {
  for (const path of ['src/i18n/prompts/en.json', 'src/i18n/prompts/catalog.json', 'src/i18n/builtin-prompts.ts',
    'src/lib/ai/prompt-seeds-core.ts', 'src/lib/ai/prompt-seeds-tools.ts', 'src/lib/ai/prompt-engine.ts',
    'src/lib/ai/prompt-parameter-labels.ts', 'src/lib/ai/prompt-variable-bindings.ts', 'src/lib/ai/prompt-template-exchange.ts',
    'src/lib/ai/adapters/outline-adapter.ts', 'src/lib/ai/adapters/detail-scene-adapter.ts',
    'src/lib/ai/adapters/chapter-memory-adapter.ts', 'src/lib/ai/adapters/foreshadow-adapter.ts',
    'src/stores/prompt.ts', 'tests/fixtures/i18n/narrative-template-resources-v1.json']) {
    const selected = plan([path], existsSync)
    assert.ok(selected.units.includes('tests/regression/R-I18N-narrative-template-resources.test.ts'), path)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), path)
  }
})

test('chapter memory language edits retain canonical plan hashes, native dispatch guards and durable recovery', () => {
  for (const path of ['src/i18n/domains/chapter-memory/de.json', 'src/i18n/chapter-memory.ts', 'src/i18n/chapter-memory-source.ts',
    'src/lib/ai/chapter-memory/instructions.ts', 'src/lib/ai/chapter-memory/plan-reconciliation.ts', 'src/lib/ai/chapter-memory/run-chapter-memory.ts',
    'src/lib/ai/adapters/chapter-memory-adapter.ts', 'src/lib/prose/post-adoption-runner.ts',
    'src/lib/agent/run/chapter-post-adoption-durable.ts', 'src/lib/agent/master-post-adoption.ts',
    'src/components/editor/ChapterEditor.tsx', 'tests/fixtures/i18n/chapter-memory-runtime-legacy-v1.json']) {
    const selected = plan([path], existsSync)
    for (const suite of ['R-I18N-chapter-memory-runtime.test.ts', 'R-NS1-T2-chapter-memory-adapter.test.ts',
      'R-NS1-T3-chapter-memory-task.test.ts', 'R-HARNESS20-chapter-post-adoption-durable.test.ts',
      'R-HARNESS41-consistency-post-adoption.test.ts', 'R-HARNESS42-post-adoption-resume-plan.test.ts',
      'R-PROGRESS1-post-adoption-policy.test.ts', 'R-LONGFORM-agent-post-adoption.test.ts', 'R-I18N-narrative-template-resources.test.ts']) {
      assert.ok(selected.units.includes('tests/regression/' + suite), path + ': ' + suite)
    }
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), path)
  }
})

test('outline request translations keep actual prepared UI requests, native stream dispatch and original constraints connected', () => {
  for (const path of ['src/i18n/domains/outline-request/fr.json', 'src/i18n/outline-request-source.ts', 'src/i18n/outline-request.ts',
    'src/lib/outline/prompt-instructions.ts', 'src/lib/ai/adapters/outline-adapter.ts', 'src/lib/outline/generation-plan.ts',
    'src/lib/outline/generation-node.ts', 'src/lib/outline/generation-request.ts', 'src/components/outline/useOutlineGenerationController.ts',
    'src/components/outline/OutlinePanel.tsx', 'src/lib/ai/client.ts', 'tests/fixtures/i18n/outline-request-legacy-v1.json']) {
    const selected = plan([path], existsSync)
    for (const suite of ['R-I18N-outline-request.test.ts', 'R-AUDIT6-outline-generation-controller.test.tsx',
      'R-AUDIT6-outline-generation-plan.test.ts', 'R-AUDIT6-outline-generation-request.test.tsx',
      'R-JUN17-B-outline-flow.test.ts', 'R-CF20260702-language-guard.test.ts', 'R-CF20260703-2-volume-prompt-params.test.ts',
      'R-CF3-mainline-constraint.test.ts', 'R-FB12-chapter-outline-volume-scope.test.ts', 'R-HARNESS1-outline-durable-adapter.test.ts',
      'R-PIPELINE2-outline-boundary.test.ts', 'R-SFQA142-http-stream-observed-usage.test.ts', 'R-PROD-pre-dispatch-abort-usage.test.ts']) {
      assert.ok(selected.units.includes('tests/regression/' + suite), path + ': ' + suite)
    }
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), path)
  }
})

test('native outline and brief resources retain frozen Master contracts, real repair/stop receipts and original downstream callers', () => {
  for (const path of ['src/i18n/domains/narrative-brief/es.json', 'src/i18n/domains/outline-copilot/de.json',
    'src/i18n/domains/work-intent/fr.json', 'src/i18n/work-intent.ts', 'src/lib/ai/genre-metadata.ts', 'src/lib/types/project.ts',
    'src/i18n/narrative-brief-source.ts', 'src/i18n/narrative-brief.ts', 'src/i18n/outline-copilot-source.ts', 'src/i18n/outline-copilot.ts',
    'src/lib/agent/narrative-brief.ts', 'src/lib/agent/outline-copilot.ts', 'src/lib/agent/prompt-execution.ts',
    'src/lib/agent/orchestrator.ts', 'src/lib/agent/creative-execution.ts', 'src/lib/agent/run/master-durable.ts',
    'src/lib/outline/prompt-instructions.ts', 'tests/fixtures/i18n/outline-copilot-legacy-v1.json', 'tests/fixtures/i18n/outline-durable-legacy-v1.json']) {
    const selected = plan([path], existsSync)
    for (const suite of ['R-I18N-outline-copilot.test.ts', 'R-CREL7-narrative-brief.test.ts', 'R-AGENT1-chat-copilot-outline.test.ts',
      'R-AGENT1-chat-copilot-prose.test.ts', 'R-SFQA064-master-outline-recovery.test.ts', 'R-WEH0F-prompt-execution.test.ts',
      'R-I18N-outline-rules-runtime.test.ts', 'R-I18N-outline-rules-content.test.ts', 'R-I18N-structured-repair.test.ts',
      'R-I18N-outline-request.test.ts', 'R-CREL8-detailed-outline-reliability.test.ts', 'R-CREL1-creative-artifact-contract.test.ts',
      'R-PROD-pre-dispatch-abort-usage.test.ts', 'R-NODE2-candidate-recovery.test.ts', 'R-I18N-work-intent.test.ts']) assert.ok(selected.units.includes('tests/regression/' + suite), path + ': ' + suite)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), path)
  }
})

test('native detail planning checks full requests, manual/batch adoption and strict optional V2 locale metadata', () => {
  for (const path of ['src/i18n/domains/detail-generation/fr.json', 'src/i18n/domains/narrative-brief/es.json', 'src/i18n/prompts/en.json',
    'src/i18n/builtin-prompts.ts', 'src/stores/prompt.ts', 'src/lib/ai/prompt-engine.ts', 'src/lib/types/prompt.ts',
    'src/i18n/detail-generation.ts', 'src/i18n/detail-generation-source.ts',
    'src/lib/ai/adapters/detail-scene-adapter.ts', 'src/lib/agent/detailed-outline-authoring.ts', 'src/lib/agent/detailed-outline-copilot.ts',
    'src/lib/ai/batch-detail-runner.ts', 'src/components/outline/useDetailedOutlineGenerationController.ts',
    'src/lib/agent/run/detailed-outline-generation-durable.ts', 'src/lib/agent/run/detailed-outline-batch-durable.ts',
    'src/lib/agent/run/contract.ts', 'src/lib/types/agent-run.ts', 'src/lib/outline/detail-gateway-context.ts',
    'tests/fixtures/i18n/detail-scene-legacy-v1.json']) {
    const selected = plan([path], existsSync)
    for (const suite of ['R-I18N-detail-scene.test.tsx', 'R-HARNESS37-detailed-outline-entry.test.tsx',
      'R-HARNESS10-detailed-outline-batch-durable.test.ts', 'R-HARNESS8-detailed-outline-generation-durable.test.ts',
      'R-DETAIL1-gateway-scene-merge.test.ts', 'R-CREL8-detailed-outline-reliability.test.ts', 'R-LONGFORM-agent-details.test.ts',
      'R-SFQA066-detail-parser-consistency.test.ts', 'R-WEH0-skill-runtime-contract.test.ts', 'R-PROSE-LENGTH-V2-wire.test.ts',
      'R-CODEX-EXTRACTION-V2-compatibility.test.ts', 'R-I18N-narrative-template-resources.test.ts']) assert.ok(selected.units.includes('tests/regression/' + suite), path + ': ' + suite)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), path)
  }
})

test('scene UI and store edits retain six-language drafts, failure identity, batch phases and real generation boundaries', () => {
  for (const path of ['src/i18n/domains/detail-ui/de.json', 'src/i18n/detail-ui-source.ts', 'src/i18n/detail-ui.ts',
    'src/components/outline/ScenePanel.tsx', 'src/components/outline/DetailedOutlinePanel.tsx',
    'src/components/outline/DetailedSceneCard.tsx', 'src/components/outline/DetailedOutlineSidebar.tsx',
    'src/components/outline/useDetailedOutlineGenerationController.ts', 'src/stores/detailed-outline.ts',
    'src/lib/types/detailed-outline.ts', 'src/lib/ai/batch-detail-runner.ts', 'src/components/shared/AcknowledgedTextField.tsx',
    'src/components/shared/Toast.tsx', 'src/i18n/author-save.ts', 'src/i18n/domain-error.ts',
    'tests/fixtures/i18n/detail-ui-errors-legacy-v1.json']) {
    const selected = plan([path], existsSync)
    for (const suite of ['R-I18N-detail-ui.test.tsx', 'R-DETAILED-author-save-boundary.test.ts',
      'R-AUDIT6-detailed-outline-views.test.tsx', 'R-HARNESS37-detailed-outline-entry.test.tsx',
      'R-I18N-detail-scene.test.tsx', 'R-HARNESS10-detailed-outline-batch-durable.test.ts',
      'R-HARNESS8-detailed-outline-generation-durable.test.ts', 'R-HARNESS67-world-group-detail-ui.test.tsx',
      'R-I18N-author-save-ui.test.tsx', 'R-I18N-domain-error.test.ts']) assert.ok(selected.units.includes('tests/regression/' + suite), path + ': ' + suite)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), path)
  }
})

test('workshop resources and callers retain all five native requests, actual previews and original gates/adoption', () => {
  for (const path of ['src/i18n/domains/outline-workshop/fr.json', 'src/i18n/outline-workshop.ts',
    'src/i18n/outline-workshop-source.ts', 'src/i18n/outline-workshop-catalogs.ts', 'src/i18n/catalog-source-hashes.json',
    'src/i18n/message-domain.ts', 'src/i18n/registered-context.ts', 'src/lib/outline/workshop.ts',
    'src/components/outline/ChapterOutlineWorkshop.tsx', 'src/lib/generation/generation-node.ts',
    'src/lib/outline/adopt-workshop.ts', 'src/lib/knowledge-ledger/knowledge-ledger.ts',
    'src/components/shared/PromptPreviewGate.tsx', 'tests/fixtures/i18n/outline-workshop-legacy-v1.json']) {
    const selected = plan([path], existsSync)
    for (const suite of ['R-I18N-outline-workshop.test.tsx', 'R-PIPELINE2-workshop.test.ts',
      'R-PIPELINE2-workshop-ui.test.tsx', 'R-PIPELINE2-workshop-adopt.test.ts']) assert.ok(selected.units.includes('tests/regression/' + suite), path + ': ' + suite)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), path)
  }
})

test('native workshop UI retains original gate verdicts, source-owned diagnostics, preview drafts and adoption callers', () => {
  for (const path of ['src/i18n/domains/outline-workshop-ui/de.json', 'src/i18n/outline-workshop-ui-source.ts',
    'src/i18n/outline-workshop-ui.ts', 'src/i18n/author-save.ts', 'src/i18n/domain-error.ts', 'src/i18n/catalog-source-hashes.json',
    'src/lib/outline/workshop.ts', 'src/lib/outline/workshop-presentation.ts', 'src/lib/outline/adopt-workshop.ts',
    'src/components/outline/ChapterOutlineWorkshop.tsx', 'src/components/outline/WorkshopQualityFeedback.tsx',
    'src/components/outline/ScenePanel.tsx', 'src/components/shared/PromptPreviewGate.tsx', 'src/components/editor/ChapterEditor.tsx',
    'src/lib/consistency/finding-messages.ts', 'src/i18n/consistency-findings.ts',
    'tests/fixtures/i18n/workshop-quality-fixture.ts', 'tests/fixtures/i18n/workshop-quality-legacy-v1.json']) {
    const selected = plan([path], existsSync)
    for (const suite of ['R-I18N-workshop-ui.test.tsx', 'R-I18N-outline-workshop.test.tsx', 'R-PIPELINE2-workshop.test.ts',
      'R-PIPELINE2-workshop-ui.test.tsx', 'R-PIPELINE2-workshop-adopt.test.ts', 'R-PIPELINE1-prompt-preview-gate.test.tsx',
      'R-I18N-detail-ui.test.tsx', 'R-HARNESS37-detailed-outline-entry.test.tsx',
      'R-HARNESS8-detailed-outline-generation-durable.test.ts', 'R-HARNESS10-detailed-outline-batch-durable.test.ts']) assert.ok(selected.units.includes('tests/regression/' + suite), path + ': ' + suite)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), path)
  }
})

test('registered world-state projections verify all eighteen actual sources, original readers and bounded owner/cutoff callers', () => {
  for (const path of ['src/i18n/domains/registered-context/es.json', 'src/i18n/registered-context.ts',
    'src/i18n/registered-context-source.ts', 'src/i18n/registered-context-catalogs.ts', 'src/i18n/catalog-source-hashes.json',
    'src/lib/ai/context-builder.ts', 'src/lib/ai/cultivation-context.ts', 'src/lib/cultivation/progress.ts',
    'src/lib/registry/context-sources.ts', 'src/lib/registry/assemble-context.ts',
    'src/components/outline/ChapterOutlineWorkshop.tsx', 'src/lib/outline/workshop.ts',
    'tests/fixtures/i18n/world-state-context-fixture.ts', 'tests/fixtures/i18n/world-state-context-legacy-v1.json']) {
    const selected = plan([path], existsSync)
    for (const suite of ['R-I18N-world-state-context.test.tsx', 'R-I18N-registered-context.test.ts',
      'R-I18N-world-foundation-context.test.ts', 'R-WORLD1-history-context.test.ts', 'R-POWER-unified-origin.test.ts',
      'R-HARNESS71-cultivation-progress-extraction-durable.test.ts', 'R-WORLD1-cultivation-progress-ui.test.tsx']) assert.ok(selected.units.includes('tests/regression/' + suite), path + ': ' + suite)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'), path)
  }
})

test('short-story resources, original stories and creation changes select native production, cold drafts and reader checks', () => {
  for (const file of ['src/i18n/domains/short-novel/de.json', 'src/i18n/domains/examples/fr.json',
    'src/lib/short-novel/card.ts', 'src/lib/agent/run/short-novel-durable.ts', 'src/lib/workspace/create-workspace.ts',
    'showcase/short-novel/tide-radio/story.md', 'src/components/short-novel/ShortNovelShowcase.tsx']) {
    const selected = plan([file], present)
    for (const target of ['R-I18N-short-novel.test.tsx', 'R-I18N-short-novel-reader.test.tsx', 'R-SHORT-author-draft-refresh.test.tsx']) {
      assert.ok(selected.units.includes('tests/regression/' + target), file + ': ' + target)
    }
  }
})
test('shared editor resources and extensions retain language-switch, undo and unsaved-decision checks', () => {
  for (const file of ['src/i18n/domains/editor-ui/es.json', 'src/i18n/editor-ui.ts',
    'src/components/editor/ChapterEditor.tsx', 'src/lib/editor/rich-editor-schema.ts']) {
    const selected = plan([file], present)
    for (const target of ['R-I18N-editor-ui.test.tsx', 'R-EDITOR3-rich-editor-lifecycle.test.tsx', 'R-SFQA081-reconciliation-save.test.tsx']) {
      assert.ok(selected.units.includes('tests/regression/' + target), file + ': ' + target)
    }
  }
})

test('screenplay language changes retain whole native production, frozen exports and reader controls',()=>{
  for(const file of ['src/i18n/domains/screenplay-ui/en.json','src/i18n/domains/screenplay-generation/de.json','src/i18n/domains/screenplay-diagnostics/fr.json',
    'src/i18n/screenplay-ui-text.ts','src/i18n/screenplay-generation.ts','src/i18n/screenplay-diagnostics.ts','src/pages/ScreenplayPage.tsx',
    'src/lib/screenplay/durable-production.ts','src/lib/adaptation/source-manifest.ts','src/lib/registry/context-sources.ts',
    'src/components/screenplay/ScreenplayShowcase.tsx','src/components/examples/SourceExamples.tsx','showcase/screenplay/table-zero/table-zero-final.fountain']){
    const selected=plan([file],present)
    for(const suite of ['R-I18N-screenplay.test.tsx','R-I18N-screenplay-reader.test.tsx','R-SCREEN2-professional-pipeline.test.ts','R-SCREEN5-planning-refresh.test.tsx','R-QUALITY017-screenplay-frozen-intent.test.ts']){
      assert.ok(selected.units.includes('tests/regression/'+suite),file+': '+suite)
    }
  }
  for(const file of ['src/lib/import/chunker.ts','src/stores/original-novel-import.ts','src/lib/workspace/workspace-allocation.ts','src/i18n/domains/work-info/it.json']){
    const selected=plan([file],present)
    for(const suite of ['R-I18N-screenplay.test.tsx','R-033-original-import-entry.test.ts','R-033-original-current-work.test.ts'])assert.ok(selected.units.includes('tests/regression/'+suite),file+': '+suite)
  }
})

test('comic resources, art, standalone movie and shared source reads select the complete product closure',()=>{
  for(const file of ['src/i18n/domains/comic-ui/es.json','src/components/comic/ComicShowcase.tsx','src/i18n/comic-image.ts',
    'src/lib/comic/image-request-guard.ts','src/pages/ComicPage.tsx','src/hooks/useAdaptationSourceContent.ts',
    'showcase/comic/before-the-gun/source-novel.md','public/demo-assets/last-letter/index.html']){
    const selected=plan([file],present)
    for(const suite of ['R-I18N-comic.test.tsx','R-I18N-comic-lifecycle.test.ts','R-I18N-comic-reader.test.tsx','R-COMIC1-complete-workflow.test.ts','R-COMIC2-professional-pipeline.test.ts','R-ADAPTCORE1-source-manifest.test.ts'])assert.ok(selected.units.includes('tests/regression/'+suite),file+': '+suite)
    if(file==='src/hooks/useAdaptationSourceContent.ts')assert.ok(selected.units.includes('tests/regression/R-I18N-screenplay.test.tsx'))
  }
})

test('product translations retain revision consent, destructive dialogs, package and World source consumers', () => {
  for (const path of ['src/i18n/domains/product-production/fr.json', 'src/i18n/product-production.ts',
    'src/components/product/ProductProductionNotice.tsx', 'src/components/product/TextAdventureMediaReview.tsx',
    'src/components/product/TextAdventureContentRevisionPanel.tsx', 'src/components/product/TextAdventurePackagePanel.tsx',
    'src/components/product/WorldSharingPanel.tsx', 'src/components/product/ProductDeleteButton.tsx']) {
    const selected = plan([path], present)
    for (const unit of ['R-I18N-product-surfaces.test.tsx', 'R-TEXTADV7-package-panel.test.tsx',
      'R-SFQA021-world-sharing-readonly-entry.test.tsx']) assert.ok(selected.units.includes('tests/regression/' + unit), path + ': ' + unit)
    assert.ok(selected.typeConfigs.includes('tsconfig.json'))
  }
})

test('registry field captions retain resource checks while translation-only edits do not repeat replacement business', () => {
  for (const file of ['src/lib/registry/field-registry.ts', 'src/lib/registry/project-tables.ts', 'src/i18n/registered-field-captions.ts', 'scripts/i18n/project-registry-field-captions.mjs', 'docs/roadmap/internationalization-registry-field-captions-manifest.json', 'src/components/agent/LongformDraftPanel.tsx', 'src/lib/home/search.ts']) {
    const selected = plan([file], present)
    assert.ok(selected.scripts.includes('check:i18n:registry-fields'), file)
    assert.ok(selected.nodeTests.includes('scripts/i18n/project-registry-field-captions.test.mjs'), file)
    assert.ok(selected.units.includes('tests/regression/R-I18N-registered-field-captions.test.ts'), file)
  }
  const translated = plan(['i18n/translations.json'], present)
  assert.ok(translated.units.includes('tests/regression/R-I18N-registered-field-captions.test.ts'))
  assert.ok(!translated.units.includes('tests/regression/R-I18N-registry-caption-surfaces.test.tsx'))
  assert.ok(!translated.units.includes('tests/regression/R-EDITOR6-registered-replacement.test.ts'))
  for (const file of ['src/components/world-engine/WorldResourceBrowser.tsx', 'src/components/editor/RegisteredTextReplacePanel.tsx', 'src/lib/editor/registered-text-replacement.ts']) assert.ok(plan([file], present).units.includes('tests/regression/R-I18N-registry-caption-surfaces.test.tsx'))
})

test('source label readers keep shared coverage and do not add per-language business runs', () => {
  for (const file of ['src/lib/registry/context-sources.ts', 'src/i18n/registered-context.ts', 'src/i18n/registered-source-labels.generated.ts', 'scripts/i18n/registered-source-labels.mjs', 'i18n/translations.json']) {
    const selected = plan([file], present)
    assert.ok(selected.scripts.includes('check:i18n:source-labels'), file)
    assert.ok(selected.nodeTests.includes('scripts/i18n/registered-source-labels.test.mjs'), file)
    assert.ok(selected.units.includes('tests/regression/R-I18N-registered-source-labels.test.ts'), file)
  }
})

test('production defaults use one shared resource and protocol check', () => {
  for (const file of ['src/lib/product-production/production-executor.ts', 'src/i18n/project-copy-value.ts', 'i18n/translations.json']) {
    assert.ok(plan([file], present).units.includes('tests/regression/R-I18N-production-protocol-defaults.test.ts'), file)
  }
})

test('Creator fixed metadata selects native caption checks while table-only edits avoid repeating browser business', () => {
  for (const file of ['src/lib/open-world/creator-artifact-governance.ts', 'src/i18n/creator-artifact-captions.generated.ts', 'scripts/i18n/project-artifact-captions.mjs', 'src/components/text-game/TextOpenWorldCreatorArtifactBrowser.tsx']) {
    const selected = plan([file], present)
    assert.ok(selected.scripts.includes('check:i18n:artifact-captions'), file)
    assert.ok(selected.nodeTests.includes('scripts/i18n/project-artifact-captions.test.mjs'), file)
    assert.ok(selected.units.includes('tests/regression/R-I18N-creator-artifact-captions.test.ts'), file)
    assert.ok(selected.units.includes('tests/regression/R-OPEN-WORLD5-artifact-browser-ui.test.tsx'), file)
  }
  const resources = plan(['i18n/translations.json'], present)
  assert.ok(resources.scripts.includes('check:i18n:artifact-captions'))
  assert.ok(resources.units.includes('tests/regression/R-I18N-creator-artifact-captions.test.ts'))
})

test('Creator diagnostic changes select readonly projection and snapshot checks while translations stay pure', () => {
  for (const file of ['src/i18n/creator-artifact-messages.ts', 'src/lib/open-world/production-authority.ts', 'src/lib/open-world/creator-artifact-governance.ts']) {
    const selected = plan([file], present)
    for (const testFile of ['R-I18N-creator-artifact-messages.test.ts', 'R-OPEN-WORLD5-domain-projection.test.ts', 'R-OPEN-WORLD5-official-authority-reference-cascade.test.ts', 'R-OPEN-WORLD5-governance-snapshot-cas.test.ts']) assert.ok(selected.units.includes('tests/regression/' + testFile), file + ':' + testFile)
  }
  const resources = plan(['tests/fixtures/i18n/creator-diagnostic-resource-keys.json'], present)
  assert.ok(resources.units.includes('tests/regression/R-I18N-creator-artifact-messages.test.ts'))
  assert.ok(!resources.units.includes('tests/regression/R-OPEN-WORLD5-governance-snapshot-cas.test.ts'))
})

test('canonical source audits keep active consumer and exact-origin checks on real diffs', () => {
  for (const file of ['scripts/i18n/collect-source-text.mjs', 'scripts/i18n/project-canonical-source-bindings.mjs', 'scripts/i18n/registered-source-labels.mjs', 'src/lib/registry/assemble-context.ts', 'ui-preview/src/catalog-localized.ts', 'src/components/text-game/TextOpenWorldCreatorArtifactBrowser.tsx', 'i18n/translations.json']) {
    const checks=plan([file],present)
    assert.ok(checks.scripts.includes('check:i18n:canonical-bindings'),file)
    assert.ok(checks.nodeTests.includes('scripts/i18n/project-canonical-source-bindings.test.mjs'),file)
    assert.ok(checks.nodeTests.includes('scripts/i18n/project-document-source-bindings.test.mjs'),file)
  }
})

test('reference source audits follow the actual presenter, request, publication and proof closure', () => {
  for (const file of [
    'scripts/i18n/project-reference-source-bindings.mjs', 'src/i18n/reference-plugin-copy.json',
    'docs/roadmap/internationalization-reference-plugin-manifest.json',
    'src/lib/extensions/reference-copy.ts', 'src/lib/extensions/ai-run.ts', 'src/lib/extensions/ai-registry.ts',
    'src/lib/extensions/flows.ts', 'src/lib/extensions/runtime.ts', 'src/lib/extensions/store.ts',
    'src/lib/extensions/publication.ts', 'src/pages/WorkshopPage.tsx',
    'src/components/extensions/ExtensionSurface.tsx', 'src/components/extensions/PluginAITasks.tsx',
    'src/components/extensions/PluginTools.tsx', 'src/components/extensions/PluginPublicationReview.tsx',
    'tests/fixtures/i18n/reference-plugin-rules-20261211.json',
  ]) {
    const checks=plan([file],present)
    assert.ok(checks.scripts.includes('check:i18n:canonical-bindings'),file)
    assert.ok(checks.nodeTests.includes('scripts/i18n/project-reference-source-bindings.test.mjs'),file)
  }
  assert.ok(!plan(['src/components/Unrelated.tsx'],present).nodeTests.includes('scripts/i18n/project-reference-source-bindings.test.mjs'))
})

test('native kit source audits follow compiler inputs, all editions and localized download readers', () => {
  for (const file of [
    'scripts/i18n/project-kit-source-bindings.mjs', 'tools/plugin-sdk/kit-localization.mjs',
    'tools/plugin-sdk/authoring/SKILL.md', 'tools/plugin-sdk/build-developer-kit.mjs',
    'examples/plugins/idea-cards/manifest.json', 'public/workshop/en/developer-kit.json',
    'website-docs/public/downloads/workshop/fr/storyforge-plugin-author.zip',
    'website-docs/es/workshop/develop.md', 'website-docs/.vitepress/project-doc-markdown.mjs',
  ]) {
    const checks=plan([file],present)
    assert.ok(checks.scripts.includes('check:i18n:canonical-bindings'),file)
    assert.ok(checks.nodeTests.includes('scripts/i18n/project-kit-source-bindings.test.mjs'),file)
  }
  assert.ok(!plan(['src/components/Unrelated.tsx'],present).nodeTests.includes('scripts/i18n/project-kit-source-bindings.test.mjs'))
})

test('fixed feedback and explicit AVG notice contracts select identity, parent and generator checks without per-locale production replay', () => {
  const generator = plan(['scripts/i18n/bind-project-error-states.mjs'], present)
  assert.ok(generator.nodeTests.includes('scripts/i18n/bind-project-error-states.test.mjs'))
  for (const file of ['scripts/i18n/bind-project-error-states.mjs', 'src/components/avg/AssemblyWorkbench.tsx', 'src/components/avg/VisualImageRoutePanel.tsx', 'src/components/avg/VoiceProductionPanel.tsx', 'src/components/avg/HistoricalImagePanelV5.tsx']) {
    const checks = plan([file], present)
    assert.ok(checks.units.includes('tests/regression/R-I18N-project-message-state.test.tsx'), file)
    assert.ok(checks.units.includes('tests/regression/R-AVG-04A22-workbench-progress-read.test.tsx'), file)
    assert.ok(checks.units.includes('tests/regression/R-AVG-04A5-processing-panel.test.tsx'), file)
  }
  assert.ok(plan(['src/components/ttrpg/TtrpgNarrationListeningSettings.tsx'], present).units.includes('tests/regression/R-I18N-project-message-state.test.tsx'))
  assert.ok(!plan(['i18n/translations.json'], present).units.includes('tests/regression/R-AVG-04A22-workbench-progress-read.test.tsx'))
})

test('readonly display list changes select generator counterexamples and actual Creator caption consumers', () => {
  const generator = plan(['scripts/i18n/bind-project-display-maps.mjs'], present)
  assert.ok(generator.nodeTests.includes('scripts/i18n/bind-project-display-maps.test.mjs'))
  assert.ok(generator.units.includes('tests/regression/R-OPEN-WORLD5-creator-quality-ui.test.tsx'))
  for (const [source, test] of [
    ['src/components/text-game/TextOpenWorldCreatorQualityStudio.tsx', 'tests/regression/R-OPEN-WORLD5-creator-quality-ui.test.tsx'],
    ['src/components/text-game/TextOpenWorldCreatorBriefStudio.tsx', 'tests/regression/R-OPEN-WORLD5-creator-brief-ui.test.tsx'],
    ['src/components/text-game/TextOpenWorldCreatorProductionReadiness.tsx', 'tests/regression/R-OPEN-WORLD5-production-readiness-ui.test.tsx'],
  ]) assert.ok(plan([source], present).units.includes(test), source)
  assert.ok(!plan(['i18n/translations.json'], present).units.includes('tests/regression/R-OPEN-WORLD5-creator-quality-ui.test.tsx'))
})

test('player library and fixed dialog caption changes select language display without replaying business for translation-only edits', () => {
  for (const file of ['src/lib/open-world/player-library.ts', 'src/components/text-game/TextOpenWorldLauncher.tsx', 'src/components/outline/OutlinePanel.tsx', 'src/components/settings/CreativeReliabilityEvalPanel.tsx', 'src/components/settings/H86HumanReviewPanel.tsx', 'src/components/settings/H86StoryArcEvalPanel.tsx', 'src/components/settings/HarnessEvalPanel.tsx', 'src/components/settings/UsageStatsPage.tsx']) {
    assert.ok(plan([file], present).units.includes('tests/regression/R-I18N-player-library-copy.test.tsx'), file)
  }
  assert.ok(plan(['src/lib/open-world/player-library.ts'], present).units.includes('tests/regression/R-OPEN-WORLD4-player-library.test.ts'))
  assert.ok(!plan(['i18n/translations.json'], present).units.includes('tests/regression/R-I18N-player-library-copy.test.tsx'))
})

test('render helper caption changes select their actual form display check', () => {
  for (const file of ['src/components/ai-town/AuthorSettings.tsx', 'src/components/ttrpg/TtrpgProductionWizard.tsx']) {
    assert.ok(plan([file], present).units.includes('tests/regression/R-I18N-render-helper-captions.test.tsx'))
  }
  assert.ok(!plan(['i18n/translations.json'], present).units.includes('tests/regression/R-I18N-render-helper-captions.test.tsx'))
})

test('setting lookup and state presentation changes select actual source consumers', () => {
  for (const file of ['src/components/editor/SettingLookupPanel.tsx', 'src/components/state/StatePanel.tsx', 'src/stores/state-card.ts', 'src/i18n/world-rules-ui.ts', 'src/i18n/character-ui.ts', 'src/i18n/codex-fields.ts', 'src/i18n/codex-ui.ts', 'src/i18n/state-card.ts']) {
    assert.ok(plan([file], present).units.includes('tests/regression/R-I18N-setting-lookup-state.test.tsx'))
  }
  assert.ok(!plan(['i18n/translations.json'], present).units.includes('tests/regression/R-I18N-setting-lookup-state.test.tsx'))
})

test('chapter organization language resources retain native guards without repeating model workflows for translation-only edits', () => {
  for (const file of ['src/components/editor/ChapterEditor.tsx', 'src/lib/agent/chapter-organization.ts', 'src/lib/prose/post-adoption-runner.ts', 'src/lib/agent/run/chapter-post-adoption-durable.ts', 'src/i18n/state-context.ts']) {
    const selected = plan([file], present)
    assert.ok(selected.scripts.includes('check:i18n:chapter-organization'))
    assert.ok(selected.units.includes('tests/regression/R-I18N-chapter-organization-instructions.test.ts'))
    assert.ok(selected.units.includes('tests/regression/R-I18N-chapter-organization-run.test.ts'))
  }
  const translated = plan(['i18n/translations.json'], present)
  assert.ok(translated.units.includes('tests/regression/R-I18N-chapter-organization-instructions.test.ts'))
  assert.ok(!translated.units.includes('tests/regression/R-I18N-chapter-organization-run.test.ts'))
  assert.ok(plan(['src/components/state/StateCardRepair.tsx'], present).units.includes('tests/regression/R-I18N-state-repair-ui.test.tsx'))
})

test('native caption consumers select graph and knowledge checks without repeating them for translation-only edits', () => {
  for (const file of ['src/components/relations/RelationGraph.tsx', 'src/components/facts/KnowledgeLedgerPanel.tsx', 'scripts/i18n/bind-project-display-maps.mjs']) {
    assert.ok(plan([file], present).units.includes('tests/regression/R-I18N-native-ui-captions.test.tsx'))
  }
  assert.ok(!plan(['i18n/translations.json'], present).units.includes('tests/regression/R-I18N-native-ui-captions.test.tsx'))
})

test('read-only instruction consumers select the shared language path and keep translation-only edits on resource checks', () => {
  for (const file of ['src/lib/agent/runner.ts', 'src/lib/agent/protocol.ts', 'src/lib/agent/tool-registry.ts', 'src/lib/agent/client-adapter.ts', 'src/lib/agent/run/read-only-durable.ts', 'src/i18n/agent-tool-presentation.ts', 'src/i18n/agent-tool-descriptions.generated.ts', 'scripts/i18n/agent-tool-descriptions.mjs']) {
    assert.ok(plan([file], present).units.includes('tests/regression/R-I18N-readonly-instructions.test.ts'))
    assert.ok(plan([file], present).scripts.includes('check:i18n:agent-tools'))
  }
  assert.ok(plan(['i18n/translations.json'], present).scripts.includes('check:i18n:agent-tools'))
  assert.ok(!plan(['i18n/translations.json'], present).units.includes('tests/regression/R-I18N-readonly-instructions.test.ts'))
})

test('compiled novel prompt coverage checks all literal importers without selecting model tests', () => {
  for (const file of ['src/new-consumer.ts', 'src/stores/prompt.ts', 'i18n/translations.json', 'scripts/i18n/project-novel-prompt-projection.mjs', 'scripts/i18n/project-novel-prompt-source-bindings.mjs']) {
    assert.ok(plan([file], present).scripts.includes('check:i18n:novel-projection'), file)
  }
  for (const file of ['scripts/i18n/project-novel-prompt-projection.mjs', 'scripts/i18n/collect-source-text.mjs']) {
    const selected = plan([file], present)
    assert.ok(selected.nodeTests.includes('scripts/i18n/project-novel-prompt-projection.test.mjs'))
    assert.ok(selected.nodeTests.includes('scripts/i18n/project-novel-prompt-source-bindings.test.mjs'))
  }
})

test('shared authoring source and annotation changes select the captured-language consumers once', () => {
  for (const file of ['src/lib/registry/context-sources.ts', 'src/lib/style/style-learning.ts', 'src/lib/agent/run/narrative-annotation-durable.ts', 'src/lib/world-engine/narrative-domain-candidate.ts']) {
    assert.ok(plan([file], present).units.includes('tests/regression/R-I18N-shared-authoring-context.test.ts'), file)
  }
  assert.ok(!plan(['i18n/translations.json'], present).units.includes('tests/regression/R-I18N-shared-authoring-context.test.ts'))
})

test('builtin prompt origin coverage follows raw importers and selects narrow tooling tests', () => {
  for (const file of ['src/new-consumer.ts', 'src/stores/prompt.ts', 'i18n/translations.json', 'scripts/i18n/project-builtin-prompt-projection.mjs', 'scripts/i18n/project-crafted-prompt-origins.mjs', 'docs/roadmap/internationalization-builtin-prompt-manifest.json'])
    assert.ok(plan([file], present).scripts.includes('check:i18n:builtin-projection'), file)
  for (const file of ['scripts/i18n/project-builtin-assembled-origins.mjs', 'scripts/i18n/project-builtin-prompt-source-bindings.mjs', 'scripts/i18n/project-crafted-prompt-origins.mjs', 'scripts/i18n/collect-source-text.mjs']) {
    const selected = plan([file], present)
    assert.ok(selected.nodeTests.includes('scripts/i18n/project-builtin-prompt-projection.test.mjs'))
    assert.ok(selected.nodeTests.includes('scripts/i18n/project-builtin-prompt-source-bindings.test.mjs'))
    assert.ok(selected.nodeTests.includes('scripts/i18n/project-crafted-prompt-origins.test.mjs'))
    assert.ok(selected.nodeTests.includes('scripts/i18n/project-builtin-assembled-origins.test.mjs'))
  }
})

test('minimal longform proposal changes select the captured language wrapper without per-language business runs', () => {
  for (const file of ['src/lib/agent/longform-start-plan.ts', 'src/lib/agent/orchestrator.ts'])
    assert.ok(plan([file], present).units.includes('tests/regression/R-I18N-longform-start-plan.test.ts'))
  assert.ok(!plan(['i18n/translations.json'], present).units.includes('tests/regression/R-I18N-longform-start-plan.test.ts'))
})

test('runtime visual language changes select request identity, saved output and actual language switching', () => {
  for (const file of ['src/lib/character-interaction/runtime-visual-context.ts', 'src/lib/character-interaction/runtime-visuals.ts', 'src/components/character-interaction/useChatMedia.ts', 'src/lib/registry/context-sources.ts']) {
    const selected = plan([file], present)
    assert.ok(selected.units.includes('tests/regression/R-CHAT-07-runtime-visuals.test.ts'))
    assert.ok(selected.units.includes('tests/regression/R-CHAT-07-media-player.test.tsx'))
  }
})

test('media failure identities and captured provider wrappers keep translation-only work on pure checks', () => {
  for (const file of ['src/i18n/chat-runtime-media.ts', 'src/lib/agent/run/harness-failure.ts', 'i18n/translations.json'])
    assert.ok(plan([file], present).units.includes('tests/regression/R-I18N-chat-runtime-media.test.ts'))
  for (const file of ['src/lib/product-production/media-adapters.ts', 'src/lib/product-production/production-executor.ts', 'i18n/translations.json'])
    assert.ok(plan([file], present).units.includes('tests/regression/R-I18N-media-request-language.test.ts'))
  assert.ok(!plan(['i18n/translations.json'], present).units.includes('tests/regression/R-CHAT-07-runtime-visuals.test.ts'))
})

test('extension language contract changes select readonly subscription and existing ownership boundaries', () => {
  for (const file of ['src/lib/extensions/language.ts', 'src/lib/extensions/runtime.ts', 'src/lib/extensions/types.ts', 'tools/plugin-sdk/index.d.ts']) {
    const selected = plan([file], present)
    assert.ok(selected.units.includes('tests/extensions/language.test.tsx'))
    assert.ok(selected.units.includes('tests/extensions/plugin-lifecycle.test.ts'))
    assert.ok(selected.units.includes('tests/regression/R-EXTENSION1-durable-ai.test.ts'))
    assert.ok(selected.scripts.includes('plugins:check-kit'))
  }
  for (const file of ['tools/plugin-sdk/build-developer-kit.mjs', 'tools/plugin-sdk/kit-localization.mjs']) {
    const selected = plan([file], present)
    assert.ok(selected.scripts.includes('plugins:check-kit'))
    assert.ok(!selected.units.includes('tests/extensions/plugin-lifecycle.test.ts'))
  }
})

test('constitution extraction changes select saved-locale recovery and keep translation-only changes on resource checks', () => {
  for (const file of ['src/lib/fact-ledger/setting-assertions.ts', 'src/lib/agent/run/constitution-extraction-durable.ts', 'src/lib/registry/canon-assertion-source-registry.ts', 'src/i18n/constitution-source-labels.ts', 'src/i18n/registered-context.ts', 'src/lib/registry/context-sources.ts']) {
    assert.ok(plan([file], present).units.includes('tests/regression/R-I18N-constitution-extraction.test.ts'), file)
  }
  assert.ok(!plan(['i18n/translations.json'], present).units.includes('tests/regression/R-I18N-constitution-extraction.test.ts'))
})

test('worker and projection diagnostics select transfer/native UI checks while translation-only edits avoid business reruns', () => {
  for (const file of ['src/i18n/project-copy-transfer.ts', 'src/i18n/project-copy-value.ts', 'src/lib/world-engine/narrative-release.worker.ts',
    'src/lib/world-engine/narrative-domain-projection.ts', 'src/lib/world-engine/narrative-compilation-task.ts', 'src/components/world-engine/NarrativeCompilationPanel.tsx']) {
    assert.ok(plan([file], present).units.includes('tests/regression/R-I18N-diagnostic-transfer.test.tsx'), file)
    assert.ok(plan([file], present).nodeTests.includes('scripts/i18n/project-copy-transfer.test.mjs'), file)
  }
  assert.ok(!plan(['i18n/translations.json'], present).units.includes('tests/regression/R-I18N-diagnostic-transfer.test.tsx'))
})

test('forwarded diagnostics select native typed-error and transformer contracts without repeating them for translation-only edits', () => {
  for (const file of ['src/i18n/project-copy-value.ts', 'src/lib/narrative-domain/json.ts', 'src/lib/agent/run/master-durable.ts', 'src/lib/world-engine/narrative-domain-candidate.ts']) {
    assert.ok(plan([file], present).units.includes('tests/regression/R-I18N-forwarded-diagnostics.test.ts'), file)
  }
  assert.ok(plan(['scripts/i18n/bind-project-forwarded-errors.mjs'], present).nodeTests.includes('scripts/i18n/bind-project-forwarded-errors.test.mjs'))
  assert.ok(!plan(['i18n/translations.json'], present).units.includes('tests/regression/R-I18N-forwarded-diagnostics.test.ts'))
})

test('style learning selects saved-title recovery for source changes and pure agreement checks for translation edits', () => {
  for (const file of ['src/lib/style/learning-agent.ts', 'src/lib/style/style-learning.ts', 'src/lib/agent/run/style-learning-durable.ts', 'src/stores/user-style.ts', 'src/i18n/style-learning-protocol.ts']) {
    assert.ok(plan([file], present).units.includes('tests/regression/R-I18N-style-learning.test.ts'), file)
    assert.ok(plan([file], present).scripts.includes('check:i18n:style-learning'), file)
  }
  const resources = plan(['i18n/translations.json'], present)
  assert.ok(resources.scripts.includes('check:i18n:style-learning'))
  assert.ok(!resources.units.includes('tests/regression/R-I18N-style-learning.test.ts'))
  assert.ok(plan(['scripts/i18n/style-learning-protocol.mjs'], present).nodeTests.includes('scripts/i18n/style-learning-protocol.test.mjs'))
})


test('shared compression instruction changes select the captured-language path without repeating it for translation-only edits', () => {
  assert.ok(plan(['src/lib/agent/context-compression.ts'], present).units.includes('tests/regression/R-I18N-context-compression.test.ts'))
  assert.ok(!plan(['i18n/translations.json'], present).units.includes('tests/regression/R-I18N-context-compression.test.ts'))
})


test('AI Town instruction and native reason changes select actual shared consumers without repeating them for translation-only edits', () => {
  for (const file of ['src/lib/ai-town/consultation.ts', 'src/lib/ai-town/director-harness.ts', 'src/lib/ai-town/runtime.ts', 'src/lib/registry/context-sources.ts', 'src/stores/ai-town-player.ts', 'src/components/ai-town/AiTownPanel.tsx']) {
    assert.ok(plan([file], present).units.includes('tests/regression/R-I18N-ai-town-instructions.test.tsx'))
  }
  assert.ok(!plan(['i18n/translations.json'], present).units.includes('tests/regression/R-I18N-ai-town-instructions.test.tsx'))
})


test('shared runtime source text changes select actual native readers without repeating business for translation-only edits', () => {
  assert.ok(plan(['src/lib/registry/context-sources.ts'], present).units.includes('tests/regression/R-I18N-runtime-context.test.ts'))
  assert.ok(!plan(['i18n/translations.json'], present).units.includes('tests/regression/R-I18N-runtime-context.test.ts'))
})

test('reference plugin text changes select native view and resource checks without replaying plugin data business', () => {
  for (const file of ['examples/plugins/writing-notes/src/index.tsx', 'examples/plugins/world-festivals/manifest.json', 'scripts/i18n/plugin-source-keys.mjs']) {
    const result = plan([file], present)
    assert.ok(result.scripts.includes('plugins:check-kit'))
    assert.ok(result.nodeTests.includes('scripts/i18n/plugin-source-keys.test.mjs'))
    assert.ok(result.units.includes('tests/extensions/reference-views-language.test.tsx'))
    assert.ok(!result.units.includes('tests/extensions/plugin-lifecycle.test.ts'))
  }
  assert.ok(!plan(['i18n/translations.json'], present).units.includes('tests/extensions/reference-views-language.test.tsx'))
})

test('reference manifest and AI locale changes select exact source and stale/adoption checks without repeating business for translations alone', () => {
  for (const file of ['src/lib/extensions/reference-copy.ts','src/lib/extensions/ai-run.ts','src/lib/extensions/ai-registry.ts','src/lib/extensions/flows.ts','src/pages/WorkshopPage.tsx','src/components/extensions/ExtensionSurface.tsx','src/components/extensions/PluginAITasks.tsx','scripts/i18n/project-reference-plugins.mjs']) {
    const result = plan([file], present)
    assert.ok(result.scripts.includes('check:i18n:reference-plugins'),file)
    assert.ok(result.units.includes('tests/extensions/reference-manifests-language.test.tsx'),file)
    assert.ok(result.units.includes('tests/regression/R-EXTENSION1-durable-ai.test.ts'),file)
  }
  assert.ok(!plan(['i18n/translations.json'],present).units.includes('tests/extensions/reference-manifests-language.test.tsx'))
})

test('reference default and date formatting changes select initialization and existing-input preservation without per-language business replay',()=>{
  for(const file of ['src/lib/extensions/store.ts','src/lib/extensions/examples.ts','src/lib/extensions/reference-copy.ts','examples/plugins/calendar-service/src/index.tsx','examples/plugins/world-timeline/src/index.tsx']) {
    const result=plan([file],present)
    assert.ok(result.units.includes('tests/extensions/reference-defaults-language.test.tsx'),file)
    assert.ok(result.scripts.includes('check:i18n:reference-plugins'),file)
  }
  assert.ok(!plan(['i18n/translations.json'],present).units.includes('tests/extensions/reference-defaults-language.test.tsx'))
})

test('reference rule changes select full native rule fixtures and publication boundaries without repeating imports for translation-only edits',()=>{
  for(const file of ['src/lib/extensions/publication.ts','src/lib/extensions/reference-copy.ts','src/components/extensions/PluginPublicationReview.tsx','tools/plugin-sdk/reference-retirements.json','examples/plugins/harbor-rules/assets/rules.json']) {
    const result=plan([file],present)
    assert.ok(result.units.includes('tests/extensions/reference-rules-language.test.tsx'),file)
    assert.ok(result.units.includes('tests/extensions/publication.test.ts'),file)
    assert.ok(result.scripts.includes('check:i18n:reference-plugins'),file)
  }
  assert.ok(!plan(['i18n/translations.json'],present).units.includes('tests/extensions/reference-rules-language.test.tsx'))
})

test('open-world producer instruction edits select the frozen transport and start checks without replaying production for translation-only edits', () => {
  assert.ok(plan(['src/lib/open-world/scene-scripts-production.ts'], present).units.includes('tests/regression/R-OPEN-WORLD-G4-11A-scene-model-disclosure.test.ts'))
  for (const file of ['src/lib/open-world/mainline-production.ts', 'src/lib/open-world/source-curation.ts', 'src/lib/open-world/production-model-protocol.ts']) {
    assert.ok(plan([file], present).units.includes('tests/regression/R-I18N-open-world-production-wire.test.ts'), file)
  }
  for (const file of ['src/components/text-game/TextOpenWorldCreatorProductionStart.tsx', 'src/lib/open-world/creator-production-start.ts', 'src/lib/product-production/scheduler.ts']) {
    const result = plan([file], present)
    assert.ok(result.units.includes('tests/regression/R-OPEN-WORLD5-creator-production-start.test.ts'), file)
    assert.ok(result.units.includes('tests/regression/R-OPEN-WORLD5-creator-production-start-ui.test.tsx'), file)
  }
  assert.ok(!plan(['i18n/translations.json'], present).units.includes('tests/regression/R-I18N-open-world-production-wire.test.ts'))
  assert.ok(!plan(['i18n/translations.json'], present).units.includes('tests/regression/R-OPEN-WORLD-G4-11A-scene-model-disclosure.test.ts'))
})

test('native world-rule definitions retain exact source-role proof checks and pure locale projections',()=>{
 for(const file of ['src/lib/types/world-rules.ts','src/i18n/world-rules-ui.ts','scripts/i18n/project-world-rule-sources.mjs']){
  const result=plan([file],present)
  assert.ok(result.scripts.includes('check:i18n:canonical-bindings'),file)
  assert.ok(result.nodeTests.includes('scripts/i18n/project-world-rule-sources.test.mjs'),file)
  assert.ok(result.nodeTests.includes('scripts/i18n/project-canonical-source-bindings.test.mjs'),file)
  assert.ok(result.units.includes('tests/regression/R-I18N-world-rules-presentation.test.ts'),file)
 }
 const resource=plan(['i18n/translations.json'],present)
 assert.ok(resource.scripts.includes('check:i18n:canonical-bindings'))
 assert.ok(!resource.units.includes('tests/regression/R-I18N-world-rules-presentation.test.ts'))
})

test('notification language readers retain their terminal evidence and shared display checks', () => {
  for (const file of ['src/lib/open-world/player-notifications.ts', 'src/components/text-game/TextOpenWorldVNextPlayer.tsx', 'src/components/text-game/TextOpenWorldMapPanel.tsx', 'src/components/text-game/TextOpenWorldScenePanel.tsx', 'src/components/text-game/TextOpenWorldResultExpressionPanel.tsx']) {
    const result = plan([file], present)
    for (const unit of ['tests/regression/R-OPEN-WORLD4-player-notifications.test.ts', 'tests/regression/R-OPEN-WORLD4-player-hud-notifications-ui.test.tsx', 'tests/regression/R-OPEN-WORLD4-player-map-ui.test.tsx', 'tests/regression/R-I18N-open-world-player-surfaces.test.tsx']) assert.ok(result.units.includes(unit), file)
  }
  assert.ok(!plan(['docs/products/WORLD-ENGINE.md'], present).units.includes('tests/regression/R-OPEN-WORLD4-player-notifications.test.ts'))
})

test('player failure captions follow their untouched classifiers, native reader and real display consumers', () => {
  for (const file of ['scripts/i18n/project-player-error-copy.mjs', 'src/i18n/open-world-player-errors.generated.ts', 'src/lib/open-world/player-resilience.ts', 'src/lib/open-world/runtime-ai-resilience.ts', 'src/components/text-game/TextOpenWorldPlayerStateNotice.tsx', 'src/components/text-game/TextOpenWorldRuntimeAIFailureNotice.tsx', 'src/components/text-game/TextOpenWorldScenePanel.tsx', 'src/components/text-game/TextOpenWorldMapPanel.tsx', 'src/components/text-game/TextOpenWorldCraftingEconomyPanel.tsx']) {
    const result = plan([file], present)
    assert.ok(result.scripts.includes('check:i18n:canonical-bindings'), file)
    assert.ok(result.units.includes('tests/regression/R-I18N-open-world-player-errors.test.tsx'), file)
  }
  assert.ok(!plan(['docs/products/AVG.md'], present).units.includes('tests/regression/R-I18N-open-world-player-errors.test.tsx'))
})


test('fixed Skill copy selects master-backed projection and shared input-policy checks', () => {
  for (const file of ['src/lib/agent/skill-registry.ts', 'src/lib/agent/master-candidate-semantic-review.ts', 'src/i18n/registered-skill-copy.generated.ts', 'scripts/i18n/project-skill-copy.mjs', 'docs/roadmap/internationalization-skill-copy-manifest.json', 'i18n/translations.json']) {
    const selected = plan([file], present)
    assert.ok(selected.scripts.includes('check:i18n:skill-copy'), file)
    assert.ok(selected.nodeTests.includes('scripts/i18n/project-skill-copy.test.mjs'), file)
    assert.ok(selected.units.includes('tests/regression/R-I18N-registered-skill-copy.test.ts'), file)
  }
})

test('preset and node metadata select source-aware projection checks and shared native presentation checks', () => {
  for (const file of ['src/lib/ai/genre-metadata.ts', 'src/lib/ai/writing-styles.ts', 'src/i18n/work-intent.ts', 'src/i18n/preset-copy.generated.ts', 'scripts/i18n/project-preset-copy.mjs']) {
    const selected = plan([file], present)
    assert.ok(selected.scripts.includes('check:i18n:preset-copy'), file)
    assert.ok(selected.nodeTests.includes('scripts/i18n/project-preset-copy.test.mjs'), file)
    assert.ok(selected.units.includes('tests/regression/R-I18N-preset-and-node-captions.test.ts'), file)
  }
  for (const file of ['src/lib/node-authoring/catalog.ts', 'src/i18n/node-catalog.ts', 'src/i18n/node-execution.ts', 'src/lib/node-authoring/field-producer.ts', 'scripts/i18n/project-node-catalog-copy.mjs']) {
    const selected = plan([file], present)
    assert.ok(selected.scripts.includes('check:i18n:node-catalog-copy'), file)
    assert.ok(selected.nodeTests.includes('scripts/i18n/project-node-catalog-copy.test.mjs'), file)
    assert.ok(selected.units.includes('tests/regression/R-I18N-node-catalog.test.ts'), file)
  }
})

test('shared metadata and its reader review select complete native captions and source-aware checks', () => {
  for (const file of ['src/lib/types/codex.ts', 'src/lib/types/project.ts', 'src/i18n/codex-fields.ts', 'src/i18n/work-info.ts', 'scripts/i18n/shared-caption-consumers.json']) {
    const selected = plan([file], present)
    assert.ok(selected.scripts.includes('check:i18n:shared-captions'), file)
    assert.ok(selected.nodeTests.includes('scripts/i18n/project-shared-captions.test.mjs'), file)
    assert.ok(selected.units.includes('tests/regression/R-I18N-shared-captions.test.ts'), file)
  }
})

test('any source edit checks the shared caption reader closure without repeating unrelated native business cases', () => {
  const selected = plan(['src/new-feature.ts'], present)
  assert.ok(selected.scripts.includes('check:i18n:shared-captions'))
  assert.ok(!selected.units.includes('tests/regression/R-I18N-shared-captions.test.ts'))
})

test('narrator voice metadata and both caption readers select their existing language and preference regressions', () => {
  for (const file of ['src/lib/ttrpg/narration-listening-preferences.ts', 'src/components/ttrpg/TtrpgNarrationListeningSettings.tsx', 'src/components/ttrpg/TtrpgOpenVoiceStudio.tsx']) {
    const selected = plan([file], present)
    assert.ok(selected.units.includes('tests/regression/R-TTRPGOPEN10-narration-listening.test.tsx'), file)
    assert.ok(selected.units.includes('tests/regression/R-TTRPGOPEN10-voice-studio.test.tsx'), file)
  }
})

test('builtin chat starter reads and new-draft defaults select the shared localized preview and creation checks', () => {
  for (const file of ['src/lib/character-interaction/starter-experiences.ts', 'src/components/character-interaction/StarterExperiences.tsx', 'src/lib/character-interaction/default-settings.ts']) {
    const selected = plan([file], present)
    assert.ok(selected.units.includes('tests/regression/R-CHAT-08-starter-experiences.test.ts'), file)
    assert.ok(selected.units.includes('tests/regression/R-CHAT-08-starter-experiences-ui.test.tsx'), file)
  }
})

test('public screenshot editions and their resolver select byte integrity and both document projections', () => {
  for (const file of ['docs/assets/readme/home-current.png','website-docs/public/assets/current/fr/home-current.png','website-docs/public/images/tutorials/de/interactive/openworld-brief.png','docs/roadmap/internationalization-public-media-manifest.json','scripts/i18n/public-document-media.mjs']) {
    const selected = plan([file], present)
    for (const name of ['check:i18n:public-media','check:i18n:documents','check:i18n:readmes']) assert.ok(selected.scripts.includes(name),file)
    for (const name of ['public-document-media','project-documents','project-readmes']) assert.ok(selected.nodeTests.includes('scripts/i18n/'+name+'.test.mjs'),file)
  }
})

test('map comparison sources, editions and translations select the caption integrity check', () => {
  for (const file of ['examples/world-map-atlas/comparison/对照-full.jpg', 'examples/world-map-atlas/comparison/locales/fr.html',
    'examples/world-map-atlas/RESEARCH.md', 'i18n/translations.json', 'scripts/i18n/project-map-study-media.mjs']) {
    const selected = plan([file], present)
    assert.ok(selected.scripts.includes('check:i18n:map-study-media'), file)
    assert.ok(selected.nodeTests.includes('scripts/i18n/project-map-study-media.test.mjs'), file)
  }
})

test('text-game page copy, source diagnostics, recovery notices and price reports select their existing shared checks', () => {
  /** @type {Array<[string, string[]]>} */
  const cases = [
    ['src/pages/TextGameDevelopmentPage.tsx', ['R-BUG030-open-world-layout.test.tsx','R-OPEN-WORLD5-creator-entry-ui.test.tsx']],
    ['src/lib/open-world/creator-source.ts', ['R-OPEN-WORLD5-creator-source.test.ts','R-OPEN-WORLD5-creator-source-ui.test.tsx']],
    ['src/components/text-game/TextOpenWorldCreatorStudio.tsx', ['R-OPEN-WORLD5-creator-source.test.ts','R-OPEN-WORLD5-creator-source-ui.test.tsx']],
    ['src/components/text-game/TextOpenWorldCreatorWorkflow.tsx', ['R-OPEN-WORLD5-creator-brief-ui.test.tsx']],
    ['src/lib/open-world/creator-production-preflight.ts', ['R-OPEN-WORLD5-production-preflight.test.ts','R-OPEN-WORLD5-production-readiness-ui.test.tsx']],
    ['src/components/text-game/TextOpenWorldCreatorProductionReadiness.tsx', ['R-OPEN-WORLD5-production-preflight.test.ts','R-OPEN-WORLD5-production-readiness-ui.test.tsx']],
  ]
  for (const [file, units] of cases) {
    const selected = plan([file], present)
    for (const unit of units) assert.ok(selected.units.includes('tests/regression/'+unit),file+':'+unit)
  }
})

test('creator brief defaults and their UI select language, author-draft recovery and explicit-reset checks', () => {
  for (const file of ['src/lib/open-world/creator-brief.ts', 'src/components/text-game/TextOpenWorldCreatorBriefStudio.tsx']) {
    const selected = plan([file], present)
    assert.ok(selected.units.includes('tests/regression/R-OPEN-WORLD5-creator-brief.test.ts'), file)
    assert.ok(selected.units.includes('tests/regression/R-OPEN-WORLD5-creator-brief-ui.test.tsx'), file)
  }
})

test('tabletop default copy changes select the shared default, preservation and sentinel display checks', () => {
  for (const file of ['src/lib/ttrpg/authoring-settings.ts', 'src/lib/ttrpg/authoring-contract.ts', 'src/lib/ttrpg/authoring-contract-v2.ts', 'src/lib/ttrpg/authoring-service.ts', 'src/components/ttrpg/TtrpgProductionWizard.tsx', 'src/pages/TtrpgPage.tsx', 'src/components/product/ProductProductionStudio.tsx']) {
    assert.ok(plan([file], present).units.includes('tests/regression/R-I18N-ttrpg-default-copy.test.tsx'), file)
    assert.ok(plan([file], present).units.includes('tests/regression/R-TTRPG5-authoring.test.ts'), file)
  }
  assert.ok(!plan(['i18n/translations.json'], present).units.includes('tests/regression/R-I18N-ttrpg-default-copy.test.tsx'))
})

test('shared integer diagnostics select native labels and existing runtime behavior checks once', () => {
  for (const file of ['src/lib/product/runtime-values.ts', 'src/lib/ttrpg/runtime-state.ts', 'src/lib/ttrpg/runtime-event-reducer.ts']) {
    for (const unit of ['tests/regression/R-I18N-inline-diagnostic-labels.test.ts', 'tests/regression/R-TTRPGOPEN1-runtime-foundation.test.ts', 'tests/regression/R-TTRPGOPEN3-manual-action.test.ts']) assert.ok(plan([file], present).units.includes(unit), file + ':' + unit)
  }
  assert.ok(!plan(['i18n/translations.json'], present).units.includes('tests/regression/R-TTRPGOPEN3-manual-action.test.ts'))
})

test('canonical model metadata and its readers select the fixed-copy and configuration-preservation checks', () => {
  for (const file of ['src/lib/types/ai.ts', 'src/i18n/provider-model-copy.ts', 'src/components/settings/AIConfigPanel.tsx', 'src/components/settings/RacesGatewayEvalPanel.tsx']) {
    const next = plan([file], present)
    assert.ok(next.scripts.includes('check:i18n:provider-model-copy'))
    assert.ok(next.nodeTests.includes('scripts/i18n/project-provider-model-copy.test.mjs'))
    assert.ok(next.units.includes('tests/regression/R-I18N-settings-resource-captions.test.tsx'))
  }
  assert.ok(plan(['i18n/translations.json'], present).scripts.includes('check:i18n:provider-model-copy'))
  assert.ok(!plan(['i18n/translations.json'], present).units.includes('tests/regression/R-I18N-settings-resource-captions.test.tsx'))
})

test('fixed UI readers select their existing affected display and request checks', () => {
  for (const [file, unit] of [
    ['src/components/layout/PropertiesPanel.tsx', 'tests/regression/R-I18N-fixed-ui-copy.test.tsx'],
    ['src/components/project/ReferenceDetailCard.tsx', 'tests/regression/R-AUDIT6-reference-detail.test.tsx'],
    ['src/components/project/reference-view.ts', 'tests/regression/R-AUDIT6-reference-detail.test.tsx'],
    ['src/components/text-game/TextOpenWorldSaveSettingsPanel.tsx', 'tests/regression/R-OPEN-WORLD4-player-save-settings-ui.test.tsx'],
    ['src/components/outline/StorylineProgressPanel.tsx', 'tests/regression/R-PHASE39-storyline-progress-ui.test.tsx'],
  ]) assert.ok(plan([file], present).units.includes(unit), file)
})

test('tabletop instruction readers select the affected English request and existing runtime checks', () => {
  for (const [file, unit] of [
    ['src/lib/ttrpg/gm-harness.ts', 'tests/regression/R-HARNESS-RUNTIME3-ttrpg-skills.test.ts'],
    ['src/lib/ttrpg/gm-actor-harness.ts', 'tests/regression/R-HARNESS-RUNTIME3-ttrpg-skills.test.ts'],
    ['src/lib/ttrpg/player-harness.ts', 'tests/regression/R-HARNESS-RUNTIME3-ttrpg-skills.test.ts'],
    ['src/lib/ttrpg/decision-harness.ts', 'tests/regression/R-TTRPG4-ai-kp-director.test.ts'],
    ['src/lib/ttrpg/decision-harness.ts', 'tests/regression/R-TTRPG4B-private-guidance.test.ts'],
    ['src/lib/ttrpg/private-guidance.ts', 'tests/regression/R-TTRPG4B-private-guidance.test.ts'],
    ['src/lib/ttrpg/kp-coordinator.ts', 'tests/regression/R-TTRPG4F-complete-game.test.ts'],
    ['src/lib/ttrpg/player-coordinator.ts', 'tests/regression/R-TTRPG4F-complete-game.test.ts'],
    ['src/components/ttrpg/TtrpgPlayTable.tsx', 'tests/regression/R-TTRPG4F-complete-game.test.ts'],
    ['src/lib/ttrpg/open-authoring-edit.ts', 'tests/regression/R-TTRPGOPEN17-stage-policy-ui.test.tsx'],
  ]) assert.ok(plan([file], present).units.includes(unit), file)
})

test('source rule reviews select coupled collection, display-copy and evidence-coverage guards', () => {
  for (const file of ['scripts/i18n/collect-source-text.mjs','scripts/i18n/check-changed-source.mjs','scripts/i18n/merge-discoveries.mjs','scripts/i18n/source-coverage.mjs','scripts/i18n/source-reviews.json']) {
    const selected = plan([file], present)
    for (const check of ['scripts/i18n/collect-source-text.test.mjs','scripts/i18n/check-changed-source.test.mjs','scripts/i18n/source-coverage.test.mjs']) assert.ok(selected.nodeTests.includes(check), file)
  }
})

test('production Java inventory follows directory membership, including new and removed source files', () => {
  const file = 'android/app/src/main/java/com/storyforge/client/NewClient.java'
  const check = 'scripts/i18n/collect-native-text.test.mjs'
  assert.ok(plan([file], present).nodeTests.includes(check))
  assert.ok(plan([file], () => false).nodeTests.includes(check))
  assert.ok(!plan([file.replace('/main/', '/test/')], present).nodeTests.includes(check))
})
