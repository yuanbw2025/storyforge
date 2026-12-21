import { useTranslation } from '../../i18n'
import { productProductionText } from '../../i18n/product-production'
import { chatUpgradeBlockerLabels } from '../../i18n/chat-creation-labels'
import { useProjectCopy as useSfDisplayCopy2 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import {useEffect, useRef, useState} from 'react'
import type {WorkspaceScope} from '../../lib/types'
import {readChatReleaseUpgradePlanV1, type ChatReleaseUpgradePlanV1} from '../../lib/character-interaction/release-upgrade-plan'
import {copyChatSaveToReleaseV1} from '../../lib/character-interaction/release-upgrade'
import ExperienceInfo from './ExperienceInfo'




export default function ReleaseUpgrade({scope, sessionId, disabled, releases, rollback, onCopied, onRollback}: {
  scope: WorkspaceScope; sessionId: number; disabled: boolean
  releases: Array<{id: number; title: string; version: number}>
  rollback?: {id: number; title: string}
  onCopied: (sessionId: number) => Promise<void>
  onRollback: (sessionId: number) => Promise<void>
}) {
  const { lang } = useTranslation()
  const compatibilityLabels = chatUpgradeBlockerLabels(lang)
  const sfDisplayCopy2=useSfDisplayCopy2()
const changes = {title: sfDisplayCopy2.text('/source_03b2675193cf688cbf3ca4c1'), description: sfDisplayCopy2.text("/source_b66187bd2219397228023ae1"), pictures: sfDisplayCopy2.text("/source_a1d81c26fbe314ea724c9dd9"), 'release-metadata': sfDisplayCopy2.text("/source_a596c619e4b803472668dcba")}

 const sfDisplayCopy=useSfDisplayCopy()
const blockers: Record<ChatReleaseUpgradePlanV1['blockers'][number], string> = {
  'closed-save': sfDisplayCopy.text("/source_3bac7f344a8c18ed2a7eeaa5"),
  'unfinished-run': sfDisplayCopy.text("/source_e0f4ddb60c62cbbb73cfa257"),
  'pending-edit': sfDisplayCopy.text("/source_891307ceeb476304e95aba1b"),
  'pending-situation': sfDisplayCopy.text("/source_baa6fb95cc971d81fdb55903"),
}

  const sfProjectCopy = useSfProjectCopy()

  const [target, setTarget] = useState(''), [error, setError] = useSfProjectMessageState(''), [busy, setBusy] = useState(false)
  const [preview, setPreview] = useState<{plan: ChatReleaseUpgradePlanV1; commandId: string} | null>(null)
  const generation = useRef(0), working = useRef(false)
  useEffect(() => () => {generation.current++}, [])
  const act = async (operation: (generation: number) => Promise<void>) => {
    if (disabled || working.current) return
    const id = generation.current
    working.current = true; setBusy(true); setError('')
    try {await operation(id)}
    catch (cause) {if (generation.current === id) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))}
    finally {if (generation.current === id) {working.current = false; setBusy(false)}}
  }
  if (!releases.length && !rollback) return null
  return <details aria-label={sfProjectCopy.text("/source_33aec9ac14983681c3c20633")} className="my-3 min-w-0 rounded border border-border p-3 text-xs">
    <summary><SfProjectMessage id="/source_7c123d8818dd1bcd5d0295fb" /></summary>
    {rollback && <div className="my-3"><p><SfProjectMessage id="/source_450a1d6b9ea08103ce63d0cd" params={{p0: (rollback.title)}} /></p>
      <button type="button" className="lf-action" disabled={disabled || busy} onClick={() => void act(async id => {if (generation.current === id) await onRollback(rollback.id)})}><SfProjectMessage id="/source_bf47cc72cc64240017f4030a" /></button></div>}
    {releases.length > 0 && <><label className="my-3 block"><SfProjectMessage id="/source_02fbdff6f2ca20bc2b500ec5" params={{p0: (<select aria-label={sfProjectCopy.text("/source_6f6b885e8e702281998090f1")} className="block max-w-full" value={target} disabled={disabled || busy}
      onChange={event => {generation.current++; setTarget(event.target.value); setPreview(null); setError('')}}>
      <option value=""><SfProjectMessage id="/source_cec5c7fd45c469efdb035941" /></option>{releases.map(release => <option key={release.id} value={release.id}><SfProjectMessage id="/source_c174618ed6b43418082ff29b" params={{p0: (release.title), p1: (release.version)}} /></option>)}
    </select>)}} /></label>
    <button type="button" className="lf-action" disabled={disabled || busy || !releases.some(release => String(release.id) === target)} onClick={() => void act(async id => {
      setPreview(null)
      const plan = await readChatReleaseUpgradePlanV1({scope, parentSessionId: sessionId, targetReleaseId: Number(target)})
      if (generation.current === id) setPreview({plan, commandId: `chat.upgrade:${crypto.randomUUID()}`})
    })}><SfProjectMessage id="/source_16a1f25c8d98bec7d9dd6388" /></button></>}
    {busy && <p role="status"><SfProjectMessage id="/source_d3539db00ebaa6c8d0640ed0" /></p>}
    {error && <p role="alert">{error}</p>}
    {preview && <section aria-label={sfProjectCopy.text("/source_0a43a7dc698fee07bf870bbb")} className="my-3 space-y-2">
      <p><SfProjectMessage id="/source_d977482eb60aadc401d7fb9b" params={{p0: (preview.plan.sourceTitle), p1: (preview.plan.targetTitle)}} /></p>
      {'sourceExperienceInfo' in preview.plan.compatibility && <div className="space-y-3">
        <section aria-label={sfProjectCopy.text("/source_5d025308db35faee45b14a68")}><p><SfProjectMessage id="/source_5d025308db35faee45b14a68" /></p><ExperienceInfo value={preview.plan.compatibility.sourceExperienceInfo}/></section>
        <section aria-label={sfProjectCopy.text("/source_45541d4fc4c592dd17ea68bc")}><p><SfProjectMessage id="/source_45541d4fc4c592dd17ea68bc" /></p><ExperienceInfo value={preview.plan.compatibility.targetExperienceInfo}/></section>
      </div>}
      {preview.plan.compatibility.changes.length > 0 && <p><SfProjectMessage id="/source_d1063c2f98b11f9b2ecb0a92" params={{p0: (preview.plan.compatibility.changes.map(change => changes[change]).join(productProductionText(lang, 'listSeparator')))}} /></p>}
      {preview.plan.canCopy ? <>
        <p><SfProjectMessage id="/source_223689c22b4f468ae019fec8" /></p>
        <p><SfProjectMessage id="/source_65ea70c52d71923e6e207b08" /></p>
        <button type="button" className="lf-action lf-action-primary" disabled={disabled || busy} onClick={() => void act(async id => {
          const child = await copyChatSaveToReleaseV1({scope, title: sfDisplayCopy.text('/source_92e58dddf6212ee25c1ab9d6', { p0: preview.plan.sourceTitle.slice(0, 180) }),
            request: {parentSessionId: sessionId, targetReleaseId: preview.plan.targetReleaseId, expectedPlanHash: preview.plan.planHash, commandId: preview.commandId}})
          if (generation.current === id) await onCopied(child.id!)
        })}><SfProjectMessage id="/source_2eb31f3f152675216f1627f0" /></button>
      </> : <>
        <p>{preview.plan.compatibility.disposition === 'same-version' ? <SfProjectMessage2 id="/source_4923ee2589e050a664b2f845" /> : <SfProjectMessage2 id="/source_77c53ee1cccf92e0961fa9c7" />}</p>
        <ul>{preview.plan.compatibility.blockers.map(reason => <li key={reason}>{compatibilityLabels[reason]}</li>)}
          {preview.plan.blockers.map(reason => <li key={reason}>{blockers[reason]}</li>)}</ul>
      </>}
      <button type="button" className="lf-action" disabled={busy} onClick={() => {generation.current++; setPreview(null); setError('')}}><SfProjectMessage id="/source_d6feded758aed3eb5413d979" /></button>
    </section>}
  </details>
}
