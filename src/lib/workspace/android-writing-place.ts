import type { Work } from '../types'
import { effectiveNovelProfile } from './work-kind'

// Device-only navigation preference. No text, paths, candidate data or new work fields.
// The immutable code also prevents a recycled numeric ID from inheriting a bookmark.
export function writingOwner(work?: Work | null) {
  return import.meta.env.MODE === 'android' && work?.kind === 'novel' && work.id && work.code
    ? `storyforge.android.writer.v2.${work.projectId}.${work.worldId}.${work.id}.${work.code}`
    : ''
}
const stages = ['intent', 'story', 'chapters', 'editor', 'review', 'versions'] as const
type Page = typeof stages[number]
interface Place {
  step?: Page
  node?: number
  nodeCreated?: number
}
export interface ReadingPosition {
  top: number
  width: number
  cursor?: number
  size?: number
  // Markdown and rich text use different line heights at the same width.
  fromMarkdown?: true
}
function numeric(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}
function read(key: string) {
  if (!key) return null
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') }
  catch { return null }
}
function write(key: string, value: object) {
  if (!key) return
  try { localStorage.setItem(key, JSON.stringify(value)) }
  catch { /* A full or unavailable preferences store must not block saving text. */ }
}

export function lastPlace(owner: string): Place {
  const raw = read(owner)
  return {
    step: stages.includes(raw?.step) ? raw.step : undefined,
    node: numeric(raw?.node) && raw.node > 0 ? raw.node : undefined,
    nodeCreated: numeric(raw?.nodeCreated) ? raw.nodeCreated : undefined,
  }
}
export function rememberPage(owner: string, stage: string) {
  const step = stages.find(page => page === stage)
  if (step && owner) write(owner, { ...lastPlace(owner), step })
}
export function rememberChapter(owner: string, node: number, nodeCreated: number) {
  if (owner && node > 0) write(owner, { step: 'editor', node, nodeCreated })
}
export function resumePath(work: Work, fallback: string) {
  const owner = writingOwner(work)
  if (!owner) return fallback
  const { node, step } = lastPlace(owner)
  if (effectiveNovelProfile(work) === 'short') {
    return step ? `/short/${step}?project=${work.projectId}&work=${work.id}` : fallback
  }
  return node ? `/workspace/${work.projectId}?module=chapters-list` : fallback
}
export function readingPosition(key: string): ReadingPosition | undefined {
  const raw = read(key)
  if (!numeric(raw?.top) || !numeric(raw.width)) return
  const result: ReadingPosition = { top: raw.top, width: raw.width }
  if (numeric(raw.cursor) && numeric(raw.size) && raw.cursor <= raw.size) {
    Object.assign(result, { cursor: raw.cursor, size: raw.size })
    if (raw.fromMarkdown === true) result.fromMarkdown = true
  }
  return result
}
export function rememberPosition(key: string, value: ReadingPosition) {
  write(key, value)
}
