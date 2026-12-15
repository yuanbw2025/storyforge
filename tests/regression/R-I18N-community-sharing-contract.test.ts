import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import gold from '../fixtures/i18n/community-sharing-v1.json'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { canonicalCommunityMessage, CommunityRequestError, CommunitySharingError, CommunityUploadPausedError, type CommunitySharingErrorKey } from '../../src/i18n/community-sharing-error'
import { COMMUNITY_SHARING_CATALOGS, communitySharingFailureText, communitySharingOriginalDiagnostic, translateCommunitySharing as t } from '../../src/i18n/community-sharing'
import { projectSelectedBookAnalysisV1 } from '../../src/lib/community-works/public-snapshot'
import { assertUnchangedPublicSnapshotV1, sealPublicSnapshotV1 } from '../../src/lib/community-works/snapshot-seal'
import type { Reference, ReferenceAnalysisRun, ReferenceChunkAnalysis } from '../../src/lib/types/reference'

beforeEach(() => { vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_COMMUNITY_NETWORK_OR_MODEL') })) })
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); vi.unstubAllGlobals() })

it.each(gold.errors)('$key retains its actual old Chinese refusal, Error name and immutable parameter identity', item => {
  const cause = new CommunitySharingError(item.key as CommunitySharingErrorKey, item.params)
  expect(cause.message).toBe(item.message); expect(cause.name).toBe(item.name)
  if (item.params) { expect(cause.params).toEqual(item.params); expect(Object.isFrozen(cause.params)).toBe(true) }
})
it.each(gold.requests)('actual legacy HTTP $status/$code message and recovery fields remain exact', item => {
  const cause = new CommunityRequestError(item.status, item.code)
  expect(cause.message).toBe(item.message); expect(cause.name).toBe(item.name)
  expect(cause.status).toBe(item.status); expect(cause.code).toBe(item.code)
})
it.each(SUPPORTED_LOCALES)('%s translates every finite refusal and retains only an explicit original diagnostic for arbitrary/unknown HTTP data', locale => {
  for (const item of gold.errors) {
    const cause = new CommunitySharingError(item.key as CommunitySharingErrorKey, item.params)
    const text = communitySharingFailureText(locale, { cause, fallback: 'previewFailed' })
    expect(text).toBe(t(locale, item.key as CommunitySharingErrorKey, item.params))
    if (locale !== 'zh-CN') expect(text).not.toMatch(/\p{Script=Han}/u)
    expect(communitySharingOriginalDiagnostic(cause)).toBeUndefined()
  }
  for (const item of gold.requests) {
    const cause = new CommunityRequestError(item.status, item.code)
    const generic = cause.key === 'errorRequestFailed'
    const primary = communitySharingFailureText(locale, { cause, fallback: 'submitFailed' })
    expect(primary).toBe(generic ? t(locale, 'errorRequestUnavailable') : t(locale, cause.key, cause.params))
    if (locale !== 'zh-CN') expect(primary).not.toMatch(/\p{Script=Han}/u)
    expect(communitySharingOriginalDiagnostic(cause)).toBe(generic ? item.message : undefined)
  }
  const arbitrary = new Error(gold.errors[0].message)
  expect(communitySharingFailureText(locale, { cause: arbitrary, fallback: 'previewFailed' })).toBe(t(locale, 'previewFailed'))
  expect(communitySharingOriginalDiagnostic(arbitrary)).toBe(arbitrary.message)
  const forged = { key: 'errorRights', message: gold.errors.find(item => item.key === 'errorRights')!.message }
  expect(communitySharingFailureText(locale, { cause: forged, fallback: 'operationFailed' })).toBe(t(locale, 'operationFailed'))
})
it.each(SUPPORTED_LOCALES)('%s retains the actual original AbortError while displaying its owned pause in the selected language', locale => {
  const cause = new CommunityUploadPausedError()
  expect(cause).toBeInstanceOf(DOMException); expect(cause.name).toBe(gold.paused.name); expect(cause.message).toBe(gold.paused.message)
  expect(communitySharingFailureText(locale, { cause, fallback: 'submitFailed' })).toBe(t(locale, 'errorUploadPaused'))
  expect(communitySharingOriginalDiagnostic(cause)).toBeUndefined()
})
it('canonical messages retain original ungrouped values and never retain a mutable caller parameter record', () => {
  const params = { limit: 2000 }, cause = new CommunitySharingError('errorAppealReason', params); params.limit = 1
  expect(cause.params).toEqual({ limit: 2000 }); expect(cause.message).toBe('请填写不超过 2000 字的申诉理由。')
  for (const item of gold.parts) expect(canonicalCommunityMessage('part', { number: item.number })).toBe(item.message)
})

const reference = { id: 21, projectId: 1, workId: 10, title: '作者原书 {title} 😀', author: '作者原名', genre: '作者流派', fileHash: 'private-original-source' } as Reference
const run = { id: 31, projectId: 1, workId: 10, referenceId: 21, version: 2, depth: 'deep', status: 'active', sourceFilename: 'private.txt', fileHash: 'private-original-source' } as ReferenceAnalysisRun
const chunks = [
  { referenceId: 21, analysisRunId: 31, chunkIndex: 0, label: '', openingTechnique: '作者分析一 {value} 😀', rawExcerpt: 'Private original excerpt' },
  { referenceId: 21, analysisRunId: 31, chunkIndex: 1, label: '作者标签 {label} 😀', openingTechnique: '作者分析二', rawExcerpt: 'Private original excerpt two' },
  { referenceId: 21, analysisRunId: 31, chunkIndex: 999, label: '', openingTechnique: '作者分析三', rawExcerpt: 'Private original excerpt three' },
] as ReferenceChunkAnalysis[]
const input = { reference, run, chunks, selectedChunkIndices: [0, 1, 999], selectedDimensions: ['openingTechnique'] as const, authorCommentary: '作者点评 {commentary} 😀', publicRightsConfirmed: true }

it.each(SUPPORTED_LOCALES)('%s creates native owned fallback labels while sealing exactly the captured content and retaining all author values/legacy default bytes', async locale => {
  const original = JSON.stringify(input), build = (language: typeof locale) => projectSelectedBookAnalysisV1({ ...input, partLabel: ordinal => t(language, 'part', { number: ordinal }) })
  const snapshot = build(locale), entries = snapshot.dimensions.find(item => item.key === 'openingTechnique')!.entries
  expect(entries.map(entry => entry.label)).toEqual([t(locale, 'part', { number: 1 }), '作者标签 {label} 😀', t(locale, 'part', { number: 1000 })])
  expect(entries.map(entry => entry.text)).toEqual(chunks.map(chunk => chunk.openingTechnique))
  expect(snapshot.book).toEqual({ title: reference.title, author: reference.author, genre: reference.genre })
  expect(snapshot.authorCommentary).toBe(input.authorCommentary); expect(JSON.stringify(input)).toBe(original)
  const legacy = projectSelectedBookAnalysisV1(input).dimensions.find(item => item.key === 'openingTechnique')!.entries
  expect(legacy[0].label).toBe(gold.parts[0].message); expect(legacy[2].label).toBe(gold.parts[1].message)
  const serialized = JSON.stringify(snapshot)
  for (const value of ['private.txt', 'private-original-source', 'Private original excerpt', 'partLabel', 'locale']) expect(serialized).not.toContain(value)
  const seal = await sealPublicSnapshotV1(snapshot), before = JSON.stringify(seal)
  const otherLocale = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length]
  // Re-reading with the captured creation language verifies the same bytes.
  await expect(assertUnchangedPublicSnapshotV1(seal, build(locale))).resolves.toBeUndefined(); expect(JSON.stringify(seal)).toBe(before)
  const other = build(otherLocale)
  if (JSON.stringify(other) === serialized) await expect(assertUnchangedPublicSnapshotV1(seal, other)).resolves.toBeUndefined()
  else await expect(assertUnchangedPublicSnapshotV1(seal, other)).rejects.toThrow(canonicalCommunityMessage('errorPreviewChanged'))
  await expect(assertUnchangedPublicSnapshotV1(seal, { ...snapshot, authorCommentary: 'Author changed content' })).rejects.toBeInstanceOf(CommunitySharingError)
  expect(JSON.stringify(seal)).toBe(before)
})
it('keeps canonical identity dependencies pure and future service/projector text in resources', () => {
  const thin = 'src/i18n/community-sharing-error.ts', ast = ts.createSourceFile(thin, readFileSync(thin, 'utf8'), ts.ScriptTarget.Latest, true)
  const imports = ast.statements.filter(ts.isImportDeclaration).filter(node => !node.importClause?.isTypeOnly).map(node => (node.moduleSpecifier as ts.StringLiteral).text)
  expect(imports).toEqual(['./domains/community-sharing/zh-CN.json', './message-contract.mjs'])
  for (const file of [thin, 'src/lib/community-works/client.ts', 'src/lib/community-works/local-preview.ts', 'src/lib/community-works/public-snapshot.ts', 'src/lib/community-works/snapshot-seal.ts']) {
    const ast = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true)
    const visit = (node: ts.Node) => {
      if (ts.isNewExpression(node) && ['Error', 'TypeError', 'RangeError', 'SyntaxError', 'URIError', 'ReferenceError', 'EvalError', 'AggregateError', 'DOMException'].includes(node.expression.getText(ast))) {
        expect(node.arguments?.some(argument => ts.isStringLiteralLike(argument) || ts.isTemplateExpression(argument)), file).toBe(false)
      }
      if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) expect(node.text, file).not.toMatch(/\p{Script=Han}/u)
      ts.forEachChild(node, visit)
    }; visit(ast)
  }
  for (const locale of SUPPORTED_LOCALES) expect(Object.keys(COMMUNITY_SHARING_CATALOGS[locale])).toEqual(Object.keys(COMMUNITY_SHARING_CATALOGS['zh-CN']))
})
