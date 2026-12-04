import { build } from 'esbuild'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../..', import.meta.url))
await build({
  absWorkingDir: root,
  entryPoints: ['browser-host', 'stdio', 'serve-remote'].map(name => `scripts/storyforge-mcp/${name}.mjs`),
  outdir: resolve(root, process.argv[2] ?? 'dist/storyforge-mcp-runtime'),
  outExtension: { '.js': '.mjs' },
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'node24',
  banner: { js: "import { createRequire as storyforgeCreateRequire } from 'node:module';const require=storyforgeCreateRequire(import.meta.url);" },
})
