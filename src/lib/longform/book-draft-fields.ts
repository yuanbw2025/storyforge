import { CHARACTER_DIMENSIONS } from '../character/character-dimensions'
import { STORY_CORE_GENERATABLE_FIELD_SPECS, WORLDVIEW_GENERATABLE_FIELD_SPECS } from '../registry/field-registry'

export const BOOK_WORLD_FIELDS = WORLDVIEW_GENERATABLE_FIELD_SPECS.map(spec => spec.field)
export const BOOK_STORY_FIELDS = STORY_CORE_GENERATABLE_FIELD_SPECS.map(spec => spec.field)
export const BOOK_HISTORY_FIELDS = ['overview', 'eraSystem'] as const
export const BOOK_CHARACTER_FIELDS = ['name', 'roleWeight', 'moralAxis', 'orderAxis', 'relationships', ...CHARACTER_DIMENSIONS.map(field => field.key)]
export const BOOK_DESIGN_TARGETS = [
  { table: 'works', fields: ['title', 'description', 'targetWordCount'] },
  { table: 'worldviews', fields: BOOK_WORLD_FIELDS },
  { table: 'histories', fields: BOOK_HISTORY_FIELDS },
  { table: 'storyCores', fields: BOOK_STORY_FIELDS },
  { table: 'characters', fields: BOOK_CHARACTER_FIELDS },
  { table: 'storyArcs', fields: ['name', 'type', 'description', 'stages', 'origin', 'status', 'sourceStoryCoreId',
    'sourceStoryCoreRevision', 'sourceStoryCoreHash', 'lastAlignedHash', 'producerRunId', 'producerCandidateHash'] },
  { table: 'outlineNodes', fields: ['title', 'summary', 'type', 'parentId', 'order'] },
  { table: 'detailedOutlines', fields: ['outlineNodeId', 'scenes', 'appearingCharacterIds', 'lastUsedSummary'] },
] as const
export const BOOK_PROSE_FIELDS = ['outlineNodeId', 'title', 'content', 'wordCount', 'status', 'order',
  'summary', 'summarySourceTextHash', 'summaryTextNormalizationVersion', 'continuityHandoff'] as const
