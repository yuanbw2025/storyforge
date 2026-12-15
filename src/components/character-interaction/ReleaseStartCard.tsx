import { useTranslation } from '../../i18n'
import { projectUiMessageText } from '../../i18n/project-message-state'
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import {useState} from 'react'
import {Plus} from 'lucide-react'
import type {CharacterInteractionLibraryItem} from '../../stores/character-interaction-player'
import {chatReleasePreviewV1} from '../../lib/character-interaction/release-preview'
import ExperienceInfo from './ExperienceInfo'
import {chatNextActionLimitV1} from '../../lib/character-interaction/narrative-pacing'

export default function ReleaseStartCard({item, disabled, onStart}: {
  item: CharacterInteractionLibraryItem; disabled: boolean
  onStart: (sceneKey: string, participantKey?: string) => void
}) {
  const { lang } = useTranslation()
  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const preview = item.manifest && !item.error ? chatReleasePreviewV1(item.manifest) : null
  const [sceneKey, setSceneKey] = useState(preview?.scenes[0]?.sceneKey ?? '')
  const [actor, setActor] = useState(preview?.canStartAction && preview.scenes[0]?.participants.length === 1 ? preview.scenes[0].participants[0].participantKey : '')
  const scene = preview?.scenes.find(s => s.sceneKey === sceneKey)
  return <article className="rounded border border-border bg-bg-base p-3" aria-label={sfProjectCopy2.text("/source_394986b350fd66c7e1b4826f", {p0: (`${(preview?.title ?? item.release.label)}`), p1: (`${(item.release.version)}`)})}>
    <strong className="block text-sm">{preview?.title ?? item.release.label}</strong>
    <span className="mt-1 block text-xs text-text-muted"><SfProjectMessage id="/source_0b7784629f4d4572461be023" params={{p0: (item.release.version)}} /></span>
    {item.error && <p className="mt-2 text-xs text-danger">{projectUiMessageText(item.error, lang)}</p>}
    {preview && <div className="mt-3 space-y-3 text-sm">
      <p className="whitespace-pre-wrap break-words">{preview.description}</p>
      <ExperienceInfo value={item.manifest?.interaction.chatExperienceInfo}/>
      {item.manifest?.interaction?.chatCardCredits && <details><summary><SfProjectMessage id="/source_3a74a0b7f29d291853af6446" /></summary>
        <p className="my-2"><SfProjectMessage id="/source_1f60edee3c66471320e1880c" /></p>
        {item.manifest.interaction.chatCardCredits.characters.map(credit => <div key={credit.participantKey} className="my-2 break-words">
          <strong>{item.manifest!.interaction.profiles.find(profile => profile.participantKey === credit.participantKey)?.name}</strong>
          <p><SfProjectMessage id="/source_a0540d476004be637134faa5" params={{p0: (credit.creator || getSfHelperCopy().text("/source_756762e293f2aaffb9590f45")), p1: (credit.characterVersion || getSfHelperCopy().text("/source_756762e293f2aaffb9590f45"))}} /></p>
          <p className="break-all text-xs"><SfProjectMessage id="/source_fa1fe4958a1be9fd6ec3a358" params={{p0: (credit.cardContentHash)}} /></p>
        </div>)}
      </details>}
      {preview.persona && <p className="whitespace-pre-wrap break-words"><SfProjectMessage id="/source_24be8c14bfb6ecd4a9b56d69" params={{p0: (preview.persona.name), p1: (preview.persona.description)}} /></p>}
      {preview.scenes.length > 1 && <label className="block"><SfProjectMessage id="/source_7ce202289232ac22356600a2" params={{p0: (<select aria-label={sfProjectCopy.text("/source_671d86f27c3dc5c8073a9a2e")} className="ml-2 max-w-full rounded border border-border bg-bg-surface p-2" value={sceneKey} disabled={disabled} onChange={e => {
        setSceneKey(e.target.value)
        const next = preview.scenes.find(s => s.sceneKey === e.target.value)
        setActor(preview.canStartAction && next?.participants.length === 1 ? next.participants[0].participantKey : '')
      }}>{preview.scenes.map(s => <option key={s.sceneKey} value={s.sceneKey}>{s.title}</option>)}</select>)}} /></label>}
      {scene && <><p><SfProjectMessage id="/source_412456215553944da702b650" params={{p0: (scene.title), p1: (scene.location), p2: (scene.timeLabel)}} /></p>
        <p><SfProjectMessage id="/source_c751783fabc7250476196f5e" params={{p0: (scene.participants.map(p => `${p.name}（${p.roleLabel}）`).join('、'))}} /></p>
        {scene.facts.length > 0 && <details><summary className="cursor-pointer"><SfProjectMessage id="/source_e5c244f451e44d48eee2ae61" /></summary><ul className="mt-2 list-disc space-y-1 pl-5">{scene.facts.map((text, i) => <li key={i} className="whitespace-pre-wrap break-words">{text}</li>)}</ul></details>}
        {preview.canStartAction && scene.participants.length > 1 && <label className="block"><SfProjectMessage id="/source_a8f2cdcb64aa02e7da44f29e" params={{p0: (<select aria-label={sfProjectCopy.text("/source_5c5fe37cd685936c4385887f")} disabled={disabled} className="ml-2 max-w-full rounded border border-border bg-bg-surface p-2" value={actor} onChange={e => setActor(e.target.value)}><option value=""><SfProjectMessage id="/source_d16e58e6595632717c1a5293" /></option>{scene.participants.map(p => <option key={p.participantKey} value={p.participantKey}>{p.name}</option>)}</select>)}} /></label>}
      </>}
      {!scene && <p role="alert"><SfProjectMessage id="/source_f4d5dded6cb9d425e1d3cb86" /></p>}
      {preview.canStartAction && actor && <p className="text-xs text-text-muted"><SfProjectMessage id="/source_b909ae8fe951708774af5873" params={{p0: (chatNextActionLimitV1(item.manifest?.interaction.chatNarrative?.permissions))}} /></p>}
    </div>}
    <button disabled={disabled || !scene} onClick={() => scene && onStart(scene.sceneKey, preview?.canStartAction && scene.participants.some(p => p.participantKey === actor) ? actor : undefined)} className="mt-3 flex w-full items-center justify-center gap-1 rounded bg-accent px-3 py-2 text-sm text-white disabled:opacity-40"><SfProjectMessage id="/source_b9d59737bcf992f8d1f1e3ae" params={{p0: (<Plus className="h-4 w-4" />)}} /></button>
  </article>
}
