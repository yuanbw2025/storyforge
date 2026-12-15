import { sha256Text } from '../../ai/chapter-memory/text-normalization'
import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex } from '@noble/hashes/utils.js'

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize)
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>
    return Object.fromEntries(
      Object.keys(record)
        .filter(key => record[key] !== undefined)
        .sort()
        .map(key => [key, canonicalize(record[key])]),
    )
  }
  return value
}

export function canonicalStringify(value: unknown): string {
  return JSON.stringify(canonicalize(value))
}

export async function hashCanonicalValue(value: unknown): Promise<string> {
  return sha256Text(canonicalStringify(value))
}

/** Keep caller-owned IndexedDB writes on their native task queue. */
export function hashTextInTransactionV1(text: string): string {
  return bytesToHex(sha256(new TextEncoder().encode(text)))
}

export function hashCanonicalValueInTransactionV1(value: unknown): string {
  return hashTextInTransactionV1(canonicalStringify(value))
}
