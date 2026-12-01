const { test } = require('node:test')
const assert = require('node:assert/strict')
const { mkdtemp, mkdir, writeFile, readFile, rm } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const path = require('node:path')
const { stageNativeNsis } = require('./native-nsis.cjs')
test('native NSIS layout retains the Bin compiler, DLLs and elevation helper without substituting the root launcher', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'storyforge-nsis-layout-'))
  try {
    const bundle = path.join(root, 'bundle'), destination = path.join(root, 'staged')
    await mkdir(path.join(bundle, 'windows', 'Bin'), { recursive: true })
    const files = { 'windows/makensis.exe': 'root launcher', 'windows/Bin/makensis.exe': 'real compiler', 'windows/Bin/zlib1.dll': 'compiler library', 'windows/Include.nsh': 'resource', 'elevate.exe': 'elevation helper' }
    for (const [name, value] of Object.entries(files)) await writeFile(path.join(bundle, name), value)
    await stageNativeNsis(bundle, destination)
    for (const [name, value] of Object.entries(files)) assert.equal(await readFile(path.join(destination, name.replace(/^windows\//, '')), 'utf8'), value)
  } finally { await rm(root, { recursive: true, force: true }) }
})
