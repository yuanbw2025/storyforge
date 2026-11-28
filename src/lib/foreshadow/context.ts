import { translateRegisteredContextSource, type RegisteredContextKey, type RegisteredContextTranslator } from '../../i18n/registered-context-source'
import { resolveCanonicalChapterSequence } from '../ai/chapter-memory/canonical-chapter-sequence'
import type { Chapter, Foreshadow, OutlineNode } from '../types'
import type { ForeshadowType, ForeshadowStatus } from '../types/foreshadow'

export const FORESHADOW_TYPE_KEYS: Record<ForeshadowType, RegisteredContextKey> = { chekhov: 'foreshadowTypeChekhov', prophecy: 'foreshadowTypeProphecy', symbol: 'foreshadowTypeSymbol', character: 'foreshadowTypeCharacter', dialogue: 'foreshadowTypeDialogue', environment: 'foreshadowTypeEnvironment', timeline: 'foreshadowTypeTimeline', 'red-herring': 'foreshadowTypeRedHerring', parallel: 'foreshadowTypeParallel', callback: 'foreshadowTypeCallback' }
export const FORESHADOW_STATUS_KEYS: Record<ForeshadowStatus, RegisteredContextKey> = { planned: 'foreshadowPlanned', planted: 'foreshadowPlanted', echoed: 'foreshadowEchoed', resolved: 'foreshadowResolved' }
interface ChapterMeta { labelById: Map<number, string>; orderById: Map<number, number> }
export interface ForeshadowTaskContextOptions { currentChapterId?: number | null; chapters?: Chapter[]; outlineNodes?: OutlineNode[]; maxItems?: number; translate?: RegisteredContextTranslator }
export function parseForeshadowEchoChapterIds(value: unknown): number[] {
  const raw = Array.isArray(value) ? value : typeof value === 'string' ? (() => { try { return JSON.parse(value || '[]') } catch { return [] } })() : []
  if (!Array.isArray(raw)) return []
  return raw.map(item => Number(item)).filter(item => Number.isInteger(item) && item > 0)
}
function buildChapterMeta(chapters: Chapter[] = [], outlineNodes: OutlineNode[] = [], t: RegisteredContextTranslator): ChapterMeta {
  const { sequence } = resolveCanonicalChapterSequence(outlineNodes, chapters), labelById = new Map<number, string>(), orderById = new Map<number, number>()
  sequence.forEach((entry, index) => { if (entry.chapter.id == null) return; labelById.set(entry.chapter.id, (entry.chapter.title || entry.outlineNode?.title || t('narrativeChapterId', { id: String(entry.chapter.id) })).trim()); orderById.set(entry.chapter.id, index) })
  return { labelById, orderById }
}
function chapterLabel(meta: ChapterMeta, id: number | null | undefined, t: RegisteredContextTranslator): string { return id == null ? t('narrativeUnspecified') : meta.labelById.get(id) ?? t('foreshadowChapterStale', { id: String(id) }) }
function label<K extends string>(map: Record<K, RegisteredContextKey>, value: K, t: RegisteredContextTranslator): string { return Object.prototype.hasOwnProperty.call(map, value) ? t(map[value]) : value }
function formatForeshadowLine(f: Foreshadow, t: RegisteredContextTranslator): string {
  const bits = [f.description?.trim(), f.notes?.trim() ? t('foreshadowNotes', { text: f.notes.trim() }) : '', f.importance != null ? t('foreshadowImportance', { value: String(f.importance) }) : ''].filter(Boolean), body = bits.join(t('continuityListSeparator'))
  return t('foreshadowLine', { name: f.name, type: label(FORESHADOW_TYPE_KEYS, f.type, t), status: label(FORESHADOW_STATUS_KEYS, f.status, t), body: body ? t('foreshadowBody', { text: body }) : '' })
}
function chapterOrder(meta: ChapterMeta, id?: number | null): number | null { return id == null ? null : meta.orderById.get(id) ?? null }
export function buildForeshadowTaskContext(foreshadows: Foreshadow[], options: ForeshadowTaskContextOptions = {}): string {
  const t = options.translate ?? translateRegisteredContextSource, open = foreshadows.filter(f => f.status !== 'resolved')
  if (!open.length) return ''
  const meta = buildChapterMeta(options.chapters, options.outlineNodes, t), maxItems = options.maxItems ?? 25, currentChapterId = options.currentChapterId ?? null
  if (currentChapterId == null) {
    const lines = open.slice(0, maxItems).map(f => {
      const echoIds = parseForeshadowEchoChapterIds(f.echoChapterIds)
      const refs = [f.plantChapterId != null ? t('foreshadowPlantRef', { chapter: chapterLabel(meta, f.plantChapterId, t) }) : '', echoIds.length ? t('foreshadowEchoRef', { chapter: echoIds.map(id => chapterLabel(meta, id, t)).join(' / ') }) : '', f.resolveChapterId != null ? t('foreshadowResolveRef', { chapter: chapterLabel(meta, f.resolveChapterId, t) }) : '', f.expectedResolveChapterId != null ? t('foreshadowExpectedRef', { chapter: chapterLabel(meta, f.expectedResolveChapterId, t) }) : ''].filter(Boolean).join(t('continuityListSeparator'))
      return t('foreshadowGlobalRow', { body: formatForeshadowLine(f, t), refs: refs ? t('foreshadowRefs', { text: refs }) : '' })
    })
    return [t('foreshadowGlobalHeading'), ...lines].join('\n')
  }
  const currentOrder = chapterOrder(meta, currentChapterId), parts = [t('foreshadowTaskHeading')], seenTask = new Set<string>()
  type Task = 'plant' | 'echo' | 'resolve' | 'overdue'
  const taskKeys: Record<Task, RegisteredContextKey> = { plant: 'foreshadowTaskPlant', echo: 'foreshadowTaskEcho', resolve: 'foreshadowTaskResolve', overdue: 'foreshadowTaskOverdue' }
  const pushTask = (kind: Task, f: Foreshadow, instruction: string) => { const key = `${kind}:${f.id ?? f.name}`; if (seenTask.has(key)) return; seenTask.add(key); parts.push(t('foreshadowTaskRow', { kind: t(taskKeys[kind]), body: formatForeshadowLine(f, t), instruction })) }
  for (const f of open) {
    if (f.plantChapterId === currentChapterId) pushTask('plant', f, t('foreshadowPlantInstruction'))
    if (parseForeshadowEchoChapterIds(f.echoChapterIds).includes(currentChapterId)) pushTask('echo', f, t('foreshadowEchoInstruction'))
    if (f.resolveChapterId === currentChapterId || (f.resolveChapterId == null && f.expectedResolveChapterId === currentChapterId)) pushTask('resolve', f, t('foreshadowResolveInstruction'))
  }
  if (currentOrder != null) {
    const overdue = open.filter(f => { if (seenTask.has(`resolve:${f.id ?? f.name}`)) return false; const dueOrder = chapterOrder(meta, f.expectedResolveChapterId); return dueOrder != null && dueOrder < currentOrder })
    for (const f of overdue.slice(0, 8)) pushTask('overdue', f, t('foreshadowOverdueInstruction', { chapter: chapterLabel(meta, f.expectedResolveChapterId, t) }))
    const upcoming = open.filter(f => { const dueOrder = chapterOrder(meta, f.expectedResolveChapterId); return dueOrder != null && dueOrder > currentOrder && dueOrder-currentOrder <= 3 })
    const upcomingOnly = upcoming.filter(f => !seenTask.has(`resolve:${f.id ?? f.name}`))
    if (upcomingOnly.length) { parts.push(t('foreshadowUpcomingHeading')); for (const f of upcomingOnly.slice(0, 8)) parts.push(t('foreshadowUpcomingRow', { name: f.name, chapter: chapterLabel(meta, f.expectedResolveChapterId, t) })) }
  }
  return parts.length > 1 ? parts.join('\n') : ''
}
