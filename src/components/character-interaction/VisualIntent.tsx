import { useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useTranslation } from '../../i18n'
import {createDefaultChatVisualIntentV2, type ChatVisualIntent} from '../../lib/character-interaction/visual-intent'

export default function VisualIntent({value, characters, disabled, onChange}: {
  value?: ChatVisualIntent
  characters: Array<{characterKey: string; name: string}>
  disabled: boolean
  onChange: (value: ChatVisualIntent | undefined) => void
}) {
  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const { lang } = useTranslation()
  const current = value ?? createDefaultChatVisualIntentV2(lang)
  const known = new Set(characters.map(character => character.characterKey))
  const changeCharacter = (characterKey: string, description: string) => {
    const existing = current.characters.find(row => row.characterKey === characterKey)
    onChange({...current, characters: !description.trim() ? current.characters.filter(row => row.characterKey !== characterKey)
      : existing ? current.characters.map(row => row.characterKey === characterKey ? {...row, description} : row)
        : [...current.characters, {characterKey, description}]})
  }
  return <details className="col-span-full space-y-3" aria-label={sfProjectCopy.text("/source_0086c4330f65446442bd7a07")}>
    <summary><SfProjectMessage id="/source_ad23416b5e14ac6e7ee1bfe1" /></summary>
    <p><SfProjectMessage id="/source_fe173442311cd8dea2afc5bd" /></p>
    {current.version === 1 ? <button type="button" className="lf-action" disabled={disabled} onClick={() => onChange({...createDefaultChatVisualIntentV2(lang), characters: current.characters, openingBackground: current.openingBackground})}><SfProjectMessage id="/source_39d06c58ac2fa63a8947da41" /></button> : <>
      <label className="block"><SfProjectMessage id="/source_156da7671c117c6287ae184a" params={{p0: (<textarea className="w-full" aria-label={sfProjectCopy.text("/source_8b0113496a182616420de82c")} disabled={disabled} maxLength={2000} value={current.style} onChange={event => onChange({...current, style: event.target.value})}/>)}} /></label>
      <label className="flex gap-2"><SfProjectMessage id="/source_4573a2a7386fe913184dd08f" params={{p0: (<input type="checkbox" disabled={disabled} checked={current.runtimeImages} onChange={event => onChange({...current, runtimeImages: event.target.checked})}/>)}} /></label>
      {!value && <button type="button" className="lf-action" disabled={disabled} onClick={() => onChange(createDefaultChatVisualIntentV2(lang))}><SfProjectMessage id="/source_e2294e825c9458ce1f6010bc" /></button>}
    </> }
    <p><SfProjectMessage id="/source_ca5ded9a92b16b1e1e025235" /></p>
    {characters.map(character => <label key={character.characterKey} className="block"><SfProjectMessage id="/source_52cd9841c8c2dfd4ac054fcf" params={{p0: (character.name), p1: (<textarea className="w-full" disabled={disabled} maxLength={4000} aria-label={sfProjectCopy2.text("/source_dcbc772a2deed76b0ca47003", {p0: (`${(character.name)}`)})}
        placeholder={sfProjectCopy.text("/source_f3f31f01a585a37c7d992f37")}
        value={current.characters.find(row => row.characterKey === character.characterKey)?.description ?? ''}
        onChange={event => changeCharacter(character.characterKey, event.target.value)}/>)}} /></label>)}
    {current.characters.filter(row => !known.has(row.characterKey)).map(row => <div key={row.characterKey} className="rounded border border-warning p-2">
      <p role="status"><SfProjectMessage id="/source_b2e7e32ad4fd0a31fec5ee0e" /></p>
      <p>{row.description}</p>
      <button type="button" className="lf-action" disabled={disabled} onClick={() => changeCharacter(row.characterKey, '')}><SfProjectMessage id="/source_471e34b4f86000c9437879b9" /></button>
    </div>)}
    <label className="block"><SfProjectMessage id="/source_c86dc69187cc068adff3c118" params={{p0: (<textarea className="w-full" disabled={disabled} maxLength={4000} aria-label={sfProjectCopy.text("/source_b617145ee15fa52f2d5a02fc")}
        placeholder={sfProjectCopy.text("/source_bf0d0733d10585fe816ea460")}
        value={current.openingBackground} onChange={event => onChange({...current, openingBackground: event.target.value})}/>)}} /></label>
    {value && <button type="button" className="lf-action" disabled={disabled} onClick={() => onChange(undefined)}><SfProjectMessage id="/source_4fe975e9ca32c38c308a1c1d" /></button>}
  </details>
}
