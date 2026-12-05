import { constants, mkdirSync, lstatSync, openSync, readFileSync, writeFileSync, fsyncSync, closeSync, renameSync, unlinkSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createHash, randomUUID } from 'node:crypto'

/** @typedef {{token: string, userId: string, email: string, verifiedAt: number}} Account */
/** @typedef {{version: number, revision: string, deviceId: string, account: Account|null, virgin: boolean}} AccountState */
/** @typedef {{directory?: string, serviceOrigin?: string}} AccountOptions */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
/** @param {unknown} value @returns {value is string} */
export const validDevice = value => typeof value === 'string' && UUID.test(value)
/** @param {unknown} value @returns {value is Account|null} */
export function validAccount(value) {
  return value === null || (!!value && typeof value === 'object' && Object.keys(value).sort().join(',') === 'email,token,userId,verifiedAt'
    && 'token' in value && typeof value.token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value.token)
    && 'userId' in value && validDevice(value.userId)
    && 'email' in value && typeof value.email === 'string' && value.email.length <= 254 && value.email.includes('@')
    && 'verifiedAt' in value && typeof value.verifiedAt === 'number' && Number.isFinite(value.verifiedAt) && value.verifiedAt > 0)
}
export function accountDirectory() {
  if (process.env.STORYFORGE_TEST_USER_DATA) return join(process.env.STORYFORGE_TEST_USER_DATA, 'shared-account')
  if (process.env.STORYFORGE_ACCOUNT_STATE_DIR) return process.env.STORYFORGE_ACCOUNT_STATE_DIR
  const base = process.platform === 'win32' ? (process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local'))
    : process.platform === 'darwin' ? join(homedir(), 'Library', 'Application Support') : join(homedir(), '.local', 'share')
  return join(base, 'StoryForgeAccount')
}
/** @param {string} path @param {boolean} [directory] */
function privatePath(path, directory = false) {
  const info = lstatSync(path)
  if (info.isSymbolicLink() || (directory ? !info.isDirectory() : !info.isFile())
    || (process.platform !== 'win32' && ((info.mode & 0o077) !== 0 || info.uid !== process.getuid?.()))) throw new Error('Private account storage unavailable')
  return info
}
/** Small, per-OS-user identity cache. Never stores provider tokens, works or settings.
 * Atomic CAS prevents an old branch from restoring a credential after logout.
 * @param {AccountOptions} [options]
 */
export function createAccountStore({ directory = accountDirectory(), serviceOrigin = 'https://accounts.storyforge-lab.com' } = {}) {
  const service = new URL(serviceOrigin)
  if (service.protocol !== 'https:' || service.origin !== serviceOrigin) throw new Error('Invalid account service')
  const file = join(directory, createHash('sha256').update(serviceOrigin).digest('hex') + '.json')
  const lock = file + '.lock'
  function prepare() { mkdirSync(directory, { recursive: true, mode: 0o700 }); privatePath(directory, true) }
  /** @returns {AccountState|null} */
  function read() {
    prepare()
    try {
      if (privatePath(file).size > 4096) throw new Error('Invalid local identity')
      const fd = openSync(file, constants.O_RDONLY | (constants.O_NOFOLLOW || 0))
      let value
      try { value = JSON.parse(readFileSync(fd, 'utf8')) } finally { closeSync(fd) }
      if (!value || Object.keys(value).sort().join(',') !== 'account,deviceId,revision,version,virgin'
        || value.version !== 1 || !validDevice(value.revision) || !validDevice(value.deviceId)
        || !validAccount(value.account) || typeof value.virgin !== 'boolean' || (value.virgin && value.account !== null)) throw new Error('Invalid local identity')
      return value
    } catch (error) { if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return null; throw error }
  }
  /** @param {unknown} revision @param {unknown} account @param {unknown} [deviceId] @param {boolean} [adopt] */
  function change(revision, account, deviceId, adopt = false) {
    if ((revision !== null && !validDevice(revision)) || !validAccount(account)
      || (deviceId !== undefined && !validDevice(deviceId))) throw new Error('Invalid local identity')
    prepare()
    // No unbounded/stale lock deletion. A live writer must never be displaced.
    try {
      if (privatePath(lock).size > 32) throw new Error('Invalid local identity lock')
      const owner = Number(readFileSync(lock, 'utf8'))
      if (Number.isSafeInteger(owner) && owner > 0) {
        try { process.kill(owner, 0) } catch (error) { if (error instanceof Error && 'code' in error && error.code === 'ESRCH') unlinkSync(lock); else throw error }
      }
    } catch (error) { if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error }
    const descriptor = openSync(lock, 'wx', 0o600)
    const temporary = file + '.' + randomUUID() + '.tmp'
    function commit() {
      // The descriptor is already ours. A failed owner stamp must release it
      // just like any later write failure, without touching another writer.
      writeFileSync(descriptor, String(process.pid))
      const current = read()
      if (current && (current.revision !== revision || (adopt && !current.virgin))) return { conflict: true, state: current }
      if (!current && revision !== null) return { conflict: true, state: null }
      const state = { version: 1, revision: randomUUID(), deviceId: deviceId || current?.deviceId || randomUUID(),
        account, virgin: !current && account === null }
      const fd = openSync(temporary, 'wx', 0o600)
      try { writeFileSync(fd, JSON.stringify(state)); fsyncSync(fd) } finally { closeSync(fd) }
      renameSync(temporary, file)
      return { conflict: false, state }
    }
    /** @type {{ failed: false, value: ReturnType<typeof commit> } | { failed: true, error: unknown }} */
    let outcome
    try { outcome = { failed: false, value: commit() } }
    catch (error) { outcome = { failed: true, error } }
    try {
      closeSync(descriptor); unlinkSync(lock)
      try { unlinkSync(temporary) } catch (error) { if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error }
    } catch (cleanupError) {
      if (outcome.failed) throw new AggregateError([outcome.error, cleanupError], 'Local identity write and cleanup failed')
      // A completed rename followed by cleanup failure is still an unknown
      // acknowledgement. Do not report success or retry the committed write.
      throw cleanupError
    }
    if (outcome.failed) throw outcome.error
    return outcome.value
  }
  return { read, change, serviceOrigin }
}
