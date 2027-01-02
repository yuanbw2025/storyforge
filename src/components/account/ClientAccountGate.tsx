import { loginEmailIssue } from '../../lib/account/login-email'
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { Mail, LoaderCircle } from 'lucide-react'
import { useTranslation } from '../../i18n'
import LanguageSelector from '../settings/LanguageSelector'
import { clientAccountText, type ClientAccountKey } from '../../i18n/client-account'
import { db } from '../../lib/db/schema'
import { clientLegalLinks } from '../../lib/feedback/client-legal'
import { ClientAccountError, LOGIN, LOGOUT, clientAccountRequired, clientLoginNonce, observeClientUse,
  readClientAccount, readClientLoginAttempt, saveClientLoginAttempt, requestClientLogin, sendClientCode, signOutClient,
  subscribeClientAccount, verifyClientCode, type ClientAccountWindow, type ClientAccountWindowState } from '../../lib/account/client-account'
import { ClientAccountWindowContext } from './account-window'
import StoryForgeRemoteMcpHost from '../settings/StoryForgeRemoteMcpHost'

const McpLoginProvider = lazy(() => import('../settings/StoryForgeMcp'))
const McpLoginSettings = lazy(async () => ({ default: (await import('../settings/StoryForgeMcp')).StoryForgeMcpSettings }))

async function hasLocalWork() {
  try { return (await Promise.all([db.works.limit(1).count(), db.projects.limit(1).count()])).some(Boolean) }
  catch { return true }
}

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

function LoginForm({ onDone, onClose, recover, connection }: {
  onDone: () => void; onClose?: () => void; recover?: () => void; connection?: ReactNode
}) {
  const { lang } = useTranslation(), zh = lang === 'zh-CN'
  const text = (key: ClientAccountKey, params?: Record<string, string | number>) => clientAccountText(lang, key, params)
  const legal = clientLegalLinks(zh)
  const [attempt] = useState(readClientLoginAttempt)
  const [email, setEmail] = useState(attempt?.email ?? ''), [code, setCode] = useState(''), [nonce, setNonce] = useState(() => attempt?.nonce ?? clientLoginNonce())
  const [busy, setBusy] = useState(false), [sending, setSending] = useState(false)
  const [until, setUntil] = useState(attempt?.cooldownUntil ?? 0), [expiresAt, setExpiresAt] = useState(attempt?.expiresAt ?? 0), [now, setNow] = useState(Date.now())
  const [notice, setNotice] = useState<ClientAccountKey>()
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer) }, [])
  const seconds = Math.max(0, Math.ceil((until - now) / 1000))
  function failure(error: unknown) {
    const kind = error instanceof ClientAccountError ? error.kind : 'unavailable'
    if (error instanceof ClientAccountError && kind === 'limited') {
      const cooldownUntil = Date.now() + error.seconds * 1000
      setUntil(cooldownUntil)
      const pending = readClientLoginAttempt()
      if (pending) saveClientLoginAttempt({ ...pending, cooldownUntil })
    }
    setNotice(kind === 'limited' ? 'limited'
      : kind === 'code' ? 'invalidCode'
      : kind === 'inactive' ? 'inactive'
      : kind === 'storage' ? 'storage'
      : 'unavailable')
  }
  const [emailIssue, setEmailIssue] = useState<ReturnType<typeof loginEmailIssue>>()
  const emailField = useRef<HTMLInputElement>(null)
  function editEmail(value: string) {
    setEmail(value)
    setEmailIssue(undefined)
    setNonce(clientLoginNonce())
    setCode('')
    setNotice(undefined)
    setExpiresAt(0)
    saveClientLoginAttempt(null)
  }
  const send = async () => {
    if (busy || seconds) return
    const issue = loginEmailIssue(email)
    setEmailIssue(issue)
    if (issue) {
      setNotice(undefined)
      emailField.current?.focus()
      return
    }
    setBusy(true); setSending(true); setNotice(undefined)
    const requestedAt = Date.now()
    // Save before transport: even a lost send response must not lose its binding on reload.
    saveClientLoginAttempt({ email: email.trim(), nonce, expiresAt: requestedAt + 86400_000, cooldownUntil: requestedAt + 60_000 })
    try {
      const result = await sendClientCode(email, nonce)
      const cooldownUntil = requestedAt + result.cooldownSeconds * 1000, expiry = requestedAt + result.expiresInSeconds * 1000
      setUntil(cooldownUntil); setExpiresAt(expiry); setCode('')
      saveClientLoginAttempt({ email: email.trim(), nonce, expiresAt: expiry, cooldownUntil })
      setNotice('codeRequested')
    }
    catch (error) {
      if (error instanceof ClientAccountError && error.kind === 'email') {
        saveClientLoginAttempt(null)
        setEmailIssue({ key: 'invalidEmail' })
      } else failure(error)
    } finally { setBusy(false); setSending(false) }
  }
  return <div className="my-auto w-full max-w-md rounded-2xl border border-border bg-bg-surface p-6 shadow-lg">
    <div className="mb-4 flex items-center justify-between gap-3">
      <strong className="text-accent">StoryForge</strong>
      <LanguageSelector compact />
    </div>
    <h1 className="text-xl font-semibold">{text("title")}</h1>
    <p className="my-3 text-sm leading-6 text-text-secondary">{text("intro")}</p>
    <form noValidate onSubmit={event => { event.preventDefault(); void send() }}>
      <label className="block text-sm">{text("email")}<input aria-label={text("email")} type="email" autoComplete="email" required maxLength={254} ref={emailField} aria-invalid={!!emailIssue} aria-describedby={emailIssue ? 'login-email-error' : undefined} value={email} disabled={busy} onChange={event => editEmail(event.target.value)} className="mt-1 w-full rounded-lg border border-border bg-bg-base p-2.5" /></label>
      {emailIssue && <div id="login-email-error" role="alert" className="mt-2 rounded-lg border border-accent p-3 text-sm font-medium">
        {text(emailIssue.key, emailIssue.domain ? { domain: emailIssue.domain } : undefined)}
      </div>}
      <button type="submit" className="my-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-accent bg-accent px-4 py-2.5 font-semibold shadow-sm transition-colors hover:bg-accent-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60" disabled={busy || seconds > 0}>
        {sending ? <LoaderCircle size={18} aria-hidden="true" className="animate-spin" /> : <Mail size={18} aria-hidden="true" />}
        {sending ? text('sending') : seconds ? text('resendWait', { seconds }) : text('sendCode')}
      </button>
    </form>
    <form onSubmit={event => { event.preventDefault(); if (busy) return; setBusy(true); void verifyClientCode(code, nonce).then(onDone).catch(failure).finally(() => setBusy(false)) }}>
      <label className="block text-sm">{text("codeLabel")}<input aria-label={text("codeLabel")} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}" required maxLength={10} value={code} onChange={event => setCode(event.target.value.replace(/[^0-9]/g, ''))} className="mt-1 w-full rounded-lg border border-border bg-bg-base p-2.5" /></label>
      <button type="submit" disabled={busy} className="mt-3 w-full rounded-lg bg-accent p-2.5 font-medium text-white disabled:opacity-50">{busy ? (text("working")) : (text("verify"))}</button>
    </form>
    <p role="status" className="mt-3 text-sm leading-6">{notice && text(notice)}</p>
    {expiresAt > 0 && <p className="mt-1 text-xs leading-5 text-text-secondary">{expiresAt > now
      ? text('codeExpiresAt', { time: new Date(expiresAt).toLocaleString(lang, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) })
      : text('codeExpired')}</p>}
    <p className="mt-3 text-xs leading-5 text-text-muted">{text("privacyDisclosure")}</p>
    <div className="mt-3 flex flex-wrap gap-4 text-sm">
      <a href={legal.privacy} target="_blank" rel="noreferrer">{text("privacy")}</a>
      <a href={legal.terms} target="_blank" rel="noreferrer">{text("terms")}</a>
      {onClose && <button onClick={onClose}>{text("backToWriting")}</button>}
      {recover && <button onClick={recover}>{text("openExisting")}</button>}
    </div>
    {connection && <div className="mt-4">{connection}</div>}
  </div>
}

export default function ClientAccountGate({ children, mcpLogin = false, mcpRemoteLogin = false }: {
  children: ReactNode
  mcpLogin?: boolean
  mcpRemoteLogin?: boolean
}) {
  const [entered, setEntered] = useState(() => !!readClientAccount()), [showLogin, setShowLogin] = useState(false)
  const [localWork, setLocalWork] = useState(false)
  const account = useAccount(), { lang } = useTranslation()
  const text = (key: ClientAccountKey) => clientAccountText(lang, key)
  const required = clientAccountRequired()
  const windowState: ClientAccountWindowState = { required, signedIn: Boolean(account), workbenchOpen: !required || entered,
    loginVisible: required && (!entered || showLogin), canOpenExistingWork: required && !entered && !account && localWork }
  const view = useRef(windowState)
  useLayoutEffect(() => { view.current = windowState })
  useEffect(() => { if (account && !entered) setEntered(true) }, [account, entered])
  useEffect(() => {
    if (!required) return
    let active = true
    void hasLocalWork().then(found => { if (active) setLocalWork(found) })
    const login = () => setShowLogin(true), logout = () => { setEntered(false); setShowLogin(false) }
    window.addEventListener(LOGIN, login); window.addEventListener(LOGOUT, logout)
    return () => { active = false; window.removeEventListener(LOGIN, login); window.removeEventListener(LOGOUT, logout) }
  }, [required, entered])
  useEffect(() => required && entered ? observeClientUse() : undefined, [required, entered])
  const done = () => { setEntered(true); setShowLogin(false) }
  const accountWindow: ClientAccountWindow = {
    read: () => ({ ...view.current, signedIn: Boolean(readClientAccount()) }),
    openLogin: () => flushSync(requestClientLogin),
    openExistingWork: async beforeEnter => {
      if (!view.current.canOpenExistingWork || !await hasLocalWork() || !view.current.canOpenExistingWork || readClientAccount()) return false
      beforeEnter?.()
      flushSync(done)
      return view.current.workbenchOpen && !readClientAccount()
    },
  }
  const loginConnection = mcpLogin || mcpRemoteLogin ? <Suspense fallback={null}>
    {mcpLogin ? <McpLoginProvider accountOnly><McpLoginSettings accountOnly /></McpLoginProvider>
      : <StoryForgeRemoteMcpHost accountOnly><McpLoginSettings accountOnly /></StoryForgeRemoteMcpHost>}
  </Suspense> : undefined
  const loginGate = <main className="min-h-screen bg-bg-base p-4 text-text-primary flex items-center justify-center">
    <LoginForm onDone={done} recover={windowState.canOpenExistingWork ? () => { void accountWindow.openExistingWork() } : undefined}
      connection={loginConnection} />
  </main>
  const workbench = <>{children}{!account && !showLogin && <aside data-client-notice="" className="fixed bottom-4 right-4 z-50 max-w-xs rounded-xl border border-border bg-bg-surface p-3 text-xs text-text-secondary shadow-lg" role="status">
    {text("localBanner")}
    <button className="ml-2 text-accent underline" onClick={requestClientLogin}>{text("signIn")}</button>
  </aside>}{showLogin && <div className="fixed inset-0 z-[100] overflow-y-auto bg-black/50 p-4 text-text-primary flex items-start justify-center" role="dialog" aria-modal="true" aria-label={text('loginDialog')}><LoginForm onDone={done} onClose={() => setShowLogin(false)} /></div>}</>
  return <ClientAccountWindowContext.Provider value={accountWindow}>
    {!required ? children : entered ? workbench : loginGate}
  </ClientAccountWindowContext.Provider>
}
