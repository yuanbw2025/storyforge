const path = require('node:path')
const fs = require('node:fs/promises')

/** Preserve the checksum-verified NSIS toolset, invoking its executable without cmd.exe re-parsing quoted arguments.
 * @param {import('app-builder-lib/out/core').BeforeBuildContext} context */
async function prepareNativeNsis(context) {
  if (process.platform !== 'win32' || context.platform.nodeName !== 'win32' || process.env.ELECTRON_BUILDER_NSIS_DIR) return true
  const { getMakeNsisPath } = require('app-builder-lib/out/toolsets/windows')
  const compiler = await getMakeNsisPath('1.2.1')
  if (path.basename(compiler.path) !== 'makensis.cmd') throw new Error('Unexpected NSIS toolset entrypoint')
  const bundle = path.dirname(compiler.path)
  const destination = path.resolve(context.appDir, 'release', 'nsis-native')
  await stageNativeNsis(bundle, destination)
  process.env.ELECTRON_BUILDER_NSIS_DIR = destination
  return true
}
/** @param {string} bundle
 * @param {string} destination */
async function stageNativeNsis(bundle, destination) {
  // Preserve the real Bin compiler and its DLLs; the root executable is only a launcher.
  await fs.cp(path.join(bundle, 'windows'), destination, { recursive: true })
  // electron-builder resolves elevation from the override root, outside NSISDIR upstream.
  await fs.copyFile(path.join(bundle, 'elevate.exe'), path.join(destination, 'elevate.exe'))
}
module.exports = { prepareNativeNsis, stageNativeNsis }
