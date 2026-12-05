import { randomUUID } from 'node:crypto'
import { constants, closeSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync, rmSync, fstatSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/** @typedef {'check' | 'download' | 'install'} UpdateAction */
/** @typedef {'accepted' | 'checked' | 'downloaded' | 'handed-off' | 'cancelled' | 'failed'} UpdatePhase */
/** @typedef {{operationId:string,action:UpdateAction,phase:UpdatePhase,platform:'windows'|'macos'|'linux',startedFrom:string,targetVersion:string|null,recordedAt:number}} ClientUpdateReceipt */
const retentionMs = 24 * 60 * 60 * 1000
const actions = new Set(['check', 'download', 'install'])
const phases = new Set(['accepted', 'checked', 'downloaded', 'handed-off', 'cancelled', 'failed'])

/** @param {unknown} value */
export const validUpdateOperationId = value => typeof value === 'string' && /^op_[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(value)
/** @param {unknown} value */
export const validUpdateVersion = value => typeof value === 'string' && value.length <= 80 && /^\d+\.\d+\.\d+(?:[-+][a-zA-Z0-9.-]+)?$/.test(value)

/** @param {ClientUpdateReceipt} row */
function validReceipt(row) {
  return row && validUpdateOperationId(row.operationId) && actions.has(row.action) && phases.has(row.phase)
    && ['windows', 'macos', 'linux'].includes(row.platform) && validUpdateVersion(row.startedFrom)
    && (row.targetVersion === null || validUpdateVersion(row.targetVersion)) && Number.isSafeInteger(row.recordedAt)
}

/** @param {ClientUpdateReceipt} row @returns {ClientUpdateReceipt} */
function updateMetadata({ operationId, action, phase, platform, startedFrom, targetVersion, recordedAt }) {
  return { operationId, action, phase, platform, startedFrom, targetVersion, recordedAt }
}

/** The installed runtime has a single updater writer. This file contains only update metadata.
 * @param {string} directory @param {()=>number} [now] */
export function createDesktopUpdateReceipts(directory, now = Date.now) {
  const file = join(directory, 'mcp-update-receipts.json')
  /** @returns {ClientUpdateReceipt[]} */
  function read() {
    let fd
    try { fd = openSync(file, constants.O_RDONLY | (constants.O_NOFOLLOW || 0)) }
    catch (error) { if (/** @type {NodeJS.ErrnoException} */ (error)?.code === 'ENOENT') return []; throw error }
    try {
      const metadata = fstatSync(fd)
      if (!metadata.isFile() || metadata.size > 32 * 1024) throw Error('Invalid local update receipts')
      const items = JSON.parse(readFileSync(fd, 'utf8'))
      if (!Array.isArray(items) || items.length > 64 || items.some(row => !validReceipt(row))) throw Error('Invalid local update receipts')
      return items.filter(row => row.recordedAt > now() - retentionMs).map(updateMetadata)
    } finally { closeSync(fd) }
  }
  return {
    /** @param {string} operationId */
    get(operationId) { return read().find(row => row.operationId === operationId) },
    /** @param {ClientUpdateReceipt} row */
    put(row) {
      if (!validReceipt(row)) throw Error('Invalid native update result')
      const items = read().filter(existing => existing.operationId !== row.operationId)
      mkdirSync(directory, { recursive: true, mode: 0o700 })
      const temporary = file + '.' + randomUUID() + '.tmp'
      try {
        const fd = openSync(temporary, 'wx', 0o600)
        try { writeFileSync(fd, JSON.stringify([...items.slice(-63), updateMetadata(row)])); fsyncSync(fd) }
        finally { closeSync(fd) }
        renameSync(temporary, file)
      } finally { rmSync(temporary, { force: true }) }
    },
  }
}
