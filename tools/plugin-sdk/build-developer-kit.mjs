import fs from 'node:fs/promises'
import { Buffer } from 'node:buffer'
import path from 'node:path'
import process from 'node:process'
import console from 'node:console'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import JSZip from 'jszip'
import { projectKitLocales } from './kit-localization.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const check = process.argv.includes('--check')
const source = 'tools/plugin-sdk/authoring'
/** @type {Map<string, Buffer>} */
const files = new Map()
/** @type {Record<string, {source: string, sha256: string}>} */
const sources = {}
/** @param {Buffer} bytes */
const digest = bytes => createHash('sha256').update(bytes).digest('hex')
/** @param {ReadonlyMap<string, Buffer>} input @param {string} name */
function requiredFile(input, name) {
  const bytes = input.get(name)
  if (!bytes) throw new Error('KIT_REQUIRED_FILE_MISSING:' + name)
  return bytes
}
/** @param {string} target @param {string} filename */
async function add(target, filename) {
  const bytes = await fs.readFile(path.join(root, filename))
  files.set(target, bytes)
  sources[target] = { source: filename, sha256: digest(bytes) }
}
/** @param {string} prefix @param {string} folder */
async function tree(prefix, folder) {
  for (const item of (await fs.readdir(path.join(root, folder), { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name, 'en'))) {
    if (item.isSymbolicLink()) throw new Error(`Unexpected link: ${folder}/${item.name}`)
    if (item.isDirectory()) await tree(`${prefix}/${item.name}`, `${folder}/${item.name}`)
    else await add(`${prefix}/${item.name}`, `${folder}/${item.name}`)
  }
}
for (const file of ['SKILL.md', 'START-HERE.md', 'developer-prompt.txt']) await add(file, `${source}/${file}`)
await add('references/ACCEPTANCE.md', `${source}/ACCEPTANCE.md`)
await add('references/PLUGIN-DEVELOPMENT.md', 'docs/guides/PLUGIN-DEVELOPMENT.md')
await add('references/MCP-BRIDGE.md', 'tools/mcp-bridge/README.md')
await add('references/PLUGIN-WORKSHOP-V1.md', 'docs/roadmap/PLUGIN-WORKSHOP-V1.md')
await add('references/index.d.ts', 'tools/plugin-sdk/index.d.ts')
await add('LICENSE', 'LICENSE')
await tree('examples', 'examples/plugins')
await tree('guides', 'website-docs/workshop')
for (const locale of ['en','fr','de','it','es']) await tree('guides/'+locale, 'website-docs/'+locale+'/workshop')
const hostTypes = await fs.readFile(path.join(root, 'src/lib/extensions/types.ts'))
if (!hostTypes.equals(requiredFile(files, 'references/index.d.ts'))) throw new Error('Public SDK types drifted; run npm run plugins:build-examples first')
const sdk = JSON.parse(await fs.readFile(path.join(root, 'tools/plugin-sdk/package.json'), 'utf8'))
const metadata = {
  format: 1, api: 1, sdk: sdk.version, status: 'development-preview',
  generator: 'tools/plugin-sdk/build-developer-kit.mjs',
  generatorSha256: digest(await fs.readFile(fileURLToPath(import.meta.url))),
  hostContract: Object.fromEntries(await Promise.all([
    'src/lib/extensions/types.ts', 'src/lib/extensions/package.ts',
    'src/lib/extensions/runtime.ts', 'src/lib/extensions/language.ts',
    'src/lib/extensions/reference-copy.ts', 'src/i18n/reference-plugin-copy.json', 'tools/plugin-sdk/cli.mjs',
  ].map(async filename => [filename, digest(await fs.readFile(path.join(root, filename)))]))),
  sources,
}
let nativeEditions
try { nativeEditions = await projectKitLocales(root, files, sources) } catch (error) {
  if (error instanceof Error && 'issues' in error && error.issues) console.error(JSON.stringify(error.issues))
  throw error
}
const metadataBytes = Buffer.from(JSON.stringify(metadata, null, 2) + '\n')
files.set('developer-kit.json', metadataBytes)
const zip = new JSZip()
const date = new Date('2026-01-01T00:00:00Z')
for (const [name, bytes] of [...files].sort(([a], [b]) => a.localeCompare(b, 'en'))) {
  zip.file(`storyforge-plugin-author/${name}`, bytes, { date, createFolders: false })
}
const archive = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 6 } })
const outputs = { 'storyforge-plugin-author.zip': archive, 'developer-prompt.txt': requiredFile(files, 'developer-prompt.txt'), 'developer-kit.json': metadataBytes }
for (const folder of ['public/workshop', 'website-docs/public/downloads/workshop']) {
  if (!check) await fs.mkdir(path.join(root, folder), { recursive: true })
  for (const [name, bytes] of Object.entries(outputs)) {
    const filename = path.join(root, folder, name)
    if (check) {
      const existing = await fs.readFile(filename).catch(() => null)
      if (!existing?.equals(bytes)) throw new Error(`Outdated ${folder}/${name}; run npm run plugins:build-kit`)
    } else await fs.writeFile(filename, bytes)
  }
}
const runtimePrompt = path.join(root, 'src/components/extensions/developer-prompt.generated.txt')
if (check) {
  const existing = await fs.readFile(runtimePrompt).catch(() => null)
  if (!existing?.equals(outputs['developer-prompt.txt'])) throw new Error('Runtime prompt drifted; run npm run plugins:build-kit')
} else await fs.writeFile(runtimePrompt, outputs['developer-prompt.txt'])
console.log(`Developer kit ${check ? 'verified' : 'built'}: ${files.size} files, ${archive.length} bytes, SHA-256 ${digest(archive)}`)

// Native downloads are immutable build editions of the same source kit. The
// original root addresses remain available for older links and receipts.
const projectorSha256 = digest(await fs.readFile(path.join(root, 'tools/plugin-sdk/kit-localization.mjs')))
for (const edition of nativeEditions) {
  const editionFiles = new Map(edition.files)
  const editionSources = Object.fromEntries([...editionFiles].map(([name, bytes]) => {
    const projection = edition.sources[name]
    return [name, { ...sources[name], ...(projection && typeof projection === 'object' ? projection : {}), sha256: digest(bytes) }]
  }))
  const editionMetadata = Buffer.from(JSON.stringify({...metadata, locale:edition.locale,
    translationProjection:{projectorSha256,resourceHash:edition.resourceHash},sources:editionSources},null,2)+'\n')
  editionFiles.set('developer-kit.json', editionMetadata)
  const nativeZip = new JSZip()
  for (const [name, bytes] of [...editionFiles].sort(([a],[b])=>a.localeCompare(b,'en'))) nativeZip.file('storyforge-plugin-author/'+name,bytes,{date,createFolders:false})
  const nativeArchive=await nativeZip.generateAsync({type:'nodebuffer',compression:'DEFLATE',compressionOptions:{level:6}})
  const nativeOutputs={'storyforge-plugin-author.zip':nativeArchive,'developer-prompt.txt':requiredFile(editionFiles, 'developer-prompt.txt'),'developer-kit.json':editionMetadata}
  for(const folder of ['public/workshop','website-docs/public/downloads/workshop']) {
    const directory=path.join(root,folder,edition.locale)
    if(!check)await fs.mkdir(directory,{recursive:true})
    for(const [name,bytes] of Object.entries(nativeOutputs)) {
      const filename=path.join(directory,name),existing=await fs.readFile(filename).catch(()=>null)
      if(check) { if(!existing?.equals(bytes))throw Error('NATIVE_KIT_STALE:'+edition.locale+'/'+name) }
      else if(!existing?.equals(bytes))await fs.writeFile(filename,bytes)
    }
  }
  console.log(JSON.stringify({nativeKit:edition.locale,files:editionFiles.size,bytes:nativeArchive.length,sha256:digest(nativeArchive)}))
}
