import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from '../../i18n'
import { db } from '../../lib/db/schema'
import { ClientAccountError, LOGIN, LOGOUT, clientAccountRequired, clientLoginNonce, observeClientUse,
  readClientAccount, requestClientLogin, sendClientCode, signOutClient, subscribeClientAccount, verifyClientCode } from '../../lib/account/client-account'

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

function LoginForm({ onDone, onClose, recover }: { onDone: () => void; onClose?: () => void; recover?: () => void }) {
  const { lang, setLang } = useTranslation(), zh = lang === 'zh-CN'
  const [email, setEmail] = useState(''), [code, setCode] = useState(''), [nonce, setNonce] = useState(clientLoginNonce)
  const [busy, setBusy] = useState(false), [until, setUntil] = useState(0), [now, setNow] = useState(Date.now())
  const [notice, setNotice] = useState('')
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer) }, [])
  const seconds = Math.max(0, Math.ceil((until - now) / 1000))
  function failure(error: unknown) {
    const kind = error instanceof ClientAccountError ? error.kind : 'unavailable'
    if (error instanceof ClientAccountError && kind === 'limited') setUntil(Date.now() + error.seconds * 1000)
    setNotice(kind === 'limited' ? (zh ? '发送次数较多，请等倒计时结束。已收到的验证码仍可填写。' : 'Please wait before resending. You can still enter a code you already received.')
      : kind === 'code' ? (zh ? '验证码无效或已过期，请核对最新邮件。' : 'The code is invalid or expired. Check the latest email.')
      : kind === 'inactive' ? (zh ? '账号暂时无法登录，请到官网账号中心查看。' : 'This account cannot sign in. Visit the account center.')
      : kind === 'storage' ? (zh ? '本机存储不可用，无法保持登录。请允许此应用保存数据后重试。' : 'Local storage is unavailable. Allow this app to save data and retry.')
      : (zh ? '暂时无法连接发信服务，请稍后重试。没有收到邮件时无需反复点击。' : 'The account service is unavailable. Please retry later rather than repeatedly requesting mail.'))
  }
  const send = async () => {
    if (busy || seconds) return
    setBusy(true); setNotice('')
    try { const wait = await sendClientCode(email, nonce); setUntil(Date.now() + wait * 1000); setNotice(zh ? '验证码已申请，请查收邮箱（包括垃圾箱），在下方填写最新验证码。' : 'Code requested. Check your inbox and spam folder, then enter the latest code below.') }
    catch (error) { failure(error) } finally { setBusy(false) }
  }
  return <div className="w-full max-w-md rounded-2xl border border-border bg-bg-surface p-6 shadow-lg">
    <div className="mb-4 flex items-center justify-between gap-3">
      <strong className="text-accent">StoryForge</strong>
      <select aria-label="Language / 语言" className="rounded border border-border bg-bg-base p-1 text-sm" value={lang} onChange={event => setLang(event.target.value === 'en' ? 'en' : 'zh-CN')}><option value="zh-CN">简体中文</option><option value="en">English</option></select>
    </div>
    <h1 className="text-xl font-semibold">{zh ? '邮箱登录，开始创作' : 'Sign in and start writing'}</h1>
    <p className="my-3 text-sm leading-6 text-text-secondary">{zh ? '可使用已有社区账号。首次验证邮箱会自动创建账号，软件继续免费使用。' : 'Use your existing community account. Verifying a new email creates an account. The app remains free.'}</p>
    <form onSubmit={event => { event.preventDefault(); void send() }}>
      <label className="block text-sm">{zh ? '邮箱' : 'Email'}<input aria-label={zh ? '邮箱' : 'Email'} type="email" autoComplete="email" required maxLength={254} value={email} disabled={busy} onChange={event => { setEmail(event.target.value); setNonce(clientLoginNonce()); setCode(''); setNotice('') }} className="mt-1 w-full rounded-lg border border-border bg-bg-base p-2.5" /></label>
      <button type="submit" className="lf-action my-3" disabled={busy || seconds > 0}>{seconds ? `${seconds}${zh ? ' 秒后可重发' : 's before resend'}` : (zh ? '发送验证码' : 'Send code')}</button>
    </form>
    <form onSubmit={event => { event.preventDefault(); if (busy) return; setBusy(true); void verifyClientCode(code, nonce).then(onDone).catch(failure).finally(() => setBusy(false)) }}>
      <label className="block text-sm">{zh ? '邮件中的验证码' : 'Code from your email'}<input aria-label={zh ? '邮件中的验证码' : 'Code from your email'} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}" required maxLength={10} value={code} onChange={event => setCode(event.target.value.replace(/[^0-9]/g, ''))} className="mt-1 w-full rounded-lg border border-border bg-bg-base p-2.5" /></label>
      <button type="submit" disabled={busy} className="mt-3 w-full rounded-lg bg-accent p-2.5 font-medium text-white disabled:opacity-50">{busy ? (zh ? '正在处理…' : 'Working…') : (zh ? '验证并进入' : 'Verify and continue')}</button>
    </form>
    <p role="status" className="mt-3 text-sm leading-6">{notice}</p>
    <p className="mt-3 text-xs leading-5 text-text-muted">{zh ? '登录后可离线创作。仅记录账号、随机安装标识、版本、平台及联网使用日期，用于统计用户；不上传作品、提示词或模型密钥。' : 'Write offline after signing in. We record your account, random installation ID, version, platform and online usage dates to count users. No manuscripts, prompts or model keys are uploaded.'}</p>
    <div className="mt-3 flex flex-wrap gap-4 text-sm">
      <a href={zh ? "https://storyforge-lab.com/privacy" : "https://global.storyforge-lab.com/en/privacy"} target="_blank" rel="noreferrer">{zh ? '隐私说明' : 'Privacy'}</a>
      <a href={zh ? "https://storyforge-lab.com/terms" : "https://global.storyforge-lab.com/en/terms"} target="_blank" rel="noreferrer">{zh ? '使用条款' : 'Terms'}</a>
      {onClose && <button onClick={onClose}>{zh ? '返回创作' : 'Back to writing'}</button>}
      {recover && <button onClick={recover}>{zh ? '先打开本机已有作品' : 'Open existing local work'}</button>}
    </div>
  </div>
}

export default function ClientAccountGate({ children }: { children: ReactNode }) {
  const [entered, setEntered] = useState(() => !!readClientAccount()), [showLogin, setShowLogin] = useState(false)
  const [localWork, setLocalWork] = useState(false)
  const account = useAccount(), { lang } = useTranslation(), zh = lang === 'zh-CN'
  const required = clientAccountRequired()
  useEffect(() => { if (account && !entered) setEntered(true) }, [account, entered])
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
    {zh ? '本机作品仍可继续使用。登录后记录账号使用情况。' : 'Local work remains available. Sign in to record account usage.'}
    <button className="ml-2 text-accent underline" onClick={requestClientLogin}>{zh ? '登录' : 'Sign in'}</button>
  </aside>}{showLogin && <div className="fixed inset-0 z-[100] overflow-y-auto bg-black/50 p-4 text-text-primary flex items-center justify-center" role="dialog" aria-modal="true" aria-label="StoryForge login"><LoginForm onDone={done} onClose={() => setShowLogin(false)} /></div>}</>
}
