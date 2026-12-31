import currentChinese from '../../src/i18n/domains/prose-generation/zh-CN.json'
import { useCapturedLongformInstructions } from '../helpers/longform-legacy-library'
import { afterEach, describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { setLang } from '../../src/i18n'
import { prepareProseGenerationLocale, translateProseGeneration, createProseGenerationLocaleService, ProseGenerationError } from '../../src/i18n/prose-generation'
import { PROSE_GENERATION_CATALOGS } from '../../src/i18n/prose-generation-catalogs'
import sourceManifest from '../../src/i18n/catalog-source-hashes.json'
import { buildWholeChapterQualityReviewRequestV1, qualityReviewPromptVersionFromMessagesV1, QUALITY_REVIEW_PROMPT_VERSION_V1, parseWholeChapterQualityReviewV1, verifyWholeChapterQualityReviewV1, type QualityReviewModeV1 } from '../../src/lib/prose/quality-review'
import { buildQualityRevisionRequestV1 } from '../../src/lib/prose/quality-revision'
import { buildQualityRecheckRequestV1, parseQualityRecheckV1, verifyQualityRecheckV1, QUALITY_RECHECK_PROMPT_VERSION_V1 } from '../../src/lib/prose/quality-recheck'
import * as guidance from '../../src/lib/prose/scene-craft'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import { describeResolvedAIRequestSettingsV1, resolveRequestConfig } from '../../src/lib/ai/client'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { qualityAuthoringRequestV1 } from '../../src/lib/node-authoring/quality-execution'
import type { AuthoringNodeInstance } from '../../src/lib/node-authoring/contracts'
import legacy from '../fixtures/i18n/quality-request-legacy-v1.json'

const input = <T,>(kind: string): T => legacy.cases.find(row => row.kind === kind)!.input as unknown as T
const revision = () => structuredClone(input<Parameters<typeof buildQualityRevisionRequestV1>[0]>('revision'))
const recheck = () => structuredClone(input<Parameters<typeof buildQualityRecheckRequestV1>[0]>('recheck'))
const settings = describeResolvedAIRequestSettingsV1(resolveRequestConfig({ ...useAIConfigStore.getState().config, provider: 'ollama', model: 'synthetic-quality', maxTokens: 4000 }), false, { responseFormat: 'json_object' })
afterEach(() => setLang('zh-CN'))

describe('I18N · complete quality request contracts', () => {
  it.each(legacy.cases.map((row, index) => ({ row, index })))('preserves genuine old Chinese request $index ($row.kind)', async ({ row }) => {
    useCapturedLongformInstructions('prose-generation', currentChinese)
    let actual: unknown
    if (row.kind === 'review') actual = await buildWholeChapterQualityReviewRequestV1(row.input as unknown as Parameters<typeof buildWholeChapterQualityReviewRequestV1>[0])
    else if (row.kind === 'revision') actual = buildQualityRevisionRequestV1(row.input as unknown as Parameters<typeof buildQualityRevisionRequestV1>[0])
    else actual = await buildQualityRecheckRequestV1(row.input as unknown as Parameters<typeof buildQualityRecheckRequestV1>[0])
    expect(await hashCanonicalValue(actual)).toBe(row.hash)
  })

  it('keeps the three original shared Chinese guidance exports byte-identical', async () => {
    for (const [key, hash] of Object.entries(legacy.guidanceHashes)) expect(await hashCanonicalValue(guidance[key as keyof typeof legacy.guidanceHashes])).toBe(hash)
  })

  it.each(SUPPORTED_LOCALES.flatMap(locale => (['quality', 'style', 'readability'] as const).map(mode => ({ locale, mode }))))('$locale / $mode sends the complete review contract and exact original leaves', async ({ locale, mode }) => {
    const original = 'The door stayed closed.\nThey waited. 😀 {authorOnly}'
    const request = await buildWholeChapterQualityReviewRequestV1({ locale, mode, chapterTitle: 'Permission', chapterText: original, registeredContext: 'Only one key exists.', authorRequest: 'Keep the uncertainty. {notASlot}' })
    expect(request.targetTextHash).toBe(await hashCanonicalValue(original))
    expect(request.messages[1].content).toContain(original)
    expect(request.messages[1].content).toContain('Only one key exists.')
    expect(request.messages[1].content).toContain('Keep the uncertainty. {notASlot}')
    expect(request.messages[0].content).toContain(translateProseGeneration(locale, 'sceneReview'))
    expect(request.messages[0].content).toContain('expectation|agency|causality|system-payoff|voice|repetition|pace|continuity')
    expect(qualityReviewPromptVersionFromMessagesV1(request.messages)).toBe(QUALITY_REVIEW_PROMPT_VERSION_V1)
    if (locale !== 'zh-CN') expect(JSON.stringify(request.messages)).not.toMatch(/\p{Script=Han}/u)
    const report = await parseWholeChapterQualityReviewV1({ raw: JSON.stringify({ summary: 'Synthetic suggestion only.', strengths: [], issues: [{ dimension: 'causality', confidence: 'uncertain', anchorId: 'p1', reason: 'The prerequisite is unclear.', suggestion: 'Ask the author to confirm it.' }] }), mode, chapterText: original, targetTextHash: request.targetTextHash, messages: request.messages, responseCompletion: 'complete', settings, createdAt: 1, promptVersion: qualityReviewPromptVersionFromMessagesV1(request.messages) })
    expect(report.issues[0].quote).toBe(original.split('\n')[0])
    expect(await verifyWholeChapterQualityReviewV1(report, original, request.messages)).toBe(true)
    await expect(parseWholeChapterQualityReviewV1({ raw: JSON.stringify({ summary: 'Synthetic.', strengths: [], issues: [{ dimension: 'causality', confidence: 'suggestion', anchorId: 'invented', reason: 'A claim.', suggestion: 'A change.' }] }), mode, chapterText: original, targetTextHash: request.targetTextHash, messages: request.messages, responseCompletion: 'complete', settings })).rejects.toThrow()
  })

  it.each(SUPPORTED_LOCALES)('%s revision and nested recheck keep scope, protocol, frozen numbers and actual prompt versions', async locale => {
    await prepareProseGenerationLocale(locale)
    const r = revision(), before = structuredClone(r)
    const messages = buildQualityRevisionRequestV1({ ...r, locale })
    expect(r).toEqual(before)
    expect(messages[0].content).toContain(translateProseGeneration(locale, 'sceneRevision'))
    expect(messages[0].content).toContain('1234')
    expect(messages[1].content).toContain(JSON.stringify(r.plan.allowedSpans))
    expect(messages[1].content).toContain(JSON.stringify(r.plan.protectedQuotes))
    const check = recheck(), original = structuredClone(check)
    const checked = await buildQualityRecheckRequestV1({ ...check, locale })
    expect(check).toEqual(original)
    expect(checked[0].content).toContain(translateProseGeneration(locale, 'sceneReview'))
    expect(checked[0].content).toContain(translateProseGeneration(locale, 'sceneRecheck'))
    expect(qualityReviewPromptVersionFromMessagesV1(checked)).toBe(QUALITY_REVIEW_PROMPT_VERSION_V1)
    const shape = JSON.parse(checked[0].content.split('\n').slice(-1)[0])
    expect(Object.keys(shape).sort()).toEqual(['outcomes', 'review'])
    expect(shape.outcomes.map((row: { issueId: string }) => row.issueId)).toEqual(check.plan.issueIds)
    expect(shape.outcomes[0].status).toBe('improved|unchanged|uncertain')
    expect(checked[1].content).toContain(check.candidateText)
    if (locale !== 'zh-CN') expect(JSON.stringify([...messages, ...checked])).not.toMatch(/\p{Script=Han}/u)
    const report = await parseQualityRecheckV1({ raw: JSON.stringify({ review: { summary: 'A synthetic recheck.', strengths: [], issues: [] }, outcomes: [{ issueId: check.plan.issueIds[0], status: 'uncertain', anchorId: 'p1', reason: 'Author judgment is still required.' }] }), plan: check.plan, candidateText: check.candidateText, messages: checked, settings, completion: 'complete', createdAt: 1 })
    expect(report.promptVersion).toBe(QUALITY_RECHECK_PROMPT_VERSION_V1)
    expect(report.review.reviewer.promptVersion).toBe(QUALITY_REVIEW_PROMPT_VERSION_V1)
    expect(await verifyQualityRecheckV1(report, check.plan, check.candidateText, checked)).toBe(true)
  })

  it.each(SUPPORTED_LOCALES)('%s keeps authored Chinese and brace-like content verbatim without recursive interpolation', async locale => {
    await prepareProseGenerationLocale(locale)
    const r = revision(); r.originalText = '作者原稿 {guidance}'; r.registeredContext = '作者资料 {version}'; r.plan.authorRequest = '保留作者要求 {request}'
    r.plan.protectedQuotes = ['原文保护 {protected}']; r.report.strengths = ['原评审 {text}']
    const actual = buildQualityRevisionRequestV1({ ...r, locale })
    for (const leaf of [r.originalText, r.registeredContext, r.plan.authorRequest, ...r.plan.protectedQuotes, ...r.report.strengths]) expect(actual[1].content).toContain(leaf)
    if (locale !== 'zh-CN') expect(actual[0].content).not.toMatch(/\p{Script=Han}/u)
    const node = { config: { request: '原要求 {request}' } } as unknown as AuthoringNodeInstance
    const nodeRequest = qualityAuthoringRequestV1(node, [{ semantic: 'control.prompt', content: '作者模板 {prompt}' }] as Parameters<typeof qualityAuthoringRequestV1>[1], locale)
    expect(nodeRequest).toContain('原要求 {request}')
    expect(nodeRequest).toContain('作者模板 {prompt}')
  })

  it.each(SUPPORTED_LOCALES)('%s localizes request rejections without weakening frozen report checks', async locale => {
    await prepareProseGenerationLocale(locale)
    await expect(buildWholeChapterQualityReviewRequestV1({ locale, mode: 'unknown' as QualityReviewModeV1, chapterTitle: '', chapterText: 'Text', registeredContext: '' })).rejects.toThrow(translateProseGeneration(locale, 'qualityInvalidMode'))
    await expect(buildWholeChapterQualityReviewRequestV1({ locale, mode: 'quality', chapterTitle: '', chapterText: '  ', registeredContext: '' })).rejects.toThrow(translateProseGeneration(locale, 'qualityEmptyReview'))
    const r = revision(); r.plan.reportHash = 'd'.repeat(64)
    expect(() => buildQualityRevisionRequestV1({ ...r, locale })).toThrow(translateProseGeneration(locale, 'qualityRevisionMismatch'))
    const c = recheck(); c.plan.reportHash = 'd'.repeat(64)
    await expect(buildQualityRecheckRequestV1({ ...c, locale })).rejects.toBeInstanceOf(ProseGenerationError)
    await expect(buildQualityRecheckRequestV1({ ...recheck(), locale, candidateText: '' })).rejects.toThrow(translateProseGeneration(locale, 'qualityEmptyRecheck'))
  })

  it('blocks incomplete or stale quality resources before atomic installation and allows an explicit retry', async () => {
    const resources = structuredClone(PROSE_GENERATION_CATALOGS)
    Reflect.deleteProperty(resources.es, 'sceneRecheck')
    let actual: Record<LangCode, unknown> = resources
    const service = createProseGenerationLocaleService(PROSE_GENERATION_CATALOGS['zh-CN'], { version: 1, catalogs: { 'domain:prose-generation': sourceManifest.catalogs['domain:prose-generation'] } }, async () => actual)
    await expect(service.prepare('es')).rejects.toThrow()
    expect(() => service.translate('es', 'sceneReview')).toThrow()
    expect(service.translate('zh-CN', 'sceneReview')).toBe(guidance.SCENE_REVIEW_GUIDANCE_V1)
    actual = PROSE_GENERATION_CATALOGS
    await service.prepare('es')
    expect(service.translate('es', 'sceneRecheck')).toBe(PROSE_GENERATION_CATALOGS.es.sceneRecheck)
  })

  it('captures the application language before asynchronous save, source reads or lock acquisition', () => {
    const cases = [
      ['src/components/editor/ReviewPanel.tsx', 'handleRunQuality'], ['src/components/editor/ReviewPanel.tsx', 'handleRevision'],
      ['src/lib/node-authoring/quality-execution.ts', 'executeQualityAuthoringNodeV1'], ['src/lib/node-authoring/quality-execution.ts', 'executeQualityRevisionAuthoringNodeV1'],
      ['src/lib/agent/run/quality-review-durable.ts', 'runWholeChapterQualityReviewV1'], ['src/lib/agent/run/quality-revision-durable.ts', 'runQualityRevisionV1'],
    ]
    for (const [file, name] of cases) {
      const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true)
      let body: ts.Block | undefined
      const find = (node: ts.Node) => {
        if (ts.isFunctionDeclaration(node) && node.name?.text === name) body = node.body
        if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === name && node.initializer && ts.isArrowFunction(node.initializer) && ts.isBlock(node.initializer.body)) body = node.initializer.body
        ts.forEachChild(node, find)
      }
      find(source)
      expect(body, name).toBeDefined()
      if (file === 'src/lib/node-authoring/quality-execution.ts') expect(body!.statements[0].getText(source), name).toBe('const locale = input.instructionLanguage?.locale ?? getLang()')
      else expect(body!.statements[0].getText(source), name).toMatch(/^const locale = (?:input\.locale \?\? )?getLang\(\)/)
    }
  })

  it('keeps Chinese parser literals only outside the closed request builders', () => {
    for (const [file, name] of [['quality-review', 'buildWholeChapterQualityReviewRequestV1'], ['quality-review', 'qualityReviewSystemGuidanceV1'], ['quality-revision', 'buildQualityRevisionRequestV1'], ['quality-recheck', 'buildQualityRecheckRequestV1']]) {
      const path = `src/lib/prose/${file}.ts`, source = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true)
      const declaration = source.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === name)
      expect(declaration).toBeDefined()
      const residual: string[] = []
      const visit = (node: ts.Node) => { if ((ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) && /\p{Script=Han}/u.test(node.text)) residual.push(node.text); ts.forEachChild(node, visit) }
      visit(declaration!)
      expect(residual, name).toEqual([])
    }
  })
})
