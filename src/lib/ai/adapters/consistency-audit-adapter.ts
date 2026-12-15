import { ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import type { LangCode } from '../../../i18n/catalog'
import { translateProseGeneration } from '../../../i18n/prose-generation'
import type { ChatMessage } from '../../types'
import type { ConsistencySystemTextV1 } from '../../consistency/finding-messages'
import { formatQualityReviewAnchorsV1, qualityReviewAnchorsV1 } from '../../prose/quality-review'

export type ConsistencyAuditMode = 'fast' | 'deep'
export type ConsistencySeverity = 'hard' | 'risk' | 'unknown'

export const CONSISTENCY_AUDIT_PROMPT_VERSION_V1 = 'consistency-evidence-audit-v5'
// Freeze the shared catalog's numbering rules for this audit protocol.
const AUDIT_ANCHOR_VERSION = 'whole-chapter-quality-review-v10'

export interface ConsistencyCitationPositionV1 {
  sourceKey: 'currentChapter' | 'canonAssertions' | 'itemLedger'
  versionHash: string
  start: number
  end: number
}

export interface ConsistencyAuditCitationSourceV1 extends ConsistencyCitationPositionV1 {
  sourceType: 'canon' | 'observation'
  sourceId: number
  text: string
}

export interface ConsistencyFinding {
  /** Deterministic system text only; the model parser never copies this field. */
  systemText?: ConsistencySystemTextV1
  category: string
  severity: ConsistencySeverity
  quote: string
  anchorId?: string
  /** The selected ID resolved, but redundant model text differed; never a hard finding. */
  citationWarning?: boolean
  evidence: Array<{
    sourceType: 'canon' | 'observation' | 'chapter' | 'summary'
    sourceId: number
    quote: string
    anchorId?: string
    position?: ConsistencyCitationPositionV1
  }>
  reason: string
  suggestion?: string
}

export interface ConsistencyAuditResult {
  mode: ConsistencyAuditMode
  findings: ConsistencyFinding[]
}

function evidenceHeading(chapterTitle: string, locale: LangCode): string {
  return translateProseGeneration(locale, 'consistencyEvidenceHeading', { title: chapterTitle })
}

/** Offsets are measured in the actual delivered request language, in UTF16. */
export function consistencyAuditEvidenceOffsetV1(chapterTitle: string, locale: LangCode = 'zh-CN'): number {
  return evidenceHeading(chapterTitle, locale).length
}

export function buildConsistencyAuditPrompt(args: {
  locale?: LangCode
  mode: ConsistencyAuditMode
  chapterTitle: string
  chapterContent: string
  evidenceContext: string
  citationSources?: readonly ConsistencyAuditCitationSourceV1[]
  cognitionCatalog?: string
  lifecycleCatalog?: string
}): ChatMessage[] {
  const locale = args.locale ?? 'zh-CN'
  const t = (key: Parameters<typeof translateProseGeneration>[1], params?: Parameters<typeof translateProseGeneration>[2]) => translateProseGeneration(locale, key, params)
  const focus = t(args.mode === 'fast' ? 'consistencyFocusFast' : 'consistencyFocusDeep')
  const allowedCitations = ['canon', 'observation'].map(type => {
    const ids = args.citationSources?.filter(source => source.sourceType === type).map(source => source.sourceId)
    return ids?.length ? t('consistencyCitationType', { type, ids: ids.join(',') }) : ''
  }).filter(Boolean).join(t('consistencyCitationJoin'))
  return [
    { role: 'system', content: t('consistencySystem', { version: CONSISTENCY_AUDIT_PROMPT_VERSION_V1, focus }) },
    { role: 'user', content: t('consistencyUser', {
      heading: evidenceHeading(args.chapterTitle, locale), evidence: args.evidenceContext,
      citations: allowedCitations || t('consistencyNone'),
      cognition: args.cognitionCatalog || t('consistencyCognitionEmpty'),
      lifecycle: args.lifecycleCatalog || t('consistencyLifecycleEmpty'),
      chapter: args.chapterContent,
      anchors: formatQualityReviewAnchorsV1(args.chapterContent, AUDIT_ANCHOR_VERSION),
    }) },
  ]
}

function exactQuoteOffset(source: string, quote: string): number {
  const start = quote.trim() ? source.indexOf(quote) : -1
  if (start < 0 || source.indexOf(quote, start + 1) >= 0) throw new SfProjectCopyError("/source_f66c8d32eee5b843e0c023c0", 'Invalid or ambiguous evidence quote')
  return start
}

export function parseConsistencyAuditResult(args: {
  raw: string
  mode: ConsistencyAuditMode
  chapterContent: string
  chapterVersionHash: string
  sources: readonly ConsistencyAuditCitationSourceV1[]
}): ConsistencyAuditResult | null {
  const start = args.raw.indexOf('{')
  const end = args.raw.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  try {
    const parsed = JSON.parse(args.raw.slice(start, end + 1)) as { findings?: unknown }
    if (!Array.isArray(parsed.findings)) return null
    const anchors = new Map(qualityReviewAnchorsV1(args.chapterContent, AUDIT_ANCHOR_VERSION).map(anchor => [anchor.anchorId, anchor]))
    const sources = new Map(args.sources.map(source => [`${source.sourceType}:${source.sourceId}`, source]))
    if (sources.size !== args.sources.length) return null
    const currentQuote = (value: Record<string, unknown>): {
      quote: string; anchorId?: string; start?: number; citationWarning?: boolean
    } => {
      if (Object.prototype.hasOwnProperty.call(value, 'anchorId')) {
        const anchor = typeof value.anchorId === 'string' ? anchors.get(value.anchorId) : undefined
        if (!anchor) throw new SfProjectCopyError("/source_460726198a38841c3db36756", 'Invalid chapter anchor')
        return { quote: anchor.quote, anchorId: anchor.anchorId, start: anchor.start,
          ...(value.quote !== undefined && value.quote !== anchor.quote ? { citationWarning: true } : {}) }
      }
      return { quote: typeof value.quote === 'string' ? value.quote.trim() : '' }
    }
    const findings = parsed.findings.map((raw): ConsistencyFinding => {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new SfProjectCopyError("/source_6fedb77a028d674ccb99e223", 'Invalid finding')
      const item = raw as Record<string, unknown>
      const { quote, anchorId, citationWarning: targetWarning } = currentQuote(item)
      let citationWarning = targetWarning === true
      if (!quote || !args.chapterContent.includes(quote)
        || typeof item.category !== 'string' || !item.category.trim()
        || typeof item.reason !== 'string' || !item.reason.trim()
        || !['hard', 'risk', 'unknown'].includes(String(item.severity))
        || !Array.isArray(item.evidence)
        || (item.suggestion !== undefined && typeof item.suggestion !== 'string')) {
        throw new SfProjectCopyError("/source_847bf85bffa0d70c5d61ca1a", 'Invalid finding contract or prose anchor')
      }
      const evidence = item.evidence.map((entry): ConsistencyFinding['evidence'][number] => {
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) throw new SfProjectCopyError("/source_5a954a9c1eb1bdb7f59711e2", 'Invalid evidence')
        const value = entry as Record<string, unknown>
        if (!Number.isSafeInteger(value.sourceId) || (value.sourceId as number) < 0) throw new SfProjectCopyError("/source_e80dba9406aac1ecbffd97cf", 'Invalid evidence identity')
        const sourceId = value.sourceId as number
        if (value.sourceType === 'chapter' && sourceId === 0) {
          const cited = currentQuote(value)
          const start = cited.start ?? exactQuoteOffset(args.chapterContent, cited.quote)
          citationWarning ||= cited.citationWarning === true
          return {
            sourceType: 'chapter', sourceId, quote: cited.quote,
            ...(cited.anchorId ? { anchorId: cited.anchorId } : {}),
            position: { sourceKey: 'currentChapter', versionHash: args.chapterVersionHash, start, end: start + cited.quote.length },
          }
        }
        if (Object.prototype.hasOwnProperty.call(value, 'anchorId')) throw new SfProjectCopyError("/source_0a0180ab1ffc94f007090dff", 'External evidence cannot use chapter anchors')
        if (value.sourceType !== 'canon' && value.sourceType !== 'observation') throw new SfProjectCopyError("/source_6ce5db28ee437ce07268c6c2", 'Unbound evidence type')
        const source = sources.get(`${value.sourceType}:${sourceId}`)
        if (!source || typeof value.quote !== 'string') throw new SfProjectCopyError("/source_164d8b3d1b9c3c0b8e3fc94e", 'Unbound evidence identity')
        const start = source.start + exactQuoteOffset(source.text, value.quote)
        return {
          sourceType: source.sourceType, sourceId, quote: value.quote,
          position: { sourceKey: source.sourceKey, versionHash: source.versionHash, start, end: start + value.quote.length },
        }
      })
      const requested = item.severity as ConsistencySeverity
      const severity: ConsistencySeverity = citationWarning || (requested === 'hard' && evidence.length === 0) ? 'unknown' : requested
      return {
        category: item.category.trim(),
        severity,
        quote,
        ...(anchorId ? { anchorId } : {}),
        ...(citationWarning ? { citationWarning: true } : {}),
        evidence,
        reason: item.reason.trim(),
        suggestion: (item.suggestion as string | undefined)?.trim() || undefined,
      }
    })
    return { mode: args.mode, findings }
  } catch {
    return null
  }
}
