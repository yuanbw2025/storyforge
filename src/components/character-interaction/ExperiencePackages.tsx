import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import {useTranslation as useSfHelperLocale} from "../../i18n"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import {useEffect, useRef, useState} from 'react'
import type {WorkspaceScope} from '../../lib/types'
import {CHAT_EXPERIENCE_FILE_LIMIT, previewChatExperiencePackageV1, installChatExperiencePackageV1,
  exportChatExperiencePackageV1, chatPackageKindCopy, packageIntegrityIssue, type ChatExperiencePackagePreviewV1} from '../../lib/character-interaction/experience-package'
import {downloadTextFile} from '../../lib/export/text-export'
import ExperienceInfo from './ExperienceInfo'


function Summary({value}: {value: ChatExperiencePackagePreviewV1['summary']}) {
 const sfDisplayCopy=useSfDisplayCopy()
const triggerNames: Record<string, string> = {'scene-start': sfDisplayCopy.text("/source_9b2631033e6eae6af658ebc9"), 'player-response': sfDisplayCopy.text("/source_e540078a7fb997ede0de4e3c"), continue: sfDisplayCopy.text("/source_0ac630d4047f61eb2317b03c"), return: sfDisplayCopy.text("/source_6e6032680b03ce50819b5bb8"), 'player-seed': sfDisplayCopy.text("/source_b4a03f195510e3999c34b369")}

  const { lang } = useSfHelperLocale()

  return <div className="space-y-2">
    <ExperienceInfo value={value.experienceInfo}/>
    <p><SfProjectMessage id="/source_7e696b3680e3999aded309b1" params={{p0: (chatPackageKindCopy(value)?.formatNative(lang) ?? value.kind), p1: (value.actors.map(actor => actor.name).join('、'))}} /></p>
    <p><SfProjectMessage id="/source_e93c4975cee62eb30850c504" params={{p0: (value.opening.scenes.map(scene => scene.title).join('、'))}} /></p>
    {value.opening.persona && <p><SfProjectMessage id="/source_d2fdf813027a2f0c2b96dcd4" params={{p0: (value.opening.persona.name), p1: (value.opening.persona.description)}} /></p>}
    {value.maxActions > 0 && <p><SfProjectMessage id="/source_6399b565035ae4ae4923ee40" params={{p0: (value.triggers.map(trigger => triggerNames[trigger]).join('、') || getSfHelperCopy().text("/source_3cffa9757b693b528a5eccc0")), p1: (value.maxActions), p2: (value.newSituations ? getSfHelperCopy().text("/source_226af394a450ffce7a49a4ec") : getSfHelperCopy().text("/source_22a8c81a312f86ef491f5ec7"))}} /></p>}
    <p><SfProjectMessage id="/source_ef6b404cae8c83522f0b5abe" params={{p0: (value.media.length), p1: (Math.ceil(value.media.reduce((sum, asset) => sum + asset.bytes, 0) / 1024))}} /></p>
    {value.media.length > 0 && <details><summary><SfProjectMessage id="/source_3ba0f89eb4dbdb9918bb5bd6" /></summary><ul>{value.media.map((asset, index) => <li key={index}>{asset.name} · {asset.license || <SfProjectMessage2 id="/source_e104c9c0a4692b299b685ba9" />}</li>)}</ul></details>}
    {value.credits.length > 0 && <details><summary><SfProjectMessage id="/source_2fee39cf17deeda804630135" /></summary><ul>{value.credits.map((credit, index) => <li key={index}>{credit.name} · {credit.creator || <SfProjectMessage2 id="/source_d47b2f12582df3765a77981b" />} · {credit.version || <SfProjectMessage2 id="/source_a805df366f19ba83aff8c826" />}</li>)}</ul></details>}
  </div>
}

export default function ExperiencePackages({scope, disabled, releases, onInstalled}: {
  scope: WorkspaceScope; disabled: boolean
  releases: Array<{id: number; title: string; version: number}>
  onInstalled: () => Promise<void>
}) {
  const sfProjectCopy = useSfProjectCopy()
  const { lang } = useSfHelperLocale()

  const [preview, setPreview] = useState<ChatExperiencePackagePreviewV1 | null>(null)
  const [busy, setBusy] = useState(false), [error, setError] = useSfProjectMessageState(''), [notice, setNotice] = useSfProjectMessageState('')
  const [releaseId, setReleaseId] = useState('')
  const localConflict = preview?.existing.some(item => item.error && item.releaseHash === preview.releaseHash) === true
  const versionConflict = preview?.existing.some(item => item.localVersion === preview.releaseVersion && item.releaseHash !== preview.releaseHash) === true
  const generation = useRef(0), working = useRef(false)
  useEffect(() => () => {generation.current++}, [])
  const read = async (file?: File) => {
    if (disabled || working.current) return
    const id = ++generation.current
    setPreview(null); setError(''); setNotice('')
    if (!file) return
    working.current = true; setBusy(true)
    try {
      if (!file.size || file.size > CHAT_EXPERIENCE_FILE_LIMIT) throw new SfProjectCopyError("/source_4683511d30fece6b74945c69", '请选择不超过 384 MiB 的完整体验包 JSON')
      const next = await previewChatExperiencePackageV1({scope, bytes: await file.arrayBuffer()})
      if (generation.current === id) setPreview(next)
    } catch (cause) {if (generation.current === id) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))}
    finally {if (generation.current === id) {working.current = false; setBusy(false)}}
  }
  const act = async (operation: () => Promise<void>) => {
    if (disabled || working.current) return
    const id = generation.current
    working.current = true; setBusy(true); setError(''); setNotice('')
    try {await operation()}
    catch (cause) {if (generation.current === id) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))}
    finally {if (generation.current === id) {working.current = false; setBusy(false)}}
  }
  return <details className="my-4 min-w-0 rounded border border-border p-3 text-sm" aria-label={sfProjectCopy.text("/source_37d0e23338326574064598a3")}>
    <summary><SfProjectMessage id="/source_2376e8353a208173cd995f0c" /></summary>
    <p className="my-3"><SfProjectMessage id="/source_8001f716b13bf242835f213b" /></p>
    <label className="block"><SfProjectMessage id="/source_3daef879fc8857745a221928" params={{p0: (<input className="block max-w-full" type="file" accept=".json,application/json" disabled={disabled || busy}
      onChange={event => {const file = event.target.files?.[0]; event.target.value = ''; void read(file)}}/>)}} /></label>
    {busy && <p role="status"><SfProjectMessage id="/source_c9e2fe0eb8aa18c95ab860f3" /></p>}
    {error && <p role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {preview && <section className="mt-3 space-y-3 break-words" aria-label={sfProjectCopy.text("/source_b963251769e255ccf7768fcc")}>
      <h3>{preview.title}</h3><p className="whitespace-pre-wrap">{preview.description}</p>
      <Summary value={preview.summary}/>
      <p><SfProjectMessage id="/source_3eac6c87f8a0e132b7c12c32" /></p>
      <p><SfProjectMessage id="/source_d49ff7b70d11d5015caa1062" /></p>
      {preview.existing.length > 0 && <details><summary><SfProjectMessage id="/source_7849e10d331e7a4bbde12adf" params={{p0: (preview.existing.length)}} /></summary>
        <p><SfProjectMessage id="/source_cca3ede9a97f0bcd9d0a18ed" /></p>
        {preview.existing.map(item => <section key={item.releaseId} className="my-3 rounded border border-border p-2">
          <h4><SfProjectMessage id="/source_4a7eed4c1dccd06389cf0ef4" params={{p0: (item.localVersion), p1: (item.error ? getSfHelperCopy().text("/source_eb36c86a6059ae16072b802b") : item.sameContent ? getSfHelperCopy().text("/source_f7cf4b1ccbe9c9ad52573c4e") : item.localVersion === preview.releaseVersion ? getSfHelperCopy().text("/source_2329d2fb64de6852f25fc257") : getSfHelperCopy().text("/source_e1d416930f6ab5caee54a1dd"))}} /></h4>
          {item.error && <p>{item.error === packageIntegrityIssue.original ? packageIntegrityIssue.formatNative(lang) : item.error}</p>}{item.summary && <Summary value={item.summary}/>}<p className="break-all text-xs"><SfProjectMessage id="/source_1cdc898cb4be30deab5154b4" params={{p0: (item.releaseHash)}} /></p>
        </section>)}
      </details>}
      <p className="break-all text-xs"><SfProjectMessage id="/source_b49c54456197e68c7e7ef568" params={{p0: (preview.bundleHash)}} /></p>
      {localConflict && <p role="alert"><SfProjectMessage id="/source_fd698cd09c3ce66b5375939a" /></p>}
      {versionConflict && <p role="alert"><SfProjectMessage id="/source_a58ddf6aa6db9c3b5cb3ca2c" /></p>}
      <button type="button" className="lf-action lf-action-primary" disabled={disabled || busy || localConflict || versionConflict} onClick={() => void act(async () => {
        const id = generation.current
        await installChatExperiencePackageV1(preview)
        if (generation.current !== id) return
        setPreview(null); setNotice(new SfProjectCopyText("/source_a12f6a2d2e421a12b88a59f7", '体验包已安装。可以选择版本开始新会话，或继续原来的存档。'))
        await onInstalled()
      })}><SfProjectMessage id="/source_6e45089b132bf23c38847162" /></button>
      <button type="button" className="lf-action" disabled={busy} onClick={() => {generation.current++; setPreview(null); setError('')}}><SfProjectMessage id="/source_191a09e32e312bc41026aca7" /></button>
    </section>}
    {releases.length > 0 && <div className="mt-4 space-y-2"><label className="block"><SfProjectMessage id="/source_eec95b92e5b8bc3a5607497d" params={{p0: (<select className="block max-w-full" aria-label={sfProjectCopy.text("/source_63230cd43fb5a9cc35d8650d")} value={releaseId} disabled={disabled || busy} onChange={event => setReleaseId(event.target.value)}>
      <option value=""><SfProjectMessage id="/source_fd76177653a0347eae4187fa" /></option>{releases.map(release => <option key={release.id} value={release.id}><SfProjectMessage id="/source_394986b350fd66c7e1b4826f" params={{p0: (release.title), p1: (release.version)}} /></option>)}
    </select>)}} /></label><button type="button" className="lf-action" disabled={disabled || busy || !releases.some(release => String(release.id) === releaseId)} onClick={() => void act(async () => {
      const id = generation.current, bundle = await exportChatExperiencePackageV1({scope, productReleaseId: Number(releaseId)})
      if (generation.current !== id) return
      await downloadTextFile(JSON.stringify(bundle), `chat-${bundle.productRelease.contentHash.slice(0, 12)}.game.json`, 'application/json')
      if (generation.current !== id) return
      setNotice(new SfProjectCopyText("/source_3409e8927ccff34036f1cd29", '已导出完整体验包；聊天存档与制作草稿请使用作品完整备份保存。'))
    })}><SfProjectMessage id="/source_9945a574f426848440d89a62" /></button></div>}
  </details>
}
