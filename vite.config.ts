import { defineConfig, type Plugin, type ViteDevServer, type PreviewServer } from 'vite'
import { readFile } from 'node:fs/promises'
import { build as bundleScript } from 'esbuild'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { localCodexPlugin } from './scripts/local-codex/bridge.mjs'
import { localTtsPlugin } from './scripts/ttrpg-local-tts/product-bridge.mjs'
import { localAccountPlugin } from './scripts/local-account/bridge.mjs'
import { execSync } from 'node:child_process'
import { providerProxies } from './scripts/distribution/proxies.mjs'
import { promptResourceChunksPlugin, promptResourceChunkName } from './scripts/i18n/prompt-resource-chunks.mjs'

/** Install before the local account wrapper transforms the app's module tag. */
function entryFailureFallback(): Plugin {
  let code: string | undefined
  return {
    name: 'storyforge-entry-fallback',
    transformIndexHtml: {
      order: 'post',
      async handler(html, context) {
        if (context.path !== '/index.html') return
        const entry = context.chunk?.fileName ?? 'src/entry.ts'
        if (!code) {
          const result = await bundleScript({
            entryPoints: ['src/entry-fallback.ts'], bundle: true, write: false, minify: true,
            format: 'iife', target: 'es2020', define: { 'import.meta.env.DEV': String(!!context.server) },
          })
          code = result.outputFiles[0].text
        }
        const guarded = html.replace(/<script type="module"[^>]* src="([^"]+)"><\/script>/g, (tag, src: string) => {
          if (!src.split('?')[0].endsWith('/' + entry)) return tag
          return `<script>${code}</script>\n${tag.replace('<script ', '<script data-storyforge-entry ')}`
        })
        if (context.bundle && guarded === html) throw new Error('STORYFORGE_ENTRY_SCRIPT_MISSING')
        return guarded
      },
    },
  }
}

/** The install metadata shares one app identity. Only the build process reads the master table. */
function localizedAppManifests(): Plugin {
  return {
    name: 'storyforge-localized-manifests',
    apply: 'build',
    generateBundle: {
      order: 'post',
      async handler(_, bundle) {
        const base = bundle['manifest.webmanifest']
        if (base?.type !== 'asset' || typeof base.source !== 'string') throw new Error('I18N_PWA_MANIFEST_MISSING')
        const shared = JSON.parse(base.source)
        const tablePath = new URL('./i18n/translations.json', import.meta.url)
        const { columns, rows } = JSON.parse(await readFile(tablePath, 'utf8')) as { columns: string[]; rows: unknown[][] }
        const localized = (group: string, key: string) => {
          const row = rows.find(row => row[0] === group && row[1] === key)
          if (!row) throw new Error('I18N_PWA_SOURCE_MISSING ' + key)
          return (index: number) => {
            const value = row[index]
            if (typeof value !== 'string' || !value.trim() || (columns[index] !== 'zh-CN' && /\p{Script=Han}/u.test(value))) {
              throw new Error('I18N_PWA_TRANSLATION_MISSING ' + columns[index] + key)
            }
            return value
          }
        }
        const name = localized('domain:project-source', '/source_306512f15b2469eb104c9699')
        const description = localized('domain:project-source', '/source_97dd33231926e2b8f1c53eb4')
        const brand = localized('core', '/nav/brandTagline')
        for (const [offset, lang] of columns.slice(2).entries()) {
          const index = offset + 2
          this.emitFile({
            type: 'asset', fileName: 'manifest.' + lang + '.webmanifest',
            source: JSON.stringify({
              ...shared, lang, name: name(index), description: description(index),
              short_name: lang === 'zh-CN' ? brand(index) : shared.short_name,
            }),
          })
        }
      },
    },
  }
}
import { storyForgeMcpPlugin } from './scripts/storyforge-mcp/vite-plugin.mjs'
import { adventurePlayerTemplateDevPlugin } from './scripts/adventure-player-template-dev.mjs'

function resolveBuildSha(): string {
  const envSha = process.env.STORYFORGE_ANDROID_SOURCE_SHA || process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA
  if (envSha) return envSha.slice(0, 7)
  try {
    return execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return 'local'
  }
}

// Actual static replay dependency groups: mechanics -> state -> open -> adapters.
// Keep adapters separate from their prerequisites to avoid circular chunk loading.
const TTRPG_REPLAY_CHUNK_MODULES = {
  // Both the table registry and runtime replay import this dependency-free parser.
  accounting: ['runtime-media-attempt-accounting'],
  // Model request contracts and the stale-read guard share only localized errors outside replay.
  'model-contracts': ['director-model', 'open-model-purpose-contract', 'open-read-conflict'],
  mechanics: [
    'ability-ledger', 'action-economy', 'action-feedback', 'action-requirement',
    'advancement', 'dice', 'world-time', 'open-narrative-envelope', 'resolution', 'rule-pack',
    // Effect application only uses these mechanics and shared copy, never replay state.
    'character-sheet', 'effect-plan', 'item-ledger', 'effect-runtime',
  ],
  state: [
    'campaign', 'campaign-v2',
    'content-version',
    'frozen-facts', 'frozen-content-cache', 'media-contract',
    'open-authorization', 'open-chaos', 'open-content-authoring', 'open-content-common',
    'open-content-predicates', 'open-content-references', 'open-content-situations', 'open-content-templates',
    'open-contract', 'open-contract-parse', 'context-trigger-contract', 'open-context-policy', 'open-memory-contract', 'open-memory-receipt', 'open-model-memory-contract', 'open-brief-contract', 'open-memory-event-digest', 'open-memory-prefix-proof', 'open-private-choice-contract', 'open-coordination',
    'open-fact-authority', 'open-fact-ledger', 'open-fact-runtime-references', 'open-gates', 'open-intent', 'open-intent-method', 'open-intent-clarification-contract', 'open-rule-request-contract',
    'open-knowledge', 'open-knowledge-share', 'open-identity-knowledge-contract', 'open-kp-binding', 'open-kp-narration',
    'open-kp-receipt', 'open-model-calls', 'open-model-purpose', 'open-oracle-contract',
    'open-interaction', 'oracle', 'participants', 'predicate', 'pressure-runtime',
    'private-guidance-model', 'rule-action-mechanical',
    'rule-pack-v2', 'run-format', 'runtime-state', 'session-facts',
    'situation-engine', 'open-session-situation-contract', 'open-session-situation-catalog',
    'character-mechanical-initialization', 'open-public-situation-authorization-contract', 'open-public-situation-request',
    'open-entity-contract', 'open-entity-model-contract', 'open-entity-model-origin-contract', 'open-entity-mechanics', 'open-entity-catalog', 'open-entity-window', 'open-runtime-entity-references', 'open-common-oracle-request', 'open-common-oracle-archive-contract', 'open-oracle-runtime-delivery',
    'open-voice-completion-contract', 'open-voice-timeline-contract',
  ],
  open: [
    'open-audio-runtime', 'open-audio-scope', 'open-audio-contract', 'open-voice-script-contract', 'open-voice-request-contract',
    'open-audio-receipt', 'open-generated-audio-contract',
    'open-voice-confirmed-reading-contract', 'open-voice-reading-contract', 'open-identity-knowledge',
    'open-branch-contract', 'open-release-continuation-contract', 'open-release-compatibility', 'open-release-continuation-proof', 'open-release-continuation-start', 'open-branch-recovery', 'open-companion-preauthorization', 'open-handoff', 'open-hosting-delegation',
    'open-gate-recovery', 'open-knowledge-discovery', 'open-discovery-effect-templates', 'open-operation', 'open-oracle-review', 'open-pressure-cycle',
    'open-pressure-effect', 'open-table-conversation', 'open-table-conversation-reducer', 'open-turn-settlement', 'open-manual-action', 'open-manual-catalog', 'open-private-choice', 'open-table-risk', 'open-rule-plan', 'open-runtime-contract', 'open-situation-cycle',
    'open-situation-runtime', 'open-stage-opening-contract', 'open-stage-opening-plan', 'open-stage-close', 'open-terminal-gates', 'open-memory-proof', 'open-memory-reducer',
    'open-effect-binding', 'open-entity-admission', 'open-entity-operation-basis', 'open-entity-journal',
  ],
  adapters: [
    'open-branch-reducer', 'open-gate-recovery-reducer', 'open-fact-reducer', 'open-knowledge-settlement', 'open-knowledge-share-reducer', 'open-identity-knowledge-reducer',
    'open-kp-reducer', 'open-private-choice-reducer', 'open-model-call-reducer', 'open-operation-reducer', 'open-oracle-reducer',
    'open-oracle-review-reducer', 'open-pressure-effect-reducer', 'open-pressure-reducer', 'open-situation-cycle-reducer',
    'open-situation-work-reducer', 'open-stage-opening-reducer', 'open-stage-close-reducer', 'open-terminal-gates-reducer', 'runtime',
    'runtime-branch', 'runtime-event-reducer', 'open-session-situation-reducer',
    'open-entity-reducer',
    'open-audio-reducer', 'open-voice-request-reducer', 'open-audio-media',
  ],
} as const

function manualChunkFor(moduleId: string): string | undefined {
  const id = moduleId.replaceAll('\\', '/')
  const promptResourceChunk = promptResourceChunkName(id)
  if (promptResourceChunk) return promptResourceChunk

  // Preserve the synchronous editor text contract while keeping large localized
  // dictionaries outside the shared Skill registry and review chunks.
  const authoringLocale = /\/src\/i18n\/domains\/(editor-ui|short-novel)\/([^/]+)\.json$/.exec(id)
  if (authoringLocale) return `i18n-${authoringLocale[1]}-${authoringLocale[2]}`

  // This schema catalog is shared by browser and desktop MCP; isolate it from
  // the lazy application entry without changing tool discovery or validation.
  if (id.endsWith('/scripts/storyforge-mcp/catalog.mjs')) return 'mcp-tool-catalog'
  if (/\/src\/lib\/storyforge-mcp\/application\/(?:approval-identity|present-approvals)\.ts$/.test(id)) return 'mcp-approval-projections'
  // Keep approval presentation and routes synchronous within the lazy MCP
  // application. Recovery's shared dependencies retain their natural chunks.
  const mcpReview = /\/src\/lib\/storyforge-mcp\/application\/review\/([^/]+)\.ts$/.exec(id)?.[1]
  if (mcpReview) {
    return /^(?:game-media|game-sessions|games|runtime)$/.test(mcpReview) ? 'mcp-interactive-review' : 'mcp-authoring-review'
  }
  const mcpRoute = /\/src\/lib\/storyforge-mcp\/application\/routes\/([^/]+)\.ts$/.exec(id)?.[1]
  if (mcpRoute) {
    if (/^(?:adventure|avg|chat(?:-authoring)?|open-world(?:-creator)?|tabletop(?:-authoring)?|town)$/.test(mcpRoute)) return 'mcp-interactive-routes'
    if (/^(?:connection|document|live|product|projects)$/.test(mcpRoute)) return 'mcp-workspace-routes'
    return 'mcp-authoring-routes'
  }
  // pnpm resolves a package through `.pnpm/.../node_modules/<package>` and
  // therefore produces more than one `node_modules` segment. The actual
  // package identity is always after the final segment; using the first one
  // silently disabled all vendor rules and pushed React/editor code back into
  // route chunks.
  const packagePath = id.split('/node_modules/').at(-1)

  if (packagePath) {
    if (/^(?:react|react-dom|scheduler|react-router)(?:\/|$)/.test(packagePath)) {
      return 'vendor-react'
    }
    if (packagePath.startsWith('@tiptap/')) return 'vendor-editor'
    if (packagePath.startsWith('dexie/')) return 'vendor-db'
    if (packagePath.startsWith('d3-hierarchy/')) return 'vendor-d3'
    if (packagePath.startsWith('lucide-react/')) return 'vendor-icons'
    if (packagePath.startsWith('zustand/')) return 'vendor-zustand'
    if (packagePath.startsWith('zod/')) return 'vendor-schema'
    if (packagePath.startsWith('@noble/hashes/') || packagePath.startsWith('hash-wasm/')) return 'narrative-json-codec'
  }

  // Keep view-only leaf panels in small synchronous chunks. They depend on
  // React, display helpers and passive contracts, without owning runtime state
  // or adoption. No loading state or business boundary changes are introduced.
  // Isolate the larger localized panels and validation messages so the shared
  // authoring and player entries stay within their existing bundle budgets.
  if (/\/src\/i18n\/domains\/(?:community-sharing|work-info)\/[^/]+\.json$/.test(id)) return 'i18n-work-and-sharing'
  if (/\/src\/lib\/open-world\/(?:modules|runtime-package|product-config|mainline-recognition-runtime-contract)\.ts$/.test(id)) return 'open-world-module-contracts'
  if (/\/src\/components\/text-game\/TextOpenWorld(?:InventoryPanel|CharacterPanel|CombatPanel)\.tsx$/.test(id)) return 'open-world-character-ui'
  if (id.endsWith('/src/components/text-game/TextOpenWorldCraftingEconomyPanel.tsx')) return 'open-world-crafting-ui'
  if (/\/src\/components\/ttrpg\/(?:TtrpgNarrationListeningSettings|TtrpgOpenVoiceAuditionPlayer|TtrpgOpenAudioPlayer)\.tsx$/.test(id)) return 'ttrpg-listening-ui'
  // These leaves do not import the table or open stores. The audio controller
  // has no runtime imports; the fact parser uses the existing state-contract
  // chunk. Their calls and table initialization stay synchronous and unchanged.
  if (/\/src\/lib\/ttrpg\/(?:open-audio-transition-playback|open-fact-desk-contract)\.ts$/.test(id)) return 'ttrpg-table-leaves'
  // These synchronous narrative validators form a passive, acyclic closure
  // without DB, stores or React. Keep their growing fixed diagnostics outside
  // the shared context/store chunk without changing any parser call.
  if (/\/src\/lib\/character-interaction\/narrative-(?:inquiry|player-pause|scene-transition|commitments)\.ts$/.test(id)) return 'character-chat-narrative-protocols'

  // The streaming JSON codec and its hash backends are a leaf closure: no
  // store/adoption/runtime imports. Preserve synchronous codec calls and the
  // existing explicit WASM initialization instead of loading inside a DB write.
  if (/\/src\/lib\/(?:narrative-domain\/(?:json|sha256|codec)|context-gateway\/resource-uid|types\/(?:narrative-domain|narrative-ir))\.ts$/.test(id)) return 'narrative-json-codec'
  if (/\/src\/i18n\/(?:catalog-source-contract|content-signature|catalog-sha256\.browser)\.mjs$/.test(id)) return 'narrative-json-codec'
  // The new source-table reader is a passive leaf. Keep its loader/manifest
  // outside the large AI context cycle, while its message data remains lazy.
  if (/\/src\/i18n\/project-copy(?:-host|-player-host)?\.ts$/.test(id)
    || id.endsWith('/src/i18n/project-copy-core.mjs')
    || /\/src\/i18n\/project-copy(?:-player)?\/catalog\.json$/.test(id)) return 'i18n-project-copy'
  // Immutable world input codebooks are leaves with type-only imports. Cache
  // History authority parsers are also type-only leaves. Cache all of them
  // separately from the store/adoption context closure, keeping every
  // synchronous export and the same default script-chunk size budget.
  if (/\/src\/lib\/types\/(?:codex|world-rules|history)\.ts$/.test(id)) return 'world-input-contracts'
  // Provider catalogs and error classes are also dependency-free leaves. Keep
  // their synchronous exports separate without moving transport or credentials.
  if (id.endsWith('/src/lib/types/ai.ts')) return 'ai-provider-contracts'
  // The persisted Prompt module-key catalog and retirement predicate are also
  // dependency-free; keep their synchronous exports under the original budget.
  if (id.endsWith('/src/lib/types/prompt.ts')) return 'prompt-module-contracts'
  // Runtime codebooks depend only on the product identity leaf. Keep this
  // closed pair together, without pulling stores or lifecycle writers apart.
  if (/\/src\/lib\/types\/(?:product-runtime|product-identity)\.ts$/.test(id)) return 'product-runtime-contracts'
  if (id.endsWith('/src/lib/ai/context-builder.ts')) return 'ai-context'
  // This passive grammar has no application imports. Cache it independently
  // rather than growing the shared context/store bundle with five word lists.
  if (id.endsWith('/src/lib/consistency/acquisition-text.ts')) return 'consistency-text'
  // The narrative presenter reads an already verified value and has no app state.
  if (id.endsWith('/src/lib/world-engine/narrative-context-text.ts')) return 'narrative-context-text'
  if (/\/src\/lib\/(?:fact-ledger\/facts-context-text|memory\/consistency-dossier-text)\.ts$/.test(id)) return 'facts-context-text'
  if (/\/src\/lib\/(?:narrative\/context-text|retrieval\/(?:summary-context-text|index-errors)|foreshadow\/context|storyline\/progress-context-text|types\/story-arc)\.ts$/.test(id)) return 'narrative-source-text'
  if (id.endsWith('/src/lib/context-gateway/context-text.ts')) return 'context-gateway-text'
  // These author-record projections have no DB, model or application state.
  if (id.endsWith('/src/lib/ai/world-foundation-context-text.ts')) return 'world-foundation-context-text'
  if (/\/src\/lib\/ai\/world-(?:rules|group)-context-text\.ts$/.test(id)) return 'world-rules-context-text'
  if (id.endsWith('/src/lib/ai/world-generation-request-text.ts')) return 'world-generation-request-text'
  if (/\/src\/i18n\/world-generation(?:-source)?\.ts$/.test(id)
    || /\/src\/i18n\/domains\/world-generation\/[^/]+\.json$/.test(id)) return 'world-generation-domain'
  if (id.endsWith('/src/i18n/world-group.ts')
    || /\/src\/i18n\/domains\/world-group\/[^/]+\.json$/.test(id)) return 'world-group-ui'
  // Store safety messages must not pull the whole editor dictionary into callers.
  if (id.endsWith('/src/i18n/world-group-safety.ts')
    || /\/src\/i18n\/domains\/world-group-safety\/[^/]+\.json$/.test(id)) return 'world-group-safety'
  if (id.endsWith('/src/i18n/world-engine.ts')
    || /\/src\/i18n\/domains\/world-engine\/[^/]+\.json$/.test(id)) return 'world-engine-ui'
  // Scope/Work service failures must not import the administration UI dictionary.
  if (id.endsWith('/src/i18n/workspace-safety.ts')
    || /\/src\/i18n\/domains\/workspace-safety\/[^/]+\.json$/.test(id)) return 'workspace-safety'
  if (id.endsWith('/src/i18n/work-kind.ts')
    || /\/src\/i18n\/domains\/work-kind\/[^/]+\.json$/.test(id)) return 'work-kind-text'
  if (id.endsWith('/src/i18n/local-save.ts')
    || /\/src\/i18n\/domains\/local-save\/[^/]+\.json$/.test(id)) return 'local-save-text'
  if (/\/src\/i18n\/inspiration-(?:ui|errors|presentation)\.ts$/.test(id)
    || /\/src\/i18n\/domains\/inspiration-ui\/[^/]+\.json$/.test(id)) return 'inspiration-ui-domain'
  if (id.endsWith('/src/i18n/stream-ui.ts')
    || /\/src\/i18n\/domains\/stream-ui\/[^/]+\.json$/.test(id)) return 'stream-ui-domain'
  // These presenters and error identities are passive leaves. Keep their
  // dictionaries out of the store/context closure; their base class belongs
  // to the pure core below so neither leaf imports an initializing store.
  if (/\/src\/i18n\/(?:master-ui|master-ui-errors|master-candidate-fields|master-message-presentation|master-evidence|longform-next-request)\.ts$/.test(id)
    || id.endsWith('/src/lib/agent/harness-evidence.ts')
    || id.endsWith('/src/lib/agent/longform-next-request.ts')
    || /\/src\/i18n\/domains\/master-ui\/[^/]+\.json$/.test(id)) return 'master-ui-domain'
  if (id.endsWith('/src/i18n/voice-errors.ts')
    || /\/src\/i18n\/domains\/voice-errors\/[^/]+\.json$/.test(id)) return 'voice-error-domain'
  if (/\/src\/i18n\/prompt-library(?:-labels)?\.ts$/.test(id)
    || /\/src\/i18n\/domains\/prompt-library\/[^/]+\.json$/.test(id)) return 'prompt-library-text'
  if (id.endsWith('/src/i18n/prompt-evidence.ts')) return 'prompt-evidence-text'
  if (/\/src\/i18n\/history-analysis-(?:errors|catalogs)\.ts$/.test(id)
    || id.endsWith('/src/lib/history/analysis-errors.ts')
    || /\/src\/i18n\/domains\/history-analysis\/[^/]+\.json$/.test(id)) return 'history-analysis-text'
  // Error identity and its native renderers are passive leaves. Keep them
  // together without pulling store/adoption initialization into this chunk.
  if (id.endsWith('/src/lib/history/guard-errors.ts')
    || id.endsWith('/src/i18n/history-errors.ts')
    || /\/src\/i18n\/domains\/history-errors\/[^/]+\.json$/.test(id)) return 'history-guard-domain'
  // Canon aggregate renderers are passive: no DB, model or application state.
  if (id.endsWith('/src/lib/context-gateway/canon-aggregate-text.ts')) return 'canon-context-text'
  if (id.endsWith('/src/i18n/canon-context.ts') || id.endsWith('/src/i18n/domains/canon-context/zh-CN.json')) return 'i18n-canon-context'
  // Owned Work presets and presentation use only pure metadata and dictionaries.
  if (id.endsWith('/src/lib/types/project.ts') || /\/src\/lib\/ai\/(?:genre-metadata|writing-styles)\.ts$/.test(id)
    || id.endsWith('/src/i18n/work-intent.ts')
    || id.endsWith('/src/i18n/domains/work-intent/zh-CN.json')) return 'work-intent-source'
  // Pure state parsing, immutable error identities and small dictionaries have
  // no DB/store/AI imports. Keep the class and its renderers together so their
  // shared instanceof boundary does not create a cross-chunk initialization loop.
  if (id.endsWith('/src/lib/types/state-card.ts')
    || /\/src\/i18n\/state-card(?:-source)?\.ts$/.test(id)
    || /\/src\/i18n\/domains\/state-card\/[^/]+\.json$/.test(id)) return 'state-card-domain'
  // Planning/continuity presenters and their scene validator are passive leaves.
  if (/\/src\/lib\/(?:outline\/planning-context-text|ai\/chapter-memory\/(?:continuity-text|handoff-format)|types\/detailed-outline)\.ts$/.test(id)) return 'planning-context-text'
  // The renderer needs the saved preference before the React controller loads.
  if (id.endsWith('/src/lib/platform/client-updates.ts')) return 'client-bridge'
  if (id.endsWith('/src/lib/showcase/policy.ts') || id.endsWith('/src/lib/adventure/web-player-policy.ts')) return 'build-policy'
  // Loading the first locale must not initialize the context registry or stores.
  if (id.endsWith('/src/i18n/catalog-source-hashes.json') || id.endsWith('/src/i18n/message-domain.ts')) return 'i18n-message-domain'
  if (id.endsWith('/src/i18n/codex-fields.ts') || id.endsWith('/src/i18n/codex-ui.ts')) return 'i18n-codex-fields'
  // Keep the diagnostic base classes below both the resource loader and its
  // hash backend. ContextResourceIdentityError extends one during module init.
  if (id.endsWith('/src/i18n/project-copy-value.ts') || id.endsWith('/src/i18n/browser-locale.ts')) return 'i18n-core'
  if (/\/src\/i18n\/(?:catalog|emergency|locales\/[^/]+)\.json$/.test(id)
    || /\/src\/i18n\/(?:catalog|core|resources|format|state|message-error|domain-error|content-signature)\.ts$/.test(id)
    || id.endsWith('/src/i18n/message-contract.mjs')) return 'i18n-core'
  // Registered source text is a passive renderer; foreign dictionaries remain lazy.
  if (/\/src\/i18n\/registered-context-(?:service|source)\.ts$/.test(id)
    || id.endsWith('/src/i18n/domains/registered-context/zh-CN.json')) return 'i18n-registered-context'
  if (id.endsWith('/src/i18n/world-field-generation.ts')
    || id.endsWith('/src/i18n/domains/world-field-generation/zh-CN.json')) return 'i18n-world-field-generation'
  // These dictionaries are passive leaves. Cache them independently while
  // keeping synchronous metadata/error rendering outside store/runtime cycles.
  if (/\/src\/i18n\/domains\/codex-generation\/[^/]+\.json$/.test(id)) return 'i18n-codex-generation'
  if (/\/src\/i18n\/domains\/power-authoring\/[^/]+\.json$/.test(id)) return 'i18n-power-authoring'
  if (/\/src\/i18n\/domains\/character-authoring\/[^/]+\.json$/.test(id)) return 'i18n-character-authoring'
  if (/\/src\/i18n\/domains\/character-ui\/[^/]+\.json$/.test(id)) return 'i18n-character-ui'
  if (/\/src\/i18n\/domains\/character-interaction\/[^/]+\.json$/.test(id)) return 'i18n-character-interaction'
  if (/\/src\/i18n\/domains\/outline-rules-generation\/[^/]+\.json$/.test(id)) return 'i18n-outline-rules-generation'
  if (/\/src\/i18n\/domains\/outline-rules-ui\/[^/]+\.json$/.test(id)) return 'i18n-outline-rules-ui'
  if (/\/src\/i18n\/domains\/outline-rules-errors\/[^/]+\.json$/.test(id)) return 'i18n-outline-rules-errors'
  if (/\/src\/i18n\/domains\/outline-rules-copilot-errors\/[^/]+\.json$/.test(id)) return 'i18n-outline-rules-copilot-errors'
  if (/\/src\/i18n\/domains\/outline-rules-content\/[^/]+\.json$/.test(id)) return 'i18n-outline-rules-content'
  if (/\/src\/i18n\/domains\/structured-output-repair\/[^/]+\.json$/.test(id)) return 'i18n-structured-output-repair'
  if (/\/src\/i18n\/domains\/chapter-memory\/[^/]+\.json$/.test(id)) return 'i18n-chapter-memory'
  if (/\/src\/i18n\/domains\/outline-request\/[^/]+\.json$/.test(id)) return 'i18n-outline-request'
  if (/\/src\/i18n\/domains\/narrative-brief\/[^/]+\.json$/.test(id)) return 'i18n-narrative-brief'
  if (/\/src\/i18n\/domains\/detail-generation\/[^/]+\.json$/.test(id)) return 'i18n-detail-generation'
  if (/\/src\/i18n\/domains\/node-catalog\/[^/]+\.json$/.test(id)) return 'i18n-node-catalog'
  if (/\/src\/i18n\/domains\/node-workspace\/[^/]+\.json$/.test(id)) return 'i18n-node-workspace'
  if (/\/src\/i18n\/domains\/node-defaults\/[^/]+\.json$/.test(id)) return 'i18n-node-defaults'
  if (/\/src\/i18n\/domains\/node-execution\/[^/]+\.json$/.test(id)) return 'i18n-node-execution'
  if (/\/src\/i18n\/domains\/node-context\/[^/]+\.json$/.test(id)) return 'i18n-node-context'
  if (/\/src\/i18n\/domains\/prose-authoring\/[^/]+\.json$/.test(id)) return 'i18n-prose-authoring'
  if (/\/src\/i18n\/domains\/screenplay-ui\/[^/]+\.json$/.test(id)) return 'i18n-screenplay-ui'
  if (/\/src\/i18n\/domains\/screenplay-diagnostics\/[^/]+\.json$/.test(id)) return 'i18n-screenplay-diagnostics'
  if (/\/src\/i18n\/domains\/screenplay-generation\/[^/]+\.json$/.test(id)) return 'i18n-screenplay-generation'
  if (/\/src\/i18n\/domains\/comic-ui\/[^/]+\.json$/.test(id)) return 'i18n-comic-ui'
  if (/\/src\/i18n\/domains\/comic-diagnostics\/[^/]+\.json$/.test(id)) return 'i18n-comic-diagnostics'
  if (/\/src\/i18n\/domains\/comic-generation\/[^/]+\.json$/.test(id)) return 'i18n-comic-generation'
  if (/\/src\/i18n\/domains\/comic-image\/[^/]+\.json$/.test(id)) return 'i18n-comic-image'
  // The registry reads the Chinese instruction source synchronously. Keep this
  // passive data outside context code; foreign instruction bodies stay lazy.
  if (id.endsWith('/src/i18n/domains/motion-generation/zh-CN.json')) return 'i18n-motion-generation-source'
  if (/\/src\/i18n\/domains\/native-client\/[^/]+\.json$/.test(id)) return 'i18n-native-client'
  if (/\/src\/i18n\/domains\/client-account\/[^/]+\.json$/.test(id)) return 'i18n-client-account'
  if (/\/src\/i18n\/domains\/client-feedback\/[^/]+\.json$/.test(id)) return 'i18n-client-feedback'
  // Opening instructions are read during policy module initialization.
  if (id.endsWith('/src/i18n/product-production.ts')) return 'i18n-product-production'
  const productionLocale = /\/src\/i18n\/domains\/product-production\/([^/]+)\.json$/.exec(id)
  if (productionLocale) return `i18n-product-production-${productionLocale[1]}`
  if (/\/src\/i18n\/domains\/story-arc-generation\/[^/]+\.json$/.test(id)) return 'i18n-story-arc-generation'
  if (/\/src\/i18n\/domains\/theme-ui\/[^/]+\.json$/.test(id)) return 'i18n-theme-ui'
  if (/\/src\/i18n\/domains\/detail-ui\/[^/]+\.json$/.test(id)) return 'i18n-detail-ui'
  if (/\/src\/i18n\/domains\/outline-workshop\/[^/]+\.json$/.test(id)) return 'i18n-outline-workshop'
  if (/\/src\/i18n\/domains\/outline-workshop-ui\/[^/]+\.json$/.test(id)) return 'i18n-outline-workshop-ui'
  if (/\/src\/i18n\/domains\/outline-copilot\/[^/]+\.json$/.test(id)) return 'i18n-outline-copilot'
  if (/\/src\/i18n\/domains\/world-rules-ui\/[^/]+\.json$/.test(id)) return 'i18n-world-rules-ui'
  // Rule navigation shares these passive dictionaries with strict AI context
  // preparation. Keep the data leaves out of store/transaction chunk cycles.
  if (/\/src\/i18n\/domains\/registered-context\/(?!zh-CN\.json$)[^/]+\.json$/.test(id)) return 'i18n-registered-context-translations'
  // Prompt language resolution is passive: no React, stores or database work
  // runs during module evaluation. Keep it out of the shared store/context
  // cycle, while each foreign dictionary remains its own lazy language chunk.
  if (id.endsWith('/src/i18n/builtin-prompts.ts')
    || id.endsWith('/src/i18n/prompt-contract.mjs')
    || id.endsWith('/src/i18n/prompts/catalog.json')
    || id.endsWith('/src/lib/ai/builtin-prompt-signature.ts')) return 'i18n-prompts'
  // Workflow text resolution has the same passive boundary. Neither cache may
  // depend on a module that instantiates application stores during evaluation.
  if (id.endsWith('/src/i18n/builtin-workflows.ts')
    || id.endsWith('/src/i18n/workflow-contract.mjs')
    || id.endsWith('/src/i18n/workflows/catalog.json')
    || id.endsWith('/src/lib/ai/builtin-workflow-signature.ts')
    || id.endsWith('/src/lib/ai/builtin-workflow-identity.ts')
    || id.endsWith('/src/lib/ai/builtin-workflow-identities.json')
    || id.endsWith('/src/lib/workflow/graph.ts')) return 'i18n-workflows'
  if (id.endsWith('/src/lib/context-gateway/selector.ts')) return 'context-selector'
  // Passive codecs and policy data have no dependency back into the shared
  // store/adoption or runtime/backup cycles. Keep those leaves cacheable when
  // AVG and character-chat production are present in the same application.
  if (id.endsWith('/src/lib/world-engine/semantic-registry-v4.json')) return 'world-semantic-registry-v4'
  if (id.endsWith('/src/lib/world-engine/narrative-index.ts')) return 'world-narrative-index'
  if (/\/src\/lib\/world-engine\/(?:narrative-release-v4|release-codec)\.ts$/.test(id)) return 'world-release-codecs'
  if (/\/src\/lib\/character-interaction\/(?:action-output-contract|action-choice-contract|narrative-action-prompt|inquiry-prompt|narrative-replanning|action-instructions|visual-design)\.ts$/.test(id)) {
    return 'character-chat-passive-contracts'
  }
  // World requirement policies have type-only dependencies: keep the same
  // synchronous adapters with the other passive product input policies.
  if (/\/src\/lib\/(?:product\/world-requirement-adapters|ai-town\/contracts|avg\/settings-v2|ttrpg\/authoring-settings|character-interaction\/opening-reference-prompt|product-production\/(?:task-evidence|browser-performance|media-quality-policy|first-interactive-resources))\.ts$/.test(id)) {
    return 'product-production-evidence-policies'
  }
  if (/\/src\/lib\/ttrpg\/(?:production-compiler|scenario-authoring|continuity-state)\.ts$/.test(id)) return 'ttrpg-production-compilers'
  // The governed text-adventure production contracts are shared by the
  // scheduler, executor and player-facing package verifier. Keep their large
  // parsers/assemblers in one cacheable async chunk instead of folding them
  // into the already substantial generic production executor route chunk.
  if (/\/src\/lib\/adventure\/(?:dialogue-pass|language-quality|media-composition|narrative-location-plan|production-artifacts(?:-v2)?|production-brief|quality-analysis|scene-script)\.ts$/.test(id)) {
    return 'text-adventure-production-contracts'
  }
  if (id.endsWith('/src/lib/product-production/text-adventure-quality.ts')) {
    return 'text-adventure-production-contracts'
  }
  if (id.endsWith('/src/lib/product-production/product-quality.ts')) {
    return 'product-production-quality'
  }
  if (id.endsWith('/src/lib/product-production/compatibility.ts')) {
    return 'product-production-quality'
  }
  // These passive product parsers have no dependency back into the shared
  // contract/proof cycle. Split that leaf group without changing its logic
  // or moving the mutually dependent store/adoption modules across chunks.
  if (/\/src\/lib\/(?:ttrpg\/(?:production-brief|campaign-proposal)|avg\/(?:artifact-contract|sound-production-plan)|open-world\/creator-media-contract)\.ts$/.test(id)) {
    return 'product-production-plans'
  }
  // All groups retain the standard scriptChunk size budget. AI/context and
  // author-production modules stay outside this deterministic replay closure.
  const ttrpgModule = id.match(/\/src\/lib\/ttrpg\/([^/]+)\.ts$/)?.[1]
  if (ttrpgModule) {
    for (const [group, names] of Object.entries(TTRPG_REPLAY_CHUNK_MODULES)) {
      if ((names as readonly string[]).includes(ttrpgModule)) return `runtime-domain-ttrpg-${group}`
    }
  }
  // The retired four-module open-world reducer is loaded only for immutable
  // legacy Releases. Do not make every vNext player parse that compatibility
  // implementation as part of the shared runtime foundation.
  if (id.endsWith('/src/lib/open-world/runtime.ts')) return 'runtime-domain-open-world-legacy'
  // System prompt catalogs are large, immutable data. Keep them in one
  // cacheable chunk instead of making every application release reparse them
  // as part of the route entry bundle.
  if (/\/src\/lib\/ai\/prompt-seeds-(?:core|tools|genre-packs|genre-packs-extended)\.ts$/.test(id)) {
    return 'prompt-seeds-system'
  }
  return undefined
}

// Existing bookmarks may omit the final slash; normalize before Vite's base middleware.
function installBaseRedirect(server: ViteDevServer | PreviewServer) {
  server.middlewares.use((request, response, next) => {
    if (request.url === '/storyforge' || request.url?.startsWith('/storyforge?')) {
      response.writeHead(302, { Location: request.url.replace('/storyforge', '/storyforge/') })
      response.end()
      return
    }
    next()
  })
}

export default defineConfig(({ mode }) => {
  const showcase = mode === 'showcase'
  const frozenSnapshot = process.env.STORYFORGE_E2E_SNAPSHOT === '1'
  const entryInputs: Record<string, string> = showcase ? { main: 'index.html' } : { main: 'index.html', 'ui-preview': 'ui-preview/index.html' }
  return {
  // 冻结 E2E 工作区通过符号链接复用 node_modules，但必须使用自己的
  // Vite optimizer 缓存，避免与作者正在运行的预览互相改写预构建依赖。
  cacheDir: frozenSnapshot
    ? '.vite-e2e-cache'
    : 'node_modules/.vite',
  define: {
    __STORYFORGE_BUILD_SHA__: JSON.stringify(resolveBuildSha()),
  },
  plugins: [
    promptResourceChunksPlugin(),
    ...(!showcase ? [localCodexPlugin()] : []),
    ...(!showcase ? [localTtsPlugin()] : []),
    ...(!showcase ? [entryFailureFallback(), localAccountPlugin()] : []),
    ...(!showcase ? [storyForgeMcpPlugin(), adventurePlayerTemplateDevPlugin()] : []),
    ...(showcase ? [{
      name: 'storyforge-showcase-html',
      transformIndexHtml: {
        order: 'pre' as const,
        handler(html: string) {
          return html.replace('/src/main.tsx', '/src/entry.ts').replace(/<script>([\s\S]*?)<\/script>/g, '')
            .replace('</head>', '<script defer src="/site-metrics.js"></script></head>')
            .replace('<title>StoryForge / 故事熔炉</title>', '<title>项目体验版｜StoryForge 故事熔炉</title>')
            .replace('<div id="root"></div>', '<div id="root"><p>正在打开 StoryForge 项目体验版…</p></div><noscript><p>体验项目界面需要启用 JavaScript。<a href="/">返回官网</a></p></noscript><footer id="showcase-fallback-filing">北京悬象科技有限公司 · <a href="https://beian.miit.gov.cn/">京ICP备2026061833号-1</a> · <a href="https://beian.mps.gov.cn/#/query/webSearch?code=11011502040776">京公网安备11011502040776号</a></footer>')
        },
      },
    }] : []),
    { name: 'storyforge-base-redirect', configureServer: installBaseRedirect, configurePreviewServer: installBaseRedirect },
    react(),
    ...(!showcase && mode !== 'android' ? [localizedAppManifests()] : []),
    VitePWA({
      disable: showcase || mode === 'android',
      injectRegister: null,
      // Keep the current precache until every controlled author window closes.
      registerType: 'prompt',
      base: '/storyforge/',
      scope: '/storyforge/',
      manifest: {
        id: '/storyforge/',
        name: 'StoryForge',
        short_name: 'StoryForge',
        description: 'StoryForge',
        theme_color: '#153e37',
        background_color: '#e4eee7',
        display: 'standalone',
        start_url: '/storyforge/',
        scope: '/storyforge/',
        lang: 'en',
        icons: [
          {
            src: '/storyforge/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: '/storyforge/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: '/storyforge/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        clientsClaim: true,
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}', 'manifest.*.webmanifest'],
        globIgnores: ['ui-preview/**', 'assets/ui-preview-*', 'demo-assets/last-letter/**'],
        navigateFallback: '/storyforge/index.html',
        navigateFallbackDenylist: [/^\/storyforge\/local-codex(?:\/|$)/, /^\/(?!storyforge)/, /^\/storyforge\/ui-preview(?:\/|$)/, /^\/storyforge\/demo-assets\/last-letter(?:\/|$)/],
        // 主 bundle 已随功能增多突破 2 MiB（pdf.js + mammoth + 分块流水线），
        // 放宽到 5 MiB 让它被精确预缓存而不是只靠 runtime cache。
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        runtimeCaching: [
          {
            // Google Fonts
            urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts',
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
        ],
      },
    }),
  ],
  base: '/storyforge/',
  server: {
    // The disposable E2E snapshot is immutable. Skip Fast Refresh instrumentation
    // and file watching on its repeated full navigations only.
    ...(frozenSnapshot ? { hmr: false } : {}),
    port: 1111,
    // CF-1: 端口被占用时直接失败报错，而不是静默换到 1112 —— 避免用户以为在 1111、
    // 实际打开的却是被旧进程占用的 1111（错误服务 / 重定向循环）。
    strictPort: true,
    open: '/storyforge/',
    // Parallel verification emits portable-player HTML into these directories.
    // Generated files must not reload an author's live production session.
    watch: frozenSnapshot ? null : {
      ignored: ['**/dist/**', '**/dist-adventure-player/**', '**/dist-showcase/**', '**/dist-android/**'],
    },
    proxy: showcase ? {} : providerProxies,
  },
  build: {
    outDir: showcase ? 'dist-showcase' : mode === 'android' ? 'dist-android/storyforge' : 'dist',
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      input: entryInputs,
      output: {
        // 只把 react 固定成独立 vendor chunk（便于缓存）。
        // pdfjs / mammoth / three / jszip 均已通过「动态 import() 按需加载」自然分块，
        // 不可在此用 manualChunks 固定它们——否则会被并入主包静态引用、反而变回首屏 eager 加载。
        // Phase 3.5:把大的静态依赖拆成独立 vendor chunk。
        // 好处:① 主包变小、解析更快 ② 这些库很少变,浏览器可长期缓存(应用更新不必重下)。
        // 按真实模块路径归组，确保 react-dom/client 及其 CJS 实现都进入
        // vendor-react；对象式入口声明会让 @tiptap/react 抢先吸收 react-dom，
        // 形成 vendor-editor ↔ vendor-react 循环并把 React DOM 回灌首屏。
        manualChunks: manualChunkFor,
      },
    },
  },
  }
})
