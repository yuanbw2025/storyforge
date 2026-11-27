import type { PromptTemplate } from '../types/prompt'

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

/** Local identity, lineage, activation and timestamps do not change the body. */
export function builtinPromptContentSignature(row: Partial<PromptTemplate>): string {
  return JSON.stringify(canonical(Object.fromEntries(Object.entries(row).filter(([key]) => !NON_CONTENT_FIELDS.has(key)))))
}
