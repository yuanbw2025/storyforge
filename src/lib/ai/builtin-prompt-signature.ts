import { canonicalContentSignature } from '../../i18n/content-signature'
import type { PromptTemplate } from '../types/prompt'

const NON_CONTENT_FIELDS = new Set(['id', 'scope', 'assetId', 'parentId', 'isActive', 'createdAt', 'updatedAt'])

/** Local identity, lineage, activation and timestamps do not change the body. */
export function builtinPromptContentSignature(row: Partial<PromptTemplate>): string {
  return canonicalContentSignature(Object.fromEntries(Object.entries(row).filter(([key]) => !NON_CONTENT_FIELDS.has(key))))
}
