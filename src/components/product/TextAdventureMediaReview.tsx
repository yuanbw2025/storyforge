import { productProductionText, productProductionVisualLabel, type ProductProductionKey } from '../../i18n/product-production'
import { useProductProductionText } from './ProductProductionNotice'
import type { LangCode } from '../../i18n/catalog'
import { useEffect, useState } from 'react'
import {
  readTextAdventureMediaAssetBytesV1,
  type ProductProductionReviewArtifactV1,
  type TextAdventureMediaAssetV1,
} from '../../lib/product-production/service'
import { isTextAdventureReadableGlyphViolationV1 } from '../../lib/product-production/text-adventure-quality'
import type { WorkspaceScope } from '../../lib/types'

export function visualReviewRepairTargets(artifact: ProductProductionReviewArtifactV1 | undefined): Array<{
  artifactKey: string
  verdict: string
  issues: Array<{ severity: string; category: string; detail: string; recommendation: string }>
}> {
  if (!artifact?.payload || typeof artifact.payload !== 'object' || Array.isArray(artifact.payload)) return []
  const reviews = (artifact.payload as Record<string, unknown>).reviews
  if (!Array.isArray(reviews)) return []
  return reviews.flatMap(value => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return []
    const row = value as Record<string, unknown>
    if (typeof row.artifactKey !== 'string' || !Array.isArray(row.issues)) return []
    const issues = row.issues.flatMap(issueValue => {
      if (!issueValue || typeof issueValue !== 'object' || Array.isArray(issueValue)) return []
      const issue = issueValue as Record<string, unknown>
      return typeof issue.severity === 'string' && typeof issue.category === 'string'
        && typeof issue.detail === 'string' && typeof issue.recommendation === 'string'
        ? [{
            severity: isTextAdventureReadableGlyphViolationV1(issue) ? 'blocking' : issue.severity,
            category: issue.category,
            detail: issue.detail,
            recommendation: issue.recommendation,
          }]
        : []
    })
    const verdict = String(row.verdict ?? '')
    return verdict === 'revise' || verdict === 'replace' || verdict === 'human-review'
      || issues.some(issue => issue.severity === 'blocking')
      ? [{ artifactKey: row.artifactKey, verdict, issues }]
      : []
  })
}

export function TextAdventureMediaThumbnail(props: { scope: WorkspaceScope; asset: TextAdventureMediaAssetV1 }) {
  const { productText } = useProductProductionText()
  const identity = `${props.scope.projectId}:${props.scope.worldId}:${props.scope.workId}:`
    + `${props.asset.assetKey}:${props.asset.blobObjectId}:${props.asset.contentHash}`
  const [loaded, setLoaded] = useState<{ identity: string; url: string } | null>(null)
  const [failedIdentity, setFailedIdentity] = useState<string | null>(null)
  const [expanded, setExpanded] = useState(false)
  useEffect(() => {
    let active = true
    let objectUrl = ''
    setFailedIdentity(null)
    setExpanded(false)
    void readTextAdventureMediaAssetBytesV1({ scope: props.scope, asset: props.asset })
      .then(data => {
        if (!active) return
        objectUrl = URL.createObjectURL(new Blob([data], { type: props.asset.mimeType }))
        setLoaded({ identity, url: objectUrl })
      })
      .catch(() => { if (active) setFailedIdentity(identity) })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [identity, props.asset, props.scope])
  useEffect(() => {
    if (!expanded) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExpanded(false)
    }
    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [expanded])
  const url = loaded?.identity === identity ? loaded.url : ''
  if (failedIdentity === identity) return <div className="flex min-h-40 items-center justify-center bg-error/5 text-[10px] text-error">{productText('panels0')}</div>
  if (!url) return <div className="flex min-h-40 items-center justify-center bg-bg-surface text-[10px] text-text-muted">{productText('panels1')}</div>
  const altText = String(props.asset.metadata.altText ?? '')
  return <>
    <div className="relative flex min-h-40 items-center justify-center bg-bg-surface p-2">
      <img src={url} alt={altText} className="max-h-[32rem] w-full object-contain" data-testid={`text-adventure-media-image-${props.asset.artifactKey}`} />
      <button type="button" onClick={() => setExpanded(true)} className="absolute bottom-3 right-3 rounded border border-border bg-bg-base/90 px-2 py-1 text-[10px] text-text-primary shadow" aria-label={productText('panels2', { p0: props.asset.artifactKey })}>{productText('panels3')}</button>
    </div>
    {expanded && <div role="dialog" aria-modal="true" aria-label={productText('panels4', { p0: props.asset.artifactKey })} className="fixed inset-0 z-50 flex flex-col bg-black/90 p-4" data-testid={`text-adventure-media-lightbox-${props.asset.artifactKey}`}>
      <div className="mb-3 flex items-center justify-between gap-3 text-xs text-white"><span>{props.asset.artifactKey} {productText('panels5')}</span><div className="flex gap-2"><a href={url} target="_blank" rel="noreferrer" className="rounded border border-white/40 px-3 py-1.5">{productText('panels6')}</a><button type="button" onClick={() => setExpanded(false)} className="rounded border border-white/40 px-3 py-1.5">{productText('panels7')}</button></div></div>
      <img src={url} alt={altText} className="min-h-0 flex-1 object-contain" />
    </div>}
  </>
}

interface MediaRequirementDisplayV1 {
  artifactKey: string
  mediaKind: string
  sceneTag: string
  beatKey: string
  prompt: string
  altText: string
  width: number
  height: number
  characterAnchorRefs: string[]
  hardConstraints: string[]
}

export function mediaRequirementDisplay(
  artifacts: ProductProductionReviewArtifactV1[],
): Map<string, MediaRequirementDisplayV1> {
  const artifact = artifacts.find(item => item.artifactKey === 'media.requirements')
  if (!artifact?.payload || typeof artifact.payload !== 'object' || Array.isArray(artifact.payload)) return new Map()
  const visual = (artifact.payload as Record<string, unknown>).visual
  if (!Array.isArray(visual)) return new Map()
  return new Map(visual.flatMap(value => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return []
    const item = value as Record<string, unknown>
    if (typeof item.artifactKey !== 'string' || typeof item.mediaKind !== 'string'
      || typeof item.sceneTag !== 'string' || typeof item.beatKey !== 'string'
      || typeof item.prompt !== 'string' || typeof item.altText !== 'string'
      || !Number.isFinite(item.width) || !Number.isFinite(item.height)
      || !Array.isArray(item.characterAnchorRefs) || !Array.isArray(item.hardConstraints)) return []
    return [[item.artifactKey, {
      artifactKey: item.artifactKey, mediaKind: item.mediaKind,
      sceneTag: item.sceneTag, beatKey: item.beatKey, prompt: item.prompt, altText: item.altText,
      width: Number(item.width), height: Number(item.height),
      characterAnchorRefs: item.characterAnchorRefs.filter((key): key is string => typeof key === 'string'),
      hardConstraints: item.hardConstraints.filter((rule): rule is string => typeof rule === 'string'),
    }] as const]
  }))
}

interface MediaVisualReviewDisplayV1 {
  verdict: string
  scores: Record<string, number> | null
  issues: Array<{ severity: string; category: string; detail: string; recommendation: string }>
}

export function mediaVisualReviewDisplay(
  artifacts: ProductProductionReviewArtifactV1[],
): Map<string, MediaVisualReviewDisplayV1> {
  const artifact = artifacts.find(item => item.artifactKey === 'quality.visual-review')
  if (!artifact?.payload || typeof artifact.payload !== 'object' || Array.isArray(artifact.payload)) return new Map()
  const reviews = (artifact.payload as Record<string, unknown>).reviews
  if (!Array.isArray(reviews)) return new Map()
  return new Map(reviews.flatMap(value => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return []
    const item = value as Record<string, unknown>
    if (typeof item.artifactKey !== 'string' || typeof item.verdict !== 'string' || !Array.isArray(item.issues)) return []
    const scores = item.scores && typeof item.scores === 'object' && !Array.isArray(item.scores)
      ? Object.fromEntries(Object.entries(item.scores as Record<string, unknown>)
          .filter((entry): entry is [string, number] => typeof entry[1] === 'number')) : null
    const issues = item.issues.flatMap(issueValue => {
      if (!issueValue || typeof issueValue !== 'object' || Array.isArray(issueValue)) return []
      const issue = issueValue as Record<string, unknown>
      return typeof issue.severity === 'string' && typeof issue.category === 'string'
        && typeof issue.detail === 'string' && typeof issue.recommendation === 'string'
        ? [{ severity: issue.severity, category: issue.category, detail: issue.detail, recommendation: issue.recommendation }]
        : []
    })
    return [[item.artifactKey, { verdict: item.verdict, scores, issues }] as const]
  }))
}

export function mediaArtifactPurposeLabel(artifactKey: string, locale: LangCode = 'zh-CN'): string {
  const productText = (key: ProductProductionKey) => productProductionText(locale, key)
  return ({
    'media.visual.001': productText('panels8'), 'media.visual.002': productText('panels9'),
    'media.visual.003': productText('panels10'), 'media.visual.004': productText('panels11'),
    'media.visual.005': productText('panels12'), 'media.visual.006': productText('panels13'),
    'media.visual.007': productText('panels14'), 'media.visual.008': productText('panels15'),
    'media.visual.009': productText('panels16'), 'media.visual.010': productText('panels17'),
    'media.visual.011': productText('panels18'), 'media.visual.012': productText('panels19'),
  } as Record<string, string>)[artifactKey] ?? productText('panels20')
}

export function TextAdventureMediaEvidence({ asset, requirement, visualReview }: {
  asset: TextAdventureMediaAssetV1
  requirement?: MediaRequirementDisplayV1
  visualReview?: MediaVisualReviewDisplayV1
}) {
  const { lang, productText } = useProductProductionText()
  const actualWidth = Number(asset.metadata.width ?? 0)
  const actualHeight = Number(asset.metadata.height ?? 0)
  return <div className="mt-3 grid gap-2 rounded border border-border bg-bg-surface p-3" data-testid={`text-adventure-media-contract-${asset.artifactKey}`}>
    <p><strong>{productText('panels21')}</strong>{mediaArtifactPurposeLabel(asset.artifactKey, lang)} · {productProductionVisualLabel(requirement?.mediaKind ?? asset.mediaKind, lang)}</p>
    <p><strong>{productText('panels22')}</strong>{requirement?.sceneTag ?? String(asset.metadata.sceneTag ?? '—')} / {requirement?.beatKey ?? '—'}</p>
    <p><strong>{productText('panels23')}</strong>{requirement ? `${requirement.width}×${requirement.height}` : '—'} / {actualWidth > 0 && actualHeight > 0 ? `${actualWidth}×${actualHeight}` : '—'}</p>
    <p><strong>{productText('panels24')}</strong>{requirement?.altText ?? String(asset.metadata.altText ?? '—')}</p>
    <p><strong>{productText('panels25')}</strong>{requirement?.characterAnchorRefs.join(productText('listSeparator')) || productText('panels26')}</p>
    <div><strong>{productText('panels27')}</strong>{requirement?.hardConstraints.length ? <ul className="mt-1 grid gap-1 text-text-muted">{requirement.hardConstraints.map(rule => <li key={rule}>· {rule}</li>)}</ul> : <span className="text-text-muted">{productText('panels26')}</span>}</div>
    <div className={`rounded border p-2 ${visualReview?.verdict === 'accept' ? 'border-success/30 bg-success/5' : 'border-accent/30 bg-accent/5'}`}>
      <p><strong>{productText('visualQaHeading')}</strong>{visualReview ? productProductionVisualLabel(visualReview.verdict, lang) : productText('panels28')}</p>
      {visualReview?.scores && (
        <dl className="mt-1 grid grid-cols-2 gap-1 text-text-muted">
          {Object.entries(visualReview.scores).map(([key, score]) => (
            <div key={key}>
              <dt className="inline">{productProductionVisualLabel(key, lang)}</dt>
              <dd className="ml-1 inline font-semibold text-text-primary">{score.toLocaleString(lang)}/5</dd>
            </div>
          ))}
        </dl>
      )}
      {visualReview?.issues.length ? (
        <ul className="mt-2 grid gap-1">
          {visualReview.issues.map((issue, index) => (
            <li key={`${issue.category}:${index}`} className={issue.severity === 'blocking' ? 'text-error' : 'text-accent'}>
              <strong>{productProductionVisualLabel(issue.severity, lang)} · {productProductionVisualLabel(issue.category, lang)}{productText('labelSeparator')}</strong>{issue.detail}
              <span className="block pl-3 text-text-muted">{productText('panels29')}{issue.recommendation}</span>
            </li>
          ))}
        </ul>
      ) : visualReview && <p className="mt-1 text-success">{productText('panels30')}</p>}
    </div>
  </div>
}
