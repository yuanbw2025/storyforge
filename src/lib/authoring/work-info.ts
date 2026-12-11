import type { Work } from '../types'

export type WorkInfoFields = Pick<Work, 'title' | 'genres' | 'description' | 'targetWordCount'>

export const WORK_INFO_WORD_TARGET = { min: 100_000, max: 5_000_000, step: 100_000 } as const
