import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from '../../i18n'
import LanguageSelector from '../settings/LanguageSelector'
import { clientAccountText, type ClientAccountKey } from '../../i18n/client-account'
import { db } from '../../lib/db/schema'
import { ClientAccountError, LOGIN, LOGOUT, clientAccountRequired, clientLoginNonce, observeClientUse,
  readClientAccount, requestClientLogin, sendClientCode, signOutClient, subscribeClientAccount, verifyClientCode } from '../../lib/account/client-account'

function useAccount() {
  const [account, setAccount] = useState(readClientAccount)
  useEffect(() => subscribeClientAccount(() => setAccount(readClientAccount())), [])
  return account
}
export function ClientAccountPanel() {
  const { lang } = useTranslation(), account = useAccount()
  const text = (key: ClientAccountKey) => clientAccountText(lang, key)
  const [error, setError] = useState(false)
  if (!clientAccountRequired()) return null
  return <section className="mb-4 rounded-xl border border-border bg-bg-surface p-4" aria-label={text("accountTitle")}>
    <h3 className="font-semibold text-text-primary">{text("accountTitle")}</h3>
    <p className="my-2 break-all text-sm text-text-secondary">{account?.email ?? (text("signInUsage"))}</p>
    <div className="flex flex-wrap gap-3 text-sm">
      <button className="lf-action" onClick={() => requestClientLogin()}>{account ? (text("switchAccount")) : (text("emailLogin"))}</button>
      {account && <button className="lf-action" onClick={() => { void signOutClient().catch(() => setError(true)) }}>{text("signOut")}</button>}
    </div>
    <p className="mt-2 text-xs text-text-muted">{text("localNotice")}</p>
    {error && <p role="alert">{text("stateFailure")}</p>}
  </section>
}

function LoginForm({ onDone, onClose, recover }: { onDone: () => void; onClose?: () => void; recover?: () => void }) {
  const { lang } = useTranslation(), zh = lang === 'zh-CN'
  const text = (key: ClientAccountKey, params?: Record<string, string | number>) => clientAccountText(lang, key, params)
  const [email, setEmail] = useState(''), [code, setCode] = useState(''), [nonce, setNonce] = useState(clientLoginNonce)
  const [busy, setBusy] = useState(false), [until, setUntil] = useState(0), [now, setNow] = useState(Date.now())
  const [notice, setNotice] = useState<ClientAccountKey>()
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer) }, [])
  const seconds = Math.max(0, Math.ceil((until - now) / 1000))
  function failure(error: unknown) {
    const kind = error instanceof ClientAccountError ? error.kind : 'unavailable'
    if (error instanceof ClientAccountError && kind === 'limited') setUntil(Date.now() + error.seconds * 1000)
    setNotice(kind === 'limited' ? ('limited')
      : kind === 'code' ? ('invalidCode')
      : kind === 'inactive' ? ('inactive')
      : kind === 'storage' ? ('storage')
      : ('unavailable'))
  }
  const send = async () => {
    if (busy || seconds) return
    setBusy(true); setNotice(undefined)
    try { const wait = await sendClientCode(email, nonce); setUntil(Date.now() + wait * 1000); setNotice('codeRequested') }
    catch (error) { failure(error) } finally { setBusy(false) }
  }
  return <div className="my-auto w-full max-w-md rounded-2xl border border-border bg-bg-surface p-6 shadow-lg">
    <div className="mb-4 flex items-center justify-between gap-3">
      <strong className="text-accent">StoryForge</strong>
      <LanguageSelector compact />
    </div>
    <h1 className="text-xl font-semibold">{text("title")}</h1>
    <p className="my-3 text-sm leading-6 text-text-secondary">{text("intro")}</p>
    <form onSubmit={event => { event.preventDefault(); void send() }}>
      <label className="block text-sm">{text("email")}<input aria-label={text("email")} type="email" autoComplete="email" required maxLength={254} value={email} disabled={busy} onChange={event => { setEmail(event.target.value); setNonce(clientLoginNonce()); setCode(''); setNotice(undefined) }} className="mt-1 w-full rounded-lg border border-border bg-bg-base p-2.5" /></label>
      <button type="submit" className="lf-action my-3" disabled={busy || seconds > 0}>{seconds ? text('resendWait', { seconds }) : (text("sendCode"))}</button>
    </form>
    <form onSubmit={event => { event.preventDefault(); if (busy) return; setBusy(true); void verifyClientCode(code, nonce).then(onDone).catch(failure).finally(() => setBusy(false)) }}>
      <label className="block text-sm">{text("codeLabel")}<input aria-label={text("codeLabel")} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}" required maxLength={10} value={code} onChange={event => setCode(event.target.value.replace(/[^0-9]/g, ''))} className="mt-1 w-full rounded-lg border border-border bg-bg-base p-2.5" /></label>
      <button type="submit" disabled={busy} className="mt-3 w-full rounded-lg bg-accent p-2.5 font-medium text-white disabled:opacity-50">{busy ? (text("working")) : (text("verify"))}</button>
    </form>
    <p role="status" className="mt-3 text-sm leading-6">{notice && text(notice)}</p>
    <p className="mt-3 text-xs leading-5 text-text-muted">{text("privacyDisclosure")}</p>
    <div className="mt-3 flex flex-wrap gap-4 text-sm">
      <a href={zh ? "https://storyforge-lab.com/privacy" : "https://global.storyforge-lab.com/en/privacy"} target="_blank" rel="noreferrer">{text("privacy")}</a>
      <a href={zh ? "https://storyforge-lab.com/terms" : "https://global.storyforge-lab.com/en/terms"} target="_blank" rel="noreferrer">{text("terms")}</a>
      {onClose && <button onClick={onClose}>{text("backToWriting")}</button>}
      {recover && <button onClick={recover}>{text("openExisting")}</button>}
    </div>
  </div>
}

export default function ClientAccountGate({ children }: { children: ReactNode }) {
  const [entered, setEntered] = useState(() => !!readClientAccount()), [showLogin, setShowLogin] = useState(false)
  const [localWork, setLocalWork] = useState(false)
  const account = useAccount(), { lang } = useTranslation()
  const text = (key: ClientAccountKey) => clientAccountText(lang, key)
  const required = clientAccountRequired()
  useEffect(() => {
    if (!required) return
    let active = true
    void Promise.all([db.works.limit(1).count(), db.projects.limit(1).count()]).then(counts => { if (active) setLocalWork(counts.some(Boolean)) }).catch(() => { if (active) setLocalWork(true) })
    const login = () => setShowLogin(true), logout = () => { setEntered(false); setShowLogin(false) }
    window.addEventListener(LOGIN, login); window.addEventListener(LOGOUT, logout)
    return () => { active = false; window.removeEventListener(LOGIN, login); window.removeEventListener(LOGOUT, logout) }
  }, [required, entered])
  useEffect(() => required && entered ? observeClientUse() : undefined, [required, entered])
  if (!required) return <>{children}</>
  const done = () => { setEntered(true); setShowLogin(false) }
  if (!entered) return <main className="min-h-screen bg-bg-base p-4 text-text-primary flex items-center justify-center"><LoginForm onDone={done} recover={localWork ? () => setEntered(true) : undefined} /></main>
  return <>{children}{!account && !showLogin && <aside className="fixed bottom-4 right-4 z-50 max-w-xs rounded-xl border border-border bg-bg-surface p-3 text-xs text-text-secondary shadow-lg" role="status">
    {text("localBanner")}
    <button className="ml-2 text-accent underline" onClick={requestClientLogin}>{text("signIn")}</button>
  </aside>}{showLogin && <div className="fixed inset-0 z-[100] overflow-y-auto bg-black/50 p-4 text-text-primary flex items-start justify-center" role="dialog" aria-modal="true" aria-label={text('loginDialog')}><LoginForm onDone={done} onClose={() => setShowLogin(false)} /></div>}</>
}
