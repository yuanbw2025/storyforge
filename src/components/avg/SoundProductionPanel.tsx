import { useTranslation } from '../../i18n'
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import type { ProjectUiMessage as SfNoticeMessage } from '../../i18n/project-message-state'
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback, useEffect, useState, type ComponentProps } from 'react'
import type { WorkspaceScope } from '../../lib/types'
import type { readAvgAssemblyWorkspaceV1 } from '../../lib/avg/assembly-service'
import { configureAvgChosenSoundDraftV1 } from '../../lib/avg/sound-author-service'
import { avgSoundProductionExecutionReadyV1, avgSoundProductionTemplates } from '../../lib/avg/sound-production-brief'
import { AVG_SOUND_COMPILED_KEY_V1, AVG_SOUND_PLAN_KEY_V1, AVG_SOUND_PROPOSAL_KEY_V1 } from '../../lib/avg/sound-production-plan'
import { stopProductProductionV1 } from '../../lib/product-production/service'
import SoundPlanPanel from './SoundPlanPanel'
import SoundReviewPanel from './SoundReviewPanel'

type Props = { scope: WorkspaceScope; view: Awaited<ReturnType<typeof readAvgAssemblyWorkspaceV1>>
  disabled: boolean; canAdopt: boolean; sourcesReady: boolean; declaration: string; visible: boolean; generating: boolean
  onPending: (value: boolean) => void; onAction: (action: () => Promise<void>) => Promise<void>; onReload: () => Promise<void>
  onGenerate: () => Promise<void>; onCancel: () => void; onNotice: (text: SfNoticeMessage) => void }
function SoundCandidate({ onReviewPending, ...props }: Omit<ComponentProps<typeof SoundReviewPanel>, 'onPending'> & { onReviewPending: (key: string, value: boolean) => void }) {
  const key = props.raw.artifactKey
  const pending = useCallback((value: boolean) => onReviewPending(key, value), [onReviewPending, key])
  return <SoundReviewPanel {...props} onPending={pending}/>
}
export default function SoundProductionPanel({ scope, view, disabled, canAdopt, sourcesReady, declaration, visible, generating,
  onPending, onAction, onReload, onGenerate, onCancel, onNotice }: Props) {
  const sfProjectCopy2 = useSfProjectCopy2()

  const { lang } = useTranslation()
  const sfProjectCopy = useSfProjectCopy()

  const [planPending, setPlanPending] = useState(false), [reviews, setReviews] = useState<Record<string, boolean>>({}), [expanded, setExpanded] = useState('')
  const reviewPending = Object.values(reviews).some(Boolean)
  const onReviewPending = useCallback((key: string, value: boolean) => setReviews(old => old[key] === value ? old : { ...old, [key]: value }), [])
  useEffect(() => { onPending(planPending || reviewPending); return () => onPending(false) }, [planPending, reviewPending, onPending])
  const details = view.details, planning = details?.executionBrief?.avgSoundPlanning, productionId = details?.production.id, build = details?.build
  if (!planning || !productionId || !build) return null
  const templates = avgSoundProductionTemplates(planning)
  const accepted = (key: string) => view.artifacts.find(a => a.artifactKey === key && a.status === 'accepted')
  const pending = (key: string) => view.artifacts.find(a => a.artifactKey === key && a.status === 'pending')
  const proposal = accepted(AVG_SOUND_PROPOSAL_KEY_V1), plan = accepted(AVG_SOUND_PLAN_KEY_V1), compiled = accepted(AVG_SOUND_COMPILED_KEY_V1)
  const processing = details.executionBrief?.avgAudioProcessing?.entries.filter(e => e.domain === 'sound') ?? []
  const processingRequired = (key: string) => processing.some(e => e.requirementKey === key)
  const allActualTargets = templates.every(t => accepted(`avg.sound.raw.${t.requirementKey}`)
    && (!processingRequired(t.requirementKey) || accepted(`avg.sound.processed.${t.requirementKey}`)))
  const allChoices = templates.every(t => accepted(`avg.sound.choice.${t.requirementKey}`))
  const enabled = avgSoundProductionExecutionReadyV1(), pendingBrief = details.production.status === 'brief-ready' && details.brief?.revision !== build.briefRevision
  let failures: string[] = []
  if (build.failureJson !== '{}') {
    try {
      const failure = JSON.parse(build.failureJson)
      const tasks = failure.taskFailures ? Object.values(failure.taskFailures) as Array<{ taskKey?: string; code?: string; detail?: string }> : [failure]
      failures = tasks.map(t => `${t.taskKey ?? sfProjectCopy.text('/source_de0725909aef1334422b9a39')}${lang === 'zh-CN' ? '：' : ': '}${t.detail ?? t.code ?? sfProjectCopy.text('/source_caa57d8867289df6f0fb24c4')}`)
    } catch { failures = [sfProjectCopy.text('/source_e6b8e47e19a706edddc0f737')] }
  }
  return <section className="lf-paper avg-sound-production" aria-label={sfProjectCopy.text("/source_479d02ead739785347be132f")}><h4><SfProjectMessage id="/source_6bc6901adbe6625812640f9d" /></h4>
    {planning.version === 2 ? <p><SfProjectMessage id="/source_896432b3af6996fc8b3629ed" /></p>
      : <p><SfProjectMessage id="/source_06507238e158b8e381f75471" params={{p0: (templates.length), p1: (templates.filter(t => t.source.kind === 'generate-music').length)}} /></p>}
    {!enabled && <p role="status"><SfProjectMessage id="/source_21e91404a8a5c879a16494d9" /></p>}
    {failures.length > 0 && <div role="alert"><p><SfProjectMessage id="/source_1be6213d96de05174044bd8e" /></p>{failures.map((text, i) => <p key={i}>{text}</p>)}</div>}
    {pendingBrief && <p role="status"><SfProjectMessage id="/source_5eee6ffcde058dfb064710ed" /></p>}
    {generating ? <button className="lf-action" onClick={onCancel}><SfProjectMessage id="/source_3323fec870cc9bbb8a6b7ff0" /></button>
      : <button className="lf-action lf-action-primary" disabled={disabled || planPending || reviewPending || !enabled || !canAdopt || !sourcesReady || pendingBrief || !!proposal && !plan || allActualTargets}
        onClick={() => void onGenerate()}>{planning.version === 2 ? <SfProjectMessage2 id="/source_741b827d8f42c3c7a9a83b98" /> : proposal ? <SfProjectMessage2 id="/source_512f452726b8ddc4fe1c68cd" /> : <SfProjectMessage2 id="/source_47c80fe19404912ee7f508fc" />}</button>}
    {proposal && planning.version === 1 && <SoundPlanPanel scope={scope} productionId={productionId} planning={planning.scope} proposal={proposal} adopted={plan} pending={pending(AVG_SOUND_PLAN_KEY_V1)}
      disabled={disabled || reviewPending || generating || !visible || pendingBrief} canAdopt={canAdopt && enabled} compiled={!!compiled} declaration={declaration}
      onPending={setPlanPending} onAction={onAction} onReload={onReload}/>}
    {templates.map(t => { const raw = accepted(`avg.sound.raw.${t.requirementKey}`); return <article key={t.requirementKey} className="avg-assembly-candidate" aria-label={sfProjectCopy2.text("/source_9fc2993079a00afd12950abf", {p0: (`${(t.requirementKey)}`)})}>
      <h5>{t.purpose}</h5><p><SfProjectMessage id="/source_99e4354a55338981a8157f22" params={{p0: (t.channel), p1: (t.cue.phase), p2: (t.cue.volume), p3: (t.cue.loop ? getSfHelperCopy().text("/source_ad3221dd6681f3f5706ce6ef") : getSfHelperCopy().text("/source_d736c7e459521de9cfa48a59")), p4: (t.cue.beatKey)}} /></p>
      {raw ? <><button className="lf-action" disabled={generating || planPending || reviewPending} onClick={() => setExpanded(expanded === t.requirementKey ? '' : t.requirementKey)}>{processingRequired(t.requirementKey) || accepted(`avg.sound.processed.${t.requirementKey}`) ? <SfProjectMessage2 id="/source_61a35624132b3c8a89ca2fe6" /> : <SfProjectMessage2 id="/source_7be720315521cd3904d72297" />}</button>
        {!generating && expanded === t.requirementKey && <SoundCandidate scope={scope} productionId={productionId} raw={raw}
          processed={accepted(`avg.sound.processed.${t.requirementKey}`)} processingRequired={processingRequired(t.requirementKey)}
          review={accepted(`avg.review.audio.${t.requirementKey}`)} pendingReview={pending(`avg.review.audio.${t.requirementKey}`)}
          choice={accepted(`avg.sound.choice.${t.requirementKey}`)} pendingChoice={pending(`avg.sound.choice.${t.requirementKey}`)}
          disabled={disabled || planPending || generating || !visible || pendingBrief || Object.entries(reviews).some(([key, value]) => value && key !== raw.artifactKey)}
          canAdopt={canAdopt && enabled} declaration={declaration} onReviewPending={onReviewPending} onAction={onAction} onReload={onReload}/>}</> : <p><SfProjectMessage id="/source_bd7ec1e47ed5dbd6e900dba1" /></p>}
    </article> })}
    <button className="lf-action" disabled={disabled || planPending || reviewPending || generating || !canAdopt || !enabled || !allChoices || pendingBrief} onClick={() => void onAction(async () => {
      await configureAvgChosenSoundDraftV1({ scope, productionId, expectedDraftRevision: view.draft.revision }); await onReload()
      onNotice(new SfProjectCopyText("/source_88977a7a5c2bae80dcc8781e", '已采用声音已配置到准确台词触发拍和通道；请另行确认演出，再生成联合预览。'))
    })}><SfProjectMessage id="/source_3e34adaa9ca528008a207865" /></button>
    {!build.previewHash && ['authorized', 'building', 'integrating'].includes(build.status) && <button className="lf-action" disabled={disabled || planPending || reviewPending || generating || pendingBrief} onClick={() => void onAction(async () => {
      await stopProductProductionV1({ scope, production: details.production }); await onReload(); onNotice(new SfProjectCopyText("/source_5f0fbb84606f27e4c0d26917", '本批声音制作已明确停止，原响应、音频和费用/失败记录保留。'))
    })}><SfProjectMessage id="/source_b11da4edd0d0d047b7f8a484" /></button>}
    <details><summary><SfProjectMessage id="/source_3fd621fe13ce80e02f83b771" /></summary><pre>{JSON.stringify({ progress: view.soundProgress, usage: view.soundRecordedUsage, failure: build.failureJson }, null, 2)}</pre></details>
  </section>
}
