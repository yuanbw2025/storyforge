import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import type {ChatExperienceInfoV1} from '../../lib/character-interaction/experience-info'
import {CHAT_EXPERIENCE_INFO_LIMITS} from '../../lib/character-interaction/experience-info'

export function ExperienceInfoForm({value, disabled, onChange}: {
  value?: ChatExperienceInfoV1; disabled: boolean
  onChange: (value: ChatExperienceInfoV1 | undefined) => void
}) {
  const sfProjectCopy = useSfProjectCopy()

  return <section aria-label={sfProjectCopy.text("/source_4ed1e0d4f9594e476a142df8")} className="space-y-3">
    <label><SfProjectMessage id="/source_2bf1fa33dc95c35f1297102d" params={{p0: (<input type="checkbox" checked={value !== undefined} disabled={disabled} onChange={event => onChange(event.target.checked
      ? {version: 1, author: '', attribution: '', usageTerms: ''} : undefined)}/>)}} /></label>
    <p><SfProjectMessage id="/source_9ac81be541a17c70ef6999f9" /></p>
    {value && <>
      <label className="block"><SfProjectMessage id="/source_9236980890a770bfebc5fcbc" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_cb8cc251b73a4c8e5f254509")} disabled={disabled} maxLength={CHAT_EXPERIENCE_INFO_LIMITS.author}
        value={value.author} onChange={event => onChange({...value, author: event.target.value})}/>)}} /></label>
      <label className="block"><SfProjectMessage id="/source_71bcf1d07078008434d280a2" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_d46d4038e0b2c1c65e4a85e6")} disabled={disabled} maxLength={CHAT_EXPERIENCE_INFO_LIMITS.attribution}
        value={value.attribution} onChange={event => onChange({...value, attribution: event.target.value})}/>)}} /></label>
      <label className="block"><SfProjectMessage id="/source_bde76325674283b4a5d05d29" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_78644720e8ca8dd7aad32d14")} disabled={disabled} maxLength={CHAT_EXPERIENCE_INFO_LIMITS.usageTerms}
        value={value.usageTerms} onChange={event => onChange({...value, usageTerms: event.target.value})}/>)}} /></label>
      <p><SfProjectMessage id="/source_a85be1fa0306fbba3547ef40" /></p>
    </>}
  </section>
}

export default function ExperienceInfo({value}: {value?: ChatExperienceInfoV1 | null}) {
  const sfProjectCopy2 = useSfProjectCopy()

  return <details className="space-y-2 break-words" aria-label={sfProjectCopy2.text("/source_53daec190af3a66a4fa334ce")}>
    <summary><SfProjectMessage id="/source_53daec190af3a66a4fa334ce" /></summary>
    {value ? <>
      <p className="whitespace-pre-wrap"><SfProjectMessage id="/source_4838db1e8d23f1319fa0cf76" params={{p0: (value.author)}} /></p>
      {value.attribution && <p className="whitespace-pre-wrap"><SfProjectMessage id="/source_5658d9ba87dc98633a19be10" params={{p0: (value.attribution)}} /></p>}
      <p className="whitespace-pre-wrap"><SfProjectMessage id="/source_3a2dc1f4f0ef7a9ab050138b" params={{p0: (value.usageTerms)}} /></p>
      <p><SfProjectMessage id="/source_3719123d3af085471a787c8c" /></p>
    </> : <p><SfProjectMessage id="/source_7a0b095cd4c88955b3132251" /></p>}
  </details>
}
