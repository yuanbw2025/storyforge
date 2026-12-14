import { useTranslation } from '../../i18n'
import { ProjectCopyText as SfFeedbackText } from "../../i18n/project-copy-value"
import { renderProjectUiMessage as renderSfFeedback } from "../../i18n/project-message-state"
import { useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { useEffect, useState } from 'react'
import { liveQuery } from 'dexie'
import { db } from '../../lib/db/schema'
import { restoreGeneration } from '../../lib/extensions/store'
import type { ExtensionOperation, ExtensionProfile } from '../../lib/extensions/types'
import { useDialog } from '../shared/Dialog'

export default function PluginRecovery({ profile, busy, act }: { profile: ExtensionProfile; busy: boolean; act(action: () => Promise<void>): Promise<void> }) {
  const { lang } = useTranslation()
  const sfProjectCopy = useSfProjectCopy()

  const dialog = useDialog()
  const [operations, setOperations] = useState<ExtensionOperation[]>([])
  const [generation, setGeneration] = useState('')
  useEffect(() => {
    const subscription = liveQuery(() => db.extensionOperations.where('profileId').equals(profile.id!).toArray()).subscribe(setOperations)
    return () => subscription.unsubscribe()
  }, [profile.id])
  const prior = [...new Set(operations.filter(row => row.toGeneration < profile.generation).map(row => row.toGeneration))].sort((a, b) => b - a)
  return <details><summary><SfProjectMessage id="/source_eb6a939359090c6c2c4c61aa" /></summary><p><SfProjectMessage id="/source_b63747592c00e118cb794dcf" params={{p0: (profile.generation)}} /></p>
    {prior.length > 0 && <div className="sf-extension-actions"><select aria-label={sfProjectCopy.text("/source_67ef7ce85353dd16730782d7", {p0: (`${(profile.pluginId)}`)})} value={generation} onChange={e => setGeneration(e.target.value)}><option value=""><SfProjectMessage id="/source_055546be071eae2393b1e184" /></option>{prior.map(value => <option key={value} value={value}><SfProjectMessage id="/source_f17bc799028c99f0f02ae1c2" params={{p0: (value)}} /></option>)}</select><button disabled={busy || profile.enabled || !generation} onClick={() => void act(async () => { if (await dialog.confirm({ title:renderSfFeedback(new SfFeedbackText("/source_7b495732871706f620754a0c",'恢复历史数据？')), message:renderSfFeedback(new SfFeedbackText("/source_04931ae9a5e275645c80376a",'当前版本必须先停用。旧数据会复制为新的数据代，较新的编辑仍保留；不会自动启用旧版本代码。')), confirmText:renderSfFeedback(new SfFeedbackText("/source_6f212945d02d5b77ae7025cd",'保留现状并恢复')) })) { await restoreGeneration(profile, Number(generation)); setGeneration('') } })}><SfProjectMessage id="/source_fc659e7d0fe988d8c89327b3" /></button></div>}
    <ul>{operations.slice(-20).reverse().map(row => <li key={row.id}>{new Date(row.createdAt).toLocaleString(lang)} · {row.detail}</li>)}</ul>
  </details>
}
