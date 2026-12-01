import { productProductionMessage as notice, ProductProductionUiError, type ProductProductionUiText } from '../../i18n/product-production'
import { useProductProductionText, ProductProductionNotice } from './ProductProductionNotice'
import { useState } from 'react'
import type { TextAdventureContentRevisionV1 } from '../../lib/types'
import type { ProductProductionReviewArtifactV1 } from '../../lib/product-production/service'
import { parseTextAdventureContentRevisionV1 } from '../../lib/product-production/contracts'
import { isTextContentRevisionKeyV1 } from '../../lib/product-production/text-content-revision'
import { canonicalProductProductionJsonV2 } from '../../lib/product-production/hash'
import { downloadTextFile } from '../../lib/export/text-export'

export function parseTextAdventureRevisionFileV1(text: string, buildNumber: number): TextAdventureContentRevisionV1[] {
  if (text.length > 1_200_000) throw new ProductProductionUiError(notice('panels31'))
  const value = JSON.parse(text)
  if (value?.schema !== 'storyforge.text-adventure-content-revision' || value.version !== 1
    || value.buildNumber !== buildNumber || !Array.isArray(value.revisions)
    || value.revisions.length < 1 || value.revisions.length > 24
    || Object.keys(value).sort().join(',') !== 'buildNumber,revisions,schema,version') throw new ProductProductionUiError(notice('panels32'))
  const revisions = value.revisions.map(parseTextAdventureContentRevisionV1)
  if (revisions.some((item: TextAdventureContentRevisionV1) => !isTextContentRevisionKeyV1(item.artifactKey))
    || new Set(revisions.map((item: TextAdventureContentRevisionV1) => item.artifactKey)).size !== revisions.length) throw new ProductProductionUiError(notice('panels33'))
  return revisions
}

export default function TextAdventureContentRevisionPanel(props: {
  buildNumber: number
  artifacts: ProductProductionReviewArtifactV1[]
  imageCount: number
  busy: boolean
  onSubmit: (revisions: TextAdventureContentRevisionV1[]) => void
}) {
  const { productText } = useProductProductionText()
  const [revisions, setRevisions] = useState<TextAdventureContentRevisionV1[]>([])
  const [error, setError] = useState<ProductProductionUiText>('')
  const [confirmed, setConfirmed] = useState(false)
  const load = async (file: File) => {
    setError(''); setRevisions([]); setConfirmed(false)
    try {
      if (file.size > 2_400_000) throw new ProductProductionUiError(notice('panels31'))
      const parsed = parseTextAdventureRevisionFileV1(await file.text(), props.buildNumber)
      const changed = parsed.filter(revision => {
        const original = props.artifacts.find(row => row.artifactKey === revision.artifactKey)
        if (!original || original.contentHash !== revision.expectedArtifactHash || original.version !== revision.expectedArtifactVersion) throw new ProductProductionUiError(notice('panels34'))
        return canonicalProductProductionJsonV2(original.payload) !== canonicalProductProductionJsonV2(JSON.parse(revision.authorDraftJson))
      })
      if (!changed.length) throw new ProductProductionUiError(notice('panels35'))
      setRevisions(changed)
    } catch (cause) { setError(cause instanceof Error ? cause : new Error(String(cause))) }
  }
  const download = async () => {
    setError('')
    const revisions = props.artifacts.filter(row => isTextContentRevisionKeyV1(row.artifactKey)).map(row => ({
      artifactKey: row.artifactKey, expectedArtifactVersion: row.version, expectedArtifactHash: row.contentHash,
      note: productText('panels36'), authorDraftJson: JSON.stringify(row.payload, null, 2),
    }))
    try {
      await downloadTextFile(JSON.stringify({ schema: 'storyforge.text-adventure-content-revision', version: 1,
        buildNumber: props.buildNumber, revisions }, null, 2), productText('panels37', { p0: props.buildNumber }), 'application/json')
    } catch (cause) { setError(cause instanceof Error ? cause : new Error(String(cause))) }
  }
  return <details className="mt-4 rounded border border-border bg-bg-base p-4" data-testid="text-adventure-batch-content-revision">
    <summary className="cursor-pointer text-xs font-semibold">{productText('panels38')}</summary>
    <p className="mt-3 text-xs leading-6 text-text-muted">{productText('panels39')}</p>
    <button type="button" disabled={props.busy} onClick={download} className="mt-3 rounded border border-border px-3 py-2 text-xs">{productText('panels40')}</button>
    <label className="mt-3 grid gap-2 text-xs">{productText('panels41')}<input type="file" accept="application/json,.json" disabled={props.busy}
      aria-label={productText('panels42')} onChange={event => { const file = event.target.files?.[0]; if (file) void load(file); event.target.value = '' }} /></label>
    {error && <ProductProductionNotice role="alert" className="mt-3 text-xs text-error" value={error} failure />}
    {revisions.length > 0 && <><p className="mt-3 text-xs">{productText('loadedRevisions', { p0: revisions.length, p1: props.imageCount })}</p>
      <ul className="mt-2 space-y-1 text-xs text-text-muted">{revisions.map(item => <li key={item.artifactKey}>{item.note}</li>)}</ul>
      <label className="mt-3 flex items-start gap-2 text-xs leading-6"><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} />{productText('panels46')}</label>
      <button type="button" disabled={props.busy || !confirmed} onClick={() => props.onSubmit(revisions)} className="mt-3 rounded bg-accent px-4 py-2 text-xs text-white disabled:opacity-40">{productText('panels47')}</button>
    </>}
  </details>
}
