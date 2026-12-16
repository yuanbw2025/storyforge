import { useId } from 'react'
import { getProjectCopy as getSfSettingsCopy } from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { IS_SHOWCASE } from '../../lib/showcase/policy'
import ShowcaseNotice from '../showcase/ShowcaseNotice'
/** Independent vector-service configuration. Local retrieval is automatic; no maintenance control is shown here. */
import { hasUnmatchedSessionCredentialV1, useAIConfigStore } from '../../stores/ai-config'
import { EMBEDDING_PROXY_ENDPOINTS as PROXY_PAIRS, hasLocalProviderProxy } from '../../lib/ai/proxy-endpoints'
import type { EmbeddingConfig } from '../../lib/types'

const SILICONFLOW_PROXY = '/siliconflow-proxy/v1'

function usesSiliconFlow(baseUrl: string): boolean {
  if (typeof baseUrl !== 'string') return false
  const base = baseUrl.replace(/\/+$/, '')
  return PROXY_PAIRS.some(pair => pair.proxy === SILICONFLOW_PROXY
    && (base === pair.direct || (base === pair.proxy && hasLocalProviderProxy())))
}

// 开发模式使用已登记的本地代理；生产预设在作者点击时改用对应直连地址。
const PRESETS: Array<{ label: string; note: string; cfg: Partial<EmbeddingConfig> }> = [
  { get label() { return getSfSettingsCopy().text("/source_20c614f7d0c9c007d1ce16e4") }, get note() { return getSfSettingsCopy().text("/source_7d5a1719bc523836f25ef021") }, cfg: { provider: 'custom', baseUrl: SILICONFLOW_PROXY, model: 'BAAI/bge-m3' } },
  { get label() { return getSfSettingsCopy().text("/source_cdd704686a3b07033537992e") }, get note() { return getSfSettingsCopy().text("/source_7d5a1719bc523836f25ef021") }, cfg: { provider: 'qwen', baseUrl: '/qwen-proxy/compatible-mode/v1', model: 'text-embedding-v3' } },
  { get label() { return getSfSettingsCopy().text("/source_42a2ce4193780baf54397ff2") }, get note() { return getSfSettingsCopy().text("/source_2195ec04d2826db88ddd4bed") }, cfg: { provider: 'glm', baseUrl: '/glm-proxy/api/paas/v4', model: 'embedding-3' } },
  { get label() { return getSfSettingsCopy().text("/source_db37d7351d4155f037338d7f") }, get note() { return getSfSettingsCopy().text("/source_0a8b32a549347f71bf2f2bdc") }, cfg: { provider: 'ollama', baseUrl: 'http://localhost:11434/v1', model: 'bge-m3', apiKey: '' } },
  { get label() { return getSfSettingsCopy().text("/source_9bf20c146a9473d29f7a42f8") }, get note() { return getSfSettingsCopy().text("/source_7d5a1719bc523836f25ef021") }, cfg: { provider: 'openai', baseUrl: 'https://api.openai.com/v1', model: 'text-embedding-3-small' } },
]

export default function EmbeddingConfigCard() {
  return IS_SHOWCASE ? <ShowcaseNotice /> : <EmbeddingConfigCardFull />
}

function EmbeddingConfigCardFull() {
  const sfProjectCopy = useSfProjectCopy()

  const { embedding, setEmbeddingConfig } = useAIConfigStore()
  const rotationId = useId()
  const showRotation = usesSiliconFlow(embedding.baseUrl)
  return (
    <details className="bg-bg-surface border border-border rounded-xl p-4 mb-6">
      <summary className="cursor-pointer text-sm font-medium text-text-primary"><SfProjectMessage id="/source_d3df4f4b16e91c67bb0b9c81" /></summary>
      <p className="mt-3 mb-3 text-[13px] leading-relaxed text-text-muted">
        <SfProjectMessage id="/source_6b70d4497dbfc37cb09e1d5a" /></p>
      <label className="mb-3 flex items-center gap-2 text-sm text-text-secondary cursor-pointer"><SfProjectMessage id="/source_23c1f6d289459acbacd58391" params={{p0: (<input type="checkbox" checked={embedding.enabled} onChange={e => setEmbeddingConfig({ enabled: e.target.checked })} className="accent-accent" />)}} /></label>
      {embedding.enabled && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {PRESETS.map(p => (
              <button key={p.cfg.baseUrl} onClick={() => {
                const pair = PROXY_PAIRS.find(item => item.proxy === p.cfg.baseUrl)
                setEmbeddingConfig(!hasLocalProviderProxy() && pair ? { ...p.cfg, baseUrl: pair.direct } : p.cfg)
              }}
                className="text-xs px-2.5 py-1.5 rounded-lg bg-bg-elevated border border-border text-text-secondary hover:text-accent hover:border-accent/50 transition-colors text-left">
                <div className="font-medium">{p.label}</div>
                <div className="text-[10px] text-text-muted">{p.note}</div>
              </button>
            ))}
          </div>
          <p className="text-[13px] text-text-muted">
            {hasLocalProviderProxy()
              ? <SfProjectMessage2 id="/source_dd77edaca4f6118fa88f8391" />
              : <SfProjectMessage2 id="/source_66cb6e23371e67be141363c4" />}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-text-secondary mb-1"><SfProjectMessage id="/source_70589413a3c9793339fcf764" /></label>
              <input aria-label={sfProjectCopy.text("/source_98d8d08a1064aca89f2f6e3e")} type="text" value={embedding.baseUrl} onChange={e => setEmbeddingConfig({ baseUrl: e.target.value })}
                className="w-full px-3 py-1.5 bg-bg-base border border-border rounded text-text-primary text-xs focus:outline-none focus:border-accent" />
              {(() => {
                const pair = PROXY_PAIRS.find(p => embedding.baseUrl === p.proxy || embedding.baseUrl === p.direct)
                if (!pair) return null
                const isProxy = embedding.baseUrl === pair.proxy
                return isProxy ? (
                  <button onClick={() => setEmbeddingConfig({ baseUrl: pair.direct })}
                    className="mt-1 text-[13px] px-2 py-1 rounded bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 transition-colors">
                    <SfProjectMessage id="/source_6b248ea3f2a23bcbb333294b" /></button>
                ) : hasLocalProviderProxy() ? (
                  <button onClick={() => setEmbeddingConfig({ baseUrl: pair.proxy })}
                    className="mt-1 text-[13px] px-2 py-1 rounded bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 transition-colors">
                    <SfProjectMessage id="/source_870e8fe2be4ce39d692b66f3" /></button>
                ) : null
              })()}
            </div>
            <div>
              <label className="block text-xs text-text-secondary mb-1"><SfProjectMessage id="/source_11497d72d8d8e866b961f958" /></label>
              <input aria-label={sfProjectCopy.text("/source_11497d72d8d8e866b961f958")} type="text" value={embedding.model} onChange={e => setEmbeddingConfig({ model: e.target.value })}
                className="w-full px-3 py-1.5 bg-bg-base border border-border rounded text-text-primary text-xs focus:outline-none focus:border-accent" />
            </div>
          </div>
          <div>
            <label className="block text-xs text-text-secondary mb-1"><SfProjectMessage id="/source_d2a45d9e5d0564050fb89aa4" params={{p0: (<span className="text-text-muted"><SfProjectMessage id="/source_85cc651dbd480b4dfbc37fa7" /></span>)}} /></label>
            <input aria-label={sfProjectCopy.text("/source_277c65ecdbaec7e5b621579b")} type="password" aria-describedby={showRotation ? rotationId : undefined} value={embedding.apiKey} onChange={e => setEmbeddingConfig({ apiKey: e.target.value })}
              placeholder={sfProjectCopy.text("/source_6946d3ffe03d648cf11d876d")} className="w-full px-3 py-1.5 bg-bg-base border border-border rounded text-text-primary text-xs focus:outline-none focus:border-accent" />
            {showRotation && (
              <p id={rotationId} role="note" className="mt-2 text-xs leading-relaxed text-text-secondary">
                <SfProjectMessage id="/source_dfff3176defa75a1c7173dad" />
              </p>
            )}
            {hasUnmatchedSessionCredentialV1('embedding') && (
              <p className="mt-2 text-xs text-text-secondary" role="status"><SfProjectMessage id="/source_6cbaadd896d800326b2bfbd1" /></p>
            )}
          </div>
        </div>
      )}
    </details>
  )
}
