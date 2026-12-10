import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { Mail, LoaderCircle } from 'lucide-react'
import { useTranslation } from '../../i18n'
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
  const { lang } = useTranslation(), zh = lang === 'zh-CN', account = useAccount()
  const [error, setError] = useState(false)
  if (!clientAccountRequired()) return null
  return <section className="mb-4 rounded-xl border border-border bg-bg-surface p-4" aria-label={zh ? 'StoryForge 账号' : 'StoryForge account'}>
    <h3 className="font-semibold text-text-primary">{zh ? 'StoryForge 账号' : 'StoryForge account'}</h3>
    <p className="my-2 break-all text-sm text-text-secondary">{account?.email ?? (zh ? '需要登录以记录本次客户端使用。作品仍保存在本机。' : 'Sign in to record client usage. Your work stays on this device.')}</p>
    <div className="flex flex-wrap gap-3 text-sm">
      <button className="lf-action" onClick={() => requestClientLogin()}>{account ? (zh ? '切换账号' : 'Switch account') : (zh ? '邮箱登录' : 'Sign in with email')}</button>
      {account && <button className="lf-action" onClick={() => { void signOutClient().catch(() => setError(true)) }}>{zh ? '退出登录' : 'Sign out'}</button>}
    </div>
    <p className="mt-2 text-xs text-text-muted">{zh ? '切换或退出账号不会删除本地作品。登录不上传手稿或模型配置。' : 'Switching accounts or signing out does not delete local work. Login uploads no manuscripts or model settings.'}</p>
    {error && <p role="alert">{zh ? '无法更新本地登录状态，请重试。' : 'Unable to update local login state. Please retry.'}</p>}
  </section>
}

function LoginForm({ onDone, onClose, recover, connection }: {
  onDone: () => void; onClose?: () => void; recover?: () => void; connection?: ReactNode
}) {
  const { lang, setLang } = useTranslation(), zh = lang === 'zh-CN'
  const legal = clientLegalLinks(zh)
  const [attempt] = useState(readClientLoginAttempt)
  const [email, setEmail] = useState(attempt?.email ?? ''), [code, setCode] = useState(''), [nonce, setNonce] = useState(() => attempt?.nonce ?? clientLoginNonce())
  const [busy, setBusy] = useState(false), [sending, setSending] = useState(false)
  const [until, setUntil] = useState(attempt?.cooldownUntil ?? 0), [expiresAt, setExpiresAt] = useState(attempt?.expiresAt ?? 0), [now, setNow] = useState(Date.now())
  const [notice, setNotice] = useState('')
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
    setNotice(kind === 'limited' ? (zh ? '发送次数较多，请等倒计时结束。已收到的验证码仍可填写。' : 'Please wait before resending. You can still enter a code you already received.')
      : kind === 'code' ? (zh ? '验证码未通过。请使用最后一次申请对应邮件中的验证码；若已使用或失效，请重新发送。' : 'Code not accepted. Use the email for your latest request. If the code was used or expired, request a new one.')
      : kind === 'inactive' ? (zh ? '账号暂时无法登录，请到官网账号中心查看。' : 'This account cannot sign in. Visit the account center.')
      : kind === 'storage' ? (zh ? '本机存储不可用，无法保持登录。请允许此应用保存数据后重试。' : 'Local storage is unavailable. Allow this app to save data and retry.')
      : (zh ? '暂时无法连接发信服务，请稍后重试。没有收到邮件时无需反复点击。' : 'The account service is unavailable. Please retry later rather than repeatedly requesting mail.'))
  }
  const send = async () => {
    if (busy || seconds) return
    setBusy(true); setSending(true); setNotice('')
    const requestedAt = Date.now()
    // Save before transport: even a lost send response must not lose its binding on reload.
    saveClientLoginAttempt({ email: email.trim(), nonce, expiresAt: requestedAt + 86400_000, cooldownUntil: requestedAt + 60_000 })
    try {
      const result = await sendClientCode(email, nonce)
      const cooldownUntil = requestedAt + result.cooldownSeconds * 1000, expiry = requestedAt + result.expiresInSeconds * 1000
      setUntil(cooldownUntil); setExpiresAt(expiry); setCode('')
      saveClientLoginAttempt({ email: email.trim(), nonce, expiresAt: expiry, cooldownUntil })
      setNotice(zh ? '验证码已申请，请稍等并查看收件箱或垃圾箱。重新发送后，请使用新邮件中的验证码。' : 'Code requested. Please allow time for delivery and check your inbox or spam folder. After resending, use the new email’s code.')
    }
    catch (error) { failure(error) } finally { setBusy(false); setSending(false) }
  }
  return <div className="w-full max-w-md rounded-2xl border border-border bg-bg-surface p-6 shadow-lg">
    <div className="mb-4 flex items-center justify-between gap-3">
      <strong className="text-accent">StoryForge</strong>
      <select aria-label="Language / 语言" className="rounded border border-border bg-bg-base p-1 text-sm" value={lang} onChange={event => setLang(event.target.value === 'en' ? 'en' : 'zh-CN')}><option value="zh-CN">简体中文</option><option value="en">English</option></select>
    </div>
    <h1 className="text-xl font-semibold">{zh ? '邮箱登录，开始创作' : 'Sign in and start writing'}</h1>
    <p className="my-3 text-sm leading-6 text-text-secondary">{zh ? '可使用已有社区账号。首次验证邮箱会自动创建账号，软件继续免费使用。' : 'Use your existing community account. Verifying a new email creates an account. The app remains free.'}</p>
    <form onSubmit={event => { event.preventDefault(); void send() }}>
      <label className="block text-sm">{zh ? '邮箱' : 'Email'}<input aria-label={zh ? '邮箱' : 'Email'} type="email" autoComplete="email" required maxLength={254} value={email} disabled={busy} onChange={event => { setEmail(event.target.value); setNonce(clientLoginNonce()); setCode(''); setNotice(''); setExpiresAt(0); saveClientLoginAttempt(null) }} className="mt-1 w-full rounded-lg border border-border bg-bg-base p-2.5" /></label>
      <button type="submit" className="my-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-accent bg-accent px-4 py-2.5 font-semibold shadow-sm transition-colors hover:bg-accent-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60" disabled={busy || seconds > 0}>
        {sending ? <LoaderCircle size={18} aria-hidden="true" className="animate-spin" /> : <Mail size={18} aria-hidden="true" />}
        {sending ? (zh ? '正在发送…' : 'Sending…') : seconds ? `${seconds}${zh ? ' 秒后可重发' : 's before resend'}` : (zh ? '发送验证码' : 'Send code')}
      </button>
    </form>
    <form onSubmit={event => { event.preventDefault(); if (busy) return; setBusy(true); void verifyClientCode(code, nonce).then(onDone).catch(failure).finally(() => setBusy(false)) }}>
      <label className="block text-sm">{zh ? '邮件中的验证码' : 'Code from your email'}<input aria-label={zh ? '邮件中的验证码' : 'Code from your email'} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}" required maxLength={10} value={code} onChange={event => setCode(event.target.value.replace(/[^0-9]/g, ''))} className="mt-1 w-full rounded-lg border border-border bg-bg-base p-2.5" /></label>
      <button type="submit" disabled={busy} className="mt-3 w-full rounded-lg bg-accent p-2.5 font-medium text-white disabled:opacity-50">{busy ? (zh ? '正在处理…' : 'Working…') : (zh ? '验证并进入' : 'Verify and continue')}</button>
    </form>
    <p role="status" className="mt-3 text-sm leading-6">{notice}</p>
    {expiresAt > 0 && <p className="mt-1 text-xs leading-5 text-text-secondary">{expiresAt > now
      ? (zh ? '本次验证码有效至：' : 'This code expires at: ') + new Date(expiresAt).toLocaleString(zh ? 'zh-CN' : 'en', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
      : (zh ? '本次申请已到期，请重新发送验证码。' : 'This request has expired. Please send a new code.')}</p>}
    <p className="mt-3 text-xs leading-5 text-text-muted">{zh ? '登录后可离线创作。仅记录账号、随机安装标识、版本、平台及联网使用日期，用于统计用户；不上传作品、提示词或模型密钥。' : 'Write offline after signing in. We record your account, random installation ID, version, platform and online usage dates to count users. No manuscripts, prompts or model keys are uploaded.'}</p>
    <div className="mt-3 flex flex-wrap gap-4 text-sm">
      <a href={legal.privacy} target="_blank" rel="noreferrer">{zh ? '隐私说明' : 'Privacy'}</a>
      <a href={legal.terms} target="_blank" rel="noreferrer">{zh ? '使用条款' : 'Terms'}</a>
      {onClose && <button onClick={onClose}>{zh ? '返回创作' : 'Back to writing'}</button>}
      {recover && <button onClick={recover}>{zh ? '先打开本机已有作品' : 'Open existing local work'}</button>}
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
  const account = useAccount(), { lang } = useTranslation(), zh = lang === 'zh-CN'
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
  const workbench = <>{children}{!account && !showLogin && <aside className="fixed bottom-4 right-4 z-50 max-w-xs rounded-xl border border-border bg-bg-surface p-3 text-xs text-text-secondary shadow-lg" role="status">
    {zh ? '本机作品仍可继续使用。登录后记录账号使用情况。' : 'Local work remains available. Sign in to record account usage.'}
    <button className="ml-2 text-accent underline" onClick={requestClientLogin}>{zh ? '登录' : 'Sign in'}</button>
  </aside>}{showLogin && <div className="fixed inset-0 z-[100] overflow-y-auto bg-black/50 p-4 text-text-primary flex items-center justify-center" role="dialog" aria-modal="true" aria-label="StoryForge login"><LoginForm onDone={done} onClose={() => setShowLogin(false)} /></div>}</>
  return <ClientAccountWindowContext.Provider value={accountWindow}>
    {!required ? children : entered ? workbench : loginGate}
  </ClientAccountWindowContext.Provider>
}
