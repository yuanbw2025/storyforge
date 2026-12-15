import { sha256 } from '@noble/hashes/sha2.js'
import type { PromptWorkflow } from '../types/workflow'
import { builtinWorkflowContentSignature } from './builtin-workflow-signature'

export function builtinWorkflowContentHash(row: Omit<PromptWorkflow, 'id' | 'createdAt' | 'updatedAt'>): string {
  return Array.from(sha256(new TextEncoder().encode(builtinWorkflowContentSignature(row))), byte => byte.toString(16).padStart(2, '0')).join('')
}
