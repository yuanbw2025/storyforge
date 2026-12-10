import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdtemp, mkdir, writeFile, readFile, rm, access } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createServer } from 'node:http'
import { createHash } from 'node:crypto'
import { spawn } from 'node:child_process'

const require = createRequire(import.meta.url)
const tar = require('tar')

test('all three native build consumers resolve patched tar and retain real file extraction/archive behavior', async t => {
  for (const name of ['@capacitor/cli', 'app-builder-lib', 'node-gyp']) {
    const consumer = createRequire(require.resolve(`${name}/package.json`))
    assert.equal(consumer('tar/package.json').version, '8.1.3')
  }
  assert.equal(require('node-gyp/package.json').version, '13.2.0')
  const root = await mkdtemp(join(tmpdir(), 'sf-tar-consumers-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const seed = join(root, 'seed')
  await mkdir(join(seed, 'bundle'), { recursive: true })
  await writeFile(join(seed, 'bundle/source.txt'), 'synthetic source 海😀\n')
  const file = join(root, 'source.tar.gz')
  await tar.create({ cwd: seed, file, gzip: true }, ['bundle'])
  // These internal runtime exports lack accurate upstream declarations.
  // Bind only the contract exercised here, and check the actual callable exports.
  const { extractTemplate } = /** @type {{extractTemplate: (file: string, dir: string) => Promise<void>}} */ (
    require(require.resolve('@capacitor/cli/dist/util/template.js')))
  assert.equal(typeof extractTemplate, 'function')
  await extractTemplate(file, join(root, 'capacitor'))
  assert.equal(await readFile(join(root, 'capacitor/bundle/source.txt'), 'utf8'), 'synthetic source 海😀\n')
  const { extractArchive } = require('app-builder-lib/out/util/electronGet.js')
  await extractArchive(file, join(root, 'builder'))
  assert.equal(await readFile(join(root, 'builder/source.txt'), 'utf8'), 'synthetic source 海😀\n')
  const { tar: archive } = /** @type {{tar: (options: {compression: string, format: string, outFile: string,
    dirToArchive: string, isMacApp: boolean, tempDirManager: {getTempFile: () => Promise<string>}}) => Promise<void>}} */ (
    require(require.resolve('app-builder-lib/out/targets/archive.js')))
  assert.equal(typeof archive, 'function')
  const output = join(root, 'output.tar.gz')
  await archive({ compression: 'normal', format: 'tar.gz', outFile: output,
    dirToArchive: join(seed, 'bundle'), isMacApp: false,
    tempDirManager: { getTempFile: async () => join(root, 'intermediate.tar') } })
  await mkdir(join(root, 'roundtrip'))
  await tar.extract({ file: output, cwd: join(root, 'roundtrip') })
  assert.equal(await readFile(join(root, 'roundtrip/output/source.txt'), 'utf8'), 'synthetic source 海😀\n')
  const macOutput = join(root, 'mac-output.tar.gz')
  await archive({ compression: 'normal', format: 'tar.gz', outFile: macOutput,
    dirToArchive: join(seed, 'bundle'), isMacApp: true,
    tempDirManager: { getTempFile: async () => join(root, 'mac-intermediate.tar') } })
  await mkdir(join(root, 'mac-roundtrip'))
  await tar.extract({ file: macOutput, cwd: join(root, 'mac-roundtrip') })
  assert.equal(await readFile(join(root, 'mac-roundtrip/bundle/source.txt'), 'utf8'), 'synthetic source 海😀\n')
  const bad = join(root, 'bad.tar.gz')
  await writeFile(bad, 'invalid archive')
  await assert.rejects(extractTemplate(bad, join(root, 'invalid-template')))
  await assert.rejects(extractArchive(bad, join(root, 'invalid-builder')))
  await assert.rejects(access(join(root, 'invalid-builder/source.txt')))
  const outside = join(root, 'outside-synthetic.txt')
  await writeFile(outside, 'archive payload')
  const unsafe = join(root, 'unsafe.tar.gz')
  await tar.create({ cwd: seed, file: unsafe, gzip: true, preservePaths: true }, ['../outside-synthetic.txt'])
  await writeFile(outside, 'keep original')
  await extractTemplate(unsafe, join(root, 'safe-template'))
  await extractArchive(unsafe, join(root, 'safe-builder'))
  assert.equal(await readFile(outside, 'utf8'), 'keep original')
})

test('real node-gyp streaming download finishes checksum validation and rejects corrupt sums atomically', async t => {
  const root = await mkdtemp(join(tmpdir(), 'sf-node-gyp-tar8-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const seed = join(root, 'seed')
  await mkdir(join(seed, 'node-v24.16.0/include/node'), { recursive: true })
  await writeFile(join(seed, 'node-v24.16.0/include/node/synthetic.h'), '// synthetic only\n')
  const file = join(root, 'headers.tar.gz')
  await tar.create({ cwd: seed, file, gzip: true }, ['node-v24.16.0'])
  const bytes = await readFile(file)
  const sha = createHash('sha256').update(bytes).digest('hex')
  const library = Buffer.from('synthetic node.lib; never linked')
  const librarySha = createHash('sha256').update(library).digest('hex')
  let badSum = false
  const server = createServer((req, res) => {
    if (req.url?.endsWith('.tar.gz')) { res.writeHead(200); res.end(bytes) }
    else if (req.url?.endsWith('/node.lib')) { res.writeHead(200); res.end(library) }
    else if (req.url?.endsWith('/SHASUMS256.txt')) {
      res.writeHead(200); res.end(`${badSum ? '0'.repeat(64) : sha}  node-v24.16.0-headers.tar.gz\n`
        + ['win-x86', 'win-x64', 'win-arm64'].map(arch => `${librarySha}  ${arch}/node.lib\n`).join(''))
    } else { res.writeHead(404); res.end() }
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(undefined)))
  t.after(() => new Promise(resolve => server.close(resolve)))
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  /** @param {string} name */
  const install = async name => {
    const devdir = join(root, name)
    const child = spawn(process.execPath, [resolve('node_modules/node-gyp/bin/node-gyp.js'), 'install', '24.16.0',
      '--dist-url', `http://127.0.0.1:${address.port}`, '--devdir', devdir],
    { env: { PATH: process.env.PATH, HOME: root, USERPROFILE: root } })
    let output = ''
    child.stdout.on('data', b => { output += b })
    child.stderr.on('data', b => { output += b })
    const code = await new Promise(resolve => child.on('close', resolve))
    return { code, output, devdir }
  }
  const good = await install('good')
  assert.equal(good.code, 0, good.output)
  assert.equal(await readFile(join(good.devdir, '24.16.0/include/node/synthetic.h'), 'utf8'), '// synthetic only\n')
  badSum = true
  const bad = await install('bad')
  assert.notEqual(bad.code, 0)
  assert.match(bad.output, /checksum.*not match/i)
  await assert.rejects(access(join(bad.devdir, '24.16.0/installVersion')))
})
