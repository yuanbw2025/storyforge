import { createHash } from 'node:crypto'

/** Pure Node validation runs before dependency installation in PR checks.
 * The browser implementation retains the existing portable SHA-256 library.
 * @param {Uint8Array} bytes @returns {Uint8Array} */
export function sha256(bytes) {
  return createHash('sha256').update(bytes).digest()
}
