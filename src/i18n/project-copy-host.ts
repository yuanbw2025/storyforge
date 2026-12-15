import manifest from './project-copy/catalog.json'

// Raw imports avoid duplicating every message as an unused named JSON export.
export const projectCopyBuckets = import.meta.glob('./project-copy/*/*.json', { import: 'default', query: '?raw' })
export const projectCopyBucketPrefix = './project-copy'
export { manifest }
