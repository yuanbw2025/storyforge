import { execFileSync } from 'node:child_process'
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, posix } from 'node:path'
import { pathToFileURL } from 'node:url'
import { sourceArea } from '../i18n/check-changed-source.mjs'
import { corpusPath, manifestPath, readJson } from '../narrative-world-baseline-contract.mjs'

const narrativeEvidenceInputs = new Set([corpusPath, manifestPath, ...readJson(manifestPath).sourceFingerprintPaths])
const narrativeEvidence = 'tests/regression/R-NW-0B-evidence.test.ts'

const unit = /^(?:src|tests)\/.*\.test\.tsx?$/
const app = /^src\/.*\.(?:tsx?|jsx?|mjs|cjs)$/
const nodeTest = /^(?:scripts|tools)\/.*\.test\.[cm]?js$/
const tooling = /^(?:scripts|tools)\/.*\.[cm]?js$/
const workflow = /^\.github\/workflows\/[^/]+\.ya?ml$/
const scopeChecker = 'scripts/quality/check-merge-scope.mjs'
const routingTest = 'scripts/quality/check-merge-scope.test.mjs'
const databaseSchema = 'src/lib/db/schema.ts'
const mediaList = 'scripts/quality/avg-media-harnesses.txt'
const ordinaryVitest = ['run', '--tagsFilter', '!manual-media']
const manualMedia = new Set(readFileSync(new URL('./avg-media-harnesses.txt', import.meta.url), 'utf8').trim().split(/\r?\n/))
const tsConfig = /^tsconfig(?:\.[\w.-]+)?\.json$/

/** @param {string} command @param {string[]} args */
function run(command, args) {
  console.log('+', command, ...args)
  execFileSync(command, args, { stdio: 'inherit' })
}

/** @param {string[]} args */
function gitText(args) {
  return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 })
}

/** @param {string[]} args */
function names(args) {
  return gitText(args).split('\0').filter(Boolean)
}

/** @param {string} path */
function moduleName(path) {
  return path.replace(/\.(?:[cm]?[jt]sx?)$/, '').replace(/\/index$/, '')
}

/** @param {string} importer @param {string} specifier */
function importedModule(importer, specifier) {
  if (specifier.startsWith('@/')) return moduleName('src/' + specifier.slice(2))
  if (specifier.startsWith('.')) return moduleName(posix.join(posix.dirname(importer), specifier))
}

// Indirect and dynamic contracts are verified using the PR's targeted cases.
/** @param {string[]} changed @param {string[]} tests @param {(test: string) => string[]} importsOf
 * @param {(test:string, specifier:string, source:string)=>boolean} affected */
export function directTests(changed, tests, importsOf, affected = () => true) {
  const modules = new Map(changed.map(path => [moduleName(path), path]))
  return tests.filter(test => !manualMedia.has(test) && importsOf(test).some(specifier => {
    const name = importedModule(test, specifier)
    const source = name && modules.get(name)
    return source && affected(test, specifier, source)
  }))
}

/** @param {string[]} paths @param {(file: string) => boolean} [exists] */
export function plan(paths, exists = existsSync) {
  const present = paths.filter(exists)
  const source = paths.filter(path => app.test(path) && !unit.test(path))
  const nodeSources = paths.filter(path => tooling.test(path) && !nodeTest.test(path))
  /** @type {Set<string>} */
  const scripts = new Set()
  if (paths.some(path => /^tools\/plugin-sdk\/(?:kit-localization|build-developer-kit)\.mjs$/.test(path))) scripts.add('plugins:check-kit')
  if (paths.some(path => /^(?:src\/lib\/db(?:\/|\.ts$)|src\/lib\/registry\/project-tables\.ts$)/.test(path))) scripts.add('check:required-tables')
  // The manual records call-site line numbers. A move or deletion also changes its output.
  if (paths.some(path => /^src\/(?:components|hooks|lib)\/.*\.tsx?$/.test(path)
    || /^scripts\/(?:generate-ai-manual|ai-call-meta|ai-manual-context-sources)\.mjs$/.test(path)
    || path === 'docs/AI-FUNCTIONS-MANUAL.generated.md')) scripts.add('check:ai-manual')
  if (paths.includes(manifestPath)) scripts.add('check:narrative-world')
  const nodeTests = new Set(present.filter(path => nodeTest.test(path)))
  if (paths.some(path => /^(?:docs\/assets\/readme\/|website-docs\/public\/assets\/current\/|website-docs\/public\/images\/tutorials\/)/.test(path)
    || path === 'docs/roadmap/internationalization-public-media-manifest.json' || /^scripts\/i18n\/public-document-media(?:\.test)?\.mjs$/.test(path))) {
    scripts.add('check:i18n:public-media')
    scripts.add('check:i18n:documents')
    scripts.add('check:i18n:readmes')
    nodeTests.add('scripts/i18n/public-document-media.test.mjs')
    nodeTests.add('scripts/i18n/project-documents.test.mjs')
    nodeTests.add('scripts/i18n/project-readmes.test.mjs')
  }
  if (paths.some(path => path === 'i18n/translations.json'
    || path === 'examples/world-map-atlas/RESEARCH.md' || path.startsWith('examples/world-map-atlas/comparison/')
    || path === 'docs/roadmap/internationalization-map-study-media-manifest.json'
    || /^scripts\/i18n\/project-map-study-media(?:\.test)?\.mjs$/.test(path))) {
    scripts.add('check:i18n:map-study-media')
    nodeTests.add('scripts/i18n/project-map-study-media.test.mjs')
  }
  if (paths.some(path => /^README(?:\.(?:en|fr|de|it|es))?\.md$/.test(path)
    || ['i18n/translations.json', 'i18n/readme-anchor-identities.json', 'scripts/i18n/project-readmes.mjs', 'scripts/i18n/project-documents.mjs', 'scripts/i18n/project-document-source-bindings.mjs'].includes(path))) {
    scripts.add('check:i18n:readmes')
    nodeTests.add('scripts/i18n/project-readmes.test.mjs')
    nodeTests.add('scripts/i18n/project-document-source-bindings.test.mjs')
  }
  if (paths.some(path => /^docs\/(?:AI-FUNCTIONS-MANUAL\.(?:generated|semantic)|guides\/CLIENT-DISTRIBUTION)(?:\.(?:en|fr|de|it|es))?\.md$/.test(path)
    || /^docs\/roadmap\/internationalization-(?:ai-manual|ai-semantic-guide|client-distribution-guide)-manifest\.json$/.test(path)
    || /^scripts\/(?:generate-ai-manual|i18n\/project-ai-manual(?:-source)?)\.mjs$/.test(path))) {
    nodeTests.add('scripts/i18n/project-ai-manual.test.mjs')
  }
  const feedbackBinder = paths.some(path => /^scripts\/i18n\/bind-project-error-states(?:\.test)?\.mjs$/.test(path))
  if (feedbackBinder) nodeTests.add('scripts/i18n/bind-project-error-states.test.mjs')
  if (paths.some(path => /^scripts\/i18n\/bind-project-display-maps(?:\.test)?\.mjs$/.test(path))) nodeTests.add('scripts/i18n/bind-project-display-maps.test.mjs')
  if (paths.some(path => path === 'i18n/translations.json' || /^tools\/plugin-sdk\/(?:kit-localization|build-developer-kit)\./.test(path)
    || /^scripts\/i18n\/(?:collect-source-text|project-documents)\./.test(path))) nodeTests.add('tools/plugin-sdk/kit-localization.test.mjs')
  if (paths.some(path => path === 'i18n/translations.json' || path === 'scripts/i18n/project-documents.mjs'
    || /^website-docs\/\.vitepress\/(?:project-doc-[^/]+\.[cm]?[jt]s|config\.mts|theme\/components\/FeedbackForm\.vue)$/.test(path))) {
    nodeTests.add('scripts/i18n/project-documents.test.mjs')
  }
  if (paths.some(path => ['scripts/i18n/inventory.mjs', 'scripts/i18n/collect-source-text.mjs', 'scripts/i18n/read-source-containers.py'].includes(path))) {
    nodeTests.add('scripts/i18n/collect-source-text.test.mjs')
  }
  // Any new literal importer must be reviewed before canonical prompt sources
  // can retain their exact native-consumer coverage proof. No model/UI run.
  if (paths.some(path => /^src\/.*\.(?:ts|tsx)$/.test(path) || path === 'i18n/translations.json'
    || /^scripts\/i18n\/(?:project-novel-prompt-(?:projection|source-bindings)|collect-source-text)\./.test(path)
    || path === 'docs/roadmap/internationalization-novel-prompt-manifest.json'
    || /^src\/i18n\/(?:prompts\/|.*signature\.mjs$|prompt-contract\.mjs$)/.test(path))) scripts.add('check:i18n:novel-projection')
  if (paths.some(path => /^scripts\/i18n\/(?:project-novel-prompt-(?:projection|source-bindings)|collect-source-text)\./.test(path))) {
    nodeTests.add('scripts/i18n/project-novel-prompt-projection.test.mjs')
    nodeTests.add('scripts/i18n/project-novel-prompt-source-bindings.test.mjs')
  }
  if (paths.some(path => /^src\/.*\.(?:ts|tsx)$/.test(path) || path === 'i18n/translations.json'
    || /^scripts\/i18n\/(?:project-builtin-prompt-(?:projection|source-bindings)|project-crafted-prompt-origins|project-builtin-assembled-origins|collect-source-text)\./.test(path)
    || path === 'docs/roadmap/internationalization-builtin-prompt-manifest.json'
    || /^src\/i18n\/(?:prompts\/|.*signature\.mjs$|prompt-contract\.mjs$)/.test(path))) scripts.add('check:i18n:builtin-projection')
  if (paths.some(path => /^scripts\/i18n\/(?:project-builtin-prompt-(?:projection|source-bindings)|project-crafted-prompt-origins|project-builtin-assembled-origins|collect-source-text)\./.test(path))) {
    nodeTests.add('scripts/i18n/project-builtin-prompt-projection.test.mjs')
    nodeTests.add('scripts/i18n/project-builtin-prompt-source-bindings.test.mjs')
    nodeTests.add('scripts/i18n/project-crafted-prompt-origins.test.mjs')
    nodeTests.add('scripts/i18n/project-builtin-assembled-origins.test.mjs')
  }
  // The native text inventory enumerates this directory, including additions and deletions.
  if (paths.some(path => /^android\/app\/src\/main\/java\/com\/storyforge\/client\/[^/]+\.java$/.test(path))) {
    nodeTests.add('scripts/i18n/collect-native-text.test.mjs')
  }
  const nativeLanguage = paths.some(path => path === 'scripts/distribution/arch/storyforge.desktop' || /^scripts\/desktop\/(?:language|application-menu|locales|updater|file-system-permissions|http-transport|main|preload)\./.test(path)
    || /^android\/app\/src\/main\/(?:java\/com\/storyforge\/client\/(?:ClientLanguage|ClientUpdatePlugin|StoryForgeFilesPlugin|StoryForgeHttpPlugin)\.java|assets\/storyforge-native-locales\.json)$/.test(path)
    || /^src\/(?:i18n\/(?:native-client\.|domains\/native-client\/)|lib\/platform\/client-(?:updates|language)\.|components\/settings\/ClientUpdatePanel\.)/.test(path)
    || ['src/i18n/index.ts', 'src/i18n/state.ts', 'src/i18n/catalog.json', 'src/main.tsx'].includes(path))
  if (nativeLanguage) for (const file of ['scripts/desktop/language.test.mjs', 'scripts/desktop/updater.test.mjs',
    'scripts/desktop/file-system-permissions.test.mjs', 'scripts/desktop/http-transport.test.mjs', 'scripts/i18n/translation-table.test.mjs']) nodeTests.add(file)
  if (nativeLanguage || paths.includes('i18n/translations.json') || paths.includes('scripts/i18n/translation-table.mjs')) scripts.add('check:i18n:native')
  if (paths.some(path => ['scripts/i18n/project-copy-bindings.mjs', 'scripts/i18n/collect-native-text.mjs', 'scripts/i18n/collect-source-text.mjs'].includes(path)) || nativeLanguage) {
    nodeTests.add('scripts/i18n/project-copy-bindings.test.mjs')
    nodeTests.add('scripts/i18n/collect-native-text.test.mjs')
  }
  if (paths.some(path => ['src/App.tsx', 'src/lib/agent/ai-entry-registry.json', 'docs/roadmap/internationalization-work-matrix.json',
    'scripts/i18n/check-changed-source.mjs', 'scripts/i18n/source-reviews.json', 'scripts/i18n/inventory.mjs'].includes(path))) {
    nodeTests.add('scripts/i18n/check-changed-source.test.mjs')
  }
  if(paths.some(path=>path==='i18n/translations.json' || /^scripts\/i18n\/translation-table(?:\.test)?\.mjs$/.test(path)))nodeTests.add('scripts/i18n/translation-table.test.mjs')
  if(paths.some(path=>path==='i18n/translations.json' || /^scripts\/i18n\/(?:translation-table|source-coverage|collect-source-text)(?:\.test)?\.mjs$/.test(path)))nodeTests.add('scripts/i18n/source-coverage.test.mjs')
  if(paths.some(path=>/^showcase\/motion-drama\//.test(path)||/^src\/(?:components\/motion-drama\/|lib\/motion-drama\/|i18n\/(?:domains\/motion-|motion-))/.test(path)||path==='src/pages/MotionMaterialsPage.tsx')) {
    // English exercises the common pipeline; all columns retain resource checks.
    // Browser/layout acceptance remains an explicit headless run when relevant.
    nodeTests.add('scripts/i18n/translation-table.test.mjs')
  }
  if (paths.some(path => /^src\/i18n\/prompts\//.test(path)
    || /^scripts\/i18n\/prompt-resource-chunks\./.test(path) || ['vite.config.ts', 'vite.adventure-player.config.ts'].includes(path))) {
    nodeTests.add('scripts/i18n/prompt-resource-chunks.test.mjs')
  }
  if (paths.some(path => /^src\/i18n\/(?:catalog-source-(?:hashes\.json|contract\.)|catalog-sha256\.|content-signature\.)/.test(path)
    || /^scripts\/i18n\/(?:check-resources|catalog-source-contract)/.test(path) || ['package.json', 'package-lock.json'].includes(path))) {
    nodeTests.add('scripts/i18n/catalog-source-contract.test.mjs')
    nodeTests.add('scripts/i18n/check-resources.test.mjs')
  }
  if (paths.some(path => ['src/i18n/project-copy-value.ts', 'scripts/i18n/bind-project-error-details.mjs',
    'scripts/i18n/bind-project-error-details.test.mjs', 'scripts/i18n/bind-project-forwarded-errors.mjs',
    'scripts/i18n/bind-project-forwarded-errors.test.mjs', 'scripts/i18n/typed-diagnostic-sinks.mjs',
    'scripts/i18n/typed-diagnostic-sinks.test.mjs'].includes(path))) {
    nodeTests.add('scripts/i18n/project-copy-error.test.mjs')
    nodeTests.add('scripts/i18n/bind-project-error-details.test.mjs')
    nodeTests.add('scripts/i18n/bind-project-forwarded-errors.test.mjs')
    nodeTests.add('scripts/i18n/typed-diagnostic-sinks.test.mjs')
  }
  for (const path of nodeSources) {
    const sibling = path.replace(/(\.[cm]?js)$/, '.test$1')
    if (exists(sibling)) nodeTests.add(sibling)
  }
  const mcpRoutes = paths.some(path => /^(?:src\/lib\/storyforge-mcp\/application(?:\.ts|\/.*\.ts)|scripts\/storyforge-mcp\/catalog\.(?:mjs|d\.mts))$/.test(path))
  if (mcpRoutes) {
    nodeTests.add('scripts/storyforge-mcp/catalog.test.mjs')
  }
  if (paths.some(path => workflow.test(path) || path === scopeChecker || path === mediaList)) nodeTests.add(routingTest)
  const previewCatalog = paths.some(path => ['i18n/translations.json', 'ui-preview/src/catalog.ts', 'ui-preview/src/catalog.generated.ts', 'ui-preview/src/catalog-localized.ts', 'scripts/i18n/project-preview-catalog.mjs', 'scripts/i18n/project-preview-catalog.test.mjs'].includes(path))
  if (previewCatalog) nodeTests.add('scripts/i18n/project-preview-catalog.test.mjs')
  const typeConfigs = present.filter(path => tsConfig.test(path))
  const designPreview = paths.some(path => /^ui-preview\/(?:src\/|tsconfig\.json$|index\.html$)/.test(path))
  if (designPreview) {
    typeConfigs.push('ui-preview/tsconfig.json')
    nodeTests.add('scripts/i18n/project-source-projection.test.mjs')
  }
  if (paths.includes('ui-preview/src/workspaces.tsx')) nodeTests.add('scripts/i18n/translation-controls.test.mjs')
  if (source.some(path => !exists(path)) || paths.some(path => ['package.json', 'package-lock.json'].includes(path))) typeConfigs.push('tsconfig.json')
  // Resource key changes can invalidate typed callers even when no TS file changed.
  if (paths.some(path => /^src\/i18n\/.*\.json$/.test(path))) typeConfigs.push('tsconfig.json')
  if (paths.some(path => ['scripts/i18n/collect-source-text.mjs', 'scripts/i18n/check-changed-source.mjs', 'scripts/i18n/merge-discoveries.mjs', 'scripts/i18n/source-coverage.mjs', 'scripts/i18n/source-reviews.json'].includes(path))) {
    for (const check of ['scripts/i18n/collect-source-text.test.mjs', 'scripts/i18n/check-changed-source.test.mjs', 'scripts/i18n/source-coverage.test.mjs']) nodeTests.add(check)
  }
  const registryCaptionSource = paths.some(path => /^src\/lib\/registry\/.*\.ts$/.test(path) || ['src/i18n/registered-field-captions.ts', 'scripts/i18n/project-registry-field-captions.mjs', 'scripts/i18n/project-registry-field-captions.test.mjs', 'docs/roadmap/internationalization-registry-field-captions-manifest.json', 'src/components/editor/RegisteredTextReplacePanel.tsx', 'src/lib/editor/registered-text-replacement.ts', 'src/components/world-engine/WorldResourceBrowser.tsx', 'src/components/agent/LongformDraftPanel.tsx', 'src/lib/home/search.ts'].includes(path))
  const nativeNavigation = paths.some(path => /^src\/components\/(?:world-engine|longform|comic|motion-drama|avg|ttrpg|ai-town)\/(?:navigation|author-navigation|world-engine-presentation)\.ts$/.test(path)
    || /^src\/pages\/(?:WorldEnginePage|WorkspacePage|LongformLibraryPage|ComicPage|MotionMaterialsPage|AvgPage|TtrpgPage|AiTownPage)\.tsx$/.test(path)
    || ['src/components/longform/LongformLayout.tsx', 'src/components/short-novel/ShortNovelFields.tsx', 'src/components/layout/sidebar-tree.ts', 'src/components/layout/ContentTypeBadge.tsx', 'src/i18n/longform-navigation.ts', 'src/i18n/upper-product-navigation.ts', 'src/i18n/module-content-type.ts', 'src/i18n/short-novel.ts', 'src/i18n/comic-ui.ts', 'src/i18n/motion-ui.ts', 'scripts/i18n/project-native-navigation.mjs', 'scripts/i18n/project-native-navigation.test.mjs', 'scripts/i18n/project-canonical-source-bindings.mjs', 'docs/roadmap/internationalization-native-navigation-manifest.json'].includes(path))
  if (nativeNavigation || paths.includes('i18n/translations.json')) {
    nodeTests.add('scripts/i18n/project-native-navigation.test.mjs')
    nodeTests.add('scripts/i18n/project-canonical-source-bindings.test.mjs')
  }
  if (registryCaptionSource || paths.includes('i18n/translations.json')) {
    scripts.add('check:i18n:registry-fields')
    nodeTests.add('scripts/i18n/project-registry-field-captions.test.mjs')
  }
  const sourceLabels = paths.some(path => ['src/lib/registry/context-sources.ts', 'src/i18n/registered-context.ts', 'src/i18n/registered-source-labels.generated.ts', 'scripts/i18n/registered-source-labels.mjs', 'scripts/i18n/registered-source-labels.test.mjs'].includes(path))
  if (sourceLabels || paths.includes('i18n/translations.json')) {
    scripts.add('check:i18n:source-labels')
    nodeTests.add('scripts/i18n/registered-source-labels.test.mjs')
  }
  const sharedCaptionCopy = paths.some(path => ['src/lib/types/codex.ts', 'src/lib/types/project.ts', 'src/i18n/codex-fields.ts', 'src/i18n/codex-ui.ts', 'src/i18n/work-info.ts', 'src/i18n/work-intent.ts', 'scripts/i18n/project-shared-captions.mjs', 'scripts/i18n/project-shared-captions.test.mjs', 'scripts/i18n/shared-caption-consumers.json'].includes(path)
    || /^src\/.*\.[cm]?[jt]sx?$/.test(path) && existsSync(path) && /\b(?:BUILTIN_CATEGORIES|CODEX_DOMAIN_LABELS|CODEX_COMMON_LABELS|GENRE_OPTIONS|WORK_STATUS_LABELS)\b/.test(readFileSync(path, 'utf8')))
  if (paths.some(path => /^src\/.*\.[cm]?[jt]sx?$/.test(path))) scripts.add('check:i18n:shared-captions')
  if (paths.some(path => /^src\/.*\.[cm]?[jt]sx?$/.test(path)
    || ['i18n/translations.json', 'src/i18n/chat-runtime-objective-frames.json', 'scripts/i18n/project-chat-action-instructions.mjs', 'docs/roadmap/internationalization-chat-action-instructions.json'].includes(path))) {
    scripts.add('check:i18n:chat-action-instructions')
  }
  if (sharedCaptionCopy || paths.includes('i18n/translations.json')) {
    scripts.add('check:i18n:shared-captions')
    nodeTests.add('scripts/i18n/project-shared-captions.test.mjs')
  }
  const presetCopy = paths.some(path => ['src/lib/ai/genre-metadata.ts', 'src/lib/ai/writing-styles.ts', 'src/i18n/work-intent.ts', 'src/i18n/preset-copy.generated.ts', 'scripts/i18n/project-preset-copy.mjs', 'scripts/i18n/project-preset-copy.test.mjs', 'docs/roadmap/internationalization-preset-copy-manifest.json'].includes(path))
  if (presetCopy || paths.includes('i18n/translations.json')) {
    scripts.add('check:i18n:preset-copy')
    nodeTests.add('scripts/i18n/project-preset-copy.test.mjs')
  }
  const nodeCatalogCopy = paths.some(path => ['src/lib/node-authoring/catalog.ts', 'src/i18n/node-catalog.ts', 'src/i18n/node-execution.ts', 'src/i18n/node-catalog-bindings.json', 'src/lib/node-authoring/executor.ts', 'src/lib/node-authoring/domain-execution.ts', 'src/lib/node-authoring/field-producer.ts', 'scripts/i18n/project-node-catalog-copy.mjs', 'scripts/i18n/project-node-catalog-copy.test.mjs', 'docs/roadmap/internationalization-node-catalog-copy-manifest.json'].includes(path))
  if (nodeCatalogCopy || paths.includes('i18n/translations.json')) {
    scripts.add('check:i18n:node-catalog-copy')
    nodeTests.add('scripts/i18n/project-node-catalog-copy.test.mjs')
  }
  const skillCopy = paths.some(path => ['src/lib/agent/skill-registry.ts', 'src/lib/agent/master-candidate-semantic-review.ts', 'src/i18n/registered-skill-copy.generated.ts', 'scripts/i18n/project-skill-copy.mjs', 'scripts/i18n/project-skill-copy.test.mjs', 'docs/roadmap/internationalization-skill-copy-manifest.json'].includes(path))
  if (skillCopy || paths.includes('i18n/translations.json')) {
    scripts.add('check:i18n:skill-copy')
    nodeTests.add('scripts/i18n/project-skill-copy.test.mjs')
  }
  const artifactCaptions = paths.some(path => ['src/lib/open-world/creator-artifact-governance.ts', 'src/i18n/creator-artifact-captions.generated.ts', 'scripts/i18n/project-artifact-captions.mjs', 'scripts/i18n/project-artifact-captions.test.mjs', 'src/components/text-game/TextOpenWorldCreatorArtifactBrowser.tsx'].includes(path))
  if (artifactCaptions || paths.includes('i18n/translations.json')) {
    scripts.add('check:i18n:artifact-captions')
    nodeTests.add('scripts/i18n/project-artifact-captions.test.mjs')
  }
  const chatPolicyManifest = 'docs/roadmap/internationalization-chat-action-instructions.json'
  /** @type {{dependencies?: readonly {path: string}[]}} */
  const chatPolicy = existsSync(chatPolicyManifest) ? JSON.parse(readFileSync(chatPolicyManifest, 'utf8')) : {}
  const chatPolicyDependencies = new Set(chatPolicy.dependencies?.map(source => source.path) ?? [])
  const chatCanonicalBindings = paths.some(path => chatPolicyDependencies.has(path) || [chatPolicyManifest,
    'scripts/i18n/project-chat-action-instructions.mjs', 'src/i18n/chat-action-instructions.ts', 'src/i18n/runtime-instructions.ts',
    'src/i18n/chat-review-instructions.ts', 'src/lib/character-interaction/harness.ts',
    'src/lib/character-interaction/situation-harness.ts', 'src/lib/character-interaction/action-choice-harness.ts',
  ].includes(path))
  const canonicalSourceBindings = chatCanonicalBindings || paths.some(path => ['scripts/i18n/project-canonical-source-bindings.mjs', 'scripts/i18n/project-canonical-source-bindings.test.mjs', 'scripts/i18n/registered-source-labels.mjs', 'scripts/i18n/collect-source-text.mjs', 'src/i18n/registered-context.ts', 'src/lib/registry/context-sources.ts', 'src/lib/registry/assemble-context.ts', 'src/lib/agent/context-gateway-input.ts', 'src/lib/agent/run/history-agent-durable.ts', 'src/components/text-game/TextOpenWorldCreatorArtifactBrowser.tsx', 'src/lib/open-world/creator-artifact-governance.ts'].includes(path) || /^ui-preview\/src\/.*\.[jt]sx?$/.test(path))
  const referenceSourceBindings = paths.some(path => [
    'scripts/i18n/project-reference-source-bindings.mjs', 'scripts/i18n/project-reference-source-bindings.test.mjs',
    'scripts/i18n/project-reference-plugins.mjs', 'src/i18n/reference-plugin-copy.json',
    'docs/roadmap/internationalization-reference-plugin-manifest.json',
  ].includes(path) || /^src\/(?:lib\/extensions\/(?:reference-copy|ai-run|ai-registry|flows|runtime|store|publication)|pages\/WorkshopPage|components\/extensions\/(?:ExtensionSurface|PluginAITasks|PluginTools|PluginPublicationReview))\.tsx?$/.test(path)
    || /^tests\/fixtures\/i18n\/reference-plugin-(?:views|manifests-integration|defaults|rules)-20261211\.json$/.test(path))
  if (referenceSourceBindings) {
    scripts.add('check:i18n:canonical-bindings')
    nodeTests.add('scripts/i18n/project-reference-source-bindings.test.mjs')
  }
  const kitSourceBindings = paths.some(path => [
    'scripts/i18n/project-kit-source-bindings.mjs', 'scripts/i18n/project-kit-source-bindings.test.mjs',
    'tools/plugin-sdk/build-developer-kit.mjs', 'tools/plugin-sdk/kit-localization.mjs',
    'scripts/i18n/project-documents.mjs', 'website-docs/.vitepress/project-doc-markdown.mjs',
    'website-docs/.vitepress/i18n-source-manifest.json', 'docs/guides/PLUGIN-DEVELOPMENT.md',
    'tools/mcp-bridge/README.md', 'docs/roadmap/PLUGIN-WORKSHOP-V1.md', 'tools/plugin-sdk/index.d.ts', 'LICENSE',
  ].includes(path) || /^(?:tools\/plugin-sdk\/authoring|examples\/plugins)\//.test(path)
    || /^(?:public\/workshop|website-docs\/public\/downloads\/workshop)\/(?:zh-CN\/|en\/|fr\/|de\/|it\/|es\/)?(?:developer-kit\.json|developer-prompt\.txt|storyforge-plugin-author\.zip)$/.test(path)
    || /^website-docs\/(?:en\/|fr\/|de\/|it\/|es\/)?workshop\/.*\.md$/.test(path))
  if (kitSourceBindings) {
    scripts.add('check:i18n:canonical-bindings')
    nodeTests.add('scripts/i18n/project-kit-source-bindings.test.mjs')
  }
  if (canonicalSourceBindings || paths.includes('i18n/translations.json')) {
    scripts.add('check:i18n:canonical-bindings')
    nodeTests.add('scripts/i18n/project-canonical-source-bindings.test.mjs')
    nodeTests.add('scripts/i18n/project-document-source-bindings.test.mjs')
  }
  const units = present.filter(path => unit.test(path) && !manualMedia.has(path))
  if (paths.some(path => /^src\/lib\/ai\/prompt-seeds?(?:-[^/]+)?\.ts$/.test(path)
    || /^src\/lib\/creation\/(?:preparation|story-core|world-entry|worldview)-content-skill\.ts$/.test(path)
    || ['src/lib/inspiration/preparation-contract.ts', 'src/lib/ai/builtin-prompt-identities.json',
      'tests/fixtures/i18n/longform-prompt-revision-v1.json'].includes(path))) {
    units.push('tests/regression/R-AUDIT6-prompt-seed-integrity.test.ts', 'tests/regression/R-I18N-prompt-identities.test.ts')
  }
  if (mcpRoutes || paths.some(path => path === 'src/components/settings/StoryForgeMcp.tsx' ||
    path.startsWith('src/components/settings/mcp-approval/'))) {
    units.push('tests/regression/R-MCP-command-routes.test.ts')
  }
  if (paths.some(path => ['i18n/translations.json', 'src/lib/registry/fact-predicate-registry.ts',
    'src/i18n/fact-predicate-copy.ts', 'src/lib/ai/adapters/fact-extract-adapter.ts',
    'src/lib/node-authoring/chapter-source.ts', 'src/lib/fact-ledger/human-readable-io.ts',
    'src/components/facts/FactLibraryPanel.tsx', 'src/components/facts/WorldConstitutionPanel.tsx',
    'scripts/i18n/project-fact-predicate-copy.mjs', 'docs/roadmap/internationalization-fact-predicate-copy-manifest.json'].includes(path))) {
    nodeTests.add('scripts/i18n/project-fact-predicate-copy.test.mjs')
    nodeTests.add('scripts/i18n/project-canonical-source-bindings.test.mjs')
    units.push('tests/regression/R-I18N-fact-project-copy.test.ts', 'tests/regression/R-I18N-panel-fixed-copy.test.tsx')
  }
  if (paths.some(path => ['src/i18n/outline-output-parser.ts', 'src/i18n/outline-request.ts',
    'src/lib/ai/parse-outline-output.ts', 'src/lib/ai/batch-outline-runner.ts',
    'src/lib/outline/generation-node.ts', 'src/lib/outline/harness.ts', 'src/lib/outline/candidate-lifecycle.ts',
    'src/lib/outline/prompt-instructions.ts', 'src/components/outline/OutlinePanel.tsx',
    'src/components/outline/useOutlineBatchGeneration.ts', 'src/components/outline/useOutlineGenerationController.ts'].includes(path))) {
    units.push('tests/regression/R-I18N-outline-output-parser.test.ts')
  }

  if (paths.some(path => /^src\/lib\/outline\/(?:chunked-(?:generator|session)|direction-template|narrative-engine|generation-modes)\.ts$/.test(path)
    || /^src\/components\/outline\/(?:useChunkedGeneration|ChunkedGenerationPanel)\.tsx?$/.test(path))) {
    units.push('tests/regression/R-I18N-chunked-outline.test.ts')
  }

  if (paths.some(path => /^src\/lib\/character-interaction\/(?:harness|memory-review-harness|action-instructions|action-choice-(?:contract|harness|evidence|input-budget)|situation-harness|review-instructions|runtime-instructions|narrative-action-prompt)\.ts$/.test(path)
    || /^src\/i18n\/chat-(?:action-instructions(?:\.generated)?|instruction-copy|review-instructions|runtime-objective)\.ts$/.test(path)
    || ['src/i18n/chat-runtime-objective-frames.json', 'src/i18n/runtime-instructions.ts', 'scripts/i18n/project-chat-action-instructions.mjs'].includes(path))) {
    units.push('tests/regression/R-I18N-chat-runtime-instructions.test.ts')
  }
  const chatContextCopy = paths.some(path => /^src\/lib\/character-interaction\/(?:context-(?:format|selection|reader-version|inspector)|coordinator-(?:audience|selection|dialogue)|history-(?:selection|actor-context|coordinator-context)|narrative-(?:audience|situations)|source-unit-runtime|runtime|harness|situation-harness|action-choice-(?:harness|evidence))\.ts$/.test(path) || path === 'src/lib/registry/context-sources.ts')
  if (chatContextCopy) units.push('tests/regression/R-I18N-chat-runtime-instructions.test.ts', 'tests/regression/R-CHAT-03-context-inspector.test.ts')
  if (chatContextCopy || paths.includes('i18n/translations.json')) nodeTests.add('scripts/i18n/chat-context-resources.test.mjs')
  if (paths.some(path => ['src/lib/world-map/atlas/paint-preview.ts', 'src/lib/world-map/atlas/image-connection.ts', 'src/components/geography/AtlasPaintControls.tsx'].includes(path))) units.push('tests/regression/R-I18N-map-paint-copy.test.ts', 'tests/regression/R-world-map-image-workflow.test.ts', 'tests/regression/R-world-map-paint-preview.test.ts')
  if (paths.includes('src/components/character-interaction/NarrativeContextInspector.tsx')) units.push('tests/regression/R-CHAT-03-context-inspector.test.ts')
  if (sharedCaptionCopy || paths.includes('i18n/translations.json')) units.push('tests/regression/R-I18N-shared-captions.test.ts', 'tests/regression/R-I18N-codex-fields.test.ts')
  if (skillCopy || paths.includes('i18n/translations.json')) units.push('tests/regression/R-I18N-registered-skill-copy.test.ts')
  if (presetCopy || nodeCatalogCopy || paths.includes('i18n/translations.json')) units.push('tests/regression/R-I18N-preset-and-node-captions.test.ts')
  if (presetCopy) units.push('tests/regression/R-I18N-work-intent.test.ts')
  if (nodeCatalogCopy) units.push('tests/regression/R-I18N-node-catalog.test.ts')
  const avgNoticeChain = paths.some(path => /^src\/components\/avg\/(?:AssemblyWorkbench|CharacterFamilyPanel|HistoricalImagePanel(?:V5)?|ImageProcessingPlanPanel|Media(?:Production|Recovery)Panel|Sound(?:LocalRepair|ProcessingDraft|Production|Requirements)Panel|Visual(?:ImageRoute|Planning|ProposalReuse(?:V5)?)Panel|Voice(?:LocalRepair|Production|Recovery)Panel)\.tsx$/.test(path))
  if (feedbackBinder || avgNoticeChain || paths.includes('src/components/ttrpg/TtrpgNarrationListeningSettings.tsx')) units.push('tests/regression/R-I18N-project-message-state.test.tsx')
  if (paths.some(path => ['src/lib/ttrpg/narration-listening-preferences.ts', 'src/components/ttrpg/TtrpgNarrationListeningSettings.tsx', 'src/components/ttrpg/TtrpgOpenVoiceStudio.tsx'].includes(path))) units.push('tests/regression/R-TTRPGOPEN10-narration-listening.test.tsx', 'tests/regression/R-TTRPGOPEN10-voice-studio.test.tsx')
  if (paths.some(path => ['src/lib/character-interaction/starter-experiences.ts', 'src/components/character-interaction/StarterExperiences.tsx', 'src/lib/character-interaction/default-settings.ts'].includes(path))) units.push('tests/regression/R-CHAT-08-starter-experiences.test.ts', 'tests/regression/R-CHAT-08-starter-experiences-ui.test.tsx')
  if (feedbackBinder || avgNoticeChain) units.push('tests/regression/R-AVG-04A22-workbench-progress-read.test.tsx', 'tests/regression/R-AVG-04A5-processing-panel.test.tsx')
  if (paths.some(path => ['src/components/avg/AssemblyWorkbench.tsx', 'src/components/avg/VisualPlanningPanel.tsx'].includes(path))) units.push('tests/regression/R-AVG-04A7-v5-panel-guard.test.tsx')
  if (paths.some(path => ['scripts/i18n/bind-project-display-maps.mjs', 'src/components/text-game/TextOpenWorldCreatorQualityStudio.tsx'].includes(path))) units.push('tests/regression/R-OPEN-WORLD5-creator-quality-ui.test.tsx')
  if (paths.some(path => ['src/components/text-game/TextOpenWorldCreatorBriefStudio.tsx', 'src/lib/open-world/creator-brief.ts'].includes(path))) units.push('tests/regression/R-OPEN-WORLD5-creator-brief.test.ts', 'tests/regression/R-OPEN-WORLD5-creator-brief-ui.test.tsx')
  if (paths.some(path => ['src/components/text-game/TextOpenWorldCreatorStudio.tsx', 'src/lib/open-world/creator-source.ts'].includes(path))) units.push('tests/regression/R-OPEN-WORLD5-creator-source.test.ts', 'tests/regression/R-OPEN-WORLD5-creator-source-ui.test.tsx')
  if (paths.includes('src/components/text-game/TextOpenWorldCreatorWorkflow.tsx')) units.push('tests/regression/R-OPEN-WORLD5-creator-brief-ui.test.tsx')
  if (paths.includes('src/pages/TextGameDevelopmentPage.tsx')) units.push('tests/regression/R-BUG030-open-world-layout.test.tsx', 'tests/regression/R-OPEN-WORLD5-creator-entry-ui.test.tsx')
  if (paths.some(path => ['src/components/text-game/TextOpenWorldCreatorProductionReadiness.tsx', 'src/lib/open-world/creator-production-preflight.ts'].includes(path))) units.push('tests/regression/R-OPEN-WORLD5-production-preflight.test.ts', 'tests/regression/R-OPEN-WORLD5-production-readiness-ui.test.tsx')
  if (paths.some(path => ['src/lib/open-world/player-library.ts', 'src/components/text-game/TextOpenWorldLauncher.tsx',
    'src/components/outline/OutlinePanel.tsx', 'src/components/settings/CreativeReliabilityEvalPanel.tsx',
    'src/components/settings/H86HumanReviewPanel.tsx', 'src/components/settings/H86StoryArcEvalPanel.tsx',
    'src/components/settings/HarnessEvalPanel.tsx', 'src/components/settings/UsageStatsPage.tsx'].includes(path))) {
    units.push('tests/regression/R-I18N-player-library-copy.test.tsx')
  }
  if (paths.includes('src/lib/open-world/player-library.ts')) units.push('tests/regression/R-OPEN-WORLD4-player-library.test.ts')
  if (paths.some(path => /^src\/lib\/extensions\/(?:publication|reference-copy)\.ts$/.test(path)
    || path==='src/components/extensions/PluginPublicationReview.tsx'
    || path==='tools/plugin-sdk/reference-retirements.json'
    || /^examples\/plugins\/harbor-rules\/(?:assets\/rules\.json|manifest\.json)$/.test(path))) {
    units.push('tests/extensions/reference-rules-language.test.tsx','tests/extensions/publication.test.ts')
    scripts.add('check:i18n:reference-plugins')
    scripts.add('plugins:check-kit')
    nodeTests.add('scripts/i18n/project-reference-plugins.test.mjs')
  }
  if (paths.some(path => /^src\/lib\/extensions\/(?:store|examples|reference-copy)\.ts$/.test(path)
    || /^examples\/plugins\/(?:calendar-service|world-timeline)\/(?:src\/index\.tsx|manifest\.json)$/.test(path)
    || path === 'src/i18n/reference-plugin-copy.json')) {
    units.push('tests/extensions/reference-defaults-language.test.tsx')
    scripts.add('check:i18n:reference-plugins')
    scripts.add('plugins:check-kit')
  }
  if (paths.some(path => /^src\/lib\/extensions\/(?:reference-copy|ai-run|ai-registry|flows)\.ts$/.test(path)
    || /^src\/(?:i18n\/reference-plugin-copy\.json|pages\/WorkshopPage\.tsx|components\/extensions\/(?:ExtensionSurface|PluginAITasks|PluginTools)\.tsx)$/.test(path)
    || path === 'scripts/i18n/project-reference-plugins.mjs')) {
    scripts.add('check:i18n:reference-plugins')
    scripts.add('plugins:check-kit')
    nodeTests.add('scripts/i18n/project-reference-plugins.test.mjs')
    units.push('tests/extensions/reference-manifests-language.test.tsx', 'tests/extensions/plugin-lifecycle.test.ts', 'tests/regression/R-EXTENSION1-durable-ai.test.ts')
  }
  if (paths.includes('i18n/translations.json')) scripts.add('check:i18n:reference-plugins')
  if (paths.some(path => /^examples\/plugins\/.+\/(?:src\/.*\.[jt]sx?|manifest\.json)$/.test(path)
    || path === 'scripts/i18n/plugin-source-keys.mjs')) {
    scripts.add('plugins:check-kit')
    nodeTests.add('scripts/i18n/plugin-source-keys.test.mjs')
    units.push('tests/extensions/reference-views-language.test.tsx')
  }
  if (paths.some(path => /^src\/lib\/extensions\/(?:language|runtime|types)\.ts$/.test(path)
    || path === 'tools/plugin-sdk/index.d.ts')) {
    scripts.add('plugins:check-kit')
    units.push('tests/extensions/language.test.tsx', 'tests/extensions/plugin-lifecycle.test.ts', 'tests/regression/R-EXTENSION1-durable-ai.test.ts')
  }
  if (paths.some(path => /^src\/lib\/agent\/(?:longform-start-plan|orchestrator)\.ts$/.test(path)))
    units.push('tests/regression/R-I18N-longform-start-plan.test.ts')
  if (paths.some(path => /^src\/lib\/character-interaction\/runtime-visual(?:s|-context)\.ts$/.test(path)
    || path === 'src/components/character-interaction/useChatMedia.ts' || path === 'src/lib/registry/context-sources.ts'
    || path === 'src/i18n/chat-runtime-media.ts')) {
    units.push('tests/regression/R-CHAT-07-runtime-visuals.test.ts')
    units.push('tests/regression/R-CHAT-07-media-player.test.tsx')
  }
  if (paths.some(path => ['i18n/translations.json', 'src/i18n/chat-runtime-media.ts', 'src/i18n/project-copy-value.ts',
    'src/lib/agent/run/harness-failure.ts'].includes(path))) units.push('tests/regression/R-I18N-chat-runtime-media.test.ts')
  if (paths.some(path => ['i18n/translations.json', 'src/lib/product-production/media-adapters.ts',
    'src/lib/product-production/production-executor.ts'].includes(path))) {
    units.push('tests/regression/R-I18N-media-request-language.test.ts')
    if (!paths.includes('i18n/translations.json')) units.push('tests/regression/R-PRODUCTPROD1E-media-adapters.test.ts')
  }
  if (paths.some(path => ['src/lib/product-production/production-executor.ts', 'src/i18n/project-copy-value.ts',
    'i18n/translations.json'].includes(path) || /^src\/i18n\/project-copy\/.*\.json$/.test(path))) {
    units.push('tests/regression/R-I18N-production-vision.test.ts')
    units.push('tests/regression/R-I18N-image-instructions.test.ts')
  }
  if (paths.some(path => /^src\/i18n\/(?:project-copy-value|domain-error|comic-generation|screenplay-generation|motion-generation|product-production|author-save|context-preview|character-interaction|short-novel|examples|comic-ui|screenplay-ui|motion-ui)\.ts$/.test(path))) {
    units.push('tests/regression/R-I18N-project-error-domain.test.tsx')
  }
  if (paths.some(path => ['src/i18n/project-copy-value.ts', 'src/i18n/project-message-state.ts',
    'src/lib/character-interaction/runtime.ts', 'src/lib/ttrpg/runtime-state.ts',
    'src/lib/product/runtime-values.ts', 'src/lib/ttrpg/runtime-event-reducer.ts',
    'src/lib/node-authoring/graph-codec.ts'].includes(path))) units.push('tests/regression/R-I18N-inline-diagnostic-labels.test.ts')
  if (paths.some(path => ['src/lib/product/runtime-values.ts', 'src/lib/ttrpg/runtime-state.ts', 'src/lib/ttrpg/runtime-event-reducer.ts'].includes(path))) units.push('tests/regression/R-TTRPGOPEN1-runtime-foundation.test.ts', 'tests/regression/R-TTRPGOPEN3-manual-action.test.ts')
  if (paths.some(path => ['src/i18n/project-copy-value.ts', 'src/i18n/project-message-state.ts',
    'src/lib/context-gateway/resource-uid.ts', 'src/lib/context-gateway/world-query-contract.ts',
    'src/lib/commercial/webhook.ts', 'src/lib/commercial/http-client.ts',
    'src/lib/open-world/creator-brief-persistence.ts', 'src/lib/memory/evidence-policy.ts'].includes(path))) {
    units.push('tests/regression/R-I18N-typed-diagnostics.test.ts')
  }
  if (paths.some(path => ['src/i18n/project-copy-value.ts', 'src/i18n/project-copy-transfer.ts', 'src/i18n/project-copy-abort.ts',
    'src/i18n/project-message-state.ts', 'src/lib/world-engine/narrative-release.worker.ts', 'src/lib/world-engine/narrative-release-worker.ts',
    'src/lib/world-engine/narrative-domain-projection.ts', 'src/lib/world-engine/narrative-domain-candidate.ts',
    'src/lib/world-engine/narrative-compilation-task.ts', 'src/components/world-engine/NarrativeCompilationPanel.tsx'].includes(path))) {
    units.push('tests/regression/R-I18N-diagnostic-transfer.test.tsx')
    nodeTests.add('scripts/i18n/project-copy-transfer.test.mjs')
  }
  if (paths.includes('scripts/i18n/project-copy-transfer.test.mjs')) nodeTests.add('scripts/i18n/project-copy-transfer.test.mjs')
  if (paths.some(path => path === 'src/i18n/project-copy-value.ts' || path === 'src/lib/agent/run/master-durable.ts'
    || /^src\/lib\/narrative-domain\//.test(path) || /^src\/lib\/world-engine\/narrative-/.test(path)
    || path === 'src/lib/consistency/world-impact.ts')) units.push('tests/regression/R-I18N-forwarded-diagnostics.test.ts')
  if (sourceLabels || paths.includes('i18n/translations.json')) units.push('tests/regression/R-I18N-registered-source-labels.test.ts')
  if (artifactCaptions || paths.includes('i18n/translations.json')) units.push('tests/regression/R-I18N-creator-artifact-captions.test.ts')
  if (artifactCaptions) units.push('tests/regression/R-OPEN-WORLD5-artifact-browser-ui.test.tsx')
  if (paths.some(path => ['src/lib/open-world/player-notifications.ts', 'src/components/text-game/TextOpenWorldVNextPlayer.tsx', 'src/components/text-game/TextOpenWorldMapPanel.tsx', 'src/components/text-game/TextOpenWorldScenePanel.tsx', 'src/components/text-game/TextOpenWorldResultExpressionPanel.tsx'].includes(path))) units.push('tests/regression/R-OPEN-WORLD4-player-notifications.test.ts', 'tests/regression/R-OPEN-WORLD4-player-hud-notifications-ui.test.tsx', 'tests/regression/R-OPEN-WORLD4-player-map-ui.test.tsx', 'tests/regression/R-I18N-open-world-player-surfaces.test.tsx')
  if (paths.includes('src/components/text-game/AdventureGamePlayer.tsx')) units.push('tests/regression/R-TEXTADV2-player-ui.test.tsx')
  if (paths.includes('src/components/text-game/TextOpenWorldCraftingEconomyPanel.tsx')) units.push('tests/regression/R-OPEN-WORLD4-crafting-economy-ui.test.tsx')
  const playerFailureCopy = paths.some(path => ['scripts/i18n/project-player-error-copy.mjs', 'src/i18n/open-world-player-errors.generated.ts', 'docs/roadmap/internationalization-player-error-manifest.json', 'src/lib/open-world/player-resilience.ts', 'src/lib/open-world/runtime-ai-resilience.ts', 'src/components/text-game/TextOpenWorldPlayerStateNotice.tsx', 'src/components/text-game/TextOpenWorldRuntimeAIFailureNotice.tsx', 'src/components/text-game/TextOpenWorldScenePanel.tsx', 'src/components/text-game/TextOpenWorldMapPanel.tsx', 'src/components/text-game/TextOpenWorldCraftingEconomyPanel.tsx'].includes(path))
  if (playerFailureCopy) {
    scripts.add('check:i18n:canonical-bindings')
    units.push('tests/regression/R-I18N-open-world-player-errors.test.tsx', 'tests/regression/R-OPEN-WORLD4-player-resilience-ui.test.tsx')
  }
  const creatorMessages = paths.some(path => ['src/i18n/creator-artifact-messages.ts', 'src/lib/open-world/creator-artifact-governance.ts', 'src/lib/open-world/production-authority.ts', 'src/components/text-game/TextOpenWorldCreatorArtifactBrowser.tsx'].includes(path))
  if (creatorMessages || paths.includes('i18n/translations.json') || paths.includes('tests/fixtures/i18n/creator-diagnostic-resource-keys.json')) units.push('tests/regression/R-I18N-creator-artifact-messages.test.ts')
  if (creatorMessages) units.push('tests/regression/R-OPEN-WORLD5-domain-projection.test.ts', 'tests/regression/R-OPEN-WORLD5-official-authority-reference-cascade.test.ts', 'tests/regression/R-OPEN-WORLD5-governance-snapshot-cas.test.ts', 'tests/regression/R-OPEN-WORLD5-artifact-browser-ui.test.tsx')
  if (paths.some(path => ['src/lib/product-production/production-executor.ts', 'src/i18n/project-copy-value.ts', 'i18n/translations.json'].includes(path))) units.push('tests/regression/R-I18N-production-protocol-defaults.test.ts')
  if (registryCaptionSource || paths.includes('i18n/translations.json')) units.push('tests/regression/R-I18N-registered-field-captions.test.ts')
  if (paths.some(path => ['src/i18n/registered-field-captions.ts', 'src/components/world-engine/WorldResourceBrowser.tsx', 'src/components/editor/RegisteredTextReplacePanel.tsx', 'src/lib/editor/registered-text-replacement.ts', 'src/i18n/project-copy-value.ts', 'src/i18n/project-message-state.ts', 'src/i18n/editor-ui.ts'].includes(path))) units.push('tests/regression/R-I18N-registry-caption-surfaces.test.tsx')
  if (paths.includes('src/lib/editor/registered-text-replacement.ts')) units.push('tests/regression/R-EDITOR6-registered-replacement.test.ts')
  if (paths.some(path => ['src/components/ai-town/AuthorSettings.tsx', 'src/components/ttrpg/TtrpgProductionWizard.tsx'].includes(path))) units.push('tests/regression/R-I18N-render-helper-captions.test.tsx')
  if (paths.some(path => ['src/lib/ttrpg/authoring-settings.ts', 'src/lib/ttrpg/authoring-contract.ts', 'src/lib/ttrpg/authoring-contract-v2.ts', 'src/lib/ttrpg/authoring-service.ts', 'src/components/ttrpg/TtrpgProductionWizard.tsx', 'src/pages/TtrpgPage.tsx', 'src/components/product/ProductProductionStudio.tsx'].includes(path))) units.push('tests/regression/R-I18N-ttrpg-default-copy.test.tsx', 'tests/regression/R-TTRPG5-authoring.test.ts')
  if (paths.some(path => ['src/components/editor/SettingLookupPanel.tsx', 'src/components/state/StatePanel.tsx', 'src/stores/state-card.ts', 'src/i18n/world-rules-ui.ts', 'src/i18n/character-ui.ts', 'src/i18n/codex-fields.ts', 'src/i18n/codex-ui.ts', 'src/i18n/state-card.ts'].includes(path))) units.push('tests/regression/R-I18N-setting-lookup-state.test.tsx')
  const chapterOrganizationLanguage = paths.some(path => ['src/components/editor/ChapterEditor.tsx', 'src/i18n/state-card.ts', 'src/lib/agent/chapter-organization.ts', 'src/lib/agent/run/chapter-organization-durable.ts', 'src/lib/agent/run/chapter-post-adoption-durable.ts', 'src/lib/prose/post-adoption-runner.ts', 'src/i18n/chapter-organization-instructions.ts', 'src/i18n/chapter-organization-copy-keys.json', 'src/i18n/state-context.ts', 'src/stores/state-card.ts', 'scripts/i18n/chapter-organization-copy-resources.mjs'].includes(path))
  if (chapterOrganizationLanguage || paths.includes('i18n/translations.json')) {
    scripts.add('check:i18n:chapter-organization')
    units.push('tests/regression/R-I18N-chapter-organization-instructions.test.ts')
  }
  if (chapterOrganizationLanguage && !paths.every(path => path === 'scripts/i18n/chapter-organization-copy-resources.mjs' || path === 'src/i18n/chapter-organization-copy-keys.json')) units.push('tests/regression/R-I18N-chapter-organization-run.test.ts')
  if (paths.includes('src/components/editor/ChapterEditor.tsx')) units.push('tests/regression/R-16-selective-state-extraction.test.ts')
  if (paths.includes('src/lib/ai/adapters/state-extract-adapter.ts')) units.push('tests/registry/parsers.test.ts')
  if (paths.some(path => ['src/components/state/StateCardRepair.tsx', 'src/i18n/state-card.ts', 'src/lib/types/state-card.ts'].includes(path))) units.push('tests/regression/R-I18N-state-repair-ui.test.tsx')
  if (paths.some(path => ['src/components/relations/RelationGraph.tsx', 'src/components/facts/KnowledgeLedgerPanel.tsx', 'scripts/i18n/bind-project-display-maps.mjs'].includes(path))) units.push('tests/regression/R-I18N-native-ui-captions.test.tsx')
  const readOnlyLanguage = paths.some(path => ['src/lib/agent/runner.ts', 'src/lib/agent/protocol.ts', 'src/lib/agent/tool-registry.ts', 'src/lib/agent/context-gateway-tools.ts', 'src/lib/agent/client-adapter.ts', 'src/lib/agent/run/read-only-durable.ts', 'src/i18n/agent-tool-presentation.ts', 'src/i18n/agent-protocol-failure.ts', 'src/i18n/agent-tool-descriptions.generated.ts', 'src/i18n/agent-tool-description-keys.json', 'scripts/i18n/agent-tool-descriptions.mjs'].includes(path))
  if (readOnlyLanguage || paths.includes('i18n/translations.json')) scripts.add('check:i18n:agent-tools')
  if (readOnlyLanguage) units.push('tests/regression/R-I18N-readonly-instructions.test.ts')
  if (paths.includes('src/lib/agent/context-compression.ts')) units.push('tests/regression/R-I18N-context-compression.test.ts')
  const openWorldInstructionLanguage = paths.some(path => /^src\/lib\/open-world\/(?:.+-production|experience-design|gameplay-ruleset|story-architecture|region-skeleton|player-build|presentation-profile|source-curation|production-executor|production-model-protocol)\.ts$/.test(path))
  if (openWorldInstructionLanguage) units.push('tests/regression/R-I18N-open-world-production-wire.test.ts')
  if (paths.some(path => /^src\/lib\/(?:avg\/.+(?:executor|processing|revalidation).*|open-world\/(?:source-curation|scene-scripts-production|production-model-protocol)|product-production\/(?:scheduler|production-executor))\.ts$/.test(path))) {
    units.push('tests/regression/R-OPEN-WORLD3-production-model-protocol.test.ts')
  }
  if (paths.includes('src/lib/open-world/scene-scripts-production.ts')) units.push('tests/regression/R-OPEN-WORLD-G4-11A-scene-model-disclosure.test.ts')
  if (paths.some(path => ['src/lib/adventure/production-compiler.ts', 'src/lib/product-production/public-copy.ts', 'src/lib/product-production/context.ts'].includes(path))) {
    units.push('tests/regression/R-TEXTADV-showcase-guidance.test.ts', 'tests/regression/R-PRODUCTPROD1J-public-copy.test.ts')
  }
  if (paths.some(path => /^src\/lib\/agent\/run\/longform-draft-(?:durable|writing)\.ts$/.test(path))) {
    units.push('tests/regression/R-LONGFORM-one-click-draft.test.ts')
  }
  if (paths.some(path => /^src\/lib\/agent\/run\/longform-(?:book-(?:durable|runner)|draft-writing)\.ts$/.test(path))) {
    units.push('tests/regression/R-LONGFORM-million-word-book.test.ts')
  }
  if (paths.includes('src/lib/character-interaction/narrative-options-history.ts')) units.push('tests/regression/R-CHAT-03-options-history.test.ts')
  if (paths.some(path => ['src/lib/adventure/player-experience.ts', 'src/components/text-game/AdventureGamePlayer.tsx'].includes(path))) {
    units.push('tests/regression/R-TEXTADV-player-transcript.test.ts')
  }
  if (paths.some(path => ['src/lib/ttrpg/campaign.ts', 'src/lib/ttrpg/campaign-proposal.ts', 'src/lib/ttrpg/production-compiler.ts'].includes(path))) {
    units.push('tests/regression/R-TTRPG3E-production-brief.test.ts')
  }
  if (paths.includes('src/lib/product-production/product-quality.ts')) units.push('tests/regression/R-PRODUCTPROD1G-product-quality.test.ts')
  if (paths.some(path => ['src/lib/ttrpg/production-brief.ts', 'src/lib/ttrpg/campaign-proposal.ts',
    'src/lib/product-production/consultation.ts', 'src/lib/product-production/context.ts'].includes(path))) {
    units.push('tests/regression/R-I18N-product-executor.test.ts')
  }
  if (paths.some(path => ['src/lib/product-production/context.ts', 'src/lib/product-production/scheduler.ts', 'src/i18n/project-copy-value.ts'].includes(path))) {
    units.push('tests/regression/R-I18N-production-context-diagnostics.test.ts')
  }
  if (paths.some(path => ['src/lib/product-production/product-module-compilers.ts', 'src/lib/ttrpg/production-compiler.ts', 'src/lib/product-production/production-executor.ts', 'src/lib/ttrpg/character-sheet.ts', 'src/lib/ttrpg/scenario-authoring.ts'].includes(path))) {
    units.push('tests/regression/R-I18N-runtime-module-copy.test.ts')
  }
  if (paths.some(path => ['src/lib/open-world/catalog-author-repair.ts', 'src/lib/open-world/scene-scripts-production.ts', 'src/components/product/ProductProductionStudio.tsx'].includes(path))) {
    units.push('tests/regression/R-PRODUCTPROD1E-recovery-policy-ui.test.tsx')
  }
  const providerModelCopy = paths.some(path => ['src/lib/types/ai.ts', 'src/i18n/provider-model-copy.ts', 'src/components/settings/AIConfigPanel.tsx', 'src/components/settings/RacesGatewayEvalPanel.tsx', 'scripts/i18n/project-provider-model-copy.mjs', 'scripts/i18n/project-provider-model-copy.test.mjs', 'docs/roadmap/internationalization-provider-model-copy-manifest.json'].includes(path))
  if (providerModelCopy || paths.includes('i18n/translations.json')) {
    scripts.add('check:i18n:provider-model-copy')
    nodeTests.add('scripts/i18n/project-provider-model-copy.test.mjs')
  }
  if (providerModelCopy) units.push('tests/regression/R-I18N-settings-resource-captions.test.tsx')
  if (paths.includes('src/components/layout/PropertiesPanel.tsx')) units.push('tests/regression/R-I18N-fixed-ui-copy.test.tsx')
  if (paths.some(path => ['src/components/project/ReferenceDetailCard.tsx', 'src/components/project/reference-view.ts'].includes(path))) units.push('tests/regression/R-AUDIT6-reference-detail.test.tsx')
  if (paths.includes('src/components/text-game/TextOpenWorldSaveSettingsPanel.tsx')) units.push('tests/regression/R-OPEN-WORLD4-player-save-settings-ui.test.tsx')
  if (paths.includes('src/components/outline/StorylineProgressPanel.tsx')) units.push('tests/regression/R-PHASE39-storyline-progress-ui.test.tsx')
  if (paths.some(path => ['src/lib/ttrpg/gm-harness.ts', 'src/lib/ttrpg/gm-actor-harness.ts', 'src/lib/ttrpg/player-harness.ts', 'src/components/ttrpg/TtrpgCampaignGuide.tsx'].includes(path))) units.push('tests/regression/R-HARNESS-RUNTIME3-ttrpg-skills.test.ts')
  if (paths.some(path => ['src/lib/ttrpg/decision-harness.ts', 'src/lib/ttrpg/director-harness.ts'].includes(path))) units.push('tests/regression/R-TTRPG4-ai-kp-director.test.ts')
  if (paths.some(path => ['src/lib/ttrpg/decision-harness.ts', 'src/lib/ttrpg/private-guidance.ts'].includes(path))) units.push('tests/regression/R-TTRPG4B-private-guidance.test.ts')
  if (paths.some(path => ['src/lib/ttrpg/kp-coordinator.ts', 'src/lib/ttrpg/player-coordinator.ts', 'src/components/ttrpg/TtrpgPlayTable.tsx'].includes(path))) units.push('tests/regression/R-TTRPG4F-complete-game.test.ts')
  if (paths.some(path => ['src/lib/ttrpg/open-authoring-edit.ts', 'src/components/ttrpg/TtrpgOpenAuthoringEditor.tsx'].includes(path))) units.push('tests/regression/R-TTRPGOPEN17-stage-policy-ui.test.tsx')
  const worldRuleCanonical = paths.some(path => ['src/lib/types/world-rules.ts', 'src/i18n/world-rules-ui.ts', 'src/lib/ai/world-rules-context-text.ts', 'src/lib/ai/world-rules-manifest.ts', 'src/components/worldview/WorldRulesPanel.tsx', 'scripts/i18n/project-world-rule-sources.mjs', 'scripts/i18n/project-canonical-source-bindings.mjs'].includes(path))
  if (worldRuleCanonical || paths.includes('i18n/translations.json')) scripts.add('check:i18n:canonical-bindings')
  if (worldRuleCanonical) {
    nodeTests.add('scripts/i18n/project-world-rule-sources.test.mjs')
    nodeTests.add('scripts/i18n/project-canonical-source-bindings.test.mjs')
    units.push('tests/regression/R-I18N-world-rules-presentation.test.ts')
  }
  if (paths.some(path => ['src/components/text-game/TextOpenWorldCreatorProductionStart.tsx', 'src/lib/open-world/creator-production-start.ts', 'src/lib/product-production/scheduler.ts'].includes(path))) {
    units.push('tests/regression/R-OPEN-WORLD5-creator-production-start.test.ts', 'tests/regression/R-OPEN-WORLD5-creator-production-start-ui.test.tsx')
  }
  if (paths.includes('src/lib/registry/context-sources.ts')) units.push('tests/regression/R-I18N-runtime-context.test.ts')
  if (paths.some(path => ['src/lib/registry/context-sources.ts', 'src/lib/style/style-learning.ts', 'src/lib/agent/run/narrative-annotation-durable.ts', 'src/lib/world-engine/narrative-domain-candidate.ts'].includes(path))) units.push('tests/regression/R-I18N-shared-authoring-context.test.ts')
  if (paths.some(path => ['src/lib/fact-ledger/setting-assertions.ts', 'src/lib/agent/run/constitution-extraction-durable.ts', 'src/lib/registry/canon-assertion-source-registry.ts', 'src/i18n/constitution-source-labels.ts', 'src/i18n/registered-context.ts', 'src/lib/registry/context-sources.ts'].includes(path))) units.push('tests/regression/R-I18N-constitution-extraction.test.ts')
  const styleLearningLanguage = paths.some(path => ['src/lib/style/learning-agent.ts', 'src/lib/style/style-learning.ts', 'src/lib/agent/run/style-learning-durable.ts', 'src/lib/agent/run/contract.ts', 'src/lib/types/agent-run.ts', 'src/stores/user-style.ts', 'src/lib/registry/context-sources.ts', 'src/i18n/registered-context.ts', 'src/i18n/style-learning-protocol.ts', 'src/i18n/style-learning-protocol-contract.mjs', 'src/i18n/style-learning-protocol-contract.d.mts', 'scripts/i18n/style-learning-protocol.mjs'].includes(path))
  if (styleLearningLanguage) units.push('tests/regression/R-I18N-style-learning.test.ts')
  if (styleLearningLanguage || paths.includes('i18n/translations.json') || paths.some(path => /^src\/i18n\/prompts\/[^/]+\.json$/.test(path))) scripts.add('check:i18n:style-learning')
  if (paths.some(path => /^scripts\/i18n\/style-learning-protocol(?:\.test)?\.mjs$/.test(path) || /^src\/i18n\/style-learning-protocol-contract\./.test(path))) nodeTests.add('scripts/i18n/style-learning-protocol.test.mjs')
  if (paths.some(path => ['src/lib/ai-town/consultation.ts', 'src/lib/ai-town/director-harness.ts', 'src/lib/ai-town/runtime.ts', 'src/lib/registry/context-sources.ts', 'src/stores/ai-town-player.ts', 'src/components/ai-town/AiTownPanel.tsx'].includes(path))) units.push('tests/regression/R-I18N-ai-town-instructions.test.tsx')
  if (previewCatalog) units.push('tests/regression/R-I18N-preview-catalog.test.ts')
  if (designPreview) units.push('tests/regression/R-I18N-design-preview.test.tsx')
  if (paths.some(path => ['ui-preview/src/main.tsx', 'ui-preview/index.html'].includes(path))) units.push('tests/regression/R-I18N-preview-bootstrap.test.tsx')
  if (paths.some(path => ['src/components/text-game/TextOpenWorldPlayerErrorBoundary.tsx', 'src/components/text-game/TextOpenWorldPlayerStateNotice.tsx'].includes(path))) {
    units.push('tests/regression/R-I18N-player-boundary-labels.test.tsx', 'tests/regression/R-OPEN-WORLD4-player-resilience-ui.test.tsx')
  }
  if (paths.some(path => ['src/pages/WorkshopPage.tsx', 'src/i18n/project-message-state.ts'].includes(path))) {
    units.push('tests/regression/R-I18N-workshop-page.test.tsx', 'tests/regression/R-I18N-project-message-state.test.tsx')
  }
  if (paths.some(path => ['src/i18n/document-links.ts', 'src/i18n/plugin-authoring.ts', 'src/components/extensions/WorkshopHelp.tsx',
    'src/lib/diagnostics/failure-summary.ts', 'src/entry.ts', 'tools/plugin-sdk/kit-localization.mjs', 'tools/plugin-sdk/build-developer-kit.mjs'].includes(path))) {
    units.push('tests/regression/R-I18N-help.test.tsx')
    if (paths.some(path => ['src/i18n/document-links.ts', 'src/lib/diagnostics/failure-summary.ts', 'src/entry.ts'].includes(path))) {
      units.push('tests/regression/R-I18N-bootstrap.test.ts', 'tests/regression/R-DIAGNOSTICS1-failure-reporting.test.tsx', 'tests/regression/R-DIAGNOSTICS2-context.test.ts')
    }
  }
  const chatPageSources = ['src/pages/CharacterChatPage.tsx', 'src/components/character-interaction/navigation.ts',
    'src/components/character-interaction/WorkflowGuide.tsx', 'src/lib/character-interaction/draft-service.ts',
    'src/lib/character-interaction/default-settings.ts', 'src/i18n/character-interaction.ts',
    'src/lib/character-interaction/authoring-contract.ts', 'src/lib/character-interaction/narrative-setup.ts',
    'src/lib/character-interaction/visual-intent.ts']
  if (paths.some(path => chatPageSources.includes(path)
    || path === 'tests/fixtures/i18n/chat-page-20261202.json'
    || /^src\/i18n\/domains\/character-interaction\//.test(path))) units.push('tests/regression/R-I18N-chat-page-resources.test.ts')
  const chatAdvancedInstructionSources = ['opening-reference-prompt', 'opening-option-repair', 'opening-continuation',
    'opening-perspectives', 'opening-review-relations', 'opening-review-proof-citations', 'opening-review-keyed',
    'opening-review-references'].map(name => `src/lib/character-interaction/${name}.ts`)
  if (paths.some(path => chatAdvancedInstructionSources.includes(path)
    || path === 'src/lib/product-production/production-executor.ts'
    || path === 'tests/fixtures/i18n/chat-advanced-prompts-20261202.json'
    || path === 'src/i18n/product-production.ts'
    || /^src\/i18n\/domains\/product-production\//.test(path))) units.push('tests/regression/R-I18N-chat-advanced-prompts.test.ts')
  const chatInstructionSources = ['narrative-production', 'situation-production-review', 'opening-agency',
    'opening-development', 'opening-repair', 'opening-repair-patch', 'visual-design']
    .map(name => `src/lib/character-interaction/${name}.ts`)
  if (paths.some(path => chatAdvancedInstructionSources.includes(path) || chatInstructionSources.includes(path)
    || path === 'src/lib/product-production/production-executor.ts')) units.push('tests/regression/R-I18N-chat-opening-wire.test.ts')
  if (paths.some(path => chatInstructionSources.includes(path)
    || path === 'src/lib/product-production/production-executor.ts'
    || path === 'tests/fixtures/i18n/chat-production-prompts-20261202.json'
    || path === 'src/i18n/product-production.ts'
    || /^src\/i18n\/domains\/product-production\//.test(path))) units.push('tests/regression/R-I18N-chat-production-prompts.test.ts')
  if (paths.some(path => ['src/lib/avg/assembly-service.ts', 'src/components/avg/AssemblyWorkbench.tsx',
    'src/lib/product-production/service.ts', 'src/lib/product-production/commands.ts'].includes(path))) units.push('tests/regression/R-I18N-avg-start.test.ts')
  const avgPlanningMethods = ['src/lib/avg/visual-planning-roles.ts', 'src/lib/avg/visual-planning-roles-v5.ts', 'src/lib/avg/sound-planning-role.ts']
  const avgPlanningExecution = ['src/lib/avg/visual-planning-executor.ts', 'src/lib/avg/visual-planning-executor-v5.ts', 'src/lib/avg/sound-planning-executor.ts',
    'src/lib/avg/visual-planning-admission.ts', 'src/lib/avg/visual-planning-admission-v5.ts', 'src/lib/avg/sound-planning-admission.ts',
    'src/lib/avg/visual-planning-reuse.ts', 'src/lib/avg/visual-planning-reuse-v5.ts', 'src/lib/avg/visual-held-model-auth-failure.ts']
  if (paths.some(path => avgPlanningMethods.includes(path) || avgPlanningExecution.includes(path)
    || path === 'tests/fixtures/i18n/avg-planning-prompts-20261202.json'
    || path === 'src/i18n/product-production.ts'
    || /^src\/i18n\/domains\/product-production\//.test(path))) units.push('tests/regression/R-I18N-avg-planning.test.ts')
  if (paths.some(path => avgPlanningMethods.includes(path) || avgPlanningExecution.includes(path))) units.push('tests/regression/R-I18N-avg-planning-wire.test.ts')
  if (paths.some(path => avgPlanningMethods.includes(path) || /^src\/lib\/avg\/visual-planning-reuse(?:-v5)?\./.test(path))) units.push('tests/regression/R-AVG-04A26-reuse-history-method.test.ts')
  const tabletopMediaSources = ['src/lib/ttrpg/open-production-media.ts', 'src/lib/ttrpg/open-production-executor.ts', 'src/lib/ttrpg/scenario-prompt.ts']
  if (paths.some(path => tabletopMediaSources.includes(path)
    || path === 'tests/fixtures/i18n/ttrpg-media-scenario-20261202.json'
    || path === 'tests/helpers/i18n-ttrpg-media.ts'
    || path === 'src/i18n/product-production.ts'
    || /^src\/i18n\/domains\/product-production\//.test(path))) units.push('tests/regression/R-I18N-ttrpg-media.test.ts')
  if (paths.some(path => tabletopMediaSources.includes(path))) units.push('tests/regression/R-TTRPGOPEN2-production-executor.test.ts')
  if (paths.some(path => path === 'src/lib/ttrpg/open-production-prompts.ts'
    || path === 'tests/fixtures/i18n/ttrpg-open-production-prompts-20261202.json'
    || path === 'src/i18n/product-production.ts'
    || /^src\/i18n\/domains\/product-production\//.test(path))) {
    units.push('tests/regression/R-I18N-ttrpg-prompts.test.ts')
  }
  if (paths.some(path => path === 'src/lib/ttrpg/open-production-prompts.ts')) {
    units.push('tests/regression/R-TTRPGOPEN2-production-delivery-v2.test.ts')
  }
  if (paths.some(path => ['src/lib/product-production/service.ts', 'src/lib/product-production/commands.ts',
    'src/lib/types/product-production.ts', 'src/i18n/product-production.ts', 'src/components/product/ProductProductionStudio.tsx'].includes(path))) {
    units.push('tests/regression/R-I18N-production-start.test.ts')
  }
  if (paths.some(path => ['tests/fixtures/i18n/text-adventure-prompts-20261202.json',
    'tests/fixtures/i18n/text-adventure-execution-prompts-20261202.json',
    'tests/fixtures/i18n/text-adventure-language-retry-20261202.json',
    'tests/fixtures/i18n/text-adventure-retry-instructions-20261202.json'].includes(path))) {
    units.push('tests/regression/R-I18N-text-adventure-prompts.test.ts')
  }
  if (paths.some(path => /^src\/i18n\/(?:product-production\.|registered-context\.|domains\/(?:product-production|registered-context)\/)/.test(path)
    || ['src/lib/product-production/production-executor.ts', 'src/lib/product-production/scheduler.ts',
      'src/lib/product-production/source-contracts.ts', 'src/lib/adventure/language-quality.ts',
      'tests/fixtures/i18n/product-executor-legacy-20261202.json'].includes(path))) {
    units.push('tests/regression/R-I18N-product-executor.test.ts')
    units.push('tests/regression/R-I18N-text-adventure-prompts.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:product-production\.|domains\/(?:product-production|registered-context)\/|registered-context\.)/.test(path)
    || /^src\/lib\/product-production\/(?:consultation|authoring-consultation|contracts)\./.test(path)
    || ['src/lib/types/product-production.ts', 'src/lib/avg/consultation.ts', 'src/components/avg/Consultation.tsx',
      'tests/fixtures/i18n/product-direction-legacy-20261202.json'].includes(path))) {
    units.push('tests/regression/R-I18N-product-direction.test.ts', 'tests/regression/R-AVG4-consultation.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/(?:components\/(?:shared\/(?:FailureFeedbackPanel|FeedbackInbox)|settings\/ClientAgreement)\.|lib\/feedback\/(?:attachments|client-support|followup-contract|followup-storage|followup-service|client-legal)\.|i18n\/(?:client-feedback\.|domains\/client-feedback\/))/.test(path))) {
    units.push('tests/regression/R-I18N-client-feedback-ui.test.tsx', 'tests/regression/R-CLIENT-SUPPORT1-feedback-telemetry.test.tsx',
      'tests/regression/R-CLIENT-feedback-images.test.tsx', 'tests/regression/R-FEEDBACK541-followup.test.ts',
      'tests/regression/R-CLIENT-LEGAL1-consent.test.tsx')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:product-production\.|domains\/product-production\/)/.test(path)
    || path === 'src/components/product/ProductProductionStudio.tsx'
    || path === 'tests/fixtures/i18n/product-production-labels-20261202.json')) {
    units.push('tests/regression/R-I18N-product-production-ui.test.tsx', 'tests/regression/R-PRODUCTPROD1B-source-selector-ui.test.tsx',
      'tests/regression/R-PRODUCTPROD1E-workspace-load-ui.test.tsx', 'tests/regression/R-QUALITY005-studio-first-production-refresh.test.tsx')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:product-production\.|domains\/product-production\/)/.test(path)
    || /^src\/components\/product\/(?:TextAdventureMediaReview|TextAdventureContentRevisionPanel|TextAdventurePackagePanel|WorldSharingPanel|ProductDeleteButton|ProductProductionNotice)\.tsx$/.test(path))) {
    units.push('tests/regression/R-I18N-product-surfaces.test.tsx', 'tests/regression/R-TEXTADV7-package-panel.test.tsx',
      'tests/regression/R-SFQA021-world-sharing-readonly-entry.test.tsx')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/(?:components\/account\/|lib\/account\/client-account\.|i18n\/(?:client-account\.|domains\/client-account\/))/.test(path)
    || path === 'src/components/settings/LanguageSelector.tsx')) {
    units.push('tests/regression/R-I18N-client-account-ui.test.tsx', 'tests/regression/R-CLIENT-ACCOUNT-email-login.test.ts',
      'tests/regression/R-I18N-language-ui.test.tsx', 'tests/regression/R-I18N-language-state.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (nativeLanguage) {
    units.push('tests/regression/R-I18N-client-ui.test.tsx', 'tests/regression/R-CLIENT-updates.test.tsx',
      'tests/regression/R-CLIENT-save-file.test.ts', 'tests/regression/R-I18N-language-state.test.ts', 'tests/regression/R-I18N-language-ui.test.tsx')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => ['src/entry.ts', 'src/i18n/browser-locale.ts', 'src/i18n/index.ts', 'src/i18n/emergency.json'].includes(path))) {
    units.push('tests/regression/R-I18N-bootstrap.test.ts', 'tests/regression/R-I18N-language-state.test.ts',
      'tests/regression/R-I18N-language-ui.test.tsx', 'tests/regression/R-STAB-bootstrap-module-recovery.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if(paths.some(path=>/^showcase\/motion-drama\//.test(path)||/^src\/(?:components\/motion-drama\/|lib\/motion-drama\/|i18n\/(?:domains\/motion-|motion-))/.test(path)||path==='src/pages/MotionMaterialsPage.tsx'))units.push('tests/regression/R-I18N-motion-contracts.test.ts','tests/regression/R-I18N-motion-ui.test.tsx','tests/regression/R-I18N-motion-reader.test.tsx','tests/regression/R-MOTIONDRAMA1-preproduction.test.ts','tests/regression/R-MOTIONDRAMA2-showcase-placement.test.tsx','tests/regression/R-MOTIONDRAMA3-material-integration.test.ts','tests/regression/R-B31C-MOTIONDRAMA-INPUT-BUDGET-V1.test.ts')
  if (paths.includes('src/hooks/useAdaptationSourceContent.ts')) units.push('tests/regression/R-I18N-adaptation-source-reader.test.tsx')
  if (paths.some(path => /^src\/(?:components\/comic\/|lib\/comic\/|i18n\/(?:domains\/comic-(?:ui|generation|diagnostics|image)\/|comic-))/.test(path)
    || /^(?:showcase\/comic\/|public\/demo-assets\/last-letter\/)/.test(path)
    || ['src/pages/ComicPage.tsx', 'src/hooks/useAdaptationSourceContent.ts', 'src/components/examples/SourceExamples.tsx', 'src/lib/registry/context-sources.ts'].includes(path))) {
    units.push('tests/regression/R-I18N-comic.test.tsx', 'tests/regression/R-I18N-comic-lifecycle.test.ts', 'tests/regression/R-I18N-comic-reader.test.tsx',
      'tests/regression/R-COMIC1-complete-workflow.test.ts', 'tests/regression/R-COMIC2-professional-pipeline.test.ts',
      'tests/regression/R-COMIC3-showcase-placement.test.tsx', 'tests/regression/R-COMIC4-ui-integration.test.ts', 'tests/regression/R-COMIC5-layout-fields.test.tsx',
      'tests/regression/R-B31B-COMIC-INPUT-BUDGET-V1.test.ts', 'tests/regression/R-ADAPTCORE1-source-manifest.test.ts', 'tests/regression/R-ADAPTFOUNDATION1-shared-analysis.test.ts')
  }
  if (paths.some(path => /^src\/(?:components\/screenplay\/|lib\/screenplay\/|lib\/adaptation\/|i18n\/(?:domains\/screenplay-(?:ui|generation|diagnostics)\/|screenplay-))/.test(path)
    || /^showcase\/screenplay\//.test(path)
    || ['src/pages/ScreenplayPage.tsx', 'src/components/examples/SourceExamples.tsx',
      'src/lib/registry/context-sources.ts', 'src/hooks/useAdaptationSourceContent.ts', 'tests/fixtures/i18n/screenplay-legacy-prompts-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-screenplay.test.tsx', 'tests/regression/R-I18N-screenplay-reader.test.tsx',
      'tests/regression/R-SCREEN1A-screenplay-scenes.test.ts', 'tests/regression/R-SCREEN2-professional-pipeline.test.ts',
      'tests/regression/R-SCREEN3-showcase-placement.test.tsx', 'tests/regression/R-SCREEN4-ui-integration.test.ts',
      'tests/regression/R-SCREEN5-planning-refresh.test.tsx', 'tests/regression/R-SCREEN6-layout-fields.test.tsx',
      'tests/regression/R-QUALITY017-screenplay-frozen-intent.test.ts', 'tests/regression/R-B31A-SCREENPLAY-INPUT-BUDGET-V1.test.ts')
  }
  if (paths.some(path=>['src/lib/import/chunker.ts','src/stores/original-novel-import.ts','src/lib/workspace/workspace-allocation.ts',
    'src/components/examples/SourceExamples.tsx'].includes(path)||/^src\/i18n\/domains\/work-info\//.test(path))) {
    units.push('tests/regression/R-I18N-screenplay.test.tsx','tests/regression/R-033-original-import-entry.test.ts','tests/regression/R-033-original-current-work.test.ts')
  }
  if (paths.some(path => /^src\/(?:components\/short-novel\/|lib\/short-novel\/|i18n\/(?:domains\/(?:short-novel|examples)\/|(?:short-novel|examples)\.))/.test(path)
    || /^showcase\/short-novel\//.test(path)
    || ['src/pages/ShortformPage.tsx', 'src/components/examples/ExampleLibrary.tsx', 'src/lib/agent/run/short-novel-durable.ts',
      'src/lib/workspace/create-workspace.ts', 'src/lib/workspace/workspace-allocation.ts'].includes(path))) {
    units.push('tests/regression/R-I18N-short-novel.test.tsx', 'tests/regression/R-I18N-short-novel-reader.test.tsx',
      'tests/regression/R-SHORT1-workflow-prompt-template.test.ts', 'tests/regression/R-SHORT2-professional-production.test.ts',
      'tests/regression/R-SHORT3-showcase-placement.test.tsx', 'tests/regression/R-SHORT-author-draft-refresh.test.tsx',
      'tests/regression/R-NOVELPROFILE1-SHORT1-work-profile.test.ts')
  }
  if (paths.some(path => /^src\/(?:components\/editor\/|i18n\/(?:domains\/editor-ui\/|editor-ui\.))/.test(path)
    || path === 'src/lib/editor/rich-editor-schema.ts')) {
    units.push('tests/regression/R-I18N-editor-ui.test.tsx', 'tests/regression/R-EDITOR3-rich-editor-lifecycle.test.tsx',
      'tests/regression/R-SFQA081-reconciliation-save.test.tsx')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/(?:prose-authoring|prose-generation|narrative-brief|registered-context|node-context|canon-context|work-intent|master-generation|history-generation)\/|prose-authoring(?:-source)?\.|builtin-prompts\.|prompts\/)/.test(path)
    || ['src/i18n/catalog-source-hashes.json', 'src/i18n/context-preview.ts', 'src/stores/prompt.ts',
      'src/lib/agent/information-boundary.ts', 'src/lib/agent/information-boundary-language.ts', 'src/lib/agent/prose-author-intent.ts',
      'src/lib/agent/prose-copilot.ts', 'src/lib/agent/orchestrator.ts', 'src/lib/agent/run/master-durable.ts',
      'src/lib/agent/run/prose-length-task-v2.ts', 'src/lib/agent/run/prose-generation-durable.ts',
      'src/lib/ai/adapters/chapter-adapter.ts', 'src/lib/ai/author-length-revision.ts', 'src/lib/ai/author-length-intent.ts',
      'src/lib/prose/gateway-context.ts', 'src/lib/prose/length-observation.ts', 'src/lib/prose/provider-frame-observation.ts',
      'src/lib/node-authoring/contracts.ts', 'src/lib/node-authoring/executor.ts', 'src/lib/node-authoring/domain-execution.ts',
      'src/components/editor/ChapterEditor.tsx', 'src/components/agent/useMasterCopilot.ts', 'src/lib/agent/skill-registry.ts',
      'src/lib/registry/project-tables.ts', 'src/lib/registry/context-sources.ts', 'src/lib/authoring/content-revision.ts',
      'tests/fixtures/i18n/prose-copilot-legacy-v1.json', 'tests/fixtures/i18n/chapter-request-legacy-v2.json'].includes(path))) {
    units.push('tests/regression/R-I18N-prose-boundary.test.ts', 'tests/regression/R-I18N-prose-instructions.test.ts',
      'tests/regression/R-I18N-prose-copilot.test.ts', 'tests/regression/R-I18N-prose-runs.test.ts', 'tests/regression/R-I18N-prose-length-task.test.ts',
      'tests/regression/R-I18N-chapter-request-v2.test.ts', 'tests/regression/R-HARNESS9-information-boundary.test.ts',
      'tests/regression/R-PROSE-LENGTH-V2-durable.test.ts', 'tests/regression/R-PROSE-LENGTH-V2-context.test.ts',
      'tests/regression/R-PROSE-LENGTH-V2-request.test.ts', 'tests/regression/R-PROSE-LENGTH-V2-wire.test.ts',
      'tests/regression/R-AGENT1-chat-copilot-prose.test.ts', 'tests/regression/R-HARNESS7-prose-generation-durable.test.ts',
      'tests/regression/R-FLOW3B-domain-node-execution.test.ts', 'tests/regression/R-FLOW3C-domain-node-sync.test.ts',
      'tests/regression/R-I18N-context-preview-ui.test.tsx', 'tests/regression/R-I18N-master-error-cause.test.tsx')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => ['node-context', 'canon-context', 'registered-context', 'work-intent', 'codex-fields', 'codex-ui']
    .some(domain => path.startsWith('src/i18n/domains/' + domain + '/') || path.startsWith('src/i18n/' + domain + '.') || path.startsWith('src/i18n/' + domain + '-'))
    || ['src/i18n/catalog-source-hashes.json', 'src/lib/retrieval/rag-library.ts', 'src/lib/types/rag-library.ts',
      'src/lib/node-authoring/bindings.ts', 'src/lib/node-authoring/freshness.ts', 'src/lib/node-authoring/field-producer.ts',
      'src/lib/node-authoring/field-adoption.ts', 'src/lib/node-authoring/executor.ts', 'src/lib/node-authoring/domain-execution.ts',
      'src/lib/node-authoring/quality-execution.ts', 'src/lib/node-authoring/chapter-source.ts', 'src/lib/registry/context-sources.ts',
      'src/lib/registry/assemble-context.ts', 'src/lib/registry/project-tables.ts', 'src/lib/registry/field-registry.ts',
      'src/lib/context-gateway/canon-provider.ts', 'src/lib/context-gateway/resource-presentation.ts', 'src/lib/workspace/scope.ts',
      'tests/fixtures/i18n/node-context-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-node-context.test.ts', 'tests/regression/R-I18N-node-context-runs.test.ts',
      'tests/regression/R-I18N-node-execution-requests.test.ts', 'tests/regression/R-I18N-story-arc-runs.test.ts',
      'tests/regression/R-CTXG2-resource-identity-exact-artifact.test.ts', 'tests/regression/R-CTXG3-canon-resource-provider.test.ts',
      'tests/regression/R-SFQA087-author-context-policy.test.ts', 'tests/regression/R-WORLD2C-cross-work-boundaries.test.ts',
      'tests/regression/R-SFQA002-node-field-adoption-lifecycle.test.ts', 'tests/regression/R-SFQA002-node-field-adoption-atomic.test.ts',
      'tests/regression/R-SFQA002-node-field-prefix-recovery.test.ts', 'tests/regression/R-SFQA051-node-resume-freshness.test.ts',
      'tests/regression/R-SFQA052-canonical-source-fingerprint.test.ts', 'tests/regression/R-NODE2-candidate-recovery.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/(?:story-arc-generation|narrative-brief|registered-context|master-generation|history-generation|work-intent)\/|story-arc-generation(?:-source)?\.)/.test(path)
    || ['src/lib/agent/story-arc-copilot.ts', 'src/lib/agent/story-arc-stage-events.ts', 'src/lib/agent/orchestrator.ts',
      'src/lib/agent/run/master-durable.ts', 'src/lib/node-authoring/executor.ts', 'src/lib/node-authoring/domain-execution.ts',
      'src/lib/agent/skill-registry.ts', 'src/i18n/master-candidate-label.ts', 'src/i18n/catalog-source-hashes.json',
      'src/i18n/narrative-brief.ts', 'src/i18n/narrative-brief-source.ts', 'src/i18n/registered-context.ts', 'src/i18n/registered-context-catalogs.ts',
      'src/i18n/master-generation.ts', 'src/i18n/master-generation-catalogs.ts', 'src/i18n/history-generation.ts', 'src/i18n/history-generation-catalogs.ts',
      'src/i18n/work-intent.ts', 'src/i18n/work-intent-catalogs.ts', 'src/i18n/registered-context-source.ts',
      'tests/fixtures/i18n/story-arc-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-story-arc-requests.test.ts', 'tests/regression/R-I18N-story-arc-runs.test.ts',
      'tests/regression/R-I18N-master-shell-source-contract.test.ts', 'tests/regression/R-HARNESS30-story-arc-agent.test.ts',
      'tests/regression/R-HARNESS30-story-arc-panel-ui.test.tsx', 'tests/regression/R-HARNESS86-story-arc-main-path-eval.test.ts',
      'tests/regression/R-STAB-story-arc-rich-transform.test.ts', 'tests/regression/R-STAB-story-arc-stage-events.test.ts',
      'tests/regression/R-STAB-story-arc-author-save.test.ts', 'tests/regression/R-FLOW3B-domain-node-execution.test.ts',
      'tests/regression/R-SFQA051-node-resume-freshness.test.ts', 'tests/regression/R-NODE2-candidate-recovery.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/node-execution\/|node-execution\.)/.test(path)
    || ['src/lib/node-authoring/executor.ts', 'src/lib/node-authoring/domain-execution.ts',
      'src/lib/node-authoring/prompt-control.ts', 'src/lib/node-authoring/quality-execution.ts'].includes(path))) {
    units.push('tests/regression/R-I18N-node-execution-requests.test.ts', 'tests/regression/R-I18N-node-default-requests.test.ts',
      'tests/regression/R-FLOW3B-domain-node-execution.test.ts', 'tests/regression/R-I18N-quality-requests.test.ts',
      'tests/regression/R-I18N-character-generation.test.ts', 'tests/regression/R-I18N-outline-copilot.test.ts',
      'tests/regression/R-SFQA051-node-resume-freshness.test.ts', 'tests/regression/R-NODE2-candidate-recovery.test.ts',
      'tests/regression/R-LFQ9-node-quality.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => ['src/i18n/character-authoring-source.ts', 'src/i18n/world-field-labels.ts', 'src/i18n/master-candidate-label.ts'].includes(path))) {
    units.push('tests/regression/R-I18N-master-shell-source-contract.test.ts', 'tests/regression/R-I18N-master-details.test.tsx',
      'tests/regression/R-I18N-world-field-ui-cold.test.ts', 'tests/regression/R-I18N-world-field-instructions.test.ts',
      'tests/regression/R-I18N-world-field-runtime.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/node-workspace\/|node-flow-text\.|node-workspace(?:-source)?\.)/.test(path)
    || ['src/lib/node-authoring/flow-text-contract.ts', 'src/lib/types/node-flow.ts', 'src/stores/node-flow.ts',
      'src/lib/registry/project-tables.ts', 'src/components/node-authoring/NodeAuthoringWorkspace.tsx',
      'tests/fixtures/i18n/node-flow-text-source-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-node-flow-text.test.ts', 'tests/regression/R-I18N-node-flow-text-ui.test.tsx',
      'tests/regression/R-I18N-node-flow-text-lifecycle.test.ts', 'tests/regression/R-I18N-node-workspace.test.tsx',
      'tests/regression/R-I18N-node-defaults-ui.test.tsx', 'tests/regression/R-I18N-node-defaults-lifecycle.test.ts',
      'tests/regression/R-FLOW3B-domain-node-execution.test.ts', 'tests/regression/R-FLOW3E-productivity.test.ts',
      'tests/registry/project-tables.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => ['scripts/i18n/source-reviews.json', 'tests/fixtures/i18n/source-copy-dispositions-v1.json'].includes(path))) {
    units.push(
      "tests/regression/R-I18N-prompt-identities.test.ts",
      "tests/regression/R-I18N-prompt-localization.test.ts",
      "tests/regression/R-I18N-workflow-identities.test.ts",
      "tests/regression/R-I18N-prompt-library-ui.test.tsx",
      "tests/regression/R-I18N-master-evidence.test.tsx",
      "tests/regression/R-I18N-acquisition-text.test.ts",
      "tests/regression/R-I18N-world-field-ui-reasons.test.ts",
      "tests/regression/R-I18N-history-ui.test.tsx",
      "tests/regression/R-I18N-author-save-ui.test.tsx",
      "tests/regression/R-I18N-history-guard-errors.test.ts",
      "tests/regression/R-I18N-master-runtime.test.tsx",
      "tests/regression/R-I18N-history-analysis-instructions.test.ts",
      "tests/regression/R-I18N-review-panel.test.tsx",
      "tests/registry/i18n.test.ts",
      "tests/regression/R-I18N-language-ui.test.tsx",
      "tests/regression/R-I18N-outline-rules-runtime.test.ts",
      "tests/regression/R-I18N-prompt-parameter-labels.test.ts",
      "tests/regression/R-I18N-world-group-ui.test.tsx",
      "tests/regression/R-I18N-stream-ui.test.tsx",
      "tests/regression/R-I18N-world-group-requests.test.ts",
      "tests/regression/R-I18N-written-progress.test.ts",
      "tests/regression/R-I18N-outline-copilot.test.ts",
      "tests/regression/R-I18N-power-ui.test.tsx",
      "tests/regression/R-I18N-world-field-instructions.test.ts",
      "tests/regression/R-I18N-world-field-runtime.test.ts",
      "tests/regression/R-I18N-inspiration-ui.test.tsx",
      "tests/regression/R-I18N-inspiration-generation.test.ts",
      "tests/regression/R-I18N-outline-workshop.test.tsx",
    )
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/theme-ui\/|theme-ui\.)/.test(path)
    || /^src\/assets\/(?:themes|fonts)\//.test(path)
    || ['src/lib/theme.ts', 'src/components/settings/ThemeSelector.tsx', 'src/components/settings/theme-selector.css',
      'src/styles/themes.css', 'src/styles/ink-themes.css', 'src/styles/theme-fonts.css', 'scripts/i18n/source-reviews.json',
      'tests/fixtures/i18n/theme-catalog-legacy-v1.json', 'tests/fixtures/i18n/theme-catalog-main-20261202.json', 'tests/fixtures/i18n/theme-assets-review-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-theme-ui.test.tsx', 'tests/regression/R-THEME-workspace-opacity.test.tsx')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/node-defaults\/|node-defaults\.)/.test(path)
    || ['src/lib/node-authoring/system-text-contract.ts', 'src/lib/node-authoring/contracts.ts', 'src/lib/node-authoring/graph-codec.ts',
      'src/lib/node-authoring/templates.ts', 'src/lib/node-authoring/creation-chain.ts', 'src/lib/node-authoring/productivity.ts',
      'src/lib/node-authoring/executor.ts', 'src/lib/node-authoring/domain-execution.ts', 'src/lib/node-authoring/field-producer.ts',
      'src/lib/node-authoring/freshness.ts', 'src/components/node-authoring/NodeAuthoringWorkspace.tsx',
      'tests/fixtures/i18n/node-defaults-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-node-defaults.test.ts', 'tests/regression/R-I18N-node-default-requests.test.ts',
      'tests/regression/R-I18N-node-defaults-ui.test.tsx', 'tests/regression/R-I18N-node-defaults-lifecycle.test.ts', 'tests/regression/R-FLOW3C-creation-chain.test.ts',
      'tests/regression/R-FLOW3E-productivity.test.ts', 'tests/regression/R-ARCH06-node-same-source.test.ts',
      'tests/regression/R-SHORT1-workflow-prompt-template.test.ts', 'tests/regression/R-SFQA002-node-field-adoption-lifecycle.test.ts',
      'tests/regression/R-SFQA051-node-resume-freshness.test.ts', 'tests/regression/R-NODE2-candidate-recovery.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/node-workspace\/|node-workspace(?:-source)?\.)/.test(path)
    || ['src/components/node-authoring/NodeAuthoringWorkspace.tsx', 'src/components/node-authoring/NodeWorkspaceFailureView.tsx',
      'src/components/node-authoring/QualityNodeActions.tsx', 'src/components/node-authoring/RevisionNodeSelection.tsx',
      'src/lib/node-authoring/executor.ts', 'src/lib/node-authoring/templates.ts', 'src/lib/registry/context-sources.ts'].includes(path))) {
    units.push('tests/regression/R-I18N-node-workspace.test.tsx', 'tests/regression/R-I18N-node-catalog-ui.test.tsx',
      'tests/regression/R-I18N-node-run-click-language.test.tsx', 'tests/regression/R-SFQA002-node-field-adoption-lifecycle.test.ts',
      'tests/regression/R-SFQA057-node-domain-adoption-ui.test.tsx')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/node-catalog\/|node-catalog(?:-bindings)?\.)/.test(path)
    || ['src/lib/node-authoring/catalog.ts', 'src/lib/node-authoring/contracts.ts', 'src/lib/node-authoring/graph-codec.ts',
      'src/components/node-authoring/NodeAuthoringWorkspace.tsx', 'tests/fixtures/i18n/node-catalog-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-node-catalog.test.ts', 'tests/regression/R-I18N-node-catalog-ui.test.tsx',
      'tests/regression/R-I18N-node-run-click-language.test.tsx',
      'tests/regression/R-FLOW3A-domain-node-contract.test.ts', 'tests/regression/R-FLOW3B-domain-node-execution.test.ts',
      'tests/regression/R-FLOW3C-domain-node-sync.test.ts', 'tests/regression/R-SFQA057-node-domain-adoption-ui.test.tsx')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/(?:canon-context|registered-context)\/|canon-context(?:-catalogs)?\.|registered-context(?:-catalogs|-source)?\.|message-domain\.|catalog-source-hashes\.json$)/.test(path)
    || ['src/lib/context-gateway/canon-provider.ts', 'src/lib/context-gateway/canon-aggregate-text.ts', 'src/lib/context-gateway/resource-presentation.ts', 'src/lib/context-gateway/execution.ts', 'src/lib/context-gateway/tool-session.ts', 'src/lib/context-gateway/contracts.ts', 'src/lib/agent/context-gateway-tools.ts', 'src/lib/registry/types.ts', 'src/lib/agent/world-link-context.ts', 'src/lib/reference-analysis/content-skill.ts', 'src/lib/registry/fact-predicate-registry.ts', 'src/lib/memory/consistency-dossier.ts', 'src/lib/memory/consistency-dossier-text.ts', 'src/lib/db/transaction-integrity.ts', 'tests/fixtures/i18n/canon-aggregate-fixture.ts', 'tests/fixtures/i18n/canon-aggregate-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-canon-aggregates.test.ts', 'tests/regression/R-I18N-canon-presentation.test.ts', 'tests/regression/R-MW1-world-link-governance.test.ts', 'tests/regression/R-I18N-facts-dossier.test.ts', 'tests/regression/R-MEMORY-9-consistency-dossier.test.ts', 'tests/regression/R-CTXG6-context-evidence.test.ts', 'tests/regression/R-PROSE1-gateway-prose.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/canon-context\/|canon-context(?:-catalogs)?\.|message-domain\.|catalog-source-hashes\.json$)/.test(path)
    || ['src/lib/context-gateway/canon-provider.ts', 'src/lib/context-gateway/resource-presentation.ts', 'src/lib/context-gateway/execution.ts', 'src/lib/context-gateway/attempt-evidence.ts', 'src/lib/context-gateway/tool-session.ts', 'src/lib/agent/context-gateway-tools.ts', 'src/lib/registry/types.ts', 'src/lib/registry/field-registry.ts', 'src/lib/registry/project-tables.ts', 'tests/fixtures/i18n/canon-presentation-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-canon-presentation.test.ts', 'tests/regression/R-I18N-gateway-language.test.ts', 'tests/regression/R-CTXG3-canon-resource-provider.test.ts', 'tests/regression/R-CTXG4-context-gateway-tools.test.ts', 'tests/regression/R-CTXG5-context-selector.test.ts', 'tests/regression/R-CTXG6-context-evidence.test.ts', 'tests/regression/R-CTXG6-manifest-base-reader.test.ts', 'tests/regression/R-CTXG7-gateway-execution.test.ts', 'tests/regression/R-CTXG8-owner-read-session.test.ts', 'tests/regression/R-CTXG8-provider-cache-large-retrieval.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/registered-context\/|message-domain\.|registered-context(?:-catalogs|-source)?\.|catalog-source-hashes\.json$)/.test(path)
    || ['src/lib/context-gateway/execution.ts', 'src/lib/context-gateway/tool-session.ts', 'src/lib/context-gateway/context-text.ts', 'src/lib/agent/run/read-only-durable.ts', 'src/lib/agent/protocol.ts', 'src/lib/agent/runner.ts', 'src/lib/agent/context-gateway-tools.ts', 'src/lib/agent/world-query-tool-schema.ts', 'src/lib/agent/context-gateway-input.ts', 'src/lib/registry/types.ts', 'src/lib/prose/gateway-context.ts', 'src/lib/outline/gateway-context.ts', 'src/lib/outline/detail-gateway-context.ts', 'src/lib/agent/run/quality-review-durable.ts', 'src/lib/agent/run/quality-revision-durable.ts', 'src/components/editor/ChapterEditor.tsx', 'tests/fixtures/i18n/gateway-language-fixture.ts', 'tests/fixtures/i18n/gateway-language-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-gateway-language.test.ts', 'tests/regression/R-CTXG7-gateway-execution.test.ts', 'tests/regression/R-CTXG4-context-gateway-tools.test.ts', 'tests/regression/R-CTXG6-context-evidence.test.ts', 'tests/regression/R-CTXG8-owner-read-session.test.ts', 'tests/regression/R-AGENT1-readonly-runner.test.ts', 'tests/regression/R-HARNESS29-native-tool-transport.test.ts', 'tests/regression/R-HARNESS1-readonly-durable-runner.test.ts', 'tests/regression/R-PROSE1-gateway-prose.test.ts', 'tests/regression/R-OUTLINE1-gateway-governance.test.ts', 'tests/regression/R-DETAIL1-gateway-scene-merge.test.ts', 'tests/regression/R-I18N-quality-requests.test.ts', 'tests/regression/R-LFQ8-quality-revision-durable.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/registered-context\/|message-domain\.|registered-context(?:-catalogs|-source)?\.|catalog-source-hashes\.json$)/.test(path)
    || ['src/lib/registry/context-sources.ts', 'src/lib/retrieval/retrieval.ts', 'src/lib/retrieval/summary-context-text.ts', 'src/lib/retrieval/index-errors.ts', 'src/lib/narrative/context-text.ts', 'src/lib/foreshadow/context.ts', 'src/lib/storyline/storyline-progress.ts', 'src/lib/storyline/progress-context-text.ts', 'src/lib/types/story-arc.ts', 'tests/fixtures/i18n/narrative-sources-fixture.ts', 'tests/fixtures/i18n/narrative-sources-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-narrative-sources.test.ts', 'tests/regression/R-NS5-retrieval.test.ts',
      'tests/regression/R-NS5-embedding.test.ts', 'tests/regression/R-C2-character-evidence.test.ts',
      'tests/regression/R-foreshadow-context.test.ts', 'tests/regression/R-STORY-ARC-malformed-stages.test.ts',
      'tests/regression/R-HARNESS40-storyline-progress-agent.test.ts', 'tests/regression/R-STAB-storyline-evidence-anchors.test.ts',
      'tests/regression/R-STAB-storyline-progress-model-contract.test.ts', 'tests/regression/R-MEMORY-CLOSE1-consistency-audit-durable.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/registered-context\/|message-domain\.|registered-context(?:-catalogs|-source)?\.|catalog-source-hashes\.json$)/.test(path)
    || ['src/lib/registry/context-sources.ts', 'src/lib/fact-ledger/facts-context-text.ts', 'src/lib/memory/consistency-dossier.ts', 'src/lib/memory/consistency-dossier-text.ts', 'tests/fixtures/i18n/facts-dossier-fixture.ts', 'tests/fixtures/i18n/facts-dossier-legacy-v1.json', 'tests/fixtures/i18n/facts-dossier-deterministic-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-facts-dossier.test.ts', 'tests/regression/R-MEMORY-9-consistency-dossier.test.ts',
      'tests/regression/R-NS4-current-facts.test.ts', 'tests/regression/R-NS4-fact-predicate-registry.test.ts',
      'tests/regression/R-SFQA124-dossier-canon-eligibility.test.ts', 'tests/regression/R-SFQA124-fact-confirmation.test.ts',
      'tests/regression/R-PROSE1-gateway-prose.test.ts', 'tests/regression/R-MEMORY-CLOSE1-consistency-audit-durable.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/registered-context\/|message-domain\.|registered-context(?:-catalogs|-source)?\.|catalog-source-hashes\.json$)/.test(path)
    || ['src/lib/registry/context-sources.ts', 'src/lib/outline/planning-context-text.ts', 'tests/fixtures/i18n/written-progress-fixture.ts', 'tests/fixtures/i18n/written-progress-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-written-progress.test.ts', 'tests/regression/R-JUN17-B-outline-flow.test.ts',
      'tests/regression/R-HARNESS60-character-relationship-durable.test.ts', 'tests/regression/R-PIPELINE2-workshop.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/registered-context\/|message-domain\.|registered-context(?:-catalogs|-source)?\.|catalog-source-hashes\.json$)/.test(path)
    || ['src/lib/registry/assemble-context.ts', 'src/lib/registry/context-sources.ts', 'src/lib/types/detailed-outline.ts', 'src/lib/outline/planning-context-text.ts', 'src/lib/ai/chapter-memory/continuity-context.ts', 'src/lib/ai/chapter-memory/continuity-text.ts', 'src/lib/ai/chapter-memory/handoff-format.ts', 'tests/fixtures/i18n/planning-context-legacy-v1.json', 'tests/fixtures/i18n/planning-continuity-fixture.ts'].includes(path))) {
    units.push('tests/regression/R-I18N-planning-context.test.ts', 'tests/regression/R-NS1-T4-canonical-continuity.test.ts',
      'tests/regression/R-NS1-T6-T7-continuity-envelope.test.ts', 'tests/regression/R-CREL11-long-form-bounded-context.test.ts',
      'tests/regression/R-CHAPTER-POST-ADOPTION-LONG-V2.test.ts', 'tests/regression/R-LFQ4-scene-tasks.test.ts',
      'tests/regression/R-LFQ6-scene-feedback.test.ts', 'tests/regression/R-PIPELINE2-workshop.test.ts',
      'tests/regression/R-MEMORY-CLOSE1-consistency-audit-durable.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/registered-context\/|message-domain\.|registered-context(?:-catalogs|-source)?\.|catalog-source-hashes\.json$)/.test(path)
    || ['src/lib/registry/context-sources.ts', 'src/lib/registry/fact-predicate-registry.ts', 'src/lib/fact-ledger/setting-assertions.ts', 'src/lib/world-engine/narrative-context-text.ts', 'src/lib/world-engine/narrative-domain-context.ts', 'tests/fixtures/i18n/canon-context-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-canon-context.test.ts', 'tests/regression/R-CONSISTENCY3-world-constitution.test.ts',
      'tests/regression/R-NW-1C-context.test.ts', 'tests/regression/R-NW-1C-adoption.test.ts',
      'tests/regression/R-NW-1B-domain-contract.test.ts', 'tests/regression/R-NW-1B-confirmed-roundtrip.test.ts',
      'tests/regression/R-SFQA077-consistency-evidence-identity.test.ts', 'tests/regression/R-MEMORY-CLOSE1-consistency-audit-durable.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/registered-context\/|message-domain\.|registered-context(?:-catalogs|-source)?\.|catalog-source-hashes\.json$)/.test(path)
    || ['src/lib/registry/types.ts', 'src/lib/registry/assemble-context.ts', 'src/lib/registry/context-sources.ts', 'src/lib/consistency/held-items.ts', 'src/lib/knowledge-ledger/knowledge-ledger.ts', 'src/lib/agent/consistency-agent.ts', 'src/lib/agent/run/consistency-audit-durable.ts', 'tests/fixtures/i18n/registered-context-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-registered-context.test.ts', 'tests/registry/assemble-context.test.ts',
      'tests/regression/R-CONSISTENCY1-held-items.test.ts', 'tests/regression/R-CONSISTENCY2-knowledge-ledger.test.ts',
      'tests/regression/R-I18N-consistency-requests.test.ts', 'tests/regression/R-MEMORY-CLOSE1-consistency-audit-durable.test.ts',
      'tests/regression/R-AGENT6-consistency-agent.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/lib\/consistency\/(?:acquisition-text|held-items)\.ts$/.test(path)
    || /^src\/i18n\/catalog\.(?:ts|json)$/.test(path)
    || ['tests/fixtures/i18n/acquisition-text-cases.ts', 'src/lib/agent/consistency-agent.ts', 'src/lib/agent/run/consistency-audit-durable.ts'].includes(path))) {
    units.push('tests/regression/R-I18N-acquisition-text.test.ts', 'tests/regression/R-I18N-consistency-findings.test.tsx',
      'tests/regression/R-INV1-per-character-consistency.test.ts', 'tests/regression/R-CONSISTENCY1-held-items.test.ts',
      'tests/regression/R-EDITOR3-compare-polish.test.ts', 'tests/regression/R-PIPELINE2-workshop.test.ts',
      'tests/regression/R-MEMORY-CLOSE1-consistency-audit-durable.test.ts', 'tests/regression/R-AGENT6-consistency-agent.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/consistency-findings\/|consistency-findings\.|message-contract\.|catalog-source-hashes\.json$)/.test(path)
    || ['src/lib/consistency/finding-messages.ts', 'src/lib/consistency/held-items.ts', 'src/lib/knowledge-ledger/knowledge-ledger.ts', 'src/lib/consistency/lifecycle-boundary.ts', 'src/lib/ai/adapters/consistency-audit-adapter.ts', 'src/components/editor/ConsistencyFindingText.tsx', 'src/components/editor/ReviewPanel.tsx', 'tests/fixtures/i18n/consistency-finding-legacy-v1.json', 'tests/fixtures/i18n/consistency-finding-system-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-consistency-findings.test.tsx', 'tests/registry/i18n.test.ts',
      'tests/regression/R-CONSISTENCY1-held-items.test.ts', 'tests/regression/R-CONSISTENCY2-knowledge-ledger.test.ts',
      'tests/regression/R-CONSISTENCY4-lifecycle-boundary.test.ts', 'tests/regression/R-EDITOR3-compare-polish.test.ts',
      'tests/regression/R-PIPELINE2-workshop.test.ts', 'tests/regression/R-MEMORY-CLOSE1-consistency-audit-durable.test.ts',
      'tests/regression/R-I18N-review-panel.test.tsx')
    nodeTests.add('scripts/i18n/message-parts.test.mjs')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/prose-generation\/|prose-generation(?:-catalogs)?\.|catalog-source-hashes\.json$)/.test(path)
    || ['src/lib/ai/adapters/consistency-audit-adapter.ts', 'src/lib/agent/consistency-agent.ts', 'src/lib/agent/run/consistency-audit-durable.ts', 'src/lib/knowledge-ledger/knowledge-ledger.ts', 'src/lib/consistency/lifecycle-boundary.ts', 'src/components/editor/ReviewPanel.tsx', 'tests/fixtures/i18n/consistency-request-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-consistency-requests.test.ts', 'tests/regression/R-NS3-consistency-audit.test.ts',
      'tests/regression/R-AGENT6-consistency-agent.test.ts', 'tests/regression/R-MEMORY-CLOSE1-consistency-audit-durable.test.ts',
      'tests/regression/R-HARNESS41-consistency-post-adoption.test.ts', 'tests/regression/R-I18N-review-panel.test.tsx')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/quality-review\/|quality-review(?:-error)?\.|catalog-source-hashes\.json$)/.test(path)
    || ['src/components/editor/ReviewPanel.tsx', 'src/components/editor/QualityReviewFailure.tsx', 'src/components/editor/QualityReviewViews.tsx', 'tests/fixtures/i18n/review-panel-fixture.ts'].includes(path))) {
    units.push('tests/regression/R-I18N-review-panel.test.tsx', 'tests/regression/R-BUG-review-recovery-owner.test.tsx',
      'tests/regression/R-CONSISTENCY4-review-ui.test.tsx', 'tests/regression/R-I18N-quality-views.test.tsx')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/quality-review\/|quality-review\.|catalog-source-hashes\.json$)/.test(path)
    || ['src/components/editor/QualityReviewViews.tsx', 'src/lib/prose/quality-protection.ts', 'src/lib/prose/quality-revision.ts', 'tests/fixtures/i18n/quality-view-fixture.ts'].includes(path))) {
    units.push('tests/regression/R-I18N-quality-views.test.tsx', 'tests/regression/R-LFQ8-quality-revision-durable.test.ts',
      'tests/regression/R-LFQ8-selected-revision-contract.test.ts', 'tests/regression/R-BUG-review-recovery-owner.test.tsx')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/prose-generation\/|prose-generation(?:-catalogs)?\.|catalog-source-hashes\.json$)/.test(path)
    || /^src\/lib\/prose\/(?:scene-craft|quality-review|quality-revision|quality-recheck)\.ts$/.test(path)
    || ['src/lib/agent/run/quality-review-durable.ts', 'src/lib/agent/run/quality-revision-durable.ts', 'src/lib/node-authoring/quality-execution.ts', 'src/components/editor/ReviewPanel.tsx', 'tests/fixtures/i18n/quality-request-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-quality-requests.test.ts', 'tests/regression/R-LFQ7-whole-review-contract.test.ts',
      'tests/regression/R-LFQ7-durable-review.test.ts', 'tests/regression/R-LFQ8-quality-revision-durable.test.ts', 'tests/regression/R-LFQ9-node-quality.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/author-length\/|author-length(?:-error)?\.|domains\/prose-generation\/|prose-generation(?:-catalogs)?\.|catalog-source-hashes\.json$)/.test(path)
    || ['src/components/shared/AuthorLengthControl.tsx', 'src/components/editor/ChapterEditor.tsx', 'src/components/worldview/WorldviewAgentControls.tsx', 'src/lib/ai/author-length-intent.ts', 'src/lib/ai/author-length-description.ts'].includes(path))) {
    units.push('tests/regression/R-I18N-author-length-ui.test.tsx', 'tests/regression/R-AUTHOR-LENGTH-INTENT.test.ts',
      'tests/regression/R-AUTHOR-LENGTH-REVISION.test.ts', 'tests/regression/R-I18N-chapter-request-v2.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/prose-generation\/|prose-generation\.|catalog-source-hashes\.json$|prompts\/|builtin-prompts\.|prompt-contract\.)/.test(path)
    || ['src/lib/ai/adapters/chapter-adapter.ts', 'src/lib/ai/adapters/prompt-guards.ts', 'src/lib/prose/scene-craft.ts', 'src/lib/ai/author-length-intent.ts', 'src/lib/ai/author-length-description.ts', 'src/components/editor/ChapterEditor.tsx', 'tests/fixtures/i18n/chapter-request-legacy-v2.json'].includes(path))) {
    units.push('tests/regression/R-I18N-chapter-request-v2.test.ts', 'tests/regression/R-PROSE-LENGTH-V2-request.test.ts',
      'tests/regression/R-PROSE-LENGTH-V2-durable.test.ts', 'tests/regression/R-I18N-chapter-prompt-resources.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/content-signature\./.test(path))) {
    units.push('tests/regression/R-I18N-prompt-identities.test.ts', 'tests/regression/R-I18N-prompt-localization.test.ts',
      'tests/regression/R-I18N-workflow-identities.test.ts', 'tests/regression/R-I18N-workflow-localization-ui.test.tsx')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:locales\/|domains\/selection-edit\/|selection-edit(?:-error)?\.|prompts\/|builtin-prompts\.|prompt-contract\.)/.test(path)
    || /^src\/lib\/ai\/prompt-(?:seeds(?:-core|-content-methods)?|engine)\.ts$/.test(path)
    || /^tests\/fixtures\/i18n\/selection-edit-(?:foreign-)?legacy-v1\.json$/.test(path)
    || ['src/lib/agent/run/selection-edit-durable.ts', 'src/lib/ai/adapters/selection-edit-adapter.ts', 'src/lib/ai/adapters/chapter-adapter.ts', 'src/components/editor/FloatingToolbar.tsx', 'src/components/editor/SelectionEditFailure.tsx', 'src/components/editor/ChapterEditor.tsx'].includes(path))) {
    units.push('tests/regression/R-I18N-selection-edit-durable.test.ts')
    units.push('tests/regression/R-I18N-selection-edit-ui.test.tsx')
    units.push('tests/regression/R-HARNESS65-selection-edit-durable.test.ts')
    units.push('tests/regression/R-I18N-edit-prompt-resources.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/lib\/ai\/(?:prompt-seed[^/]*\.ts|builtin-prompt-[^/]+\.(?:ts|json))$/.test(path)
    || path === 'src/lib/types/prompt.ts')) {
    units.push('tests/regression/R-I18N-prompt-identities.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:prompts\/|preview\/|builtin-prompts\.|prompt-contract\.|content-signature\.)/.test(path)
    || /^src\/lib\/ai\/(?:prompt-seed|prompt-preview-vars\.|builtin-prompt-)/.test(path))) {
    units.push('tests/regression/R-I18N-prompt-localization.test.ts')
    units.push('tests/regression/R-I18N-prompt-localization-ui.test.tsx')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:prompts\/|builtin-prompts\.|prompt-contract\.)/.test(path)
    || /^src\/lib\/ai\/prompt-(?:seeds(?:-core|-content-methods)?|engine|parameter-labels|template-exchange)\.ts$/.test(path)
    || path === 'src/lib/types/prompt.ts' || path === 'src/lib/agent/prompt-execution.ts')) {
    units.push('tests/regression/R-I18N-edit-prompt-resources.test.ts')
    units.push('tests/regression/R-I18N-chapter-prompt-resources.test.ts')
    units.push('tests/regression/R-I18N-master-core-templates.test.ts')
    units.push('tests/regression/R-I18N-prompt-parameter-ui.test.tsx')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:prompts\/|builtin-prompts\.|prompt-contract\.)/.test(path)
    || /^src\/lib\/ai\/prompt-(?:seeds(?:-core|-genre-packs|-content-methods)?|engine|parameter-labels|template-exchange)\.ts$/.test(path)
    || ['src/lib/creation/worldview-content-skill.ts', 'src/lib/types/prompt.ts', 'tests/fixtures/i18n/world-field-resources-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-world-field-resources.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:prompts\/|builtin-prompts\.|prompt-contract\.)/.test(path)
    || /^src\/lib\/ai\/prompt-(?:seeds(?:-core|-tools|-content-methods)?|engine|parameter-labels|template-exchange)\.ts$/.test(path)
    || ['src/lib/creation/preparation-content-skill.ts', 'src/lib/types/prompt.ts',
      'tests/fixtures/i18n/outline-rules-resources-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-outline-rules-resources.test.ts',
      'tests/regression/R-HARNESS35-character-driven-agent.test.ts',
      'tests/regression/R-HARNESS36-character-revision-agent.test.ts',
      'tests/regression/R-HARNESS39-creative-rules-agent.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:prompts\/|builtin-prompts\.|prompt-contract\.)/.test(path)
    || /^src\/lib\/ai\/(?:prompt-(?:seeds(?:-core|-tools)?|engine|parameter-labels|template-exchange|variable-bindings)|adapters\/(?:outline|detail-scene|chapter-memory|foreshadow)-adapter)\.ts$/.test(path)
    || ['src/lib/types/prompt.ts', 'src/stores/prompt.ts', 'tests/fixtures/i18n/narrative-template-resources-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-narrative-template-resources.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/registered-context\/|registered-context(?:-source|-catalogs)?\.)/.test(path)
    || ['src/i18n/catalog-source-hashes.json', 'src/lib/ai/context-builder.ts', 'src/lib/ai/cultivation-context.ts',
      'src/lib/cultivation/progress.ts', 'src/lib/registry/context-sources.ts', 'src/lib/registry/assemble-context.ts',
      'src/components/outline/ChapterOutlineWorkshop.tsx', 'src/lib/outline/workshop.ts',
      'tests/fixtures/i18n/world-state-context-fixture.ts', 'tests/fixtures/i18n/world-state-context-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-world-state-context.test.tsx', 'tests/regression/R-I18N-registered-context.test.ts',
      'tests/regression/R-I18N-world-foundation-context.test.ts', 'tests/regression/R-WORLD1-history-context.test.ts',
      'tests/regression/R-POWER-unified-origin.test.ts', 'tests/regression/R-HARNESS71-cultivation-progress-extraction-durable.test.ts',
      'tests/regression/R-WORLD1-cultivation-progress-ui.test.tsx')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/outline-workshop-ui\/|outline-workshop-ui(?:-source)?\.)/.test(path)
    || ['src/i18n/catalog-source-hashes.json', 'src/i18n/author-save.ts', 'src/i18n/domain-error.ts',
      'src/lib/outline/workshop.ts', 'src/lib/outline/workshop-presentation.ts', 'src/lib/outline/adopt-workshop.ts',
      'src/components/outline/ChapterOutlineWorkshop.tsx', 'src/components/outline/WorkshopQualityFeedback.tsx',
      'src/components/outline/ScenePanel.tsx', 'src/components/shared/PromptPreviewGate.tsx', 'src/components/editor/ChapterEditor.tsx',
      'src/lib/consistency/finding-messages.ts', 'src/i18n/consistency-findings.ts',
      'tests/fixtures/i18n/workshop-quality-fixture.ts', 'tests/fixtures/i18n/workshop-quality-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-workshop-ui.test.tsx', 'tests/regression/R-I18N-outline-workshop.test.tsx',
      'tests/regression/R-PIPELINE2-workshop.test.ts', 'tests/regression/R-PIPELINE2-workshop-ui.test.tsx',
      'tests/regression/R-PIPELINE2-workshop-adopt.test.ts', 'tests/regression/R-PIPELINE1-prompt-preview-gate.test.tsx',
      'tests/regression/R-I18N-detail-ui.test.tsx', 'tests/regression/R-HARNESS37-detailed-outline-entry.test.tsx',
      'tests/regression/R-HARNESS8-detailed-outline-generation-durable.test.ts',
      'tests/regression/R-HARNESS10-detailed-outline-batch-durable.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/outline-workshop\/|outline-workshop(?:-source|-catalogs)?\.)/.test(path)
    || ['src/i18n/catalog-source-hashes.json', 'src/i18n/message-domain.ts', 'src/i18n/registered-context.ts',
      'src/lib/outline/workshop.ts', 'src/components/outline/ChapterOutlineWorkshop.tsx',
      'src/lib/generation/generation-node.ts', 'src/lib/outline/adopt-workshop.ts',
      'src/lib/knowledge-ledger/knowledge-ledger.ts', 'src/components/shared/PromptPreviewGate.tsx',
      'tests/fixtures/i18n/outline-workshop-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-outline-workshop.test.tsx', 'tests/regression/R-PIPELINE2-workshop.test.ts',
      'tests/regression/R-PIPELINE2-workshop-ui.test.tsx', 'tests/regression/R-PIPELINE2-workshop-adopt.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/detail-ui\/|detail-ui(?:-source)?\.)/.test(path)
    || ['src/i18n/catalog-source-hashes.json', 'src/i18n/author-save.ts', 'src/i18n/domain-error.ts',
      'src/components/outline/ScenePanel.tsx', 'src/components/outline/DetailedOutlinePanel.tsx',
      'src/components/outline/DetailedSceneCard.tsx', 'src/components/outline/DetailedOutlineSidebar.tsx',
      'src/components/outline/useDetailedOutlineGenerationController.ts', 'src/stores/detailed-outline.ts',
      'src/lib/types/detailed-outline.ts', 'src/lib/ai/batch-detail-runner.ts',
      'src/components/shared/AcknowledgedTextField.tsx', 'src/components/shared/Toast.tsx',
      'tests/fixtures/i18n/detail-ui-errors-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-detail-ui.test.tsx', 'tests/regression/R-DETAILED-author-save-boundary.test.ts',
      'tests/regression/R-AUDIT6-detailed-outline-views.test.tsx', 'tests/regression/R-HARNESS37-detailed-outline-entry.test.tsx',
      'tests/regression/R-I18N-detail-scene.test.tsx', 'tests/regression/R-HARNESS10-detailed-outline-batch-durable.test.ts',
      'tests/regression/R-HARNESS8-detailed-outline-generation-durable.test.ts', 'tests/regression/R-HARNESS67-world-group-detail-ui.test.tsx',
      'tests/regression/R-I18N-author-save-ui.test.tsx', 'tests/regression/R-I18N-domain-error.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/detail-generation\/|detail-generation(?:-source)?\.)/.test(path)
    || ['src/i18n/catalog-source-hashes.json', 'src/lib/node-authoring/executor.ts', 'src/lib/node-authoring/domain-execution.ts',
      'src/lib/node-authoring/contracts.ts', 'src/lib/node-authoring/bindings.ts', 'src/lib/node-authoring/freshness.ts',
      'tests/fixtures/i18n/node-detail-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-node-detail-language.test.ts', 'tests/regression/R-I18N-node-run-click-language.test.tsx', 'tests/regression/R-SFQA051-node-resume-freshness.test.ts',
      'tests/regression/R-FLOW3A-domain-node-contract.test.ts', 'tests/regression/R-FLOW3B-domain-node-execution.test.ts',
      'tests/regression/R-FLOW3C-domain-node-sync.test.ts', 'tests/regression/R-SFQA057-node-domain-adoption-ui.test.tsx',
      'tests/regression/R-I18N-master-detail-language.test.ts', 'tests/regression/R-I18N-detail-scene.test.tsx')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/detail-generation\/|detail-generation(?:-source)?\.)/.test(path)
    || ['src/lib/agent/detailed-outline-authoring.ts', 'src/lib/agent/orchestrator.ts', 'src/lib/agent/run/master-durable.ts',
      'tests/fixtures/i18n/master-detail-authoring-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-master-detail-language.test.ts', 'tests/regression/R-LONGFORM-agent-details.test.ts',
      'tests/regression/R-I18N-detail-scene.test.tsx', 'tests/regression/R-HARNESS24-bounded-replan.test.ts',
      'tests/regression/R-HARNESS1-master-durable-orchestrator.test.ts', 'tests/regression/R-HARNESS18-execution-version-freshness.test.ts',
      'tests/regression/R-HARNESS22-master-dependency-join.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/(?:detail-generation|narrative-brief)\/|(?:detail-generation|narrative-brief)(?:-source)?\.|prompts\/)/.test(path)
    || ['src/i18n/catalog-source-hashes.json', 'src/lib/ai/adapters/detail-scene-adapter.ts', 'src/lib/agent/detailed-outline-authoring.ts',
      'src/lib/agent/detailed-outline-copilot.ts', 'src/lib/ai/batch-detail-runner.ts',
      'src/components/outline/useDetailedOutlineGenerationController.ts', 'src/lib/agent/run/detailed-outline-generation-durable.ts',
      'src/lib/agent/run/detailed-outline-batch-durable.ts', 'src/lib/agent/run/contract.ts', 'src/lib/types/agent-run.ts',
      'src/lib/outline/detail-gateway-context.ts', 'src/lib/agent/skill-registry.ts', 'src/lib/agent/narrative-brief.ts',
      'src/i18n/builtin-prompts.ts', 'src/stores/prompt.ts', 'src/lib/ai/prompt-engine.ts', 'src/lib/types/prompt.ts',
      'src/i18n/narrative-brief-source.ts', 'src/i18n/domains/narrative-brief/zh-CN.json',
      'tests/fixtures/i18n/detail-scene-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-detail-scene.test.tsx', 'tests/regression/R-HARNESS37-detailed-outline-entry.test.tsx',
      'tests/regression/R-HARNESS10-detailed-outline-batch-durable.test.ts', 'tests/regression/R-HARNESS8-detailed-outline-generation-durable.test.ts',
      'tests/regression/R-DETAIL1-gateway-scene-merge.test.ts', 'tests/regression/R-CREL8-detailed-outline-reliability.test.ts',
      'tests/regression/R-LONGFORM-agent-details.test.ts', 'tests/regression/R-SFQA066-detail-parser-consistency.test.ts',
      'tests/regression/R-WEH0-skill-runtime-contract.test.ts', 'tests/regression/R-PROSE-LENGTH-V2-wire.test.ts',
      'tests/regression/R-CODEX-EXTRACTION-V2-compatibility.test.ts', 'tests/regression/R-I18N-narrative-template-resources.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/(?:narrative-brief|outline-copilot|work-intent)\/|(?:narrative-brief|outline-copilot)(?:-source)?\.|work-intent(?:-catalogs)?\.)/.test(path)
    || ['src/i18n/catalog-source-hashes.json', 'src/i18n/outline-rules-generation.ts', 'src/lib/agent/narrative-brief.ts',
      'src/lib/agent/outline-copilot.ts', 'src/lib/agent/prompt-execution.ts', 'src/lib/agent/orchestrator.ts',
      'src/lib/agent/creative-execution.ts', 'src/lib/agent/run/master-durable.ts', 'src/lib/outline/prompt-instructions.ts',
      'src/lib/outline/generation-plan.ts', 'src/lib/ai/genre-metadata.ts', 'src/lib/types/project.ts',
      'tests/fixtures/i18n/outline-copilot-legacy-v1.json', 'tests/fixtures/i18n/outline-durable-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-outline-copilot.test.ts', 'tests/regression/R-CREL7-narrative-brief.test.ts',
      'tests/regression/R-AGENT1-chat-copilot-outline.test.ts', 'tests/regression/R-AGENT1-chat-copilot-prose.test.ts',
      'tests/regression/R-SFQA064-master-outline-recovery.test.ts', 'tests/regression/R-WEH0F-prompt-execution.test.ts',
      'tests/regression/R-I18N-outline-rules-runtime.test.ts', 'tests/regression/R-I18N-outline-rules-content.test.ts',
      'tests/regression/R-I18N-structured-repair.test.ts', 'tests/regression/R-I18N-outline-request.test.ts',
      'tests/regression/R-CREL8-detailed-outline-reliability.test.ts', 'tests/regression/R-CREL1-creative-artifact-contract.test.ts',
      'tests/regression/R-PROD-pre-dispatch-abort-usage.test.ts', 'tests/regression/R-NODE2-candidate-recovery.test.ts',
      'tests/regression/R-I18N-work-intent.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/outline-request\/|outline-request(?:-source)?\.)/.test(path)
    || ['src/i18n/catalog-source-hashes.json', 'src/lib/outline/prompt-instructions.ts', 'src/lib/ai/adapters/outline-adapter.ts',
      'src/lib/outline/generation-plan.ts', 'src/lib/outline/generation-node.ts', 'src/lib/outline/generation-request.ts',
      'src/components/outline/useOutlineGenerationController.ts', 'src/components/outline/OutlinePanel.tsx',
      'src/lib/ai/client.ts', 'tests/fixtures/i18n/outline-request-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-outline-request.test.ts', 'tests/regression/R-AUDIT6-outline-generation-controller.test.tsx',
      'tests/regression/R-AUDIT6-outline-generation-plan.test.ts', 'tests/regression/R-AUDIT6-outline-generation-request.test.tsx',
      'tests/regression/R-JUN17-B-outline-flow.test.ts', 'tests/regression/R-CF20260702-language-guard.test.ts',
      'tests/regression/R-CF20260703-2-volume-prompt-params.test.ts', 'tests/regression/R-CF3-mainline-constraint.test.ts',
      'tests/regression/R-FB12-chapter-outline-volume-scope.test.ts', 'tests/regression/R-HARNESS1-outline-durable-adapter.test.ts',
      'tests/regression/R-PIPELINE2-outline-boundary.test.ts', 'tests/regression/R-SFQA142-http-stream-observed-usage.test.ts',
      'tests/regression/R-PROD-pre-dispatch-abort-usage.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/chapter-memory\/|chapter-memory(?:-source)?\.)/.test(path)
    || /^src\/lib\/ai\/chapter-memory\/(?:instructions|run-chapter-memory|plan-reconciliation)\.ts$/.test(path)
    || ['src/i18n/catalog-source-hashes.json', 'src/lib/ai/adapters/chapter-memory-adapter.ts',
      'src/lib/prose/post-adoption-runner.ts', 'src/lib/agent/run/chapter-post-adoption-durable.ts',
      'src/lib/agent/master-post-adoption.ts', 'src/components/editor/ChapterEditor.tsx',
      'tests/fixtures/i18n/chapter-memory-runtime-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-chapter-memory-runtime.test.ts', 'tests/regression/R-NS1-T2-chapter-memory-adapter.test.ts',
      'tests/regression/R-NS1-T3-chapter-memory-task.test.ts', 'tests/regression/R-HARNESS20-chapter-post-adoption-durable.test.ts',
      'tests/regression/R-HARNESS41-consistency-post-adoption.test.ts', 'tests/regression/R-HARNESS42-post-adoption-resume-plan.test.ts',
      'tests/regression/R-PROGRESS1-post-adoption-policy.test.ts', 'tests/regression/R-LONGFORM-agent-post-adoption.test.ts',
      'tests/regression/R-I18N-narrative-template-resources.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/structured-output-repair\/|structured-output-repair(?:-source)?\.|outline-rules-repair\.)/.test(path)
    || ['src/i18n/catalog-source-hashes.json', 'src/lib/agent/structured-output-pipeline.ts', 'src/lib/agent/team-execution.ts',
      'src/lib/agent/orchestrator.ts', 'src/lib/agent/canon-validator.ts', 'src/lib/agent/outline-rules-errors.ts',
      'src/lib/agent/character-revision-copilot.ts', 'src/i18n/outline-rules-generation.ts',
      'src/i18n/outline-rules-copilot-errors.ts', 'src/i18n/outline-rules-errors.ts', 'src/i18n/consistency-findings.ts',
      'tests/fixtures/i18n/structured-repair-legacy-v1.json'].includes(path)
    || /^src\/i18n\/domains\/(?:outline-rules-copilot-errors|outline-rules-errors|consistency-findings)\//.test(path))) {
    units.push('tests/regression/R-I18N-structured-repair.test.ts', 'tests/regression/R-WEH0E-structured-output-pipeline.test.ts',
      'tests/regression/R-WEH0E-structured-output-execution.test.ts', 'tests/regression/R-AGENT4-team-budget-canon-retry.test.ts',
      'tests/regression/R-I18N-outline-rules-runtime.test.ts', 'tests/regression/R-I18N-outline-rules-content.test.ts',
      'tests/regression/R-I18N-outline-rules-copilot-errors.test.ts', 'tests/regression/R-I18N-outline-rules-error-recovery.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/(?:outline-rules-content|outline-rules-generation)\/|outline-rules-content(?:-source)?\.|outline-rules-generation(?:-source)?\.)/.test(path)
    || ['src/i18n/catalog-source-hashes.json', 'src/lib/story-planning/character-revision.ts', 'src/lib/story-planning/character-driven-adoption.ts',
      'src/lib/agent/character-revision-copilot.ts', 'src/lib/agent/outline-rules-prompt.ts', 'src/lib/agent/run/master-adoption.ts', 'src/lib/agent/run/master-durable.ts',
      'src/lib/agent/orchestrator.ts', 'src/lib/ai/context-builder.ts', 'src/components/outline/CharacterDrivenPlotPanel.tsx', 'src/components/outline/CharacterRevisionPanel.tsx',
      'tests/helpers/outline-rules-content-cases.ts', 'tests/fixtures/i18n/outline-rules-content-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-outline-rules-content.test.ts', 'tests/regression/R-I18N-outline-rules-runtime.test.ts', 'tests/regression/R-I18N-outline-rules-context.test.ts',
      'tests/regression/R-I18N-outline-rules-copilot-errors.test.ts', 'tests/regression/R-I18N-outline-rules-error-recovery.test.ts',
      'tests/regression/R-HARNESS35-character-driven-panel-ui.test.tsx', 'tests/regression/R-HARNESS36-character-revision-panel-ui.test.tsx', 'tests/regression/R-HARNESS39-creative-rules-panel-ui.test.tsx',
      'tests/regression/R-HARNESS35-character-driven-agent.test.ts', 'tests/regression/R-HARNESS36-character-revision-agent.test.ts', 'tests/regression/R-HARNESS39-creative-rules-agent.test.ts',
      'tests/regression/R-CF12-character-revision.test.ts', 'tests/regression/R-CF9C-character-driven-workspace.test.ts', 'tests/regression/R-SFQA064-character-revision-recovery.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/outline-rules-copilot-errors\/|outline-rules-copilot-errors\.|author-save\.)/.test(path)
    || ['src/i18n/catalog-source-hashes.json', 'src/lib/agent/outline-rules-errors.ts', 'src/lib/agent/structured-output-pipeline.ts', 'src/lib/generation/generation-node.ts',
      'src/lib/agent/character-driven-copilot.ts', 'src/lib/agent/character-revision-copilot.ts', 'src/lib/agent/creative-rules-copilot.ts',
      'src/lib/agent/run/master-durable.ts', 'src/lib/agent/run/master-adoption.ts', 'src/lib/agent/orchestrator.ts',
      'src/components/outline/CharacterDrivenPlotPanel.tsx', 'src/components/outline/CharacterRevisionPanel.tsx', 'src/components/rules/CreativeRulesPanel.tsx',
      'tests/helpers/outline-rules-copilot-error-cases.ts', 'tests/fixtures/i18n/outline-rules-copilot-errors-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-outline-rules-copilot-errors.test.ts', 'tests/regression/R-I18N-outline-rules-error-recovery.test.ts',
      'tests/regression/R-I18N-outline-rules-runtime.test.ts', 'tests/regression/R-I18N-outline-rules-context.test.ts',
      'tests/regression/R-HARNESS35-character-driven-agent.test.ts', 'tests/regression/R-HARNESS36-character-revision-agent.test.ts', 'tests/regression/R-HARNESS39-creative-rules-agent.test.ts',
      'tests/regression/R-HARNESS35-character-driven-panel-ui.test.tsx', 'tests/regression/R-HARNESS36-character-revision-panel-ui.test.tsx', 'tests/regression/R-HARNESS39-creative-rules-panel-ui.test.tsx',
      'tests/regression/R-SFQA064-character-revision-recovery.test.ts', 'tests/regression/R-CF12-character-revision.test.ts', 'tests/regression/R-I18N-outline-rules-guards.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/outline-rules-errors\/|outline-rules-errors\.|author-save\.)/.test(path)
    || ['src/i18n/catalog-source-hashes.json', 'src/lib/authoring/outline-rules-errors.ts', 'src/lib/types/character-driven-plan.ts',
      'src/lib/authoring/character-driven-input-save.ts', 'src/lib/authoring/creative-rules-local-save-evidence.ts', 'src/lib/prose/system-fiction-contract.ts',
      'src/components/outline/CharacterDrivenPlotPanel.tsx', 'src/components/outline/useCharacterDrivenInputDraft.ts', 'src/components/rules/CreativeRulesPanel.tsx',
      'tests/helpers/outline-rules-guard-cases.ts', 'tests/fixtures/i18n/outline-rules-guards-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-outline-rules-guards.test.ts', 'tests/regression/R-HARNESS35-character-driven-panel-ui.test.tsx',
      'tests/regression/R-HARNESS39-creative-rules-panel-ui.test.tsx', 'tests/regression/R-LOCAL-SAVE-character-driven-inputs.test.ts',
      'tests/regression/R-LOCAL-SAVE-creative-rules.test.ts', 'tests/regression/R-CF9C-character-driven-workspace.test.ts',
      'tests/regression/R-I18N-outline-rules-runtime.test.ts', 'tests/regression/R-I18N-outline-rules-context.test.ts',
      'tests/regression/R-HARNESS35-character-driven-agent.test.ts', 'tests/regression/R-HARNESS36-character-revision-agent.test.ts',
      'tests/regression/R-HARNESS39-creative-rules-agent.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/(?:outline-rules-ui|outline-rules-generation|character-ui)\/|outline-rules-ui(?:-source)?\.|outline-rules-generation(?:-source)?\.|author-save\.|domain-error\.)/.test(path)
    || ['src/i18n/catalog-source-hashes.json', 'src/stores/character-driven-plan.ts', 'src/lib/authoring/character-driven-input-save.ts',
      'src/lib/prose/system-fiction-contract.ts', 'src/lib/agent/character-driven-copilot.ts', 'src/lib/agent/character-revision-copilot.ts', 'src/lib/agent/creative-rules-copilot.ts',
      'src/components/outline/CharacterDrivenPlotPanel.tsx', 'src/components/outline/CharacterRevisionPanel.tsx', 'src/components/outline/CharacterRevisionResult.tsx', 'src/components/outline/useCharacterDrivenInputDraft.ts',
      'src/components/rules/CreativeRulesPanel.tsx', 'src/components/rules/SystemFictionElementsEditor.tsx', 'src/components/agent/CandidateSaveFeedback.tsx', 'src/components/shared/MarkdownDraftField.tsx',
      'tests/fixtures/i18n/outline-rules-ui-source-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-outline-rules-ui.test.tsx', 'tests/regression/R-HARNESS35-character-driven-panel-ui.test.tsx',
      'tests/regression/R-HARNESS36-character-revision-panel-ui.test.tsx', 'tests/regression/R-HARNESS39-creative-rules-panel-ui.test.tsx',
      'tests/regression/R-LOCAL-SAVE-character-driven-inputs.test.ts', 'tests/regression/R-LOCAL-SAVE-creative-rules.test.ts',
      'tests/regression/R-CF9C-character-driven-workspace.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/(?:outline-rules-generation|character-authoring|character-ui|registered-context|prose-generation)\/|outline-rules-generation(?:-source)?\.|character-authoring(?:-source)?\.|character-ui\.|registered-context\.)/.test(path)
    || ['src/i18n/catalog-source-hashes.json', 'src/lib/agent/outline-rules-prompt.ts',
      'src/lib/agent/character-driven-copilot.ts', 'src/lib/agent/character-revision-copilot.ts', 'src/lib/agent/creative-rules-copilot.ts',
      'src/lib/agent/prompt-execution.ts', 'src/lib/agent/orchestrator.ts', 'src/lib/agent/run/master-durable.ts',
      'src/lib/ai/context-builder.ts', 'src/lib/prose/system-fiction-contract.ts', 'src/lib/story-planning/character-revision.ts',
      'src/lib/registry/context-sources.ts', 'src/lib/character/character-dimensions.ts', 'src/lib/character/character-axes.ts',
      'src/components/outline/CharacterDrivenPlotPanel.tsx', 'src/components/outline/CharacterRevisionPanel.tsx', 'src/components/rules/CreativeRulesPanel.tsx',
      'tests/fixtures/i18n/outline-rules-language-fixture.ts', 'tests/fixtures/i18n/outline-rules-runtime-legacy-v1.json',
      'tests/fixtures/i18n/outline-rules-context-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-outline-rules-runtime.test.ts', 'tests/regression/R-I18N-outline-rules-context.test.ts',
      'tests/regression/R-HARNESS35-character-driven-agent.test.ts', 'tests/regression/R-HARNESS36-character-revision-agent.test.ts',
      'tests/regression/R-HARNESS39-creative-rules-agent.test.ts', 'tests/regression/R-HARNESS35-character-driven-panel-ui.test.tsx',
      'tests/regression/R-HARNESS36-character-revision-panel-ui.test.tsx', 'tests/regression/R-HARNESS39-creative-rules-panel-ui.test.tsx',
      'tests/regression/R-CF12-character-revision.test.ts', 'tests/regression/R-CF9C-character-driven-workspace.test.ts',
      'tests/regression/R-SFQA064-character-revision-recovery.test.ts', 'tests/regression/R-LOCAL-SAVE-character-driven-inputs.test.ts',
      'tests/regression/R-LOCAL-SAVE-creative-rules.test.ts', 'tests/regression/R-WEH0F-prompt-execution.test.ts',
      'tests/regression/R-I18N-core-plan-language.test.ts', 'tests/regression/R-I18N-frozen-prompt-locale.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:prompts\/|builtin-prompts\.|prompt-contract\.)/.test(path)
    || ['src/lib/ai/prompt-seeds-tools.ts', 'src/lib/ai/prompt-seeds-content-methods.ts',
      'src/lib/creation/world-entry-content-skill.ts', 'tests/fixtures/i18n/codex-content-resources-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-codex-content-resources.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => ['src/lib/agent/run/codex-instruction-language.ts',
    'src/lib/agent/run/codex-extraction-v2-contract.ts',
    'tests/fixtures/i18n/codex-root-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-codex-instruction-language.test.ts',
      'tests/regression/R-CODEX-EXTRACTION-V2-budget-plan.test.ts',
      'tests/regression/R-CODEX-EXTRACTION-V2-compatibility.test.ts',
      'tests/regression/R-CODEX-EXTRACTION-V2-durable.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/(?:codex-ui|codex-fields)\/|codex-(?:ui|fields)\.)/.test(path)
    || ['src/i18n/catalog-source-hashes.json', 'src/lib/types/codex.ts',
      'src/components/codex/CodexCategoryFieldsEditor.tsx', 'src/components/codex/CodexEntryDetail.tsx',
      'src/components/codex/useCodexEntryDraft.ts', 'tests/fixtures/i18n/codex-builtins-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-codex-fields.test.ts', 'tests/regression/R-I18N-codex-fields-source-contract.test.ts',
      'tests/regression/R-I18N-codex-fields-ui.test.tsx', 'tests/regression/R-AUDIT6-codex-views.test.tsx',
      'tests/regression/R-LOCAL-SAVE-codex.test.tsx', 'tests/regression/R-MDREADER-051-codex.test.tsx',
      'tests/regression/R-CULTIVATION-775-read-failure.test.tsx',
      'tests/regression/R-HARNESS70-codex-panel-ui.test.tsx', 'tests/regression/R-CODEX-EXTRACTION-V2-panel.test.tsx')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/(?:codex-generation|codex-ui|codex-fields)\/|codex-(?:generation|panel-ui|ui|fields)\.)/.test(path)
    || ['src/i18n/catalog-source-hashes.json', 'src/i18n/canon-context.ts',
      'src/components/codex/CodexPanel.tsx', 'src/lib/codex/extraction.ts', 'src/lib/ai/codex-context.ts',
      'src/lib/ai/adapters/structured-extract-adapter.ts', 'src/lib/registry/context-sources.ts',
      'src/lib/context-gateway/canon-provider.ts', 'src/lib/agent/run/codex-instruction-language.ts',
      'src/lib/agent/run/codex-extraction-request.ts', 'src/lib/agent/run/codex-extraction-durable.ts',
      'src/lib/agent/run/codex-extraction-v2-runtime.ts', 'src/lib/agent/run/codex-extraction-v2-contract.ts',
      'tests/fixtures/i18n/codex-request-legacy-v1.json', 'tests/fixtures/i18n/codex-run-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-codex-generation.test.ts',
      'tests/regression/R-I18N-codex-panel-contract.test.ts', 'tests/regression/R-I18N-codex-panel-ui.test.tsx',
      'tests/regression/R-I18N-codex-canon-presentation.test.ts', 'tests/regression/R-I18N-canon-presentation.test.ts',
      'tests/regression/R-HARNESS70-codex-extraction-durable.test.ts',
      'tests/regression/R-HARNESS70-codex-panel-ui.test.tsx', 'tests/regression/R-CODEX-EXTRACTION-V2-panel.test.tsx',
      'tests/regression/R-CODEX-EXTRACTION-V2-durable.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/(?:world-field-ui|codex-ui)\/|world-panel-presentation\.|codex-ui\.)/.test(path)
    || ['src/i18n/catalog-source-hashes.json', 'src/i18n/world-field-generation.ts',
      'src/components/worldview/WorldviewOriginPanel.tsx', 'src/components/worldview/WorldviewOriginSidebar.tsx',
      'src/components/worldview/WorldviewNaturalPanel.tsx', 'src/components/worldview/WorldviewHumanityPanel.tsx',
      'src/components/codex/CodexSearchBar.tsx', 'src/lib/types/codex.ts', 'src/lib/codex/search.ts',
      'tests/fixtures/i18n/world-panel-presentation-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-world-panels-presentation.test.ts', 'tests/regression/R-I18N-world-panels-source-contract.test.ts',
      'tests/regression/R-I18N-world-panels-ui.test.tsx', 'tests/regression/R-I18N-codex-search-ui.test.tsx',
      'tests/regression/R-HARNESS32-worldview-panels-ui.test.tsx', 'tests/regression/R-AUDIT6-worldview-origin-sidebar.test.tsx')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/(?:world-rules-ui|registered-context)\/|world-rules-ui\.)/.test(path)
    || ['src/i18n/catalog-source-hashes.json', 'src/lib/types/world-rules.ts',
      'src/lib/ai/world-rules-context-text.ts', 'src/lib/ai/world-rules-manifest.ts',
      'src/stores/world-rules.ts', 'src/components/worldview/WorldRulesPanel.tsx',
      'src/components/worldview/WorldRulesNavigation.tsx', 'src/components/worldview/WorldRuleEntryEditor.tsx',
      'tests/fixtures/i18n/world-rules-ui-source-v1.json', 'tests/fixtures/i18n/world-rules-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-world-rules-presentation.test.ts', 'tests/regression/R-I18N-world-rules-ui.test.tsx',
      'tests/regression/R-I18N-world-rules-context.test.ts', 'tests/regression/R-SFQA121-world-rule-persistence.test.tsx',
      'tests/regression/R-AUDIT6-world-rules-views.test.tsx')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/(?:character-authoring|prose-generation|registered-context)\/|character-authoring(?:-source)?\.)/.test(path)
    || ['src/i18n/catalog-source-hashes.json', 'src/i18n/master-candidate-label.ts',
      'src/i18n/prose-generation.ts', 'src/i18n/registered-context.ts', 'src/i18n/registered-context-source.ts',
      'src/lib/agent/skill-registry.ts', 'src/lib/ai/adapters/prompt-guards.ts',
      'src/lib/character/instruction-language.ts', 'src/lib/character/character-dimensions.ts',
      'src/lib/agent/character-supplement-copilot.ts', 'src/lib/agent/character-lifecycle-copilot.ts',
      'src/lib/agent/orchestrator.ts', 'src/lib/agent/run/master-durable.ts',
      'src/components/character/CharacterSupplementAction.tsx', 'src/components/character/CharacterLifecycleAction.tsx',
      'src/components/character/CharacterDimensionPicker.tsx', 'tests/fixtures/i18n/character-language-fixture.ts',
      'tests/fixtures/i18n/character-request-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-character-generation.test.ts', 'tests/regression/R-I18N-character-ui.test.tsx',
      'tests/regression/R-HARNESS38-character-supplement-agent.test.ts', 'tests/regression/R-HARNESS38-character-supplement-ui.test.tsx',
      'tests/regression/R-CHAR1-character-gateway-contract.test.ts', 'tests/regression/R-CHAR1-character-lifecycle-ui.test.tsx',
      'tests/regression/R-C1-character-supplement.test.ts', 'tests/regression/R-CHARACTER-state-card-owner.test.ts',
      'tests/regression/R-CHARACTER-author-save-boundary.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/(?:character-ui|local-save)\/|character-ui\.|acknowledged-field\.)/.test(path)
    || /^src\/components\/character\/Character(?:AxesPicker|DetailCard|DimensionFields|ExtraPanel|MinorPanel|NPCPanel|Panel|ReadStatus|StatusPanel|WorldAffiliations)\.tsx$/.test(path)
    || ['src/i18n/catalog-source-hashes.json', 'src/components/shared/AcknowledgedTextField.tsx',
      'src/stores/character.ts', 'src/lib/agent/character-copilot.ts', 'src/lib/character/character-axes.ts',
      'src/lib/character/character-dimensions.ts', 'src/i18n/character-authoring.ts',
      'src/lib/types/state-card.ts', 'src/i18n/state-card-source.ts',
      'tests/fixtures/i18n/character-panels-source-v1.json', 'tests/fixtures/i18n/character-panel-request-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-character-panels-ui.test.tsx', 'tests/regression/R-I18N-character-create-ui.test.tsx', 'tests/regression/R-I18N-character-panels-source-contract.test.ts',
      'tests/regression/R-I18N-acknowledged-field-ui.test.tsx', 'tests/regression/R-I18N-core-durable-language.test.ts',
      'tests/regression/R-HARNESS33-character-panel-ui.test.tsx', 'tests/regression/R-AUDIT6-character-detail-card.test.tsx',
      'tests/regression/R-CF20260703-6-character-dimension-draft.test.tsx', 'tests/regression/R-R1-character-axes.test.ts',
      'tests/regression/R-CHARACTER-author-save-boundary.test.ts', 'tests/regression/R-CHARACTER-state-card-owner.test.ts',
      'tests/regression/R-MDREADER-051-acknowledged-descriptions.test.tsx', 'tests/regression/R-LOCAL-SAVE-record-text.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/power-authoring\/|power-authoring\.)/.test(path)
    || ['src/i18n/catalog-source-hashes.json', 'src/lib/cultivation/power-instruction-language.ts',
      'src/lib/cultivation/power-authoring-contract.ts', 'src/lib/cultivation/power-authoring-adoption.ts',
      'src/lib/agent/power-authoring-copilot.ts', 'src/lib/agent/orchestrator.ts', 'src/lib/agent/run/master-durable.ts',
      'src/components/worldview/PowerSystemDetails.tsx', 'src/components/worldview/CultivationSystemsPanel.tsx',
      'src/components/worldview/PowerAuthoringControls.tsx', 'src/stores/cultivation.ts',
      'tests/fixtures/i18n/power-language-fixture.ts', 'tests/fixtures/i18n/power-request-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-power-generation.test.ts', 'tests/regression/R-I18N-power-ui.test.tsx',
      'tests/regression/R-BUG048-power-authoring-copilot.test.ts', 'tests/regression/R-BUG048-power-authoring-contract.test.ts',
      'tests/regression/R-BUG048-power-authoring-adoption.test.ts', 'tests/regression/R-BUG048-power-record-authority.test.ts',
      'tests/regression/R-LOCAL-SAVE-cultivation-panel.test.tsx', 'tests/regression/R-LOCAL-SAVE-cultivation.test.ts',
      'tests/regression/R-LOCAL-SAVE-power.test.ts', 'tests/regression/R-POWER-unified-origin.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/(?:world-field-ui|world-field-generation)\/|world-field-ui(?:-catalogs)?\.)/.test(path)
    || ['src/i18n/world-field-generation.ts', 'src/i18n/world-field-generation-catalogs.ts', 'src/i18n/world-field-reason-witnesses.json', 'src/lib/ai/author-length-revision.ts', 'src/i18n/index.ts', 'src/i18n/catalog-source-hashes.json', 'src/i18n/master-candidate-label.ts',
      'src/components/worldview/WorldviewAgentControls.tsx', 'src/components/worldview/WorldviewFieldCandidateReview.tsx',
      'src/components/worldview/WorldviewOriginPanel.tsx', 'src/components/worldview/WorldviewNaturalPanel.tsx'].includes(path))) {
    units.push('tests/regression/R-I18N-world-field-ui-cold.test.ts', 'tests/regression/R-I18N-world-field-ui-reasons.test.ts', 'tests/regression/R-I18N-world-field-ui-source-contract.test.ts', 'tests/regression/R-WORLDVIEW-FIELD-V2-ui.test.tsx',
      'tests/regression/R-RACE3-worldview-candidate-review.test.tsx', 'tests/regression/R-HARNESS32-worldview-panels-ui.test.tsx',
      'tests/regression/R-I18N-language-state.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/world-field-generation\/|(?:world-field-generation(?:-catalogs)?|world-field-labels)\.)/.test(path)
    || ['src/i18n/index.ts', 'src/i18n/catalog-source-hashes.json', 'src/i18n/master-candidate-label.ts',
      'src/lib/agent/core-input-guidance.ts', 'src/lib/agent/orchestrator.ts', 'src/lib/agent/skill-registry.ts',
      'src/lib/agent/world-field-template.ts', 'src/lib/agent/worldview-field-copilot.ts', 'src/lib/agent/worldview-field-v2-contract.ts',
      'src/lib/agent/worldview-expansion-runtime.ts', 'src/lib/agent/run/worldview-field-v2-durable.ts', 'src/lib/agent/run/master-worldview-v2.ts',
      'src/components/worldview/WorldviewAgentControls.tsx', 'tests/fixtures/i18n/world-field-instructions-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-world-field-instructions.test.ts', 'tests/regression/R-I18N-world-field-runtime.test.ts',
      'tests/regression/R-HARNESS32-worldview-field-agent.test.ts', 'tests/regression/R-WORLDVIEW-FIELD-V2.test.ts', 'tests/regression/R-WORLDVIEW-FIELD-V2-ui.test.tsx')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/(?:master-generation|registered-context)\/|master-generation(?:-catalogs)?\.|master-planner-messages\.|registered-context(?:-catalogs|-source)?\.)/.test(path)
    || ['src/lib/agent/orchestrator.ts', 'src/lib/agent/conversations.ts', 'src/lib/agent/read-sources.ts', 'src/lib/agent/tool-registry.ts', 'src/lib/agent/types.ts', 'src/i18n/catalog-source-hashes.json', 'tests/fixtures/i18n/master-planner-legacy-v1.json', 'tests/fixtures/i18n/master-planning-dialogue-legacy-v1.json', 'tests/fixtures/i18n/master-work-status-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-master-planner-language.test.ts', 'tests/regression/R-I18N-master-planner-host.test.ts', 'tests/regression/R-I18N-master-work-status.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => ['src/lib/ai/prompt-seeds-tools.ts', 'tests/fixtures/i18n/master-core-template-resources-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-master-core-templates.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/master-generation\/|master-generation(?:-catalogs)?\.|core-generation\.)/.test(path)
    || ['src/i18n/catalog-source-hashes.json', 'src/lib/agent/core-input-guidance.ts', 'src/lib/agent/character-copilot.ts', 'src/lib/agent/story-core-copilot.ts', 'src/lib/agent/orchestrator.ts', 'src/lib/agent/run/master-durable.ts', 'src/lib/agent/prompt-execution.ts', 'src/lib/agent/skill-registry.ts', 'src/lib/agent/context-policy.ts', 'src/lib/ai/adapters/character-adapter.ts', 'src/lib/character/character-dimensions.ts', 'src/lib/registry/field-registry.ts', 'tests/fixtures/i18n/core-runtime-legacy-v1.json', 'tests/fixtures/i18n/core-plan-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-core-host-language.test.ts', 'tests/regression/R-I18N-core-plan-language.test.ts', 'tests/regression/R-I18N-core-durable-language.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/master-ui\/|story-core-presentation\.|master-candidate-label\.)/.test(path)
    || ['src/i18n/catalog-source-hashes.json', 'src/components/worldview/StoryCorePanel.tsx', 'src/components/worldview/WorldviewReadBoundary.tsx', 'src/components/shared/AIFieldModeTabs.tsx', 'src/components/agent/ChatCopilotPanel.tsx', 'src/lib/agent/story-core-copilot.ts', 'src/lib/agent/field-generation-request-mode.ts', 'tests/fixtures/i18n/story-core-presentation-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-story-core-presentation.test.ts', 'tests/regression/R-I18N-story-core-ui.test.tsx', 'tests/regression/R-HARNESS31-story-core-panel-ui.test.tsx', 'tests/regression/R-HARNESS31-story-core-agent.test.ts', 'tests/regression/R-LOCAL-SAVE-story-core.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:prompts\/|domains\/(?:master-generation|registered-context|master-ui)\/|master-candidate-label\.|registered-context\.)/.test(path)
    || ['src/lib/agent/inspiration-copilot.ts', 'src/lib/agent/skill-registry.ts', 'src/lib/agent/core-input-guidance.ts', 'src/lib/agent/orchestrator.ts', 'src/lib/agent/run/master-durable.ts', 'src/lib/inspiration/preparation.ts', 'src/lib/inspiration/workspace.ts', 'src/lib/registry/context-sources.ts', 'src/lib/ai/inspiration-reverse.ts', 'src/lib/ai/prompt-seeds-preparation.ts', 'src/i18n/catalog-source-hashes.json', 'tests/helpers/inspiration-i18n-fixture.ts', 'tests/fixtures/i18n/inspiration-preparation-resources-v1.json', 'tests/fixtures/i18n/inspiration-preparation-runtime-legacy-v1.json', 'tests/fixtures/i18n/inspiration-fusion-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-inspiration-preparation-resources.test.ts', 'tests/regression/R-I18N-inspiration-generation.test.ts', 'tests/regression/R-I18N-inspiration-durable-language.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:prompts\/|domains\/master-generation\/|inspiration-request\.|builtin-prompts\.)/.test(path)
    || ['src/i18n/catalog-source-hashes.json', 'src/hooks/useInspirationPromptConfig.ts', 'src/hooks/useIncrementalInspiration.ts', 'src/lib/inspiration/prompt-selection-locale.ts', 'src/lib/agent/prompt-execution.ts', 'src/components/agent/useMasterCopilot.ts', 'src/components/project/InspirationPanel.tsx', 'tests/fixtures/i18n/inspiration-snapshot-legacy-v1.json', 'tests/fixtures/i18n/inspiration-ui-requests-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-inspiration-request-snapshot.test.ts', 'tests/regression/R-I18N-inspiration-config-language.test.tsx', 'tests/regression/R-I18N-inspiration-click-language.test.tsx', 'tests/regression/R-I18N-history-language-click.test.tsx', 'tests/regression/R-SFQA059-inspiration-prompt-config-ui.test.tsx', 'tests/regression/R-SFQA059060-inspiration-hook.test.tsx', 'tests/regression/R-HARNESS34-inspiration-panel-ui.test.tsx')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/inspiration-ui\/|inspiration-(?:ui|errors|presentation|export|request)\.)/.test(path)
    || /^src\/components\/project\/Inspiration(?:Panel|FusionReview|SingleResult|MultiWorldResult|Failure)\.tsx$/.test(path)
    || /^tests\/fixtures\/i18n\/inspiration-(?:direction|errors|export)-legacy-v1\.json$/.test(path)
    || ['src/i18n/catalog-source-hashes.json', 'src/hooks/useIncrementalInspiration.ts', 'src/lib/inspiration/direction-choice.ts', 'src/lib/inspiration/workspace.ts', 'src/stores/inspiration-workspace.ts'].includes(path))) {
    units.push('tests/regression/R-I18N-inspiration-presentation.test.ts', 'tests/regression/R-I18N-inspiration-ui.test.tsx', 'tests/regression/R-I18N-inspiration-ui-source-contract.test.ts', 'tests/regression/R-I18N-inspiration-click-language.test.tsx', 'tests/regression/R-HARNESS34-inspiration-panel-ui.test.tsx', 'tests/regression/R-CM1-inspiration-workspace.test.ts', 'tests/regression/R-CM1-inspiration-fusion-ui.test.tsx', 'tests/regression/R-SFQA059060-inspiration-writes.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/stream-ui\/|stream-(?:ui|legacy-status)\.|builtin-prompts\.)/.test(path)
    || ['src/i18n/catalog-source-hashes.json', 'src/components/shared/AIStreamOutput.tsx', 'src/components/scene/SceneVerifyPanel.tsx', 'src/lib/ai/builtin-prompt-signature.ts', 'src/stores/prompt.ts'].includes(path))) {
    units.push('tests/regression/R-I18N-stream-ui.test.tsx', 'tests/regression/R-I18N-inspiration-ui-source-contract.test.ts', 'tests/regression/R-I18N-prompt-localization.test.ts', 'tests/regression/R-AI-CANDIDATE-DRAFT-SAVE.test.tsx', 'tests/regression/R-AI-STREAM-CANDIDATE-FINALIZATION.test.tsx')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/(?:local-save|inline-editor|input-area)\/|local-save\.|author-save\.|inline-editor\.|input-area\.)/.test(path)
    || ['src/i18n/catalog-source-hashes.json', 'src/components/agent/CandidateSaveFeedback.tsx', 'src/components/longform/WorldSettingsLayout.tsx', 'src/components/shared/InlineEdit.tsx', 'src/components/shared/ResizableInputArea.tsx', 'src/lib/authoring/pending-edit-coordinator.ts', 'src/lib/authoring/save-errors.ts'].includes(path))) {
    units.push('tests/regression/R-I18N-author-save-ui.test.tsx', 'tests/regression/R-I18N-markdown-ui.test.tsx', 'tests/regression/R-I18N-shared-review-contract.test.ts')
    units.push('tests/regression/R-I18N-inline-editor-ui.test.tsx', 'tests/regression/R-INLINE-SAVE-RECOVERY.test.tsx', 'tests/regression/R-INLINE-READ-RECOVERY.test.tsx', 'tests/regression/R-INPUT-AREA-components.test.tsx')
    for (const suite of ['R-LOCAL-SAVE-candidates.test.tsx', 'R-LOCAL-SAVE-components.test.tsx', 'R-WEH0C-authoring-barrier.test.ts', 'R-STAB-pending-command-recovery.test.ts', 'R-050-work-info-save-feedback.test.tsx']) units.push(`tests/regression/${suite}`)
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/text-diff\/|text-diff\.)/.test(path)
    || path === 'src/i18n/catalog-source-hashes.json'
    || /^src\/components\/worldview\/(?:WorldviewTextDiff\.tsx|worldview-diff\.worker\.ts|worldview-text-diff\.css)$/.test(path)
    || path === 'src/lib/agent/worldview-text-diff-v2.ts')) {
    units.push('tests/regression/R-I18N-text-diff-ui.test.tsx', 'tests/regression/R-I18N-shared-review-contract.test.ts')
    for (const suite of ['R-WORLDVIEW-DIFF-review.test.tsx', 'R-WORLDVIEW-DIFF-V2-sync-compat.test.tsx', 'R-WORLDVIEW-DIFF-source.test.ts', 'R-WORLDVIEW-DIFF-V2.test.ts', 'R-WORLDVIEW-DIFF-performance.test.ts']) {
      units.push(`tests/regression/${suite}`)
    }
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/master-ui\/|master-(?:ui|ui-errors|message-presentation|budget-messages)\.)/.test(path)
    || ['src/components/agent/MasterMessageText.tsx', 'src/components/agent/ChatCopilotPanel.tsx', 'src/components/agent/useMasterCopilot.ts', 'tests/helpers/master-message-cases.ts', 'tests/fixtures/i18n/master-runtime-guards-legacy-v1.json', 'src/i18n/catalog-source-hashes.json'].includes(path))) {
    units.push('tests/regression/R-I18N-master-runtime.test.tsx', 'tests/regression/R-I18N-master-runtime-hook.test.tsx', 'tests/regression/R-I18N-master-message-presentation.test.ts', 'tests/regression/R-I18N-master-message-roundtrip.test.ts', 'tests/regression/R-I18N-master-system-message-hook.test.tsx', 'tests/regression/R-I18N-master-shell-source-contract.test.ts', 'tests/regression/R-AGENT1-chat-copilot-ui.test.tsx')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/(?:master-ui|prompt-library|prose-generation)\/|master-(?:ui|evidence)\.|prompt-(?:evidence|library-labels)\.)/.test(path)
    || ['src/components/agent/HarnessEvidencePanel.tsx', 'src/components/shared/PromptInfluenceInfo.tsx', 'src/lib/agent/harness-evidence.ts', 'src/lib/agent/prompt-execution.ts', 'src/lib/ai/adapters/prompt-guards.ts', 'src/lib/ai/adapters/chapter-adapter.ts', 'src/i18n/catalog-source-hashes.json', 'tests/fixtures/i18n/master-harness-evidence-legacy-v1.json', 'vite.config.ts'].includes(path))) {
    units.push('tests/regression/R-I18N-master-evidence.test.tsx', 'tests/regression/R-I18N-master-shell-source-contract.test.ts', 'tests/regression/R-WEH0G-harness-evidence-ui.test.tsx')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/master-ui\/|master-(?:ui|ui-errors|candidate-fields|message-presentation)\.|longform-next-request\.|domain-error\.)/.test(path)
    || /^src\/components\/agent\/(?:ChatCopilotPanel|CandidateDraftEditor|CreativeArtifactSummary|CopilotGenerationStatus|LegacySettingHistory|MasterFailure|CompanionPortrait|CompanionSettings)\.tsx$/.test(path)
    || ['src/components/agent/useMasterCopilot.ts', 'src/components/longform/LongformAgentProgress.tsx', 'src/lib/agent/longform-progress.ts', 'src/lib/agent/longform-next-request.ts', 'src/lib/agent/legacy-setting-history.ts', 'src/lib/agent/creative-run-preview.ts', 'src/lib/registry/field-registry.ts', 'src/lib/registry/project-tables.ts', 'src/i18n/catalog-source-hashes.json', 'src/i18n/author-save.ts', 'tests/fixtures/i18n/master-detail-legacy-v1.json', 'tests/fixtures/i18n/master-system-messages-legacy-v1.json', 'vite.config.ts'].includes(path))) {
    units.push('tests/regression/R-I18N-master-message-presentation.test.ts', 'tests/regression/R-I18N-master-message-roundtrip.test.ts', 'tests/regression/R-I18N-master-system-message-hook.test.tsx')
    units.push('tests/regression/R-I18N-master-details.test.tsx', 'tests/regression/R-I18N-master-shell-source-contract.test.ts', 'tests/regression/R-I18N-domain-error.test.ts', 'tests/regression/R-I18N-master-error-cause.test.tsx', 'tests/regression/R-INPUT-AREA-consumers.test.tsx', 'tests/regression/R-MDREADER-051-candidates.test.tsx', 'tests/regression/R-EDITOR7-save-and-history.test.tsx', 'tests/regression/R-LONGFORM-agent-experience.test.ts', 'tests/regression/R-LONGFORM-agent-post-adoption.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/(?:voice-errors|master-ui)\/|voice-errors\.|master-ui-errors\.)/.test(path)
    || /^src\/lib\/longform-voice\//.test(path)
    || ['src/components/agent/ChatCopilotPanel.tsx', 'src/components/agent/useCompanionVoice.ts', 'src/components/agent/CompanionSettings.tsx', 'src/components/character-interaction/useChatVoice.ts', 'src/stores/companion.ts', 'src/i18n/catalog.json', 'src/i18n/catalog-source-hashes.json', 'vite.config.ts'].includes(path))) {
    units.push('tests/regression/R-I18N-voice-locale.test.tsx', 'tests/regression/R-I18N-companion-settings.test.tsx', 'tests/regression/R-I18N-master-shell-source-contract.test.ts', 'tests/regression/R-LONGFORM-voice-session.test.ts', 'tests/regression/R-LONGFORM-voice-contract.test.ts', 'tests/regression/R-CHAT-07-voice-player.test.tsx')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/(?:history-errors|history-ui|history-analysis)\/|history-errors\.|history-analysis-errors\.|history-ui-failure\.|author-save\.)/.test(path)
    || /^src\/lib\/history\/.*\.ts$/.test(path)
    || /^src\/lib\/agent\/history-(?:(?:text|events|keyword-(?:suggestions|content|refine))-copilot|authoring-context)\.ts$/.test(path)
    || ['src/lib/types/history.ts', 'src/stores/historical.ts', 'src/stores/_factories.ts', 'src/lib/registry/adopt.ts', 'src/components/history/HistoryPanel.tsx', 'src/components/history/HistoryFailure.tsx', 'src/i18n/catalog-source-hashes.json', 'tests/fixtures/i18n/history-errors-legacy-v1.json', 'tests/fixtures/i18n/history-candidate-errors-legacy-v1.json', 'tests/helpers/history-candidate-error-cases.ts', 'tests/helpers/history-error-assertions.ts', 'tests/helpers/history-copilot-error-cases.ts', 'tests/fixtures/i18n/history-copilot-errors-legacy-v1.json', 'src/lib/agent/run/history-agent-durable.ts', 'src/components/agent/useMasterCopilot.ts', 'tests/helpers/history-protocol-error-cases.ts', 'tests/fixtures/i18n/history-protocol-errors-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-history-guard-errors.test.ts', 'tests/regression/R-I18N-history-read-recovery.test.ts', 'tests/regression/R-I18N-history-panel-ui.test.tsx', 'tests/regression/R-LOCAL-SAVE-history.test.ts', 'tests/regression/R-SFQA061-M1-history-author-singleton.test.ts', 'tests/regression/R-SFQA003-world-history-scope.test.ts', 'tests/regression/R-BUG061-relative-history-date.test.ts')
    units.push('tests/regression/R-I18N-history-copilot-errors.test.ts', 'tests/regression/R-I18N-history-text-transaction-errors.test.ts')
    units.push('tests/regression/R-I18N-master-error-cause.test.tsx')
    units.push('tests/regression/R-I18N-history-runtime-errors.test.ts', 'tests/regression/R-I18N-history-analysis-durable.test.ts', 'tests/regression/R-HARNESS73-history-agent-durable.test.ts', 'tests/regression/R-AUDIT6-history-ai-controller.test.tsx', 'tests/regression/R-SFQA125-history-retry.test.tsx')
    units.push('tests/regression/R-I18N-history-candidate-errors.test.ts', 'tests/regression/R-I18N-history-candidate-transaction-errors.test.ts', 'tests/regression/R-I18N-history-candidate-source-contract.test.ts', 'tests/regression/R-I18N-history-event-candidate-ui.test.tsx', 'tests/regression/R-I18N-history-keyword-candidate-ui.test.tsx', 'tests/regression/R-I18N-history-text-candidate-ui.test.tsx')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/(?:history-analysis|registered-context|prompt-library)\/|history-analysis(?:-source|-catalogs)?\.|registered-context\.|prompt-library-labels\.|prompts\/)/.test(path)
    || ['src/lib/history/agent-baseline.ts', 'src/lib/history/ai-plan.ts', 'src/lib/agent/run/history-agent-durable.ts', 'src/lib/registry/context-sources.ts', 'src/lib/registry/assemble-context.ts', 'src/components/history/useHistoryAI.ts', 'src/i18n/catalog-source-hashes.json', 'tests/fixtures/i18n/history-analysis-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-history-analysis-instructions.test.ts', 'tests/regression/R-I18N-history-analysis-durable.test.ts', 'tests/regression/R-I18N-history-analysis-template-ui.test.tsx', 'tests/regression/R-HARNESS73-history-agent-durable.test.ts', 'tests/regression/R-AUDIT6-history-ai-plan.test.ts', 'tests/regression/R-I18N-history-template-resources.test.ts', 'tests/regression/R-I18N-run-instruction-language.test.ts', 'tests/regression/R-I18N-history-agent-state.test.tsx', 'tests/regression/R-AUDIT6-history-ai-controller.test.tsx', 'tests/regression/R-SFQA125-history-retry.test.tsx')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/history-ui\/|history-(?:ui(?:-failure)?|agent-ui)\.)/.test(path)
    || /^src\/components\/history\/.*\.tsx?$/.test(path)
    || path === 'src/i18n/catalog-source-hashes.json' || path === 'src/lib/types/history.ts' || path === 'src/lib/history/ui-errors.ts')) {
    units.push('tests/regression/R-I18N-history-ui.test.tsx', 'tests/regression/R-I18N-inline-editor-ui.test.tsx', 'tests/regression/R-I18N-shared-review-contract.test.ts', 'tests/regression/R-I18N-history-text-buttons.test.tsx', 'tests/regression/R-I18N-history-text-candidate-ui.test.tsx', 'tests/regression/R-I18N-history-event-candidate-ui.test.tsx', 'tests/regression/R-I18N-history-keyword-candidate-ui.test.tsx', 'tests/regression/R-I18N-history-drafts-ui.test.tsx', 'tests/regression/R-I18N-history-agent-ui.test.tsx', 'tests/regression/R-I18N-history-agent-state.test.tsx', 'tests/regression/R-I18N-history-cards-ui.test.tsx', 'tests/regression/R-I18N-history-panel-ui.test.tsx', 'tests/regression/R-AUDIT6-history-ai-controller.test.tsx', 'tests/regression/R-SFQA125-history-retry.test.tsx', 'tests/regression/R-I18N-history-product-buttons.test.tsx')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/history-generation\/|history-generation(?:-catalogs)?\.)/.test(path)
    || /^src\/components\/history\/.*\.tsx?$/.test(path)
    || /^src\/lib\/agent\/history-(?:authoring-context|input-guidance|(?:text|events|keyword-(?:suggestions|content|refine))-copilot)\.ts$/.test(path)
    || ['src/i18n/catalog-source-hashes.json', 'src/components/agent/useMasterCopilot.ts', 'src/lib/agent/orchestrator.ts', 'src/lib/agent/prompt-execution.ts', 'src/lib/agent/run/master-durable.ts', 'src/lib/agent/run/master-worldview-v2.ts', 'src/lib/agent/run/contract.ts', 'src/lib/agent/run/ledger-portability.ts', 'src/lib/export/json-export.ts', 'tests/fixtures/i18n/history-replan-source-legacy-v1.json'].includes(path))) {
    units.push('tests/regression/R-I18N-history-host-language.test.ts', 'tests/regression/R-I18N-history-durable-language.test.ts', 'tests/regression/R-HARNESS24-bounded-replan.test.ts')
    units.push('tests/regression/R-I18N-history-language-click.test.tsx')
    units.push('tests/regression/R-I18N-history-text-buttons.test.tsx', 'tests/regression/R-I18N-history-product-buttons.test.tsx')
    units.push('tests/regression/R-I18N-history-click-contract.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/(?:history-generation|registered-context|prompt-execution)\/|history-generation(?:-catalogs)?\.|registered-context(?:-source)?\.|prompt-execution-text\.)/.test(path)
    || /^src\/lib\/agent\/history-(?:authoring-context|input-guidance|(?:text|events|keyword-(?:suggestions|content|refine))-copilot)\.ts$/.test(path)
    || ['src/i18n/catalog-source-hashes.json', 'src/lib/registry/assemble-context.ts', 'src/lib/registry/context-sources.ts', 'src/lib/registry/types.ts', 'src/lib/context-gateway/execution.ts', 'src/lib/agent/run/owner-scope.ts', 'src/lib/agent/prompt-execution.ts'].includes(path))) {
    units.push('tests/regression/R-I18N-world-history-integration.test.ts')
    units.push('tests/regression/R-I18N-history-generation-requests.test.ts')
    units.push('tests/regression/R-I18N-frozen-prompt-locale.test.ts')
    for (const name of ['world-history-analysis', 'world-history-master', 'world-run-owner']) {
      units.push(`tests/regression/R-BUG061-${name}.test.ts`)
    }
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/history-generation\/|history-generation(?:-catalogs)?\.)/.test(path)
    || /^src\/lib\/agent\/history-(?:authoring-context|input-guidance|(?:text|events|keyword-(?:suggestions|content|refine))-copilot)\.ts$/.test(path)
    || path === 'src/i18n/catalog-source-hashes.json' || path === 'tests/fixtures/i18n/history-generation-legacy-v1.json')) {
    units.push('tests/regression/R-I18N-history-generation-requests.test.ts')
    units.push(narrativeEvidence)
    units.push('tests/regression/R-I18N-history-template-resources.test.ts')
    units.push('tests/regression/R-I18N-frozen-prompt-envelope.test.ts')
    units.push('tests/regression/R-I18N-gateway-language.test.ts')
    units.push('tests/regression/R-WEH0F-prompt-execution.test.ts')
    units.push('tests/regression/R-WEH0F-prompt-durable-plan.test.ts')
    for (const name of ['history-text-copilot', 'history-events-copilot', 'history-event-refine-copilot', 'history-keyword-suggestions-copilot', 'history-keyword-content-copilot', 'history-keyword-refine-copilot', 'history-joint-text']) {
      units.push(`tests/regression/R-BUG061-${name}.test.ts`)
    }
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/prompt-execution\/|prompt-execution-text\.)/.test(path)
    || path === 'src/i18n/catalog-source-hashes.json' || path === 'src/lib/agent/prompt-execution.ts'
    || path === 'tests/fixtures/i18n/frozen-envelope-legacy-v1.json')) {
    units.push('tests/regression/R-I18N-frozen-prompt-locale.test.ts')
    units.push('tests/regression/R-I18N-history-generation-requests.test.ts')
    units.push('tests/regression/R-I18N-frozen-prompt-envelope.test.ts')
    units.push('tests/regression/R-WEH0F-prompt-execution.test.ts')
    units.push('tests/regression/R-WEH0F-prompt-durable-plan.test.ts')
    for (const name of ['history-text-copilot', 'history-events-copilot', 'history-event-refine-copilot', 'history-keyword-suggestions-copilot', 'history-keyword-content-copilot', 'history-keyword-refine-copilot', 'history-joint-text']) {
      units.push(`tests/regression/R-BUG061-${name}.test.ts`)
    }
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/prompt-library\/|(?:use-)?prompt-library(?:-labels)?\.|message-error\.)/.test(path)
    || /^src\/components\/settings\/prompt\/(?:PromptManagerPanel|PromptTemplateEditor|PromptTemplateList|PromptParametersEditor|PromptExamplesEditor)\.tsx$/.test(path))) {
    units.push('tests/regression/R-I18N-prompt-library-ui.test.tsx')
    units.push('tests/regression/R-HARNESS75-prompt-examples-authoring-draft.test.tsx')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/lib\/ai\/prompt-(?:engine|parameter-labels|template-exchange)\.ts$/.test(path)
    || path === 'src/lib/types/prompt.ts' || path === 'src/lib/agent/prompt-execution.ts' || /^src\/i18n\/prompt-contract\./.test(path))) {
    units.push('tests/regression/R-I18N-prompt-parameter-labels.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:domains\/prompt-library\/|(?:use-)?prompt-library\.|prompt-(?:failure|ui-error)\.)/.test(path)
    || /^src\/components\/shared\/Prompt(?:RunPanel|Failure)\.tsx$/.test(path)
    || path === 'src/components/settings/prompt/PromptParametersEditor.tsx'
    || path === 'src/components/node-authoring/PromptControlEditor.tsx'
    || path === 'src/hooks/useInspirationPromptConfig.ts' || path === 'src/lib/inspiration/prompt-config.ts'
    || path === 'src/lib/ai/prompt-parameter-labels.ts')) {
    units.push('tests/regression/R-I18N-prompt-parameter-ui.test.tsx')
    units.push('tests/regression/R-I18N-prompt-parameter-labels.test.ts')
    units.push('tests/regression/R-I18N-prompt-library-ui.test.tsx')
    units.push('tests/regression/R-I18N-prompt-localization-ui.test.tsx')
    units.push('tests/regression/R-SFQA059-inspiration-prompt-config-ui.test.tsx')
    units.push('tests/regression/R-SFQA106108-prompt-library.test.tsx')
    units.push('tests/regression/R-CM1-inspiration-workspace.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.some(path => /^src\/i18n\/(?:workflows\/|domains\/workflow-ui\/|(?:use-)?workflow-ui\.|builtin-workflows\.|workflow-contract\.|content-signature\.)/.test(path)
    || /^src\/lib\/ai\/(?:workflow-seeds\.|builtin-workflow-)/.test(path)
    || /^src\/components\/settings\/prompt\/(?:PromptWorkflowsPanel|Workflow(?:Editor|Canvas|ExecutionGraph|Runner|StepCard|Failure))\.tsx$/.test(path)
    || path === 'src/components/settings/prompt/workflow-helpers.ts'
    || path === 'src/lib/node-authoring/legacy-workflow-migration.ts'
    || ['src/stores/workflow.ts', 'src/lib/types/workflow.ts', 'src/lib/workflow/graph.ts', 'src/lib/workflow/import-export.ts'].includes(path))) {
    units.push('tests/regression/R-I18N-workflow-ui.test.tsx')
    units.push('tests/regression/R-I18N-workflow-identities.test.ts')
    units.push('tests/regression/R-I18N-workflow-localization-ui.test.tsx')
    units.push('tests/regression/R-FLOW1-workflow-persistence.test.ts')
    units.push('tests/regression/R-FLOW-legacy-consolidation.test.ts')
    typeConfigs.push('tsconfig.json')
  }
  if (paths.includes(databaseSchema)) {
    typeConfigs.push('tsconfig.json')
    units.push('tests/registry/project-tables.test.ts')
  }
  if (paths.some(path => ['vitest.config.ts', 'tests/setup.ts'].includes(path))) units.push('tests/registry/project-tables.test.ts')
  if (paths.some(path => ['vite.config.ts', 'vite.adventure-player.config.ts'].includes(path))) scripts.add('build')
  if (!units.includes(narrativeEvidence) && paths.some(path => narrativeEvidenceInputs.has(path))) units.push(narrativeEvidence)
  const governance = paths.some(path => ['AGENTS.md', 'CLAUDE.md', 'docs/CONTEXT-ROUTING.md', 'scripts/check-agent-context.mjs'].includes(path))
  const sharedTestInputs = paths.filter(path => /^tests\/(?:helpers|fixtures)\//.test(path))
  const related = [...source, ...sharedTestInputs]
  const docs = paths.some(path => path.startsWith('website-docs/'))
  const sourceCompiler = paths.some(path => /\.[cm]?[jt]sx?$/.test(path) && sourceArea(path) === 'product-source')
  return { units, related, governance, nodeTests: [...nodeTests], scripts: [...scripts], typeConfigs: [...new Set(typeConfigs)],
    workflowFiles: present.filter(path => workflow.test(path)), js: present.filter(path => tooling.test(path)),
    shell: present.filter(path => /^(scripts|tools)\/.*\.sh$/.test(path)),
    python: present.filter(path => /^(scripts|tools)\/.*\.py$/.test(path)),
    docs,
    npm: Boolean(docs || sourceCompiler || related.length || units.length || scripts.size || typeConfigs.length || [...nodeTests].some(path => path !== routingTest)) }
}

// Below this size one runner avoids another dependency install and artifact transfer.
/** @param {string[]} files */
export function partitionUnits(files) {
  const selected = [...new Set(files)].sort()
  const count = Math.max(1, Math.min(4, Math.ceil(selected.length / 96)))
  /** @type {string[][]} */
  const groups = Array.from({ length: count }, () => [])
  selected.forEach((file, i) => groups[i % count].push(file))
  return groups
}

/** @param {string} file @param {string} index @param {string} head */
export function readUnitShard(file, index, head) {
  const plan = JSON.parse(readFileSync(file, 'utf8'))
  if (plan.head !== head || !Array.isArray(plan.groups) || plan.groups.length < 2 || plan.groups.length > 4
      || !/^[0-3]$/.test(index) || !Array.isArray(plan.groups[Number(index)])) {
    throw new Error('Missing or mismatched scoped test shard')
  }
  /** @type {Set<string>} */
  const seen = new Set()
  for (const group of plan.groups) {
    if (!Array.isArray(group) || !group.length) throw new Error('Empty scoped test shard')
    for (const path of group) {
      if (typeof path !== 'string' || !unit.test(path) || posix.normalize(path) !== path || manualMedia.has(path)
          || !existsSync(path) || seen.has(path)) throw new Error('Invalid scoped test path: ' + path)
      seen.add(path)
    }
  }
  return plan.groups[Number(index)]
}

// These suites replay complete governed Builds with bounded recovery/production
// cases. Give each its own process, then continue every other selected file.
const editAdmissionSuite = 'tests/regression/R-SFQA004-product-entry-admission.test.tsx'
const soundLocalRepairSuite = 'tests/regression/R-AVG-04B-sound-local-repair-flow.test.ts'
// The six-locale panel verifies a real durable write and a subsequent UI refresh.
// Keep its original assertion deadline without competing with other files.
const codexPanelSuite = 'tests/regression/R-I18N-codex-panel-ui.test.tsx'

/** @param {string[]} files */
export function runnerBatches(files) {
  const isolated = [editAdmissionSuite, soundLocalRepairSuite, codexPanelSuite]
  const batches = isolated.filter(file => files.includes(file)).map(file => [file])
  const others = files.filter(file => !isolated.includes(file))
  return others.length ? [...batches, others] : batches
}

/** @param {string[]} files @param {string[]} [options] @param {typeof run} [execute] */
export function runUnits(files, options = [], execute = run) {
  const failures = []
  for (const batch of runnerBatches(files)) {
    try {
      execute('node_modules/.bin/vitest', [...ordinaryVitest, ...options, ...batch])
    } catch (error) {
      failures.push(error)
    }
  }
  if (failures.length) throw new AggregateError(failures, 'Selected unit tests failed')
}

/** @param {Set<string>} units */
function runOrShareUnits(units) {
  const { GITHUB_OUTPUT, RUNNER_TEMP } = process.env
  if (!GITHUB_OUTPUT || !RUNNER_TEMP) throw new Error('GitHub output and temporary directory required')
  const groups = partitionUnits([...units])
  if (groups.length === 1) {
    runUnits(groups[0])
    appendFileSync(GITHUB_OUTPUT, 'shards=[]\n')
    return
  }
  const head = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
  writeFileSync(join(RUNNER_TEMP, 'changed-files-plan.json'), JSON.stringify({ head, groups }))
  appendFileSync(GITHUB_OUTPUT, 'shards=' + JSON.stringify(groups.map((_, i) => i)) + '\n')
  console.log('Selected Vitest files by runner:', groups.map(group => group.length))
}

async function main() {
  const [base, option, index] = process.argv.slice(2)
  if (base === '--run-shard' && option && index !== undefined) {
    const head = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
    runUnits(readUnitShard(option, index, head), ['--maxWorkers=2'])
    return
  }
  if (!base || base.startsWith('-') || index !== undefined || (option && !['--install', '--ci'].includes(option))) {
    throw new Error('Usage: check-merge-scope.mjs BASE [--install|--ci] or --run-shard PLAN INDEX')
  }
  // Resolve an immutable base and compare it with the checked-out merge tree.
  const sha = execFileSync('git', ['rev-parse', '--verify', base + '^{commit}'], { encoding: 'utf8' }).trim()
  run('git', ['-c', 'core.whitespace=trailing-space,space-before-tab,cr-at-eol', 'diff', '--check', sha, 'HEAD'])
  const paths = names(['diff', '--no-renames', '--name-only', '-z', sha, 'HEAD'])
  const checks = plan(paths)
  console.log('Changed paths:', JSON.stringify(paths))
  // Pure Node: every PR, including docs-only changes, checks all locale resources.
  run('node', ['scripts/i18n/check-resources.mjs'])
  if (checks.npm && (option === '--install' || option === '--ci')) run('npm', ['ci', '--no-audit', '--no-fund'])
  // Check every merge-tree addition, even on PRs with no UI changes.
  run('node', ['scripts/i18n/check-changed-source.mjs', sha])
  if (checks.npm) {
    // Keep full discovery and integrity checks, and compare the actual application
    // and player bundles to the master table. Discovery also indexes non-product files.
    if (!checks.scripts.includes('check:i18n:documents')) run('node', ['scripts/i18n/project-documents.mjs', '--check'])
    run('node', ['scripts/i18n/translation-table.mjs', '--check-catalogs', '--base', sha])
    run('node', ['scripts/i18n/project-source-projection.mjs', '--check'])
  }
  if (checks.workflowFiles.length) run('ruby', ['-rpsych', '-e', 'ARGV.each { |f| Psych.parse_file(f) }', ...checks.workflowFiles])
  for (const file of checks.js) run('node', ['--check', file])
  for (const file of checks.shell) run('bash', ['-n', file])
  if (checks.python.length) run('python3', ['-c', 'import ast, pathlib, sys; [ast.parse(pathlib.Path(p).read_bytes(), p) for p in sys.argv[1:]]', ...checks.python])
  if (checks.governance) run('node', ['scripts/check-agent-context.mjs'])
  if (checks.docs) {
    run('node', ['website-docs/.vitepress/check-i18n.mjs'])
    run('npm', ['run', 'docs:build'])
    run('node', ['website-docs/.vitepress/check-links.mjs'])
  }
  for (const script of checks.scripts) run('npm', ['run', script])
  if (checks.nodeTests.length) run('node', ['--test', ...checks.nodeTests])
  const units = new Set(checks.units)
  if (checks.related.length) {
    const { default: ts } = await import('typescript')
    const tests = names(['ls-files', '-z', '--', 'src', 'tests']).filter(path => unit.test(path) && existsSync(path))
    const { unchangedFunctions, onlyUnchangedImports, inertModule } = await import('./affected-exports.mjs')
    const { additiveStoreChange, usesOnlyExistingStores } = await import('./additive-store-consumers.mjs')
    /** @type {ReturnType<typeof additiveStoreChange>} */
    let additiveSchema
    const changedModules = new Set(paths.map(moduleName))
    const priorPaths = new Set(names(['ls-tree', '-rz', '--name-only', sha, '--', 'src', 'tests']))
    /** @type {Map<string, Set<string>>} */
    const stable = new Map()
    for (const file of checks.related.filter(f => app.test(f) && priorPaths.has(f) && existsSync(f))) {
      const before = gitText(['show', sha + ':' + file])
      const after = readFileSync(file, 'utf8')
      if (file === databaseSchema) additiveSchema = additiveStoreChange(before, after)
      stable.set(file, unchangedFunctions(file, before, after,
        specifier => changedModules.has(importedModule(file, specifier) ?? ''),
        specifier => {
          const name = importedModule(file, specifier)
          if (!name || changedModules.has(name)) return false
          const path = [name + '.ts', name + '.tsx', name + '/index.ts'].find(p => priorPaths.has(p) && existsSync(p))
          return Boolean(path && inertModule(path, readFileSync(path, 'utf8')))
        }))
    }
    let contents = ''
    const matches = directTests(checks.related, tests, test => {
      contents = readFileSync(test, 'utf8')
      return ts.preProcessFile(contents, true, true).importedFiles.map(file => file.fileName)
    }, (test, specifier, source) => {
      if (source === databaseSchema && additiveSchema && usesOnlyExistingStores(test, contents, specifier, additiveSchema)) return false
      return !onlyUnchangedImports(test, contents, specifier, stable.get(source) ?? new Set())
    })
    for (const file of matches) units.add(file)
    if (!units.size && checks.related.some(path => app.test(path))) checks.typeConfigs.push('tsconfig.json')
  }
  for (const config of new Set(checks.typeConfigs)) run('node_modules/.bin/tsc', ['--noEmit', '-p', config])
  if (option === '--ci') runOrShareUnits(units)
  else runUnits([...units])
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
