const path = require('node:path')
const fs = require('node:fs/promises')

/** Preserve the checksum-verified NSIS toolset, invoking its executable without cmd.exe re-parsing quoted arguments. */
async function prepareNativeNsis(context) {
  if (process.platform !== 'win32' || context.platform.nodeName !== 'win32' || process.env.ELECTRON_BUILDER_NSIS_DIR) return true
  const { getMakeNsisPath } = require('app-builder-lib/out/toolsets/windows')
  const compiler = await getMakeNsisPath('1.2.1')
  if (path.basename(compiler.path) !== 'makensis.cmd') throw new Error('Unexpected NSIS toolset entrypoint')
  const source = path.join(path.dirname(compiler.path), 'windows')
  const destination = path.resolve(context.appDir, 'release', 'nsis-native')
  // This is the exact same NSISDIR used by the upstream wrapper. Keep all resources.
  await fs.cp(source, destination, { recursive: true })
  await fs.mkdir(path.join(destination, 'Bin'), { recursive: true })
  await fs.copyFile(path.join(source, 'makensis.exe'), path.join(destination, 'Bin', 'makensis.exe'))
  process.env.ELECTRON_BUILDER_NSIS_DIR = destination
  return true
}
module.exports = { prepareNativeNsis }
