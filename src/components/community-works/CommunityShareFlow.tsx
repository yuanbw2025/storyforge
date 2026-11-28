import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import type { CommunityPublicSnapshotV1 } from '../../lib/community-works/public-snapshot'
import { actOnMySubmission, communityAuth, communityClientConfig, readMySubmissions,
  readMySubmissionStatus, submitSelectedSnapshot, type CommunitySubmissionRow } from '../../lib/community-works/client'
import { sealPublicSnapshotV1, type SealedPublicSnapshotV1 } from '../../lib/community-works/snapshot-seal'
import { useDialog } from '../shared/Dialog'
import type { LangCode } from '../../i18n/catalog'
import { getLang, useTranslation } from '../../i18n'
import { communityDimensionLabel, communityWorkGenreLabel, communityStatusLabel, displayCommunitySharing, isKnownCommunityStatus, type CommunitySharingKey } from '../../i18n/community-sharing'
import { formatNumber } from '../../i18n/format'
import type { MessageParams } from '../../i18n/types'
import { CommunitySharingError, CommunityUploadPausedError } from '../../i18n/community-sharing-error'
import { CommunityMessage, CommunityOriginalDiagnostic, CommunitySharingNotice, type CommunityNotice } from './CommunitySharingNotice'

function Account({ session, onSession }: { session: Session | null; onSession: (value: Session | null) => void }) {
  const { lang } = useTranslation()
  const text = (key: CommunitySharingKey) => displayCommunitySharing(lang, key)
  const client = communityAuth()
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<CommunityNotice | null>(null)
  useEffect(() => {
    if (!client) return
    let active = true
    void client.auth.getSession().then(({ data, error }) => {
      if (error) throw error
      if (active) onSession(data.session)
    }).catch(cause => { if (active) setNotice({ cause, fallback: 'sessionFailed' }) })
    const { data } = client.auth.onAuthStateChange((_event, next) => { if (active) onSession(next) })
    return () => { active = false; data.subscription.unsubscribe() }
  }, [client, onSession])
  if (!client) return <p role="alert">{text('accountNotConfigured')}</p>
  if (session) return <div className="space-y-2 text-xs">
    <div className="flex flex-wrap items-center justify-between gap-3"><span>{text('signedIn')}</span><button type="button" disabled={busy} onClick={() => {
      setBusy(true); setNotice(null)
      void client.auth.signOut().then(({ error }) => { if (error) throw error })
        .catch(cause => setNotice({ cause, fallback: 'signOutFailed' })).finally(() => setBusy(false))
    }}>{text('signOut')}</button></div>
    <CommunitySharingNotice locale={lang} notice={notice} />
  </div>
  return <section aria-label={text('accountSection')} className="space-y-2 border border-border rounded-lg p-3">
    <h4 className="font-medium">{text('signIn')}</h4>
    <p className="text-xs text-text-muted">{text('emailPrivacy')}</p>
    <label className="block text-xs">{text('email')}<input className="w-full p-2 border border-border rounded bg-bg-base" type="email"
      autoComplete="email" value={email} onChange={event => setEmail(event.target.value.trim())} /></label>
    {sent && <label className="block text-xs">{text('emailCode')}<input className="w-full p-2 border border-border rounded bg-bg-base"
      inputMode="numeric" autoComplete="one-time-code" value={code}
      onChange={event => setCode(event.target.value.trim())} /></label>}
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={busy || !email.includes('@')} onClick={() => {
        setBusy(true); setNotice(null)
        void client.auth.signInWithOtp({ email, options: { shouldCreateUser: true } }).then(({ error }) => {
          if (error) throw error
          setSent(true); setNotice({ key: 'codeSent' })
        }).catch(cause => setNotice({ cause, fallback: 'codeSendFailed' })).finally(() => setBusy(false))
      }}>{text(sent ? 'resendCode' : 'sendCode')}</button>
      {sent && <button type="button" disabled={busy || code.length < 6} onClick={() => {
        setBusy(true); setNotice(null)
        void client.auth.verifyOtp({ email, token: code, type: 'email' }).then(({ error }) => {
          if (error) throw error
          setCode(''); setNotice({ key: 'verified' })
        }).catch(cause => setNotice({ cause, fallback: 'codeVerifyFailed' })).finally(() => setBusy(false))
      }}>{text('verifySignIn')}</button>}
    </div>
    <CommunitySharingNotice locale={lang} notice={notice} />
  </section>
}

function SnapshotPreview({ snapshot }: { snapshot: CommunityPublicSnapshotV1 }) {
  const { lang } = useTranslation()
  const text = (key: CommunitySharingKey, params?: MessageParams) => displayCommunitySharing(lang, key, params)
  if (snapshot.kind === 'novel') return <div className="space-y-2">
    <h4 className="font-semibold break-words" data-i18n-origin="snapshot-original">{snapshot.title}</h4><p className="text-xs break-words" data-i18n-origin="snapshot-original">{snapshot.description}</p>
    {snapshot.genres.length > 0 && <p className="text-xs break-words">{text('publicGenres')}{snapshot.genres.map((genre, index) => {
      const display = communityWorkGenreLabel(lang, genre)
      return <Fragment key={index}>{index > 0 && text('genreSeparator')}<span data-i18n-origin={display.original ? 'snapshot-original' : undefined}>{display.label}</span></Fragment>
    })}</p>}
    <p className="text-xs">{text('chapterPreviewHelp', { count: snapshot.chapters.length })}</p>
    {snapshot.chapters.map((chapter, index) => <details key={index} className="border border-border rounded p-2">
      <summary className="break-words"><CommunityMessage locale={lang} messageKey="chapterTitle" params={{ number: index + 1, title: chapter.title }} original={['title']} /></summary><pre className="whitespace-pre-wrap break-words text-xs mt-3" data-i18n-origin="snapshot-original">{chapter.content}</pre>
    </details>)}
  </div>
  return <div className="space-y-2">
    <h4 className="font-semibold break-words"><CommunityMessage locale={lang} messageKey="analysisPreviewTitle" params={{ title: snapshot.book.title }} original={['title']} /></h4>
    <p className="text-xs break-words">{text('bookAuthor')}{snapshot.book.author ? <span data-i18n-origin="snapshot-original">{snapshot.book.author}</span> : text('notFilled')} · {text('bookGenre')}{snapshot.book.genre ? <span data-i18n-origin="snapshot-original">{snapshot.book.genre}</span> : text('notFilled')} · {text('analysisVersion', { version: snapshot.analysis.version })} · {text(snapshot.analysis.depth === 'deep' ? 'depthDeep' : snapshot.analysis.depth === 'quick' ? 'depthQuick' : 'depthUnknown')}</p>
    {!['quick', 'deep'].includes(snapshot.analysis.depth) && <CommunityOriginalDiagnostic locale={lang} text={String(snapshot.analysis.depth)} />}
    {snapshot.dimensions.map((dimension, index) => <details key={dimension.key} className="border border-border rounded p-2">
      <summary className="break-words">{formatNumber(lang, index + 1)}. {communityDimensionLabel(lang, dimension.key)} · {dimension.selected ? text('entryCount', { count: dimension.entries.length }) : text('notSelected')}</summary>
      {dimension.entries.map((entry, position) => <div key={position} className="mt-2"><h5 className="break-words" data-i18n-origin="snapshot-original">{entry.label}</h5>
        <pre className="whitespace-pre-wrap break-words text-xs" data-i18n-origin="snapshot-original">{entry.text}</pre></div>)}
    </details>)}
    {snapshot.authorCommentary && <details><summary>{text('authorCommentary')}</summary><pre className="whitespace-pre-wrap break-words text-xs" data-i18n-origin="snapshot-original">{snapshot.authorCommentary}</pre></details>}
  </div>
}

function MySubmissions({ session, revision }: { session: Session; revision: string }) {
  const { lang } = useTranslation()
  const text = (key: CommunitySharingKey) => displayCommunitySharing(lang, key)
  const dialog = useDialog()
  const [rows, setRows] = useState<CommunitySubmissionRow[]>([])
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [busy, setBusy] = useState(false)
  const [appealing, setAppealing] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const [notice, setNotice] = useState<CommunityNotice | null>(null)
  const [readFailure, setReadFailure] = useState<{ cause: unknown } | null>(null)
  const refresh = useCallback(async () => {
    setState('loading'); setReadFailure(null)
    try { setRows(await readMySubmissions(session)); setState('ready') }
    catch (cause) { setReadFailure({ cause }); setState('error') }
  }, [session])
  useEffect(() => { void refresh() }, [refresh, revision])
  const act = async (row: CommunitySubmissionRow, action: 'withdraw' | 'appeal') => {
    if (busy || (action === 'appeal' && !reason.trim())) return
    if (action === 'withdraw' && !await dialog.confirm({
      title: () => displayCommunitySharing(getLang(), 'withdrawTitle'), message: () => displayCommunitySharing(getLang(), 'withdrawHelp'),
      confirmText: () => displayCommunitySharing(getLang(), 'withdrawConfirm'), tone: 'danger',
    })) return
    setBusy(true); setNotice(null)
    try {
      await actOnMySubmission(session, row, action, reason)
      setNotice({ key: action === 'withdraw' ? 'withdrawnNotice' : 'appealedNotice' })
      setAppealing(null); setReason(''); await refresh()
    } catch (cause) { setNotice({ cause, fallback: 'operationFailed' }) }
    finally { setBusy(false) }
  }
  return <details className="border border-border rounded-lg p-3 text-xs">
    <summary>{text('mySubmissions')}</summary>
    <button type="button" onClick={() => void refresh()}>{text('refreshList')}</button>
    {state === 'loading' && <p role="status">{text('submissionsLoading')}</p>}
    {state === 'error' && <CommunitySharingNotice locale={lang} notice={{ cause: readFailure?.cause, fallback: 'submissionsFailed' }} />}
    {state === 'ready' && rows.length === 0 && <p>{text('noSubmissions')}</p>}
    {rows.map(row => <div key={row.id} className="border-t border-border mt-2 pt-2 space-y-2">
      <p className="break-words">{text(row.kind === 'novel' ? 'kindNovel' : 'kindAnalysis')} · {communityStatusLabel(lang, row.status)} · <span className="break-all">{row.id}</span></p>
      {!isKnownCommunityStatus(row.status) && <CommunityOriginalDiagnostic locale={lang} text={row.status} />}
      {row.status !== 'withdrawn' && <button type="button" disabled={busy}
        onClick={() => void act(row, 'withdraw')}>{text('withdrawThis')}</button>}
      {['needs_changes', 'rejected', 'taken_down'].includes(row.status) && <button type="button"
        disabled={busy} onClick={() => setAppealing(row.id)}>{text('appeal')}</button>}
      {appealing === row.id && <label className="block">{text('appealReason')}
        <textarea className="w-full p-2 border border-border rounded bg-bg-base" maxLength={2000}
          value={reason} onChange={event => setReason(event.target.value)} />
        <button type="button" disabled={busy || !reason.trim()} onClick={() => void act(row, 'appeal')}>{text('submitAppeal')}</button>
      </label>}
    </div>)}
    <CommunitySharingNotice locale={lang} notice={notice} />
  </details>
}

/** Only an explicit, sealed preview can be submitted. All steps keep the local work untouched. */
export default function CommunityShareFlow({ selectionRevision, buildSnapshot }: {
  selectionRevision: string
  buildSnapshot: (locale?: LangCode) => Promise<CommunityPublicSnapshotV1>
}) {
  const { lang } = useTranslation()
  const text = (key: CommunitySharingKey, params?: MessageParams) => displayCommunitySharing(lang, key, params)
  const [preview, setPreview] = useState<{ seal: SealedPublicSnapshotV1; locale: LangCode } | null>(null)
  const seal = preview?.seal ?? null
  const [session, setSession] = useState<Session | null>(null)
  const [penName, setPenName] = useState('')
  const [license, setLicense] = useState<'all-rights-reserved' | 'cc-by-4.0'>('all-rights-reserved')
  const [rights, setRights] = useState(false)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [notice, setNotice] = useState<CommunityNotice | null>(null)
  const [receipt, setReceipt] = useState<{ submissionId: string; status: string } | null>(null)
  const [listRevision, setListRevision] = useState('')
  const epoch = useRef(0)
  const upload = useRef<AbortController | null>(null)
  useEffect(() => {
    epoch.current++
    upload.current?.abort(); upload.current = null
    setPreview(null); setReceipt(null); setNotice(null)
  }, [selectionRevision, rights])
  useEffect(() => () => { epoch.current++; upload.current?.abort() }, [])
  const config = communityClientConfig()
  const configured = config !== null
  return <div className="space-y-4 border-t border-border pt-4">
    <p className="text-xs text-text-muted">{text('sharePrivacy')}</p>
    <label className="flex gap-2 text-xs"><input type="checkbox" className="shrink-0" checked={rights} onChange={event => setRights(event.target.checked)} />
      {text('rightsConfirmation')}</label>
    {config && <nav aria-label={text('communityLinks')} className="flex flex-wrap gap-3 text-xs">
      <a className="underline" href={`${config.apiOrigin}/community-works/`} target="_blank" rel="noopener noreferrer">{text('browseCommunity')}</a>
      <a className="underline" href={`${config.apiOrigin}/community-works/library`} target="_blank" rel="noopener noreferrer">{text('readingSpace')}</a>
      <a className="underline" href={`${config.apiOrigin}/community-works/me`} target="_blank" rel="noopener noreferrer">{text('manageSubmissions')}</a>
      <a className="underline" href={`${config.apiOrigin}/community-works/policy`} target="_blank" rel="noopener noreferrer">{text('contentPolicy')}</a>
    </nav>}
    <button type="button" disabled={!rights || busy} onClick={() => {
      const creationLocale = lang, request = epoch.current
      setBusy(true); setNotice(null); setPreview(null)
      void buildSnapshot(creationLocale).then(sealPublicSnapshotV1).then(seal => {
        if (request === epoch.current) setPreview({ seal, locale: creationLocale })
      }).catch(cause => { if (request === epoch.current) setNotice({ cause, fallback: 'previewFailed' }) })
        .finally(() => setBusy(false))
    }}>{text('buildPreview')}</button>
    {seal && <section aria-label={text('publicPreview')} className="max-h-96 overflow-y-auto bg-bg-elevated rounded-lg p-3">
      <p className="text-xs mb-2 break-words">{text('previewEnvelope', { size: formatNumber(lang, seal.byteLength / 1024 / 1024, { minimumFractionDigits: 2, maximumFractionDigits: 2 }), hash: seal.sha256 })}</p>
      <SnapshotPreview snapshot={seal.snapshot} />
    </section>}
    <Account session={session} onSession={setSession} />
    {session && <MySubmissions session={session} revision={listRevision} />}
    {seal && <>
      <label className="block text-xs">{text('publicPenName')}<input className="w-full p-2 border border-border rounded bg-bg-base"
        maxLength={120} value={penName} onChange={event => setPenName(event.target.value)} /></label>
      <label className="block text-xs">{text('publicLicense')}<select className="w-full p-2 border border-border rounded bg-bg-base"
        value={license} onChange={event => setLicense(event.target.value as typeof license)}>
        <option value="all-rights-reserved">{text('allRightsReserved')}</option><option value="cc-by-4.0">{text('ccBy')}</option>
      </select></label>
      <p className="text-xs text-text-muted">{text('moderationHelp')}</p>
      <button type="button" disabled={!configured || !session || !rights || !penName.trim() || busy} onClick={() => {
        if (!session || !preview || !rights || upload.current) return
        const capturedPreview = preview, request = epoch.current, controller = new AbortController()
        upload.current = controller
        setBusy(true); setProgress(0); setNotice({ key: 'rechecking' })
        void submitSelectedSnapshot({ seal: capturedPreview.seal, currentSnapshot: async () => {
          if (request !== epoch.current) throw new CommunityUploadPausedError()
          const current = await buildSnapshot(capturedPreview.locale)
          if (request !== epoch.current) throw new CommunityUploadPausedError()
          return current
        }, session, publicPenName: penName, license, signal: controller.signal,
        onProgress: value => { if (request === epoch.current) setProgress(value) } })
          .then(result => {
            if (request !== epoch.current) return
            setReceipt(result); setListRevision(result.submissionId); setNotice({ key: 'submittedNotice' })
          }).catch(cause => { if (request === epoch.current) setNotice({ cause, fallback: 'submitFailed' }) })
          .finally(() => { if (upload.current === controller) upload.current = null; setBusy(false) })
      }}>{busy ? text('processing', { percentage: progress }) : text('confirmSubmit')}</button>
    </>}
    {receipt && session && <div role="status" className="border border-accent rounded p-3 text-xs">
      <p className="break-words">{text('receipt', { id: receipt.submissionId, status: communityStatusLabel(lang, receipt.status) })}</p>
      {!isKnownCommunityStatus(receipt.status) && <CommunityOriginalDiagnostic locale={lang} text={receipt.status} />}
      <button type="button" onClick={() => {
        const request = epoch.current, submissionId = receipt.submissionId
        void readMySubmissionStatus(session, submissionId).then(next => {
          if (request !== epoch.current) return
          if (next.submissionId !== submissionId || typeof next.status !== 'string') throw new CommunitySharingError('errorReceipt')
          setReceipt(next)
        }).catch(cause => { if (request === epoch.current) setNotice({ cause, fallback: 'statusFailed' }) })
      }}>{text('refreshStatus')}</button>
    </div>}
    <CommunitySharingNotice locale={lang} notice={notice} />
  </div>
}
