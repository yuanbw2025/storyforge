import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import {useTranslation as useSfHelperLocale} from "../../i18n"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import type {CodexTerminalFailureV1} from '../../lib/ai/codex-terminal-failure'

export default function SourceRunFailure({failure, pending}: {failure: CodexTerminalFailureV1; pending: boolean}) {
  useSfHelperLocale()

  return <div className="space-y-2" role="status">
    <p><SfProjectMessage id="/source_110f58942790d1622ffff549" params={{p0: (failure.providerTurn.status === 'interrupted' ? getSfHelperCopy().text("/source_0ee4188f22aec5919daa2925") : getSfHelperCopy().text("/source_281eb11f17803459f33451d3"))}} /></p>
    {pending && <p><SfProjectMessage id="/source_1f9d4341ea1d5e1899fca46d" /></p>}
    <details><summary><SfProjectMessage id="/source_f2db5c9997bb3a65667f4f61" /></summary><p className="break-all"><SfProjectMessage id="/source_1f6c4155d97e9f4c3f08e5a4" params={{p0: (failure.requestId)}} /></p><p><SfProjectMessage id="/source_c971dbc5961fb24b67c7fed4" params={{p0: (failure.model)}} /></p></details>
  </div>
}
