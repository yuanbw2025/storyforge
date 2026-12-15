import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import {createChatPrivateCharacterV1, type ChatPrivateCharacterV1} from '../../lib/character-interaction/private-character'
import CharacterCardImport from './CharacterCardImport'



export default function PrivateCharacters({value, worldCharacterCount, mode, disabled, onChange}: {
  value: ChatPrivateCharacterV1[]; worldCharacterCount: number; mode: 'single' | 'multi'; disabled: boolean
  onChange: (value: ChatPrivateCharacterV1[]) => void
}) {
 const sfDisplayCopy=useSfDisplayCopy()
const FIELDS = [
  ['name', sfDisplayCopy.text("/source_3292fa81d190dd156b337b86"), 200], ['identity', sfDisplayCopy.text('/source_51126a9c196e1ced015f3f9f'), 2000], ['background', sfDisplayCopy.text("/source_1c109b764517d581ff560052"), 16000],
  ['personality', sfDisplayCopy.text("/source_164febf0ce847b838174d15b"), 8000], ['voice', sfDisplayCopy.text("/source_9dd3e4312cd2e90c51200416"), 8000],
] as const

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const count = worldCharacterCount + value.length
  const full = count >= (mode === 'single' ? 1 : 8)
  return <section aria-label={sfProjectCopy.text("/source_598ebc024c480451241cac90")} className="col-span-full space-y-4">
    <h4><SfProjectMessage id="/source_598ebc024c480451241cac90" /></h4>
    <p><SfProjectMessage id="/source_d86ab37a1afcccdd04727ca7" /></p>
    {value.map((character, index) => <fieldset key={character.characterKey} data-testid="chat-private-character" className="space-y-3 rounded border border-border p-3">
      <legend><SfProjectMessage id="/source_9e9c7f3b9f80b34c1664270d" params={{p0: (index + 1)}} /></legend>
      {character.cardOrigin && <details><summary><SfProjectMessage id="/source_c1122ecf236aad2722268199" params={{p0: (character.cardOrigin.fileName)}} /></summary>
        <p><SfProjectMessage id="/source_5974b92e8cd094a8eaf3fa1c" params={{p0: (character.cardOrigin.creator || getSfHelperCopy().text("/source_756762e293f2aaffb9590f45")), p1: (character.cardOrigin.characterVersion || getSfHelperCopy().text("/source_756762e293f2aaffb9590f45"))}} /></p>
        <p className="whitespace-pre-wrap break-words">{character.cardOrigin.creatorNotes}</p>
        <p className="break-all"><SfProjectMessage id="/source_a3fe3f2c75481b176f5c0fe8" params={{p0: (character.cardOrigin.contentHash)}} /></p>
        {!!character.cardOrigin.unsupportedFields.length && <p className="break-words"><SfProjectMessage id="/source_f1fd5bfd2f94597b4c28155a" params={{p0: (character.cardOrigin.unsupportedFields.join('、'))}} /></p>}
      </details>}
      {FIELDS.map(([key, label, maxLength]) => <label key={key} className="block">{label}{(key === 'name' || key === 'identity') && <SfProjectMessage2 id="/source_94b33f6aadc1fdb18d381d7b" />}
        <textarea aria-label={sfProjectCopy2.text("/source_f597f9cb6dee37c833189deb", {p0: (`${(index + 1)}`), p1: (`${(label)}`)})} className="w-full" disabled={disabled} maxLength={maxLength}
          required={key === 'name' || key === 'identity'} value={character[key]}
          onChange={event => onChange(value.map(row => row.characterKey === character.characterKey ? {...row, [key]: event.target.value} : row))}/>
      </label>)}
      <button type="button" className="lf-action" disabled={disabled} onClick={() => onChange(value.filter(row => row.characterKey !== character.characterKey))}><SfProjectMessage id="/source_400f6d1d7b1f3921855ed8de" params={{p0: (index + 1)}} /></button>
    </fieldset>)}
    <button type="button" className="lf-action" disabled={disabled || full} onClick={() => onChange([...value, createChatPrivateCharacterV1()])}><SfProjectMessage id="/source_1793ab5ccd57f0b11d7efbc0" /></button>
    <CharacterCardImport disabled={disabled || full} onImport={character => onChange([...value, character])}/>
    {full && <p>{mode === 'single' ? <SfProjectMessage2 id="/source_ea05137685dfd4ca67958759" /> : <SfProjectMessage2 id="/source_260c1963cbde01604d235433" />}</p>}
  </section>
}
