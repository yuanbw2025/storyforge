import type { PromptTemplate } from '../types/prompt.js'

/** Every built-in has an explicit language-independent identity. User templates remain optional. */
export type PromptSeed = Omit<PromptTemplate, 'id' | 'createdAt' | 'updatedAt'> & { assetId: string }
