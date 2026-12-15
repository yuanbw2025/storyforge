import { sha256 } from '@noble/hashes/sha2.js'
import type { PromptTemplate } from '../types/prompt'
import { builtinPromptContentSignature } from './builtin-prompt-signature'
export { builtinPromptContentSignature } from './builtin-prompt-signature'

/** Compute before opening a database transaction; hashing never delays a native transaction. */
export async function builtinPromptContentHash(row: Partial<PromptTemplate>): Promise<string> {
  const bytes = new TextEncoder().encode(builtinPromptContentSignature(row))
  const hash = sha256(bytes)
  return Array.from(hash, byte => byte.toString(16).padStart(2, '0')).join('')
}
