import manifest from './project-copy-player/catalog.json'

export const projectCopyBuckets = import.meta.glob('./project-copy-player/*/*.json', { import: 'default', query: '?raw' })
export const projectCopyBucketPrefix = './project-copy-player'
export { manifest }
