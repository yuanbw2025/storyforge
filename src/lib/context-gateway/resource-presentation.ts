import type { LangCode } from '../../i18n/catalog'
import { isLangCode } from '../../i18n/catalog'
import { estimateTokens } from '../ai/context-budget'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { hashCanonicalValue } from '../agent/run/hash'
import type { ContextResourceDescriptorV1, ContextResourceReadV1, ContextResourcePresentationMetadataV1, ContextResourcePresentationReadV1 } from '../registry/types'

type Depth = ContextResourceReadV1['depth']
export type ResourcePresentationBodiesV1 = Record<Depth, string>
const DEPTHS: readonly Depth[] = ['index', 'summary', 'focused', 'full']
const HASH = /^[a-f0-9]{64}$/
function fail(): never { throw new Error('I18N_RESOURCE_PRESENTATION_INTEGRITY') }

/** Display identity excludes the optional display envelope itself. Canon
 * metadata, source refs, scope, access policy and original hashes stay intact. */
export function canonicalResourceDescriptorV1(descriptor: ContextResourceDescriptorV1): ContextResourceDescriptorV1 {
  const { presentation: _presentation, ...canonical } = descriptor
  return canonical
}

/** Pure digest/render leaf; providers keep only this leaf alive in snapshots. */
export async function createResourcePresentationMetadataV1(
  descriptor: ContextResourceDescriptorV1,
  input: { locale: LangCode; catalogVersion: string; title: string; shortSummary: string; bodies: ResourcePresentationBodiesV1 },
): Promise<ContextResourcePresentationMetadataV1> {
  if (!isLangCode(input.locale) || input.locale === 'zh-CN' || !HASH.test(input.catalogVersion)) fail()
  const metadata = {
    version: 1 as const, locale: input.locale, catalogVersion: input.catalogVersion,
    canonicalDescriptorHash: await hashCanonicalValue(canonicalResourceDescriptorV1(descriptor)),
    title: input.title, shortSummary: input.shortSummary,
    tokenEstimate: { ...descriptor.tokenEstimate, ...Object.fromEntries(DEPTHS.map(depth => [depth, estimateTokens(input.bodies[depth])])) },
    depthHashes: Object.fromEntries(await Promise.all(DEPTHS.map(async depth => [depth, await sha256Text(input.bodies[depth])]))) as Record<Depth, string>,
  }
  return { ...metadata, metadataHash: await hashCanonicalValue(metadata) }
}

export async function verifiedResourcePresentationMetadataV1(descriptor: ContextResourceDescriptorV1, locale: LangCode) {
  const p = descriptor.presentation
  if (!p) return null
  const { metadataHash, ...metadata } = p
  if (locale === 'zh-CN' || p.locale !== locale || p.version !== 1 || !HASH.test(p.catalogVersion)
    || !HASH.test(metadataHash) || metadataHash !== await hashCanonicalValue(metadata)
    || p.canonicalDescriptorHash !== await hashCanonicalValue(canonicalResourceDescriptorV1(descriptor))
    || typeof p.title !== 'string' || typeof p.shortSummary !== 'string'
    || !DEPTHS.every(depth => HASH.test(p.depthHashes[depth]) && Number.isSafeInteger(p.tokenEstimate[depth]) && p.tokenEstimate[depth]! >= 0)) fail()
  return p
}

/** Native truncation always fits, including budgets smaller than the marker.
 * Array.from prevents cutting an author's supplementary character in half. */
export function capResourcePresentationV1(content: string, maxTokens: number, marker: string): string {
  if (!Number.isSafeInteger(maxTokens) || maxTokens < 1) fail()
  if (estimateTokens(content) <= maxTokens) return content
  if (estimateTokens(marker) > maxTokens) return ''
  const units = Array.from(content)
  let low = 0, high = units.length
  while (low < high) {
    const middle = Math.ceil((low + high) / 2)
    if (estimateTokens(units.slice(0, middle).join('') + marker) <= maxTokens) low = middle
    else high = middle - 1
  }
  return units.slice(0, low).join('') + marker
}

export async function createResourcePresentationReadV1(read: ContextResourceReadV1, bodies: ResourcePresentationBodiesV1, marker: string, maxTokens: number): Promise<ContextResourcePresentationReadV1> {
  const metadata = read.descriptor.presentation
  if (!metadata) fail()
  const content = capResourcePresentationV1(bodies[read.depth], maxTokens, marker)
  const contentHash = await sha256Text(content)
  return { version: 1, locale: metadata.locale, metadataHash: metadata.metadataHash, canonicalReadHash: read.contentHash,
    depth: read.depth, content, contentHash, tokenCount: estimateTokens(content), complete: contentHash === metadata.depthHashes[read.depth] }
}

export interface ResourcePresentationEvidenceV1 {
  metadata: ContextResourcePresentationMetadataV1
  read: ContextResourcePresentationReadV1
}

/** Persisted presentation evidence is self-consistent and bound to the exact
 * delivered body; the artifact receipt protects the whole envelope. */
export async function verifyResourcePresentationEvidenceV1(evidence: ResourcePresentationEvidenceV1, content: unknown): Promise<void> {
  const { metadata: m, read: r } = evidence
  const { metadataHash, ...metadata } = m
  if (m.version !== 1 || !isLangCode(m.locale) || m.locale === 'zh-CN' || !HASH.test(m.catalogVersion)
    || !HASH.test(m.canonicalDescriptorHash) || metadataHash !== await hashCanonicalValue(metadata)
    || r.version !== 1 || r.locale !== m.locale || r.metadataHash !== metadataHash || !DEPTHS.includes(r.depth)
    || !HASH.test(r.canonicalReadHash) || typeof content !== 'string' || r.content !== content
    || r.contentHash !== await sha256Text(content) || r.tokenCount !== estimateTokens(content)
    || r.complete !== (r.contentHash === m.depthHashes[r.depth])) fail()
}

/** Resolve only after the caller verifies canonical read integrity. Optional
 * selection metadata binds the rendered body to the actual selected catalog. */
export async function verifiedResourceReadPresentationV1(read: ContextResourceReadV1, locale: LangCode, selected = read.descriptor) {
  const metadata = await verifiedResourcePresentationMetadataV1(read.descriptor, locale)
  const selection = await verifiedResourcePresentationMetadataV1(selected, locale)
  const p = read.presentation
  if (Boolean(metadata) !== Boolean(selection) || metadata?.metadataHash !== selection?.metadataHash || Boolean(metadata) !== Boolean(p)) fail()
  if (!metadata || !p) return { title: read.descriptor.title, content: read.content, contentHash: read.contentHash, tokenCount: read.tokenCount, complete: read.depth === 'full' && read.contentHash === read.descriptor.contentHash }
  await verifyResourcePresentationEvidenceV1({ metadata, read: p }, p.content)
  if (p.version !== 1 || p.locale !== locale || p.depth !== read.depth || p.metadataHash !== metadata.metadataHash
    || p.canonicalReadHash !== read.contentHash || p.contentHash !== await sha256Text(p.content)
    || p.tokenCount !== estimateTokens(p.content) || p.complete !== (p.contentHash === metadata.depthHashes[read.depth])) fail()
  return { title: metadata.title, content: p.content, contentHash: p.contentHash, tokenCount: p.tokenCount, complete: p.complete,
    evidence: { metadata, read: p } }
}
