import { ProjectCopyError as SfProjectCopyError, ProjectCopyText } from "../../i18n/project-copy-value"
import { preserveProjectUiMessage, useProjectMessageState } from '../../i18n/project-message-state'
import { ProjectCopyMessage as SfProjectMessage3, useProjectCopy as useSfProjectCopy3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
/**
 * 场景考证 — Phase 27.2a
 *
 * 写作/构思时一键考证：用户描述当前场景，AI 结合本作品的
 * 世界观 + 历史年表 + 真实与幻想规则，给出符合背景的细节、
 * 设定校验与情节灵感。
 */
import { useState, useEffect, useRef } from 'react'
import { useTranslation } from '../../i18n'
import { streamUITranslator } from '../../i18n/stream-ui'
import { ScanSearch, Sparkles, Loader2 } from 'lucide-react'
import { useWorldGroupStore } from '../../stores/world-group'
import { useAIStream } from '../../hooks/useAIStream'
import { createAISessionKey } from '../../stores/ai-generation-session'
import { assembleContext } from '../../lib/registry/assemble-context'
import { buildSceneVerifyPrompt } from '../../lib/ai/adapters/scene-verify-adapter'
import AIStreamOutput from '../shared/AIStreamOutput'
import AutoResizeTextarea from '../shared/AutoResizeTextarea'
import { CInput } from '../shared/CompositionInput'
import WorldGroupSwitcher from '../world-group/WorldGroupSwitcher'
import type { Project } from '../../lib/types'

interface Props {
  project: Project
}

export default function SceneVerifyPanel({ project }: Props) {
  const sfProjectCopy3 = useSfProjectCopy3()

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const { lang } = useTranslation(), streamText = streamUITranslator(lang)
  const activeGroupId = useWorldGroupStore(s => s.activeGroupId)
  const ai = useAIStream(createAISessionKey(
    project.id!,
    'scene.verify',
    `${project.activeWorldId}:${project.activeWorkId}:${project.enableMultiWorld ? activeGroupId ?? 'global' : 'project'}`,
  ))

  const scopeKey = `${project.id}:${project.activeWorldId}:${project.activeWorkId}:${project.enableMultiWorld ? activeGroupId : 'single'}`
  const currentScope = useRef(scopeKey); currentScope.current = scopeKey
  const draftKey = `sf-scene-verify-v2-${scopeKey}`
  const [scene, setScene] = useState('')
  const [sceneEra, setSceneEra] = useState('')
  const [sceneLocation, setSceneLocation] = useState('')
  const [researchMode, setResearchMode] = useState<'scene' | 'plan' | 'sources'>('scene')
  const [sources, setSources] = useState('')
  const [readSources, setReadSources] = useState<string[]>([])
  const [building, setBuilding] = useState(false)
  const [researchError, setResearchError] = useProjectMessageState('')
  const [hasLegacyDraft, setHasLegacyDraft] = useState(false)
  const [legacyText, setLegacyText] = useState('')

  // 草稿持久化
  useEffect(() => {
    setLegacyText(''); setHasLegacyDraft(false); setResearchError(''); setScene(''); setSceneEra(''); setSceneLocation(''); setSources(''); setReadSources([]); setResearchMode('scene')
    try {
      setHasLegacyDraft(!!localStorage.getItem(`sf-scene-verify-${project.id}`))
      const saved = localStorage.getItem(draftKey)
      if (saved) {
        const d = JSON.parse(saved)
        setScene(d.scene || ''); setSceneEra(d.sceneEra || ''); setSceneLocation(d.sceneLocation || ''); setSources(d.sources || ''); if (['scene', 'plan', 'sources'].includes(d.researchMode)) setResearchMode(d.researchMode)
      }
    } catch { /* ignore */ }
  }, [draftKey, project.id, setResearchError])
  useEffect(() => {
    const t = setTimeout(() => {
      try { localStorage.setItem(draftKey, JSON.stringify({ scene, sceneEra, sceneLocation, sources, researchMode })) } catch { /* ignore */ }
    }, 500)
    return () => clearTimeout(t)
  }, [draftKey, scene, sceneEra, sceneLocation, sources, researchMode])

  const handleVerify = async () => {
    if (!scene.trim() || !project.activeWorldId || !project.activeWorkId) return
    const operationScope = scopeKey
    setBuilding(true)
    setResearchError('')
    try {
      const assembled = await assembleContext({
        projectId: project.id!,
        scope: { projectId: project.id!, worldId: project.activeWorldId, workId: project.activeWorkId },
        locale: lang,
        manualSourceText: sources.trim() ? sfProjectCopy.text('/source_74ea82c5d9f456d80cb39321', { p0: sources.trim() }) : '',
        worldGroupId: project.enableMultiWorld ? activeGroupId ?? null : null,
        sourceKeys: ['canonAssertions', 'worldview', 'storyCore', 'powerSystem', 'codex', 'historical', 'worldRules', 'locations', 'references', 'manualText'],
      })
      if (currentScope.current !== operationScope) return
      if (sources.trim() && (!assembled.included.includes('manualText') || assembled.trimmed?.includes('manualText') || assembled.sourceEvidence?.some(source => source.key === 'manualText' && source.delivery === 'truncated'))) throw new SfProjectCopyError("/source_7bd3dc0a349cab91254d3434", '本次资料未完整进入上下文预算，请减少材料或缩小研究问题；未发起模型分析。')
      setReadSources(assembled.segments.map(segment => segment.label).filter(Boolean))
      const part = (key: string) => {
        const idx = assembled.included.indexOf(key)
        return idx >= 0 ? assembled.segments[idx]?.content ?? '' : ''
      }
      const worldContext = assembled.text
      const historyContext = part('historical')
      const worldRulesContext = part('worldRules')
      setBuilding(false)
      const messages = buildSceneVerifyPrompt({
        locale: lang,
        worldContext,
        historyContext,
        worldRulesContext,
        scene,
        sceneEra: sceneEra || undefined,
        sceneLocation: sceneLocation || undefined,
        researchMode, hasSuppliedSources: !!sources.trim() || assembled.included.includes('references'),
      })
      await ai.start(messages, undefined, {
        formalEntryId: 'world.scene.verify', category: 'scene.verify', projectId: project.id!,
      })
    } catch (error) {
      if (currentScope.current === operationScope) {
        setResearchError(preserveProjectUiMessage(error, error instanceof Error
          ? error.message : new ProjectCopyText('/source_ff0aac55394f633bbcf661ac', '研究资料读取失败，请检查后重试。')))
      }
    } finally {
      setBuilding(false)
    }
  }

  return (
    <div className="max-w-3xl space-y-5">
      {/* 顶部 */}
      <div className="pb-4 border-b border-border/40">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-text-primary flex items-center gap-2"><SfProjectMessage id="/source_d600be941cb9eb1b76365235" params={{p0: (<ScanSearch className="w-5 h-5" />)}} /></h2>
            <p className="text-xs text-text-muted mt-0.5">
              <SfProjectMessage id="/source_4d34cbee1987d7143b60b2cb" /></p>
          </div>
          {project.enableMultiWorld && <WorldGroupSwitcher />}
        </div>
      </div>

      {hasLegacyDraft && <aside className="rounded border border-border p-3 text-xs text-text-muted"><SfProjectMessage id="/source_8eb350c40be004d141f1c9a5" params={{p0: (<button type="button" className="ml-2 text-accent" onClick={() => setLegacyText(localStorage.getItem(`sf-scene-verify-${project.id}`) || '')}><SfProjectMessage id="/source_15bb8eb64796dccf8129eb0b" /></button>), p1: (legacyText && <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap">{legacyText}</pre>)}} /></aside>}
      <label className="block text-sm"><SfProjectMessage id="/source_d506e98738308789a69a844e" params={{p0: (<select aria-label={sfProjectCopy.text("/source_6042469109e96b639ab1b967")} value={researchMode} onChange={event => setResearchMode(event.target.value as typeof researchMode)} disabled={building || ai.isStreaming} className="ml-3 rounded border border-border bg-bg-base p-2">
          <option value="scene"><SfProjectMessage id="/source_944e4e8c559d70cc107fb66e" /></option><option value="plan"><SfProjectMessage id="/source_c3542383b6fd453da9c4165e" /></option><option value="sources"><SfProjectMessage id="/source_d47cb6c0d46c205d91a687ca" /></option>
        </select>)}} /></label>
      <label className="block text-sm"><SfProjectMessage id="/source_12c598bcd272f38cdd3dca12" params={{p0: (<AutoResizeTextarea aria-label={sfProjectCopy3.text("/source_e7a8dc093f5a7e726c9e04f9")} value={sources} onChange={event => setSources(event.target.value)} minRows={3} className="mt-2 w-full rounded border border-border bg-bg-base p-3" />)}} /></label>
      {readSources.length > 0 && <p className="text-xs text-text-muted"><SfProjectMessage id="/source_c8e45678f3a453a478bc5134" params={{p0: (readSources.join('、'))}} /></p>}

      {/* 场景输入 */}
      <section>
        <label className="block text-sm font-medium text-text-primary mb-2"><SfProjectMessage id="/source_60912cb15e307c53f6908a44" /></label>
        <AutoResizeTextarea
          value={scene}
          onChange={e => setScene(e.target.value)}
          placeholder={sfProjectCopy2.text("/source_ba6e1508461479023dd56bde")}
          className="w-full text-sm bg-bg-base border border-border rounded-lg px-4 py-3 text-text-primary placeholder:text-text-muted resize-none focus:outline-none focus:border-accent"
          minRows={4}
        />
      </section>

      {/* 时代 / 地点（可选） */}
      <section className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-text-muted mb-1"><SfProjectMessage id="/source_751f4f443301b212195a8e36" /></label>
          <CInput
            value={sceneEra}
            onChange={e => setSceneEra(e.target.value)}
            placeholder={sfProjectCopy.text("/source_5bf4174f1703e4f6af4795ec")}
            className="w-full px-3 py-2 bg-bg-base border border-border rounded-lg text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent"
          />
        </div>
        <div>
          <label className="block text-xs text-text-muted mb-1"><SfProjectMessage id="/source_e1d7dac8709b64c5a3ef9493" /></label>
          <CInput
            value={sceneLocation}
            onChange={e => setSceneLocation(e.target.value)}
            placeholder={sfProjectCopy.text("/source_feebcdda1dfa557ca99087e0")}
            className="w-full px-3 py-2 bg-bg-base border border-border rounded-lg text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent"
          />
        </div>
      </section>

      {/* 考证按钮 */}
      <div className="flex items-center gap-2">
        <button
          onClick={handleVerify}
          disabled={!scene.trim() || !project.activeWorldId || !project.activeWorkId || ai.isStreaming || building}
          className="flex items-center gap-1.5 px-4 py-2 bg-accent text-white rounded-lg text-sm font-medium hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          {building || ai.isStreaming ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {building ? <SfProjectMessage2 id="/source_f501d88ce6561d85034115d0" /> : ai.isStreaming ? <SfProjectMessage3 id="/source_41ac1378a6c5f2681825e0a5" /> : <SfProjectMessage2 id="/source_eced9fa2e24c0201353492c1" />}
        </button>
        {ai.isStreaming && (
          <button onClick={ai.stop} className="text-xs text-text-muted hover:text-red-500 transition-colors"><SfProjectMessage3 id="/source_69076ce75184ec551579d5ac" /></button>
        )}
      </div>

      {researchError && <p role="alert" className="text-sm text-error">{researchError}</p>}
      {/* 只读研究建议，不提供虚假的采纳按钮 */}
      {(ai.output || ai.isStreaming || ai.error) && (
        <AIStreamOutput
          output={ai.output}
          isStreaming={ai.isStreaming}
          error={ai.error}
          tokenUsage={ai.tokenUsage}
          onStop={ai.stop}
          onRetry={handleVerify}
          placeholder={streamText('researchPlaceholder')}
          moduleKey="scene.verify"
        />
      )}
    </div>
  )
}
