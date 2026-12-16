import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { changeLanguage, setLang } from '../../src/i18n'
import { db } from '../../src/lib/db/schema'
import { createWorkspace } from '../../src/lib/workspace/create-workspace'
import { buildShortNovelPromptV1, type ShortNovelArtifactKindV1 } from '../../src/lib/short-novel/prompts'
import { generateShortNovelCandidateV1, adoptShortNovelCandidateV1, readPendingShortNovelCandidateV1 } from '../../src/lib/agent/run/short-novel-durable'
import { ensureShortNovelProductionV1, buildShortNovelManuscriptSnapshotV1, inspectShortNovelCompletionV1, publishShortNovelReleaseV1, readShortNovelReleaseManifestV1, renderShortNovelReleaseJsonV1, renderShortNovelReleaseMarkdownV1, renderShortNovelReleaseTextV1, assertShortNovelReviewEvidenceV1 } from '../../src/lib/short-novel/service'
import { canonRowResourceKeysV1, UNCACHED_CANON_RESOURCE_PROVIDER_V1 } from '../../src/lib/context-gateway/canon-provider'
import { verifiedResourceReadPresentationV1 } from '../../src/lib/context-gateway/resource-presentation'
import { readShortNovelManuscriptContextV1 } from '../../src/lib/short-novel/context'
import { parseShortNovelBriefV1 } from '../../src/lib/short-novel/contracts'
import ShortNovelFields from '../../src/components/short-novel/ShortNovelFields'
import type { LangCode } from '../../src/i18n/catalog'
import { SHORT_NOVEL_MESSAGES, ShortNovelMessageErrorV1, shortNovelCardForLocaleV1, shortNovelFailureTextV1, shortNovelNoticeTextV1, shortNovelTranslatorV1 } from '../../src/i18n/short-novel'
import { validateMessageCatalogs } from '../../src/i18n/core'
import legacy from '../fixtures/i18n/short-novel-legacy-prompts-v1.json'
import type { ChatMessage, ShortNovelBriefV1, ShortNovelReviewIssueV1 } from '../../src/lib/types'

const locales: LangCode[] = ['zh-CN', 'en', 'fr', 'de', 'it', 'es']
const oldUrl = location.href
let host: HTMLDivElement, root: Root
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeEach(async () => {
  history.replaceState(null, '', '/'); setLang('zh-CN')
  await db.delete(); await db.open()
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); db.close(); setLang('zh-CN'); history.replaceState(null, '', oldUrl); vi.unstubAllEnvs(); vi.restoreAllMocks() })

it('preserves the Chinese request snapshots, with the v3 scene plan bound to the current work budget', () => {
  expect(legacy.cases.map(sample => sample.input.kind)).toEqual(['brief', 'story-design', 'scene-plan', 'chapter-draft', 'continuity-review', 'targeted-rewrite'])
  for (const sample of legacy.cases) {
    const input = { ...sample.input, kind: sample.input.kind as ShortNovelArtifactKindV1, issue: sample.input.issue as ShortNovelReviewIssueV1 }
    if (input.kind !== 'scene-plan') {
      expect(buildShortNovelPromptV1(input)).toEqual(sample.messages)
      continue
    }
    expect(() => buildShortNovelPromptV1(input)).toThrow('章节计划缺少当前作品的目标字数与章数')
    const messages = buildShortNovelPromptV1({ ...input, planTarget: { words: 5000, chapters: 3 } })
    expect(messages).toEqual([sample.messages[0], {
      role: 'user',
      content: '生成章节计划 JSON 数组，数量必须等于 Brief.chapterCount。每项字段严格且仅为：stableKey, order, title, purpose, viewpoint, openingPressure, conflict, turn, exitState, targetWordCount。数组元素没有 version 字段，绝对不要添加 version、characters、scenes 或其他键。每项必须精确采用这个 JSON 形状：{"stableKey":"chapter-1","order":0,"title":"非空标题","purpose":"非空文本","viewpoint":"非空文本","openingPressure":"非空文本","conflict":"非空文本","turn":"非空文本","exitState":"非空文本","targetWordCount":1666}。stableKey/order 从 chapter-1/order=0 连续递增；targetWordCount 使用 JSON 数字，每章至少 500 字。按情节分配 3 章的预算，输出前逐章相加并调整至合计 5000 字，不能丢掉整除余数；每章包含目标、冲突、转折、离场状态，开头尽快施压，高潮前不给出最终答案。',
    }])
  }
})
it('six dictionaries have the same complete message and placeholder contract', () => {
  expect(validateMessageCatalogs(SHORT_NOVEL_MESSAGES, locales)).toEqual([])
})

for (const locale of locales) describe(locale, () => {
  const t = shortNovelTranslatorV1(locale)
  const workTitle = 'Studio 42', premise = 'A courier races to deliver a letter before midnight.'
  const native = (text: string) => { if (locale !== 'zh-CN') expect(text).not.toMatch(/\p{Script=Han}/u) }
  async function fixture() {
    return createWorkspace({ name: workTitle, description: premise, genres: [], targetWordCount: 5000, status: 'drafting' }, { purpose: 'independent-work', kind: 'novel', novelProfile: 'short', preferredChapterCount: 3, locale })
  }
  function brief(): ShortNovelBriefV1 {
    return { version: 1, premise: premise, coreChange: t('coreChange'), dominantEmotion: t('dominantEmotion'), pointOfView: 'third-limited', tense: 'past', audience: t('defaultAudience'), storyPromise: t('storyPromise'), mustKeep: [], forbidden: [], targetWordCount: 5000, chapterCount: 3 }
  }
  it('forms, format recovery and validation errors switch without changing any authored value', async () => {
    const payload = brief(); payload.premise = '作者原文 « manuscript » {name}'; const text = JSON.stringify(payload), change = vi.fn()
    await act(async () => { await changeLanguage(locale); root.render(<ShortNovelFields kind="brief" text={text} onChange={change} />) })
    expect(host.querySelector('[aria-label="' + t('premise') + '"]')?.getAttribute('aria-label')).toBe(t('premise'))
    expect(host.querySelector<HTMLTextAreaElement>('[data-short-field="premise"] textarea')?.value).toBe(payload.premise)
    expect(change).not.toHaveBeenCalled()
    await act(async () => root.render(<ShortNovelFields kind="brief" text="{ invalid" onChange={change} />))
    expect(host.textContent).toContain(t('formatNeedsRepair')); native(host.textContent ?? '')
    let failure: unknown
    try { parseShortNovelBriefV1({ version: '1' }) } catch (cause) { failure = cause }
    expect(failure).toBeInstanceOf(ShortNovelMessageErrorV1); native(shortNovelFailureTextV1(locale, failure))
    expect(shortNovelFailureTextV1(locale, new Error('供应商原始错误'))).toBe(locale === 'zh-CN' ? '供应商原始错误' : t('failure'))
  })
  it('the real six-stage durable lifecycle uses native requests, survives language changes, and exports immutable author content', async () => {
    const { scope } = await fixture()
    const initial = await buildShortNovelManuscriptSnapshotV1(scope)
    expect(initial.chapters).toHaveLength(3); initial.chapters.forEach(chapter => native(chapter.title))
    const requests: ChatMessage[][] = []
    async function produce(kind: ShortNovelArtifactKindV1, payload: unknown, options: { chapterKey?: string; issueKey?: string } = {}) {
      const generated = await generateShortNovelCandidateV1({ scope, locale, artifactKind: kind, ...options, authorInstruction: premise, runAI: async messages => { requests.push(structuredClone(messages)); messages.forEach(m => native(m.content)); return JSON.stringify(payload) } })
      const record = JSON.stringify(generated.candidate)
      // A switch cannot mutate the existing candidate, or turn adoption into another model call.
      await changeLanguage(locale === 'de' ? 'fr' : 'de'); db.close(); await db.open()
      const pending = await readPendingShortNovelCandidateV1({ scope })
      expect(pending?.candidate).toEqual(JSON.parse(record))
      await adoptShortNovelCandidateV1({ scope, runId: generated.snapshot.run.id, authorPayload: payload as never })
      return generated
    }
    await produce('brief', brief())
    const design = { version: 1, protagonist: t('protagonist'), desire: t('desire'), pressure: t('openingPressure'), escalation: [t('escalation')], irreversibleTurn: t('irreversibleTurn'), climaxChoice: t('climaxChoice'), endingImage: t('endingImage'), aftertaste: t('aftertaste'), thematicQuestion: t('question') }
    await produce('story-design', design)
    const plan = Array.from({ length: 3 }, (_, i) => ({ stableKey: `chapter-${i + 1}`, order: i, title: t('chapterNumber', { number: i + 1 }), purpose: t('purpose') + ' ' + (i + 1), viewpoint: t('chapterViewpoint'), openingPressure: t('openingPressure'), conflict: t('conflict'), turn: t('turn'), exitState: t('exitState'), targetWordCount: i === 2 ? 1666 : 1667 }))
    await produce('scene-plan', plan)
    const planRequest = requests.slice(-1)[0]!.find(message => message.role === 'user')!.content
    expect(planRequest).toMatch(/"targetWordCount"\s*:\s*1666\b/)
    expect(planRequest).toContain('5000')
    expect(planRequest).toMatch(/\b3\b/)
    expect(planRequest).not.toContain('1667')
    const snapshot = await buildShortNovelManuscriptSnapshotV1(scope)
    const hash = snapshot.manuscriptHash
    const registered = await readShortNovelManuscriptContextV1({ projectId: scope.projectId, scope, locale })
    native(registered)
    if (locale !== 'zh-CN') {
      const node = snapshot.outlineNodes.find(row => row.type === 'chapter')!
      const keys = await canonRowResourceKeysV1('outlineNodes', { ...node }, locale)
      const read = await UNCACHED_CANON_RESOURCE_PROVIDER_V1.read({ scope: { ...scope, worldGroupId: null }, locale, resourceKey: keys.fields.summary, depth: 'full', maxTokens: 10000 })
      expect(read.content).toBe(node.summary)
      const presented = await verifiedResourceReadPresentationV1(read, locale)
      native(presented.content)
      expect(JSON.parse(presented.content)).toMatchObject({ purpose: plan[0].purpose, targetWordCount: plan[0].targetWordCount })
    }
    expect((await buildShortNovelManuscriptSnapshotV1(scope)).manuscriptHash).toBe(hash)
    const prefix = premise
    const content = prefix + '\n\n' + '·'.repeat(1667 - prefix.replace(/\s+/g, '').length)
    for (const card of plan) await produce('chapter-draft', { version: 1, chapterKey: card.stableKey, title: card.title, content }, { chapterKey: card.stableKey })
    const issue = { stableKey: 'issue-1', severity: 'major', category: 'continuity', chapterKeys: ['chapter-1'], evidence: (locale === 'de' ? '„' : locale === 'fr' || locale === 'it' || locale === 'es' ? '«' : '“') + plan[0].purpose + (locale === 'de' ? '“' : locale === 'fr' || locale === 'it' || locale === 'es' ? '»' : '”'), problem: t('problem'), suggestion: t('suggestion'), status: 'open' }
    const foreignChapterQuote = shortNovelCardForLocaleV1(locale, snapshot.chapters[1].summary).split('\n')[0]
    expect(() => assertShortNovelReviewEvidenceV1({ version: 1, summary: t('reviewAll'), strengths: [], issues: [{ ...issue, evidence: '“' + foreignChapterQuote + '”' } as ShortNovelReviewIssueV1] }, snapshot.chapters)).toThrow()
    await produce('continuity-review', { version: 1, summary: t('reviewAll'), strengths: [t('storyDesign')], issues: [issue] })
    await produce('targeted-rewrite', { version: 1, chapterKey: 'chapter-1', title: plan[0].title, content }, { chapterKey: 'chapter-1', issueKey: 'issue-1' })
    await produce('continuity-review', { version: 1, summary: t('reviewAll'), strengths: [t('storyDesign')], issues: [] })
    const report = await inspectShortNovelCompletionV1(scope)
    for (const notice of [...report.blockerNotices ?? [], ...report.warningNotices ?? []]) native(shortNovelNoticeTextV1(locale, notice))
    expect(report.ready).toBe(true)
    const production = await ensureShortNovelProductionV1(scope)
    const release = await publishShortNovelReleaseV1({ scope, expectedRevision: production.revision })
    const frozen = release.manifestJson, manifest = await readShortNovelReleaseManifestV1(scope, release.id)
    expect(renderShortNovelReleaseMarkdownV1(manifest)).toContain(prefix)
    expect(renderShortNovelReleaseTextV1(manifest)).toContain(prefix)
    expect(JSON.parse(renderShortNovelReleaseJsonV1(manifest))).toEqual(JSON.parse(frozen))
    expect((await db.creationReleases.get(release.id))?.manifestJson).toBe(frozen)
    expect(requests).toHaveLength(9)
    expect((await db.works.get(scope.workId))?.title).toBe(workTitle)
  }, 30000)
})

it('only a complete compiled card is projected; arbitrary author text stays byte for byte', () => {
  const author = '目标：这是作者自写的段落\nNo implicit translation.'
  expect(shortNovelCardForLocaleV1('fr', author)).toBe(author)
  const compiled = '目标：A\n开场压力：B\n冲突：C\n转折：D\n离场状态：E\n视角：F\n字数预算：1667'
  expect(shortNovelCardForLocaleV1('de', compiled)).not.toMatch(/\p{Script=Han}/u)
  expect(shortNovelCardForLocaleV1('zh-CN', compiled)).toBe(compiled)
})
