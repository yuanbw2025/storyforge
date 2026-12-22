import { build } from 'vite'
import { mkdir, readFile, realpath, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import path from 'node:path'

const sourceDir = await realpath(path.resolve(process.argv[2] ?? '.'))
const outfile = path.resolve(process.argv[3] ?? 'release/test-fixtures/native-upgrade.js')
const expectedVersion = process.argv[4]
const { version } = JSON.parse(await readFile(path.join(sourceDir, 'package.json'), 'utf8'))
if (!/^\d+\.\d+\.\d+$/.test(version) || (expectedVersion && version !== expectedVersion)) {
  throw new Error(`Upgrade fixture source version mismatch: expected ${expectedVersion ?? 'stable x.y.z'}, got ${version}`)
}
const entry = path.join(sourceDir, 'tests/helpers/native-upgrade-fixture.ts')
/** @param {...string} args */
const git = (...args) => spawnSync('git', ['-C', sourceDir, ...args], { encoding: 'utf8' }).stdout?.trim()
const cleanSource = path.normalize(git('rev-parse', '--show-toplevel') || '') === sourceDir
  && !git('status', '--porcelain', '--untracked-files=no')
const metadata = {
  version,
  entrySha256: createHash('sha256').update(await readFile(entry)).digest('hex'),
  sourceCommit: cleanSource ? git('rev-parse', 'HEAD') : null,
  sourceTree: cleanSource ? git('rev-parse', 'HEAD^{tree}') : null,
}


// Match the app's ?url, ?raw and import.meta.glob semantics. The native harness
// injects exactly one script, so no asset or lazy chunk may depend on a server.
const result = await build({
  root: sourceDir, mode: 'portable', base: '/storyforge/',
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  configFile: false, envFile: false, publicDir: false, logLevel: 'error',
  build: {
    write: false, target: 'es2022',
    lib: { entry, formats: ['iife'], name: 'StoryForgeNativeUpgrade' },
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
})
const outputs = (Array.isArray(result) ? result : [result]).flatMap(item => {
  if (!('output' in item)) throw new Error('The native fixture cannot use watch mode')
  return item.output
})
const chunks = outputs.filter(item => item.type === 'chunk')
const [script] = chunks
if (chunks.length !== 1 || !script?.isEntry || script.imports.length || script.dynamicImports.length) {
  throw new Error('The native upgrade fixture requires a single self-contained script')
}
let code = script.code
// Vite library mode inlines images and PDF URLs, but emits module workers separately.
for (const item of outputs) {
  if (item.type !== 'asset') continue
  if (!item.fileName.endsWith('.js')) throw new Error(`Unexpected native fixture asset: ${item.fileName}`)
  const url = 'data:text/javascript;base64,' + Buffer.from(item.source).toString('base64')
  code = code.replaceAll('/storyforge/' + item.fileName, url)
  if (code.includes(item.fileName)) throw new Error(`Unresolved native fixture worker: ${item.fileName}`)
}
await mkdir(path.dirname(outfile), { recursive: true })
await writeFile(outfile, code + `\nglobalThis.__nativeUpgradeSource = Object.freeze(${JSON.stringify(metadata)});\n`)
