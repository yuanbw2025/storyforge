import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

const PREFIX = '\0storyforge-prompt-resource/'
const TARGET_BYTES = 160 * 1024
const resourcePath = /\/src\/i18n\/prompts\/(en|fr|de|it|es)\.json$/

/** Keep complete asset records together. The source dictionaries and the
 * runtime's single all-or-nothing locale validation remain unchanged.
 * @param {{ version: number; locale: string; entries: Record<string, unknown> }} resource
 * @param {number} [maxBytes]
 * @returns {Record<string, unknown>[]}
 */
export function splitPromptResourceEntries(resource, maxBytes = TARGET_BYTES) {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) throw new Error('I18N_PROMPT_CHUNK_BUDGET_INVALID')
  /** @type {Record<string, unknown>[]} */
  const chunks = []
  /** @type {Array<[string, unknown]>} */
  let current = []
  const size = (/** @type {Array<[string, unknown]>} */ entries) => Buffer.byteLength(JSON.stringify(Object.fromEntries(entries)), 'utf8')
  for (const entry of Object.entries(resource.entries)) {
    if (size([entry]) > maxBytes) throw new Error('I18N_PROMPT_ASSET_EXCEEDS_RESOURCE_CHUNK: ' + entry[0])
    if (current.length && size([...current, entry]) > maxBytes) {
      chunks.push(Object.fromEntries(current))
      current = []
    }
    current.push(entry)
  }
  if (current.length) chunks.push(Object.fromEntries(current))
  return chunks
}

/** A separate leaf per content hash prevents Rollup from recombining the
 * passive dictionaries into a single oversized language module.
 * @param {string} id
 * @returns {string | undefined}
 */
export function promptResourceChunkName(id) {
  const match = /^\0storyforge-prompt-resource\/(en|fr|de|it|es)\/([a-f0-9]{64})\.mjs$/.exec(id)
  return match ? 'i18n-prompts-' + match[1] + '-' + match[2].slice(0, 12) : undefined
}

/** @returns {import('vite').Plugin} */
export function promptResourceChunksPlugin() {
  /** @type {Map<string, string>} */
  const modules = new Map()
  return {
    name: 'storyforge-prompt-resource-chunks',
    // Dev JSON modules bypass Vite's import analysis. Keep native JSON serving
    // there; only production output needs resource chunk budgets.
    apply: 'build',
    // Vite's JSON plugin has already handled the real file. Replace only its
    // generated module, while keeping the real file as the watched source.
    enforce: 'post',
    resolveId(id) { return id.startsWith(PREFIX) ? id : null },
    load(id) { return modules.get(id) ?? null },
    transform(_compiled, id) {
      if (id.includes('?')) return null
      const match = resourcePath.exec(id.split('\\').join('/'))
      if (!match) return null
      const resource = JSON.parse(readFileSync(id, 'utf8'))
      if (resource.version !== 1 || resource.locale !== match[1] || !resource.entries || typeof resource.entries !== 'object' || Array.isArray(resource.entries))
        throw new Error('I18N_PROMPT_RESOURCE_CHUNK_IDENTITY_INVALID')
      this.addWatchFile(id)
      const imports = splitPromptResourceEntries(resource).map((entries, index) => {
        const serialized = JSON.stringify(entries)
        const digest = createHash('sha256').update(serialized).digest('hex')
        const moduleId = PREFIX + resource.locale + '/' + digest + '.mjs'
        // JSON.parse also preserves special own keys such as __proto__.
        modules.set(moduleId, 'export default JSON.parse(' + JSON.stringify(serialized) + ');')
        return { name: 'part' + index, moduleId }
      })
      return {
        code: imports.map(part => 'import ' + part.name + ' from ' + JSON.stringify(part.moduleId) + ';').join('\n')
          + '\nexport const version=1;\nexport const locale=' + JSON.stringify(resource.locale)
          + ';\nconst entries={' + imports.map(part => '...' + part.name).join(',') + '};\nexport {entries};\nexport default {version,locale,entries};',
        map: null,
      }
    },
  }
}

