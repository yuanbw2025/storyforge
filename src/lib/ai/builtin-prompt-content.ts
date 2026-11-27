import { sha256 } from '@noble/hashes/sha2.js'
import type { PromptTemplate } from '../types/prompt'

/** Row/selection identity never determines whether prompt text is an untouched built-in. */
const NON_CONTENT_FIELDS = new Set(['id', 'scope', 'assetId', 'parentId', 'isActive', 'createdAt', 'updatedAt'])

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical)
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined)
      .sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
      .map(([key, item]) => [key, canonical(item)]))
  }
  return value
}

/** Also used to check exact content compatibility when adding stable IDs. */
export function builtinPromptContentSignature(row: Partial<PromptTemplate>): string {
  return JSON.stringify(canonical(Object.fromEntries(Object.entries(row).filter(([key]) => !NON_CONTENT_FIELDS.has(key)))))
}

/** Compute before opening a database transaction; hashing never delays a native transaction. */
export async function builtinPromptContentHash(row: Partial<PromptTemplate>): Promise<string> {
  const bytes = new TextEncoder().encode(builtinPromptContentSignature(row))
  const hash = sha256(bytes)
  return Array.from(hash, byte => byte.toString(16).padStart(2, '0')).join('')
}
