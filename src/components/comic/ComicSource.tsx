import { getLang, useTranslation } from '../../i18n'

import { comicUiTextV1 } from '../../i18n/comic-ui'
import { useAdaptationSourceContent } from '../../hooks/useAdaptationSourceContent'
import type { AdaptationProject, AdaptationSourceUnit, WorkspaceScope } from '../../lib/types'

export default function ComicSource({ scope, root, units }: {
  scope: WorkspaceScope
  root: AdaptationProject
  units: AdaptationSourceUnit[]
}) {
  useTranslation()

  const { selected, content, error, busy, read } = useAdaptationSourceContent(scope, root)
  const sourceKinds = { work: comicUiTextV1(getLang(), 'msg_9c91ccc4c4'), 'outline-node': comicUiTextV1(getLang(), 'msg_79fadbc2db'), chapter: comicUiTextV1(getLang(), 'msg_d661c3d96d') }
  return <section className="cp-source">
    <h3>{comicUiTextV1(getLang(), 'msg_f9775106c5')}</h3>
    <p>{comicUiTextV1(getLang(), 'msg_4014964d95', { p0: String(root.activeSourceManifestVersion), p1: String(units.length) })}</p>
    <div className="cp-source-layout">
      <nav aria-label={comicUiTextV1(getLang(), 'msg_a6f2a6b98d')}>
        {units.map(unit => <button type="button" className={selected === unit.sourceUnitKey ? 'active' : ''}
          aria-pressed={selected === unit.sourceUnitKey} disabled={busy} key={unit.sourceUnitKey}
          onClick={() => void read(unit.sourceUnitKey)}>
          <span className="cp-source-unit-title">{unit.label}</span>
          <small className="cp-source-unit-meta"><span>{sourceKinds[unit.sourceKind]}</span><span>{comicUiTextV1(getLang(), 'msg_f2cdc29eed', { p0: String(unit.wordCount) })}</span></small>
        </button>)}
      </nav>
      <article aria-label={comicUiTextV1(getLang(), 'msg_b6241a6f4a')} aria-busy={busy}>
        {error && <p role="alert">{error}</p>}
        {busy ? <p role="status">{comicUiTextV1(getLang(), 'msg_3d0ef515e0')}</p> : content ? <pre>{content}</pre>
          : <p>{selected ? comicUiTextV1(getLang(), 'msg_5def0cf8cd') : comicUiTextV1(getLang(), 'msg_e1dc5b389a')}</p>}
      </article>
    </div>
  </section>
}
