import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import type { Session } from '@supabase/supabase-js'
import type { CommunitySubmissionRow, submitSelectedSnapshot as Submit } from '../../src/lib/community-works/client'
import type { NovelPublicSnapshotV1 } from '../../src/lib/community-works/public-snapshot'
import CommunityShareFlow from '../../src/components/community-works/CommunityShareFlow'
import NovelSharePanel from '../../src/components/community-works/NovelSharePanel'
import AnalysisSharePanel from '../../src/components/community-works/AnalysisSharePanel'
import { DialogProvider } from '../../src/components/shared/Dialog'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { assertCommunityDimensionSources, communityDimensionLabel, communityStatusLabel, communityWorkGenreLabel, isKnownCommunityStatus, translateCommunitySharing as t } from '../../src/i18n/community-sharing'
import { CommunityRequestError } from '../../src/i18n/community-sharing-error'
import { FICTION_DIMENSIONS, FICTION_DIMENSION_LABELS } from '../../src/lib/types/import-session-data'
import { assertUnchangedPublicSnapshotV1 } from '../../src/lib/community-works/snapshot-seal'
import { db } from '../../src/lib/db/schema'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { stampNewRecord } from '../../src/lib/workspace/scope'
import { exportProjectJSON } from '../../src/lib/export/json-export'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import type { Chapter, OutlineNode } from '../../src/lib/types/outline'
import type { Reference, ReferenceAnalysisRun, ReferenceChunkAnalysis } from '../../src/lib/types/reference'

const fake = vi.hoisted(() => ({
  session: null as Session | null,
  auth: {
    getSession: vi.fn<() => Promise<{ data: { session: Session | null }; error: Error | null }>>(),
    onAuthStateChange: vi.fn((_callback: (event: string, session: Session | null) => void) => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    signInWithOtp: vi.fn<(_input: { email: string; options: { shouldCreateUser: boolean } }) => Promise<{ error: Error | null }>>(),
    verifyOtp: vi.fn<(_input: { email: string; token: string; type: 'email' }) => Promise<{ error: Error | null }>>(),
    signOut: vi.fn<() => Promise<{ error: Error | null }>>(),
  },
  read: vi.fn<(_session: Session) => Promise<CommunitySubmissionRow[]>>(),
  status: vi.fn<(_session: Session, _id: string) => Promise<{ submissionId: string; status: string }>>(),
  action: vi.fn<(_session: Session, _row: CommunitySubmissionRow, _action: 'withdraw' | 'appeal', _reason?: string) => Promise<{ status: string }>>(),
  submit: vi.fn<(...args: Parameters<typeof Submit>) => ReturnType<typeof Submit>>(),
  transmissions: [] as Parameters<typeof Submit>[0][],
}))
vi.mock('../../src/lib/community-works/client', () => {
  const client = { auth: fake.auth }
  return {
    communityAuth: () => client,
    communityClientConfig: () => ({ apiOrigin: 'https://community.example', storageOrigin: 'https://storage.example', supabaseUrl: 'https://storage.example', publishableKey: 'sb_publishable_test' }),
    readMySubmissions: fake.read, readMySubmissionStatus: fake.status, actOnMySubmission: fake.action, submitSelectedSnapshot: fake.submit,
  }
})
const mounted: { host: HTMLDivElement; root: Root }[] = []
// Load the actual lazy export/language graph before timing author interactions.
// Runtime cases keep the repository's unchanged 5-second local limit.
beforeAll(async () => { await Promise.all([
  import('../../src/lib/export/runtime-export-integrity'), import('../../src/lib/world-engine/source-receipt'), import('../../src/lib/work-cover/backup'),
  import('../../src/i18n/builtin-prompts'), import('../../src/i18n/builtin-workflows'), import('../../src/i18n/prose-generation'),
]) })
beforeEach(async () => {
  vi.stubEnv('DEV', true); vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL_IN_COMMUNITY_UI') }))
  window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN'); await db.delete(); await db.open()
  fake.session = null; fake.transmissions.length = 0
  fake.auth.getSession.mockReset().mockImplementation(async () => ({ data: { session: fake.session }, error: null }))
  fake.auth.onAuthStateChange.mockClear(); fake.auth.signInWithOtp.mockReset().mockResolvedValue({ error: null }); fake.auth.verifyOtp.mockReset().mockResolvedValue({ error: null }); fake.auth.signOut.mockReset().mockResolvedValue({ error: null })
  fake.read.mockReset().mockResolvedValue([]); fake.action.mockReset().mockResolvedValue({ status: 'withdrawn' }); fake.status.mockReset().mockResolvedValue({ submissionId, status: 'submitted' })
  fake.submit.mockReset().mockImplementation(async request => {
    const current = await request.currentSnapshot(); await assertUnchangedPublicSnapshotV1(request.seal, current)
    if (request.signal?.aborted) throw new DOMException('Synthetic preflight stopped', 'AbortError')
    fake.transmissions.push(request); request.onProgress?.(100); return { submissionId, status: 'submitted' }
  })
})
afterEach(async () => {
  for (const { host, root } of mounted.splice(0)) { await act(async () => root.unmount()); host.remove() }
  expect(fetch).not.toHaveBeenCalled(); setLang('zh-CN'); db.close(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks()
})
async function mount(child: ReactNode) {
  const host = document.createElement('div'); document.body.append(host); const root = createRoot(host); mounted.push({ host, root })
  await act(async () => root.render(<DialogProvider>{child}</DialogProvider>)); return { host, root }
}
const session = { access_token: 'synthetic-local-test-token', user: { id: '11111111-1111-4111-8111-111111111111' } } as Session
const submissionId = '22222222-2222-4222-8222-222222222222'
const snapshot: NovelPublicSnapshotV1 = { schemaVersion: 1, kind: 'novel', title: '作者标题 {title} 😀', description: '', genres: [], chapters: [{ title: '作者章节', content: '作者正文 {body} 😀' }] }
async function language(locale: LangCode) { await act(async () => { await changeLanguage(locale) }) }
async function settle(predicate: () => boolean) { for (let i = 0; i < 200; i++) { await act(async () => { await new Promise(resolve => setTimeout(resolve, 5)) }); if (predicate()) return } throw Error('Community UI did not settle') }
async function clickNode(node: HTMLElement) { await act(async () => node.click()) }
async function click(host: HTMLElement, label: string) { await settle(() => [...host.querySelectorAll('button')].some(node => node.textContent === label)); await clickNode([...host.querySelectorAll<HTMLButtonElement>('button')].find(node => node.textContent === label)!) }
function aria(host: HTMLElement, value: string) { return [...host.querySelectorAll<HTMLElement>('[aria-label]')].find(node => node.getAttribute('aria-label') === value) }
function field(host: HTMLElement, label: string) { const node = [...host.querySelectorAll('label')].find(node => node.firstChild?.textContent === label); const input = node?.querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('input,textarea,select'); if (!input) throw Error('Missing field:'+label); return input }
async function input(node: HTMLInputElement | HTMLTextAreaElement, value: string) { await act(async () => { Object.getOwnPropertyDescriptor(node instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value')!.set!.call(node, value); node.dispatchEvent(new Event('input', { bubbles: true })) }) }
async function rights(host: HTMLElement, locale: LangCode) { const label = [...host.querySelectorAll('label')].find(node => node.textContent?.trim() === t(locale, 'rightsConfirmation')); if (!label) throw Error('Missing rights checkbox:'+JSON.stringify({expected:t(locale,'rightsConfirmation'),labels:[...host.querySelectorAll('label')].map(node=>node.textContent)})); await clickNode(label.querySelector('input')!) }
function previewHash(host: HTMLElement, locale: LangCode) { return aria(host, t(locale, 'publicPreview'))?.querySelector('p')?.textContent?.match(/[0-9a-f]{64}/)?.[0] }
async function exportHash(id: number) { const data = await exportProjectJSON(id); data.exportedAt = 0; return hashCanonicalValue(data) }
function owned(host: HTMLElement, locale: LangCode, originals: readonly string[], drafts: readonly string[] = []) {
  const clone = host.cloneNode(true) as HTMLElement, allowed = new Set(originals)
  for (const leaf of clone.querySelectorAll<HTMLElement>('[data-i18n-origin]')) { expect(leaf.children.length).toBe(0); expect(allowed.has(leaf.textContent ?? ''), 'Unproven original leaf:'+leaf.textContent).toBe(true); leaf.remove() }
  const current = [...host.querySelectorAll<HTMLTextAreaElement>('textarea')], copies = [...clone.querySelectorAll('textarea')]
  for (const [index, textarea] of current.entries()) { if (textarea.value) expect(drafts).toContain(textarea.value); copies[index].textContent = '' }
  for (const node of clone.querySelectorAll('input')) node.removeAttribute('value')
  const text = clone.textContent + [...clone.querySelectorAll('[aria-label],[title],[placeholder]')].flatMap(node => ['aria-label', 'title', 'placeholder'].map(key => node.getAttribute(key) || '')).join(' ')
  if (locale !== 'zh-CN') expect(text).not.toMatch(/\p{Script=Han}/u)
}
function deferred<T>() { let resolve!: (value: T) => void, reject!: (cause: unknown) => void; const promise = new Promise<T>((done, fail) => { resolve = done; reject = fail }); return { promise, resolve, reject } }

it.each(SUPPORTED_LOCALES)('%s: real novel selection, preview hash and typed pen name survive a language change without new reads/auth/submission calls', async locale => {
  const f = await seedCurrentWorkspace('作者标题 {title} 😀', { genres: ['kehuan', '作者流派'] })
  await db.works.update(f.scope.workId, { description: '作者简介 {description} 😀' })
  for (const [index, title, content] of [[0, '作者章节', '作者正文 {body} 😀'], [1, '未选章节', '未选正文']] as const) {
    const outlineNodeId = await db.outlineNodes.add(stampNewRecord(f.scope, 'outlineNodes', { type: 'chapter', parentId: null, title, summary: '', order: index, createdAt: 1, updatedAt: 1 }, { owner: 'work' }) as OutlineNode) as number
    await db.chapters.add(stampNewRecord(f.scope, 'chapters', { outlineNodeId, title, content, notes: 'Private notes', wordCount: content.length, status: 'final', order: index, createdAt: 1, updatedAt: 1 }, { owner: 'work' }) as Chapter)
  }
  const before = await exportHash(f.scope.projectId), ui = await mount(<NovelSharePanel scope={f.scope} onClose={() => {}} />)
  await settle(() => !!aria(ui.host, t('zh-CN', 'chapterSelection')))
  expect([...ui.host.querySelectorAll<HTMLInputElement>('input[type=checkbox]')].every(node => !node.checked)).toBe(true)
  await clickNode(ui.host.querySelectorAll<HTMLInputElement>('input[type=checkbox]')[0]); await clickNode(ui.host.querySelectorAll<HTMLInputElement>('input[type=checkbox]')[1])
  await clickNode(aria(ui.host, t('zh-CN', 'chapterSelection'))!.querySelector('input')!); await rights(ui.host, 'zh-CN')
  await click(ui.host, t('zh-CN', 'buildPreview')); await settle(() => !!previewHash(ui.host, 'zh-CN'))
  const hash = previewHash(ui.host, 'zh-CN'), preview = aria(ui.host, t('zh-CN', 'publicPreview')), pen = field(ui.host, t('zh-CN', 'publicPenName')) as HTMLInputElement
  await input(pen, '作者笔名 {name} 😀'); const checkboxNodes = [...ui.host.querySelectorAll('input[type=checkbox]')]
  let reads = 0; const read = (row: Chapter) => { reads++; return row }; db.chapters.hook('reading', read)
  try { await language(locale); expect(reads).toBe(0) } finally { db.chapters.hook('reading').unsubscribe(read) }
  expect(aria(ui.host, t(locale, 'publicPreview'))).toBe(preview); expect(previewHash(ui.host, locale)).toBe(hash); expect(field(ui.host, t(locale, 'publicPenName'))).toBe(pen); expect(pen.value).toBe('作者笔名 {name} 😀')
  expect([...ui.host.querySelectorAll('input[type=checkbox]')]).toEqual(checkboxNodes); expect(fake.auth.getSession).toHaveBeenCalledTimes(1); expect(fake.auth.onAuthStateChange).toHaveBeenCalledTimes(1); expect(fake.submit).not.toHaveBeenCalled()
  owned(ui.host, locale, ['作者标题 {title} 😀', '作者简介 {description} 😀', '作者流派', '作者章节', '未选章节', '作者正文 {body} 😀'])
  expect(await exportHash(f.scope.projectId)).toBe(before); expect(ui.host.textContent).not.toContain('未选正文'); expect(ui.host.textContent).not.toContain('Private notes')
})
it.each(SUPPORTED_LOCALES)('%s: OTP draft and retained failure translate while each explicit auth request runs only once', async locale => {
  const ui = await mount(<CommunityShareFlow selectionRevision="auth" buildSnapshot={async () => snapshot} />)
  const email = field(ui.host, t('zh-CN', 'email')) as HTMLInputElement; await input(email, 'author+tag@example.test')
  const sending = deferred<{ error: Error | null }>(); fake.auth.signInWithOtp.mockReturnValueOnce(sending.promise)
  await click(ui.host, t('zh-CN', 'sendCode')); await language(locale); expect(field(ui.host, t(locale, 'email'))).toBe(email); expect(email.value).toBe('author+tag@example.test')
  expect(fake.auth.signInWithOtp).toHaveBeenCalledTimes(1); expect(fake.auth.signInWithOtp).toHaveBeenCalledWith({ email: 'author+tag@example.test', options: { shouldCreateUser: true } })
  await act(async () => sending.resolve({ error: null })); await settle(() => ui.host.textContent!.includes(t(locale, 'codeSent')))
  const code = field(ui.host, t(locale, 'emailCode')) as HTMLInputElement; await input(code, '123456')
  const verifying = deferred<{ error: Error | null }>(); fake.auth.verifyOtp.mockReturnValueOnce(verifying.promise); await click(ui.host, t(locale, 'verifySignIn'))
  const next = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length]; await language(next)
  await act(async () => verifying.resolve({ error: new Error('原始验证诊断 {cause}') })); await settle(() => !!ui.host.querySelector('[role=alert]'))
  expect(field(ui.host, t(next, 'emailCode'))).toBe(code); expect(code.value).toBe('123456'); expect(ui.host.querySelector('[role=alert]')!.textContent).toBe(t(next, 'codeVerifyFailed'))
  expect(ui.host.querySelector('details')!.open).toBe(false); expect(ui.host.querySelector('details pre')!.textContent).toBe('原始验证诊断 {cause}'); expect(fake.auth.verifyOtp).toHaveBeenCalledTimes(1)
  expect(fake.auth.verifyOtp).toHaveBeenCalledWith({ email: 'author+tag@example.test', token: '123456', type: 'email' }); expect(fake.auth.getSession).toHaveBeenCalledTimes(1); owned(ui.host, next, ['原始验证诊断 {cause}'])
})
it.each(SUPPORTED_LOCALES)('%s: late preview cannot resurrect after rights are revoked, including a later language commit', async locale => {
  fake.session = session; const pending = deferred<NovelPublicSnapshotV1>(), build = vi.fn(() => pending.promise)
  const ui = await mount(<CommunityShareFlow selectionRevision="rights" buildSnapshot={build} />)
  await rights(ui.host, 'zh-CN'); await click(ui.host, t('zh-CN', 'buildPreview')); await rights(ui.host, 'zh-CN'); await language(locale)
  await act(async () => pending.resolve(snapshot)); await settle(() => [...ui.host.querySelectorAll('button')].find(node => node.textContent === t(locale, 'buildPreview'))?.disabled === true)
  expect(aria(ui.host, t(locale, 'publicPreview'))).toBeUndefined(); expect(build).toHaveBeenCalledTimes(1); expect(fake.submit).not.toHaveBeenCalled(); expect(fake.transmissions).toEqual([])
})
it.each(SUPPORTED_LOCALES)('%s: revoking rights during actual local preflight aborts the existing client handoff and prevents transmission', async locale => {
  fake.session = session; const pending = deferred<NovelPublicSnapshotV1>(), build = vi.fn<(_locale?: LangCode) => Promise<NovelPublicSnapshotV1>>().mockResolvedValueOnce(snapshot).mockReturnValueOnce(pending.promise)
  const ui = await mount(<CommunityShareFlow selectionRevision="preflight" buildSnapshot={build} />)
  await rights(ui.host, 'zh-CN'); await click(ui.host, t('zh-CN', 'buildPreview')); await settle(() => !!previewHash(ui.host, 'zh-CN'))
  await input(field(ui.host, t('zh-CN', 'publicPenName')) as HTMLInputElement, 'Original pen name'); await click(ui.host, t('zh-CN', 'confirmSubmit')); expect(fake.submit).toHaveBeenCalledTimes(1)
  const request = fake.submit.mock.calls[0][0]; expect(request.signal?.aborted).toBe(false)
  await rights(ui.host, 'zh-CN'); await language(locale); expect(request.signal?.aborted).toBe(true)
  await act(async () => pending.resolve(snapshot)); await settle(() => !ui.host.textContent!.includes(t(locale, 'rechecking')))
  expect(fake.transmissions).toEqual([]); expect(aria(ui.host, t(locale, 'publicPreview'))).toBeUndefined(); expect(build.mock.calls.map(call => call[0])).toEqual(['zh-CN', 'zh-CN']); expect(ui.host.textContent).not.toContain(submissionId)
})
it.each(SUPPORTED_LOCALES)('%s: an unknown HTTP code has native recovery and an exact collapsed diagnostic after a language change', async locale => {
  const pending = deferred<NovelPublicSnapshotV1>(), cause = new CommunityRequestError(503, '原始服务代码 {code}'), build = vi.fn(() => pending.promise)
  const ui = await mount(<CommunityShareFlow selectionRevision="failure" buildSnapshot={build} />)
  await rights(ui.host, 'zh-CN'); await click(ui.host, t('zh-CN', 'buildPreview')); await language(locale)
  await act(async () => pending.reject(cause)); await settle(() => !!ui.host.querySelector('[role=alert]'))
  expect(ui.host.querySelector('[role=alert]')!.textContent).toBe(t(locale, 'errorRequestUnavailable'))
  expect(ui.host.querySelector('details')!.open).toBe(false); expect(ui.host.querySelector('details pre')!.textContent).toBe(cause.message)
  expect(build).toHaveBeenCalledTimes(1); expect(fake.submit).not.toHaveBeenCalled(); owned(ui.host, locale, [cause.message])
})
it.each(SUPPORTED_LOCALES)('%s: actual analysis reader and upload preflight keep the preview creation language and immutable public bytes', async locale => {
  fake.session = session
  const f = await seedCurrentWorkspace('作者工作区')
  const referenceId = await db.references.add(stampNewRecord(f.scope, 'references', { title: '作者原书', author: '作者原名', genre: '作者流派', type: 'story', note: 'Private reference note', url: '', fileHash: 'a'.repeat(64), createdAt: 1, updatedAt: 1 }, { owner: 'work' }) as Reference) as number
  const runId = await db.referenceAnalysisRuns.add(stampNewRecord(f.scope, 'referenceAnalysisRuns', { referenceId, version: 2, status: 'active', depth: 'deep', sourceFilename: 'private.txt', fileHash: 'a'.repeat(64), totalChars: 100, sourceKind: 'research', usageScope: 'analysis-only', rightsNote: '', rightsConfirmed: true, rightsDeclaredAt: 1, expectedChunks: 1, completedChunks: 1, progress: 100, analysisSummary: 'Private analysis summary', createdAt: 1, updatedAt: 1 }, { owner: 'work' }) as ReferenceAnalysisRun) as number
  await db.referenceChunkAnalysis.add(stampNewRecord(f.scope, 'referenceChunkAnalysis', { referenceId, analysisRunId: runId, chunkIndex: 0, label: '', openingTechnique: '作者的分析 {body} 😀', rawExcerpt: 'Private original excerpt', createdAt: 1 }, { owner: 'work' }) as ReferenceChunkAnalysis)
  const reference = (await db.references.get(referenceId))!, run = (await db.referenceAnalysisRuns.get(runId))!, chunks = await db.referenceChunkAnalysis.where('analysisRunId').equals(runId).toArray(), before = await exportHash(f.scope.projectId)
  await language(locale); const ui = await mount(<AnalysisSharePanel reference={reference} run={run} chunks={chunks} onClose={() => {}} />)
  await settle(() => !ui.host.querySelector('fieldset')?.disabled)
  const checkboxes = [...ui.host.querySelectorAll<HTMLInputElement>('input[type=checkbox]')]; expect(checkboxes).toHaveLength(14); expect(checkboxes.every(node => !node.checked)).toBe(true)
  await clickNode(checkboxes[0]); await clickNode(checkboxes[2]) // openingTechnique follows narrativeStyle.
  const commentary = field(ui.host, t(locale, 'commentaryLabel')) as HTMLTextAreaElement; await input(commentary, '作者点评 {commentary} 😀')
  await rights(ui.host, locale); await click(ui.host, t(locale, 'buildPreview')); await settle(() => !!previewHash(ui.host, locale))
  const hash = previewHash(ui.host, locale), preview = aria(ui.host, t(locale, 'publicPreview')), pen = field(ui.host, t(locale, 'publicPenName')) as HTMLInputElement; await input(pen, '作者笔名 {name} 😀')
  const next = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length]; await language(next)
  expect(aria(ui.host, t(next, 'publicPreview'))).toBe(preview); expect(previewHash(ui.host, next)).toBe(hash); expect(field(ui.host, t(next, 'commentaryLabel'))).toBe(commentary); expect(commentary.value).toBe('作者点评 {commentary} 😀')
  expect(field(ui.host, t(next, 'publicPenName'))).toBe(pen); expect(pen.value).toBe('作者笔名 {name} 😀')
  owned(ui.host, next, ['作者原书', '作者原名', '作者流派', '作者的分析 {body} 😀', '作者点评 {commentary} 😀', t(locale, 'part', { number: 1 })], ['作者点评 {commentary} 😀'])
  expect(ui.host.textContent).not.toContain('Private original excerpt'); expect(ui.host.textContent).not.toContain('private.txt'); expect(ui.host.textContent).not.toContain('Private analysis summary')
  await click(ui.host, t(next, 'confirmSubmit')); await settle(() => ui.host.textContent!.includes(t(next, 'submittedNotice')))
  expect(fake.submit).toHaveBeenCalledTimes(1); expect(fake.transmissions).toHaveLength(1)
  const request = fake.transmissions[0]; expect(request.seal.sha256).toBe(hash); expect(request.publicPenName).toBe('作者笔名 {name} 😀'); expect(request.seal.snapshot.kind).toBe('book-analysis')
  if (request.seal.snapshot.kind === 'book-analysis') expect(request.seal.snapshot.dimensions.find(d => d.key === 'openingTechnique')!.entries[0].label).toBe(t(locale, 'part', { number: 1 }))
  expect(JSON.stringify(request.seal)).not.toContain('locale'); expect(fake.auth.getSession).toHaveBeenCalledTimes(1); expect(await exportHash(f.scope.projectId)).toBe(before)
})
it.each(SUPPORTED_LOCALES)('%s: withdrawal questions translate in place and explicit cancellation never dispatches an action', async locale => {
  fake.session = session
  const row: CommunitySubmissionRow = { id: submissionId, kind: 'novel', status: 'rejected', sha256: 'f'.repeat(64), created_at: '2026-11-28', updated_at: '2026-11-28' }; fake.read.mockResolvedValue([row])
  const ui = await mount(<CommunityShareFlow selectionRevision="actions" buildSnapshot={async () => snapshot} />)
  await settle(() => ui.host.textContent!.includes(t('zh-CN', 'withdrawThis'))); await click(ui.host, t('zh-CN', 'withdrawThis')); const question = ui.host.querySelector('[role=dialog]')
  await language(locale); expect(ui.host.querySelector('[role=dialog]')).toBe(question); expect(question!.querySelector('h2')!.textContent).toBe(t(locale, 'withdrawTitle')); expect(fake.action).not.toHaveBeenCalled()
  await clickNode(question!.querySelector('button[aria-label]')! as HTMLElement); expect(fake.action).not.toHaveBeenCalled()
  await click(ui.host, t(locale, 'withdrawThis')); await click(ui.host, t(locale, 'withdrawConfirm')); await settle(() => ui.host.textContent!.includes(t(locale, 'withdrawnNotice')))
  expect(fake.action).toHaveBeenCalledTimes(1); expect(fake.action).toHaveBeenCalledWith(session, row, 'withdraw', ''); expect(fake.read).toHaveBeenCalledTimes(2); expect(fake.auth.getSession).toHaveBeenCalledTimes(1)
  owned(ui.host, locale, [])
})
it.each(SUPPORTED_LOCALES)('%s: forward-compatible unknown status is native display plus exact folded data, without changing action permissions', async locale => {
  fake.session = session; const original = '服务器新状态 {status} 😀'
  fake.read.mockResolvedValue([{ id: submissionId, kind: 'book-analysis', status: original, sha256: 'f'.repeat(64), created_at: '2026-11-28', updated_at: '2026-11-28' }])
  const ui = await mount(<CommunityShareFlow selectionRevision="unknown-status" buildSnapshot={async () => snapshot} />); await settle(() => !!ui.host.querySelector('[data-i18n-origin=original-diagnostic]'))
  await language(locale); expect(ui.host.textContent).toContain(t(locale, 'unknownStatus')); expect(ui.host.querySelector('[data-i18n-origin=original-diagnostic]')!.textContent).toBe(original)
  const details = ui.host.querySelector('[data-i18n-origin=original-diagnostic]')!.closest('details')!; expect(details.open).toBe(false); expect(fake.read).toHaveBeenCalledTimes(1); expect(fake.action).not.toHaveBeenCalled(); owned(ui.host, locale, [original])
})
it.each(SUPPORTED_LOCALES)('%s: all canonical dimensions/statuses and known Work IDs have guarded native labels, while free text stays original', locale => {
  assertCommunityDimensionSources(); expect(FICTION_DIMENSIONS).toHaveLength(13)
  for (const key of FICTION_DIMENSIONS) { expect(communityDimensionLabel(locale, key)).toBe(t(locale, `dimension_${key}`)); if (locale === 'zh-CN') expect(communityDimensionLabel(locale, key)).toBe(FICTION_DIMENSION_LABELS[key]); else expect(communityDimensionLabel(locale, key)).not.toMatch(/\p{Script=Han}/u) }
  expect(isKnownCommunityStatus('published')).toBe(true); expect(communityStatusLabel(locale, 'published')).toBe(t(locale, 'status_published')); expect(isKnownCommunityStatus('已公开')).toBe(false); expect(communityStatusLabel(locale, '已公开')).toBe(t(locale, 'unknownStatus'))
  expect(communityWorkGenreLabel(locale, 'kehuan').original).toBe(false); expect(communityWorkGenreLabel(locale, ' kehuan ')).toEqual({ label: ' kehuan ', original: true }); expect(communityWorkGenreLabel(locale, '科幻')).toEqual({ label: '科幻', original: true })
})
it('rejects dimension source drift without rewriting canonical source labels', () => {
  const original = FICTION_DIMENSION_LABELS.openingTechnique
  try { Reflect.set(FICTION_DIMENSION_LABELS, 'openingTechnique', 'Changed owned label'); expect(assertCommunityDimensionSources).toThrow('I18N_COMMUNITY_DIMENSION_SOURCE_STALE') } finally { Reflect.set(FICTION_DIMENSION_LABELS, 'openingTechnique', original) }
})
function ownedUIResourceViolations(ast: ts.SourceFile): string[] {
  const violations: string[] = []
  const rendered = (node: ts.Node): boolean => {
    let current = node
    for (;;) {
      const parent = current.parent
      if (!parent) return false
      if (ts.isJsxExpression(parent)) return !ts.isJsxAttribute(parent.parent) || ['aria-label', 'title', 'placeholder'].includes(parent.parent.name.getText(ast))
      if (ts.isConditionalExpression(parent)) {
        if (parent.condition === current) return false
        current = parent; continue
      }
      if (ts.isBinaryExpression(parent) && [ts.SyntaxKind.PlusToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(parent.operatorToken.kind)) { current = parent; continue }
      if (ts.isTemplateSpan(parent) || ts.isTemplateExpression(parent)) { current = parent; continue }
      return false
    }
  }
  const visit = (node: ts.Node) => {
    if (ts.isJsxText(node) && node.text.trim() && !/^[\p{Symbol}\p{Punctuation}\s]+$/u.test(node.text)) violations.push('owned-jsx-text')
    if (ts.isJsxAttribute(node) && ['aria-label', 'title', 'placeholder'].includes(node.name.getText(ast)) && node.initializer && ts.isStringLiteral(node.initializer)) violations.push('owned-static-attribute')
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      if (/\p{Script=Han}/u.test(node.text)) violations.push('owned-han-literal')
      if (rendered(node) && /\p{Letter}/u.test(node.text)) violations.push('owned-rendered-literal')
    }
    if (ts.isPropertyAccessExpression(node) && node.name.text === 'message') violations.push('raw-error-message')
    ts.forEachChild(node, visit)
  }
  visit(ast); return violations
}
it('requires sharing-owned JSX, conditional/template text, aria and retained failure displays to use language resources', () => {
  for (const file of ['src/components/community-works/NovelSharePanel.tsx', 'src/components/community-works/AnalysisSharePanel.tsx', 'src/components/community-works/CommunityShareFlow.tsx', 'src/components/community-works/CommunitySharingNotice.tsx']) {
    const ast = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    expect(ownedUIResourceViolations(ast), file).toEqual([])
  }
})
it('the future UI boundary rejects quoted, conditional and template copy while preserving protocol tests and exact author leaves', () => {
  const invalid = ts.createSourceFile('invalid.tsx', 'const View=()=> <section aria-label={ready ? "Close" : "关闭"}>{ready ? "Ready" : `加载${number}`}<span>{"Unexpected"}</span>{cause.message}</section>', ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  expect(ownedUIResourceViolations(invalid)).toEqual(expect.arrayContaining(['owned-rendered-literal', 'owned-han-literal', 'raw-error-message']))
  const valid = ts.createSourceFile('valid.tsx', 'const View=()=> <section aria-label={t("heading")} className={ready ? "flex" : "hidden"}>{cause.kind === "novel" ? t("kindNovel") : t("kindAnalysis")}<span data-i18n-origin="author-original">{author.title}</span></section>', ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  expect(ownedUIResourceViolations(valid)).toEqual([])
})
it.each(SUPPORTED_LOCALES)('%s: session and sign-out failures retain native recovery without refetching on language changes', async locale => {
  const sessionCause = new Error('原始会话读取 {cause}'); fake.auth.getSession.mockRejectedValueOnce(sessionCause)
  const first = await mount(<CommunityShareFlow selectionRevision="session-failure" buildSnapshot={async () => snapshot} />)
  await settle(() => !!first.host.querySelector('[role=alert]')); await language(locale)
  expect(first.host.querySelector('[role=alert]')!.textContent).toBe(t(locale, 'sessionFailed')); expect(fake.auth.getSession).toHaveBeenCalledTimes(1); owned(first.host, locale, [sessionCause.message])
  fake.session = session; const second = await mount(<CommunityShareFlow selectionRevision="signout-failure" buildSnapshot={async () => snapshot} />)
  await settle(() => second.host.textContent!.includes(t(locale, 'signedIn')))
  const signOutCause = new Error('原始退出诊断 {cause}'); fake.auth.signOut.mockResolvedValueOnce({ error: signOutCause })
  await click(second.host, t(locale, 'signOut')); await settle(() => !!second.host.querySelector('[role=alert]'))
  const next = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length]; await language(next)
  expect(second.host.querySelector('[role=alert]')!.textContent).toBe(t(next, 'signOutFailed')); expect(second.host.textContent).toContain(t(next, 'signedIn')); expect(fake.auth.signOut).toHaveBeenCalledTimes(1); expect(fake.auth.getSession).toHaveBeenCalledTimes(2); owned(second.host, next, [signOutCause.message])
})
it.each(SUPPORTED_LOCALES)('%s: actual read/ownership failures keep all publication controls closed and translate the retained failure', async locale => {
  const f = await seedCurrentWorkspace('Owned original Work'), other = await seedCurrentWorkspace('Other original Work')
  const outlineNodeId = await db.outlineNodes.add(stampNewRecord(f.scope, 'outlineNodes', { type: 'chapter', parentId: null, title: 'Original chapter', summary: '', order: 0, createdAt: 1, updatedAt: 1 }, { owner: 'work' }) as OutlineNode) as number
  await db.chapters.add(stampNewRecord(f.scope, 'chapters', { outlineNodeId, title: 'Original chapter', content: 'Original body', notes: '', wordCount: 13, status: 'final', order: 0, createdAt: 1, updatedAt: 1 }, { owner: 'work' }) as Chapter)
  let reads = 0
  const failRead = () => { reads++; throw new Error('原始数据库读取诊断 {cause}') }
  db.chapters.hook('reading', failRead)
  let novel: Awaited<ReturnType<typeof mount>>
  try { novel = await mount(<NovelSharePanel scope={f.scope} onClose={() => {}} />); await settle(() => !!novel.host.querySelector('[role=alert]')) }
  finally { db.chapters.hook('reading').unsubscribe(failRead) }
  expect(reads).toBe(1)
  const raw = novel.host.querySelector('details pre')!.textContent!; await language(locale)
  expect(novel.host.querySelector('[role=alert]')!.textContent).toBe(t(locale, 'chaptersFailed')); expect(novel.host.querySelector('details')!.open).toBe(false); expect(novel.host.querySelector('input[type=checkbox]')).toBeNull(); owned(novel.host, locale, [raw])
  const reference = { projectId: f.scope.projectId, workId: other.scope.workId } as Reference, run = { id: 1, version: 1 } as ReferenceAnalysisRun
  const analysis = await mount(<AnalysisSharePanel reference={reference} run={run} chunks={[]} onClose={() => {}} />)
  await settle(() => !!analysis.host.querySelector('[role=alert]')); expect(analysis.host.querySelector('[role=alert]')!.textContent).toBe(t(locale, 'errorAnalysisMissing'))
  expect([...analysis.host.querySelectorAll('fieldset')].every(node => node.disabled)).toBe(true); expect(fake.submit).not.toHaveBeenCalled(); owned(analysis.host, locale, []); expect(fake.auth.getSession).not.toHaveBeenCalled()
})
it.each(SUPPORTED_LOCALES)('%s: an empty selection scope remains a native empty state without opening account or publication controls', async locale => {
  const f = await seedCurrentWorkspace('Original Work')
  const ui = await mount(<NovelSharePanel scope={{ ...f.scope, workId: 999999 }} onClose={() => {}} />)
  await settle(() => ui.host.textContent!.includes(t('zh-CN', 'noChapters'))); await language(locale)
  expect(ui.host.textContent).toContain(t(locale, 'noChapters')); expect(ui.host.querySelector('[role=alert]')).toBeNull()
  expect(aria(ui.host, t(locale, 'publicPreview'))).toBeUndefined(); expect(ui.host.querySelector('input[type=checkbox]')).not.toBeNull()
  expect(aria(ui.host, t(locale, 'accountSection'))).toBeUndefined(); expect(fake.auth.getSession).not.toHaveBeenCalled(); expect(fake.submit).not.toHaveBeenCalled(); owned(ui.host, locale, [])
})
it.each(SUPPORTED_LOCALES)('%s: an appeal draft survives language change and the one explicit action keeps its original reason', async locale => {
  fake.session = session
  const row: CommunitySubmissionRow = { id: submissionId, kind: 'novel', status: 'needs_changes', sha256: 'e'.repeat(64), created_at: '2026-11-28', updated_at: '2026-11-28' }; fake.read.mockResolvedValue([row])
  const ui = await mount(<CommunityShareFlow selectionRevision="appeal" buildSnapshot={async () => snapshot} />); await click(ui.host, t('zh-CN', 'appeal'))
  const reason = field(ui.host, t('zh-CN', 'appealReason')) as HTMLTextAreaElement; await input(reason, '作者申诉理由 {value} 😀')
  await language(locale); expect(field(ui.host, t(locale, 'appealReason'))).toBe(reason); expect(reason.value).toBe('作者申诉理由 {value} 😀'); expect(fake.action).not.toHaveBeenCalled()
  const pending = deferred<{ status: string }>(); fake.action.mockReturnValueOnce(pending.promise); await click(ui.host, t(locale, 'submitAppeal'))
  const next = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length]; await language(next)
  expect(field(ui.host, t(next, 'appealReason'))).toBe(reason); expect(reason.value).toBe('作者申诉理由 {value} 😀'); expect(fake.action).toHaveBeenCalledTimes(1); expect(fake.action).toHaveBeenCalledWith(session, row, 'appeal', '作者申诉理由 {value} 😀')
  owned(ui.host, next, [], ['作者申诉理由 {value} 😀']); await act(async () => pending.resolve({ status: 'open' })); await settle(() => ui.host.textContent!.includes(t(next, 'appealedNotice')))
  expect(fake.action).toHaveBeenCalledTimes(1); expect(ui.host.querySelector('textarea')).toBeNull(); expect(fake.read).toHaveBeenCalledTimes(2); expect(fake.auth.getSession).toHaveBeenCalledTimes(1)
})
it.each(SUPPORTED_LOCALES)('%s: malformed or mismatched status read cannot replace the verified submission receipt', async locale => {
  fake.session = session
  const ui = await mount(<CommunityShareFlow selectionRevision="receipt" buildSnapshot={async () => snapshot} />)
  await rights(ui.host, 'zh-CN'); await click(ui.host, t('zh-CN', 'buildPreview')); await settle(() => !!previewHash(ui.host, 'zh-CN'))
  await input(field(ui.host, t('zh-CN', 'publicPenName')) as HTMLInputElement, 'Original pen'); await click(ui.host, t('zh-CN', 'confirmSubmit')); await settle(() => ui.host.textContent!.includes(t('zh-CN', 'submittedNotice')))
  await language(locale); const wrongId = '33333333-3333-4333-8333-333333333333'
  fake.status.mockResolvedValueOnce({ submissionId: wrongId, status: 'published' }); await click(ui.host, t(locale, 'refreshStatus')); await settle(() => !!ui.host.querySelector('[role=alert]'))
  expect(ui.host.querySelector('[role=alert]')!.textContent).toBe(t(locale, 'errorReceipt')); expect(ui.host.textContent).not.toContain(wrongId); expect(ui.host.textContent).toContain(t(locale, 'receipt', { id: submissionId, status: t(locale, 'status_submitted') }))
  fake.status.mockResolvedValueOnce({ submissionId, status: { invalid: true } as unknown as string }); await click(ui.host, t(locale, 'refreshStatus')); await settle(() => fake.status.mock.calls.length === 2)
  expect(ui.host.querySelector('[role=alert]')!.textContent).toBe(t(locale, 'errorReceipt')); expect(fake.submit).toHaveBeenCalledTimes(1); expect(fake.status.mock.calls.every(call => call[1] === submissionId)).toBe(true)
  owned(ui.host, locale, [snapshot.description, '作者标题 {title} 😀', '作者章节', '作者正文 {body} 😀'])
})
