import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../i18n/project-copy-react"
import ProductFrame from '../components/navigation/ProductFrame'
import { useEffect, useState } from 'react'
import { liveQuery } from 'dexie'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { ArrowRight, Dices, Play, Users } from 'lucide-react'
import { db } from '../lib/db/schema'
import { readCommunityTtrpgBundleV1, readCommunityTtrpgCatalogV1, startCommunityTtrpgGameV1, type CommunityTtrpgGameV1 } from '../lib/ttrpg/community-games'
import type { ProductRuntimeSession } from '../lib/types'
import './ttrpg-community.css'

export default function TtrpgCommunityPage({ embedded = false }: { embedded?: boolean }) {
  const sfProjectCopy = useSfProjectCopy()

  const { gameKey: routeGameKey } = useParams(), navigate = useNavigate()
  const [params] = useSearchParams()
  const gameKey = routeGameKey ?? params.get('game')
  const [games, setGames] = useState<CommunityTtrpgGameV1[]>([])
  const [sessions, setSessions] = useState<ProductRuntimeSession[]>([])
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState(''), [error, setError] = useState('')
  const [catalogError, setCatalogError] = useState(''), [savesError, setSavesError] = useState('')
  const [catalogAttempt, setCatalogAttempt] = useState(0), [savesAttempt, setSavesAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true); setCatalogError('')
    void readCommunityTtrpgCatalogV1(controller.signal)
      .then(catalog => { if (!controller.signal.aborted) { setGames(catalog); setLoading(false) } })
      .catch(cause => { if (!controller.signal.aborted) { setCatalogError(cause instanceof Error ? cause.message : String(cause)); setLoading(false) } })
    return () => controller.abort()
  }, [catalogAttempt])
  useEffect(() => {
    setSavesError('')
    const subscription = liveQuery(() => db.productRuntimeSessions.where('kind').equals('ttrpg').toArray()).subscribe({
      next: rows => setSessions(rows.sort((a, b) => b.updatedAt - a.updatedAt)),
      error: cause => setSavesError(cause instanceof Error ? cause.message : String(cause)),
    })
    return () => subscription.unsubscribe()
  }, [savesAttempt])
  const start = async (game: CommunityTtrpgGameV1) => {
    if (busy) return
    setBusy(game.key); setError('')
    try { const bundle = await readCommunityTtrpgBundleV1(game); const sessionId = await startCommunityTtrpgGameV1(game, bundle); const session = await db.productRuntimeSessions.get(sessionId); navigate(session ? `/ttrpg/play?project=${session.projectId}&work=${session.workId}&session=${sessionId}` : '/ttrpg/library') }
    catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)) }
    finally { setBusy('') }
  }
  const visible = gameKey ? games.filter(game => game.key === gameKey) : games
  const Content = 'section'
  const content = <div className="sf-community sf-community-embedded">
    <Content className="sf-community-main" aria-label={sfProjectCopy.text("/source_5fa2d334466d9b839dade817")}><div className="sf-community-intro"><h2><SfProjectMessage id="/source_038a62fb1b3ba7aa7e603dff" /></h2><p>{embedded ? '体验随项目提供的原创冒险，或继续已有的故事。无需先创建世界，配置自己的模型 API 即可开局。' : '你扮演角色，AI 担任主持人。带上自己的选择、疑问和秘密，走进一场由你改变的冒险。'}</p></div>
      {loading && <p role="status"><SfProjectMessage id="/source_bc1aeb75da7e2eeda6421359" /></p>}
      {catalogError && <div className="sf-community-error" role="alert"><p><SfProjectMessage id="/source_e408ffd0c87536b2888a83bf" /></p><small>{catalogError}</small><button onClick={() => setCatalogAttempt(attempt => attempt + 1)}><SfProjectMessage id="/source_a5f62266b30b3b2e0b16d914" /></button></div>}
      {error && <div className="sf-community-error" role="alert">{error}</div>}
      {!loading && !catalogError && !visible.length && <p><SfProjectMessage id="/source_79665354e84510bd4a4c979f" /></p>}
      <div className="sf-community-games">{visible.map(game => <article className="sf-community-game" key={game.key}>
        {game.coverPath && <img src={`${import.meta.env.BASE_URL}${game.coverPath}`} alt={game.title} />}
        <div><span className="sf-community-kicker"><SfProjectMessage id="/source_427629d08658d9846810e367" params={{p0: (game.version)}} /></span><h2>{game.title}</h2><strong>{game.tagline}</strong><p>{game.description}</p>
          <div className="sf-community-details"><span><SfProjectMessage id="/source_c0e00c05267df8da527cab5c" params={{p0: (<Dices size={16} />), p1: (game.minutes)}} /></span><span><Users size={16} />{game.playerCount}</span></div>
          <button disabled={Boolean(busy)} onClick={() => void start(game)}><Play size={17} />{busy === game.key ? '正在准备你的冒险…' : '开始一场新冒险'}<ArrowRight size={18} /></button>
          <small><SfProjectMessage id="/source_9fefd5cb8c8dc2d52c8e9545" /></small>
        </div></article>)}</div>
      {savesError && <div className="sf-community-error" role="alert"><p><SfProjectMessage id="/source_0e60ea5456b24b6d9cf0a48b" params={{p0: (savesError)}} /></p><button onClick={() => setSavesAttempt(attempt => attempt + 1)}><SfProjectMessage id="/source_e08dcf4eedf885a82bbfcebd" /></button></div>}
      {sessions.length > 0 && <section className="sf-community-saves" aria-label={sfProjectCopy.text("/source_e3b5ed22b6d1bbecd8ede21f")}><h2><SfProjectMessage id="/source_59090672a28112b508aff6ea" /></h2>{sessions.map(session => <Link key={session.id} to={`/ttrpg/play?project=${session.projectId}&work=${session.workId}&session=${session.id}`}><div><strong>{session.title}</strong><small>{session.parentSessionId != null ? '恢复的冒险 · ' : ''}{new Date(session.updatedAt).toLocaleString('zh-CN')}</small></div><ArrowRight size={18} /></Link>)}</section>}
      <footer><SfProjectMessage id="/source_c721f5e70e513c1ce6f72306" /></footer>
    </Content>
  </div>
  return embedded ? content : <ProductFrame product="ttrpg" title="跑团" page="跑团作品" navigation={[{label:"作品库",path:"/ttrpg/library"},{label:"游玩",path:"/ttrpg/play",active:true},{label:"通用设置",path:"/home/settings"}]}>{content}</ProductFrame>
}
