import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import {useEffect, useRef, useState} from 'react'
import {CHAT_CARD_FILE_LIMIT, confirmChatCharacterCardPreviewV1, previewChatCharacterCardV2, type ChatCharacterCardPreviewV1} from '../../lib/character-interaction/character-card'
import type {ChatPrivateCharacterV1} from '../../lib/character-interaction/private-character'

export default function CharacterCardImport({disabled, onImport}: {disabled: boolean; onImport: (character: ChatPrivateCharacterV1) => void}) {
  const sfProjectCopy = useSfProjectCopy()

  const [preview, setPreview] = useState<ChatCharacterCardPreviewV1 | null>(null), [identity, setIdentity] = useState('')
  const [error, setError] = useSfProjectMessageState(''), [reading, setReading] = useState(false)
  const generation = useRef(0), confirmed = useRef(false)
  useEffect(() => () => {generation.current++}, [])
  const read = async (file: File | undefined) => {
    const id = ++generation.current
    setPreview(null); setIdentity(''); setError(''); confirmed.current = false
    if (!file) {setReading(false); return}
    setReading(true)
    try {
      if (file.size > CHAT_CARD_FILE_LIMIT) throw new SfProjectCopyError("/source_dc65e29587de8f9cafe1c9b8", '角色卡文件不能超过 16 MiB')
      const next = await previewChatCharacterCardV2({bytes: await file.arrayBuffer(), fileName: file.name})
      if (id === generation.current) setPreview(next)
    } catch (cause) {if (id === generation.current) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))}
    finally {if (id === generation.current) setReading(false)}
  }
  return <details className="rounded border border-border p-3" aria-label={sfProjectCopy.text("/source_f902bbc2c9b7ed8eb367d1cf")}>
    <summary><SfProjectMessage id="/source_86990ff9c142ce261c86b705" /></summary>
    <p className="my-3"><SfProjectMessage id="/source_f468511b0d72fc349da2ebb1" /></p>
    <label><SfProjectMessage id="/source_bbcde0e605e60e5cabe5f6f8" params={{p0: (<input type="file" accept=".json,.png,application/json,image/png" disabled={disabled || reading} onChange={event => {const file = event.target.files?.[0]; event.target.value = ''; void read(file)}}/>)}} /></label>
    {reading && <p role="status"><SfProjectMessage id="/source_ae1cc6badae9e9e841c0802c" /></p>}
    {error && <p role="alert">{error}</p>}
    {preview && <div className="mt-3 space-y-3" data-testid="chat-card-preview">
      <h4><SfProjectMessage id="/source_c9aa9b1b60dcb09223e87c96" params={{p0: (preview.name)}} /></h4>
      <p><SfProjectMessage id="/source_a0540d476004be637134faa5" params={{p0: (preview.origin.creator || getSfHelperCopy().text("/source_756762e293f2aaffb9590f45")), p1: (preview.origin.characterVersion || getSfHelperCopy().text("/source_756762e293f2aaffb9590f45"))}} /></p>
      <p><SfProjectMessage id="/source_bba26bbb7effe4bdaff5037f" /></p>
      {preview.origin.creatorNotes && <details><summary><SfProjectMessage id="/source_a3e9cb78732d16e954abbb4e" /></summary><p className="whitespace-pre-wrap break-words">{preview.origin.creatorNotes}</p></details>}
      <dl className="space-y-3">{[
        [sfProjectCopy.text('/source_deeb80ae545c9849b17b32fd'), preview.name], [sfProjectCopy.text('/source_5dcf5633e48be16394a29645'), preview.background],
        [sfProjectCopy.text('/source_070d4ebb790338a4677f052e'), preview.personality], [sfProjectCopy.text('/source_6d5ee0729fa07374813f6cf1'), preview.voice],
      ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd className="max-h-40 overflow-auto whitespace-pre-wrap break-words rounded border border-border p-2">{value || <SfProjectMessage2 id="/source_2f8267a89ad55e6b6ccc4831" />}</dd></div>)}</dl>
      {preview.scenario && <details><summary><SfProjectMessage id="/source_8d275295bb9b42d45053d5dd" /></summary><p className="whitespace-pre-wrap break-words">{preview.scenario}</p></details>}
      <p><SfProjectMessage id="/source_dea0a23b4b89aaa36fae4ee8" /></p>
      {!!preview.origin.unsupportedFields.length && <p className="break-words"><SfProjectMessage id="/source_04d2d52a25a65f5620be8308" params={{p0: (preview.origin.unsupportedFields.join('、'))}} /></p>}
      <label className="block"><SfProjectMessage id="/source_e0514cbc07378d84f3b8c463" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_21022e793aac9f521148fa93")} maxLength={2000} value={identity} disabled={disabled} onChange={event => setIdentity(event.target.value)}/>)}} /></label>
      <p className="break-all text-xs"><SfProjectMessage id="/source_a3fe3f2c75481b176f5c0fe8" params={{p0: (preview.origin.contentHash)}} /></p>
      <button className="lf-action" type="button" disabled={disabled || reading || !identity.trim()} onClick={() => {
        if (disabled || confirmed.current || !identity.trim()) return
        try {
          const character = confirmChatCharacterCardPreviewV1(preview, identity)
          confirmed.current = true; onImport(character); setPreview(null); setIdentity('')
        } catch (cause) {setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))}
      }}><SfProjectMessage id="/source_677fd227a19e211344ef61f8" /></button>
      <button className="lf-action" type="button" onClick={() => {generation.current++; setPreview(null); setIdentity(''); setError('')}}><SfProjectMessage id="/source_eca312b864da1b59bfeb8a3c" /></button>
      <p><SfProjectMessage id="/source_a738e66726a27ddc10123588" /></p>
    </div>}
  </details>
}
